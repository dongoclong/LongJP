/**
 * Golden cases – docs/test-cases/answer-checker.yaml (Long's answer key). The file is read as is;
 * if a case fails, fix the code (or ask Long), never the case.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { ErrorType } from '../constants';
import { type CheckResultKind, checkAnswer } from './check';
import { kanjiReadingQuestion } from './kanji-reading';
import { finalRating } from './rating';

const file = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../docs/test-cases/answer-checker.yaml',
);
const golden = parse(readFileSync(file, 'utf8'));

interface Expect {
  given: string;
  result: CheckResultKind;
  errorType?: ErrorType;
  note?: string;
}
const label = (c: Expect) =>
  `${JSON.stringify(c.given)} → ${c.result}${c.note ? ` (${c.note})` : ''}`;
const expectResult = (actual: ReturnType<typeof checkAnswer>, c: Expect) => {
  expect(actual.result).toBe(c.result);
  expect(actual.errorType).toBe(c.result === 'near' ? c.errorType : undefined);
};

/**
 * Every KANJIDIC2 reading of the kanji in the cases. Taught readings come from the cases; the extra
 * ones (生: ショウ, なま) are the readings the cases themselves name as valid but untaught.
 */
const ALL_READINGS: Record<string, { on: string[]; kun: string[] }> = {
  晴: { on: ['セイ'], kun: ['は.れる', 'は.れ'] },
  生: { on: ['セイ', 'ショウ'], kun: ['い.きる', 'なま'] },
};

describe('kanji-reading', () => {
  type Case = Expect & {
    kanji: string;
    asking: 'on' | 'kun';
    taught: { on: string[]; kun: string[] };
  };
  it.each(golden['kanji-reading'] as Case[])('$kanji asking $asking: %#', (c) => {
    const all = ALL_READINGS[c.kanji];
    if (!all) throw new Error(`no readings for ${c.kanji}`);
    const q = kanjiReadingQuestion(all, c.taught);
    expect(q.asking).toBe(c.asking);
    const actual = checkAnswer({
      cardType: 'kanji-reading',
      inputMode: 'kana',
      given: c.given,
      accepted: q.accepted,
      otherValid: q.otherValid,
    });
    expectResult(actual, c);
  });
});

describe('vocab-reading', () => {
  // びよういん is another word (美容院) – the case note says feedback must name it.
  const lookupWord = (kana: string) => (kana === 'びよういん' ? { form: '美容院' } : null);
  type Case = Expect & { word: string; readings: string[] };
  for (const c of golden['vocab-reading'] as Case[]) {
    it(`${c.word}: ${label(c)}`, () => {
      const actual = checkAnswer(
        { cardType: 'vocab-reading', inputMode: 'kana', given: c.given, accepted: c.readings },
        { lookupWord },
      );
      expectResult(actual, c);
      if (c.given === 'びよういん') expect(actual.otherWord).toBe('美容院');
    });
  }
});

describe('vocab-writing', () => {
  type Case = Expect & { reading: string; forms: string[]; confusables?: string[][] };
  for (const c of golden['vocab-writing'] as Case[]) {
    it(`${c.forms[0]}: ${label(c)}`, () => {
      const actual = checkAnswer({
        cardType: 'vocab-writing',
        inputMode: 'ime',
        given: c.given,
        accepted: c.forms,
        ...(c.confusables && { confusableGroups: c.confusables }),
      });
      expectResult(actual, c);
    });
  }
});

describe('meaning-vi', () => {
  type Case = Expect & { accepted: string[] };
  for (const c of golden['meaning-vi'] as Case[]) {
    it(`${c.accepted[0]}: ${label(c)}`, () => {
      const actual = checkAnswer({
        cardType: 'vocab-meaning',
        inputMode: 'vi',
        given: c.given,
        accepted: c.accepted,
      });
      expectResult(actual, c);
    });
  }
});

describe('grammar-cloze', () => {
  // g:te-iru#q1 from content/_examples/grammar.yaml (reviewed)
  const grammar = parse(
    readFileSync(path.resolve(path.dirname(file), '../../content/_examples/grammar.yaml'), 'utf8'),
  ) as {
    questions: { id: string; accepted: string[]; nearMiss?: { answer: string; hint: string }[] }[];
  }[];
  const questions = grammar.flatMap((g) => g.questions);
  type Case = Expect & { question: string; hint?: string };
  for (const c of golden['grammar-cloze'] as Case[]) {
    it(`${c.question}: ${label(c)}`, () => {
      const q = questions.find((x) => x.id === c.question);
      if (!q) throw new Error(`question ${c.question} not found`);
      const actual = checkAnswer({
        cardType: 'grammar-cloze',
        inputMode: 'ime',
        given: c.given,
        accepted: q.accepted,
        ...(q.nearMiss && { nearMiss: q.nearMiss }),
      });
      expectResult(actual, c);
      if (c.hint) expect(actual.hint).toBe(c.hint);
    });
  }
});

describe('listening-dictation', () => {
  type Case = Omit<Expect, 'given'> & { expectedReading: string; givenReading: string };
  for (const c of golden['listening-dictation'] as Case[]) {
    it(`${c.givenReading} → ${c.result}`, () => {
      // The cases are already readings, so the reading function is the identity.
      const actual = checkAnswer(
        {
          cardType: 'listening-dictation',
          inputMode: 'ime', // a sentence, as in the app; 'kana' is for words written only in kana
          given: c.givenReading,
          accepted: [c.expectedReading],
        },
        { toReading: (s) => s },
      );
      expectResult(actual, { ...c, given: c.givenReading });
      expect(actual.diff).toBeDefined();
    });
  }
});

describe('retry-after-near', () => {
  type Case = { first: CheckResultKind; second: CheckResultKind; rating: string };
  for (const c of golden['retry-after-near'] as Case[]) {
    it(`${c.first} then ${c.second} → ${c.rating}`, () => {
      if (c.first === 'near') expect(finalRating([c.first])).toBeNull();
      expect(finalRating([c.first, c.second])).toBe(c.rating);
    });
  }
});
