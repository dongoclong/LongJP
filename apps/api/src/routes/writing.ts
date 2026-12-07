/** /api/writing – writing practice + role-play (specs.md S16 phần 2, S7.1, S4.2). */
import {
  roleplayStartRequestSchema,
  roleplayTurnRequestSchema,
  type WritingAttempt,
  type WritingNextResponse,
  type WritingSummary,
  writingAnswerRequestSchema,
  writingNextQuerySchema,
  writingRetryRequestSchema,
  writingSelfGradeRequestSchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import { z } from 'zod';
import type { Config } from '../config';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import type { AiProvider } from '../providers/ai/provider';
import {
  answerExercise,
  finishRoleplay,
  getWritingAttempt,
  nextExercise,
  retryExercise,
  roleplayTurn,
  selfGradeExercise,
  startRoleplay,
  type WritingAi,
  writingSummary,
} from '../services/writing';
import { parseJson, parseQuery } from '../validation';

const idParam = (raw: string) => {
  const id = z.coerce.number().int().positive().safeParse(raw);
  if (!id.success) throw new AppError(400, 'VALIDATION_ERROR', 'Bad attempt id');
  return id.data;
};

export function writingRoutes(
  ctx: ServiceContext,
  config: Pick<Config, 'AI_DAILY_LIMIT'>,
  provider: AiProvider | null,
) {
  const ai: WritingAi = { provider, dailyLimit: config.AI_DAILY_LIMIT };
  return new Hono()
    .get('/summary', (c) => c.json(writingSummary(ctx, ai) satisfies WritingSummary))
    .get('/next', (c) => {
      const { kind } = parseQuery(c, writingNextQuerySchema);
      return c.json(nextExercise(ctx, ai, kind) satisfies WritingNextResponse);
    })
    .post('/answer', async (c) => {
      const { exerciseId, answer } = await parseJson(c, writingAnswerRequestSchema);
      return c.json((await answerExercise(ctx, ai, exerciseId, answer)) satisfies WritingAttempt);
    })
    .get('/attempts/:id', (c) =>
      c.json(getWritingAttempt(ctx, idParam(c.req.param('id'))) satisfies WritingAttempt),
    )
    .post('/attempts/:id/retry', async (c) => {
      const { answer } = await parseJson(c, writingRetryRequestSchema);
      const id = idParam(c.req.param('id'));
      return c.json((await retryExercise(ctx, ai, id, answer)) satisfies WritingAttempt);
    })
    .post('/attempts/:id/self-grade', async (c) => {
      const { selfRating } = await parseJson(c, writingSelfGradeRequestSchema);
      const id = idParam(c.req.param('id'));
      return c.json(selfGradeExercise(ctx, id, selfRating) satisfies WritingAttempt);
    })
    .post('/roleplay/start', async (c) => {
      const { exerciseId } = await parseJson(c, roleplayStartRequestSchema);
      return c.json(startRoleplay(ctx, ai, exerciseId) satisfies WritingAttempt);
    })
    .post('/roleplay/:id/turn', async (c) => {
      const { text } = await parseJson(c, roleplayTurnRequestSchema);
      const id = idParam(c.req.param('id'));
      return c.json((await roleplayTurn(ctx, ai, id, text)) satisfies WritingAttempt);
    })
    .post('/roleplay/:id/finish', async (c) =>
      c.json((await finishRoleplay(ctx, ai, idParam(c.req.param('id')))) satisfies WritingAttempt),
    );
}
