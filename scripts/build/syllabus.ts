/** content/syllabus/<level>.yaml → syllabus tables (specs.md S9). */
import type { SyllabusContent } from '@nihongo/shared/content';
import type { BuildState } from './model';
import type { WordIndex } from './word-index';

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
        const seq = index.resolve(v.form, v.reading, { strict: false }).entSeq;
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
