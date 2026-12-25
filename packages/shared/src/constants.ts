/**
 * Single place for enum-like values (backend-dev skill: never hardcode these elsewhere).
 * Sources: business.md §4.2 (item attributes), §5 (rule types), §6 (registers), §7 (tracks);
 * specs.md S4.6 (error types), S5 (card types).
 */

/** Defaults for the study day (specs.md S3.1, architecture.md R3). Overridable via TZ_STUDY / DAY_START_HOUR. */
export const DEFAULT_TZ_STUDY = 'Asia/Ho_Chi_Minh';
export const DEFAULT_DAY_START_HOUR = 4;

/** Easiest first. */
export const JLPT_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const;
export type JlptLevel = (typeof JLPT_LEVELS)[number];

export const TRACKS = ['jlpt', 'brse', 'life'] as const;
export type Track = (typeof TRACKS)[number];

export const REGISTERS = [
  'formal-written',
  'business-spoken',
  'business-chat',
  'casual',
  'neutral',
] as const;
export type Register = (typeof REGISTERS)[number];

export const SKILLS = ['reading', 'listening', 'writing', 'speaking'] as const;
export type Skill = (typeof SKILLS)[number];

export const ITEM_TYPES = [
  'radical',
  'kanji',
  'vocab',
  'grammar',
  'sentence',
  'phrase',
  'rule',
  'culture',
  'passage',
  'template',
] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

/** ID prefix of each item type (architecture.md §4.3). Personal items use `u:` and live in user.db. */
export const ITEM_ID_PREFIX = {
  radical: 'rad:',
  kanji: 'k:',
  vocab: 'v:',
  grammar: 'g:',
  sentence: 's:',
  phrase: 'p:',
  rule: 'r:',
  culture: 'c:',
  passage: 'rd:',
  template: 't:',
} as const satisfies Record<ItemType, string>;

export const RULE_TYPES = [
  // kanji (business.md §5.1)
  'han-viet-on',
  'semantic-radical',
  'phonetic-component',
  'on-kun',
  'sound-change',
  'confusable',
  'special-reading',
  'kana-orthography',
  // vocab (§5.2)
  'wago-kango',
  'katakana-it',
  'suru-verb',
  'counter',
  // grammar (§5.3)
  'grammar-confusable',
  'keigo-transform',
  'cushion-words',
  'register-transform',
  // listening (§5.4)
  'vague-expression',
  'numbers-time',
  'casual-contraction',
] as const;
export type RuleType = (typeof RULE_TYPES)[number];

/**
 * Writing practice (business.md §9, specs.md S16 phần 2): Việt → Nhật translation (Tatoeba
 * pairs), register transform, email by situation, role-play by typing. Each has its own FSRS
 * schedule, outside the Review session.
 */
/** translate = Việt → Nhật; translate-ja = Nhật → Việt (specs.md S18 G3). */
export const EXERCISE_KINDS = [
  'translate',
  'translate-ja',
  'register',
  'email',
  'roleplay',
] as const;
export type ExerciseKind = (typeof EXERCISE_KINDS)[number];
/** Kinds in content/exercises: `present` is spoken, not written – Read-aloud level 3 (specs.md S21). */
export type ContentExerciseKind = ExerciseKind | 'present';

/** specs.md S5 – `core` cards decide when an item is solid (S1.2). */
export const CARD_TYPES = {
  'radical-meaning': { item: 'radical', core: true },
  'kanji-reading': { item: 'kanji', core: true },
  'kanji-meaning': { item: 'kanji', core: true },
  'vocab-reading': { item: 'vocab', core: true },
  'vocab-meaning': { item: 'vocab', core: true },
  'vocab-writing': { item: 'vocab', core: false },
  'vocab-recall': { item: 'vocab', core: false },
  'listening-dictation': { item: 'vocab', core: false },
  'grammar-cloze': { item: 'grammar', core: true },
  'grammar-contrast': { item: 'grammar', core: false },
  'phrase-recall': { item: 'phrase', core: true },
  'phrase-register': { item: 'phrase', core: false },
  'rule-question': { item: 'rule', core: true },
  'culture-quiz': { item: 'culture', core: true },
} as const satisfies Record<string, { item: ItemType; core: boolean }>;
export type CardType = keyof typeof CARD_TYPES;

/**
 * Core card of an item (S1.2, S5). A word written only in kana has no reading card – the answer
 * would be on it – so hearing it is its core card.
 */
