import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app';
import { ConfigError, loadConfig } from './config';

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

const app = createApp(config);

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
