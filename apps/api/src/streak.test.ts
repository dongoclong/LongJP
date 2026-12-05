/**
 * Streak – golden cases of docs/test-cases/streak.yaml replayed day by day through
 * recordCompletion/settleStreak (specs.md S3.6), plus the API (S3.7).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { userSchema } from '@nihongo/db';
import {
  addStudyDays,
  completeStreakResponseSchema,
  type ErrorResponse,
  rankFor,
  streakResponseSchema,
} from '@nihongo/shared';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { createApp } from './app';
import { loadConfig } from './config';
import type { ServiceContext } from './context';
import { setSetting } from './services/settings';
import { readState, recordCompletion, settleStreak } from './services/streak';
import { createTestContext, RULE_CONTENT } from './test-support/fixture';

interface GoldenCase {
  name: string;
  start: { current: number; best: number; tickets: number };
  days: string;
  expect: {
    current?: number;
    best?: number;
    tickets?: number;
    ticketDaysUsed?: number;
    rank?: string;
  };
}

const golden = parse(
  readFileSync(
    fileURLToPath(new URL('../../../docs/test-cases/streak.yaml', import.meta.url)),
    'utf8',
  ),
) as GoldenCase[];

const DAY = 24 * 60 * 60 * 1000;
/** 10:00 in Vietnam on a study day. */
const atDay = (day: string) => `${day}T03:00:00.000Z`;

function replay(c: GoldenCase) {
  const ctx = createTestContext();
  const first = ctx.studyDay(ctx.now());
  setSetting(ctx, 'streakState', {
    ...c.start,
    sleeping: false,
    lastSettledDay: addStudyDays(first, -1),
  });
  const vDays = [...c.days].flatMap((ch, i) => (ch === 'V' ? [addStudyDays(first, i)] : []));
  if (vDays.length > 0) {
    setSetting(ctx, 'vacation', { from: vDays[0], to: vDays[vDays.length - 1] });
  }
  [...c.days].forEach((ch, i) => {
    const day = addStudyDays(first, i);
    ctx.clock.set(atDay(day));
    if (ch === 'C') recordCompletion(ctx, day);
  });
  // judge anything after the last day too (a trailing run of missed days)
  settleStreak(ctx, addStudyDays(first, c.days.length));
  return ctx;
}

describe('golden: docs/test-cases/streak.yaml', () => {
  for (const c of golden) {
    it(c.name, () => {
      const ctx = replay(c);
      const state = readState(ctx);
      const used = ctx.user
        .select()
        .from(userSchema.streak)
        .where(eq(userSchema.streak.usedLeaveTicket, true))
        .all().length;
      if (c.expect.current !== undefined) expect(state.current).toBe(c.expect.current);
      if (c.expect.best !== undefined) expect(state.best).toBe(c.expect.best);
      if (c.expect.tickets !== undefined) expect(state.tickets).toBe(c.expect.tickets);
      if (c.expect.ticketDaysUsed !== undefined) expect(used).toBe(c.expect.ticketDaysUsed);
      if (c.expect.rank !== undefined) expect(rankFor(state.best)).toBe(c.expect.rank);
    });
  }
});

