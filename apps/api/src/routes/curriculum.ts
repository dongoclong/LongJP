import {
  type CurriculumLesson,
  type CurriculumResponse,
  curriculumQuerySchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { getCurriculum, getCurriculumLesson } from '../services/curriculum';
import { parseQuery } from '../validation';

/** GET /api/curriculum?level=N5, GET /api/curriculum/lessons/:id (specs.md S17). */
export function curriculumRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/', (c) => {
      const { level } = parseQuery(c, curriculumQuerySchema);
      return c.json(getCurriculum(ctx, level) satisfies CurriculumResponse);
    })
    .get('/lessons/:id', (c) =>
      c.json(getCurriculumLesson(ctx, c.req.param('id')) satisfies CurriculumLesson),
    );
}
