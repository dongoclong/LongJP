/**
 * content.db – read-only, rebuilt from scratch by `pnpm content:build` (architecture.md §4.2, §4.4).
 * No incremental migrations: `pnpm db:generate` writes content-sql/schema.sql from this file.
 * JSON columns hold arrays/objects; IDs are stable strings (§4.3), never SQLite rowids.
 */
import type { ContentExerciseKind, JlptLevel, Register, RuleType, Track } from '@nihongo/shared';
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const json = <T>(name: string) => text(name, { mode: 'json' }).$type<T>();
const bool = (name: string) => integer(name, { mode: 'boolean' });

export const items = sqliteTable(
  'items',
  {
    id: text('id').primaryKey(),
    type: text('type').notNull(),
    jlptLevel: text('jlpt_level').$type<JlptLevel | null>(),
    tracks: json<Track[]>('tracks').notNull(),
    register: text('register').$type<Register>().notNull(),
    skills: json<string[]>('skills').notNull(),
    tags: json<string[]>('tags').notNull(),
    /** Lesson queue order inside a level (specs.md S5.2), zero-padded so text order = intended order. */
    sortKey: text('sort_key').notNull(),
    /** Authored content with reviewed=false never enters Lesson/Review/Test (specs.md S8.2). */
    reviewed: bool('reviewed').notNull(),
    deprecated: bool('deprecated').notNull(),
    source: text('source').notNull(),
  },
  (t) => [index('items_type_level').on(t.type, t.jlptLevel, t.sortKey)],
);

export const radicals = sqliteTable('radicals', {
  itemId: text('item_id').primaryKey(),
  char: text('char').notNull(),
  nameVi: text('name_vi'),
  meaningVi: text('meaning_vi'),
  variants: json<string[]>('variants').notNull(),
});

export const kanji = sqliteTable('kanji', {
  itemId: text('item_id').primaryKey(),
  char: text('char').notNull().unique(),
  onReadings: json<string[]>('on_readings').notNull(),
  kunReadings: json<string[]>('kun_readings').notNull(),
  hanViet: json<string[]>('han_viet').notNull(),
  /** override | unihan | unihan-variant:<char> | null when missing. */
  hanVietSource: text('han_viet_source'),
  /** Only reviewed Vietnamese meanings are stored; null → UI shows English (S8.2). */
  meaningsVi: json<string[]>('meanings_vi'),
  meaningsEn: json<string[]>('meanings_en').notNull(),
  strokeCount: integer('stroke_count'),
  components: json<string[]>('components').notNull(),
  /** Reviewed taughtReadings override; null → every KANJIDIC2 reading of the asked kind is accepted. */
  taughtOn: json<string[]>('taught_on'),
  taughtKun: json<string[]>('taught_kun'),
  frequency: integer('frequency'),
});

export const vocab = sqliteTable(
  'vocab',
  {
    itemId: text('item_id').primaryKey(),
    entSeq: integer('ent_seq').notNull(),
    /** Form/reading the JLPT list (or override) names – what the card asks. */
    form: text('form').notNull(),
    reading: text('reading').notNull(),
    forms: json<string[]>('forms').notNull(),
    readings: json<string[]>('readings').notNull(),
    meaningsVi: json<string[]>('meanings_vi'),
    synonymsVi: json<string[]>('synonyms_vi'),
    meaningsEn: json<string[]>('meanings_en').notNull(),
    pos: json<string[]>('pos').notNull(),
    frequencyRank: integer('frequency_rank'),
  },
  (t) => [index('vocab_ent_seq').on(t.entSeq)],
);

export const grammar = sqliteTable('grammar', {
  itemId: text('item_id').primaryKey(),
  pattern: text('pattern').notNull(),
  structure: text('structure').notNull(),
  explanationVi: text('explanation_vi').notNull(),
  notes: text('notes'),
  syllabusOrder: integer('syllabus_order').notNull(),
  examples: json<{ ja: string; vi: string; register: Register }[]>('examples').notNull(),
});

export const grammarQuestions = sqliteTable(
  'grammar_questions',
  {
    id: text('id').primaryKey(),
    grammarId: text('grammar_id').notNull(),
    sentenceWithBlank: text('sentence_with_blank').notNull(),
    accepted: json<string[]>('accepted').notNull(),
    nearMiss: json<{ answer: string; hint: string }[]>('near_miss').notNull(),
    contrastWith: text('contrast_with'),
    vi: text('vi').notNull(),
    register: text('register').$type<Register>(),
    reviewed: bool('reviewed').notNull(),
  },
  (t) => [index('grammar_questions_grammar').on(t.grammarId)],
);

