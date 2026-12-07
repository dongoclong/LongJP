/** /api/reading – reading comprehension (specs.md S18 G2). */
import {
  type ReadingNextResponse,
  type ReadingResult,
  type ReadingSummary,
  readingAnswerRequestSchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { nextPassage, readingSummary, submitReading } from '../services/reading';
import { parseJson } from '../validation';

export function readingRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/summary', (c) => c.json(readingSummary(ctx) satisfies ReadingSummary))
    .get('/next', (c) => c.json(nextPassage(ctx) satisfies ReadingNextResponse))
    .post('/answer', async (c) => {
      const body = await parseJson(c, readingAnswerRequestSchema);
      return c.json(submitReading(ctx, body) satisfies ReadingResult);
    });
}
