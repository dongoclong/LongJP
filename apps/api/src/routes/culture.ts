/** /api/culture – workplace culture stories (business.md 7.1, specs.md S19 "Chi tiết (f)"). */
import type { CultureList, CultureStory } from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { getCultureStory, listCulture, markStoryRead } from '../services/culture';

export function cultureRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/', (c) => c.json(listCulture(ctx) satisfies CultureList))
    .get('/:id', (c) => c.json(getCultureStory(ctx, c.req.param('id')) satisfies CultureStory))
    .post('/:id/read', (c) => {
      markStoryRead(ctx, c.req.param('id'));
      return c.body(null, 204);
    });
}
