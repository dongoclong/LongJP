/** Card spelling of list words. Words are synthetic placeholders, as in build.test.ts. */
import { describe, expect, it } from 'vitest';
import { BuildState } from './model';
import { displayForm, listedKey, resolveVocabOverrides } from './vocab';
import { WordIndex } from './word-index';

const kanji = (text: string, common: boolean) => ({ text, common });
const kana = (text: string, appliesToKanji = ['*']) => ({ text, common: true, appliesToKanji });

describe('displayForm', () => {
  it('drops する that the list adds to a noun', () => {
    const word = { kanji: [kanji('甲乙', true)], kana: [kana('こうおつ')] };
    expect(displayForm({ form: '甲乙', reading: 'こうおつする' }, word)).toEqual({
      form: '甲乙',
      reading: 'こうおつ',
    });
    const katakana = { kanji: [], kana: [kana('アイウ')] };
    expect(displayForm({ form: 'アイウする', reading: 'アイウする' }, katakana)).toEqual({
      form: 'アイウ',
      reading: 'アイウ',
    });
  });

  it('keeps する when it is part of the word', () => {
    const word = { kanji: [kanji('甲する', true)], kana: [kana('こうする')] };
    expect(displayForm({ form: '甲する', reading: 'こうする' }, word)).toEqual({
      form: '甲する',
      reading: 'こうする',
    });
  });

  it('uses the common spelling when the list has a rare one', () => {
    const word = { kanji: [kanji('甲かい', true), kanji('甲い', false)], kana: [kana('こうかい')] };
    expect(displayForm({ form: '甲い', reading: 'こうかい' }, word).form).toBe('甲かい');
  });

  it('keeps the list spelling when it is common, or when no common one fits the reading', () => {
    const both = { kanji: [kanji('乙', true), kanji('丙', true)], kana: [kana('おつ')] };
    expect(displayForm({ form: '丙', reading: 'おつ' }, both).form).toBe('丙');
    const other = {
      kanji: [kanji('丁る', true), kanji('丁', false)],
      kana: [kana('てい', ['丁']), kana('ている', ['丁る'])],
    };
    expect(displayForm({ form: '丁', reading: 'てい' }, other).form).toBe('丁');
  });

  it('keeps a kana list form', () => {
    const word = { kanji: [kanji('戊', true)], kana: [kana('ぼ')] };
    expect(displayForm({ form: 'ぼ', reading: 'ぼ' }, word).form).toBe('ぼ');
  });
});

describe('resolveVocabOverrides', () => {
  const index = new WordIndex([
    {
      entSeq: 1,
      kanji: [],
      kana: [{ text: 'あい', common: true, appliesToKanji: ['*'] }],
      senses: [],
      common: true,
    },
    {
      entSeq: 2,
      kanji: [],
      kana: [{ text: 'あい', common: true, appliesToKanji: ['*'] }],
      senses: [],
      common: true,
    },
  ]);
  const override = {
    form: 'あい',
    reading: 'あい',
    meaningsVi: ['x'],
    source: 'ai-draft',
    reviewed: true,
  };

  it('attaches an ambiguous override to the entry its list word resolved to', () => {
    const state = new BuildState();
    const out = resolveVocabOverrides(
      state,
      [override] as never,
      index,
      new Map([[listedKey('あい', 'あい'), 2]]),
    );
    expect(state.report.errors).toEqual([]);
    expect([...out.keys()]).toEqual([2]);
  });

  it('still refuses an ambiguous override that is not a list word', () => {
    const state = new BuildState();
    resolveVocabOverrides(state, [override] as never, index);
    expect(state.report.errors).toHaveLength(1);
  });
});
