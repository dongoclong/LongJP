/** Stats (business.md §10) and Dashboard tip of the day / weak rules (specs.md S14). */
import { userSchema } from '@nihongo/db';
import { dashboardResponseSchema, statsResponseSchema } from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import type { ServiceContext } from './context';
import { getTips } from './services/tips';
import { type ContentFixture, createTestContext, item, RULE_CONTENT } from './test-support/fixture';

const DAY = 24 * 60 * 60 * 1000;

/** RULE_CONTENT + r:sound-change-sokuon of content/_examples/rules.yaml (学 as its example). */
const TWO_RULES: ContentFixture = {
  ...RULE_CONTENT,
  items: [
    ...(RULE_CONTENT.items ?? []),
    item('r:sound-change-sokuon', 'rule', '0-0-000002', { source: 'own' }),
  ],
  rules: [
    ...(RULE_CONTENT.rules ?? []),
    {
      itemId: 'r:sound-change-sokuon',
      ruleType: 'sound-change',
      title: 'Âm On tận cùng ク/ツ/チ + âm hàng か・さ・た・は → っ',
      explanationVi:
        'Khi ghép từ, âm On kết thúc bằng ク, ツ, チ đứng trước âm bắt đầu bằng k, s, t, h thường bị rút thành っ.',
      examples: [{ item: 'k:学', note: 'ガク + コウ → がっこう (学校)' }],
      exceptions: [],
      question: null,
      fileOrder: 1,
    },
  ],
  ruleItems: [
    ...(RULE_CONTENT.ruleItems ?? []),
    { ruleId: 'r:sound-change-sokuon', itemId: 'k:学', note: null, role: 'example' },
  ],
};

type LogInput = {
  cardId: string;
  result: 'correct' | 'near' | 'wrong';
  ruleIds?: string[];
  mode?: 'lesson' | 'review' | 'practice';
  errorType?: string;
  overridden?: boolean;
};

function log(ctx: ServiceContext, input: LogInput, times = 1) {
  const now = ctx.now();
  for (let i = 0; i < times; i++) {
    ctx.user
      .insert(userSchema.reviewLogs)
      .values({
        cardId: input.cardId,
        mode: input.mode ?? 'review',
        answerText: 'x',
        result: input.result,
        errorType: (input.errorType ?? null) as never,
        ruleIds: input.ruleIds ?? [],
        overridden: input.overridden ?? false,
        reviewedAt: now.toISOString(),
        studyDay: ctx.studyDay(now),
      })
      .run();
  }
}

const NH = 'r:han-viet-nh-to-ei';
const SOKUON = 'r:sound-change-sokuon';

describe('GET /api/stats', () => {
  it('tallies rules (with the rule of the error type), card types, levels and repeated errors', async () => {
    const ctx = createTestContext(TWO_RULES);
    log(ctx, { cardId: 'k:晴#kanji-reading', result: 'wrong', ruleIds: [NH] }, 3);
    log(ctx, { cardId: 'k:晴#kanji-reading', result: 'correct', ruleIds: [NH] }, 2);
    log(ctx, { cardId: 'k:晴#kanji-meaning', result: 'wrong', ruleIds: [NH], overridden: true });
    log(ctx, { cardId: 'k:学#kanji-reading', result: 'near', errorType: 'missing-sokuon' });
    // practice does not count; nor do answers older than the window
    log(ctx, { cardId: 'k:晴#kanji-reading', result: 'wrong', ruleIds: [NH], mode: 'practice' });
    const app = createApp(loadConfig({}), { services: ctx });
    ctx.clock.advance(8 * DAY);
    log(ctx, { cardId: 'k:学#kanji-meaning', result: 'correct' });

    const week = statsResponseSchema.parse(await (await app.request('/api/stats')).json());
    expect(week).toMatchObject({ days: 7, from: '2026-12-03', to: '2026-12-09' });
    expect(week.rules).toEqual([]);
    expect(week.cardTypes).toEqual([{ cardType: 'kanji-meaning', answers: 1, correct: 1 }]);

    const month = statsResponseSchema.parse(await (await app.request('/api/stats?days=30')).json());
    expect(month.rules).toEqual([
      {
        ruleId: NH,
        title: 'Hán Việt tận cùng -nh → âm On tận cùng イ',
        answers: 6,
        wrong: 3,
        ranked: true,
      },
      { ruleId: SOKUON, title: TWO_RULES.rules?.[1]?.title, answers: 1, wrong: 1, ranked: false },
    ]);
    expect(month.errorTypes).toEqual([{ errorType: 'missing-sokuon', count: 1 }]);
    expect(month.cardTypes).toEqual([
      { cardType: 'kanji-meaning', answers: 2, correct: 2 },
      { cardType: 'kanji-reading', answers: 6, correct: 2 },
    ]);
    expect(month.levels).toEqual([{ level: 'N5', answers: 8, correct: 4 }]);
    expect(month.repeated).toEqual([{ itemId: 'k:晴', label: '晴', answers: 6, wrong: 3 }]);
  });

  it('rejects a bad window', async () => {
    const app = createApp(loadConfig({}), { services: createTestContext(TWO_RULES) });
    expect((await app.request('/api/stats?days=0')).status).toBe(400);
  });
});