function setup() {
  const ctx = createTestContext(RULE_CONTENT);
  const app = createApp(loadConfig({}), { services: ctx });
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await app.request(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { ctx, call };
}

function answerOnce(ctx: ServiceContext, mode: 'review' | 'practice' = 'review') {
  const now = ctx.now();
  ctx.user
    .insert(userSchema.reviewLogs)
    .values({
      cardId: 'k:晴#kanji-reading',
      mode,
      answerText: 'せい',
      result: 'correct',
      ruleIds: [],
      reviewedAt: now.toISOString(),
      studyDay: ctx.studyDay(now),
    })
    .run();
}

describe('streak API', () => {
  it('records a day only after a Lesson/Review answer, once per day, with the stamp', async () => {
    const { ctx, call } = setup();
    const nothing = completeStreakResponseSchema.parse(
      (await call('POST', '/streak/complete')).body,
    );
    expect(nothing).toMatchObject({ recorded: false, celebrate: null, streak: { current: 0 } });

    answerOnce(ctx, 'practice'); // practice does not count (S3.1)
    expect((await call('POST', '/streak/complete')).body).toMatchObject({ recorded: false });

    answerOnce(ctx);
    const first = completeStreakResponseSchema.parse((await call('POST', '/streak/complete')).body);
    expect(first.celebrate).toEqual({
      stamp: true,
      stage: null,
      rank: null,
      secretTitle: false,
      ticket: false,
      woke: false,
    });
    expect(first.streak).toMatchObject({ current: 1, best: 1, todayCompleted: true, stage: 'egg' });
    const today = first.streak.studyDay;
    expect(first.streak.days.find((d) => d.day === today)).toMatchObject({ completed: true });

    const again = completeStreakResponseSchema.parse((await call('POST', '/streak/complete')).body);
    expect(again).toMatchObject({ recorded: true, celebrate: null, streak: { current: 1 } });
  });

  it('celebrates Ryū-chan hatching and the first rank on day 3, then breaks and wakes up', async () => {
    const { ctx, call } = setup();
    let last = null as ReturnType<typeof completeStreakResponseSchema.parse> | null;
    for (let i = 0; i < 3; i++) {
      answerOnce(ctx);
      last = completeStreakResponseSchema.parse((await call('POST', '/streak/complete')).body);
      ctx.clock.advance(DAY);
    }
    expect(last?.celebrate).toMatchObject({ stage: 'hatched', rank: '新入社員' });
    expect(last?.streak).toMatchObject({ rank: '新入社員', nextRank: { title: '主任', from: 7 } });

    ctx.clock.advance(2 * DAY); // two days off, no ticket
    const broken = streakResponseSchema.parse((await call('GET', '/streak')).body);
    expect(broken).toMatchObject({ current: 0, best: 3, stage: 'sleeping', rank: '新入社員' });
    expect(broken.notice).toMatchObject({ broken: true, ticketDays: [], best: 3 });

    answerOnce(ctx);
    const woke = completeStreakResponseSchema.parse((await call('POST', '/streak/complete')).body);
    // woke up, never lower than "hatched" once it hatched (S3.2)
    expect(woke.celebrate).toMatchObject({ woke: true, stage: null });
    expect(woke.streak).toMatchObject({ current: 1, stage: 'hatched' });
  });

  it('vacation: from today, at most 14 days, freezes the streak, can be ended', async () => {
    const { ctx, call } = setup();
    answerOnce(ctx);
    await call('POST', '/streak/complete');
    const today = ctx.studyDay(ctx.now());

    const past = await call('PUT', '/streak/vacation', {
      from: addStudyDays(today, -1),
      to: today,
    });
    expect((past.body as ErrorResponse).error.code).toBe('VACATION_IN_PAST');
    const long = await call('PUT', '/streak/vacation', {
      from: today,
      to: addStudyDays(today, 14),
    });
    expect((long.body as ErrorResponse).error.code).toBe('VACATION_TOO_LONG');

    const tomorrow = addStudyDays(today, 1);
    const set = await call('PUT', '/streak/vacation', {
      from: tomorrow,
      to: addStudyDays(today, 3),
    });
    expect(set.status).toBe(200);
    ctx.clock.advance(4 * DAY);
    const after = streakResponseSchema.parse((await call('GET', '/streak')).body);
    expect(after).toMatchObject({ current: 1, stage: 'egg', vacation: null, notice: null });
    expect(after.days.filter((d) => d.vacation)).toHaveLength(3);

    // a running vacation ended today: yesterday stays a vacation day, today is not one
    await call('PUT', '/streak/vacation', {
      from: ctx.studyDay(ctx.now()),
      to: addStudyDays(ctx.studyDay(ctx.now()), 5),
    });
    ctx.clock.advance(DAY);
    const ended = streakResponseSchema.parse((await call('DELETE', '/streak/vacation')).body);
    expect(ended.vacation).toBeNull();
    ctx.clock.advance(DAY);
    const missed = streakResponseSchema.parse((await call('GET', '/streak')).body);
    expect(missed).toMatchObject({ current: 0, stage: 'sleeping' });
  });
});
