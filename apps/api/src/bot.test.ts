/** Telegram bot (business.md §8.1c, specs.md S15.1) through a fake Telegram API. */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { userSchema } from '@nihongo/db';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import type { ServiceContext } from './context';
import { completeLesson, unlockManually } from './services/lessons';
import { answerCard } from './services/reviews';
import { setSetting } from './services/settings';
import { seededRandom } from './services/test-distractors';
import { createTestContext, EXAMPLE_CONTENT, RULE_CONTENT } from './test-support/fixture';
import { fakeBot, LONG_CHAT, STRANGER_CHAT } from './test-support/telegram';

describe('R16 – only Long', () => {
  it('a stranger gets nothing back, not even for /start', async () => {
    const t = fakeBot(createTestContext(RULE_CONTENT));
    for (const text of ['/start', '/today', '/review', 'hello']) {
      expect(await t.say(text, STRANGER_CHAT)).toEqual([]);
    }
    expect(t.calls).toEqual([]);
  });

  it('bot/ never imports the Mining module (S11)', () => {
    const dir = fileURLToPath(new URL('./bot', import.meta.url));
    for (const file of readdirSync(dir)) {
      const source = readFileSync(path.join(dir, file), 'utf8');
      expect(source, file).not.toMatch(/from ['"][^'"]*mining[^'"]*['"]/i);
    }
  });
});

describe('info commands', () => {
  it('/start, /help, /today, /tip, /streak answer Long', async () => {
    const t = fakeBot(createTestContext(RULE_CONTENT));
    expect((await t.say('/start'))[0]).toContain('Ryū-chan');
    expect((await t.say('/help'))[0]).toContain('/review');
    const today = (await t.say('/today'))[0];
    expect(today).toContain('0 thẻ cần ôn');
    expect(today).toContain('hôm nay chưa học');
    const tip = (await t.say('/tip'))[0];
    expect(tip).toContain('Hán Việt tận cùng -nh');
    expect((await t.say('/streak'))[0]).toContain('Chuỗi: 0日');
  });
});

// --- /review (S15.1) ---------------------------------------------------------------------------

/** Right answers of the fixture cards (content/_examples + docs/test-cases). */
const RIGHT: Record<string, string> = {
  'k:晴#kanji-reading': 'sei',
  'k:晴#kanji-meaning': 'trời nắng',
  'r:han-viet-nh-to-ei#rule-question': 'i',
};

function currentCard(ctx: ServiceContext): string {
  const row = ctx.user
    .select()
    .from(userSchema.botSessions)
    .where(eq(userSchema.botSessions.chatId, String(LONG_CHAT)))
    .get();
  return row?.current ?? '';
}

function learned() {
  const ctx = createTestContext(RULE_CONTENT);
  completeLesson(ctx, ['r:han-viet-nh-to-ei', 'k:晴']);
  return ctx;
}

describe('/review', () => {
  it('×, /z, △ then ○ – and the finished session stamps the day', async () => {
    const ctx = learned();
    const t = fakeBot(ctx);
    const start = await t.say('/review');
    expect(start[0]).toContain('Ôn 3 thẻ');
    expect(start[1]).toMatch(/^1\/3 · /);

    // 1st card: wrong, then "Tôi đúng"
    const wrong = await t.say('zzzz');
    expect(wrong[0]).toContain('× Sai');
    expect(wrong[0]).toContain('Đáp án');
    expect(wrong[1]).toMatch(/^2\/3 · /);
    expect((await t.say('/z'))[0]).toBe('Đã chấm lại là đúng.');

    // the remaining cards: the On reading goes near (せ – long vowel) then right; others right
    for (let i = 0; i < 2; i++) {
      const card = currentCard(ctx);
      if (card === 'k:晴#kanji-reading') {
        expect((await t.say('se'))[0]).toContain('△ Gần đúng – sai trường âm');
        const again = await t.say('sei');
        expect(again[0]).toContain('○ Đúng ở lần gõ lại');
        if (i === 1) expect(again.at(-1)).toContain('Xong phiên: 3/3 câu đúng');
      } else {
        const reply = await t.say(RIGHT[card] ?? '');
        expect(reply[0]).toContain('○ Đúng');
        if (i === 1) expect(reply.at(-1)).toContain('Xong phiên: 3/3 câu đúng');
      }
    }
    const end = t.calls.at(-1)?.payload.text as string;
    expect(end).toContain('Đã đóng dấu hanko');
    expect(end).toContain('Chuỗi: 1日');
    expect(currentCard(ctx)).toBe('');
  });

  it('a tip question does not show the name of the tip – it is the answer', async () => {
    const ctx = createTestContext(RULE_CONTENT);
    completeLesson(ctx, ['r:han-viet-nh-to-ei']);
    const asked = (await fakeBot(ctx).say('/review')).join('\n');
    expect(asked).toContain('Câu hỏi mẹo');
    expect(asked).not.toContain('âm On tận cùng イ');
  });

  it('R17: a card answered on the web meanwhile is dropped', async () => {
    const ctx = learned();
    const t = fakeBot(ctx);
    await t.say('/review');
    const card = currentCard(ctx);
    answerCard(ctx, card, { answer: RIGHT[card] ?? '', mode: 'review' }); // the web app
    const reply = await t.say(RIGHT[card] ?? '');
    expect(reply[0]).toBe('Thẻ này vừa được ôn trên web – bỏ qua.');
    expect(reply[1]).toMatch(/^1\/2 · /);
    const logs = ctx.user
      .select()
      .from(userSchema.reviewLogs)
      .where(eq(userSchema.reviewLogs.cardId, card))
      .all();
    expect(logs).toHaveLength(1); // graded once, by the web
  });

  it('/stop ends the session and counts the day; no session → hint; /review with nothing due', async () => {
    const ctx = learned();
    const t = fakeBot(ctx);
    expect((await t.say('hello'))[0]).toContain('/review');
    await t.say('/review');
    await t.say(RIGHT[currentCard(ctx)] ?? '');
    const stop = await t.say('/stop');
    expect(stop[0]).toContain('Đã dừng.');
    expect(stop[0]).toContain('Xong phiên: 1/1 câu đúng');
    expect(stop[0]).toContain('Chuỗi: 1日');
    expect((await t.say('/stop'))[0]).toBe('Không có phiên nào đang chạy.');

    const empty = fakeBot(createTestContext(RULE_CONTENT));
    expect((await empty.say('/review'))[0]).toContain('Không có thẻ nào đến hạn');
  });

  it('a session left for more than 2 hours ends at the next message', async () => {
    const ctx = learned();
    const t = fakeBot(ctx);
    await t.say('/review');
    ctx.clock.advance(3 * 60 * 60 * 1000);
    const reply = await t.say('sei');
    expect(reply[0]).toContain('quá 2 giờ');
    expect(reply[1]).toContain('/review');
  });
});

// --- /quiz (S10.2 via Telegram) ---------------------------------------------------------------

describe('/quiz', () => {
  function quizReady() {
    const ctx = createTestContext(EXAMPLE_CONTENT);
    ctx.random = seededRandom(7);
    setSetting(ctx, 'newCardsPerDay', 100);
    const words = ['v:9000001', 'v:9000002', 'v:9000003'];
    for (const id of words) unlockManually(ctx, id);
    completeLesson(ctx, words);
    return ctx;
  }

  it('buttons 1–4, one question at a time, handed in after the last; old buttons do nothing', async () => {
    const ctx = quizReady();
    const t = fakeBot(ctx);
    const start = await t.say('/quiz');
    expect(start[0]).toContain('Quiz cuối buổi · 3 câu');
    expect(start[1]).toMatch(/^Câu 1\/3 · /);
    expect(t.lastButtons().map((b) => b.callback_data)).toEqual([
      'qz:0:0',
      'qz:0:1',
      'qz:0:2',
      'qz:0:3',
    ]);

    const testId = ctx.user.select().from(userSchema.tests).get()?.id as number;
    const right = (position: number) => {
      const row = ctx.user
        .select()
        .from(userSchema.testAnswers)
        .all()
        .find((r) => r.testId === testId && r.position === position);
      return (row?.question as { answer: number } | undefined)?.answer ?? -1;
    };

    // q1 right, q2 wrong, q3 right
    expect((await t.press(`qz:0:${right(0)}`))[0]).toMatch(/^Câu 2\/3/);
    expect(await t.press(`qz:0:${right(0)}`)).toEqual([]); // an earlier question's button
    expect((await t.press(`qz:1:${(right(1) + 1) % 4}`))[0]).toMatch(/^Câu 3\/3/);
    const result = await t.press(`qz:2:${right(2)}`);
    expect(result[0]).toContain('Kết quả: 2/3 câu đúng.');
    expect(result[0]).toContain('bạn chọn');

    // one quiz per study day
    expect((await t.say('/quiz'))[0]).toContain('Hôm nay chưa có quiz');
  });

  it('no recent words → no quiz', async () => {
    const t = fakeBot(createTestContext(RULE_CONTENT));
    expect((await t.say('/quiz'))[0]).toContain('Hôm nay chưa có quiz');
  });
});