export const passages = sqliteTable('passages', {
  itemId: text('item_id').primaryKey(),
  kind: text('kind').$type<'reading' | 'dialogue'>().notNull(),
  ja: text('ja').notNull(),
  vi: text('vi'),
  speakers: json<{ id: string; name: string; voice?: string }[]>('speakers'),
  /** Dialogue lines with their speaker (null for reading passages). */
  lines: json<{ speaker: string; ja: string }[]>('lines'),
  questions: json<unknown[]>('questions').notNull(),
  charCount: integer('char_count').notNull(),
  audioKey: text('audio_key'),
});

export const templates = sqliteTable('templates', {
  itemId: text('item_id').primaryKey(),
  docType: text('doc_type').notNull(),
  titleVi: text('title_vi').notNull(),
  structure: json<{ key: string; ja: string; required: boolean }[]>('structure').notNull(),
  phrases: json<{ ja: string; vi: string }[]>('phrases').notNull(),
  phraseIds: json<string[]>('phrase_ids').notNull(),
  exampleJa: text('example_ja'),
  checklist: json<string[]>('checklist').notNull(),
});

/** Required checklist of each level = coverage denominator (specs.md S9). */
export const syllabus = sqliteTable(
  'syllabus',
  {
    jlptLevel: text('jlpt_level').$type<JlptLevel>().notNull(),
    kind: text('kind').$type<'kanji' | 'vocab' | 'grammar'>().notNull(),
    /** Null when the checklist entry has no item yet (counts as "not learned"). */
    itemId: text('item_id'),
    /** The checklist entry as written (k:…, g:…, or form|reading for vocab). */
    entry: text('entry').notNull(),
    order: integer('order').notNull(),
  },
  (t) => [primaryKey({ columns: [t.jlptLevel, t.kind, t.order] })],
);

/** Lessons of a level (specs.md S17): id `l:n5-01`; not learnable items. */
export const lessons = sqliteTable(
  'lessons',
  {
    id: text('id').primaryKey(),
    jlptLevel: text('jlpt_level').$type<JlptLevel>().notNull(),
    number: integer('number').notNull(),
    title: text('title').notNull(),
    /** The curriculum file was reviewed by Long (the order is usable either way). */
    reviewed: bool('reviewed').notNull(),
  },
  (t) => [index('lessons_level').on(t.jlptLevel, t.number)],
);

export const lessonItems = sqliteTable(
  'lesson_items',
  {
    lessonId: text('lesson_id').notNull(),
    /** null when the entry has no content yet (a grammar point not written). */
    itemId: text('item_id'),
    /** The entry as written in the curriculum (item ID or label). */
    entry: text('entry').notNull(),
    kind: text('kind').$type<'rule' | 'kanji' | 'vocab' | 'grammar' | 'phrase'>().notNull(),
    label: text('label').notNull(),
    order: integer('order').notNull(),
  },
  (t) => [primaryKey({ columns: [t.lessonId, t.order] }), index('lesson_items_item').on(t.itemId)],
);

export const syllabusLevels = sqliteTable('syllabus_levels', {
  jlptLevel: text('jlpt_level').$type<JlptLevel>().primaryKey(),
  complete: bool('complete').notNull(),
  source: text('source').notNull(),
});

/**
 * Common kanji beyond the learning set (KANJIDIC2 frequency rank ≤ 2500 + every learnable kanji)
 * with KRADFILE components – source of 表記 wrong options: look-alike or same-On kanji (S10) – and
 * Hán Việt of kanji in words beyond the learning set (study card, S20).
 */
export const kanjiRef = sqliteTable('kanji_ref', {
  char: text('char').primaryKey(),
  onReadings: json<string[]>('on_readings').notNull(),
  kunReadings: json<string[]>('kun_readings').notNull(),
  components: json<string[]>('components').notNull(),
  strokeCount: integer('stroke_count'),
  frequency: integer('frequency'),
  /** Hán Việt by the same rule as kanji items (Unihan → variant → KANJIDIC2), no overrides; null → none (S20). */
  hanViet: json<string[]>('han_viet'),
});

