/**
 * Integration test of the learning API through HTTP (roadmap M3 "Xong khi"): learn one N5 lesson
 * batch → review it over several days → review_logs has every field, kanji become solid and unlock
 * their words, the dashboard counts what is due.
 */
import { userSchema } from '@nihongo/db';
import {
  answerResponseSchema,
  completeLessonResponseSchema,
  coverageResponseSchema,
  dashboardResponseSchema,
  dueReviewsResponseSchema,
  type ErrorResponse,
  itemDetailSchema,
  lessonsNextResponseSchema,
  overrideResponseSchema,
  type QuestionDto,
} from '@nihongo/shared';
import { and, eq, lte } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { createTestContext } from './test-support/fixture';

function setup() {
  const ctx = createTestContext();
  const app = createApp(loadConfig({}), { services: ctx });
  const get = async (path: string) => app.request(`/api${path}`);
  const post = async (path: string, body?: unknown) =>
    app.request(`/api${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const answer = async (q: QuestionDto, text: string, mode = 'review') =>
    answerResponseSchema.parse(
      await (
        await post(`/reviews/${encodeURIComponent(q.cardId)}/answer`, { answer: text, mode })
      ).json(),
    );
  return { ctx, app, get, post, answer };
}

const errorCode = async (res: Response) => ((await res.json()) as ErrorResponse).error.code;

describe('learning API end to end', () => {
  it('lesson → reviews over days → solid kanji unlock their words', async () => {
    const { ctx, get, post, answer } = setup();

    const dash0 = dashboardResponseSchema.parse(await (await get('/dashboard')).json());
    expect(dash0).toMatchObject({
      studyDay: '2026-12-01',
      reviews: { dueNow: 0, dueLaterToday: 0, doneToday: 0 },
      lessons: { available: 3, nextBatchSize: 2, reason: null, quota: { used: 0, limit: 30 } },
    });

    const next = lessonsNextResponseSchema.parse(await (await get('/lessons/next')).json());
    expect(next.batch?.itemIds).toEqual(['k:晴', 'k:学']);
    expect(next.items[0]?.kanji).toMatchObject({ char: '晴', hanViet: ['tình'] });

    const done = completeLessonResponseSchema.parse(
      await (await post('/lessons/complete', { itemIds: next.batch?.itemIds })).json(),
    );
    expect(done.cardIds).toHaveLength(4);

    // lesson quiz: answer every new card right
    const quiz = dueReviewsResponseSchema.parse(await (await get('/reviews/due')).json());
    expect(quiz.total).toBe(4);
    for (const q of quiz.questions) {
      const out = await answer(q, q.check.accepted[0] ?? '', 'lesson');
      expect(out).toMatchObject({ result: 'correct', graded: true, rating: 'Good' });
    }

    const logs = ctx.user.select().from(userSchema.reviewLogs).all();
    expect(logs).toHaveLength(4);
    // the day ring counts each finished card once (S20)
    const dashAfter = dashboardResponseSchema.parse(await (await get('/dashboard')).json());
    expect(dashAfter.reviews).toMatchObject({ dueNow: 0, doneToday: 4 });
    for (const log of logs) {
      expect(log).toMatchObject({
        mode: 'lesson',
        result: 'correct',
        rating: 3,
        studyDay: '2026-12-01',
      });
      expect(log.reviewedAt).toBe('2026-12-01T03:00:00.000Z');
      expect(log.cardBefore).toMatchObject({ state: 0, reps: 0 });
      expect(log.ruleIds).toEqual([]);
    }

    // keep answering right whenever cards come due, until both kanji are learned
    for (let round = 0; round < 20; round++) {
      const status = ctx.user.select().from(userSchema.itemProgress).all();
      if (status.filter((s) => s.status === 'learned').length === 2) break;
      const cards = ctx.user.select().from(userSchema.cards).all();
      const soonest = cards.map((c) => c.due).sort()[0];
      if (soonest && soonest > ctx.clock.current.toISOString()) ctx.clock.set(soonest);

      const dash = dashboardResponseSchema.parse(await (await get('/dashboard')).json());
      const dueInDb = ctx.user
        .select()
        .from(userSchema.cards)
        .where(
          and(
            eq(userSchema.cards.suspended, false),
            lte(userSchema.cards.due, ctx.clock.current.toISOString()),
          ),
        )
        .all().length;
      expect(dash.reviews.dueNow).toBe(dueInDb);

      const due = dueReviewsResponseSchema.parse(await (await get('/reviews/due')).json());
      for (const q of due.questions) await answer(q, q.check.accepted[0] ?? '');
    }

    const learned = ctx.user
      .select()
      .from(userSchema.itemProgress)
      .where(eq(userSchema.itemProgress.status, 'learned'))
      .all()
      .map((p) => p.itemId)
      .sort();
    expect(learned).toEqual(['k:学', 'k:晴']);

    const after = lessonsNextResponseSchema.parse(await (await get('/lessons/next')).json());
    expect(after.available).toBe(3);
    expect(after.batch?.itemIds).toEqual(['v:9000001', 'v:9000002', 'v:9000003']);

    const coverage = coverageResponseSchema.parse(await (await get('/stats/coverage')).json());
    expect(coverage.levels[0]).toMatchObject({
      level: 'N5',
      complete: false,
      kanji: { total: 2, learned: 2, solid: 2 },
      vocab: { total: 3, learned: 0, solid: 0 },
      grammar: { total: 0, learned: 0, solid: 0 },
      fullMockReady: false,
    });
  });

  it('near → retry, then "Tôi đúng" on a wrong answer', async () => {
    const { get, post } = setup();
    await post('/lessons/complete', { itemIds: ['k:晴'] });
    const cardId = encodeURIComponent('k:晴#kanji-reading');
    const near = answerResponseSchema.parse(
      await (await post(`/reviews/${cardId}/answer`, { answer: 'zei' })).json(),
    );
    expect(near).toMatchObject({ result: 'near', retry: true, errorType: 'extra-dakuten' });
    const retry = answerResponseSchema.parse(
      await (
        await post(`/reviews/${cardId}/answer`, { answer: 'sei', firstAttempt: 'zei' })
      ).json(),
    );
    expect(retry.rating).toBe('Hard');

    const meaning = encodeURIComponent('k:晴#kanji-meaning');
    const wrong = answerResponseSchema.parse(
      await (await post(`/reviews/${meaning}/answer`, { answer: 'mưa' })).json(),
    );
    expect(wrong.rating).toBe('Again');
    const res = await post(`/reviews/${wrong.logId}/override`);
    expect(overrideResponseSchema.parse(await res.json())).toMatchObject({ rating: 'Good' });

    expect((await get('/items/k:晴')).status).toBe(200);
    expect(
      itemDetailSchema.parse(await (await get('/items/v:9000003')).json()).vocab?.meaningsVi,
    ).toBeNull();
  });

  it('errors use the standard shape', async () => {
    const { get, post } = setup();
    expect(await errorCode(await post('/lessons/complete', { itemIds: [] }))).toBe(
      'VALIDATION_ERROR',
    );
    expect(await errorCode(await get('/reviews/due?limit=0'))).toBe('VALIDATION_ERROR');
    expect(await errorCode(await get('/rules/k:晴'))).toBe('RULE_NOT_FOUND');
    expect(await errorCode(await get('/items/k:無'))).toBe('ITEM_NOT_FOUND');
    expect(await errorCode(await post('/reviews/abc/override'))).toBe('VALIDATION_ERROR');
    expect(
      await errorCode(
        await post(`/reviews/${encodeURIComponent('k:晴#kanji-reading')}/answer`, { answer: 'x' }),
      ),
    ).toBe('REVIEW_CARD_NOT_FOUND');
  });

  it('without content.db the learning API answers 503', async () => {
    const app = createApp(loadConfig({}));
    const res = await app.request('/api/dashboard');
    expect(res.status).toBe(503);
    expect(await errorCode(res)).toBe('CONTENT_DB_MISSING');
    expect((await app.request('/api/reviews/due')).status).toBe(503);
  });

  it('the PIN guard covers the learning API', async () => {
    const app = createApp(loadConfig({ ACCESS_PIN: '482913' }), { services: createTestContext() });
    expect((await app.request('/api/dashboard')).status).toBe(401);
  });
});
