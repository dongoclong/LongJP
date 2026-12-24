/**
 * Resolves a word written as form + reading to a JMdict entry (ent_seq). Content never contains a
 * hand-written ent_seq (CLAUDE.md); this is the only place that maps words to entries.
 */
import { toHiragana } from 'wanakana';
import type { ListAlias } from '../lib/jlpt-lists';
import type { JmdictWord } from './sources';

export interface WordResolution {
  entSeq: number | null;
  /** Entries still matching after the reading filter (for reports). */
  candidates: number[];
  status: 'unique' | 'narrowed' | 'ambiguous' | 'not-found';
}

const kanaKey = (s: string) => toHiragana(s, { passRomaji: true });

export class WordIndex {
  private readonly byText = new Map<string, JmdictWord[]>();
  readonly bySeq = new Map<number, JmdictWord>();
  /** Corrected list rows (content/lists/aliases.tsv), `form|reading` of the row → entry. */
  private readonly aliases = new Map<string, { entSeq: number; alias: ListAlias }>();

  constructor(words: JmdictWord[]) {
    for (const w of words) {
      this.bySeq.set(w.entSeq, w);
      const texts = new Set([...w.kanji.map((k) => k.text), ...w.kana.map((k) => k.text)]);
      for (const t of texts) {
        const list = this.byText.get(t);
        if (list) list.push(w);
        else this.byText.set(t, [w]);
      }
    }
  }

  /** Registers list corrections; returns a message for every line that is not exactly one entry. */
  addAliases(aliases: ListAlias[]): string[] {
    const errors: string[] = [];
    for (const alias of aliases) {
      if (!alias.target) continue;
      const { form, reading, gloss } = alias.target;
      const found = this.entriesWithText(form).filter(
        (w) =>
          matchesReading(w, form, reading, (s) => s) &&
          (gloss === null || w.senses.some((s) => s.glosses.includes(gloss))),
      );
      const [only] = found;
      if (only && found.length === 1)
        this.aliases.set(`${alias.form}|${alias.reading}`, { entSeq: only.entSeq, alias });
      else
        errors.push(
          `aliases.tsv ${alias.form}【${alias.reading}】 → ${form}【${reading}】 matches ${found.length} entries (${found.map((w) => w.entSeq).join(', ')})`,
        );
    }
    // the corrected spelling, as the syllabus and curriculum write it, names the same entry
    for (const found of [...this.aliases.values()]) {
      const t = found.alias.target;
      const key = `${t?.form}|${t?.reading}`;
      if (!this.aliases.has(key)) this.aliases.set(key, found);
    }
    return errors;
  }

  alias(form: string, reading: string) {
    return this.aliases.get(`${form}|${reading}`);
  }

  /** Entries that have `text` as a written form or reading – for lookups by form only. */
  entriesWithText(text: string): JmdictWord[] {
    return this.byText.get(text) ?? [];
  }

  /**
   * strict: more than one entry → ambiguous (overrides must be unambiguous, content/_examples/README.md).
   * non-strict (JLPT lists): narrow by "commonness", then take the lowest ent_seq and say so.
   */
  resolve(form: string, reading: string, options: { strict: boolean }): WordResolution {
    let candidates = this.entriesWithText(form);
    if (reading) {
      const exact = candidates.filter((w) => matchesReading(w, form, reading, (s) => s));
      candidates =
        exact.length > 0
          ? exact
          : candidates.filter((w) => matchesReading(w, form, reading, kanaKey));
    }
    const ids = candidates.map((w) => w.entSeq).sort((a, b) => a - b);
    if (candidates.length === 0) return { entSeq: null, candidates: [], status: 'not-found' };
    if (candidates.length === 1)
      return { entSeq: ids[0] ?? null, candidates: ids, status: 'unique' };
    if (options.strict) return { entSeq: null, candidates: ids, status: 'ambiguous' };

    const formCommon = candidates.filter(
      (w) =>
        w.kanji.some((k) => k.text === form && k.common) ||
        w.kana.some((k) => k.text === form && k.common),
    );
    const narrowed = formCommon.length > 0 ? formCommon : candidates.filter((w) => w.common);
    const pool = (narrowed.length > 0 ? narrowed : candidates)
      .map((w) => w.entSeq)
      .sort((a, b) => a - b);
    return {
      entSeq: pool[0] ?? null,
      candidates: ids,
      status: pool.length === 1 ? 'narrowed' : 'ambiguous',
    };
  }
}

function matchesReading(
  w: JmdictWord,
  form: string,
  reading: string,
  key: (s: string) => string,
): boolean {
  const isKanjiForm = w.kanji.some((k) => k.text === form);
  return w.kana.some(
    (k) =>
      key(k.text) === key(reading) &&
      (!isKanjiForm || k.appliesToKanji.includes('*') || k.appliesToKanji.includes(form)),
  );
}
