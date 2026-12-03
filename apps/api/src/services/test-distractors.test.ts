/** Rule-made wrong options (specs.md S10). Words and readings from docs/test-cases/answer-checker.yaml. */
import { describe, expect, it } from 'vitest';
import {
  otherReadingVariants,
  pickDistractors,
  readingVariants,
  seededRandom,
  writingVariants,
} from './test-distractors';

describe('readingVariants', () => {
  it('がっこう: drop っ, voice/unvoice, shorten the long vowel', () => {
    const v = readingVariants('がっこう');
    expect(v.sokuon).toContain('がこう');
    expect(v.dakuten).toEqual(expect.arrayContaining(['かっこう', 'がっごう']));
    expect(v['long-vowel']).toContain('がっこ');
  });

  it('かいぎ / いっぽん / せんせい / びょういん: the near-miss shapes of S4.3', () => {
    expect(readingVariants('かいぎ').dakuten).toContain('かいき');
    expect(readingVariants('いっぽん').dakuten).toContain('いっほん');
    expect(readingVariants('せんせい')['long-vowel']).toContain('せんせ');
    expect(readingVariants('びょういん')['small-kana']).toContain('びよういん');
    expect(readingVariants('きて').sokuon).toContain('きって');
    // never っ after ん, っ or a long vowel
    expect(readingVariants('せんせい').sokuon).toEqual([]);
    expect(readingVariants('がっこう').sokuon).toEqual(['がこう']);
  });
});

describe('otherReadingVariants', () => {
  const sei = { char: '晴', on: ['セイ'], kun: ['は.れる', 'は.れ'] };
  it('晴れ (はれ): the On reading with the same ending', () => {
    expect(otherReadingVariants('晴れ', 'はれ', sei)).toEqual(['せいれ']);
  });
  it('晴 alone read せい: the Kun stem', () => {
    expect(otherReadingVariants('晴', 'せい', sei)).toEqual(['は']);
  });
  it('words of several kanji: only when the reading starts with a reading of the first kanji', () => {
    // がっこう does not start with がく (っ): nothing to swap
    expect(
      otherReadingVariants('学校', 'がっこう', { char: '学', on: ['ガク'], kun: ['まな.ぶ'] }),
    ).toEqual([]);
    // synthetic compound 晴学 = セイ + ガク (readings of the fixture kanji, not a real word)
    expect(otherReadingVariants('晴学', 'せいがく', sei)).toEqual(['はがく']);
  });
});

describe('writingVariants', () => {
  it('持つ with the confusable group 待/持/特', () => {
    const group = ['待', '持', '特'];
    expect(writingVariants('持つ', (c) => (group.includes(c) ? group : []))).toEqual([
      '待つ',
      '特つ',
    ]);
  });
});

describe('pickDistractors', () => {
  it('takes options from different rules, skipping excluded ones and bad starts', () => {
    const picked = pickDistractors(
      [['がこう', 'がっこ'], ['かっこう'], ['っこう', 'がっこう']],
      (o) => o === 'がっこう',
      3,
      seededRandom(1),
    );
    expect(picked).toHaveLength(3);
    expect(new Set(picked)).toEqual(new Set(['がこう', 'がっこ', 'かっこう']));
  });

  it('returns null when there are not enough options', () => {
    expect(pickDistractors([['a', 'b']], () => false, 3, seededRandom(1))).toBeNull();
  });
});
