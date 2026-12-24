/**
 * user.db – Long's progress. Precious: migrations only (drizzle-kit), never rebuilt (architecture.md §4.5).
 * Change this file → `pnpm db:generate` → review the SQL → commit → `pnpm db:migrate`.
 * Times are ISO 8601 UTC strings; `study_day` columns are getStudyDay() strings (YYYY-MM-DD).
 */
import type {
  CardType,
  ErrorType,
  ExerciseKind,
  ItemStatus,
  JlptLevel,
  RatingName,
} from '@nihongo/shared';
import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const json = <T>(name: string) => text(name, { mode: 'json' }).$type<T>();
const bool = (name: string) => integer(name, { mode: 'boolean' });
const createdAt = () =>
  text('created_at').notNull().default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`);

/** "Learned or not" lives here (specs.md S1.4). Transitions are one-way. */
export const itemProgress = sqliteTable(
  'item_progress',
  {
    itemId: text('item_id').primaryKey(),
    status: text('status').$type<ItemStatus>().notNull(),
    unlockedAt: text('unlocked_at'),
    unlockedReason: text('unlocked_reason').$type<'auto' | 'manual'>(),
    learnedAt: text('learned_at'),
  },
  (t) => [index('item_progress_status').on(t.status)],
);

/** Personal items that only exist for Long (specs.md S8.3, S13). */
export const userItems = sqliteTable('user_items', {
  itemId: text('item_id').primaryKey(),
  origin: text('origin')
    .$type<'mining' | 'speaking' | 'read-aloud' | 'real-talk' | 'manual'>()
    .notNull(),
  data: json<Record<string, unknown>>('data').notNull(),
  createdAt: createdAt(),
});

/** FSRS state per card; id = `<itemId>#<cardType>` (specs.md S5). state: 0 New, 1 Learning, 2 Review, 3 Relearning. */
export const cards = sqliteTable(
  'cards',
  {
    id: text('id').primaryKey(),
    itemId: text('item_id').notNull(),
    cardType: text('card_type').$type<CardType>().notNull(),
    due: text('due').notNull(),
    stability: real('stability').notNull(),
    difficulty: real('difficulty').notNull(),
    elapsedDays: integer('elapsed_days').notNull(),
    scheduledDays: integer('scheduled_days').notNull(),
    learningSteps: integer('learning_steps').notNull(),
    reps: integer('reps').notNull(),
    lapses: integer('lapses').notNull(),
    state: integer('state').notNull(),
    lastReview: text('last_review'),
    suspended: bool('suspended').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index('cards_due').on(t.suspended, t.due), index('cards_item').on(t.itemId)],
);

/**
 * FSRS schedule of a writing exercise (specs.md S16 phần 2) – one row per exercise Long started.
 * Separate from `cards`: never in the Review session, not counted in the daily new-card quota.
 */
export const exerciseCards = sqliteTable(
  'exercise_cards',
  {
    exerciseId: text('exercise_id').primaryKey(),
    due: text('due').notNull(),
    stability: real('stability').notNull(),
    difficulty: real('difficulty').notNull(),
    elapsedDays: integer('elapsed_days').notNull(),
    scheduledDays: integer('scheduled_days').notNull(),
    learningSteps: integer('learning_steps').notNull(),
    reps: integer('reps').notNull(),
    lapses: integer('lapses').notNull(),
    state: integer('state').notNull(),
    lastReview: text('last_review'),
    createdAt: createdAt(),
  },
  (t) => [index('exercise_cards_due').on(t.due)],
);

/**
 * Every try at a writing exercise. Long's answer is saved before any AI call (S7.1) and never
 * lost. Role-play keeps the whole conversation in `turns`. Answers are Long's own text (S11).
 */
