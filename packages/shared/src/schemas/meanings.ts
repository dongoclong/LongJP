/**
 * /api/meanings – reviewing AI drafts of Vietnamese meanings (specs.md S16 phần 2). Drafts live
 * in content/overrides/meanings-vi/*.yaml (`reviewed: false`); accepting one writes the meanings
 * Long confirmed and `reviewed: true` into the same entry. Long commits the file and rebuilds.
 */
import { z } from 'zod';
import { JLPT_LEVELS } from '../constants';

export const meaningDraftSchema = z.object({
  form: z.string(),
  reading: z.string(),
  meaningsVi: z.array(z.string()),
  /** JMdict glosses from content.db, to check the draft against. */
  meaningsEn: z.array(z.string()),
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  /** null when the word is not in content.db (not built yet, or not a JLPT word). */
  itemId: z.string().nullable(),
});
export type MeaningDraft = z.infer<typeof meaningDraftSchema>;

export const meaningDraftsQuerySchema = z.object({ level: z.enum(JLPT_LEVELS).optional() });
export const meaningDraftsResponseSchema = z.object({
  drafts: z.array(meaningDraftSchema),
  /** Drafts waiting per level (all levels, for the tabs). */
  counts: z.array(z.object({ level: z.enum(JLPT_LEVELS).nullable(), count: z.number().int() })),
  /** Accepted (reviewed: true) entries in the files – the build only reads those. */
  reviewed: z.number().int(),
});
export type MeaningDraftsResponse = z.infer<typeof meaningDraftsResponseSchema>;

const wordRef = { form: z.string().min(1), reading: z.string().min(1) };
export const meaningReviewRequestSchema = z
  .object({
    ...wordRef,
    meaningsVi: z.array(z.string().trim().min(1).max(80)).min(1).max(5),
  })
  .strict();
export const meaningRejectRequestSchema = z.object(wordRef).strict();
export const meaningReviewResponseSchema = z.object({ file: z.string() });
export type MeaningReviewResponse = z.infer<typeof meaningReviewResponseSchema>;
