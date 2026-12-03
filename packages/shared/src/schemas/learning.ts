/**
 * Request/response schemas of the learning API (architecture.md §6): lessons, reviews, items,
 * dashboard, coverage. The web app reuses the inferred types.
 */
import { z } from 'zod';
import { CARD_TYPES, ERROR_TYPES, ITEM_TYPES, JLPT_LEVELS, REGISTERS } from '../constants';

const cardType = z.enum(Object.keys(CARD_TYPES) as [keyof typeof CARD_TYPES]);
const inputMode = z.enum(['kana', 'ime', 'vi', 'choice']);
const jlptLevel = z.enum(JLPT_LEVELS);

export const quotaSchema = z.object({ limit: z.number(), used: z.number(), remaining: z.number() });

export const checkInputSchema = z.object({
  cardType,
  inputMode,
  accepted: z.array(z.string()),
  otherValid: z.array(z.string()).optional(),
  acceptedReadings: z.array(z.string()).optional(),
  nearMiss: z.array(z.object({ answer: z.string(), hint: z.string() })).optional(),
  confusableGroups: z.array(z.array(z.string())).optional(),
  altRegisters: z.array(z.object({ register: z.enum(REGISTERS), ja: z.string() })).optional(),
});

export const questionSchema = z.object({
  cardId: z.string(),
  itemId: z.string(),
  cardType,
  inputMode,
  prompt: z.object({
    text: z.string(),
    sub: z.string().optional(),
    asking: z.enum(['on', 'kun']).optional(),
    audioText: z.string().optional(),
  }),
  choices: z.array(z.string()).optional(),
  check: checkInputSchema,
  questionId: z.string().optional(),
});
export type QuestionDto = z.infer<typeof questionSchema>;

const strings = z.array(z.string());
export const itemDetailSchema = z.object({
  id: z.string(),
  type: z.enum(ITEM_TYPES),
  jlptLevel: jlptLevel.nullable(),
  register: z.string(),
  tracks: strings,
  rules: z.array(
    z.object({ id: z.string(), title: z.string().nullable(), note: z.string().nullable() }),
  ),
  requires: strings,
  kanji: z
    .object({
      char: z.string(),
      onReadings: strings,
      kunReadings: strings,
      hanViet: strings,
      meaningsVi: strings.nullable(),
      meaningsEn: strings,
      strokeCount: z.number().nullable(),
      components: strings,
      taughtOn: strings.nullable(),
      taughtKun: strings.nullable(),
    })
    .optional(),
  vocab: z
    .object({
      entSeq: z.number(),
      form: z.string(),
      reading: z.string(),
      forms: strings,
      readings: strings,
      meaningsVi: strings.nullable(),
      synonymsVi: strings.nullable(),
      meaningsEn: strings,
      pos: strings,
    })
    .optional(),
  grammar: z
    .object({
      pattern: z.string(),
      structure: z.string(),
      explanationVi: z.string(),
      notes: z.string().nullable(),
      examples: z.array(z.object({ ja: z.string(), vi: z.string(), register: z.string() })),
      questions: z.array(
        z.object({
          id: z.string(),
          sentenceWithBlank: z.string(),
          accepted: strings,
          nearMiss: z.array(z.object({ answer: z.string(), hint: z.string() })),
          contrastWith: z.string().nullable(),
          vi: z.string(),
        }),
      ),
    })
    .optional(),
  rule: z
    .object({
      ruleType: z.string(),
      title: z.string(),
      explanationVi: z.string(),
      examples: z.array(z.object({ item: z.string(), note: z.string().optional() })),
      exceptions: z.array(z.object({ item: z.string(), note: z.string().optional() })),
      question: z.object({ promptVi: z.string(), input: z.string(), accepted: strings }).nullable(),
    })
    .optional(),
});
export type ItemDetailDto = z.infer<typeof itemDetailSchema>;

// --- lessons -------------------------------------------------------------------------------------

