/** Reads content/lists and resolves every vocab row to a JMdict entry. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { JLPT_LEVELS, type JlptLevel } from '@nihongo/shared';
import {
  type ListVocabRow,
  parseKanjiList,
  parseListAliases,
  parseVocabList,
} from '../lib/jlpt-lists';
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
  /** Lines of content/lists/aliases.tsv that do not name exactly one entry – build errors. */
  aliasErrors: string[];
}

const levelNumber = (level: JlptLevel) => level.slice(1);

/**
 * tanos lists suru-verbs as 散歩【さんぽする】 or コピーする; JMdict has the noun (散歩, コピー).
 * Only that one known pattern is retried – anything else is reported, not guessed.
 * Rows corrected by hand (content/lists/aliases.tsv) come first.
 */
export function resolveListRow(index: WordIndex, row: ListVocabRow): WordResolution {
  const alias = index.alias(row.form, row.reading);
  if (alias) return { entSeq: alias.entSeq, candidates: [alias.entSeq], status: 'unique' };
  const first = index.resolve(row.form, row.reading, { strict: false });
  if (first.entSeq !== null || !row.reading.endsWith('する')) return first;
  const form = row.form.endsWith('する') ? row.form.slice(0, -2) : row.form;
  return index.resolve(form, row.reading.slice(0, -2), { strict: false });
}

/**
 * Spelling to show for a list row. A row cut off in the source (素晴らし) takes the corrected
 * spelling; a kana row (また) stays in kana, as every kana row of the lists does.
 */
function shownRow(index: WordIndex, row: ListVocabRow, entSeq: number | null): ListVocabRow {
  const target = index.alias(row.form, row.reading)?.alias.target;
  const word = entSeq === null ? undefined : index.bySeq.get(entSeq);
  if (!target || !word) return row;
  const known = [...word.kanji, ...word.kana].some((k) => k.text === row.form);
  return known ? row : { ...row, form: target.form, reading: target.reading };
}

export function loadJlptLists(contentDir: string, index: WordIndex): JlptLists {
  const kanjiByLevel = new Map<JlptLevel, string[]>();
  const vocabByLevel = new Map<JlptLevel, ResolvedListRow[]>();
  const levelBySeq = new Map<number, JlptLevel>();
  const levelByKanji = new Map<string, JlptLevel>();
  const aliases = parseListAliases(
    readFileSync(path.join(contentDir, 'lists', 'aliases.tsv'), 'utf8'),
  );
  const aliasErrors = index.addAliases(aliases);
  const dropped = new Set(aliases.filter((a) => !a.target).map((a) => `${a.form}|${a.reading}`));

  for (const level of JLPT_LEVELS) {
    const dir = path.join(contentDir, 'lists');
    const kanji = parseKanjiList(
      readFileSync(path.join(dir, `n${levelNumber(level)}-kanji.txt`), 'utf8'),
    );
    kanjiByLevel.set(level, kanji);
    for (const k of kanji) if (!levelByKanji.has(k)) levelByKanji.set(k, level);

    const rows = parseVocabList(
      readFileSync(path.join(dir, `n${levelNumber(level)}-vocab.tsv`), 'utf8'),
    )
      .filter((row) => !dropped.has(`${row.form}|${row.reading}`))
      .map((row) => {
        const resolution = resolveListRow(index, row);
        return { ...shownRow(index, row, resolution.entSeq), level, resolution };
      });
    vocabByLevel.set(level, rows);
    for (const row of rows) {
      const seq = row.resolution.entSeq;
      if (seq !== null && !levelBySeq.has(seq)) levelBySeq.set(seq, level);
    }
  }
  return { kanjiByLevel, vocabByLevel, levelBySeq, levelByKanji, aliasErrors };
}
