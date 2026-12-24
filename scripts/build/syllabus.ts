/** content/syllabus/<level>.yaml → syllabus tables (specs.md S9). */
import type { JlptLevel } from '@nihongo/shared';
import type { SyllabusContent } from '@nihongo/shared/content';
import { type JlptLists, resolveListRow } from './lists';
import type { BuildState } from './model';
import type { WordIndex } from './word-index';

export interface GeneratedSyllabus {
  content: SyllabusContent;
  /** List rows left out because they resolve to no JMdict entry (source errors to fix by hand). */
  excluded: string[];
}

/**
 * Initial checklist of a level from content/lists (tanos): every kanji, and one vocab row per
 * JMdict entry (the same rows the build turns into items). Grammar stays empty – tanos has no
 * grammar list – so `complete` is false until Long fills it in.
 */
export function syllabusFromLists(
  level: JlptLevel,
  lists: JlptLists,
  source: string,
  /** First JMdict reading of an entry – for list rows that have no reading (like the build does). */
  readingOf: (entSeq: number) => string | undefined = () => undefined,
): GeneratedSyllabus {
  const vocab: SyllabusContent['vocab'] = [];
  const excluded: string[] = [];
  const seen = new Set<number>();
  for (const row of lists.vocabByLevel.get(level) ?? []) {
    const seq = row.resolution.entSeq;
    if (seq === null) {
      excluded.push(`${row.form}【${row.reading || '?'}】`);
      continue;
    }
    if (seen.has(seq)) continue;
    seen.add(seq);
    vocab.push({ form: row.form, reading: row.reading || readingOf(seq) || row.form });
  }
  return {
    content: {
      level,
      complete: false,
      source,
      kanji: (lists.kanjiByLevel.get(level) ?? []).map((k) => `k:${k}`),
      vocab,
      grammar: [],
    },
    excluded,
  };
}

/** YAML in the style of content/_examples/syllabus-n5.yaml; strings are JSON-quoted (valid YAML). */
export function formatSyllabusYaml(s: GeneratedSyllabus, header: string[]): string {
  const q = (x: string) => JSON.stringify(x);
  const lines = [
    ...header.map((h) => `# ${h}`),
    ...(s.excluded.length > 0
      ? [
          '# List rows left out (no JMdict entry for this form + reading – check the source, add by hand):',
          `#   ${s.excluded.join(', ')}`,
        ]
      : []),
    `level: ${s.content.level}`,
    `complete: ${s.content.complete}`,
    `source: ${q(s.content.source)}`,
    'kanji:',
    ...s.content.kanji.map((k) => `  - ${q(k)}`),
    'vocab:',
    ...s.content.vocab.map((v) => `  - { form: ${q(v.form)}, reading: ${q(v.reading)} }`),
    `grammar:${s.content.grammar.length ? '' : ' []'}`,
    ...s.content.grammar.map((g) => `  - ${q(g)}`),
  ];
  return `${lines.join('\n')}\n`;
}

export function addSyllabus(state: BuildState, files: SyllabusContent[], index: WordIndex): void {
  for (const file of files) {
    state.syllabusLevels.push({
      jlptLevel: file.level,
      complete: file.complete,
      source: file.source,
    });
    const add = (kind: string, entries: { entry: string; itemId: string | null }[]) => {
      const seenItems = new Set<string>();
      let order = 0;
      for (const e of entries) {
        // The same item listed twice (two spellings) counts once in the denominator.
        if (e.itemId) {
          if (seenItems.has(e.itemId)) continue;
          seenItems.add(e.itemId);
        }
        state.syllabus.push({
          jlptLevel: file.level,
          kind,
          itemId: e.itemId,
          entry: e.entry,
          order: order++,
        });
      }
    };
    const existing = (id: string) => (state.items.has(id) ? id : null);
    add(
      'kanji',
      file.kanji.map((id) => ({ entry: id, itemId: existing(id) })),
    );
    add(
      'vocab',
      file.vocab.map((v) => {
        // Same resolution as the list rows (incl. the suru-verb retry), so both point at one item.
        const seq = resolveListRow(index, { form: v.form, reading: v.reading, note: '' }).entSeq;
        return {
          entry: `${v.form}|${v.reading}`,
          itemId: seq === null ? null : existing(`v:${seq}`),
        };
      }),
    );
    add(
      'grammar',
      file.grammar.map((id) => ({ entry: id, itemId: existing(id) })),
    );
  }
}
