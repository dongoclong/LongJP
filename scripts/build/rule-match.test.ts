/** Rule members from data (specs.md S17, K5). Characters, readings and words are synthetic placeholders. */
import type { RuleContent } from '@nihongo/shared/content';
import { describe, expect, it } from 'vitest';
import type { AuthoredContent } from './authored';
import { BuildState } from './model';
import { addRuleMatches, matchKanji, matchVocab } from './rule-match';
import type { JmdictWord } from './sources';

const kanji = (
  char: string,
  hanViet: string[],
  onReadings: string[],
  components: string[] = [],
) => ({
  char,
  hanViet,
  onReadings,
  components,
});
const word = (entSeq: number, form: string, reading: string, pos: string[] = ['n']) => ({
  entSeq,
  form,
  reading,
  pos,
});

describe('matchKanji', () => {
  const hv = { hanVietFinal: ['nh'], onFinal: ['イ'] };

  it('takes kanji whose Hán Việt and On reading both end as given', () => {
    expect(matchKanji(hv, kanji('甲', ['abnh'], ['カイ', 'カウ']))).toBe('member');
    expect(matchKanji(hv, kanji('乙', ['abng'], ['カイ']))).toBeNull();
  });

  it('marks an exception only when every Hán Việt matches and no On reading does', () => {
    expect(matchKanji(hv, kanji('丙', ['abnh'], ['カウ']))).toBe('exception');
    expect(matchKanji(hv, kanji('丁', ['abnh', 'abng'], ['カウ']))).toBeNull(); // ambiguous
    expect(matchKanji(hv, kanji('戊', ['abnh'], []))).toBeNull(); // nothing to compare
  });

  it('matches a KRADFILE component', () => {
    expect(matchKanji({ component: '口' }, kanji('己', [], [], ['口', '十']))).toBe('member');
    expect(matchKanji({ component: '口' }, kanji('庚', [], [], ['十']))).toBeNull();
  });
});

describe('matchVocab', () => {
  const jm = (tags: string[]): JmdictWord => ({
    entSeq: 1,
    kanji: [{ text: '甲乙', common: true }],
    kana: [{ text: 'かき', common: true, appliesToKanji: ['*'], tags }],
    senses: [],
    common: true,
  });

  it('checks part of speech, katakana, kango and the reading', () => {
    expect(
      matchVocab({ pos: ['vs'], kango: true }, word(1, '甲乙', 'かき', ['n', 'vs']), undefined),
    ).toBe(true);
    expect(
      matchVocab({ pos: ['vs'], kango: true }, word(1, 'お甲', 'おか', ['vs']), undefined),
    ).toBe(false);
    expect(matchVocab({ katakana: true }, word(1, 'カーキ', 'カーキ'), undefined)).toBe(true);
    expect(matchVocab({ katakana: true }, word(1, 'かき', 'かき'), undefined)).toBe(false);
    expect(
      matchVocab({ kango: true, readingHas: ['っ'] }, word(1, '甲乙', 'かっき'), undefined),
    ).toBe(true);
    // list rows of する-verbs keep する in the reading; it is not part of the word
    expect(matchVocab({ readingHas: ['する'] }, word(1, '甲乙', 'かきする'), undefined)).toBe(
      false,
    );
  });

  it('reads JMdict tags of the matching reading', () => {
    expect(matchVocab({ tag: ['gikun'] }, word(1, '甲乙', 'かき'), jm(['gikun']))).toBe(true);
    expect(matchVocab({ tag: ['gikun'] }, word(1, '甲乙', 'かき'), jm([]))).toBe(false);
  });
});

describe('addRuleMatches', () => {
  const rule = (id: string, match: RuleContent['match'], deprecated = false): RuleContent => ({
    id,
    ruleType: 'han-viet-on',
    jlptLevel: 'N5',
    tracks: ['jlpt'],
    register: 'neutral',
    title: 't',
    explanationVi: 'e',
    examples: [{ item: 'k:甲' }],
    exceptions: [],
    match,
    source: 'ai-draft',
    reviewed: false,
    ...(deprecated ? { deprecated } : {}),
  });

  it('adds members and exceptions, keeps listed examples, warns when nothing matches', () => {
    const state = new BuildState();
    state.rows.set(
      'kanji',
      new Map([
        ['k:甲', kanji('甲', ['abnh'], ['カイ'])],
        ['k:乙', kanji('乙', ['abnh'], ['カイ'])],
        ['k:丙', kanji('丙', ['abnh'], ['カウ'])],
      ]),
    );
    state.addRuleItem('r:a', 'k:甲', 'example');
    const authored = {
      rules: [
        {
          rule: rule('r:a', { kanji: { hanVietFinal: ['nh'], onFinal: ['イ'] } }),
          file: 'f',
          index: 0,
        },
        { rule: rule('r:b', { kanji: { component: '口' } }), file: 'f', index: 1 },
        { rule: rule('r:c', { kanji: { component: '十' } }, true), file: 'f', index: 2 },
      ],
    } as unknown as AuthoredContent;

    addRuleMatches(state, authored, new Map());

    const roles = Object.fromEntries(
      [...state.ruleItems.values()].map((r) => [`${r.ruleId} ${r.itemId}`, r.role]),
    );
    expect(roles).toEqual({ 'r:a k:甲': 'example', 'r:a k:乙': 'member', 'r:a k:丙': 'exception' });
    expect(state.report.warnings).toEqual(['r:b: match found no item']);
  });
});
