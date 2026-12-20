/**
 * Real-talk log (specs.md S18 G8c, S13, S11) through the HTTP API. Japanese lines are from
 * content/_examples/passages.yaml; the notes Long would write are placeholders.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { userSchema } from '@nihongo/db';
import { realTalkListSchema, realTalkLogSchema, shadowingSessionSchema } from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { completeLesson, lessonQueue } from './services/lessons';
import { loadPersonalItems } from './services/personal';
import { answerCard, dueReviews, questionsForCards } from './services/reviews';
import { createTestContext } from './test-support/fixture';
import { fakeBot } from './test-support/telegram';

const HEARD = 'リリースの日は変わりません。';
const SAY = 'よろしくお願いいたします。';

function setup() {
  const ctx = createTestContext();
  const app = createApp(loadConfig({}), { services: ctx });
  const call = async (method: string, p: string, body?: unknown) => {
    const res = await app.request(`/api${p}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: res.status,
      body: res.status === 204 ? null : ((await res.json()) as unknown),
    };
  };
  const list = async () => realTalkListSchema.parse((await call('GET', '/real-talk')).body);
  const items = () => ctx.user.select().from(userSchema.userItems).all();
  const create = async () => {
    const r = await call('POST', '/real-talk', {
      context: 'Họp với khách',
      notes: 'ghi chú',
      phrases: [
        { kind: 'missed-hearing', recorded: HEARD, correct: HEARD },
        { kind: 'could-not-say', recorded: 'ý muốn nói: cảm ơn' },
      ],
    });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    return realTalkLogSchema.parse(r.body);
  };
  return { ctx, call, list, items, create };
}

describe('a real-talk session', () => {
  it('is saved with today as its date; nothing enters the queue by itself (S13)', async () => {
    const { ctx, list, items, create } = setup();
    const log = await create();
    expect(log).toMatchObject({
      date: ctx.studyDay(ctx.now()),
      context: 'Họp với khách',
      notes: 'ghi chú',
      phrases: [
        { index: 0, kind: 'missed-hearing', recorded: HEARD, correct: HEARD, itemId: null },
        { index: 1, kind: 'could-not-say', correct: null, itemId: null },
      ],
    });
    expect(items()).toEqual([]);
    expect((await list()).logs).toHaveLength(1);
  });

  it('rejects a session without context or phrases', async () => {
    const { call } = setup();
    for (const body of [
      { context: '', phrases: [{ kind: 'missed-hearing', recorded: 'x' }] },
      { context: 'Họp', phrases: [] },
      { context: 'Họp', phrases: [{ kind: 'other', recorded: 'x' }] },
    ]) {
      expect((await call('POST', '/real-talk', body)).status).toBe(400);
    }
  });
});

describe('adding phrases (S13)', () => {
  it('Long adds one phrase as edited → a real-talk personal item, once', async () => {
    const { call, items, create } = setup();
    const log = await create();
    const r = await call('POST', `/real-talk/${log.id}/phrases/0/add`, {
      recorded: HEARD,
      correct: HEARD,
    });
    expect(r.status).toBe(200);
    const after = realTalkLogSchema.parse(r.body);
    const itemId = after.phrases[0]?.itemId;
    expect(itemId).toMatch(/^u:[0-9a-f-]{36}$/);
    expect(items()).toEqual([
      expect.objectContaining({
        itemId,
        origin: 'real-talk',
        data: expect.objectContaining({
          situation: 'Họp với khách',
          recorded: HEARD,
          correct: HEARD,
        }),
      }),
    ]);
    expect(
      (await call('POST', `/real-talk/${log.id}/phrases/0/add`, { recorded: HEARD })).status,
    ).toBe(409);
    expect(
      (await call('POST', `/real-talk/${log.id}/phrases/9/add`, { recorded: 'x' })).status,
    ).toBe(404);
  });

  it('without its right sentence it waits; once filled in it can be shadowed', async () => {
    const { call, list, create } = setup();
    const log = await create();
    const added = realTalkLogSchema.parse(
      (await call('POST', `/real-talk/${log.id}/phrases/1/add`, { recorded: 'ý muốn nói: cảm ơn' }))
        .body,
    );
    const itemId = added.phrases[1]?.itemId as string;
    expect((await list()).pending).toEqual([
      { itemId, situation: 'Họp với khách', kind: 'could-not-say', recorded: 'ý muốn nói: cảm ơn' },
    ]);
    const shadow = async () =>
      shadowingSessionSchema.parse((await call('GET', '/shadowing/session')).body);
    expect((await shadow()).sentences).toEqual([]);

    expect((await call('PUT', `/real-talk/items/${itemId}/correct`, { correct: SAY })).status).toBe(
      204,
    );
    const now = await list();
    expect(now.pending).toEqual([]);
    expect(now.logs[0]?.phrases[1]).toMatchObject({ correct: SAY, itemId });
    expect((await shadow()).sentences).toEqual([
      expect.objectContaining({ id: itemId, ja: SAY, situation: 'Họp với khách' }),
    ]);
    expect((await call('PUT', '/real-talk/items/u:nope/correct', { correct: SAY })).status).toBe(
      404,
    );
  });
});

describe('S11 – real-talk data never leaves the machine', () => {
  it('bot/ and providers/ai/ never import the real-talk module', () => {
    for (const dir of ['./bot', './providers/ai']) {
      const abs = fileURLToPath(new URL(dir, import.meta.url));
      for (const file of readdirSync(abs)) {
        const source = readFileSync(path.join(abs, file), 'utf8');
        expect(source, `${dir}/${file}`).not.toMatch(/from ['"][^'"]*real-talk[^'"]*['"]/i);
      }
    }
  });
});

describe('phrase-recall card of a real-talk phrase (S13)', () => {
  async function addedWithCorrect() {
    const t = setup();
    const log = await t.create();
    const r = await t.call('POST', `/real-talk/${log.id}/phrases/0/add`, {
      recorded: HEARD,
      correct: HEARD,
    });
    const itemId = realTalkLogSchema.parse(r.body).phrases[0]?.itemId as string;
    return { ...t, itemId };
  }

  it('heads the lesson queue; learning it makes one phrase-recall card', async () => {
    const { ctx, itemId, call } = await addedWithCorrect();
    expect(lessonQueue(ctx)[0]).toBe(itemId);
    completeLesson(ctx, [itemId]);
    const cards = ctx.user.select().from(userSchema.cards).all();
    expect(cards.map((c) => c.id)).toEqual([`${itemId}#phrase-recall`]);
    const detail = (await call('GET', `/items/${encodeURIComponent(itemId)}`)).body as {
      type: string;
      phrase?: { situation: string; recorded: string; correct: string; origin: string };
    };
    expect(detail.type).toBe('phrase');
    expect(detail.phrase).toMatchObject({
      origin: 'real-talk',
      situation: 'Họp với khách',
      recorded: HEARD,
      correct: HEARD,
    });
  });

  it('the question shows what Long noted; the server grades on the sentence reading', async () => {
    const { ctx, itemId } = await addedWithCorrect();
    completeLesson(ctx, [itemId]);
    const card = `${itemId}#phrase-recall`;
    const [q] = questionsForCards(ctx, [card]);
    expect(q).toMatchObject({
      inputMode: 'ime',
      prompt: { text: HEARD, sub: 'Họp với khách' },
      check: { cardType: 'phrase-recall', accepted: [HEARD] },
    });
    // a stand-in for kuromoji: the kanji of this sentence read in kana
    ctx.sentenceReading = (text) => text.replace('日', 'ひ').replace('変', 'か');
    expect(
      answerCard(ctx, card, { answer: 'リリースのひはかわりません。', mode: 'review' }).result,
    ).toBe('correct');
  });

  it('is never asked by the Telegram bot (S11)', async () => {
    const { ctx, itemId } = await addedWithCorrect();
    completeLesson(ctx, [itemId]);
    // due on the web …
    expect(dueReviews(ctx).questions.map((q) => q.itemId)).toContain(itemId);
    // … but not by chat
    const bot = fakeBot(ctx);
    expect((await bot.say('/review'))[0]).toContain('Không có thẻ nào đến hạn');
  });

  it('comes back after a restart (loaded from user.db)', async () => {
    const { ctx, itemId } = await addedWithCorrect();
    ctx.index.personalPhrases.clear();
    ctx.index.items.delete(itemId);
    loadPersonalItems(ctx);
    expect(ctx.index.items.get(itemId)?.type).toBe('phrase');
  });
});
