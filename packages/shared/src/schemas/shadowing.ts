/**
 * /api/shadowing – listen, say it along, grade yourself (specs.md S18 G8a). No microphone, no AI,
 * no automatic grading.
 */
import { z } from 'zod';
import { SELF_RATINGS } from './writing';

/** S18 G8a: sentences per session (`settings.shadowingPerSession`). */
export const SHADOWING_PER_SESSION = { default: 10, min: 5, max: 30 } as const;

export const shadowingSentenceSchema = z.object({
  /** `s:tatoeba:<id>` (example sentence of a learned word) or `u:<uuid>` (personal item). */
  id: z.string(),
  ja: z.string(),
  /** Kana reading for furigana, when the source has one. */
  reading: z.string().nullable(),
  vi: z.string().nullable(),
  source: z.enum(['sentence', 'personal']),
  /** The learned word this example sentence belongs to (null for personal items). */
  word: z.object({ itemId: z.string(), label: z.string() }).nullable(),
  /** Situation of a personal item (e.g. where the real-talk phrase came from). */
  situation: z.string().nullable(),
  lastRating: z.enum(SELF_RATINGS).nullable(),
});
export type ShadowingSentence = z.infer<typeof shadowingSentenceSchema>;

export const shadowingSessionSchema = z.object({
  sentences: z.array(shadowingSentenceSchema),
  /** Every sentence that can be shadowed now (learned words + personal items). */
  available: z.number().int(),
  practicedToday: z.number().int(),
});
export type ShadowingSession = z.infer<typeof shadowingSessionSchema>;

export const shadowingLogRequestSchema = z
  .object({ itemId: z.string().min(1), selfRating: z.enum(SELF_RATINGS) })
  .strict();
export type ShadowingLogRequest = z.infer<typeof shadowingLogRequestSchema>;

export const shadowingLogResponseSchema = z.object({ practicedToday: z.number().int() });
export type ShadowingLogResponse = z.infer<typeof shadowingLogResponseSchema>;
