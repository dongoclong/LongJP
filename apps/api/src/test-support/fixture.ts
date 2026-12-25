/**
 * In-memory content.db + user.db for service and route tests.
 * Japanese values come from content/_examples (reviewed by Long) and docs/test-cases; ent_seq
 * numbers are synthetic, and English glosses are placeholders ("en:…") because the examples
 * have none – never real dictionary data written by hand (CLAUDE.md).
 */
import { readFileSync } from 'node:fs';
import { contentSchema, contentSchemaSqlFile, migrateUserDb, openUserDb } from '@nihongo/db';
import {
  bankAnswer,
  bankQuestionSchema,
  cultureSchema,
  passageSchema,
  phraseSchema,
} from '@nihongo/shared/content';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { parse as parseYaml } from 'yaml';
import { createServiceContext, type ServiceContext } from '../context';

type Row = Record<string, unknown>;
export interface ContentFixture {
  items?: Row[];
  kanji?: Row[];
  vocab?: Row[];
  grammar?: Row[];
  grammarQuestions?: Row[];
  rules?: Row[];
  itemLinks?: Row[];
  ruleItems?: Row[];
  syllabus?: Row[];
  syllabusLevels?: Row[];
  dictForms?: Row[];
  dictEntries?: Row[];
  sentences?: Row[];
  sentenceWords?: Row[];
  kanjiRef?: Row[];
  lessons?: Row[];
  lessonItems?: Row[];
  exercises?: Row[];
  passages?: Row[];
  phrases?: Row[];
  cultureStories?: Row[];
  jlptQuestions?: Row[];
  contentMigrations?: Row[];
}

const TABLES: Record<keyof ContentFixture, string> = {
  items: 'items',
  kanji: 'kanji',
  vocab: 'vocab',
  grammar: 'grammar',
  grammarQuestions: 'grammar_questions',
  rules: 'rules',
  itemLinks: 'item_links',
  ruleItems: 'rule_items',
  syllabus: 'syllabus',
  syllabusLevels: 'syllabus_levels',
  dictForms: 'dict_forms',
  dictEntries: 'dict_entries',
  sentences: 'sentences',
  sentenceWords: 'sentence_words',
  kanjiRef: 'kanji_ref',
  lessons: 'lessons',
  lessonItems: 'lesson_items',
  exercises: 'exercises',
  passages: 'passages',
  phrases: 'phrases',
  cultureStories: 'culture_stories',
  jlptQuestions: 'jlpt_questions',
  contentMigrations: 'content_migrations',
};

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toSql = (v: unknown) =>
  v === undefined || v === null
    ? null
    : typeof v === 'boolean'
      ? Number(v)
      : typeof v === 'object'
        ? JSON.stringify(v)
        : v;

export function item(id: string, type: string, sortKey: string, extra: Row = {}): Row {
  return {
    id,
    type,
    jlptLevel: 'N5',
    tracks: ['jlpt'],
    register: 'neutral',
    skills: ['reading'],
    tags: [],
    sortKey,
    reviewed: true,
    deprecated: false,
    source: 'import',
    ...extra,
  };
}

export function kanjiRow(char: string, on: string[], kun: string[], extra: Row = {}): Row {
  return {
    itemId: `k:${char}`,
    char,
    onReadings: on,
    kunReadings: kun,
    hanViet: [],
    meaningsEn: [`en:${char}`],
    components: [],
    ...extra,
  };
}

export function vocabRow(itemId: string, form: string, reading: string, extra: Row = {}): Row {
  return {
    itemId,
    entSeq: Number(itemId.slice(2)),
    form,
    reading,
    forms: [form],
    readings: [reading],
    meaningsEn: [`en:${form}`],
    pos: [],
    ...extra,
  };
}

