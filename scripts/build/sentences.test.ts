/**
 * Tatoeba index parsing and sentence linking (specs.md S10.2). Words and sentences come from
 * content/_examples; ent_seq values are synthetic test IDs, not JMdict data.
 */
import { describe, expect, it } from 'vitest';
import {
  linkSentences,
  parseIndexLine,
  parseIndexToken,
  readTarEntry,
  type VocabForSentences,
} from './sentences';

describe('parseIndexToken', () => {
  it('reads headword only', () => {
    expect(parseIndexToken('雨')).toEqual({ headword: '雨', surface: '雨', checked: false });
  });

  it('reads reading, ent_seq, sense, surface and the checked mark in any combination', () => {
    expect(parseIndexToken('降る(ふる)[01]{降っています}~')).toEqual({
      headword: '降る',
      reading: 'ふる',
      surface: '降っています',
      checked: true,
    });
    expect(parseIndexToken('が(#1)[01]')).toEqual({
      headword: 'が',
      entSeq: 1,
      surface: 'が',
      checked: false,
    });
  });

  it('rejects malformed tokens', () => {
    expect(parseIndexToken('{今}')).toBeNull();
    expect(parseIndexToken('今(いま')).toBeNull();
  });
});

describe('parseIndexLine', () => {
  it('splits id, meaning id and the B-line', () => {
    expect(parseIndexLine('10\t20\t今 雨~ が 降る{降っています}')).toEqual({
      sentenceId: 10,
      tokens: [
        { headword: '今', surface: '今', checked: false },
        { headword: '雨', surface: '雨', checked: true },
        { headword: 'が', surface: 'が', checked: false },
        { headword: '降る', surface: '降っています', checked: false },
      ],
    });
  });
});

const ame: VocabForSentences = {
  itemId: 'v:1',
  entSeq: 1,
  form: '雨',
  forms: ['雨'],
  readings: ['あめ'],
};
const furu: VocabForSentences = {
  itemId: 'v:2',
  entSeq: 2,
  form: '降る',
  forms: ['降る'],
  readings: ['ふる'],
};
const kaigi: VocabForSentences = {
  itemId: 'v:3',
  entSeq: 3,
  form: '会議',
  forms: ['会議'],
  readings: ['かいぎ'],
};

describe('linkSentences', () => {
  const text = new Map([
    [1, '今、雨が降っています。'],
    [2, '今、雨降ってる。'],
    [3, '雨'],
    [4, '雨の日も雨の夜も好きです。'],
  ]);

  it('links an uninflected form and records where to underline it', () => {
    const build = linkSentences([ame, furu, kaigi], ['1\t0\t今 雨 が 降る{降っています}'], text);
    expect(build.sentences).toEqual([{ itemId: 's:tatoeba:1', ja: '今、雨が降っています。' }]);
    expect(build.words).toEqual([
      { sentenceId: 's:tatoeba:1', itemId: 'v:1', start: 2, length: 1, checked: false, rank: 0 },
    ]);
    // 降る appears inflected → not linked (the answer must be the item's own reading)
    expect(build.vocabWithoutSentence).toEqual(['v:2', 'v:3']);
  });

  it('keeps a sentence once when it has several index lines', () => {
    const build = linkSentences([ame], ['1\t0\t今 雨 が', '1\t5\t今 雨~ が'], text);
    expect(build.words).toEqual([
      { sentenceId: 's:tatoeba:1', itemId: 'v:1', start: 2, length: 1, checked: true, rank: 0 },
    ]);
  });

  it('skips too short sentences and forms that occur twice', () => {
    const build = linkSentences(
      [ame],
      ['3\t0\t雨', '4\t0\t雨 の 日 も 雨 の 夜 も 好き です'],
      text,
    );
    expect(build.words).toEqual([]);
  });

  it('uses reading and ent_seq to tell items with the same headword apart', () => {
    const other: VocabForSentences = { ...ame, itemId: 'v:9', entSeq: 9, readings: ['う'] };
    const lines = ['1\t0\t雨(あめ) が 降る{降っています}'];
    expect(linkSentences([ame, other], lines, text).words.map((w) => w.itemId)).toEqual(['v:1']);
    expect(
      linkSentences([ame, other], ['1\t0\t雨(#9) が'], text).words.map((w) => w.itemId),
    ).toEqual(['v:9']);
    // ambiguous without reading/ent_seq → skipped rather than guessed
    expect(linkSentences([ame, other], ['1\t0\t雨 が'], text).words).toEqual([]);
  });

  it('prefers checked, then shorter sentences, and keeps at most five', () => {
    const many = new Map<number, string>();
    const lines: string[] = [];
    for (let i = 0; i < 7; i++) {
      many.set(100 + i, `今、雨が降っています${'。'.repeat(7 - i)}`);
      lines.push(`${100 + i}\t0\t今 雨${i === 0 ? '~' : ''} が`);
    }
    const build = linkSentences([ame], lines, many);
    expect(build.words.map((w) => [w.sentenceId, w.rank])).toEqual([
      ['s:tatoeba:100', 0],
      ['s:tatoeba:106', 1],
      ['s:tatoeba:105', 2],
      ['s:tatoeba:104', 3],
      ['s:tatoeba:103', 4],
    ]);
  });
});

describe('readTarEntry', () => {
  it('finds a file by name in a ustar archive', () => {
    const header = new Uint8Array(512);
    const enc = new TextEncoder();
    header.set(enc.encode('dir/jpn_indices.csv'), 0);
    header.set(enc.encode('00000000005\0'), 124);
    const data = new Uint8Array(512);
    data.set(enc.encode('a\tb\n'), 0);
    const tar = new Uint8Array([...header, ...data, ...new Uint8Array(1024)]);
    expect(new TextDecoder().decode(readTarEntry(tar, 'jpn_indices.csv') ?? undefined)).toBe(
      'a\tb\n\0',
    );
    expect(readTarEntry(tar, 'missing.csv')).toBeNull();
  });
});
