import {
  type CompleteLessonResponse,
  completeLessonRequestSchema,
  type LessonsNextResponse,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { getItemDetail } from '../services/items';
import { completeLesson, nextLesson } from '../services/lessons';
import { questionsForCards } from '../services/reviews';
import { parseJson } from '../validation';

export function lessonRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/next', (c) => {
      const next = nextLesson(ctx);
      const items = (next.batch?.itemIds ?? []).flatMap((id) => getItemDetail(ctx, id) ?? []);
      return c.json({ ...next, items } satisfies LessonsNextResponse);
    })
    .post('/complete', async (c) => {
      const { itemIds } = await parseJson(c, completeLessonRequestSchema);
      const done = completeLesson(ctx, itemIds);
      const questions = questionsForCards(ctx, done.cardIds);
      return c.json({ ...done, questions } satisfies CompleteLessonResponse);
    });
}