/** Example N5 content: kanji 晴, 学; words 晴れ, 学校 (require their kanji), 会議 (no Vietnamese). */
export const EXAMPLE_CONTENT: ContentFixture = {
  items: [
    item('k:晴', 'kanji', '1-1-0001'),
    item('k:学', 'kanji', '1-1-0002'),
    item('v:9000001', 'vocab', '1-2-0001'),
    item('v:9000002', 'vocab', '1-2-0002'),
    item('v:9000003', 'vocab', '1-2-0003'),
  ],
  kanji: [
    kanjiRow('晴', ['セイ'], ['は.れる', 'は.れ'], {
      hanViet: ['tình'],
      meaningsVi: ['trời nắng', 'quang đãng', 'trong'],
      taughtOn: ['セイ'],
      taughtKun: ['は.れる', 'は.れ'],
    }),
    kanjiRow('学', ['ガク'], ['まな.ぶ'], {
      hanViet: ['học'],
      meaningsVi: ['học', 'học vấn'],
      taughtOn: ['ガク'],
      taughtKun: ['まな.ぶ'],
    }),
  ],
  vocab: [
    vocabRow('v:9000001', '晴れ', 'はれ', {
      meaningsVi: ['trời nắng', 'nắng'],
      synonymsVi: ['trời quang'],
    }),
    vocabRow('v:9000002', '学校', 'がっこう', { meaningsVi: ['trường học', 'trường'] }),
    vocabRow('v:9000003', '会議', 'かいぎ'),
  ],
  itemLinks: [
    { fromId: 'v:9000001', toId: 'k:晴', kind: 'requires' },
    { fromId: 'v:9000002', toId: 'k:学', kind: 'requires' },
  ],
  syllabusLevels: [{ jlptLevel: 'N5', complete: false, source: 'test' }],
  syllabus: [
    { jlptLevel: 'N5', kind: 'kanji', itemId: 'k:晴', entry: 'k:晴', order: 0 },
    { jlptLevel: 'N5', kind: 'kanji', itemId: 'k:学', entry: 'k:学', order: 1 },
    { jlptLevel: 'N5', kind: 'vocab', itemId: 'v:9000001', entry: '晴れ|はれ', order: 0 },
    { jlptLevel: 'N5', kind: 'vocab', itemId: 'v:9000002', entry: '学校|がっこう', order: 1 },
    { jlptLevel: 'N5', kind: 'vocab', itemId: null, entry: '会議|かいぎ', order: 2 },
  ],
};

/** content.db from a fixture – in memory, or in a file (e2e server). */
export function createContentDb(fixture: ContentFixture, file = ':memory:') {
  const sqlite = new Database(file);
  sqlite.exec(readFileSync(contentSchemaSqlFile, 'utf8'));
  for (const [key, rows] of Object.entries(fixture) as [keyof ContentFixture, Row[]][]) {
    for (const row of rows) {
      const cols = Object.keys(row);
      sqlite
        .prepare(
          `insert into "${TABLES[key]}" (${cols.map((c) => `"${snake(c)}"`).join(', ')}) values (${cols.map(() => '?').join(', ')})`,
        )
        .run(...cols.map((c) => toSql(row[c])));
    }
  }
  return { sqlite, db: drizzle({ client: sqlite, schema: contentSchema }) };
}

/** A controllable clock: tests move time forward with `advance`. */
export class TestClock {
  current: Date;
  constructor(start = '2026-12-01T03:00:00.000Z') {
    this.current = new Date(start);
  }
  now = () => new Date(this.current);
  advance(ms: number) {
    this.current = new Date(this.current.getTime() + ms);
  }
  set(iso: string) {
    this.current = new Date(iso);
  }
}

export function createTestContext(
  fixture: ContentFixture = EXAMPLE_CONTENT,
  clock = new TestClock(),
): ServiceContext & { clock: TestClock } {
  const content = createContentDb(fixture);
  const user = openUserDb(':memory:');
  migrateUserDb(user.db);
  const ctx = createServiceContext(
    { content, user },
    { TZ_STUDY: 'Asia/Ho_Chi_Minh', DAY_START_HOUR: 4 },
    clock.now,
  );
  return Object.assign(ctx, { clock });
}

/** EXAMPLE_CONTENT + the rule r:han-viet-nh-to-ei of content/_examples/rules.yaml (晴 as its example). */
export const RULE_CONTENT: ContentFixture = {
  ...EXAMPLE_CONTENT,
  items: [
    ...(EXAMPLE_CONTENT.items ?? []),
    item('r:han-viet-nh-to-ei', 'rule', '0-0-000001', { source: 'own' }),
  ],
  rules: [
    {
      itemId: 'r:han-viet-nh-to-ei',
      ruleType: 'han-viet-on',
      title: 'Hán Việt tận cùng -nh → âm On tận cùng イ',
      explanationVi: 'Kanji có âm Hán Việt tận cùng bằng -nh thường có âm On tận cùng bằng イ',
      examples: [{ item: 'k:晴', note: 'tình → セイ' }],
      exceptions: [],
      question: {
        promptVi: 'Hán Việt tận cùng -nh, âm On thường tận cùng bằng gì?',
        input: 'kana',
        accepted: ['い'],
      },
      fileOrder: 0,
    },
  ],
  ruleItems: [
    { ruleId: 'r:han-viet-nh-to-ei', itemId: 'k:晴', note: 'tình → セイ', role: 'example' },
  ],
};

