/**
 * Paths of specs.md S4 that the golden file does not cover. Japanese values come from the golden
 * file and content/_examples; sentences in the phrase tests are synthetic placeholders (not content).
 */
import { describe, expect, it } from 'vitest';
import { checkAnswer, gradedOnServer } from './check';
import { cer, diffChars, levenshtein } from './distance';
import { kanjiReadingQuestion } from './kanji-reading';
import { normalizeKana, normalizeVi } from './normalize';
import { finalRating } from './rating';

describe('normalization (S4.1)', () => {
  it('romaji with final n, full-width letters, katakana', () => {
    expect(normalizeKana('sen')).toBe('せん');
    expect(normalizeKana('ＳＥＩ')).toBe('せい');
    expect(normalizeKana('ガッコウ')).toBe('がっこう');
  });

  it('Vietnamese drops every diacritic', () => {
    expect(normalizeVi('  Đường   Phố! ')).toBe('duong pho');
  });

  it('ー matches the vowel it stands for', () => {
    const r = checkAnswer({
      cardType: 'vocab-reading',
      inputMode: 'kana',
      given: 'こおひい',
      accepted: ['コーヒー'],
    });
    expect(r.result).toBe('correct');
  });
});

describe('kana near-miss (S4.3)', () => {
  const reading = (given: string, accepted: string[], lookup?: Record<string, string>) =>
    checkAnswer(
      { cardType: 'vocab-reading', inputMode: 'kana', given, accepted },
      { lookupWord: (k) => (lookup?.[k] ? { form: lookup[k] } : null) },
    );

  it('extra sokuon', () => {
    expect(reading('きって', ['きて'])).toMatchObject({
      result: 'near',
      errorType: 'extra-sokuon',
    });
  });

  it('a one-character slip that spells another word is wrong and names it', () => {
    expect(reading('とけき', ['とけい'], { とけき: '〇〇' })).toEqual({
      result: 'wrong',
      otherWord: '〇〇',
    });
  });

  it('length difference over 1 is never near', () => {
    expect(reading('が', ['がっこう']).result).toBe('wrong');
  });

  it('other comes before near', () => {
    const q = kanjiReadingQuestion({ on: ['セイ'], kun: ['は.れる', 'は.れ'] });
    expect(q).toEqual({ asking: 'on', accepted: ['セイ'], otherValid: ['はれる', 'はれ'] });
  });

  it('asks Kun when the kanji has no On reading', () => {
    expect(kanjiReadingQuestion({ on: [], kun: ['は.れる'] }).asking).toBe('kun');
  });
});

describe('vocab-recall', () => {
  const recall = (given: string) =>
    checkAnswer({
      cardType: 'vocab-recall',
      inputMode: 'ime',
      given,
      accepted: ['学校'],
      acceptedReadings: ['がっこう'],
    }).result;

  it('accepts the spelling, plain kana and romaji; near on the reading', () => {
    expect(recall('学校')).toBe('correct');
    expect(recall('がっこう')).toBe('correct');
    expect(recall('gakkou')).toBe('correct');
    expect(recall('がこう')).toBe('near');
    expect(recall('先生')).toBe('wrong');
  });
});

describe('phrase-recall (S4.4)', () => {
  const readings: Record<string, string> = { AB: 'あい', aB: 'あい', AC: 'あう' };
  const phrase = (given: string) =>
    checkAnswer(
      {
        cardType: 'phrase-recall',
        inputMode: 'ime',
        given,
        accepted: ['AB'],
        altRegisters: [{ register: 'casual', ja: 'XY' }],
      },
      { toReading: (s) => readings[s] ?? s },
    );

  it('same reading, other spelling → correct', () => {
    expect(phrase('aB').result).toBe('correct');
  });

  it('other register → near wrong-register with the register as hint', () => {
    expect(phrase('XY')).toMatchObject({
      result: 'near',
      errorType: 'wrong-register',
      hint: 'casual',
    });
  });

  it('far off → wrong, always with a diff', () => {
    const r = phrase('AC');
    expect(r.result).toBe('wrong');
    expect(r.diff).toBeDefined();
  });

  it('needs the server reading function', () => {
    expect(() =>
      checkAnswer({ cardType: 'phrase-recall', inputMode: 'ime', given: 'x', accepted: ['y'] }),
    ).toThrow('server');
  });
});