export const isCoreCard = (type: CardType, kanaWord = false): boolean =>
  CARD_TYPES[type].core || (kanaWord && type === 'listening-dictation');

/**
 * Skill of each card type for Stats "theo kỹ năng" (business.md §9: reading/meaning → Đọc,
 * 表記 and typing words/phrases → Viết, dictation → Nghe, grammar on its own).
 */
export const STAT_SKILLS = ['reading', 'writing', 'listening', 'grammar'] as const;
export type StatSkill = (typeof STAT_SKILLS)[number];
export const CARD_SKILL: Record<CardType, StatSkill> = {
  'radical-meaning': 'reading',
  'kanji-reading': 'reading',
  'kanji-meaning': 'reading',
  'vocab-reading': 'reading',
  'vocab-meaning': 'reading',
  'vocab-writing': 'writing',
  'vocab-recall': 'writing',
  'listening-dictation': 'listening',
  'grammar-cloze': 'grammar',
  'grammar-contrast': 'grammar',
  'phrase-recall': 'writing',
  'phrase-register': 'writing',
  'rule-question': 'reading',
  'culture-quiz': 'reading',
};

/**
 * Cards whose small line (`prompt.sub`) names the tip, the lesson or the meaning of what is heard:
 * it gives the answer away, so it is shown only once the card is answered (specs.md S5.3).
 */
export const SUB_TELLS_ANSWER: readonly CardType[] = [
  'rule-question',
  'culture-quiz',
  'listening-dictation',
];

/** specs.md S1.4 – one-way: locked → available → learning → learned. */
export const ITEM_STATUSES = ['locked', 'available', 'learning', 'learned'] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/** specs.md S4.6 – the complete list; add a name here only after updating the spec. */
export const ERROR_TYPES = [
  'missing-dakuten',
  'extra-dakuten',
  'missing-handakuten',
  'missing-sokuon',
  'extra-sokuon',
  'long-vowel',
  'small-kana',
  'typo-kana',
  'confusable-kanji',
  'wrong-okurigana',
  'grammar-near',
  'dictation-minor',
  'phrase-minor',
  'wrong-register',
] as const;
export type ErrorType = (typeof ERROR_TYPES)[number];

/** specs.md S4.6 – rule of an error type, derived when computing statistics (never stored). */
export const ERROR_TYPE_RULE: Partial<Record<ErrorType, string>> = {
  'missing-dakuten': 'r:dakuten',
  'extra-dakuten': 'r:dakuten',
  'missing-handakuten': 'r:dakuten',
  'missing-sokuon': 'r:sound-change-sokuon',
  'extra-sokuon': 'r:sound-change-sokuon',
  'long-vowel': 'r:long-vowel',
  'small-kana': 'r:small-kana-youon',
  'wrong-okurigana': 'r:okurigana',
};

/** specs.md S12/S14 – a rule needs this many answers in the window to be ranked as weak. */
export const WEAK_RULE_MIN_ANSWERS = 5;
export const WEAK_RULE_WINDOW_DAYS = 7;

/** Where a piece of content came from (content/_examples/README.md). `tatoeba:<id>` is also allowed. */
export const CONTENT_SOURCES = ['own', 'ai-draft', 'import'] as const;

/** Learning defaults – specs.md S12. Long can change them in Settings (`settings` table, same keys). */
/** Project stages of the IT words (content/brse/terms.yaml, specs.md S17, S19), in order. */
export const BRSE_STAGES = [
  'stage-proposal',
  'stage-requirements',
  'stage-design',
  'stage-development',
  'stage-test',
  'stage-release',
  'stage-management',
] as const;
export type BrseStage = (typeof BRSE_STAGES)[number];

export const LEARNING_DEFAULTS = {
  /** S1.1 – a card is solid at state Review with stability ≥ this many days (3–21). */
  unlockStabilityDays: 7,
  /** S5.1 – new cards per study day (0–100). */
  newCardsPerDay: 30,
  /** S5.2 – most items in one lesson batch. */
  lessonBatchSize: 10,
} as const;
export const LEARNING_LIMITS = {
  unlockStabilityDays: { min: 3, max: 21 },
  newCardsPerDay: { min: 0, max: 100 },
} as const;
export type LearningSettings = { -readonly [K in keyof typeof LEARNING_DEFAULTS]: number };
