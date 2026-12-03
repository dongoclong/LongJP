import {
  type AnswerResponse,
  answerRequestSchema,
  type DueReviewsResponse,
  dueReviewsQuerySchema,
  type OverrideResponse,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { answerCard, dueReviews, overrideReview } from '../services/reviews';
import { parseJson, parseQuery } from '../validation';

export function reviewRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/due', (c) => {
      const { limit } = parseQuery(c, dueReviewsQuerySchema);
      return c.json(dueReviews(ctx, limit) satisfies DueReviewsResponse);
    })
    .post('/:cardId/answer', async (c) => {
      const body = await parseJson(c, answerRequestSchema);
      const out = answerCard(ctx, c.req.param('cardId'), body);
      return c.json(out satisfies AnswerResponse);
    })
    .post('/:logId/override', (c) => {
      const logId = Number(c.req.param('logId'));
      if (!Number.isInteger(logId) || logId <= 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'logId must be a positive integer');
      }
      return c.json(overrideReview(ctx, logId) satisfies OverrideResponse);
    });
}
