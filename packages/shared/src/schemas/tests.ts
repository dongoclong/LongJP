/**
 * Periodic tests – specs.md S10, S10.2 (M5: kanji test and end-of-session quiz, 漢字読み / 表記).
 * The paper never carries the right answers; they come back only in the result after hand-in.
 */
import { z } from 'zod';

export const TEST_KINDS = ['kanji', 'session_quiz'] as const;
export type TestKind = (typeof TEST_KINDS)[number];
export const TEST_QUESTION_TYPES = ['漢字読み', '表記'] as const;
export type TestQuestionType = (typeof TEST_QUESTION_TYPES)[number];

/** S10.2 defaults (S12). */
export const KANJI_TEST = {
  intervalDays: 3,
  maxQuestions: 25,
  minKanji: 5,
  timeLimitMinutes: 12,
  newShare: 0.6,
  weakWindowDays: 14,
} as const;
export const SESSION_QUIZ = { maxQuestions: 10, minQuestions: 3, recentDays: 3 } as const;

const testKind = z.enum(TEST_KINDS);
const questionType = z.enum(TEST_QUESTION_TYPES);

/** Sentence split around the underlined word; null → the word is shown alone. */
const promptSchema = z.object({
  before: z.string(),
  /** Underlined: the word (漢字読み) or its reading in hiragana (表記). */
  target: z.string(),
  after: z.string(),
  /** Tatoeba sentence ID for the credit line, null when there is no sentence. */
  sentenceId: z.string().nullable(),
});

export const testQuestionSchema = z.object({
  position: z.number().int(),
  questionType,
  prompt: promptSchema,
  choices: z.array(z.string()).length(4),
  /** 0–3 once answered. */
  choice: z.number().int().min(0).max(3).nullable(),
  flagged: z.boolean(),
});
export type TestQuestion = z.infer<typeof testQuestionSchema>;

export const testPaperSchema = z.object({
  id: z.number().int(),
  kind: testKind,
  startedAt: z.string(),
  /** null = no time limit (session quiz). */
  deadline: z.string().nullable(),
  questions: z.array(testQuestionSchema),
});
export type TestPaper = z.infer<typeof testPaperSchema>;

const partScore = z.object({ questionType, correct: z.number(), total: z.number() });
export const testScoreSchema = z.object({
  parts: z.array(partScore),
  correct: z.number(),
  total: z.number(),
});
export type TestScore = z.infer<typeof testScoreSchema>;

export const testResultSchema = z.object({
  id: z.number().int(),
  kind: testKind,
  startedAt: z.string(),
  finishedAt: z.string(),
  score: testScoreSchema,
  questions: z.array(
    testQuestionSchema.extend({
      answer: z.number().int().min(0).max(3),
      correct: z.boolean(),
      item: z.object({
        id: z.string(),
        label: z.string(),
        reading: z.string().nullable(),
        meaning: z.string().nullable(),
      }),
    }),
  ),
  /** Cards set due now because of wrong answers (S10.1). */
  madeDue: z.number(),
});
export type TestResult = z.infer<typeof testResultSchema>;

export const testResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('open'), paper: testPaperSchema }),
  z.object({ status: z.literal('finished'), result: testResultSchema }),
]);
export type TestResponse = z.infer<typeof testResponseSchema>;

export const testsDueResponseSchema = z.object({
  kanji: z.object({
    due: z.boolean(),
    /** Kanji the next test can use (≥ 5 needed). */
    kanjiCount: z.number(),
    /** First study day it is (or will be) due; null before any kanji is learned. */
    dueDay: z.string().nullable(),
    openTestId: z.number().int().nullable(),
  }),
  sessionQuiz: z.object({
    /** Enough recent words for ≥ 3 questions and no quiz handed in today. */
    available: z.boolean(),
    questionCount: z.number(),
    openTestId: z.number().int().nullable(),
  }),
});
export type TestsDueResponse = z.infer<typeof testsDueResponseSchema>;

export const createTestRequestSchema = z.object({ kind: testKind }).strict();
export const answerTestRequestSchema = z
  .object({
    position: z.number().int().min(0),
    choice: z.number().int().min(0).max(3).nullable().optional(),
    flagged: z.boolean().optional(),
    durationMs: z.number().int().min(0).optional(),
  })
  .strict();
export type AnswerTestRequest = z.infer<typeof answerTestRequestSchema>;
export const postponeTestRequestSchema = z.object({ kind: z.literal('kanji') }).strict();
