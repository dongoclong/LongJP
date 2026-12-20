/**
 * /api/real-talk – after a real conversation, note what Long could not catch or could not say
 * (specs.md S18 G8c, S13). Sensitive (S11): never sent to AI, Telegram or logs.
 */
import { z } from 'zod';

export const REAL_TALK_KINDS = ['missed-hearing', 'could-not-say'] as const;
export type RealTalkKind = (typeof REAL_TALK_KINDS)[number];
/** Phrases in one session at most. */
export const REAL_TALK_MAX_PHRASES = 30;

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => s || null)
    .nullable()
    .optional();

export const realTalkPhraseInputSchema = z
  .object({
    kind: z.enum(REAL_TALK_KINDS),
    /** What Long noted: the Japanese he remembers, or the Vietnamese idea he wanted to say. */
    recorded: text(500),
    /** The right Japanese sentence, if he knows it already. */
    correct: optionalText(500),
  })
  .strict();

export const realTalkCreateSchema = z
  .object({
    /** YYYY-MM-DD; today's study day when left out. */
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    context: text(200),
    notes: optionalText(2000),
    phrases: z.array(realTalkPhraseInputSchema).min(1).max(REAL_TALK_MAX_PHRASES),
  })
  .strict();
export type RealTalkCreate = z.input<typeof realTalkCreateSchema>;

/** One proposal, added to the review queue by Long himself (S13) – edited first if needed. */
export const realTalkAddSchema = z
  .object({ recorded: text(500), correct: optionalText(500) })
  .strict();
export type RealTalkAdd = z.input<typeof realTalkAddSchema>;

export const realTalkCorrectSchema = z.object({ correct: text(500) }).strict();

export const realTalkPhraseSchema = z.object({
  index: z.number().int(),
  kind: z.enum(REAL_TALK_KINDS),
  recorded: z.string(),
  correct: z.string().nullable(),
  /** The personal item made from it (`u:<uuid>`), once Long added it. */
  itemId: z.string().nullable(),
});
export type RealTalkPhrase = z.infer<typeof realTalkPhraseSchema>;

export const realTalkLogSchema = z.object({
  id: z.number().int(),
  date: z.string(),
  context: z.string(),
  notes: z.string().nullable(),
  phrases: z.array(realTalkPhraseSchema),
});
export type RealTalkLog = z.infer<typeof realTalkLogSchema>;

/** A real-talk item still waiting for its right sentence (no card, no shadowing yet). */
export const realTalkPendingSchema = z.object({
  itemId: z.string(),
  situation: z.string(),
  kind: z.enum(REAL_TALK_KINDS),
  recorded: z.string(),
});
export type RealTalkPending = z.infer<typeof realTalkPendingSchema>;

export const realTalkListSchema = z.object({
  logs: z.array(realTalkLogSchema),
  pending: z.array(realTalkPendingSchema),
});
export type RealTalkList = z.infer<typeof realTalkListSchema>;