/** Example sentences. Tatoeba sentences (s:tatoeba:<id>) are not learnable items (specs.md S10.2). */
/**
 * Writing exercises (specs.md S16 phần 2) – not items: no unlock, no Lesson, own FSRS schedule in
 * user.db. IDs: `x:tatoeba:<jpn sentence id>` (Việt → Nhật pairs) or `x:<slug>` (content/exercises).
 */
export const exercises = sqliteTable(
  'exercises',
  {
    id: text('id').primaryKey(),
    kind: text('kind').$type<ContentExerciseKind>().notNull(),
    jlptLevel: text('jlpt_level').$type<JlptLevel | null>(),
    register: text('register').$type<Register>().notNull(),
    tracks: json<Track[]>('tracks').notNull(),
    /** Short label for lists (situation name, scenario title); null for translations. */
    title: text('title'),
    /** What Long sees: the Vietnamese sentence, the situation, the instruction. */
    promptVi: text('prompt_vi').notNull(),
    /** register: the Japanese sentence to rewrite. */
    sourceJa: text('source_ja'),
    /** Model answers for self-grading when AI is off (S7.1); empty → the exercise needs AI. */
    modelAnswers: json<string[]>('model_answers').notNull(),
    /** Kind-specific: email checklist, role-play scenario (roles, opening line, model turns), facts + checklist of a presentation. */
    data: json<Record<string, unknown>>('data'),
    sortKey: text('sort_key').notNull(),
    reviewed: bool('reviewed').notNull(),
    source: text('source').notNull(),
  },
  (t) => [index('exercises_kind').on(t.kind, t.sortKey)],
);

/**
 * JLPT-style question bank (specs.md S10, S19 "Chi tiết (g)") from content/questions – not items.
 * Tests only take reviewed rows; a test keeps its own copy of each question (test_answers.question).
 */
export const jlptQuestions = sqliteTable(
  'jlpt_questions',
  {
    id: text('id').primaryKey(),
    /** 語形成 | 文脈規定 | 言い換え類義 | 用法 | 文法形式の判断 | 文の組み立て | 文章の文法 | 聴解 */
    type: text('type').notNull(),
    /** 聴解 only: 課題理解 | ポイント理解 | 概要理解 | 発話表現 | 即時応答 | 統合理解. */
    section: text('section'),
    jlptLevel: text('jlpt_level').$type<JlptLevel>().notNull(),
    register: text('register').$type<Register>().notNull(),
    tracks: json<Track[]>('tracks').notNull(),
    /** Card owner for S10.1 (v:<ent_seq> from word, or g:<slug>); null = no card to make due. */
    itemId: text('item_id'),
    /** The question body as written: sentenceJa / targetJa / passageJa, choices, blanks, script. */
    data: json<Record<string, unknown>>('data').notNull(),
    /** Right choice, 1-based (文の組み立て: the ★ one); null for 文章の文法 (answer per blank). */
    answer: integer('answer'),
    explanationVi: text('explanation_vi').notNull(),
    sortKey: text('sort_key').notNull(),
    reviewed: bool('reviewed').notNull(),
    source: text('source').notNull(),
  },
  (t) => [index('jlpt_questions_level_type').on(t.jlptLevel, t.type, t.sortKey)],
);

export const sentences = sqliteTable('sentences', {
  itemId: text('item_id').primaryKey(),
  ja: text('ja').notNull(),
  reading: text('reading'),
  vi: text('vi'),
  en: text('en'),
  audioKey: text('audio_key'),
});

/** Which vocab item a sentence shows, and where (code-unit offsets into `ja`) to underline it. */
export const sentenceWords = sqliteTable(
  'sentence_words',
  {
    sentenceId: text('sentence_id').notNull(),
    itemId: text('item_id').notNull(),
    start: integer('start').notNull(),
    length: integer('length').notNull(),
    /** Marked "~" (checked good example) in the Tatoeba index. */
    checked: bool('checked').notNull(),
    /** 0 = preferred sentence for this item. */
    rank: integer('rank').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.itemId, t.sentenceId] }),
    index('sentence_words_sentence').on(t.sentenceId),
  ],
);

export const phrases = sqliteTable('phrases', {
  itemId: text('item_id').primaryKey(),
  ja: text('ja').notNull(),
  vi: text('vi').notNull(),
  situation: text('situation').notNull(),
  accepted: json<string[]>('accepted').notNull(),
  altRegisters: json<{ register: Register; ja: string }[]>('alt_registers').notNull(),
});

