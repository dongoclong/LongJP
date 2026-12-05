/** Proactive Telegram messages – specs.md S15, S15.1 (fake channel, fake clock; VN = UTC+7). */
import { userSchema } from '@nihongo/db';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { localTime, type NotificationChannel, tick } from './bot/scheduler';
import { loadConfig } from './config';
import type { ServiceContext } from './context';
import { setSetting } from './services/settings';
import { recordCompletion } from './services/streak';
import { createTestContext, RULE_CONTENT } from './test-support/fixture';

const TZ = 'Asia/Ho_Chi_Minh';
/** Study day 2026-12-01 at a Vietnam wall-clock time. */
const at = (hhmm: string) => new Date(`2026-12-01T${hhmm}:00+07:00`).toISOString();

function setup() {
  const ctx = createTestContext(RULE_CONTENT);
  const sent: string[] = [];
  const channel: NotificationChannel = { send: async (text) => void sent.push(text) };
  const run = async (hhmm: string) => {
    ctx.clock.set(at(hhmm));
    return (await tick(ctx, channel, true, TZ)).sent;
  };
  return { ctx, sent, run };
}

const pending = (ctx: ServiceContext, kind: 'milestone' | 'test_result') =>
  ctx.user
    .insert(userSchema.notifications)
    .values({ kind, studyDay: ctx.studyDay(ctx.now()), channel: 'telegram' })
    .run();

describe('scheduler (S15)', () => {
  it('localTime is the study time zone', () => {
    expect(localTime(new Date(at('07:30')), TZ)).toBe('07:30');
  });

  it('morning at its time, then the tip; each once a day', async () => {
    const { run, sent } = setup();
    expect(await run('07:29')).toEqual([]);
    expect(await run('07:30')).toEqual(['morning', 'tip']);
    expect(sent[0]).toContain('おはよう');
    expect(sent[1]).toContain('Mẹo hôm nay: Hán Việt tận cùng -nh');
    expect(await run('07:31')).toEqual([]);
  });

  it('keeps a slot for the 21:00 reminder; lower ones are dropped when full', async () => {
    const { ctx, run, sent } = setup();
    await run('07:30'); // morning + tip = 2, one slot kept for the reminder
    ctx.clock.set(at('10:00'));
    pending(ctx, 'test_result');
    expect(await run('10:00')).toEqual([]);
    expect(await run('21:00')).toEqual(['streak_warning']);
    expect(sent.at(-1)).toContain('21:00 rồi');
    // 3 sent: the test result never goes out, not today, not tomorrow
    expect(await run('21:05')).toEqual([]);
  });

  it('no reserve once the day is studied: the milestone goes out', async () => {
    const { ctx, run } = setup();
    await run('07:30');
    ctx.clock.set(at('09:00'));
    pending(ctx, 'milestone');
    recordCompletion(ctx, ctx.studyDay(ctx.now()));
    expect(await run('09:00')).toEqual(['milestone']);
    expect(await run('21:00')).toEqual([]); // studied → no reminder
  });

  it('never catches up: no reminder at 22:00, no morning after 12:00', async () => {
    const { run } = setup();
    expect(await run('13:00')).toEqual([]);
    expect(await run('22:00')).toEqual([]);
  });

  it('late morning is still sent before 12:00 (machine switched on late)', async () => {
    const { run } = setup();
    expect(await run('11:40')).toEqual(['morning', 'tip']);
  });

  it('settings: kinds off, fewer per day, another morning time', async () => {
    const { ctx, run } = setup();
    setSetting(ctx, 'telegram', {
      morningTime: '06:00',
      maxPerDay: 1,
      kinds: { streak_warning: false, tip: false },
    });
    expect(await run('06:00')).toEqual(['morning']);
    expect(await run('21:00')).toEqual([]);
  });

  it('written before sending: a failed send is not repeated', async () => {
    const ctx = createTestContext(RULE_CONTENT);
    const failing: NotificationChannel = {
      send: async () => {
        throw new Error('network down');
      },
    };
    ctx.clock.set(at('07:30'));
    expect((await tick(ctx, failing, true, TZ)).sent).toEqual(['morning', 'tip']);
    ctx.clock.set(at('07:31'));
    expect((await tick(ctx, failing, true, TZ)).sent).toEqual([]);
  });

  it('bot disabled → nothing', async () => {
    const ctx = createTestContext(RULE_CONTENT);
    ctx.clock.set(at('07:30'));
    expect((await tick(ctx, { send: async () => {} }, false, TZ)).sent).toEqual([]);
  });

  it('on vacation: no reminder', async () => {
    const { ctx, run } = setup();
    setSetting(ctx, 'vacation', { from: '2026-12-01', to: '2026-12-03' });
    expect(await run('21:00')).toEqual([]);
  });
});

describe('GET/PUT /api/settings/telegram', () => {
  it('defaults, partial update, limits; enabled comes from .env', async () => {
    const ctx = createTestContext(RULE_CONTENT);
    const app = createApp(loadConfig({}), { services: ctx });
    const put = (body: unknown) =>
      app.request('/api/settings/telegram', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    expect(await (await app.request('/api/settings/telegram')).json()).toEqual({
      enabled: false,
      morningTime: '07:30',
      maxPerDay: 3,
      kinds: { streak_warning: true, morning: true, milestone: true, test_result: true, tip: true },
      botSessionSize: 20,
    });
    const saved = await (
      await put({ morningTime: '06:45', kinds: { tip: false }, botSessionSize: 10 })
    ).json();
    expect(saved).toMatchObject({
      morningTime: '06:45',
      kinds: { tip: false, morning: true },
      botSessionSize: 10,
    });
    for (const bad of [
      { morningTime: '25:00' },
      { botSessionSize: 4 },
      { maxPerDay: 4 },
      { enabled: true },
    ]) {
      expect((await put(bad)).status).toBe(400);
    }
  });
});