/**
 * Two N5 lessons over RULE_CONTENT for the e2e (specs.md S17): lesson 1 = the rule, 晴, 晴れ and a
 * grammar point without content (pending); lesson 2 = 学, 学校.
 */
const lessonEntry = (
  lessonId: string,
  order: number,
  kind: string,
  itemId: string | null,
  label: string,
) => ({
  lessonId,
  itemId,
  entry: itemId ?? label,
  kind,
  label,
  order,
});
export const CURRICULUM_LESSONS: ContentFixture = {
  lessons: [
    { id: 'l:n5-01', jlptLevel: 'N5', number: 1, title: 'Bài một', reviewed: false },
    { id: 'l:n5-02', jlptLevel: 'N5', number: 2, title: 'Bài hai', reviewed: false },
  ],
  lessonItems: [
    lessonEntry(
      'l:n5-01',
      0,
      'rule',
      'r:han-viet-nh-to-ei',
      'Hán Việt tận cùng -nh → âm On tận cùng イ',
    ),
    lessonEntry('l:n5-01', 1, 'kanji', 'k:晴', '晴'),
    lessonEntry('l:n5-01', 2, 'vocab', 'v:9000001', '晴れ'),
    lessonEntry('l:n5-01', 3, 'grammar', null, '～ている'),
    lessonEntry('l:n5-02', 0, 'kanji', 'k:学', '学'),
    lessonEntry('l:n5-02', 1, 'vocab', 'v:9000002', '学校'),
  ],
};

/**
 * Dictionary rows for Mining tests: 学校/会議 mirror the fixture words; テストゴ (9100001) is a
 * synthetic word – not JMdict data – so a "new" word exists.
 */
const dictRow = (entSeq: number, kanji: string[], kana: string) => ({
  entSeq,
  kanji: kanji.map((text) => ({ text, common: true })),
  kana: [{ text: kana, common: true }],
  senses: [{ pos: ['n'], glosses: [`en:${kanji[0] ?? kana}`] }],
  common: true,
  jlptLevel: 'N5',
});
export const MINING_DICT: ContentFixture = {
  dictEntries: [
    dictRow(9000002, ['学校'], 'がっこう'),
    dictRow(9000003, ['会議'], 'かいぎ'),
    dictRow(9100001, [], 'テストゴ'),
  ],
  dictForms: [
    { entSeq: 9000002, text: '学校', kind: 'kanji', common: true },
    { entSeq: 9000002, text: 'がっこう', kind: 'kana', common: true },
    { entSeq: 9000003, text: '会議', kind: 'kanji', common: true },
    { entSeq: 9000003, text: 'かいぎ', kind: 'kana', common: true },
    { entSeq: 9100001, text: 'テストゴ', kind: 'kana', common: true },
  ],
};

const exercise = (extra: Record<string, unknown>) => ({
  jlptLevel: 'N4',
  tracks: ['brse'],
  register: 'formal-written',
  title: null,
  sourceJa: null,
  modelAnswers: [],
  data: null,
  reviewed: true,
  source: 'ai-draft',
  ...extra,
});

/**
 * Writing exercises of content/_examples/exercises.yaml, marked reviewed so the API serves them;
 * one copy stays unreviewed to prove drafts are never served.
 */
export const WRITING_CONTENT: ContentFixture = {
  exercises: [
    exercise({
      id: 'x:example-register',
      kind: 'register',
      title: '～じゃない → ～ではありません',
      promptVi: 'Viết lại theo văn viết trang trọng.',
      sourceJa: 'それは仕様じゃない。',
      modelAnswers: ['それは仕様ではありません。'],
      sortKey: '2-a-000001',
    }),
    exercise({
      id: 'x:example-email',
      kind: 'email',
      jlptLevel: 'N3',
      title: 'Xác nhận lịch họp',
      promptVi: 'Xác nhận lịch họp thứ Năm 14:00 với khách hàng.',
      data: { checklist: ['Có tiêu đề', 'Ngày giờ họp'] },
      sortKey: '3-a-000002',
    }),
    exercise({
      id: 'x:example-roleplay',
      kind: 'roleplay',
      jlptLevel: 'N5',
      tracks: ['life'],
      register: 'neutral',
      title: 'Gọi món',
      promptVi: 'Gọi một cà phê ở quán.',
      data: {
        aiRole: '店員',
        userRole: '客',
        goalVi: 'Gọi món, hỏi giá',
        opening: 'いらっしゃいませ。ご注文は？',
        turns: [{ modelJa: 'コーヒーを一つください。', hintVi: 'gọi món' }],
      },
      sortKey: '1-a-000003',
    }),
    exercise({
      id: 'x:example-register-draft',
      kind: 'register',
      promptVi: 'Viết lại theo văn viết trang trọng.',
      sourceJa: 'それは仕様じゃない。',
      modelAnswers: ['それは仕様ではありません。'],
      sortKey: '2-a-000004',
      reviewed: false,
    }),
  ],
};

