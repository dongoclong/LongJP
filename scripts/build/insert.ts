/** Writes a BuildState into an empty content.db created from content-sql/schema.sql. */
import type Database from 'better-sqlite3';
import type { ExerciseRow } from './exercises';
import type { BuildState } from './model';
import type { JlptQuestionRow } from './questions';
import type { SentenceBuild } from './sentences';

const toSql = (v: unknown) =>
  v === null || v === undefined
    ? null
    : typeof v === 'boolean'
      ? Number(v)
      : typeof v === 'object'
        ? JSON.stringify(v)
        : v;

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

function insertRows(
  sqlite: Database.Database,
  table: string,
  rows: Record<string, unknown>[],
): void {
  const first = rows[0];
  if (!first) return;
  const columns = Object.keys(first);
  const stmt = sqlite.prepare(
    `insert into "${table}" (${columns.map((c) => `"${snake(c)}"`).join(', ')}) values (${columns.map(() => '?').join(', ')})`,
  );
  for (const row of rows) stmt.run(...columns.map((c) => toSql(row[c])));
}

/** Columns that exist only for building (not in the table). */
const BUILD_ONLY = new Set(['file']);

export function writeState(sqlite: Database.Database, state: BuildState): void {
  sqlite.transaction(() => {
    const items = [...state.items.values()].sort((a, b) => a.id.localeCompare(b.id));
    insertRows(sqlite, 'items', items as unknown as Record<string, unknown>[]);
    for (const [table, rows] of state.rows) {
      const list = [...rows.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([itemId, row]) =>
          Object.fromEntries([
            ['itemId', itemId],
            ...Object.entries(row).filter(([k]) => !BUILD_ONLY.has(k)),
          ]),
        );
      insertRows(sqlite, table, list);
    }
    insertRows(
      sqlite,
      'item_links',
      [...state.links.values()].sort((a, b) =>
        `${a.fromId}|${a.toId}`.localeCompare(`${b.fromId}|${b.toId}`),
      ),
    );
    insertRows(sqlite, 'rule_items', [...state.ruleItems.values()]);
    insertRows(sqlite, 'grammar_questions', state.grammarQuestions);
    insertRows(sqlite, 'syllabus', state.syllabus);
    insertRows(sqlite, 'syllabus_levels', state.syllabusLevels);
    insertRows(sqlite, 'lessons', state.lessons);
    insertRows(sqlite, 'lesson_items', state.lessonItems);
  })();
}

/** Writing exercises (specs.md S16 phần 2). */
export function writeExercises(sqlite: Database.Database, rows: ExerciseRow[]): void {
  sqlite.transaction(() =>
    insertRows(sqlite, 'exercises', rows as unknown as Record<string, unknown>[]),
  )();
}

/** JLPT question bank (specs.md S19 "Chi tiết (g)"). */
export function writeJlptQuestions(sqlite: Database.Database, rows: JlptQuestionRow[]): void {
  sqlite.transaction(() =>
    insertRows(sqlite, 'jlpt_questions', rows as unknown as Record<string, unknown>[]),
  )();
}

/** Common kanji for 表記 wrong options (content-schema kanjiRef). */
export function writeKanjiRef(
  sqlite: Database.Database,
  rows: {
    char: string;
    onReadings: string[];
    kunReadings: string[];
    components: string[];
    strokeCount: number | null;
    frequency: number | null;
    hanViet: string[] | null;
  }[],
): void {
  sqlite.transaction(() => insertRows(sqlite, 'kanji_ref', rows))();
}

/** Tatoeba sentences + where they show each vocab item (specs.md S10.2). */
/** Example sentences; `vie` (Tatoeba jpn–vie) fills the Vietnamese translation when there is one. */
export function writeSentences(
  sqlite: Database.Database,
  build: SentenceBuild,
  vie: ReadonlyMap<number, string[]> | null = null,
): void {
  sqlite.transaction(() => {
    insertRows(
      sqlite,
      'sentences',
      build.sentences.map((s) => ({
        ...s,
        vi: vie?.get(Number(s.itemId.slice('s:tatoeba:'.length)))?.[0] ?? null,
      })),
    );
    insertRows(sqlite, 'sentence_words', build.words as unknown as Record<string, unknown>[]);
  })();
}
