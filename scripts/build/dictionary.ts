/** dict_entries, dict_forms, dict_fts – the full JMdict for lookup and Mining (architecture.md §4.4). */
import type { JlptLevel } from '@nihongo/shared';
import type Database from 'better-sqlite3';
import type { JmdictWord } from './sources';

export function insertDictionary(
  sqlite: Database.Database,
  words: JmdictWord[],
  levelBySeq: Map<number, JlptLevel>,
): void {
  const entry = sqlite.prepare(
    'insert into dict_entries (ent_seq, kanji, kana, senses, common, jlpt_level) values (?, ?, ?, ?, ?, ?)',
  );
  const form = sqlite.prepare(
    'insert or ignore into dict_forms (ent_seq, text, kind, common) values (?, ?, ?, ?)',
  );
  const fts = sqlite.prepare('insert into dict_fts (text, ent_seq) values (?, ?)');

  sqlite.transaction(() => {
    for (const w of words) {
      entry.run(
        w.entSeq,
        JSON.stringify(w.kanji),
        JSON.stringify(w.kana.map(({ text, common }) => ({ text, common }))),
        JSON.stringify(w.senses),
        w.common ? 1 : 0,
        levelBySeq.get(w.entSeq) ?? null,
      );
      for (const k of w.kanji) form.run(w.entSeq, k.text, 'kanji', k.common ? 1 : 0);
      for (const k of w.kana) form.run(w.entSeq, k.text, 'kana', k.common ? 1 : 0);
      const texts = [...w.kanji.map((k) => k.text), ...w.kana.map((k) => k.text)];
      const glosses = w.senses.flatMap((s) => s.glosses);
      fts.run(`${texts.join(' ')} | ${glosses.join('; ')}`, w.entSeq);
    }
  })();
}
