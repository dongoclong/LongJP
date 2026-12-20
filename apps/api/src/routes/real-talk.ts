/** /api/real-talk – specs.md S18 G8c, S13. Sensitive (S11): stays in user.db. */
import {
  type RealTalkList,
  type RealTalkLog,
  realTalkAddSchema,
  realTalkCorrectSchema,
  realTalkCreateSchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import {
  addRealTalkPhrase,
  createRealTalk,
  listRealTalk,
  setRealTalkCorrect,
} from '../services/real-talk';
import { parseJson } from '../validation';

const intParam = (raw: string, min = 0) => {
  const n = z.coerce.number().int().min(min).safeParse(raw);
  if (!n.success) throw new AppError(400, 'VALIDATION_ERROR', 'Bad number in path');
  return n.data;
};

export function realTalkRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/', (c) => c.json(listRealTalk(ctx) satisfies RealTalkList))
    .post('/', async (c) => {
      const body = await parseJson(c, realTalkCreateSchema);
      return c.json(createRealTalk(ctx, body) satisfies RealTalkLog, 201);
    })
    .post('/:id/phrases/:index/add', async (c) => {
      const body = await parseJson(c, realTalkAddSchema);
      const log = addRealTalkPhrase(
        ctx,
        intParam(c.req.param('id'), 1),
        intParam(c.req.param('index')),
        body,
      );
      return c.json(log satisfies RealTalkLog);
    })
    .put('/items/:itemId/correct', async (c) => {
      const { correct } = await parseJson(c, realTalkCorrectSchema);
      setRealTalkCorrect(ctx, c.req.param('itemId'), correct);
      return c.body(null, 204);
    });
}
