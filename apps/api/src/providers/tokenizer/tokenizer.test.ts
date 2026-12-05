/** kuromoji wrapper (S16). Sentence from content/_examples/grammar.yaml. */
import { describe, expect, it } from 'vitest';
import { getTokenizer } from './index';

describe('tokenizer', () => {
  it('keeps content words with their dictionary form, drops particles and auxiliaries', async () => {
    const t = await getTokenizer();
    const tokens = t.tokenize('今、雨が降っています。');
    expect(tokens.map((k) => k.surface).join('')).toBe('今、雨が降っています。');
    const content = tokens.filter((k) => k.content);
    expect(content.map((k) => k.basic)).toEqual(['今', '雨', '降る']);
    const furu = content[2];
    expect(furu?.start).toBe(4);
    expect(furu?.basicReading).toBe('ふる');
  }, 30_000);

  it('reads a whole text in hiragana', async () => {
    const t = await getTokenizer();
    expect(t.reading('雨')).toBe('あめ');
  }, 30_000);
});
