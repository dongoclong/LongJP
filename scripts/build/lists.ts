/** Reads content/lists and resolves every vocab row to a JMdict entry. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { JLPT_LEVELS, type JlptLevel } from '@nihongo/shared';
import { type ListVocabRow, parseKanjiList, parseVocabList } from '../lib/jlpt-lists';
import type { WordIndex, WordResolution } from './word-index';

export interface ResolvedListRow extends ListVocabRow {
  level: JlptLevel;
  resolution: WordResolution;
}

export interface JlptLists {
  kanjiByLevel: Map<JlptLevel, string[]>;
  vocabByLevel: Map<JlptLevel, ResolvedListRow[]>;
  /** Easiest level a dictionary entry appears at (specs.md S8.3: N5–N1 stored for every listed word). */
  levelBySeq: Map<number, JlptLevel>;
  levelByKanji: Map<string, JlptLevel>;
}

const levelNumber = (level: JlptLevel) => level.slice(1);

/**
 * tanos lists suru-verbs as 散歩【さんぽする】 or コピーする; JMdict has the noun (散歩, コピー).
 * Only that one known pattern is retried – anything else is reported, not guessed.
 */
export function resolveListRow(index: WordIndex, row: ListVocabRow): WordResolution {
  const first = index.resolve(row.form, row.reading, { strict: false });
  if (first.entSeq !== null || !row.reading.endsWith('する')) return first;
  const form = row.form.endsWith('する') ? row.form.slice(0, -2) : row.form;
  return index.resolve(form, row.reading.slice(0, -2), { strict: false });
}

export function loadJlptLists(contentDir: string, index: WordIndex): JlptLists {
  const kanjiByLevel = new Map<JlptLevel, string[]>();
  const vocabByLevel = new Map<JlptLevel, ResolvedListRow[]>();
  const levelBySeq = new Map<number, JlptLevel>();
  const levelByKanji = new Map<string, JlptLevel>();

  for (const level of JLPT_LEVELS) {
    const dir = path.join(contentDir, 'lists');
    const kanji = parseKanjiList(
      readFileSync(path.join(dir, `n${levelNumber(level)}-kanji.txt`), 'utf8'),
    );
    kanjiByLevel.set(level, kanji);
    for (const k of kanji) if (!levelByKanji.has(k)) levelByKanji.set(k, level);

    const rows = parseVocabList(
      readFileSync(path.join(dir, `n${levelNumber(level)}-vocab.tsv`), 'utf8'),
    ).map((row) => ({ ...row, level, resolution: resolveListRow(index, row) }));
    vocabByLevel.set(level, rows);
    for (const row of rows) {
      const seq = row.resolution.entSeq;
      if (seq !== null && !levelBySeq.has(seq)) levelBySeq.set(seq, level);
    }
  }
  return { kanjiByLevel, vocabByLevel, levelBySeq, levelByKanji };
}
