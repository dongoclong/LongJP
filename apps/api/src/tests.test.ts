/**
 * Kanji test and end-of-session quiz – specs.md S10.1, S10.2. Content: EXAMPLE_CONTENT (晴, 学,
 * 晴れ, 学校, 会議) + the example sentence 今日は晴れています。 of business.md §4.1. The fixture has
 * only 2 kanji, so the kanji test runs with minKanji = 2 (S12: the parameters can be changed).
 */
import { userSchema } from '@nihongo/db';
import {
  type ErrorResponse,
  type TestPaper,
  type TestResult,
  testHistorySchema,
  testResponseSchema,
  testsDueResponseSchema,
} from '@nihongo/shared';
import { and, eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import type { ServiceContext } from './context';
import { completeLesson, unlockManually } from './services/lessons';
import { setSetting } from './services/settings';
import { seededRandom } from './services/test-distractors';
import { type ContentFixture, createTestContext, EXAMPLE_CONTENT } from './test-support/fixture';

const DAY = 24 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;

const SENTENCE = '今日は晴れています。';
const FIXTURE: ContentFixture = {
  ...EXAMPLE_CONTENT,
  sentences: [{ itemId: 's:tatoeba:1', ja: SENTENCE }],
  sentenceWords: [
    { sentenceId: 's:tatoeba:1', itemId: 'v:9000001', start: 3, length: 2, checked: true, rank: 0 },
  ],
};
const HARE = 'v:9000001';
const GAKKOU = 'v:9000002';
const KAIGI = 'v:9000003';

function setup() {
  const ctx = createTestContext(FIXTURE);
  ctx.random = seededRandom(42);
  setSetting(ctx, 'kanjiTest', { minKanji: 2 });
  setSetting(ctx, 'newCardsPerDay', 100);
  const app = createApp(loadConfig({}), { services: ctx });
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await app.request(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  const learn = (...ids: string[]) => {
    for (const id of ids) unlockManually(ctx, id);
    completeLesson(ctx, ids);
  };
  const due = async () => testsDueResponseSchema.parse((await call('GET', '/tests/due')).body);
  return { ctx, call, learn, due };
}

const paperOf = (body: unknown): TestPaper => {
  const r = testResponseSchema.parse(body);
  if (r.status !== 'open') throw new Error('expected an open paper');
  return r.paper;
};
const resultOf = (body: unknown): TestResult => {
  const r = testResponseSchema.parse(body);
  if (r.status !== 'finished') throw new Error('expected a result');
  return r.result;
};

/** Right option of a question, read from user.db (the paper never shows it). */
function rightAnswer(ctx: ServiceContext, testId: number, position: number): number {
  const row = ctx.user
    .select()
    .from(userSchema.testAnswers)
    .where(
      and(eq(userSchema.testAnswers.testId, testId), eq(userSchema.testAnswers.position, position)),
    )
    .get();
  return (row?.question as { answer: number } | undefined)?.answer ?? -1;
}

const cardDue = (ctx: ServiceContext, id: string) =>
  ctx.user.select().from(userSchema.cards).where(eq(userSchema.cards.id, id)).get()?.due;

describe('session quiz', () => {
  it('needs 3 recent words; the paper has 4 options and no answers', async () => {
    const { call, learn, due } = setup();
    learn(HARE, GAKKOU);
    expect((await due()).sessionQuiz).toEqual({
      available: false,
      questionCount: 2,
      openTestId: null,
    });
    learn(KAIGI);
    expect((await due()).sessionQuiz).toMatchObject({ available: true, questionCount: 3 });

    const created = await call('POST', '/tests', { kind: 'session_quiz' });
    expect(created.status).toBe(201);
    const paper = paperOf(created.body);
    expect(paper.deadline).toBeNull();
    expect(paper.questions).toHaveLength(3);
    for (const q of paper.questions) {
      expect(new Set(q.choices).size).toBe(4);
      expect(q).not.toHaveProperty('answer');
    }
    // 晴れ is asked in its sentence, underlined
    const hare = paper.questions.find((q) => q.prompt?.sentenceId === 's:tatoeba:1');
    expect(hare?.prompt).toMatchObject({ before: '今日は', after: 'ています。' });
    expect(['晴れ', 'はれ']).toContain(hare?.prompt?.target);
    // asking again returns the same open paper
    expect(paperOf((await call('POST', '/tests', { kind: 'session_quiz' })).body).id).toBe(
      paper.id,
    );
    expect((await due()).sessionQuiz.openTestId).toBe(paper.id);
  });

  it('hand-in: wrong answer → its card due now, right ones unchanged; one quiz per day', async () => {
    const { ctx, call, learn, due } = setup();
    learn(HARE, GAKKOU, KAIGI);
    ctx.clock.advance(5 * MINUTE);
    const paper = paperOf((await call('POST', '/tests', { kind: 'session_quiz' })).body);
    const before = new Map(
      paper.questions.map((q) => [q.position, rightAnswer(ctx, paper.id, q.position)]),
    );

    // all right except the first, which is left unanswered
    for (const q of paper.questions.slice(1)) {
      const res = await call('POST', `/tests/${paper.id}/answers`, {
        position: q.position,
        choice: before.get(q.position),
        durationMs: 1200,
      });
      expect(res.status).toBe(204);
    }
    await call('POST', `/tests/${paper.id}/answers`, { position: 0, flagged: true });

    // make every card due later so we can see which one moves
    const later = new Date(ctx.now().getTime() + 3 * DAY).toISOString();
    ctx.user.update(userSchema.cards).set({ due: later }).run();

    const result = resultOf((await call('POST', `/tests/${paper.id}/finish`)).body);
    expect(result.score.correct).toBe(2);
    expect(result.score.total).toBe(3);
    expect(result.madeDue).toBe(1);
    const first = result.questions[0];
    expect(first).toMatchObject({ correct: false, choice: null, flagged: true });
    expect(first?.item?.reading).not.toBeNull();

    const wrongItem = first?.item?.id as string;
    // 漢字読み → vocab-reading; 表記 → vocab-writing, which these words do not have yet → vocab-reading
    const card = `${wrongItem}#vocab-reading`;
    expect(cardDue(ctx, card)).toBe(ctx.now().toISOString());
    const others = result.questions.slice(1).map((q) => `${q.item?.id}#vocab-reading`);
    for (const id of others) expect(cardDue(ctx, id)).toBe(later);

    // handed in: answering again fails, finishing again returns the same result
    expect(
      (await call('POST', `/tests/${paper.id}/answers`, { position: 1, choice: 0 })).status,
    ).toBe(409);
    expect(resultOf((await call('POST', `/tests/${paper.id}/finish`)).body).score.correct).toBe(2);
    expect((await due()).sessionQuiz.available).toBe(false);
    const again = await call('POST', '/tests', { kind: 'session_quiz' });
    expect(again.status).toBe(409);
    expect((again.body as ErrorResponse).error.code).toBe('TEST_ALREADY_DONE');

    // the next study day words learned 3 days ago are still recent
    ctx.clock.advance(DAY);
    expect((await due()).sessionQuiz.available).toBe(true);
    ctx.clock.advance(2 * DAY);
    expect((await due()).sessionQuiz).toMatchObject({ available: false, questionCount: 0 });
  });
});

describe('kanji test', () => {
  it('is due 3 study days after the first kanji, can be postponed day by day', async () => {
    const { ctx, learn, due, call } = setup();
    expect((await due()).kanji).toMatchObject({
      due: false,
      kanjiCount: 0,
      dueDay: null,
      openTestId: null,
    });
    learn('k:晴', 'k:学');
    expect((await due()).kanji).toMatchObject({ due: false, kanjiCount: 2, dueDay: '2026-12-04' });
    ctx.clock.advance(3 * DAY);
    expect((await due()).kanji.due).toBe(true);

    const postponed = testsDueResponseSchema.parse(
      (await call('POST', '/tests/postpone', { kind: 'kanji' })).body,
    );
    expect(postponed.kanji).toMatchObject({ due: false, dueDay: '2026-12-05' });
    ctx.clock.advance(DAY);
    expect((await due()).kanji.due).toBe(true);
  });

  it('asks each kanji in a learned word, or alone; 12 minutes; late hand-in counts unanswered as wrong', async () => {
    const { ctx, learn, call, due } = setup();
    learn('k:晴', 'k:学');
    learn(HARE);
    ctx.clock.advance(3 * DAY);

    const paper = paperOf((await call('POST', '/tests', { kind: 'kanji' })).body);
    expect(paper.deadline).toBe(new Date(ctx.now().getTime() + 12 * MINUTE).toISOString());
    expect(paper.questions).toHaveLength(2);
    const targets = paper.questions.map((q) => q.prompt?.target).sort();
    // 晴 → its learned word 晴れ (read or written); 学 has no learned word → the kanji alone
    expect(targets).toContain('学');
    expect(targets.some((x) => x === '晴れ' || x === 'はれ')).toBe(true);
    expect((await due()).kanji.openTestId).toBe(paper.id);

    const later = new Date(ctx.now().getTime() + 5 * DAY).toISOString();
    ctx.user.update(userSchema.cards).set({ due: later }).run();
    ctx.clock.advance(13 * MINUTE);
    const late = await call('POST', `/tests/${paper.id}/answers`, { position: 0, choice: 0 });
    expect(late.status).toBe(409);
    expect((late.body as ErrorResponse).error.code).toBe('TEST_TIME_UP');

    const result = resultOf((await call('GET', `/tests/${paper.id}`)).body);
    expect(result.score).toMatchObject({ correct: 0, total: 2 });
    expect(result.finishedAt).toBe(paper.deadline);
    expect(cardDue(ctx, 'k:学#kanji-reading')).toBe(ctx.now().toISOString());
    expect(result.madeDue).toBe(2);

    // the result is the first point of the trend (S10.2)
    const history = testHistorySchema.parse((await call('GET', '/tests/history')).body);
    expect(history.trends).toEqual([
      {
        kind: 'kanji',
        jlptLevel: null,
        passShare: null,
        points: [{ id: paper.id, finishedAt: paper.deadline, value: 0, max: 2 }],
      },
    ]);

    // the next one is 3 study days after this one
    expect((await due()).kanji).toMatchObject({ due: false, dueDay: '2026-12-07' });
  });

  it('refuses when too few kanji are learned', async () => {
    const { learn, call } = setup();
    learn('k:晴');
    const res = await call('POST', '/tests', { kind: 'kanji' });
    expect(res.status).toBe(409);
    expect((res.body as ErrorResponse).error.code).toBe('TEST_NOT_ENOUGH_ITEMS');
  });
});
