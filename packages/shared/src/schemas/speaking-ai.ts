/** Nói với AI (specs.md S19 "Chi tiết (c)", G8b): role-play scenarios spoken by voice. */
import { z } from 'zod';
import { AI_NOTICES } from './writing';

export const speakingScenarioSchema = z.object({
  exerciseId: z.string(),
  jlptLevel: z.string().nullable(),
  register: z.string(),
  promptVi: z.string(),
  aiRole: z.string(),
  userRole: z.string(),
  goalVi: z.string(),
});
export type SpeakingScenario = z.infer<typeof speakingScenarioSchema>;

export const speakingScenariosSchema = z.object({
  /** AI off / out of today's calls → the tab points to typed role-play instead. */
  aiNotice: z.enum(AI_NOTICES).nullable(),
  scenarios: z.array(speakingScenarioSchema),
});
export type SpeakingScenarios = z.infer<typeof speakingScenariosSchema>;

/** "Thêm vào hàng ôn" for one better sentence of the end-of-session review (S13). */
export const speakingPhraseAddRequestSchema = z
  .object({
    /** Index into the review's `better` list. */
    index: z.number().int().min(0),
    recorded: z.string().trim().min(1).max(500),
    correct: z.string().trim().min(1).max(500),
  })
  .strict();
export type SpeakingPhraseAddRequest = z.infer<typeof speakingPhraseAddRequestSchema>;

export const speakingPhraseAddResponseSchema = z.object({ itemId: z.string() });
export type SpeakingPhraseAddResponse = z.infer<typeof speakingPhraseAddResponseSchema>;
