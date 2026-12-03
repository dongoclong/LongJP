import { Hono } from 'hono';
import { createPinAuth, type PinAuthOptions } from './auth/pin';
import type { Config } from './config';
import { AppError, handleError } from './errors';
import { healthRoutes } from './routes/health';

export interface AppOptions {
  pinAuth?: PinAuthOptions;
}

/** Builds the API app without opening a port, so tests can call app.request(). */
export function createApp(config: Config, options: AppOptions = {}) {
  const pinAuth = createPinAuth(config, options.pinAuth);

  const api = new Hono()
    .use(pinAuth.middleware)
    .route('/health', healthRoutes(config))
    .route('/auth', pinAuth.routes)
    .all('*', (c) => {
      throw new AppError(404, 'NOT_FOUND', `No API route for ${c.req.method} ${c.req.path}`);
    });

  const app = new Hono().route('/api', api);
  app.onError(handleError);
  return app;
}

export type App = ReturnType<typeof createApp>;