export const exerciseAttempts = sqliteTable(
  'exercise_attempts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    exerciseId: text('exercise_id').notNull(),
    kind: text('kind').$type<ExerciseKind>().notNull(),
    /** ai = graded/played by the AI; self = model answer shown, Long grades himself (S7.1). */
    mode: text('mode').$type<'ai' | 'self'>().notNull(),
    /** open: waiting for a grade (or a retry after `near`, or a role-play in progress). */
    status: text('status').$type<'open' | 'retry' | 'done'>().notNull(),
    answer: text('answer'),
    /** Second try after an AI `near` (S4.2: correct → Hard, wrong → Again). */
    retryAnswer: text('retry_answer'),
    /** `end` marks the turn the conversation closed on (AI: goal reached; Long: finished early). */
    turns: json<{ role: 'ai' | 'user'; text: string; end?: boolean }[]>('turns'),
    verdict: text('verdict').$type<'correct' | 'near' | 'wrong'>(),
    aiResult: json<Record<string, unknown>>('ai_result'),
    selfRating: text('self_rating').$type<'good' | 'ok' | 'not-yet'>(),
    rating: text('rating').$type<RatingName>(),
    createdAt: createdAt(),
    gradedAt: text('graded_at'),
  },
  (t) => [index('exercise_attempts_exercise').on(t.exerciseId, t.createdAt)],
);

/** FSRS schedule of a reading passage (specs.md S18 G2) – one row per passage Long submitted. */
export const readingCards = sqliteTable(
  'reading_cards',
  {
    passageId: text('passage_id').primaryKey(),
    due: text('due').notNull(),
    stability: real('stability').notNull(),
    difficulty: real('difficulty').notNull(),
    elapsedDays: integer('elapsed_days').notNull(),
    scheduledDays: integer('scheduled_days').notNull(),
    learningSteps: integer('learning_steps').notNull(),
    reps: integer('reps').notNull(),
    lapses: integer('lapses').notNull(),
    state: integer('state').notNull(),
    lastReview: text('last_review'),
    createdAt: createdAt(),
  },
  (t) => [index('reading_cards_due').on(t.due)],
);

/** Every submitted reading passage: answers, time and speed (S18 G2 trend). */
export const readingAttempts = sqliteTable(
  'reading_attempts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    passageId: text('passage_id').notNull(),
    /** Chosen choice (0-based) per question; null = left blank. */
    answers: json<(number | null)[]>('answers').notNull(),
    correct: integer('correct').notNull(),
    total: integer('total').notNull(),
    seconds: integer('seconds').notNull(),
    charCount: integer('char_count').notNull(),
    cpm: integer('cpm').notNull(),
    rating: text('rating').$type<RatingName>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('reading_attempts_created').on(t.createdAt)],
);

/** Append-only answer history – source of every statistic; never updated or deleted. */
export const reviewLogs = sqliteTable(
  'review_logs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    cardId: text('card_id').notNull(),
    mode: text('mode').$type<'lesson' | 'review' | 'practice'>().notNull(),
    answerText: text('answer_text').notNull(),
    /** `other` is never logged (specs.md S4.2). */
    result: text('result').$type<'correct' | 'near' | 'wrong'>().notNull(),
    errorType: text('error_type').$type<ErrorType>(),
    /** Rules of the item at answer time only (specs.md S4.6). */
    ruleIds: json<string[]>('rule_ids').notNull(),
    rating: integer('rating'),
    overridden: bool('overridden').notNull().default(false),
    durationMs: integer('duration_ms'),
    reviewedAt: text('reviewed_at').notNull(),
    studyDay: text('study_day').notNull(),
    /** FSRS card state before this answer – for "Tôi đúng" undo and later parameter tuning. */
    cardBefore: json<Record<string, unknown>>('card_before'),
  },
  (t) => [
    index('review_logs_card').on(t.cardId, t.reviewedAt),
    index('review_logs_day').on(t.studyDay),
  ],
);

export const tests = sqliteTable('tests', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  kind: text('kind').$type<'session_quiz' | 'kanji' | 'mini_mock' | 'full_mock'>().notNull(),
  jlptLevel: text('jlpt_level').$type<JlptLevel>(),
  startedAt: text('started_at').notNull(),
  finishedAt: text('finished_at'),
  postponedTo: text('postponed_to'),
  /**
   * Hand-in time limit (kanji test: started + 12 min – specs.md S10.2); null = no limit.
   * Full mocks: the end of the running part, null between two parts (S19 "Chi tiết (h2)").
   */
  deadline: text('deadline'),
  /** Full mocks only: the timed parts (MockSectionState[] of @nihongo/shared). */
  sections: json<Record<string, unknown>[]>('sections_json'),
  scoreJson: json<Record<string, unknown>>('score_json'),
});

