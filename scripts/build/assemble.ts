/**
 * Assembles every content item from loaded sources + content/ – no file output, so it can be
 * tested and run twice to compare (ID stability).
 *
 * Scope (specs.md S8.1): items for BUILD_ITEM_LEVELS from content/lists, plus "group 2" items
 * (track brse or tag spec) at any level. N2 joined on 2026-12-24 (Long's request).
 */
import type { JlptLevel } from '@nihongo/shared';
import type { HanVietOverride, KanjiOverride } from '@nihongo/shared/content';
import { type AuthoredContent, addAuthoredItems, ruleOrder } from './authored';
import { applyBrseTerms, resolveBrseTerms } from './brse';
import { checkLinks, checkRequireCycles } from './checks';
import { addCurriculum } from './curriculum';
import { addKanjiItems } from './kanji';
import type { JlptLists } from './lists';
import { BuildState } from './model';
import { addRuleMatches, resolveRuleWords } from './rule-match';
import type { JmdictWord, KanjidicChar, UnihanData } from './sources';
import { addSyllabus } from './syllabus';
import {
  addVocabItems,
  displayForm,
  listedKey,
  resolveVocabOverrides,
  type VocabCandidate,
} from './vocab';
import type { WordIndex } from './word-index';

export const BUILD_ITEM_LEVELS: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2'];

export interface LoadedSources {
  index: WordIndex;
  words: Map<number, JmdictWord>;
  lists: JlptLists;
  kanjidic: Map<string, KanjidicChar>;
  kradfile: Map<string, string[]>;
  unihan: UnihanData;
}

const isGroupTwo = (x: { tracks?: string[] | undefined; tags?: string[] | undefined }) =>
  (x.tracks ?? []).includes('brse') || (x.tags ?? []).includes('spec');

export function assembleContent(authored: AuthoredContent, src: LoadedSources): BuildState {
  const state = new BuildState();
  state.report.errors.push(...src.lists.aliasErrors);
  const rank = ruleOrder(authored);

  // --- kanji --------------------------------------------------------------------------------
  const kanjiOverrides = new Map<string, KanjiOverride>();
  for (const o of authored.kanjiOverrides) {
    if (!o.reviewed) state.report.skippedUnreviewedOverrides.push(`${o.item} (kanji override)`);
    else if (kanjiOverrides.has(o.item))
      state.report.errors.push(`two reviewed kanji overrides for ${o.item}`);
    else kanjiOverrides.set(o.item, o);
  }
  const hanVietOverrides = new Map<string, HanVietOverride>();
  for (const o of authored.hanViet) {
    if (!o.reviewed) state.report.skippedUnreviewedOverrides.push(`${o.item} (han-viet)`);
    else hanVietOverrides.set(o.item, o);
  }

  const kanjiChars: { char: string; level: JlptLevel | null; groupTwo: boolean }[] = [];
  for (const level of BUILD_ITEM_LEVELS) {
    for (const char of src.lists.kanjiByLevel.get(level) ?? [])
      kanjiChars.push({ char, level, groupTwo: false });
  }
  for (const o of kanjiOverrides.values()) {
    const char = o.item.slice(2);
    if (isGroupTwo(o) && !kanjiChars.some((k) => k.char === char)) {
      kanjiChars.push({ char, level: src.lists.levelByKanji.get(char) ?? null, groupTwo: true });
    }
  }
  addKanjiItems(state, {
    chars: kanjiChars,
    kanjidic: src.kanjidic,
    kradfile: src.kradfile,
    unihan: src.unihan,
    overrides: kanjiOverrides,
    hanVietOverrides,
    ruleRank: rank,
  });

  // --- vocab --------------------------------------------------------------------------------
  const listed = new Map<string, number>();
  for (const rows of src.lists.vocabByLevel.values()) {
    for (const row of rows) {
      const seq = row.resolution.entSeq;
      const word = seq === null ? undefined : src.words.get(seq);
      if (seq === null || !word) continue;
      const shown = displayForm(
        { form: row.form, reading: row.reading || word.kana[0]?.text || row.form },
        word,
      );
      for (const key of [listedKey(row.form, row.reading), listedKey(shown.form, shown.reading)])
        if (!listed.has(key)) listed.set(key, seq);
    }
  }
  // an override of a BrSE term (リスク) belongs to the entry the term resolved to
  const brseTerms = resolveBrseTerms(authored.brseTerms, src.index);
  for (const t of brseTerms.terms) {
    const key = listedKey(t.form, src.words.get(t.entSeq)?.kana[0]?.text ?? t.form);
    if (!listed.has(key)) listed.set(key, t.entSeq);
  }
  const vocabOverrides = resolveVocabOverrides(state, authored.vocabOverrides, src.index, listed);
  const candidates: VocabCandidate[] = [];
  for (const level of BUILD_ITEM_LEVELS) {
    const rows = src.lists.vocabByLevel.get(level) ?? [];
    const resolvedForms = new Set(
      rows.filter((r) => r.resolution.entSeq !== null).map((r) => r.form),
    );
    rows.forEach((row, listOrder) => {
      const label = `${level} ${row.form}【${row.reading || '?'}】`;
      const { entSeq, status, candidates: ids } = row.resolution;
      if (entSeq === null) {
        if (resolvedForms.has(row.form)) state.report.listCrossPaired.push(label);
        else state.report.listNotFound.push(label);
        return;
      }
      if (status === 'ambiguous')
        state.report.listAmbiguous.push(`${label} → v:${entSeq} (candidates ${ids.join(', ')})`);
      candidates.push({ form: row.form, reading: row.reading, level, listOrder, entSeq });
    });
  }
  for (const { override, entSeq } of vocabOverrides.values()) {
    if (isGroupTwo(override) && !candidates.some((c) => c.entSeq === entSeq)) {
      candidates.push({
        form: override.form,
        reading: override.reading,
        level: src.lists.levelBySeq.get(entSeq) ?? null,
        listOrder: 999_999,
        entSeq,
      });
    }
  }
  addVocabItems(state, { candidates, words: src.words, overrides: vocabOverrides, ruleRank: rank });
  // BrSE IT terms (S19): tag the JLPT words, add the others (reading/meanings from JMdict)
  const brse = applyBrseTerms(state, brseTerms, src.lists.levelBySeq);
  addVocabItems(state, {
    candidates: brse,
    words: src.words,
    overrides: vocabOverrides,
    ruleRank: rank,
  });

  for (const id of kanjiOverrides.keys()) {
    if (!state.items.has(id))
      state.report.warnings.push(
        `kanji override ${id}: kanji is not built at ${BUILD_ITEM_LEVELS.join('/')} – ignored`,
      );
  }
  for (const { override, entSeq } of vocabOverrides.values()) {
    if (!state.items.has(`v:${entSeq}`)) {
      state.report.warnings.push(
        `vocab override ${override.form}【${override.reading}】 (v:${entSeq}): word is not built – ignored`,
      );
    }
  }

  // --- authored items, syllabus, checks ---------------------------------------------------------
  const resolved = resolveRuleWords(state, authored, src.index);
  addAuthoredItems(state, resolved, rank);
  addRuleMatches(state, resolved, src.words);
  addSyllabus(state, authored.syllabus, src.index);
  addCurriculum(state, authored.curriculum, src.index);
  checkLinks(state);
  checkRequireCycles(state);
  return state;
}