/**
 * Reading passages from content/_examples/passages.yaml (reviewed by Long): the reading one, the
 * dialogue (never served by Đọc hiểu), copies of the reading one under other IDs to have several
 * passages (`-2`, `-3`), and an unreviewed copy (`-draft`) to prove drafts are never served.
 */
export const READING_CONTENT: ContentFixture = (() => {
  const raw = parseYaml(
    readFileSync(new URL('../../../../content/_examples/passages.yaml', import.meta.url), 'utf8'),
  ) as unknown[];
  const parsed = raw.map((r) => passageSchema.parse(r));
  const reading = parsed.find((p) => p.kind === 'reading');
  const dialogue = parsed.find((p) => p.kind === 'dialogue');
  if (reading?.kind !== 'reading' || dialogue?.kind !== 'dialogue') {
    throw new Error('examples need one reading and one dialogue passage');
  }
  const copy = (suffix: string) => ({
    ...reading,
    id: `${reading.id}${suffix}`,
    questions: reading.questions.map((q) => ({
      ...q,
      id: q.id.replace(reading.id, `${reading.id}${suffix}`),
    })),
  });
  const readings = [
    { p: reading, reviewed: true },
    { p: copy('-2'), reviewed: true },
    { p: copy('-3'), reviewed: true },
    { p: copy('-draft'), reviewed: false },
  ];
  const items: Row[] = [];
  const passages: Row[] = [];
  readings.forEach(({ p, reviewed }, n) => {
    items.push(
      item(p.id, 'passage', `2-1-${n}`, {
        jlptLevel: p.jlptLevel,
        tracks: p.tracks,
        register: p.register,
        reviewed,
        source: 'own',
      }),
    );
    passages.push({
      itemId: p.id,
      kind: 'reading',
      ja: p.ja,
      vi: p.vi,
      questions: p.questions,
      charCount: [...p.ja.replace(/\s/g, '')].length,
    });
  });
  items.push(
    item(dialogue.id, 'passage', '2-1-9', {
      jlptLevel: dialogue.jlptLevel,
      tracks: dialogue.tracks,
      register: dialogue.register,
      source: 'own',
    }),
  );
  passages.push({
    itemId: dialogue.id,
    kind: 'dialogue',
    ja: dialogue.lines.map((l) => l.ja).join('\n'),
    vi: dialogue.vi ?? null,
    speakers: dialogue.speakers,
    lines: dialogue.lines,
    questions: dialogue.questions,
    charCount: 1,
  });
  return { items, passages };
})();

/**
 * Nhật → Việt exercises (specs.md S18 G3). The Japanese line is from content/_examples/passages.yaml;
 * the Vietnamese model answers and terms are placeholders ("vi:…"), not real translations.
 */
export const TRANSLATE_JA_CONTENT: ContentFixture = {
  exercises: [
    exercise({
      id: 'x:tatoeba-ja:1',
      kind: 'translate-ja',
      register: 'neutral',
      promptVi: '',
      sourceJa: 'リリースの日は変わりません。',
      modelAnswers: ['vi:mẫu một', 'vi:mẫu hai'],
      sortKey: '1-a-000001',
      source: 'tatoeba:1',
    }),
    exercise({
      id: 'x:example-translate-ja',
      kind: 'translate-ja',
      title: 'Email',
      promptVi: '',
      sourceJa: 'ボタンの場所は、ログインボタンの下でお願いします。\nリリースの日は変わりません。',
      modelAnswers: ['vi:mẫu đoạn'],
      data: { terms: [{ ja: 'リリース', vi: 'vi:thuật ngữ' }] },
      sortKey: '1-a-000002',
    }),
  ],
};

/**
 * Read-aloud (specs.md S21): the document of TRANSLATE_JA_CONTENT for levels 1–2 and one situation
 * for level 3 (placeholders for the Vietnamese; the model talk is a line of the document).
 */
export const READ_ALOUD_CONTENT: ContentFixture = {
  exercises: [
    ...(TRANSLATE_JA_CONTENT.exercises ?? []),
    exercise({
      id: 'x:example-present',
      kind: 'present',
      jlptLevel: 'N3',
      register: 'business-spoken',
      title: 'vi:tình huống',
      promptVi: 'vi:báo khách ngày phát hành',
      modelAnswers: ['リリースの日は変わりません。'],
      data: { facts: ['vi:dữ kiện'], checklist: ['vi:kết luận trước', 'vi:có ngày'] },
      sortKey: '3-a-000001',
    }),
  ],
};

