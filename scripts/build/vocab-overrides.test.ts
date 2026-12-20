/** Vocab overrides resolved like the JLPT lists when strict lookup fails (specs.md S16). Synthetic words. */
import type { VocabOverride } from '@nihongo/shared/content';
import { describe, expect, it } from 'vitest';
import { BuildState } from './model';
import type { JmdictWord } from './sources';
import { resolveVocabOverrides } from './vocab';
import { WordIndex } from './word-index';

const word = (entSeq: number, kanji: string[], kana: string[], common = true): JmdictWord => ({
  entSeq,
  kanji: kanji.map((text) => ({ text, common })),
  kana: kana.map((text) => ({ text, common, appliesToKanji: ['*'] })),
  senses: [],
  common,
});
const index = new WordIndex([
  word(1, [], ['ぬぬ']), // the common kana word the list means
  word(2, ['乙'], ['ぬぬ'], false), // a rare entry with the same reading
  word(3, ['甲'], ['こう']), // 甲【こうする】 is listed as a する-verb
]);
const draft = (form: string, reading: string): VocabOverride => ({
  form,
  reading,
  meaningsVi: ['nghĩa'],
  source: 'ai-draft',
  reviewed: true,
});

describe('resolveVocabOverrides', () => {
  it('a kana-only or する-verb list word resolves as the list did when that word is built', () => {
    const state = new BuildState();
    const out = resolveVocabOverrides(
      state,
      [draft('ぬぬ', 'ぬぬ'), draft('甲', 'こうする')],
      index,
      new Set([1, 3]),
    );
    expect([...out.keys()]).toEqual([1, 3]);
    expect(state.report.errors).toEqual([]);
  });

  it('stays an error when the list never built that word', () => {
    const state = new BuildState();
    expect(resolveVocabOverrides(state, [draft('ぬぬ', 'ぬぬ')], index, new Set()).size).toBe(0);
    expect(state.report.errors[0]).toMatch(/ぬぬ【ぬぬ】 matches 2 entries/);
  });
});
