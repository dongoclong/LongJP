/**
 * Mining (business.md §8.1, specs.md S8.3, S11, S16): paste a work document, split it on this
 * machine, pick unknown words. The pasted text stays in user.db and never leaves the machine.
 */
import { z } from 'zod';
import { JLPT_LEVELS } from '../constants';

export const MINING_MAX_CHARS = 20_000;

export const miningParseRequestSchema = z
  .object({
    text: z.string().min(1).max(MINING_MAX_CHARS),
  })
  .strict();

export const MINING_WORD_STATUSES = ['known', 'queued', 'new', 'not-in-dictionary'] as const;

export const miningWordSchema = z.object({
  /** Dictionary form found in the text (食べた → 食べる). */
  lemma: z.string(),
  /** First form as it appears in the text. */
  surface: z.string(),
  /** Reading of the dictionary form (hiragana), '' when unknown. */
  reading: z.string(),
  count: z.number().int(),
  /** Sentence of the first occurrence – stays on this machine (S11). */
  sentence: z.string(),
  entSeq: z.number().int().nullable(),
  /** Form shown/asked when learned: the JMdict spelling matching the lemma. */
  form: z.string().nullable(),
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  /** known = learning/learned · queued = already waiting in the lesson queue · new · not found */
  status: z.enum(MINING_WORD_STATUSES),
  meaningsEn: z.array(z.string()),
});
export type MiningWord = z.infer<typeof miningWordSchema>;

export const miningParseResponseSchema = z.object({
  words: z.array(miningWordSchema),
});
export type MiningParseResponse = z.infer<typeof miningParseResponseSchema>;

export const miningAddRequestSchema = z
  .object({
    sourceLabel: z.string().max(200).optional(),
    sourceText: z.string().max(MINING_MAX_CHARS).optional(),
    words: z
      .array(
        z.object({
          entSeq: z.number().int(),
          form: z.string().min(1),
          reading: z.string().min(1),
          surface: z.string(),
          lemma: z.string(),
          sentence: z.string(),
        }),
      )
      .min(1)
      .max(200),
  })
  .strict();
export type MiningAddRequest = z.infer<typeof miningAddRequestSchema>;

export const miningAddResponseSchema = z.object({
  results: z.array(
    z.object({
      entSeq: z.number().int(),
      result: z.enum(['added', 'moved-up', 'already-learning']),
    }),
  ),
});
export type MiningAddResponse = z.infer<typeof miningAddResponseSchema>;
