/**
 * Periodic tests – specs.md S10, S10.2 (M5: kanji test and end-of-session quiz, 漢字読み / 表記)
 * and JLPT mock tests (M7, S9, S19 "Chi tiết (h)").
 * The paper never carries the right answers; they come back only in the result after hand-in.
 */
import { z } from 'zod';
import { JLPT_LEVELS } from '../constants';
import { LISTENING_SECTIONS } from './content/questions';
import {
  MOCK_KINDS,
  MOCK_LEVELS,
  MOCK_SECTIONS,
  type MockQuestionType,
  mockSectionStateSchema,
} from './mock';

export const TEST_KINDS = ['kanji', 'session_quiz', 'mini_mock', 'full_mock'] as const;
export type TestKind = (typeof TEST_KINDS)[number];
export const TEST_QUESTION_TYPES = [
  '漢字読み',
  '表記',
  '語形成',
  '文脈規定',
  '言い換え類義',
  '用法',
  '文法形式の判断',
  '文の組み立て',
  '文章の文法',
  '読解',
  '聴解',
] as const satisfies readonly MockQuestionType[];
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

const scriptSchema = z.object({
  speakers: z.array(z.object({ id: z.string(), name: z.string(), voice: z.string().optional() })),
  lines: z.array(z.object({ speaker: z.string(), ja: z.string() })),
  questionJa: z.string(),
});

export const testQuestionSchema = z.object({
  position: z.number().int(),
  questionType,
  /** 漢字読み / 表記: the sentence around the underlined word; null for the other types. */
  prompt: promptSchema.nullable(),
  /** Mocks: timed part of the paper and, for 聴解, its kind. */
  section: z.enum(MOCK_SECTIONS).optional(),
  listening: z.enum(LISTENING_SECTIONS).optional(),
  /** The question line: sentence with `（　）` / `[[…]]` / `[_]` marks, the word (用法), or the passage question. */
  textJa: z.string().optional(),
  /** Shared passage (読解, 文章の文法): questions with the same key belong to one text. */
  passage: z.object({ key: z.string(), title: z.string().nullable(), text: z.string() }).optional(),
  /** 聴解 script – read aloud (TTS), shown only in the result. */
  script: scriptSchema.optional(),
  /** 発話表現 / 即時応答: choices are only read aloud, not printed. */
  spokenChoices: z.boolean().optional(),
  choices: z.array(z.string()).min(2).max(4),
  /** 0–3 once answered. */
  choice: z.number().int().min(0).max(3).nullable(),
  flagged: z.boolean(),
});
export type TestQuestion = z.infer<typeof testQuestionSchema>;

export const testPaperSchema = z.object({
  id: z.number().int(),
  kind: testKind,
  /** Mocks only. */
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  startedAt: z.string(),
  /** null = no time limit (session quiz) or no clock running (full mock between two parts). */
  deadline: z.string().nullable(),
  /** Full mocks: the timed parts; `questions` holds only those of the running part. */
  sections: z.array(mockSectionStateSchema).optional(),
  questions: z.array(testQuestionSchema),
});
export type TestPaper = z.infer<typeof testPaperSchema>;

const partScore = z.object({ questionType, correct: z.number(), total: z.number() });
const mockEstimateSchema = z.object({
  level: z.enum(MOCK_LEVELS),
  mini: z.boolean(),
  sections: z.array(
    z.object({
      key: z.enum(['language-reading', 'language', 'reading', 'listening']),
      label: z.string(),
      correct: z.number(),
      total: z.number(),
      score: z.number(),
      max: z.number(),
      minimum: z.number(),
      passed: z.boolean(),
    }),
  ),
  score: z.number(),
  max: z.number(),
  pass: z.number(),
  passed: z.boolean(),
});

export const testScoreSchema = z.object({
  parts: z.array(partScore),
  correct: z.number(),
  total: z.number(),
  /** Mocks: JLPT score estimate (S19 "Chi tiết (h)"). */
  jlpt: mockEstimateSchema.optional(),
});
export type TestScore = z.infer<typeof testScoreSchema>;

