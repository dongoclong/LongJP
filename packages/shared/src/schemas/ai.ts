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
