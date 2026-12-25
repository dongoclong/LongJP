import {
  type CompleteLessonResponse,
  completeLessonRequestSchema,
  type LessonsNextResponse,
  lessonsNextQuerySchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { getItemDetail } from '../services/items';
import { completeLesson, nextLesson } from '../services/lessons';
import { questionsForCards } from '../services/reviews';
import { parseJson, parseQuery } from '../validation';

export function lessonRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/next', (c) => {
      // ?lesson=l:n5-03 → "Học bài này" (specs.md S17)
      // ?stage=stage-test → "Học nhóm này" (IT words by project stage)
      const { lesson, stage } = parseQuery(c, lessonsNextQuerySchema);
      if (lesson && !ctx.index.lessons.some((l) => l.id === lesson)) {
        throw new AppError(404, 'LESSON_NOT_FOUND', `No lesson ${lesson}`);
      }
      const next = nextLesson(ctx, lesson, stage);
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
