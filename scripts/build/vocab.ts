/**
 * Vocabulary items: rows of the JLPT lists resolved to JMdict entries, plus reviewed overrides
 * (Vietnamese meanings, rules, requires) referenced by form + reading.
 * Requires (business.md §4.3): a word requires every kanji item it is written with.
 */
import type { JlptLevel, Register, Track } from '@nihongo/shared';
import type { VocabOverride } from '@nihongo/shared/content';
import { resolveListRow } from './lists';
import { type BuildState, levelRank, pad } from './model';
import type { JmdictWord } from './sources';
import type { WordIndex } from './word-index';

export interface VocabCandidate {
  form: string;
  reading: string;
  level: JlptLevel | null;
  /** Position in the source list – lesson-order fallback when no rule applies (no frequency data). */
  listOrder: number;
  entSeq: number;
  /** BrSE terms (S19): tracks/tags of the word when no override sets them. */
  tracks?: Track[];
  tags?: string[];
}

export interface ResolvedOverride {
  override: VocabOverride;
  entSeq: number;
}

/** Overrides must resolve to exactly one entry (content/_examples/README.md); failures are build errors. */
export function resolveVocabOverrides(
  state: BuildState,
  overrides: VocabOverride[],
  index: WordIndex,
  /** Entries the JLPT lists resolved to (lists.levelBySeq). */
  listSeqs: ReadonlySet<number> | ReadonlyMap<number, unknown> = new Set(),
): Map<number, ResolvedOverride> {
  const out = new Map<number, ResolvedOverride>();
  for (const override of overrides) {
    let res = index.resolve(override.form, override.reading, { strict: true });
    if (res.entSeq === null) {
      // kana-only list words (あの, ある…) and する-verbs listed with する (勉強【べんきょうする】):
      // resolve as the JLPT list did, if that word is built –
      // the meaning drafts of S16 are written for exactly those list words
      const asList = resolveListRow(index, {
        form: override.form,
        reading: override.reading,
        note: '',
      });
      if (asList.entSeq !== null && listSeqs.has(asList.entSeq)) res = asList;
    }
    if (res.entSeq === null) {
      const detail =
        res.status === 'ambiguous'
          ? `matches ${res.candidates.length} entries (${res.candidates.join(', ')})`
          : 'matches no JMdict entry';
      state.report.errors.push(`vocab override ${override.form}【${override.reading}】 ${detail}`);
      continue;
    }
    if (!override.reviewed) {
      state.report.skippedUnreviewedOverrides.push(
        `v:${res.entSeq} ${override.form}【${override.reading}】`,
      );
      continue;
    }
    if (out.has(res.entSeq)) {
      state.report.errors.push(
        `two vocab overrides for ${override.form}【${override.reading}】 (v:${res.entSeq})`,
      );
      continue;
    }
    out.set(res.entSeq, { override, entSeq: res.entSeq });
  }
  return out;
}

const KANJI = /\p{Script=Han}/u;

export function addVocabItems(
  state: BuildState,
  input: {
    candidates: VocabCandidate[];
    words: Map<number, JmdictWord>;
    overrides: Map<number, ResolvedOverride>;
    ruleRank: Map<string, number>;
  },
): void {
  for (const c of input.candidates) {
    const id = `v:${c.entSeq}`;
    if (state.items.has(id)) continue; // same entry listed twice (e.g. two spellings) → first row wins
    const word = input.words.get(c.entSeq);
    if (!word) continue;
    const override = input.overrides.get(c.entSeq)?.override;
    const reading = c.reading || word.kana[0]?.text || c.form;

    const ruleIds = override?.rules ?? [];
    const firstRule = ruleIds
      .map((r) => input.ruleRank.get(r))
      .filter((r) => r !== undefined)
      .sort((a, b) => a - b)[0];
    const sortKey =
      firstRule !== undefined
        ? `${levelRank(c.level)}-0-${pad(firstRule)}`
        : `${levelRank(c.level)}-2-${pad(c.listOrder)}-${id}`;

    const meaningsVi = override?.meaningsVi ?? null;
    if (!meaningsVi) state.report.vocabWithoutVi += 1;

    state.addItem(
      {
        id,
        type: 'vocab',
        jlptLevel: c.level,
        tracks: (override?.tracks as Track[] | undefined) ?? c.tracks ?? ['jlpt'],
        register: (override?.register as Register | undefined) ?? 'neutral',
        skills: ['reading', 'writing', 'listening'],
        tags: override?.tags ?? c.tags ?? [],
        sortKey,
        reviewed: true, // imported item (specs.md S8.2)
        deprecated: false,
        source: 'import',
      },
      'vocab',
      {
        entSeq: c.entSeq,
        form: c.form,
        reading,
        forms: word.kanji.map((k) => k.text),
        readings: word.kana.map((k) => k.text),
        meaningsVi,
        synonymsVi: override?.synonymsVi ?? null,
        meaningsEn: word.senses.map((s) => s.glosses.join('; ')).filter(Boolean),
        pos: [...new Set(word.senses.flatMap((s) => s.pos))],
        frequencyRank: null,
      },
    );

    for (const ch of new Set([...c.form].filter((x) => KANJI.test(x)))) {
      if (state.items.has(`k:${ch}`)) state.addLink(id, `k:${ch}`, 'requires');
    }
    for (const req of override?.requires ?? []) state.addLink(id, req, 'requires');
    for (const r of ruleIds) state.addRuleItem(r, id, 'member');
  }
}
