/**
 * Request/response schemas of the learning API (architecture.md §6): lessons, reviews, items,
 * dashboard, coverage. The web app reuses the inferred types.
 */
import { z } from 'zod';
import {
  CARD_TYPES,
  ERROR_TYPES,
  ITEM_STATUSES,
  ITEM_TYPES,
  JLPT_LEVELS,
  LEARNING_LIMITS,
  REGISTERS,
} from '../constants';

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
  /** JLPT level of the item, shown on the study card. */
  level: jlptLevel.nullish(),
  cardType,
  inputMode,
  prompt: z.object({
    text: z.string(),
    sub: z.string().optional(),
    asking: z.enum(['on', 'kun']).optional(),
    audioText: z.string().optional(),
  }),
  /** Read aloud after the answer, for a word spelled like another one: its reading (S4.4). */
  speech: z.string().optional(),
  choices: z.array(z.string()).optional(),
  check: checkInputSchema,
  questionId: z.string().optional(),
  /** Rules of the item, shown after answering (key F). */
  rules: z.array(z.object({ id: z.string(), title: z.string() })),
});
export type QuestionDto = z.infer<typeof questionSchema>;

const strings = z.array(z.string());
const itemStatus = z.enum(ITEM_STATUSES);
const ratingName = z.enum(['Again', 'Hard', 'Good', 'Easy']);

/** FSRS state of one card, for the item page. */
export const cardProgressSchema = z.object({
  id: z.string(),
  cardType,
  due: z.string(),
  stability: z.number(),
  reps: z.number(),
  lapses: z.number(),
  /** 0 New, 1 Learning, 2 Review, 3 Relearning */
  state: z.number(),
  suspended: z.boolean(),
});

export const reviewHistoryEntrySchema = z.object({
  id: z.number(),
  cardId: z.string(),
  cardType,
  mode: z.enum(['lesson', 'review', 'practice']),
  answerText: z.string(),
  result: z.enum(['correct', 'near', 'wrong']),
  errorType: z.enum(ERROR_TYPES).nullable(),
  rating: ratingName.nullable(),
  overridden: z.boolean(),
  reviewedAt: z.string(),
});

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
  /** Easily confused items (item_links.confusable). */
  confusable: strings,
  /** Display text of every item ID this detail refers to (requires, confusable, rule members…). */
  labels: z.record(z.string(), z.string()),
  /** Learning status of the item; null = no progress row yet. */
  status: itemStatus.nullable(),
  /** Personal phrase (specs.md S13): what Long noted and the right sentence. */
  phrase: z
    .object({
      origin: z.string(),
      situation: z.string().nullable(),
      recorded: z.string().nullable(),
      correct: z.string(),
      kind: z.string().nullable(),
      aiSuggested: z.boolean(),
      /** Content phrases (`origin: content`): the Vietnamese meaning and the other registers. */
      vi: z.string().nullable(),
      altRegisters: z.array(z.object({ register: z.string(), ja: z.string() })),
    })
    .optional(),
  /** Culture story (business 7.1): what the lesson card shows before its quiz. */
  culture: z
    .object({
      title: z.string(),
      titleJa: z.string().nullable(),
      lessonVi: z.string(),
      phrases: z.array(z.object({ ja: z.string(), vi: z.string(), register: z.string() })),
    })
    .optional(),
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
      /** Read aloud: the spelling, or the reading when another word is spelled the same (S4.4). */
      speech: z.string(),
      /** Hán Việt of each kanji of the word that the kanji table has (specs.md S20). */
      kanjiHanViet: z.array(z.object({ char: z.string(), hanViet: strings })),
      /** Up to 2 Tatoeba sentences, ones with Vietnamese first; word at `start`/`length` of `ja`. */
      examples: z.array(
        z.object({
          id: z.string(),
          ja: z.string(),
          vi: z.string().nullable(),
          start: z.number(),
          length: z.number(),
        }),
      ),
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
      /** Items of the rule (rule_items) with their learning status. */
      members: z.array(
        z.object({
          id: z.string(),
          role: z.string(),
          note: z.string().nullable(),
          status: itemStatus.nullable(),
        }),
      ),
    })
    .optional(),
  /** Only on GET /api/items/:id and /api/rules/:id (not in lesson batches). */
  cards: z.array(cardProgressSchema).optional(),
  history: z.array(reviewHistoryEntrySchema).optional(),
  /** Rule page: answers of items in this rule (overridden answers count as correct). */
  accuracy: z.object({ correct: z.number(), total: z.number() }).optional(),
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
  /** Confirmation quiz: one question per new card, siblings apart (business 8.1). */
  questions: z.array(questionSchema),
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
  rating: ratingName.optional(),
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

