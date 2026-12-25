/** AI features (specs.md S7, S11, S16) – request/response shapes. */
import { z } from 'zod';

export const aiStatusSchema = z.object({
  enabled: z.boolean(),
  model: z.string().nullable(),
  dailyLimit: z.number().int(),
  usedToday: z.number().int(),
});
export type AiStatus = z.infer<typeof aiStatusSchema>;

export const redactRequestSchema = z.object({ text: z.string().min(1).max(2000) }).strict();
export const redactResponseSchema = z.object({
  previewId: z.string(),
  /** Exactly what will be sent if Long confirms (S11). */
  text: z.string(),
  hidden: z.array(
    z.object({
      kind: z.enum(['email', 'phone', 'url', 'number', 'term']),
      count: z.number().int(),
    }),
  ),
});
export type RedactResponse = z.infer<typeof redactResponseSchema>;

export const explainRequestSchema = z.object({ previewId: z.string().uuid() }).strict();

export const sentenceExplanationSchema = z.object({
  translationVi: z.string(),
  words: z.array(z.object({ ja: z.string(), reading: z.string(), meaningVi: z.string() })),
  grammar: z.array(z.object({ pattern: z.string(), explanationVi: z.string() })),
  registerNote: z.string(),
});
export type SentenceExplanation = z.infer<typeof sentenceExplanationSchema>;

export const redactTermsSchema = z
  .object({ terms: z.array(z.string().trim().min(1).max(100)).max(200) })
  .strict();
export type RedactTerms = z.infer<typeof redactTermsSchema>;

// --- writing practice (specs.md S7.1, S16 phần 2) --------------------------------------------

export const AI_VERDICTS = ['correct', 'near', 'wrong'] as const;
const issue = z.object({ type: z.string(), text_vi: z.string() });

/** S7.1: the fixed JSON of a graded free answer (translation, register, email). */
export const aiGradeSchema = z.object({
  verdict: z.enum(AI_VERDICTS),
  issues: z.array(issue),
  suggestion_ja: z.string(),
  register_ok: z.boolean(),
});
export type AiGrade = z.infer<typeof aiGradeSchema>;

/** Free question in Telegram (bot level 3): the answer in Vietnamese, plain text. */
export const askAnswerSchema = z.object({ answer_vi: z.string() });
export type AskAnswer = z.infer<typeof askAnswerSchema>;

/** One reply of the AI in a role-play; `done` once the scenario reached its goal. */
export const roleplayReplySchema = z.object({ reply_ja: z.string(), done: z.boolean() });
export type RoleplayReply = z.infer<typeof roleplayReplySchema>;

/** Review at the end of a role-play: errors, keigo, more natural sentences per turn of Long. */
export const roleplayReviewSchema = z.object({
  verdict: z.enum(AI_VERDICTS),
  summary_vi: z.string(),
  issues: z.array(issue),
  better: z.array(
    z.object({ turn: z.number().int(), original: z.string(), suggestion_ja: z.string() }),
  ),
  register_ok: z.boolean(),
});
export type RoleplayReview = z.infer<typeof roleplayReviewSchema>;

/** Review of a spoken explanation or presentation (specs.md S21 levels 2–3). */
export const spokenReviewSchema = z.object({
  summary_vi: z.string(),
  /** One entry per checklist point, in order: covered or not, and why. */
  points: z.array(z.object({ ok: z.boolean(), note_vi: z.string() })),
  issues: z.array(issue),
  /** Sentences that could be said more naturally (Japanese talks only). */
  better: z.array(z.object({ original: z.string(), suggestion_ja: z.string() })),
  register_ok: z.boolean(),
});
export type SpokenReview = z.infer<typeof spokenReviewSchema>;
