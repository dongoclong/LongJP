/**
 * Reading comprehension (specs.md S18 G2) through the HTTP API. Passages come from
 * content/_examples/passages.yaml (reviewed by Long); see READING_CONTENT for the copies.
 */
import { userSchema } from '@nihongo/db';
import {
  readingNextResponseSchema,
  readingResultSchema,
  readingSuggestedSeconds,
  readingSummarySchema,
} from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { setSetting } from './services/settings';
import { getStreak } from './services/streak';
import { createTestContext, READING_CONTENT } from './test-support/fixture';

const MAIL = 'rd:n4-login-change-mail';
const DAY = 24 * 60 * 60 * 1000;

const stored = (id: string) => {
  const row = READING_CONTENT.passages?.find((p) => p.itemId === id);
  if (!row) throw new Error(`no fixture passage ${id}`);
  return row as { ja: string; vi: string; questions: { answer: number }[]; charCount: number };
};
/** Right answers of a passage, 0-based (content YAML is 1-based). */
const rightOf = (id: string) => stored(id).questions.map((q) => q.answer - 1);
const wrongFirst = (id: string) => rightOf(id).map((a, n) => (n === 0 ? (a + 1) % 4 : a));

function setup() {
  const ctx = createTestContext(READING_CONTENT);
  const app = createApp(loadConfig({}), { services: ctx, ai: null });
  const call = async (method: string, p: string, body?: unknown) => {
    const res = await app.request(`/api/reading${p}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as unknown };
  };
  const summary = async () => readingSummarySchema.parse((await call('GET', '/summary')).body);
  const next = async () => readingNextResponseSchema.parse((await call('GET', '/next')).body);
  const submit = async (passageId: string, answers: (number | null)[], seconds = 120) => {
    const r = await call('POST', '/answer', { passageId, answers, seconds });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    return readingResultSchema.parse(r.body);
  };
  return { ctx, call, summary, next, submit };
}

describe('serving passages', () => {
  it('serves reviewed reading passages only – no drafts, no dialogues', async () => {
    const { summary, call } = setup();
    expect(await summary()).toMatchObject({
      total: 3,
      due: 0,
      fresh: 2,
      newToday: 0,
      newPerDay: 2,
      trend: [],
      avgCpm: null,
    });
    for (const id of [`${MAIL}-draft`, 'rd:n4-standup-dialogue']) {
      const r = await call('POST', '/answer', { passageId: id, answers: [0], seconds: 60 });
      expect(r.status).toBe(404);
    }
  });

  it('the next passage comes without answers or the Vietnamese summary', async () => {
    const { call } = setup();
    const raw = (await call('GET', '/next')).body as { passage: Record<string, unknown> };
    const p = readingNextResponseSchema.parse(raw).passage;
    expect(p?.id).toBe(MAIL);
    expect(p?.isNew).toBe(true);
    expect(JSON.stringify(raw)).not.toContain('"answer"');
    expect(JSON.stringify(raw)).not.toContain(stored(MAIL).vi);
    expect(p?.suggestedSeconds).toBe(
      readingSuggestedSeconds(stored(MAIL).charCount, stored(MAIL).questions.length, 'N4'),
    );
  });
});

describe('suggested time and speed (S18 G2)', () => {
  it('chars ÷ level speed + 30 s per question, rounded up to 30 s', () => {
    // 300 chars at N4 (150/min) = 120 s + 2 × 30 s = 180 s
    expect(readingSuggestedSeconds(300, 2, 'N4')).toBe(180);
    // 100 chars at N3 (no level) = 30 s + 30 s = 60 s; 101 chars → 60.3 s → 90 s
    expect(readingSuggestedSeconds(100, 1, null)).toBe(60);
    expect(readingSuggestedSeconds(101, 1, null)).toBe(90);
  });
});

describe('submitting', () => {
  it('all right → Good, saved with time and speed; not a study day for the streak', async () => {
    const { ctx, submit } = setup();
    const r = await submit(MAIL, rightOf(MAIL), 120);
    expect(r).toMatchObject({ correct: 2, total: 2, rating: 'Good', seconds: 120 });
    expect(r.cpm).toBe(Math.round((stored(MAIL).charCount * 60) / 120));
    expect(r.vi).toBe(stored(MAIL).vi);
    expect(r.questions.map((q) => q.answer)).toEqual(rightOf(MAIL));
    expect(r.questions.every((q) => q.correct)).toBe(true);

    const attempts = ctx.user.select().from(userSchema.readingAttempts).all();
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ passageId: MAIL, correct: 2, rating: 'Good' });
    const card = ctx.user.select().from(userSchema.readingCards).get();
    expect(card?.passageId).toBe(MAIL);
    expect(card?.due).toBe(r.due);
    expect(getStreak(ctx).todayCompleted).toBe(false);
  });

  it('one wrong or blank → Again', async () => {
    const { submit } = setup();
    const r = await submit(MAIL, wrongFirst(MAIL));
    expect(r).toMatchObject({ correct: 1, total: 2, rating: 'Again' });
    expect(r.questions[0]).toMatchObject({ correct: false, chosen: wrongFirst(MAIL)[0] });
    const blank = await submit(`${MAIL}-2`, [null, rightOf(MAIL)[1] ?? 0]);
    expect(blank).toMatchObject({ correct: 1, rating: 'Again' });
  });

  it('refuses the wrong number of answers', async () => {
    const { call } = setup();
    const r = await call('POST', '/answer', { passageId: MAIL, answers: [0], seconds: 60 });
    expect(r.status).toBe(400);
  });
});

describe('schedule and new limit', () => {
  it('2 new passages a day; the 3rd waits for the next study day', async () => {
    const { ctx, next, submit, summary, call } = setup();
    await submit(MAIL, rightOf(MAIL));
    await submit(`${MAIL}-2`, rightOf(MAIL));
    expect(await next()).toEqual({ passage: null, reason: 'new-limit' });
    expect((await summary()).fresh).toBe(0);
    const r = await call('POST', '/answer', {
      passageId: `${MAIL}-3`,
      answers: rightOf(MAIL),
      seconds: 60,
    });
    expect(r.status).toBe(409);

    // next study day: the quota is back (due passages, if any, still come first)
    ctx.clock.advance(DAY);
    expect(await summary()).toMatchObject({ newToday: 0, fresh: 1 });
    expect((await submit(`${MAIL}-3`, rightOf(MAIL))).rating).toBe('Good');
  });

  it('the setting changes the limit (1–10)', async () => {
    const { ctx, summary } = setup();
    setSetting(ctx, 'readingNewPerDay', 1);
    expect((await summary()).newPerDay).toBe(1);
    setSetting(ctx, 'readingNewPerDay', 99);
    expect((await summary()).newPerDay).toBe(10);
  });

  it('a due passage comes back before new ones; all done → done', async () => {
    const { ctx, next, submit, summary } = setup();
    setSetting(ctx, 'readingNewPerDay', 10);
    await submit(MAIL, wrongFirst(MAIL)); // Again → due again soon
    await submit(`${MAIL}-2`, rightOf(MAIL));
    await submit(`${MAIL}-3`, rightOf(MAIL));
    expect(await next()).toEqual({ passage: null, reason: 'done' });

    ctx.clock.advance(DAY);
    expect((await summary()).due).toBeGreaterThanOrEqual(1);
    const due = (await next()).passage;
    expect(due).toMatchObject({ id: MAIL, isNew: false });
  });

  it('trend: oldest first, at most 10; average of the last 5', async () => {
    const { ctx, submit, summary } = setup();
    setSetting(ctx, 'readingNewPerDay', 10);
    const seconds = [60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660, 720];
    for (const s of seconds) {
      await submit(MAIL, rightOf(MAIL), s);
      ctx.clock.advance(60_000);
    }
    const sum = await summary();
    const cpm = (s: number) => Math.round((stored(MAIL).charCount * 60) / s);
    expect(sum.trend.map((t) => t.cpm)).toEqual(seconds.slice(2).map(cpm));
    const last5 = seconds.slice(-5).map(cpm);
    expect(sum.avgCpm).toBe(Math.round(last5.reduce((a, b) => a + b, 0) / 5));
  });
});
