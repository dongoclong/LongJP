/**
 * Bot level 3 (business.md §8.1c, specs.md S16 phần 2): /ask and /roleplay through a fake
 * Telegram API and a fake AI. Scenario: x:example-roleplay of content/_examples/exercises.yaml.
 */
import { userSchema } from '@nihongo/db';
import { describe, expect, it } from 'vitest';
import { setSetting } from './services/settings';
import type { WritingAi } from './services/writing';
import { FAKE_USAGE, fakeAi } from './test-support/fake-ai';
import { createTestContext, WRITING_CONTENT } from './test-support/fixture';
import { fakeBot, STRANGER_CHAT } from './test-support/telegram';

const OPENING = 'いらっしゃいませ。ご注文は？';
const MODEL = 'コーヒーを一つください。';

function setup(handlers?: Parameters<typeof fakeAi>[0], dailyLimit = 50) {
  const ctx = createTestContext(WRITING_CONTENT);
  const fake = handlers ? fakeAi(handlers) : null;
  const ai: WritingAi = { provider: fake?.provider ?? null, dailyLimit };
  return { ctx, sent: fake?.sent ?? [], t: fakeBot(ctx, ai) };
}

describe('/ask', () => {
  it('answers in Vietnamese; personal data and Long’s hidden terms are masked first (S11)', async () => {
    const { ctx, t, sent } = setup({
      answerQuestion: async () => ({
        result: { answer_vi: '～ている: hành động đang diễn ra…' },
        usage: FAKE_USAGE,
      }),
    });
    setSetting(ctx, 'redactTerms', ['田中商事']);
    const reply = await t.say(
      '/ask 田中商事 tanaka@example.com の「～ている」と「～てある」の違いは？',
    );
    expect(reply[0]).toContain('～ている: hành động đang diễn ra');
    expect(reply[0]).toContain('Đã che 2 chỗ');
    expect(sent).toEqual(['［伏字］ ［メール］ の「～ている」と「～てある」の違いは？']);
    expect(ctx.user.select().from(userSchema.aiUsage).get()?.requests).toBe(1);
  });

  it('AI off, no question, over the limit, AI error – a clear line, nothing sent', async () => {
    expect((await setup().t.say('/ask ～ている'))[0]).toContain('AI đang tắt');
    const on = setup({});
    expect((await on.t.say('/ask'))[0]).toContain('Gõ câu hỏi ngay sau lệnh');
    expect((await on.t.say('/ask ～ている'))[0]).toContain('AI không trả lời');
    expect((await setup({}, 0).t.say('/ask ～ている'))[0]).toContain('Hết lượt AI');
  });

  it('a stranger gets nothing (R16)', async () => {
    const { t } = setup({});
    expect(await t.say('/ask ～ている', STRANGER_CHAT)).toEqual([]);
    expect(await t.say('/roleplay', STRANGER_CHAT)).toEqual([]);
  });
});

describe('/roleplay', () => {
  it('AI on: partner replies, done → AI review + rating; the card is scheduled', async () => {
    const { ctx, t, sent } = setup({
      roleplayReply: async () => ({
        result: { reply_ja: 'はい、少々お待ちください。', done: true },
        usage: FAKE_USAGE,
      }),
      reviewRoleplay: async () => ({
        result: {
          verdict: 'correct',
          summary_vi: 'Gọi món tự nhiên.',
          issues: [],
          better: [],
          register_ok: true,
        },
        usage: FAKE_USAGE,
      }),
    });
    const start = await t.say('/roleplay');
    expect(start[0]).toContain('Nhập vai: Gọi món');
    expect(start[1]).toBe(OPENING);
    const end = await t.say('コーヒーをください');
    expect(end[0]).toContain('Nhận xét của AI');
    expect(end[0]).toContain('○ Tốt');
    expect(end[1]).toContain('Tốt');
    expect(sent).toContain('コーヒーをください');
    expect(ctx.user.select().from(userSchema.exerciseCards).all()).toHaveLength(1);
    expect((await t.say('hello'))[0]).toContain('/review'); // session over
  });

  it('AI off: model line + hint, then Tốt/Tạm/Chưa buttons grade the exercise', async () => {
    const { ctx, t } = setup();
    const start = await t.say('/roleplay');
    expect(start.join('\n')).toContain('sau mỗi câu bot gửi câu mẫu');
    expect(start[1]).toBe(`${OPENING}\nGợi ý: gọi món`);
    const turn = await t.say('コーヒーをください');
    expect(turn[0]).toContain('Hội thoại kết thúc.');
    expect(turn[0]).toContain(`Câu mẫu: ${MODEL}`);
    expect(t.lastButtons().map((b) => b.text)).toEqual(['Tốt', 'Tạm', 'Chưa']);
    const graded = await t.press(t.lastButtons()[1]?.callback_data ?? '');
    expect(graded[0]).toContain('Tạm');
    const attempt = ctx.user.select().from(userSchema.exerciseAttempts).get();
    expect(attempt).toMatchObject({ mode: 'self', rating: 'Hard', selfRating: 'ok' });
    expect(await t.press(t.lastButtons()[1]?.callback_data ?? '')).toEqual([]); // twice: nothing
  });

  it('/end before any line asks for one; /stop drops the conversation', async () => {
    const { t } = setup();
    await t.say('/roleplay');
    expect((await t.say('/end'))[0]).toContain('Chưa nói câu nào');
    expect((await t.say('/stop'))[0]).toBeTruthy();
    expect((await t.say('/end'))[0]).toContain('Không có hội thoại nào');
  });
});
