/**
 * Writing practice + role-play (specs.md S16 phần 2, S7.1, S4.2) through the HTTP API, with a
 * fake AI. Exercises come from content/_examples/exercises.yaml (marked reviewed here so the
 * API serves them; one copy stays unreviewed to prove drafts are never served).
 */
import { readFileSync } from 'node:fs';
import { userSchema } from '@nihongo/db';
import {
  type AiGrade,
  speakingPhraseAddResponseSchema,
  speakingScenariosSchema,
  writingAttemptSchema,
  writingNextResponseSchema,
  writingSummarySchema,
} from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import type { AiProvider } from './providers/ai/provider';
import { FAKE_USAGE, fakeAi } from './test-support/fake-ai';
import { createTestContext, WRITING_CONTENT } from './test-support/fixture';

const ANSWER = 'それは仕様ではないです。';
const gradeOf = (verdict: AiGrade['verdict']): AiGrade => ({
  verdict,
  issues: verdict === 'correct' ? [] : [{ type: 'register', text_vi: 'chưa đúng văn viết' }],
  suggestion_ja: 'それは仕様ではありません。',
  register_ok: verdict === 'correct',
});

function setup(ai: AiProvider | null, env: Record<string, string> = {}) {
  const ctx = createTestContext(WRITING_CONTENT);
  const app = createApp(loadConfig(env), { services: ctx, ai });
  const call = async (method: string, p: string, body?: unknown) => {
    const res = await app.request(`/api/writing${p}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  const attempt = async (method: string, p: string, body?: unknown) => {
    const r = await call(method, p, body);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    return writingAttemptSchema.parse(r.body);
  };
  const card = (id: string) =>
    ctx.user
      .select()
      .from(userSchema.exerciseCards)
      .all()
      .find((c) => c.exerciseId === id);
  const attempts = () => ctx.user.select().from(userSchema.exerciseAttempts).all();
  return { ctx, call, attempt, card, attempts };
}

describe('writing with AI off (S7.1)', () => {
  it('hides exercises without a model answer and never serves drafts', async () => {
    const { call } = setup(null);
    const summary = writingSummarySchema.parse((await call('GET', '/summary')).body);
    expect(summary.mode).toBe('self');
    expect(summary.aiNotice).toBe('disabled');
    const byKind = Object.fromEntries(summary.kinds.map((k) => [k.kind, k]));
    expect(byKind.register).toMatchObject({ due: 0, fresh: 1, needsAi: 0 });
    expect(byKind.email).toMatchObject({ fresh: 0, needsAi: 1 });
    expect(byKind.roleplay).toMatchObject({ fresh: 1, needsAi: 0 });
    expect(summary.newPerDay).toBe(5);

    const next = writingNextResponseSchema.parse((await call('GET', '/next?kind=email')).body);
    expect(next).toEqual({ exercise: null, reason: 'empty' });
  });

  it('saves the answer, shows the model answer, self-grade Tạm → Hard schedules the card', async () => {
    const { attempt, call, card, attempts } = setup(null);
    const a = await attempt('POST', '/answer', {
      exerciseId: 'x:example-register',
      answer: ANSWER,
    });
    expect(a).toMatchObject({ mode: 'self', status: 'open', aiNotice: 'disabled', grade: null });
    expect(a.modelAnswers).toEqual(['それは仕様ではありません。']);
    expect(attempts()[0]?.answer).toBe(ANSWER);
    expect(card('x:example-register')).toBeUndefined();

    const graded = await attempt('POST', `/attempts/${a.attemptId}/self-grade`, {
      selfRating: 'ok',
    });
    expect(graded).toMatchObject({ status: 'done', rating: 'Hard' });
    expect(graded.nextDue).toBe(card('x:example-register')?.due);
    // the only register exercise now has a card that is not due yet
    const next = writingNextResponseSchema.parse((await call('GET', '/next?kind=register')).body);
    expect(next).toEqual({ exercise: null, reason: 'done' });
    expect(attempts()[0]).toMatchObject({ selfRating: 'ok', rating: 'Hard' });
  });

  it('refuses a second self-grade and a draft exercise', async () => {
    const { call, attempt } = setup(null);
    const a = await attempt('POST', '/answer', {
      exerciseId: 'x:example-register',
      answer: ANSWER,
    });
    await attempt('POST', `/attempts/${a.attemptId}/self-grade`, { selfRating: 'good' });
    const again = await call('POST', `/attempts/${a.attemptId}/self-grade`, { selfRating: 'good' });
    expect(again.status).toBe(409);
    const draft = await call('POST', '/answer', {
      exerciseId: 'x:example-register-draft',
      answer: ANSWER,
    });
    expect(draft.status).toBe(404);
  });
});

describe('writing graded by AI (S7.1, S4.2)', () => {
  it('correct → Good; only the exercise and the answer are sent; usage is counted', async () => {
    const { provider, sent } = fakeAi({
      gradeWriting: async () => ({ result: gradeOf('correct'), usage: FAKE_USAGE }),
    });
    const { ctx, attempt, card } = setup(provider);
    const a = await attempt('POST', '/answer', {
      exerciseId: 'x:example-register',
      answer: ANSWER,
    });
    expect(a).toMatchObject({ mode: 'ai', status: 'done', rating: 'Good', aiNotice: null });
    expect(a.grade?.verdict).toBe('correct');
    expect(card('x:example-register')).toBeDefined();
    expect(sent).toContain(ANSWER);
    expect(ctx.user.select().from(userSchema.aiUsage).get()?.requests).toBe(1);
  });

  it('near → one retry without the answer given away; retry correct → Hard', async () => {
    const verdicts: AiGrade['verdict'][] = ['near', 'correct'];
    const { provider } = fakeAi({
      gradeWriting: async () => ({
        result: gradeOf(verdicts.shift() ?? 'wrong'),
        usage: FAKE_USAGE,
      }),
    });
    const { attempt, call, attempts } = setup(provider);
    const a = await attempt('POST', '/answer', {
      exerciseId: 'x:example-register',
      answer: ANSWER,
    });
    expect(a).toMatchObject({ status: 'retry', rating: null, modelAnswers: [] });
    expect(a.grade?.suggestion_ja).toBe('');
    expect(a.grade?.issues).toHaveLength(1);

    const r = await attempt('POST', `/attempts/${a.attemptId}/retry`, {
      answer: 'それは仕様ではありません。',
    });
    expect(r).toMatchObject({ status: 'done', rating: 'Hard' });
    expect(r.modelAnswers).toHaveLength(1);
    expect(attempts()[0]).toMatchObject({
      verdict: 'near',
      retryAnswer: 'それは仕様ではありません。',
    });
    expect((await call('POST', `/attempts/${a.attemptId}/retry`, { answer: 'x' })).status).toBe(
      409,
    );
  });

  it('near then wrong → Again; first wrong → Again', async () => {
    const verdicts: AiGrade['verdict'][] = ['near', 'wrong', 'wrong'];
    const { provider } = fakeAi({
      gradeWriting: async () => ({
        result: gradeOf(verdicts.shift() ?? 'wrong'),
        usage: FAKE_USAGE,
      }),
    });
    const { attempt } = setup(provider);
    const a = await attempt('POST', '/answer', {
      exerciseId: 'x:example-register',
      answer: ANSWER,
    });
    const r = await attempt('POST', `/attempts/${a.attemptId}/retry`, { answer: ANSWER });
    expect(r.rating).toBe('Again');
    const b = await attempt('POST', '/answer', {
      exerciseId: 'x:example-email',
      answer: '件名：…',
    });
    expect(b).toMatchObject({ status: 'done', rating: 'Again' });
  });

  it('AI error → self-grade with the answer kept', async () => {
    const { provider } = fakeAi({}); // every call fails
    const { attempt, attempts } = setup(provider);
    const a = await attempt('POST', '/answer', {
      exerciseId: 'x:example-register',
      answer: ANSWER,
    });
    expect(a).toMatchObject({ mode: 'self', status: 'open', aiNotice: 'error' });
    expect(attempts()[0]?.answer).toBe(ANSWER);
    const g = await attempt('POST', `/attempts/${a.attemptId}/self-grade`, {
      selfRating: 'not-yet',
    });
    expect(g.rating).toBe('Again');
  });

  it('daily limit reached → self mode with notice, no AI call', async () => {
    const { provider, sent } = fakeAi({
      gradeWriting: async () => ({ result: gradeOf('correct'), usage: FAKE_USAGE }),
    });
    const { attempt, call } = setup(provider, { AI_DAILY_LIMIT: '1' });
    await attempt('POST', '/answer', { exerciseId: 'x:example-register', answer: ANSWER });
    const summary = writingSummarySchema.parse((await call('GET', '/summary')).body);
    expect(summary).toMatchObject({ mode: 'self', aiNotice: 'limit' });
    sent.length = 0;
    const b = await attempt('POST', '/answer', {
      exerciseId: 'x:example-register',
      answer: ANSWER,
    });
    expect(b).toMatchObject({ mode: 'self', aiNotice: 'limit' });
    expect(sent).toEqual([]);
  });
});

describe('next exercise and the daily new quota', () => {
  it('due exercises come first; new ones stop at writingNewPerDay', async () => {
    const { ctx, call, attempt } = setup(null);
    ctx.user.insert(userSchema.settings).values({ key: 'writingNewPerDay', value: 1 }).run();
    const first = writingNextResponseSchema.parse((await call('GET', '/next')).body);
    expect(first.exercise).toMatchObject({ id: 'x:example-roleplay', isNew: true });

    const a = await attempt('POST', '/answer', {
      exerciseId: 'x:example-register',
      answer: ANSWER,
    });
    await attempt('POST', `/attempts/${a.attemptId}/self-grade`, { selfRating: 'not-yet' });
    // the card is due again within minutes; the new quota (1) is used up
    expect(
      writingNextResponseSchema.parse((await call('GET', '/next?kind=roleplay')).body),
    ).toEqual({ exercise: null, reason: 'new-limit' });
    ctx.clock.advance(60 * 60 * 1000);
    const due = writingNextResponseSchema.parse((await call('GET', '/next')).body);
    expect(due.exercise).toMatchObject({ id: 'x:example-register', isNew: false });
  });
});

describe('role-play (S16 phần 2)', () => {
  it('AI mode: partner replies, done ends it, review verdict → rating', async () => {
    const { provider, sent } = fakeAi({
      roleplayReply: async () => ({
        result: { reply_ja: 'はい、少々お待ちください。', done: true },
        usage: FAKE_USAGE,
      }),
      reviewRoleplay: async () => ({
        result: {
          verdict: 'near',
          summary_vi: 'Gọi món được.',
          issues: [],
          better: [
            { turn: 1, original: 'コーヒーください', suggestion_ja: 'コーヒーを一つください。' },
          ],
          register_ok: true,
        },
        usage: FAKE_USAGE,
      }),
    });
    const { attempt, call, card } = setup(provider);
    const s = await attempt('POST', '/roleplay/start', { exerciseId: 'x:example-roleplay' });
    expect(s).toMatchObject({ mode: 'ai', finished: false, turnsLeft: 8 });
    expect(s.turns).toEqual([{ role: 'ai', text: 'いらっしゃいませ。ご注文は？' }]);

    const t = await attempt('POST', `/roleplay/${s.attemptId}/turn`, { text: 'コーヒーください' });
    expect(t).toMatchObject({ finished: true, turnsLeft: 7 });
    expect(t.turns?.at(-1)).toEqual({ role: 'ai', text: 'はい、少々お待ちください。' });
    expect(sent).toContain('コーヒーください');
    expect((await call('POST', `/roleplay/${s.attemptId}/turn`, { text: 'x' })).status).toBe(409);

    const f = await attempt('POST', `/roleplay/${s.attemptId}/finish`);
    expect(f).toMatchObject({ status: 'done', rating: 'Hard' });
    expect(f.review?.better).toHaveLength(1);
    expect(card('x:example-roleplay')).toBeDefined();
  });

  it('self mode: model turns + hints from content, then self-grade', async () => {
    const { attempt, call } = setup(null);
    const s = await attempt('POST', '/roleplay/start', { exerciseId: 'x:example-roleplay' });
    expect(s).toMatchObject({
      mode: 'self',
      aiNotice: 'disabled',
      turnsLeft: 1,
      nextHintVi: 'gọi món',
    });
    expect(s.modelTurns).toEqual([]);
    const early = await call('POST', `/attempts/${s.attemptId}/self-grade`, { selfRating: 'good' });
    expect(early.status).toBe(409);

    const t = await attempt('POST', `/roleplay/${s.attemptId}/turn`, { text: 'コーヒーください' });
    expect(t).toMatchObject({ finished: true, turnsLeft: 0, nextHintVi: null });
    expect(t.modelTurns).toEqual([{ modelJa: 'コーヒーを一つください。', hintVi: 'gọi món' }]);
    const g = await attempt('POST', `/attempts/${s.attemptId}/self-grade`, { selfRating: 'good' });
    expect(g).toMatchObject({ status: 'done', rating: 'Good' });
  });

  it('AI fails mid-conversation → the rest is self mode; finishing early is allowed', async () => {
    const { provider } = fakeAi({}); // every call fails
    const { attempt, attempts } = setup(provider);
    const s = await attempt('POST', '/roleplay/start', { exerciseId: 'x:example-roleplay' });
    const t = await attempt('POST', `/roleplay/${s.attemptId}/turn`, { text: 'コーヒーください' });
    expect(t).toMatchObject({ mode: 'self', aiNotice: 'error' });
    expect(attempts()[0]?.turns?.at(-1)).toMatchObject({ role: 'user', text: 'コーヒーください' });
    const g = await attempt('POST', `/attempts/${s.attemptId}/self-grade`, { selfRating: 'ok' });
    expect(g.rating).toBe('Hard');
  });
});

describe('S11', () => {
  it('the writing service never imports the Mining module (only content + Long’s answers go to AI)', () => {
    for (const file of ['./services/writing.ts', './routes/writing.ts']) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8');
      expect(source, file).not.toMatch(/from ['"][^'"]*mining[^'"]*['"]/i);
    }
  });
});

describe('Nói với AI (S19 c): scenarios + better sentences into the review queue (S13)', () => {
  const reviewing = () =>
    fakeAi({
      roleplayReply: async () => ({
        result: { reply_ja: 'かしこまりました。', done: true },
        usage: FAKE_USAGE,
      }),
      reviewRoleplay: async () => ({
        result: {
          verdict: 'near',
          summary_vi: 'Được.',
          issues: [],
          better: [
            { turn: 1, original: 'コーヒーください', suggestion_ja: 'コーヒーを一つください。' },
          ],
          register_ok: true,
        },
        usage: FAKE_USAGE,
      }),
    });

  it('lists only reviewed role-plays; AI off is reported', async () => {
    const off = speakingScenariosSchema.parse(
      (await setup(null).call('GET', '/roleplay/scenarios')).body,
    );
    expect(off.aiNotice).toBe('disabled');
    const on = speakingScenariosSchema.parse(
      (await setup(reviewing().provider).call('GET', '/roleplay/scenarios')).body,
    );
    expect(on.aiNotice).toBeNull();
    expect(on.scenarios.map((x) => x.exerciseId)).toEqual(['x:example-roleplay']);
    expect(on.scenarios[0]?.aiRole).toBeTruthy();
  });

  it('a better sentence becomes a personal phrase once, marked as AI suggested', async () => {
    const { ctx, attempt, call } = setup(reviewing().provider);
    const s = await attempt('POST', '/roleplay/start', { exerciseId: 'x:example-roleplay' });
    await attempt('POST', `/roleplay/${s.attemptId}/turn`, { text: 'コーヒーください' });
    await attempt('POST', `/roleplay/${s.attemptId}/finish`);
    const body = { index: 0, recorded: 'コーヒーください', correct: 'コーヒーを一つください。' };
    const r = await call('POST', `/roleplay/${s.attemptId}/phrases`, body);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const { itemId } = speakingPhraseAddResponseSchema.parse(r.body);
    const row = ctx.user
      .select()
      .from(userSchema.userItems)
      .all()
      .find((u) => u.itemId === itemId);
    expect(row).toMatchObject({
      origin: 'speaking',
      data: { correct: 'コーヒーを一つください。', aiSuggested: true },
    });
    expect(ctx.index.items.get(itemId)?.type).toBe('phrase');
    expect((await call('POST', `/roleplay/${s.attemptId}/phrases`, body)).status).toBe(409);
    expect(
      (await call('POST', `/roleplay/${s.attemptId}/phrases`, { ...body, index: 5 })).status,
    ).toBe(404);
  });
});
