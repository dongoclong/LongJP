import { Hono } from 'hono';
import { createPinAuth, type PinAuthOptions } from './auth/pin';
import type { Config } from './config';
import type { ServiceContext } from './context';
import { AppError, handleError } from './errors';
import { miningRoutes } from './mining/routes';
import type { AiProvider } from './providers/ai/provider';
import { aiRoutes } from './routes/ai';
import { contentReviewRoutes } from './routes/content-review';
import { cultureRoutes } from './routes/culture';
import { curriculumRoutes } from './routes/curriculum';
import { dashboardRoutes, statsRoutes } from './routes/dashboard';
import { healthRoutes } from './routes/health';
import { itemRoutes } from './routes/items';
import { lessonRoutes } from './routes/lessons';
import { meaningRoutes } from './routes/meanings';
import { readAloudRoutes } from './routes/read-aloud';
import { readingRoutes } from './routes/reading';
import { realTalkRoutes } from './routes/real-talk';
import { reviewRoutes } from './routes/reviews';
import { settingsRoutes } from './routes/settings';
import { shadowingRoutes } from './routes/shadowing';
import { streakRoutes } from './routes/streak';
import { testRoutes } from './routes/tests';
import { writingRoutes } from './routes/writing';

export interface AppOptions {
  pinAuth?: PinAuthOptions;
  /** Databases for the learning API; without them those routes answer 503 (no content.db yet). */
  services?: ServiceContext;
  /** AI provider when AI_ENABLED=true (index.ts); tests pass a fake. null/undefined = AI off. */
  ai?: AiProvider | null;
  /** content/overrides/meanings-vi of the repo ("Duyệt nghĩa" writes there); null = none. */
  meaningsDir?: string | null;
  /** content/ of the repo ("Duyệt nội dung" writes there, specs S19); null = not on this server. */
  contentDir?: string | null;
}

const LEARNING_PATHS = [
  '/dashboard',
  '/lessons',
  '/reviews',
  '/items',
  '/rules',
  '/stats',
  '/tests',
  '/streak',
  '/mining',
  '/curriculum',
  '/ai',
  '/settings',
  '/writing',
  '/reading',
  '/read-aloud',
  '/shadowing',
  '/real-talk',
  '/meanings',
];

function learningRoutes(
  ctx: ServiceContext,
  config: Config,
  ai: AiProvider | null,
  meaningsDir: string | null,
) {
  return new Hono()
    .route('/dashboard', dashboardRoutes(ctx))
    .route('/lessons', lessonRoutes(ctx))
    .route('/reviews', reviewRoutes(ctx))
    .route('/items', itemRoutes(ctx))
    .route('/rules', itemRoutes(ctx, 'rule'))
    .route('/stats', statsRoutes(ctx))
    .route('/tests', testRoutes(ctx))
    .route('/streak', streakRoutes(ctx))
    .route('/mining', miningRoutes(ctx))
    .route('/curriculum', curriculumRoutes(ctx))
    .route('/ai', aiRoutes(ctx, config, ai))
    .route('/settings', settingsRoutes(ctx, config.TELEGRAM_ENABLED))
    .route('/writing', writingRoutes(ctx, config, ai))
    .route('/reading', readingRoutes(ctx))
    .route('/read-aloud', readAloudRoutes(ctx, config, ai))
    .route('/culture', cultureRoutes(ctx))
    .route('/shadowing', shadowingRoutes(ctx))
    .route('/real-talk', realTalkRoutes(ctx))
    .route('/meanings', meaningRoutes(ctx, meaningsDir));
}

/** Builds the API app without opening a port, so tests can call app.request(). */
export function createApp(config: Config, options: AppOptions = {}) {
  const pinAuth = createPinAuth(config, options.pinAuth);

  const api = new Hono()
    .use(pinAuth.middleware)
    .route('/health', healthRoutes(config))
    .route('/auth', pinAuth.routes)
    .route('/content-review', contentReviewRoutes(options.contentDir ?? null));

  if (options.services) {
    api.route(
      '/',
      learningRoutes(options.services, config, options.ai ?? null, options.meaningsDir ?? null),
    );
  } else {
    const missing = () => {
      throw new AppError(
        503,
        'CONTENT_DB_MISSING',
        'data/content.db not found – run pnpm content:build',
      );
    };
    for (const p of LEARNING_PATHS) api.all(p, missing).all(`${p}/*`, missing);
  }

  api.all('*', (c) => {
    throw new AppError(404, 'NOT_FOUND', `No API route for ${c.req.method} ${c.req.path}`);
  });

  const app = new Hono().route('/api', api);
  app.onError(handleError);
  return app;
}

export type App = ReturnType<typeof createApp>;
