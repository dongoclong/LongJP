/**
 * Curriculum by lesson (specs.md S17).
 * - allocateLessons: splits the imported kanji and words of a level into numbered lessons –
 *   kanji evenly in list order; a word goes to the earliest lesson where every kanji of this level
 *   in it has appeared; words with no kanji of this level are spread evenly. No book word lists.
 * - formatCurriculumYaml: writes the file back with the hand-written parts (titles, grammar, rules).
 * - addCurriculum: content.db rows (lessons, lesson_items) and the lesson part of the sort key.
 */
import type { JlptLevel } from '@nihongo/shared';
import type { CurriculumContent } from '@nihongo/shared/content';
import { type JlptLists, resolveListRow } from './lists';
import type { BuildState } from './model';
import type { WordIndex } from './word-index';

export interface WordRow {
  form: string;
  reading: string;
}

export interface Allocation {
  kanji: string[][];
  vocab: WordRow[][];
}

const HAN = /[㐀-鿿豈-﫿々]/u;

/** Pure – see the module comment. `lessonCount` lessons, index 0 = first lesson. */
export function allocateLessons(
  lessonCount: number,
  kanji: string[],
  words: WordRow[],
): Allocation {
  const kanjiLesson = new Map<string, number>();
  const out: Allocation = {
    kanji: Array.from({ length: lessonCount }, () => []),
    vocab: Array.from({ length: lessonCount }, () => []),
  };
  kanji.forEach((k, i) => {
    const lesson = Math.floor((i * lessonCount) / Math.max(1, kanji.length));
    kanjiLesson.set(k, lesson);
    out.kanji[lesson]?.push(`k:${k}`);
  });

  const free: WordRow[] = [];
  for (const w of words) {
    const lessons = [...w.form]
      .filter((c) => HAN.test(c) && kanjiLesson.has(c))
      .map((c) => kanjiLesson.get(c) as number);
    if (lessons.length === 0) free.push(w);
    else out.vocab[Math.max(...lessons)]?.push(w);
  }
  // words without a kanji of this level: spread evenly, keeping the list order
  free.forEach((w, i) => {
    out.vocab[Math.floor((i * lessonCount) / Math.max(1, free.length))]?.push(w);
  });
  return out;
}

/** Words of a level, one per JMdict entry, as the syllabus generator lists them. */
export function levelWords(
  level: JlptLevel,
  lists: JlptLists,
  readingOf: (entSeq: number) => string | undefined,
): WordRow[] {
  const seen = new Set<number>();
  const out: WordRow[] = [];
  for (const row of lists.vocabByLevel.get(level) ?? []) {
    const seq = row.resolution.entSeq;
    if (seq === null || seen.has(seq)) continue;
    seen.add(seq);
    out.push({ form: row.form, reading: row.reading || readingOf(seq) || row.form });
  }
  return out;
}

export function formatCurriculumYaml(c: CurriculumContent, header: string[]): string {
  const q = (x: string) => JSON.stringify(x);
  const lines = [
    ...header.map((h) => `# ${h}`),
    `level: ${c.level}`,
    `frame: ${q(c.frame)}`,
    `source: ${q(c.source)}`,
    `reviewed: ${c.reviewed}`,
    'lessons:',
  ];
  for (const l of c.lessons) {
    lines.push(
      `  - number: ${l.number}`,
      `    title: ${q(l.title)}`,
      `    grammar:${l.grammar.length ? '' : ' []'}`,
      ...l.grammar.map((g) => `      - { id: ${q(g.id)}, pattern: ${q(g.pattern)} }`),
      `    rules: [${l.rules.map(q).join(', ')}]`,
      `    kanji: [${l.kanji.map(q).join(', ')}]`,
      `    vocab:${l.vocab.length ? '' : ' []'}`,
      ...l.vocab.map((v) => `      - { form: ${q(v.form)}, reading: ${q(v.reading)} }`),
      ...(l.phrases?.length ? [`    phrases: [${l.phrases.map(q).join(', ')}]`] : []),
    );
  }
  return `${lines.join('\n')}\n`;
}

/**
 * Item kinds inside a lesson, in learning order (S17: rules → kanji → words → grammar; S19 (a):
 * the phrases that use the lesson's grammar come last).
 */
const KIND_ORDER = { rule: 0, kanji: 1, vocab: 2, grammar: 3, phrase: 4 } as const;

/**
 * S19 (a): a phrase that requires grammar points goes into the lesson of the last of them (in
 * curriculum order); S19 (b): phrases listed under a lesson go there (after those), whatever they
 * require. Other phrases are not placed.
 */
