import {
  type CompleteStreakResponse,
  type StreakResponse,
  setVacationRequestSchema,
  streakQuerySchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import {
  answeredToday,
  cancelVacation,
  getStreak,
  recordCompletion,
  setVacation,
} from '../services/streak';
import { parseJson, parseQuery } from '../validation';

/** Streak, stamp card, vacation (specs.md S3, S3.7). */
export function streakRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/', (c) => {
      const { month } = parseQuery(c, streakQuerySchema);
      return c.json(getStreak(ctx, month) satisfies StreakResponse);
    })
    .post('/complete', (c) => {
      const today = ctx.studyDay(ctx.now());
      const recorded = answeredToday(ctx, today);
      const celebrate = recorded ? recordCompletion(ctx, today) : null;
      return c.json({
        recorded,
        celebrate,
        streak: getStreak(ctx),
      } satisfies CompleteStreakResponse);
    })
    .put('/vacation', async (c) => {
      setVacation(ctx, await parseJson(c, setVacationRequestSchema));
      return c.json(getStreak(ctx) satisfies StreakResponse);
    })
    .delete('/vacation', (c) => {
      cancelVacation(ctx);
      return c.json(getStreak(ctx) satisfies StreakResponse);
    });
}