export const testResultSchema = z.object({
  id: z.number().int(),
  kind: testKind,
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  startedAt: z.string(),
  finishedAt: z.string(),
  score: testScoreSchema,
  questions: z.array(
    testQuestionSchema.extend({
      answer: z.number().int().min(0).max(3),
      correct: z.boolean(),
      /** The word / grammar point asked; null for questions without one (読解, 聴解…). */
      item: z
        .object({
          id: z.string(),
          label: z.string(),
          reading: z.string().nullable(),
          meaning: z.string().nullable(),
        })
        .nullable(),
      /** Bank questions: why the answer is right. */
      explanationVi: z.string().nullable().optional(),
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
    /** Size and time of the next test (Settings). */
    maxQuestions: z.number(),
    minutes: z.number(),
  }),
  sessionQuiz: z.object({
    /** Enough recent words for ≥ 3 questions and no quiz handed in today. */
    available: z.boolean(),
    questionCount: z.number(),
    openTestId: z.number().int().nullable(),
  }),
  /** The one mock to do now (S19 "Chi tiết (h2)"), or null. */
  mock: z
    .object({
      kind: z.enum(MOCK_KINDS),
      level: z.enum(MOCK_LEVELS),
      questionCount: z.number(),
      minutes: z.number(),
      openTestId: z.number().int().nullable(),
      /** Days to the declared exam, null without one (or for a mini mock outside the window). */
      daysToExam: z.number().int().nullable(),
    })
    .nullable(),
});
export type TestsDueResponse = z.infer<typeof testsDueResponseSchema>;

export const createTestRequestSchema = z
  .object({ kind: testKind, level: z.enum(MOCK_LEVELS).optional() })
  .strict()
  .refine((r) => (r.kind === 'mini_mock' || r.kind === 'full_mock') === (r.level !== undefined), {
    message: 'level is required for mock tests and only for them',
    path: ['level'],
  });
export type CreateTestRequest = z.infer<typeof createTestRequestSchema>;

/** A question type the bank cannot fill yet: reviewed questions needed vs. available. */
export const mockShortageSchema = z.object({
  questionType,
  listening: z.enum(LISTENING_SECTIONS).optional(),
  needed: z.number(),
  available: z.number(),
});
export type MockShortage = z.infer<typeof mockShortageSchema>;

/** The JLPT exam Long registered for (Settings). */
const examSchema = z.strictObject({
  level: z.enum(MOCK_LEVELS),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type ExamSetting = z.infer<typeof examSchema>;

const mockOfferSchema = z.object({
  /** Reviewed questions are enough for every part. */
  canStart: z.boolean(),
  shortages: z.array(mockShortageSchema),
  questionCount: z.number(),
  minutes: z.number(),
  openTestId: z.number().int().nullable(),
  last: z
    .object({
      id: z.number().int(),
      finishedAt: z.string(),
      score: z.number(),
      max: z.number(),
      passed: z.boolean(),
    })
    .nullable(),
});

/** GET /api/tests/mocks – the Mock screen (S19 "Chi tiết (h)"). */
export const mocksResponseSchema = z.object({
  levels: z.array(
    z.object({
      level: z.enum(MOCK_LEVELS),
      mini: mockOfferSchema.extend({
        /** 14 days without a handed-in mini mock of this level. */
        due: z.boolean(),
      }),
      full: mockOfferSchema.extend({
        /** S9: coverage ≥ 80% in all three parts and the checklist complete. */
        ready: z.boolean(),
        /** Last 6 weeks before the exam of this level: none handed in for 7 days. */
        due: z.boolean(),
      }),
    }),
  ),
  /** The declared exam (S19 "Chi tiết (h2)"). */
  exam: examSchema.extend({ daysLeft: z.number().int() }).nullable(),
});
export type MocksResponse = z.infer<typeof mocksResponseSchema>;
export const answerTestRequestSchema = z
  .object({
    position: z.number().int().min(0),
    choice: z.number().int().min(0).max(3).nullable().optional(),
    flagged: z.boolean().optional(),
    durationMs: z.number().int().min(0).optional(),
  })
  .strict();
export type AnswerTestRequest = z.infer<typeof answerTestRequestSchema>;
export const postponeTestRequestSchema = z.object({ kind: z.enum(['kanji', 'mock']) }).strict();
/** POST /api/tests/:id/section – full mock: lock the running part, or start the next one (S19 h2). */
export const testSectionRequestSchema = z.object({ action: z.enum(['finish', 'start']) }).strict();
export type TestSectionRequest = z.infer<typeof testSectionRequestSchema>;

/** Results of one kind of test (mocks: one level) over time, oldest first (S10.2 "Xu hướng"). */
export const testTrendSchema = z.object({
  kind: testKind,
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  /** Mocks: pass mark as a share of the maximum. */
  passShare: z.number().nullable(),
  points: z.array(
    z.object({
      id: z.number().int(),
      finishedAt: z.string(),
      /** Right answers (kanji test, quiz) or the estimated score (mocks). */
      value: z.number(),
      max: z.number(),
    }),
  ),
});
export type TestTrend = z.infer<typeof testTrendSchema>;
export const TREND_POINTS = 10;
/** GET /api/tests/history */
export const testHistorySchema = z.object({ trends: z.array(testTrendSchema) });
export type TestHistory = z.infer<typeof testHistorySchema>;

// --- settings (Cài đặt → "Kiểm tra", S12, S19 "Chi tiết (h2)") -----------------------------------

export const TEST_SETTING_LIMITS = {
  kanjiIntervalDays: { min: 1, max: 14 },
  kanjiMaxQuestions: { min: 5, max: 50 },
  kanjiMinutes: { min: 5, max: 60 },
  quizMaxQuestions: { min: 3, max: 20 },
  miniMockIntervalDays: { min: 7, max: 60 },
} as const;
export type TestSettingKey = keyof typeof TEST_SETTING_LIMITS;

const settingNumber = (key: TestSettingKey) =>
  z.number().int().min(TEST_SETTING_LIMITS[key].min).max(TEST_SETTING_LIMITS[key].max);
const testSettingNumbers = {
  kanjiIntervalDays: settingNumber('kanjiIntervalDays'),
  kanjiMaxQuestions: settingNumber('kanjiMaxQuestions'),
  kanjiMinutes: settingNumber('kanjiMinutes'),
  quizMaxQuestions: settingNumber('quizMaxQuestions'),
  miniMockIntervalDays: settingNumber('miniMockIntervalDays'),
};
export const testSettingsSchema = z.object({
  /** Declared JLPT exam; null = none (or its day has passed). */
  exam: examSchema.nullable(),
  studyDay: z.string(),
  ...testSettingNumbers,
});
export type TestSettings = z.infer<typeof testSettingsSchema>;
/** PUT /api/settings/tests – `exam: null` clears it; its date must be today or later. */
export const updateTestSettingsRequestSchema = z
  .object({ exam: examSchema.nullable(), ...testSettingNumbers })
  .partial()
  .strict();
export type UpdateTestSettingsRequest = z.infer<typeof updateTestSettingsRequestSchema>;
