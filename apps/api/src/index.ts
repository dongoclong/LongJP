import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { contentDbPath } from '@nihongo/db';
import { createApp } from './app';
import { startBot } from './bot';
import { ConfigError, loadConfig } from './config';
import { openServiceContext, type ServiceContext } from './context';
import { createAnthropicProvider } from './providers/ai/anthropic';
import { getTokenizer } from './providers/tokenizer';
import { onServerStart } from './services/startup';
import { startStreakTimer } from './services/streak';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const envFile = path.join(repoRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

let config: ReturnType<typeof loadConfig>;
try {
  config = loadConfig();
} catch (err) {
  if (err instanceof ConfigError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}

// optional AI (specs.md S7): off unless AI_ENABLED=true
const ai = config.AI_ENABLED
  ? createAnthropicProvider({
      apiKey: config.ANTHROPIC_API_KEY,
      model: config.AI_MODEL,
      timeoutMs: config.AI_TIMEOUT_MS,
    })
  : null;
// Learning API needs data/content.db (pnpm content:build); without it only health/auth work.
let services: ServiceContext | undefined;
if (existsSync(contentDbPath({ DATA_DIR: config.DATA_DIR }))) {
  services = openServiceContext(config);
  const start = onServerStart(services);
  // phrase-recall is graded on readings (S4.4): load the tokenizer in the background
  const ctx = services;
  getTokenizer()
    .then((t) => {
      ctx.sentenceReading = t.reading;
    })
    .catch((err: Error) => console.error('tokenizer not loaded:', err.message));
  console.log(
    `Content ready: ${services.index.items.size} items; unlocked ${start.unlocked.length}, ` +
      `learned ${start.learned.length}, suspended ${start.suspended.length} card(s)`,
  );
  // settle the streak now and whenever a new study day starts (specs.md S3.4)
  startStreakTimer(services);
  // Telegram bot (business.md §8.1c): same process, long polling, only when enabled
  if (config.TELEGRAM_ENABLED) startBot(services, config, ai);
} else {
  console.warn(
    'data/content.db not found – run "pnpm content:build" to enable lessons and reviews.',
  );
}

const meaningsDir = path.join(repoRoot, 'content', 'overrides', 'meanings-vi');
// reviewing drafts writes into content/ – a dev machine only, not the server on the internet (S19)
const contentDir = config.PUBLIC_URL
  ? null
  : path.resolve(repoRoot, config.CONTENT_DIR ?? 'content');
const app = createApp(config, { services, ai, meaningsDir, contentDir });

// `pnpm start` (production): the API also serves the built web app on the same port.
if (process.argv.includes('--serve-web')) {
  const webDist = path.join(repoRoot, 'apps', 'web', 'dist');
  if (!existsSync(path.join(webDist, 'index.html'))) {
    console.error(`Web build not found at ${webDist} – run "pnpm build" first.`);
    process.exit(1);
  }
  const root = path.relative(process.cwd(), webDist);
  app.use('*', serveStatic({ root }));
  // SPA fallback: unknown non-API paths get index.html so client-side routes work on reload.
  app.get('*', serveStatic({ root, path: 'index.html' }));
}

serve({ fetch: app.fetch, port: config.PORT, hostname: config.HOST }, (info) => {
  console.log(`nihongo-app API listening on http://${config.HOST}:${info.port}`);
});
