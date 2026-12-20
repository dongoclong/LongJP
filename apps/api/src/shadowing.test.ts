/**
 * Shadowing (specs.md S18 G8a) through the HTTP API. Content: EXAMPLE_CONTENT + the example
 * sentence 今日は晴れています。 of business.md §4.1 for 晴れ; personal items use lines of
 * content/_examples/passages.yaml as their right sentence.
 */
import { userSchema } from '@nihongo/db';
import { shadowingLogResponseSchema, shadowingSessionSchema } from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { completeLesson, unlockManually } from './services/lessons';
import { setSetting } from './services/settings';
import { getStreak } from './services/streak';
import { type ContentFixture, createTestContext, EXAMPLE_CONTENT } from './test-support/fixture';

const SENTENCE = '今日は晴れています。';
const HARE = 'v:9000001';
const FIXTURE: ContentFixture = {
  ...EXAMPLE_CONTENT,
  sentences: [{ itemId: 's:tatoeba:1', ja: SENTENCE }],
  sentenceWords: [
    { sentenceId: 's:tatoeba:1', itemId: HARE, start: 3, length: 2, checked: true, rank: 0 },
  ],
};
const MINUTE = 60 * 1000;

function setup() {
  const ctx = createTestContext(FIXTURE);
  setSetting(ctx, 'newCardsPerDay', 100);
  const app = createApp(loadConfig({}), { services: ctx });
  const call = async (method: string, p: string, body?: unknown) => {
    const res = await app.request(`/api/shadowing${p}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as unknown };
  };
  const session = async () => shadowingSessionSchema.parse((await call('GET', '/session')).body);
  const log = async (itemId: string, selfRating: string) => {
    const r = await call('POST', '/logs', { itemId, selfRating });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    ctx.clock.advance(MINUTE);
    return shadowingLogResponseSchema.parse(r.body);
  };
  const personal = (itemId: string, data: Record<string, unknown>) =>
    ctx.user
      .insert(userSchema.userItems)
      .values({ itemId, origin: 'real-talk', data, createdAt: ctx.now().toISOString() })
      .run();
  const learnHare = () => {
    unlockManually(ctx, 'k:晴');
    unlockManually(ctx, HARE);
    completeLesson(ctx, ['k:晴', HARE]);
  };
  return { ctx, call, session, log, personal, learnHare };
}

describe('shadowing sentences', () => {
  it('nothing learned → nothing to shadow', async () => {
    const { session } = setup();
    expect(await session()).toEqual({ sentences: [], available: 0, practicedToday: 0 });
  });

  it('example sentences of learned words, with the word; personal items need a right sentence', async () => {
    const { session, personal, learnHare } = setup();
    learnHare();
    personal('u:with', {
      situation: 'Họp với khách',
      recorded: 'x',
      correct: 'リリースの日は変わりません。',
    });
    personal('u:without', { situation: 'Gọi điện', recorded: 'y', correct: '' });
    const s = await session();
    expect(s.available).toBe(2);
    expect(s.sentences.map((x) => x.id)).toEqual(['u:with', 's:tatoeba:1']);
    expect(s.sentences[0]).toMatchObject({
      source: 'personal',
      ja: 'リリースの日は変わりません。',
      situation: 'Họp với khách',
      word: null,
      lastRating: null,
    });
    expect(s.sentences[1]).toMatchObject({
      source: 'sentence',
      ja: SENTENCE,
      word: { itemId: HARE, label: '晴れ' },
    });
  });
});

describe('self-grades and order (S18 G8a)', () => {
  it('Chưa first, then never practised, then Tạm, then Tốt – oldest practice first', async () => {
    const { session, log, personal, learnHare } = setup();
    learnHare();
    personal('u:a', { correct: 'リリースの日は変わりません。' });
    personal('u:b', { correct: 'よろしくお願いいたします。' });
    personal('u:c', { correct: 'いつもお世話になっております。' });
    expect((await log('u:a', 'good')).practicedToday).toBe(1);
    await log('u:b', 'ok');
    await log('u:c', 'not-yet');
    const s = await session();
    expect(s.sentences.map((x) => [x.id, x.lastRating])).toEqual([
      ['u:c', 'not-yet'],
      ['s:tatoeba:1', null],
      ['u:b', 'ok'],
      ['u:a', 'good'],
    ]);
    expect(s.practicedToday).toBe(3);
  });

  it('the session size follows the setting (5–30)', async () => {
    const { ctx, session, personal } = setup();
    for (let i = 0; i < 12; i++) personal(`u:${i}`, { correct: 'よろしくお願いいたします。' });
    expect((await session()).sentences).toHaveLength(10);
    setSetting(ctx, 'shadowingPerSession', 5);
    expect((await session()).sentences).toHaveLength(5);
    setSetting(ctx, 'shadowingPerSession', 1);
    expect((await session()).sentences).toHaveLength(5);
  });

  it('refuses unknown sentences; shadowing is not a study day', async () => {
    const { ctx, call, log, learnHare } = setup();
    for (const itemId of ['s:tatoeba:999', 'u:missing']) {
      expect((await call('POST', '/logs', { itemId, selfRating: 'good' })).status).toBe(404);
    }
    expect((await call('POST', '/logs', { itemId: 's:tatoeba:1', selfRating: 'meh' })).status).toBe(
      400,
    );
    learnHare();
    const before = getStreak(ctx).todayCompleted;
    await log('s:tatoeba:1', 'good');
    expect(getStreak(ctx).todayCompleted).toBe(before);
  });
});