function phrasesByLesson(
  state: BuildState,
  ordered: { lessonId: string; grammar: string[]; phrases: string[] }[],
) {
  const listed = new Set(ordered.flatMap((l) => l.phrases));
  const position = new Map<string, number>();
  ordered.forEach((l, i) => {
    for (const g of l.grammar) if (!position.has(g)) position.set(g, i);
  });
  const last = new Map<string, number>();
  for (const link of state.links.values()) {
    if (link.kind !== 'requires' || state.items.get(link.fromId)?.type !== 'phrase') continue;
    if (listed.has(link.fromId)) continue;
    const at = position.get(link.toId);
    if (at !== undefined) last.set(link.fromId, Math.max(at, last.get(link.fromId) ?? -1));
  }
  const out = new Map<string, string[]>();
  for (const [phrase, at] of last) {
    const lessonId = ordered[at]?.lessonId;
    if (lessonId) out.set(lessonId, [...(out.get(lessonId) ?? []), phrase]);
  }
  // listed by hand (S19 b): after the ones placed by their grammar
  for (const l of ordered) {
    if (l.phrases.length) out.set(l.lessonId, [...(out.get(l.lessonId) ?? []), ...l.phrases]);
    for (const id of l.phrases) {
      if (state.items.get(id)?.type !== 'phrase')
        state.report.errors.push(`${l.lessonId}: phrase ${id} is not in this build`);
    }
  }
  return out;
}

export function addCurriculum(
  state: BuildState,
  files: CurriculumContent[],
  index: WordIndex,
): void {
  const levelRank = (level: JlptLevel) => ['N5', 'N4', 'N3', 'N2', 'N1'].indexOf(level);
  const inLesson = new Set<string>();
  const sorted = [...files].sort((a, b) => levelRank(a.level) - levelRank(b.level));
  const idOf = (level: JlptLevel, n: number) =>
    `l:${level.toLowerCase()}-${String(n).padStart(2, '0')}`;
  const phrases = phrasesByLesson(
    state,
    sorted.flatMap((file) =>
      file.lessons.map((l) => ({
        lessonId: idOf(file.level, l.number),
        grammar: l.grammar.map((g) => g.id),
        phrases: l.phrases ?? [],
      })),
    ),
  );
  for (const file of sorted) {
    for (const lesson of file.lessons) {
      const lessonId = idOf(file.level, lesson.number);
      state.lessons.push({
        id: lessonId,
        jlptLevel: file.level,
        number: lesson.number,
        title: lesson.title,
        reviewed: file.reviewed,
      });
      const entries: { itemId: string | null; kind: keyof typeof KIND_ORDER; label: string }[] = [
        ...lesson.rules.map((id) => ({
          itemId: id,
          kind: 'rule' as const,
          label: String(state.rows.get('rules')?.get(id)?.title ?? id),
        })),
        ...lesson.kanji.map((id) => ({ itemId: id, kind: 'kanji' as const, label: id.slice(2) })),
        ...lesson.vocab.map((v) => {
          // same resolution as the list rows (する-verbs listed with する)
          const seq = resolveListRow(index, { form: v.form, reading: v.reading, note: '' }).entSeq;
          return {
            itemId: seq === null ? null : `v:${seq}`,
            kind: 'vocab' as const,
            label: v.form,
          };
        }),
        ...lesson.grammar.map((g) => ({
          itemId: g.id,
          kind: 'grammar' as const,
          label: g.pattern,
        })),
        ...(phrases.get(lessonId) ?? []).map((id) => ({
          itemId: id,
          kind: 'phrase' as const,
          label: String(state.rows.get('phrases')?.get(id)?.ja ?? id),
        })),
      ];
      entries.forEach((e, order) => {
        const built = e.itemId !== null && state.items.has(e.itemId);
        state.lessonItems.push({
          lessonId,
          itemId: built ? e.itemId : null,
          entry: e.itemId ?? e.label,
          kind: e.kind,
          label: e.label,
          order,
        });
        if (!built || !e.itemId) {
          if (e.kind === 'vocab')
            state.report.warnings.push(`${lessonId}: word ${e.label} not found`);
          return;
        }
        const item = state.items.get(e.itemId);
        if (!item || inLesson.has(e.itemId)) return;
        inLesson.add(e.itemId);
        // level rank, lesson number, kind in the lesson, then the old order (S17 replaces S5.2 step 2)
        const pad = (n: number) => String(n).padStart(3, '0');
        state.items.set(e.itemId, {
          ...item,
          sortKey: `${levelRank(file.level)}-L${pad(lesson.number)}-${KIND_ORDER[e.kind]}-${item.sortKey}`,
        });
      });
    }
  }
  // items of a level with a curriculum but in no lesson come after its last lesson (S17)
  const levels = new Set(files.map((f) => f.level));
  for (const [id, item] of state.items) {
    if (inLesson.has(id) || !item.jlptLevel || !levels.has(item.jlptLevel)) continue;
    state.items.set(id, { ...item, sortKey: `${levelRank(item.jlptLevel)}-Z-${item.sortKey}` });
  }
}
