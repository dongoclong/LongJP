/** Read-aloud level 1 (specs.md S21): recognized words against the text, by sound. */
import { beforeAll, describe, expect, it } from 'vitest';
import { getTokenizer, type Tokenizer } from '../providers/tokenizer';
import { matchReading, readingTokens } from './read-aloud-match';

// lines of content/_examples/passages.yaml
const BUTTON = 'ボタンの場所は、ログインボタンの下でお願いします。';
const RELEASE = 'リリースの日は変わりません。';

let tokenizer: Tokenizer;
beforeAll(async () => {
  tokenizer = await getTokenizer();
}, 30_000);
const match = (text: string[], heard: string) => matchReading(text, heard, tokenizer);
const wrong = (r: ReturnType<typeof match>, i: number) =>
  r.sentences[i]?.tokens.filter((t) => t.ok === false).map((t) => t.text);

describe('matchReading', () => {
  it('counts the same words in another spelling, without punctuation, as right', () => {
    const r = match(
      [BUTTON, RELEASE],
      'ボタンの場所はログインボタンの下でおねがいしますリリースの日は変わりません',
    );
    expect(r.share).toBe(1);
    expect(r.sentences.map((s) => s.share)).toEqual([1, 1]);
    // punctuation is not graded
    expect(r.sentences[1]?.tokens.at(-1)).toMatchObject({ text: '。', ok: null });
  });

  it('reads numbers before a counter the same in kanji and digits', () => {
    expect(match(['午後二時に始めます。'], '午後2時に始めます').share).toBe(1);
    expect(match(['二十五日です。'], '25日です').share).toBe(1);
    expect(match(['午後二時に始めます。'], '午後3時に始めます').share).toBeLessThan(1);
    // 一緒 is a word, not a number
    expect(match(['一緒に行きます。'], '一緒に行きます').share).toBe(1);
  });

  it('marks the words heard as something else and says what was heard there', () => {
    const r = match(
      [BUTTON, RELEASE],
      'ボタンの場所はログインボタンの上でお願いしますリリースの日は変わりません',
    );
    expect(wrong(r, 0)).toEqual(['下']);
    expect(wrong(r, 1)).toEqual([]);
    expect(r.sentences[0]?.heard).toBe('ボタンの場所はログインボタンの上でお願いします');
    expect(r.share).toBeGreaterThan(0.9);
    expect(r.share).toBeLessThan(1);
  });

  it('a skipped sentence is all wrong, the others keep their score', () => {
    const r = match([BUTTON, RELEASE], RELEASE);
    expect(r.sentences.map((s) => s.share)).toEqual([0, 1]);
    expect(r.sentences[0]?.heard).toBe('');
  });

  it('does not give points to unrelated speech or to nothing', () => {
    expect(match([BUTTON], '今日は天気がいいので散歩に行きましょう').share).toBeLessThan(0.2);
    expect(match([BUTTON], '').share).toBe(0);
  });
});

describe('readingTokens', () => {
  it('gives kanji their reading, but not numbers and the counters behind them', () => {
    const tokens = readingTokens('3日の午後に変わりません。', tokenizer);
    const reading = (text: string) => tokens.find((t) => t.text === text)?.reading;
    expect(reading('午後')).toBe('ごご');
    expect(reading('変わり')).toBe('かわり');
    expect(reading('3')).toBeNull();
    expect(reading('日')).toBeNull();
    expect(readingTokens('12月です。', tokenizer).find((t) => t.text === '月')?.reading).toBeNull();
    expect(reading('の')).toBeNull();
    expect(tokens.map((t) => t.text).join('')).toBe('3日の午後に変わりません。');
  });
});
