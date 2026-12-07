/**
 * Rule members from imported data (specs.md S17, K5):
 * - resolveRuleWords: examples/exceptions written as form + reading → `{ item: "v:<ent_seq>" }`,
 *   so the stored rule only ever names items by ID (API, Rule detail).
 * - addRuleMatches: a rule's `match` filter picks members (and, for Hán Việt → On, exceptions)
 *   among the built kanji and words – readings come from KANJIDIC2/Unihan/JMdict, never by hand.
 * Listed examples/exceptions win over found members (BuildState.addRuleItem).
 */
import type { RuleContent, RuleExampleContent, RuleMatchContent } from '@nihongo/shared/content';
import type { AuthoredContent } from './authored';
import { resolveListRow } from './lists';
import type { BuildState } from './model';
import type { JmdictWord } from './sources';
import type { WordIndex } from './word-index';

type ItemExample = { item: string; note?: string | undefined };

/** Rules with every word example resolved to an item ID; unresolved words are build errors. */
export function resolveRuleWords(
  state: BuildState,
  authored: AuthoredContent,
  index: WordIndex,
): AuthoredContent {
  const toItem = (ruleId: string, ex: RuleExampleContent): ItemExample[] => {
    if ('item' in ex) return [ex];
    const seq = resolveListRow(index, { form: ex.form, reading: ex.reading, note: '' }).entSeq;
    if (seq === null) {
      state.report.errors.push(`${ruleId}: word ${ex.form}【${ex.reading}】 not found in JMdict`);
      return [];
    }
    return [{ item: `v:${seq}`, ...(ex.note ? { note: ex.note } : {}) }];
  };
  return {
    ...authored,
    rules: authored.rules.map((r) => ({
      ...r,
      rule: {
        ...r.rule,
        examples: r.rule.examples.flatMap((ex) => toItem(r.rule.id, ex)),
        exceptions: r.rule.exceptions.flatMap((ex) => toItem(r.rule.id, ex)),
      } satisfies RuleContent,
    })),
  };
}

const KATAKANA_WORD = /^[゠-ヿ]+$/; // katakana, ー and ・
const KANJI = /\p{Script=Han}/u;
const KANJI_ONLY = /^[\p{Script=Han}々]{2,}$/u;
const endsWithAny = (value: string, finals: string[]) => finals.some((f) => value.endsWith(f));

type KanjiRow = { char: string; onReadings: string[]; hanViet: string[]; components: string[] };
type VocabRow = { entSeq: number; form: string; reading: string; pos: string[] };

/** 'member' | 'exception' | null for one kanji under a kanji filter. */
export function matchKanji(
  m: NonNullable<RuleMatchContent['kanji']>,
  k: KanjiRow,
): 'member' | 'exception' | null {
  if (m.component !== undefined && !k.components.includes(m.component)) return null;
  if (m.hanVietFinal && m.onFinal) {
    const hv = m.hanVietFinal;
    if (!k.hanViet.some((v) => endsWithAny(v, hv))) return null;
    if (k.onReadings.some((on) => endsWithAny(on, m.onFinal ?? []))) return 'member';
    // an exception only when the Hán Việt is unambiguous and there is an On reading to compare
    const allMatch = k.hanViet.every((v) => endsWithAny(v, hv));
    return allMatch && k.onReadings.length > 0 ? 'exception' : null;
  }
  return 'member';
}

/** Whether one built word passes a vocab filter (all given criteria must hold). */
export function matchVocab(
  m: NonNullable<RuleMatchContent['vocab']>,
  v: VocabRow,
  word: JmdictWord | undefined,
): boolean {
  // list rows of する-verbs carry する in the reading (勉強 べんきょうする)
  const reading =
    v.reading.endsWith('する') && !v.form.endsWith('する') ? v.reading.slice(0, -2) : v.reading;
  if (m.pos && !m.pos.some((p) => v.pos.includes(p))) return false;
  if (m.katakana && !KATAKANA_WORD.test(v.form)) return false;
  if (m.kango && !KANJI_ONLY.test(v.form)) return false;
  if (m.readingHas && !m.readingHas.some((s) => reading.includes(s))) return false;
  if (m.tag) {
    const tags = [
      ...(word?.kanji.find((k) => k.text === v.form)?.tags ?? []),
      ...(word?.kana.find((k) => k.text === reading)?.tags ?? []),
    ];
    if (!KANJI.test(v.form) || !m.tag.some((t) => tags.includes(t))) return false;
  }
  return true;
}

/** Adds the members (and exceptions) that each rule's `match` finds among built items. */
export function addRuleMatches(
  state: BuildState,
  authored: AuthoredContent,
  words: Map<number, JmdictWord>,
): void {
  const kanji = [...(state.rows.get('kanji') ?? new Map()).entries()] as [string, KanjiRow][];
  const vocab = [...(state.rows.get('vocab') ?? new Map()).entries()] as [string, VocabRow][];
  for (const { rule } of authored.rules) {
    const m = rule.match;
    if (!m || rule.deprecated) continue;
    let found = 0;
    if (m.kanji) {
      for (const [id, row] of kanji) {
        const role = matchKanji(m.kanji, row);
        if (role) {
          state.addRuleItem(rule.id, id, role);
          found++;
        }
      }
    }
    if (m.vocab) {
      for (const [id, row] of vocab) {
        if (matchVocab(m.vocab, row, words.get(row.entSeq))) {
          state.addRuleItem(rule.id, id, 'member');
          found++;
        }
      }
    }
    if (found === 0) state.report.warnings.push(`${rule.id}: match found no item`);
  }
}
