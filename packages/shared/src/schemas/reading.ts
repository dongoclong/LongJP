/**
 * /api/reading – reading comprehension (specs.md S18 G2).
 * Flow: next → read + answer every question → one submit (server grades) → FSRS of the passage.
 */
import { z } from 'zod';
import { RATINGS } from '../answer-checker/rating';
import { JLPT_LEVELS, type JlptLevel, REGISTERS } from '../constants';

/** S18 G2: new passages per study day (own quota). */
export const READING_NEW_PER_DAY = { default: 2, min: 1, max: 10 } as const;
/** Suggested reading speed (characters per minute) by level; passages without a level use N3. */
export const READING_SUGGESTED_CPM: Record<JlptLevel, number> = {
  N5: 100,
  N4: 150,
  N3: 200,
  N2: 300,
  N1: 400,
};
/** Extra suggested time per question, in seconds. */
export const READING_SECONDS_PER_QUESTION = 30;
export const READING_MAX_SECONDS = 7200;
/** Attempts shown in the trend; the average speed uses the last READING_AVG_OF. */
export const READING_TREND_SIZE = 10;
export const READING_AVG_OF = 5;

/** Suggested time (S18 G2), rounded up to a multiple of 30 seconds. */
export function readingSuggestedSeconds(
  charCount: number,
  questions: number,
  level: JlptLevel | null,
): number {
  const cpm = READING_SUGGESTED_CPM[level ?? 'N3'];
  const raw = (charCount / cpm) * 60 + questions * READING_SECONDS_PER_QUESTION;
  return Math.max(30, Math.ceil(raw / 30) * 30);
}

/** Characters per minute, rounded. */
export function readingSpeed(charCount: number, seconds: number): number {
  return Math.round((charCount * 60) / Math.max(1, seconds));
}

export const readingTrendPointSchema = z.object({
  attemptId: z.number().int(),
  studyDay: z.string(),
  passageId: z.string(),
  cpm: z.number().int(),
  correct: z.number().int(),
  total: z.number().int(),
});
export type ReadingTrendPoint = z.infer<typeof readingTrendPointSchema>;

export const readingSummarySchema = z.object({
  due: z.number().int(),
  /** New passages available now (within today's new limit). */
  fresh: z.number().int(),
  newToday: z.number().int(),
  newPerDay: z.number().int(),
  /** Reviewed reading passages in content. */
  total: z.number().int(),
  /** Oldest first, at most READING_TREND_SIZE. */
  trend: z.array(readingTrendPointSchema),
  /** Average characters/minute of the last READING_AVG_OF attempts; null before the first. */
  avgCpm: z.number().int().nullable(),
});
export type ReadingSummary = z.infer<typeof readingSummarySchema>;

export const readingQuestionSchema = z.object({
  id: z.string(),
  promptJa: z.string(),
  choices: z.array(z.string()),
});

/** A passage as served before submitting: no answers, no Vietnamese summary. */
export const readingPassageSchema = z.object({
  id: z.string(),
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  register: z.enum(REGISTERS),
  ja: z.string(),
  charCount: z.number().int(),
  suggestedSeconds: z.number().int(),
  questions: z.array(readingQuestionSchema),
  isNew: z.boolean(),
});
export type ReadingPassage = z.infer<typeof readingPassageSchema>;

export const readingNextResponseSchema = z.object({
  passage: readingPassageSchema.nullable(),
  /** Why there is no passage: all done for now, none in content, or today's new limit reached. */
  reason: z.enum(['done', 'empty', 'new-limit']).nullable(),
});
export type ReadingNextResponse = z.infer<typeof readingNextResponseSchema>;

export const readingAnswerRequestSchema = z.object({
  passageId: z.string().min(1),
  /** Chosen choice index (0-based) for each question, in order; null = left blank. */
  answers: z.array(z.number().int().min(0).nullable()),
  seconds: z.number().int().min(1).max(READING_MAX_SECONDS),
});
export type ReadingAnswerRequest = z.infer<typeof readingAnswerRequestSchema>;

export const readingResultSchema = z.object({
  passageId: z.string(),
  correct: z.number().int(),
  total: z.number().int(),
  rating: z.enum(RATINGS),
  due: z.string(),
  seconds: z.number().int(),
  suggestedSeconds: z.number().int(),
  cpm: z.number().int(),
  vi: z.string().nullable(),
  questions: z.array(
    readingQuestionSchema.extend({
      /** Right choice, 0-based. */
      answer: z.number().int(),
      chosen: z.number().int().nullable(),
      correct: z.boolean(),
    }),
  ),
});
export type ReadingResult = z.infer<typeof readingResultSchema>;
