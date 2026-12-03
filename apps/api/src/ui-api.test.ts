/** API added for the web app in M4: settings, lesson quiz, item/rule pages. */
import {
  completeLessonResponseSchema,
  type ErrorResponse,
  itemDetailSchema,
  settingsResponseSchema,
} from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { createTestContext, RULE_CONTENT } from './test-support/fixture';

function setup() {
  const ctx = createTestContext(RULE_CONTENT);
  const app = createApp(loadConfig({}), { services: ctx });
  const send = (method: string, path: string, body?: unknown) =>
    app.request(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  return { ctx, send, get: (path: string) => send('GET', path) };
}

describe('GET/PUT /api/settings', () => {
  it('returns defaults with their limits and saves changes', async () => {
    const { get, send } = setup();
    expect(settingsResponseSchema.parse(await (await get('/settings')).json())).toEqual({
      newCardsPerDay: 30,
      unlockStabilityDays: 7,
      limits: { newCardsPerDay: { min: 0, max: 100 }, unlockStabilityDays: { min: 3, max: 21 } },
    });
    const res = await send('PUT', '/settings', { newCardsPerDay: 12 });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ newCardsPerDay: 12, unlockStabilityDays: 7 });
    expect(await (await get('/dashboard')).json()).toMatchObject({
      lessons: { quota: { limit: 12 } },
    });
  });

  it('rejects values out of range and unknown keys', async () => {
    const { send } = setup();
    for (const body of [{ newCardsPerDay: 101 }, { unlockStabilityDays: 2 }, { theme: 'dark' }]) {
      const res = await send('PUT', '/settings', body);
      expect(res.status).toBe(400);
      expect(((await res.json()) as ErrorResponse).error.code).toBe('VALIDATION_ERROR');
    }
  });
});

describe('POST /api/lessons/complete', () => {
  it('returns the quiz: one question per new card, siblings apart', async () => {
    const { send } = setup();
    const done = completeLessonResponseSchema.parse(
      await (
        await send('POST', '/lessons/complete', { itemIds: ['r:han-viet-nh-to-ei', 'k:晴'] })
      ).json(),
    );
    expect(done.cardIds).toHaveLength(3);
    expect(done.questions.map((q) => q.cardId).sort()).toEqual([...done.cardIds].sort());
    const items = done.questions.map((q) => q.itemId);
    for (let i = 1; i < items.length; i++) {
      if (items[i] === 'k:晴') expect(items[i - 1]).not.toBe(items[i]);
    }
  });
});

describe('GET /api/items/:id and /api/rules/:id', () => {
  it('item: labels of linked items, status, cards and history', async () => {
    const { send, get } = setup();
    await send('POST', '/lessons/complete', { itemIds: ['r:han-viet-nh-to-ei', 'k:晴'] });
    await send('POST', `/reviews/${encodeURIComponent('k:晴#kanji-reading')}/answer`, {
      answer: 'せい',
      mode: 'lesson',
    });

    const kanji = itemDetailSchema.parse(
      await (await get(`/items/${encodeURIComponent('k:晴')}`)).json(),
    );
    expect(kanji).toMatchObject({
      status: 'learning',
      rules: [{ id: 'r:han-viet-nh-to-ei', note: 'tình → セイ' }],
      labels: { 'r:han-viet-nh-to-ei': 'Hán Việt tận cùng -nh → âm On tận cùng イ' },
    });
    expect(kanji.cards?.map((c) => c.cardType).sort()).toEqual(['kanji-meaning', 'kanji-reading']);
    expect(kanji.history).toEqual([
      expect.objectContaining({
        cardType: 'kanji-reading',
        mode: 'lesson',
        answerText: 'せい',
        result: 'correct',
        rating: 'Good',
        overridden: false,
      }),
    ]);

    const word = itemDetailSchema.parse(
      await (await get(`/items/${encodeURIComponent('v:9000001')}`)).json(),
    );
    expect(word).toMatchObject({ status: 'locked', requires: ['k:晴'], labels: { 'k:晴': '晴' } });
    expect(word.cards).toEqual([]);
  });

  it('rule: members with status and accuracy of answers in the rule', async () => {
    const { send, get } = setup();
    await send('POST', '/lessons/complete', { itemIds: ['r:han-viet-nh-to-ei', 'k:晴'] });
    const answer = (card: string, text: string) =>
      send('POST', `/reviews/${encodeURIComponent(card)}/answer`, { answer: text, mode: 'lesson' });
    await answer('k:晴#kanji-reading', 'せい');
    await answer('k:晴#kanji-meaning', 'sai bét');

    const rule = itemDetailSchema.parse(
      await (await get(`/rules/${encodeURIComponent('r:han-viet-nh-to-ei')}`)).json(),
    );
    expect(rule.rule?.members).toEqual([
      { id: 'k:晴', role: 'example', note: 'tình → セイ', status: 'learning' },
    ]);
    expect(rule.labels).toMatchObject({ 'k:晴': '晴' });
    expect(rule.accuracy).toEqual({ correct: 1, total: 2 });
  });
});
