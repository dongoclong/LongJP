/** BrSE terms by stage (specs.md S19). Words are synthetic placeholders, as in build.test.ts. */
import { describe, expect, it } from 'vitest';
import { applyBrseTerms, resolveBrseTerms } from './brse';
import { BuildState } from './model';
import type { JmdictWord } from './sources';
import { WordIndex } from './word-index';

const word = (entSeq: number, kanji: string[], kana: string[], common = true): JmdictWord => ({
  entSeq,
  kanji: kanji.map((text) => ({ text, common })),
  kana: kana.map((text) => ({ text, common, appliesToKanji: ['*'] })),
  senses: [],
  common,
});

const index = new WordIndex([
  word(1, ['甲乙'], ['こうおつ']),
  word(2, ['丙'], ['へい']),
  word(3, ['丁'], ['てい'], false),
  word(4, ['丁'], ['ちょう'], false), // two rare entries with the same form → ambiguous
]);
const terms = {
  stages: [
    { tag: 'stage-test', titleVi: 't', terms: ['甲乙', '戊', '丁'] },
    { tag: 'stage-design', titleVi: 'd', terms: ['丙', '甲乙'] },
  ],
};

describe('resolveBrseTerms', () => {
  it('looks every form up in JMdict; not found and ambiguous are reported, never guessed', () => {
    const r = resolveBrseTerms(terms, index);
    expect(r.terms).toEqual([
      { form: '甲乙', entSeq: 1, tag: 'stage-test' }, // first stage wins for a repeated word
      { form: '丙', entSeq: 2, tag: 'stage-design' },
    ]);
    expect(r.notFound).toEqual(['戊']);
    expect(r.ambiguous).toEqual(['丁 (3, 4)']);
  });
});

describe('applyBrseTerms', () => {
  it('tags a word already built; the others become brse candidates with JMdict reading', () => {
    const state = new BuildState();
    state.items.set('v:1', {
      id: 'v:1',
      tracks: ['jlpt'],
      tags: [],
    } as never);
    const candidates = applyBrseTerms(state, resolveBrseTerms(terms, index), new Map([[2, 'N3']]));
    expect(state.items.get('v:1')).toMatchObject({
      tracks: ['jlpt', 'brse'],
      tags: ['it', 'stage-test'],
    });
    expect(candidates).toEqual([
      expect.objectContaining({
        entSeq: 2,
        reading: '',
        level: 'N3',
        tracks: ['brse'],
        tags: ['it', 'stage-design'],
      }),
    ]);
    expect(state.report.warnings).toEqual([
      'BrSE term 戊: not in JMdict',
      'BrSE term 丁 (3, 4): several JMdict entries – add it as a vocab override',
    ]);
  });
});
