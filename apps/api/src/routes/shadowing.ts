/** /api/shadowing – specs.md S18 G8a. */
import {
  type ShadowingLogResponse,
  type ShadowingSession,
  shadowingLogRequestSchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { logShadowing, shadowingSession } from '../services/shadowing';
import { parseJson } from '../validation';

export function shadowingRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/session', (c) => c.json(shadowingSession(ctx) satisfies ShadowingSession))
    .post('/logs', async (c) => {
      const { itemId, selfRating } = await parseJson(c, shadowingLogRequestSchema);
      return c.json(logShadowing(ctx, itemId, selfRating) satisfies ShadowingLogResponse);
    });
}