describe('choice (S5.3)', () => {
  it('exact option only', () => {
    const base = {
      cardType: 'vocab-meaning' as const,
      inputMode: 'choice' as const,
      accepted: ['school'],
    };
    expect(checkAnswer({ ...base, given: 'school' }).result).toBe('correct');
    expect(checkAnswer({ ...base, given: 'School' }).result).toBe('wrong');
  });
});

describe('Vietnamese tolerance (S4.5)', () => {
  const vi = (given: string, accepted: string) =>
    checkAnswer({ cardType: 'kanji-meaning', inputMode: 'vi', given, accepted: [accepted] }).result;

  it('exact under 5 characters, 1 edit for 5–9, 2 edits from 10', () => {
    expect(vi('nag', 'nang')).toBe('wrong');
    expect(vi('truog', 'truong')).toBe('correct');
    expect(vi('truong hc', 'truong hoc')).toBe('correct');
    expect(vi('truog h', 'truong hoc')).toBe('wrong');
  });
});

describe('distance helpers', () => {
  it('levenshtein / cer / diff', () => {
    expect(levenshtein('きって', 'きて')).toBe(1);
    expect(cer('ab', '')).toBe(1);
    expect(diffChars('abc', 'axc')).toEqual([
      { op: 'equal', text: 'a' },
      { op: 'extra', text: 'x' },
      { op: 'missing', text: 'b' },
      { op: 'equal', text: 'c' },
    ]);
  });
});

describe('finalRating', () => {
  it('Easy only when asked; other never counts', () => {
    expect(finalRating(['correct'], { easy: true })).toBe('Easy');
    expect(finalRating(['other', 'other', 'wrong'])).toBe('Again');
    expect(finalRating([])).toBeNull();
  });
});

describe('dictation of a word written only in kana (S4.4, S5)', () => {
  const hear = (given: string) =>
    checkAnswer({
      cardType: 'listening-dictation',
      inputMode: 'kana',
      given,
      accepted: ['コーヒー'],
    });

  it('needs no sentence reading, so the web app can grade it first', () => {
    expect(hear('こーひー').result).toBe('correct');
    expect(hear('こひー')).toMatchObject({ result: 'near', errorType: 'long-vowel' });
    expect(gradedOnServer({ cardType: 'listening-dictation', inputMode: 'kana' })).toBe(false);
    expect(gradedOnServer({ cardType: 'listening-dictation', inputMode: 'ime' })).toBe(true);
    expect(gradedOnServer({ cardType: 'phrase-recall', inputMode: 'ime' })).toBe(true);
  });
});

describe('typed Vietnamese meanings (S4.5)', () => {
  const vi = (given: string, ...accepted: string[]) =>
    checkAnswer({ cardType: 'vocab-meaning', inputMode: 'vi', given, accepted }).result;

  it('a note in brackets does not have to be typed', () => {
    expect(vi('nóng', 'nóng (thời tiết)')).toBe('correct');
    expect(vi('nóng thời tiết', 'nóng (thời tiết)')).toBe('correct');
    expect(vi('trầm', '(giọng) trầm')).toBe('correct');
    expect(vi('thời tiết', 'nóng (thời tiết)')).toBe('wrong');
    expect(vi('', '(giọng) trầm')).toBe('wrong');
  });

  it('a/b is one or the other, … is not part of the answer', () => {
    expect(vi('chị', 'anh/chị (ngôi thứ hai)')).toBe('correct');
    expect(vi('anh họ', 'anh/em họ')).toBe('correct');
    expect(vi('nào đó', '… nào đó')).toBe('correct');
  });

  it('con, cái, sự, màu… may be left out or added', () => {
    expect(vi('mèo', 'con mèo')).toBe('correct');
    expect(vi('con cá', 'cá')).toBe('correct');
    expect(vi('đỏ', 'màu đỏ')).toBe('correct');
    // これ is not この; 残る is not "lại"
    expect(vi('này', 'cái này')).toBe('wrong');
    expect(vi('lại', 'còn lại')).toBe('wrong');
  });
});