export const testAnswers = sqliteTable(
  'test_answers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    testId: integer('test_id').notNull(),
    /** Order of the question in the paper (0-based). */
    position: integer('position').notNull().default(0),
    itemId: text('item_id'),
    questionType: text('question_type').notNull(),
    choice: text('choice'),
    isCorrect: bool('is_correct'),
    flagged: bool('flagged').notNull().default(false),
    ruleIds: json<string[]>('rule_ids').notNull(),
    durationMs: integer('duration_ms'),
    /** The generated question (prompt, 4 options, right option, card to make due) – tests.ts. */
    question: json<Record<string, unknown>>('question'),
  },
  (t) => [index('test_answers_test').on(t.testId)],
);

/** Culture stories opened at least once (business.md 8: "chuyện văn hóa chưa đọc"). */
export const cultureReads = sqliteTable('culture_reads', {
  storyId: text('story_id').primaryKey(),
  readAt: text('read_at').notNull(),
});

/** One row per study day touched by the streak logic (specs.md S3); totals live in settings. */
export const streak = sqliteTable('streak', {
  studyDay: text('study_day').primaryKey(),
  completed: bool('completed').notNull().default(false),
  usedLeaveTicket: bool('used_leave_ticket').notNull().default(false),
  vacation: bool('vacation').notNull().default(false),
});

export const speakingSessions = sqliteTable('speaking_sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  scenario: text('scenario').notNull(),
  transcript: json<unknown[]>('transcript').notNull(),
  reviewJson: json<Record<string, unknown>>('review_json'),
  startedAt: text('started_at').notNull(),
});

export const readAloudAttempts = sqliteTable('read_aloud_attempts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  passageId: text('passage_id').notNull(),
  level: integer('level').notNull(),
  transcript: text('transcript'),
  matchRatio: real('match_ratio'),
  speedRatio: real('speed_ratio'),
  aiReviewJson: json<Record<string, unknown>>('ai_review_json'),
  recordingFile: text('recording_file'),
  createdAt: createdAt(),
});

export const shadowingLogs = sqliteTable('shadowing_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  itemId: text('item_id').notNull(),
  selfRating: text('self_rating').$type<'good' | 'ok' | 'not-yet'>().notNull(),
  createdAt: createdAt(),
});

/** Sensitive: never sent to AI/Telegram/logs (specs.md S11). */
export const realTalkLogs = sqliteTable('real_talk_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  date: text('date').notNull(),
  context: text('context').notNull(),
  /** Phrases of the session: kind, what Long noted, right sentence, item made from it (S18 G8c). */
  missedPhrases: json<unknown[]>('missed_phrases').notNull(),
  notes: text('notes'),
});

/** Sensitive: may contain customer documents – never leaves user.db (specs.md S11, R16). */
export const miningEntries = sqliteTable('mining_entries', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  sourceLabel: text('source_label'),
  sourceText: text('source_text'),
  surface: text('surface').notNull(),
  lemma: text('lemma'),
  sentence: text('sentence'),
  status: text('status').notNull(),
  createdAt: createdAt(),
});

/** Written before sending so a restart never sends twice (specs.md S15). */
export const notifications = sqliteTable(
  'notifications',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    kind: text('kind')
      .$type<
        'morning' | 'streak_warning' | 'streak_settled' | 'tip' | 'milestone' | 'test_result'
      >()
      .notNull(),
    studyDay: text('study_day').notNull(),
    sentAt: text('sent_at'),
    channel: text('channel').$type<'telegram'>().notNull(),
  },
  (t) => [index('notifications_day').on(t.studyDay, t.kind)],
);

export const botSessions = sqliteTable('bot_sessions', {
  chatId: text('chat_id').primaryKey(),
  mode: text('mode').$type<'review' | 'quiz' | 'chat'>().notNull(),
  queue: json<string[]>('queue').notNull(),
  current: text('current'),
  updatedAt: text('updated_at').notNull(),
  /** Per-mode state: answered/right counts, retry after near, last_review snapshot (R17), test id. */
  data: json<Record<string, unknown>>('data'),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: json<unknown>('value').notNull(),
});

export const aiUsage = sqliteTable(
  'ai_usage',
  {
    date: text('date').notNull(),
    requests: integer('requests').notNull().default(0),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.date] })],
);