/** Phrases of content/_examples/phrases.yaml (reviewed by Long) – content phrase-recall (S19). */
export const PHRASE_CONTENT: ContentFixture = (() => {
  const raw = parseYaml(
    readFileSync(new URL('../../../../content/_examples/phrases.yaml', import.meta.url), 'utf8'),
  ) as unknown[];
  const phrases = raw.map((r) => phraseSchema.parse(r));
  return {
    items: phrases.map((p, n) =>
      item(p.id, 'phrase', `9-1-${n}`, {
        jlptLevel: p.jlptLevel,
        tracks: p.tracks,
        register: p.register,
        source: 'own',
      }),
    ),
    phrases: phrases.map((p) => ({
      itemId: p.id,
      ja: p.ja,
      vi: p.vi,
      situation: p.situation,
      accepted: p.accepted ?? [],
      altRegisters: p.altRegisters ?? [],
    })),
  };
})();

/** Culture stories of content/_examples/culture.yaml (reviewed by Long) – Culture screen (S19 f). */
export const CULTURE_CONTENT: ContentFixture = (() => {
  const raw = parseYaml(
    readFileSync(new URL('../../../../content/_examples/culture.yaml', import.meta.url), 'utf8'),
  ) as unknown[];
  const stories = raw.map((r) => cultureSchema.parse(r));
  return {
    items: stories.map((c, n) =>
      item(c.id, 'culture', `9-1-${n}`, {
        jlptLevel: c.jlptLevel ?? null,
        tracks: c.tracks,
        register: c.register ?? 'neutral',
        source: 'own',
      }),
    ),
    cultureStories: stories.map((c) => ({
      itemId: c.id,
      topic: c.topic,
      title: c.title,
      titleJa: c.titleJa ?? null,
      storyVi: c.storyVi,
      outcomeVi: c.outcomeVi ?? null,
      lessonVi: c.lessonVi,
      dialogue: c.phrases,
      dos: c.dos,
      donts: c.donts,
      phraseIds: c.phraseIds ?? [],
      quiz: c.quiz,
    })),
  };
})();

/**
 * JLPT mock tests (specs.md S19 "Chi tiết (h)"): N4 bank rows cloned from content/_examples/questions.yaml,
 * `counts` per type (聴解 as `聴解:<section>`), marked reviewed for the test only. Listening clones of the
 * 即時応答 example get a placeholder 4th choice where the part prints 4. 読解 comes from
 * READING_CONTENT; words for 漢字読み / 表記 are left to the test.
 */
const BANK_BODY = [
  'sentenceJa',
  'targetJa',
  'title',
  'passageJa',
  'choices',
  'order',
  'blanks',
  'speakers',
  'lines',
  'questionJa',
];
export function mockBank(counts: Record<string, number>): Row[] {
  const raw = parseYaml(
    readFileSync(new URL('../../../../content/_examples/questions.yaml', import.meta.url), 'utf8'),
  ) as unknown[];
  const examples = raw.map((r) => bankQuestionSchema.parse(r));
  const rows: Row[] = [];
  for (const [key, n] of Object.entries(counts)) {
    const [type, section] = key.split(':');
    const example = examples.find((e) => e.type === type);
    if (!example) throw new Error(`no example for ${key}`);
    const printed = section && section !== '発話表現' && section !== '即時応答';
    const q = (
      example.type === '聴解' && section
        ? {
            ...example,
            section,
            choices: printed ? [...example.choices, 'placeholder'] : example.choices,
          }
        : example
    ) as typeof example;
    const record = q as unknown as Row;
    for (let i = 0; i < n; i++) {
      rows.push({
        id: `q:mock-${rows.length}`,
        type: q.type,
        section: q.type === '聴解' ? q.section : null,
        jlptLevel: 'N4',
        register: q.register,
        tracks: q.tracks,
        itemId: q.grammar ?? null,
        data: Object.fromEntries(
          BANK_BODY.filter((k) => record[k] !== undefined).map((k) => [k, record[k]]),
        ),
        answer: q.type === '文章の文法' ? null : bankAnswer(q),
        explanationVi: q.explanationVi,
        sortKey: `2-${String(rows.length).padStart(4, '0')}`,
        reviewed: true,
        source: 'ai-draft',
      });
    }
  }
  return rows;
}
