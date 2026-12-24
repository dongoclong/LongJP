import {
  type BrseGroups,
  type CurriculumLesson,
  type CurriculumResponse,
  curriculumQuerySchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import {
  getBrseGroups,
  getCurriculum,
  getCurriculumLesson,
  unlockBrseGroup,
} from '../services/curriculum';
import { parseQuery } from '../validation';

/** Curriculum by lesson and IT words by project stage (specs.md S17). */
export function curriculumRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/', (c) => {
      const { level } = parseQuery(c, curriculumQuerySchema);
      return c.json(getCurriculum(ctx, level) satisfies CurriculumResponse);
    })
    .get('/lessons/:id', (c) =>
      c.json(getCurriculumLesson(ctx, c.req.param('id')) satisfies CurriculumLesson),
    )
    .get('/brse', (c) => c.json(getBrseGroups(ctx) satisfies BrseGroups))
    .post('/brse/:stage/unlock', (c) =>
      c.json(unlockBrseGroup(ctx, c.req.param('stage')) satisfies BrseGroups),
    );
}