export const rules = sqliteTable('rules', {
  itemId: text('item_id').primaryKey(),
  ruleType: text('rule_type').$type<RuleType>().notNull(),
  title: text('title').notNull(),
  explanationVi: text('explanation_vi').notNull(),
  component: text('component'),
  examples: json<{ item: string; note?: string }[]>('examples').notNull(),
  exceptions: json<{ item: string; note?: string }[]>('exceptions').notNull(),
  question: json<{ promptVi: string; input: string; accepted: string[] }>('question'),
  /** Position in its YAML file – part of the lesson order (specs.md S5.2). */
  fileOrder: integer('file_order').notNull(),
});

export const cultureStories = sqliteTable('culture_stories', {
  itemId: text('item_id').primaryKey(),
  topic: text('topic').notNull(),
  title: text('title').notNull(),
  titleJa: text('title_ja'),
  storyVi: text('story_vi').notNull(),
  outcomeVi: text('outcome_vi'),
  lessonVi: text('lesson_vi').notNull(),
  dialogue: json<{ ja: string; vi: string; register: Register }[]>('dialogue').notNull(),
  dos: json<string[]>('dos').notNull(),
  donts: json<string[]>('donts').notNull(),
  phraseIds: json<string[]>('phrase_ids').notNull(),
  quiz: json<unknown>('quiz').notNull(),
});

export const itemLinks = sqliteTable(
  'item_links',
  {
    fromId: text('from_id').notNull(),
    toId: text('to_id').notNull(),
    kind: text('kind').$type<'requires' | 'confusable' | 'example_of' | 'related'>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.fromId, t.toId, t.kind] }),
    index('item_links_to').on(t.toId, t.kind),
  ],
);

export const ruleItems = sqliteTable(
  'rule_items',
  {
    ruleId: text('rule_id').notNull(),
    itemId: text('item_id').notNull(),
    note: text('note'),
    /** example | exception | member */
    role: text('role').notNull(),
  },
  (t) => [primaryKey({ columns: [t.ruleId, t.itemId] }), index('rule_items_item').on(t.itemId)],
);

/** Full JMdict for lookup and Mining – not learnable items (architecture.md §4.4). */
export const dictEntries = sqliteTable('dict_entries', {
  entSeq: integer('ent_seq').primaryKey(),
  kanji: json<{ text: string; common: boolean }[]>('kanji').notNull(),
  kana: json<{ text: string; common: boolean }[]>('kana').notNull(),
  senses: json<{ pos: string[]; glosses: string[] }[]>('senses').notNull(),
  common: bool('common').notNull(),
  /** Level from the tanos lists, N5–N1 (specs.md S8.3); null when not listed. */
  jlptLevel: text('jlpt_level').$type<JlptLevel | null>(),
});

/** One row per written form / reading – exact and prefix lookup for 1–2 character queries (R4). */
export const dictForms = sqliteTable(
  'dict_forms',
  {
    entSeq: integer('ent_seq').notNull(),
    text: text('text').notNull(),
    kind: text('kind').$type<'kanji' | 'kana'>().notNull(),
    common: bool('common').notNull(),
  },
  (t) => [primaryKey({ columns: [t.text, t.entSeq] }), index('dict_forms_ent').on(t.entSeq)],
);

/**
 * ID changes of content/migrations (specs.md S6). The server applies each migration once at start
 * and records its id in `settings.applied_content_migrations` of user.db.
 */
export const contentMigrations = sqliteTable(
  'content_migrations',
  {
    migrationId: text('migration_id').notNull(),
    fromId: text('from_id').notNull(),
    toId: text('to_id').notNull(),
  },
  (t) => [primaryKey({ columns: [t.migrationId, t.fromId] })],
);

/** Key/value facts about the build (source versions, counts). */
export const buildInfo = sqliteTable('build_info', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

/**
 * FTS5 cannot be declared in Drizzle – appended verbatim to content-sql/schema.sql.
 * trigram works for ≥ 3 characters of Japanese or English glosses (architecture.md §4.4, R4).
 */
export const CONTENT_FTS_SQL = `CREATE VIRTUAL TABLE dict_fts USING fts5(text, ent_seq UNINDEXED, tokenize = 'trigram');`;