export const lessonsNextResponseSchema = z.object({
  batch: z
    .object({ ruleId: z.string().nullable(), itemIds: strings, newCards: z.number() })
    .nullable(),
  /** Why there is no batch: nothing available, or the new-card limit of today is used up. */
  reason: z.enum(['empty', 'quota']).nullable(),
  quota: quotaSchema,
  available: z.number(),
  items: z.array(itemDetailSchema),
});
export type LessonsNextResponse = z.infer<typeof lessonsNextResponseSchema>;

export const completeLessonRequestSchema = z.object({
  itemIds: z.array(z.string().min(1)).min(1).max(50),
});
export type CompleteLessonRequest = z.infer<typeof completeLessonRequestSchema>;

export const completeLessonResponseSchema = z.object({
  itemIds: strings,
  cardIds: strings,
  quota: quotaSchema,
});
export type CompleteLessonResponse = z.infer<typeof completeLessonResponseSchema>;

// --- reviews -------------------------------------------------------------------------------------

export const dueReviewsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const dueReviewsResponseSchema = z.object({
  total: z.number(),
  questions: z.array(questionSchema),
});
export type DueReviewsResponse = z.infer<typeof dueReviewsResponseSchema>;

export const answerRequestSchema = z.object({
  answer: z.string().max(500),
  mode: z.enum(['lesson', 'review', 'practice']).default('review'),
  /** The first answer, when this is the retry after "near". */
  firstAttempt: z.string().max(500).optional(),
  easy: z.boolean().optional(),
  durationMs: z.number().int().min(0).max(3_600_000).optional(),
});
export type AnswerRequest = z.input<typeof answerRequestSchema>;

export const answerResponseSchema = z.object({
  result: z.enum(['correct', 'other', 'near', 'wrong']),
  errorType: z.enum(ERROR_TYPES).optional(),
  hint: z.string().optional(),
  otherWord: z.string().optional(),
  diff: z
    .array(z.object({ op: z.enum(['equal', 'missing', 'extra']), text: z.string() }))
    .optional(),
  graded: z.boolean(),
  retry: z.boolean(),
  rating: z.enum(['Again', 'Hard', 'Good', 'Easy']).optional(),
  logId: z.number().optional(),
  nextDue: z.string().optional(),
  accepted: strings.optional(),
  rules: z.array(z.object({ id: z.string(), title: z.string() })),
  foundations: strings,
});
export type AnswerResponse = z.infer<typeof answerResponseSchema>;

export const overrideResponseSchema = z.object({
  logId: z.number(),
  cardId: z.string(),
  rating: z.literal('Good'),
  nextDue: z.string(),
});
export type OverrideResponse = z.infer<typeof overrideResponseSchema>;

// --- dashboard and coverage ---------------------------------------------------------------------

export const dashboardResponseSchema = z.object({
  studyDay: z.string(),
  reviews: z.object({ dueNow: z.number(), dueLaterToday: z.number() }),
  lessons: z.object({
    available: z.number(),
    nextBatchSize: z.number(),
    /** "quota" → Dashboard shows "Đã đủ thẻ mới hôm nay" (S5.1). */
    reason: z.enum(['empty', 'quota']).nullable(),
    quota: quotaSchema,
  }),
  items: z.object({ learning: z.number(), learned: z.number() }),
});
export type DashboardResponse = z.infer<typeof dashboardResponseSchema>;

const coveragePart = z.object({ total: z.number(), learned: z.number(), solid: z.number() });
export const coverageResponseSchema = z.object({
  levels: z.array(
    z.object({
      level: jlptLevel,
      /** false → "Giáo trình chưa nhập đủ" and the full mock never opens by itself (S9). */
      complete: z.boolean(),
      source: z.string(),
      kanji: coveragePart,
      vocab: coveragePart,
      grammar: coveragePart,
      /** ≥ 80% learned in all three parts and the checklist is complete (S9). */
      fullMockReady: z.boolean(),
    }),
  ),
});
export type CoverageResponse = z.infer<typeof coverageResponseSchema>;
