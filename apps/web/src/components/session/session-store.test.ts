/** Session flow of specs.md S4.2 on the web side. Data from content/_examples (晴, 学校). */
import type { AnswerRequest, AnswerResponse, QuestionDto } from '@nihongo/shared';
import { describe, expect, it, vi } from 'vitest';
import type { SessionApi } from './api';
import { createSessionStore, currentRun, longestRun } from './session-store';

const reading: QuestionDto = {
  cardId: 'k:晴#kanji-reading',
  itemId: 'k:晴',
  cardType: 'kanji-reading',
  inputMode: 'kana',
  prompt: { text: '晴', asking: 'on' },
  check: {
    cardType: 'kanji-reading',
    inputMode: 'kana',
    accepted: ['せい'],
    otherValid: ['はれる', 'はれ'],
  },
  rules: [],
};
const word: QuestionDto = {
  cardId: 'v:9000002#vocab-reading',
  itemId: 'v:9000002',
  cardType: 'vocab-reading',
  inputMode: 'kana',
  prompt: { text: '学校' },
  check: { cardType: 'vocab-reading', inputMode: 'kana', accepted: ['がっこう'] },
  rules: [],
};

/** Graded on the server only (S4.7). */
const dictation: QuestionDto = {
  cardId: 'v:9000002#listening-dictation',
  itemId: 'v:9000002',
  cardType: 'listening-dictation',
  inputMode: 'ime',
  prompt: { text: '', audioText: '学校' },
  check: { cardType: 'listening-dictation', inputMode: 'ime', accepted: ['学校'] },
  rules: [],
};

const graded = (over: Partial<AnswerResponse>): AnswerResponse => ({
  result: 'correct',
  graded: true,
  retry: false,
  rules: [],
  foundations: [],
  logId: 1,
  ...over,
});

function setup(replies: AnswerResponse[] = [], questions = [reading, word]) {
  const answer = vi.fn(
    async (_cardId: string, _body: AnswerRequest) => replies.shift() ?? graded({}),
  );
  const override = vi.fn(async (logId: number) => ({
    logId,
    cardId: 'x',
    rating: 'Good' as const,
    nextDue: '2026-12-02T00:00:00.000Z',
  }));
  const api: SessionApi = { answer, override };
  const store = createSessionStore('review', questions, api);
  return { store, answer, override, s: () => store.getState() };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('session store', () => {
  it('right first time: ○ at once, sent when leaving the question with E', async () => {
    const { s, answer } = setup();
    s().submit('せい');
    expect(s().current).toMatchObject({
      phase: 'result',
      shown: { kind: 'correct' },
      sync: 'deferred',
    });
    expect(answer).not.toHaveBeenCalled();
    s().toggleEasy();
    expect(s().next()).toBe(true);
    expect(answer).toHaveBeenCalledWith(
      'k:晴#kanji-reading',
      expect.objectContaining({ answer: 'せい', mode: 'review', easy: true }),
    );
    expect(answer.mock.calls[0]?.[1]).not.toHaveProperty('firstAttempt');
    expect(s()).toMatchObject({ index: 1, answered: 1, right: 1 });
  });

  it('other: not graded, box cleared, nothing sent', () => {
    const { s, answer } = setup();
    s().setInput('はれ');
    s().submit('はれ');
    expect(s().current).toMatchObject({ phase: 'answering', input: '', shown: { kind: 'other' } });
    expect(s().answered).toBe(0);
    expect(answer).not.toHaveBeenCalled();
  });

  it('near → one retry with firstAttempt; right on the retry', async () => {
    const { s, answer } = setup(
      [
        {
          result: 'near',
          errorType: 'missing-sokuon',
          graded: false,
          retry: true,
          rules: [],
          foundations: [],
        },
        graded({ result: 'correct', rating: 'Hard', logId: 7 }),
      ],
      [word],
    );
    s().submit('がこう');
    expect(s().current).toMatchObject({
      phase: 'retry',
      firstAttempt: 'がこう',
      shown: { kind: 'near', errorType: 'missing-sokuon' },
      nudge: 1,
    });
    await flush();
    expect(s().current.phase).toBe('retry');
    s().submit('がっこう');
    expect(s().current).toMatchObject({
      phase: 'result',
      shown: { kind: 'correct', secondTry: true },
    });
    expect(answer).toHaveBeenLastCalledWith(
      'v:9000002#vocab-reading',
      expect.objectContaining({ answer: 'がっこう', firstAttempt: 'がこう' }),
    );
    await flush();
    expect(s().current.outcome?.logId).toBe(7);
  });

  it('wrong: × and sent at once; Z overrides the logged answer', async () => {
    const { s, answer, override } = setup([
      graded({ result: 'wrong', rating: 'Again', logId: 42 }),
    ]);
    s().submit('あめ');
    expect(s().current).toMatchObject({
      phase: 'result',
      shown: { kind: 'wrong' },
      sync: 'sending',
    });
    expect(answer).toHaveBeenCalledTimes(1);
    await flush();
    await s().override();
    expect(override).toHaveBeenCalledWith(42);
    expect(s().current).toMatchObject({ overridden: true, shown: { kind: 'correct' } });
    expect(s()).toMatchObject({ answered: 1, right: 1 });
  });

  it('the server has the last word: near on the web, a different real word on the server', async () => {
    const { s } = setup([
      graded({ result: 'wrong', otherWord: '美容院', rating: 'Again', logId: 3 }),
    ]);
    s().submit('せ'); // web: near (long vowel)
    expect(s().current.phase).toBe('retry');
    await flush();
    expect(s().current).toMatchObject({
      phase: 'result',
      corrected: true,
      shown: { kind: 'wrong', otherWord: '美容院' },
    });
    expect(s().answered).toBe(1);
  });

  it('counts an answer graded by the server only, also when it is left before the reply', async () => {
    const { s } = setup([graded({}), graded({ result: 'wrong' })], [dictation, dictation, word]);
    s().submit('学校');
    expect(s().answered).toBe(0); // still checking
    await flush();
    expect(s()).toMatchObject({ answered: 1, right: 1, results: { 0: true } });
    s().next();
    s().submit('学');
    s().next();
    await flush();
    expect(s()).toMatchObject({ answered: 2, right: 1, results: { 0: true, 1: false } });
    expect(s().lateCorrection).toBe(true);
  });

  it('runs of right answers', () => {
    expect(currentRun({})).toBe(0);
    expect(currentRun({ 0: true, 1: false, 2: true, 3: true })).toBe(2);
    expect(currentRun({ 0: true, 1: false })).toBe(0);
    expect(longestRun({ 0: true, 1: true, 2: true, 3: false, 4: true })).toBe(3);
  });

  it('append skips cards already waiting', () => {
    const { s } = setup();
    s().append([word, { ...word, cardId: 'v:9000001#vocab-reading' }]);
    expect(s().queue.map((q) => q.cardId)).toEqual([
      'k:晴#kanji-reading',
      'v:9000002#vocab-reading',
      'v:9000001#vocab-reading',
    ]);
  });
});
