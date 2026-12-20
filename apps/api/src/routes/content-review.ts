/** /api/content-review – specs.md S19. Writes YAML under content/ of this machine only. */
import {
  type ApproveDraftResponse,
  approveDraftRequestSchema,
  type ContentDraftsResponse,
  contentDraftsQuerySchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import { approveDraft, listDrafts } from '../services/content-review';
import { parseJson, parseQuery } from '../validation';

export function contentReviewRoutes(contentDir: string | null) {
  return new Hono()
    .get('/', (c) => {
      const { kind } = parseQuery(c, contentDraftsQuerySchema);
      return c.json(listDrafts(contentDir, kind) satisfies ContentDraftsResponse);
    })
    .post('/approve', async (c) => {
      const { id, yaml } = await parseJson(c, approveDraftRequestSchema);
      return c.json(approveDraft(contentDir, id, yaml) satisfies ApproveDraftResponse);
    });
}
