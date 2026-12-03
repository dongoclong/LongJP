import { describe, expect, it } from 'vitest';
import { rubySegments } from './furigana';

// Words from content/_examples; the last case uses made-up strings to test the splitting only.
describe('rubySegments', () => {
  it('leaves trailing okurigana outside the ruby', () => {
    expect(rubySegments('晴れ', 'はれ')).toEqual([{ text: '晴', reading: 'は' }, { text: 'れ' }]);
  });

  it('puts the whole reading over an all-kanji word', () => {
    expect(rubySegments('学校', 'がっこう')).toEqual([{ text: '学校', reading: 'がっこう' }]);
  });

  it('no ruby when the word is written in kana', () => {
    expect(rubySegments('はれ', 'はれ')).toEqual([{ text: 'はれ' }]);
    expect(rubySegments('ハレ', 'はれ')).toEqual([{ text: 'ハレ' }]);
  });

  it('keeps leading kana outside too', () => {
    expect(rubySegments('か晴き', 'かはれき')).toEqual([
      { text: 'か' },
      { text: '晴', reading: 'はれ' },
      { text: 'き' },
    ]);
  });
});
