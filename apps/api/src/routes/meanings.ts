/** /api/meanings – review screen for AI drafts of Vietnamese meanings (specs.md S16 phần 2). */
import {
  type MeaningDraftsResponse,
  type MeaningReviewResponse,
  meaningDraftsQuerySchema,
  meaningRejectRequestSchema,
  meaningReviewRequestSchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { acceptMeaningDraft, listMeaningDrafts, rejectMeaningDraft } from '../services/meanings';
import { parseJson, parseQuery } from '../validation';

/** `dir` = content/overrides/meanings-vi of the repo; null → nothing to review. */
export function meaningRoutes(ctx: ServiceContext, dir: string | null) {
  return new Hono()
    .get('/drafts', (c) => {
      const { level } = parseQuery(c, meaningDraftsQuerySchema);
      return c.json(listMeaningDrafts(ctx, dir, level) satisfies MeaningDraftsResponse);
    })
    .post('/review', async (c) => {
      const body = await parseJson(c, meaningReviewRequestSchema);
      return c.json({ file: acceptMeaningDraft(dir, body) } satisfies MeaningReviewResponse);
    })
    .post('/reject', async (c) => {
      const body = await parseJson(c, meaningRejectRequestSchema);
      return c.json({ file: rejectMeaningDraft(dir, body) } satisfies MeaningReviewResponse);
    });
}
