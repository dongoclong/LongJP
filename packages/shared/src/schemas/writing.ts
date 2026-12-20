/**
 * /api/writing – writing practice and role-play (specs.md S16 phần 2, S7.1).
 * Flow: next → answer (saved first) → AI grade, or model answer + self-grade → FSRS of the exercise.
 */
import { z } from 'zod';
import { RATINGS } from '../answer-checker/rating';
import { EXERCISE_KINDS, JLPT_LEVELS, REGISTERS } from '../constants';
import { aiGradeSchema, roleplayReviewSchema } from './ai';

/** specs.md S16 phần 2: new writing exercises per study day (own quota, not Lesson's). */
export const WRITING_NEW_PER_DAY = { default: 5, min: 1, max: 30 } as const;
/** Long's turns in one role-play at most. */
export const ROLEPLAY_MAX_TURNS = 8;

export const SELF_RATINGS = ['good', 'ok', 'not-yet'] as const;
export type SelfRating = (typeof SELF_RATINGS)[number];

/** Why the exercise is self-graded instead of AI-graded (S7.1). */
export const AI_NOTICES = ['disabled', 'limit', 'error'] as const;
export type AiNotice = (typeof AI_NOTICES)[number];

export const writingSummarySchema = z.object({
  /** ai when the next answer would be AI-graded; otherwise self + the reason. */
  mode: z.enum(['ai', 'self']),
  aiNotice: z.enum(AI_NOTICES).nullable(),
  kinds: z.array(
    z.object({
      kind: z.enum(EXERCISE_KINDS),
      due: z.number().int(),
      /** New exercises available now (within today's new limit). */
      fresh: z.number().int(),
      /** Hidden while AI is off: no model answer to self-grade with (S7.1). */
      needsAi: z.number().int(),
    }),
  ),
  newToday: z.number().int(),
  newPerDay: z.number().int(),
});
export type WritingSummary = z.infer<typeof writingSummarySchema>;

export const roleplayInfoSchema = z.object({
  aiRole: z.string(),
  userRole: z.string(),
  goalVi: z.string(),
  opening: z.string(),
  maxTurns: z.number().int(),
});

export const writingExerciseSchema = z.object({
  id: z.string(),
  kind: z.enum(EXERCISE_KINDS),
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  register: z.enum(REGISTERS),
  title: z.string().nullable(),
  promptVi: z.string(),
  sourceJa: z.string().nullable(),
  checklist: z.array(z.string()),
  roleplay: roleplayInfoSchema.nullable(),
  isNew: z.boolean(),
});
export type WritingExercise = z.infer<typeof writingExerciseSchema>;

export const writingNextQuerySchema = z.object({ kind: z.enum(EXERCISE_KINDS).optional() });
export const writingNextResponseSchema = z.object({
  exercise: writingExerciseSchema.nullable(),
  /**
   * Why there is nothing: new-limit = today's new quota used up; done = every exercise has a
   * card and none is due; empty = no reviewed exercise of this kind at all.
   */
  reason: z.enum(['new-limit', 'done', 'empty']).nullable(),
});
export type WritingNextResponse = z.infer<typeof writingNextResponseSchema>;

const answerText = z.string().trim().min(1).max(4000);

export const writingAnswerRequestSchema = z
  .object({ exerciseId: z.string().min(1), answer: answerText })
  .strict();
export const writingRetryRequestSchema = z.object({ answer: answerText }).strict();
export const writingSelfGradeRequestSchema = z
  .object({ selfRating: z.enum(SELF_RATINGS) })
  .strict();
export const roleplayStartRequestSchema = z.object({ exerciseId: z.string().min(1) }).strict();
export const roleplayTurnRequestSchema = z.object({ text: answerText }).strict();

export const roleplayTurnSchema = z.object({ role: z.enum(['ai', 'user']), text: z.string() });

export const writingAttemptSchema = z.object({
  attemptId: z.number().int(),
  exerciseId: z.string(),
  kind: z.enum(EXERCISE_KINDS),
  mode: z.enum(['ai', 'self']),
  /** open: waiting for a self-grade or the end of a role-play; retry: AI said near (S4.2). */
  status: z.enum(['open', 'retry', 'done']),
  aiNotice: z.enum(AI_NOTICES).nullable(),
  /** AI grade; on `retry` without suggestion_ja (no answer given away). */
  grade: aiGradeSchema.nullable(),
  /** Shown once the answer is in (never on `retry`). */
  modelAnswers: z.array(z.string()),
  /** translate-ja: key terms and their Vietnamese, shown with the model answers. */
  terms: z.array(z.object({ ja: z.string(), vi: z.string() })),
  rating: z.enum(RATINGS).nullable(),
  nextDue: z.string().nullable(),
  // role-play
  turns: z.array(roleplayTurnSchema).nullable(),
  turnsLeft: z.number().int().nullable(),
  /** The conversation reached its end (goal, AI said done, or no turn left). */
  finished: z.boolean(),
  /** Self mode: the model reply for each of Long's turns so far. */
  modelTurns: z.array(z.object({ modelJa: z.string(), hintVi: z.string().nullable() })),
  /** Self mode: hint for Long's next turn. */
  nextHintVi: z.string().nullable(),
  review: roleplayReviewSchema.nullable(),
});
export type WritingAttempt = z.infer<typeof writingAttemptSchema>;