describe('tip of the day and weak rules (S14)', () => {
  it('without data: first rule in lesson order, no wrong-rate line, no weak rules', () => {
    const ctx = createTestContext(TWO_RULES);
    expect(getTips(ctx)).toEqual({
      tipOfDay: {
        ruleId: NH,
        title: 'Hán Việt tận cùng -nh → âm On tận cùng イ',
        explanationVi: 'Kanji có âm Hán Việt tận cùng bằng -nh thường có âm On tận cùng bằng イ',
        stats: null,
      },
      weakRules: [],
    });
  });

  it('without ranked rules: the rule of the most recently learned item not yet used as tip', async () => {
    const ctx = createTestContext(TWO_RULES);
    const app = createApp(loadConfig({}), { services: ctx });
    await app.request('/api/lessons/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemIds: ['k:学'] }),
    });
    expect(getTips(ctx).tipOfDay?.ruleId).toBe(SOKUON);
  });

  it('picks the weakest ranked rule, keeps it all day, and lists the others as weak', () => {
    const ctx = createTestContext(TWO_RULES);
    log(ctx, { cardId: 'k:晴#kanji-reading', result: 'wrong', ruleIds: [NH] }, 2);
    log(ctx, { cardId: 'k:晴#kanji-reading', result: 'correct', ruleIds: [NH] }, 3);
    log(ctx, { cardId: 'k:学#kanji-reading', result: 'wrong', ruleIds: [SOKUON] }, 4);
    log(ctx, { cardId: 'k:学#kanji-reading', result: 'correct', ruleIds: [SOKUON] }, 1);

    const first = getTips(ctx);
    expect(first.tipOfDay).toMatchObject({ ruleId: SOKUON, stats: { answers: 5, wrong: 4 } });
    expect(first.weakRules).toEqual([
      { ruleId: NH, title: 'Hán Việt tận cùng -nh → âm On tận cùng イ', answers: 5, wrong: 2 },
    ]);

    // NH gets much worse later the same day: the tip stays
    log(ctx, { cardId: 'k:晴#kanji-reading', result: 'wrong', ruleIds: [NH] }, 10);
    expect(getTips(ctx).tipOfDay?.ruleId).toBe(SOKUON);
    expect(getTips(ctx).weakRules.map((r) => r.ruleId)).toEqual([NH]);
  });

  it("does not repeat yesterday's tip when another ranked rule exists", () => {
    const ctx = createTestContext(TWO_RULES);
    log(ctx, { cardId: 'k:学#kanji-reading', result: 'wrong', ruleIds: [SOKUON] }, 5);
    log(ctx, { cardId: 'k:晴#kanji-reading', result: 'wrong', ruleIds: [NH] }, 1);
    log(ctx, { cardId: 'k:晴#kanji-reading', result: 'correct', ruleIds: [NH] }, 4);
    expect(getTips(ctx).tipOfDay?.ruleId).toBe(SOKUON);
    ctx.clock.advance(DAY);
    expect(getTips(ctx).tipOfDay?.ruleId).toBe(NH);
  });

  it('is part of GET /api/dashboard', async () => {
    const ctx = createTestContext(TWO_RULES);
    const app = createApp(loadConfig({}), { services: ctx });
    const body = dashboardResponseSchema.parse(await (await app.request('/api/dashboard')).json());
    expect(body.tipOfDay?.ruleId).toBe(NH);
    expect(body.weakRules).toEqual([]);
  });

  it('hides the tip when no reviewed rule exists', () => {
    expect(getTips(createTestContext()).tipOfDay).toBeNull();
  });
});