// --- settings ------------------------------------------------------------------------------------

const range = z.object({ min: z.number(), max: z.number() });
export const settingsResponseSchema = z.object({
  newCardsPerDay: z.number(),
  unlockStabilityDays: z.number(),
  limits: z.object({ newCardsPerDay: range, unlockStabilityDays: range }),
});
export type SettingsResponse = z.infer<typeof settingsResponseSchema>;

const limited = (key: keyof typeof LEARNING_LIMITS) =>
  z.number().int().min(LEARNING_LIMITS[key].min).max(LEARNING_LIMITS[key].max);
export const updateSettingsRequestSchema = z
  .object({
    newCardsPerDay: limited('newCardsPerDay'),
    unlockStabilityDays: limited('unlockStabilityDays'),
  })
  .partial()
  .strict();
export type UpdateSettingsRequest = z.infer<typeof updateSettingsRequestSchema>;

// --- dashboard and coverage ---------------------------------------------------------------------

export const dashboardResponseSchema = z.object({
  studyDay: z.string(),
  reviews: z.object({
    dueNow: z.number(),
    dueLaterToday: z.number(),
    /** Cards answered this study day (Review + Lesson quiz) and not due again – the day ring (S20). */
    doneToday: z.number(),
  }),
  lessons: z.object({
    available: z.number(),
    nextBatchSize: z.number(),
    /** "quota" → Dashboard shows "Đã đủ thẻ mới hôm nay" (S5.1). */
    reason: z.enum(['empty', 'quota']).nullable(),
    quota: quotaSchema,
  }),
  items: z.object({ learning: z.number(), learned: z.number() }),
  /** S14 – fixed for the study day; null hides the block (no reviewed rule). */
  tipOfDay: z
    .object({
      ruleId: z.string(),
      title: z.string(),
      explanationVi: z.string(),
      /** null when chosen without enough data (no "Bạn sai x/y" line). */
      stats: z.object({ answers: z.number(), wrong: z.number() }).nullable(),
    })
    .nullable(),
  /** S14 – up to 3 ranked rules with the highest wrong rate, tip of the day excluded. */
  weakRules: z.array(
    z.object({ ruleId: z.string(), title: z.string(), answers: z.number(), wrong: z.number() }),
  ),
  /** A workplace story not read yet, or read long ago (S19 "Chi tiết (f)"). */
  culture: z.object({ id: z.string(), title: z.string(), unread: z.boolean() }).nullable(),
});
export type DashboardResponse = z.infer<typeof dashboardResponseSchema>;

// --- stats (business.md §10, brse-competency.md §8) ----------------------------------------------

const tally = { answers: z.number(), correct: z.number() };
export const statsResponseSchema = z.object({
  /** Window: study days from..to (inclusive); review_logs of lesson/review + test answers. */
  from: z.string(),
  to: z.string(),
  days: z.number(),
  /** Every rule answered in the window, weakest first; `ranked` = enough answers to compare (S14). */
  rules: z.array(
    z.object({
      ruleId: z.string(),
      title: z.string().nullable(),
      answers: z.number(),
      wrong: z.number(),
      ranked: z.boolean(),
    }),
  ),
  errorTypes: z.array(z.object({ errorType: z.enum(ERROR_TYPES), count: z.number() })),
  cardTypes: z.array(z.object({ cardType, ...tally })),
  levels: z.array(z.object({ level: jlptLevel.nullable(), ...tally })),
  /** Items answered wrong at least twice in the window, most wrong first (max 10). */
  repeated: z.array(
    z.object({ itemId: z.string(), label: z.string(), answers: z.number(), wrong: z.number() }),
  ),
});
export type StatsResponse = z.infer<typeof statsResponseSchema>;
export const statsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(7),
});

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
