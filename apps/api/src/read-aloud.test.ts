/**
 * Đọc to & trình bày (specs.md S21, S7, S11, S13) through the HTTP API, with a fake AI and the
 * recordings in a temporary folder.
 */
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { userSchema } from '@nihongo/db';
import {
  readAloudAttemptSchema,
  readAloudOverviewSchema,
  readAloudTextSchema,
  recordingsInfoSchema,
  type SpokenReview,
} from '@nihongo/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import type { AiProvider, SpokenTask } from './providers/ai/provider';
import { FAKE_USAGE, fakeAi } from './test-support/fake-ai';
import { createTestContext, READ_ALOUD_CONTENT, READING_CONTENT } from './test-support/fixture';

const DOC = 'x:example-translate-ja';
const TALK = 'x:example-present';
const BUTTON = 'ボタンの場所は、ログインボタンの下でお願いします。';
const RELEASE = 'リリースの日は変わりません。';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function setup(ai: AiProvider | null = null) {
  const ctx = createTestContext({ ...READING_CONTENT, ...READ_ALOUD_CONTENT });
  const recordings = mkdtempSync(path.join(tmpdir(), 'nihongo-rec-'));
  dirs.push(recordings);
  ctx.recordingsDir = recordings;
  const app = createApp(loadConfig({}), { services: ctx, ai });
  const call = async (method: string, p: string, body?: unknown) => {
    const res = await app.request(`/api/read-aloud${p}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as unknown };
  };
  const attempt = async (p: string, body: unknown) => {
    const r = await call('POST', p, body);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    return readAloudAttemptSchema.parse(r.body);
  };
  const read = (transcript: string, extra: object = {}) =>
    attempt('/attempts', { textId: DOC, level: 1, transcript, durationMs: 10_000, ...extra });
  const record = (id: number, part: number, type = 'audio/webm;codecs=opus') =>
    app.request(`/api/read-aloud/attempts/${id}/recording/${part}`, {
      method: 'PUT',
      headers: { 'Content-Type': type },
      body: new Uint8Array([1, 2, part]),
    });
  return { ctx, app, call, attempt, read, record, recordings };
}

describe('texts (S21)', () => {
  it('lists own documents and passages for levels 1–2, situations for level 3', async () => {
    const { call } = setup();
    const o = readAloudOverviewSchema.parse((await call('GET', '')).body);
    expect(o.mode).toBe('self');
    expect(o.aiNotice).toBe('disabled');
    const [one, two, three] = o.levels;
    const ids = one?.texts.map((t) => t.id) ?? [];
    expect(ids).toContain(DOC);
    expect(ids.some((id) => id.startsWith('rd:'))).toBe(true);
    // no single Tatoeba sentence, no draft
    expect(ids.some((id) => id.startsWith('x:tatoeba') || id.endsWith('-draft'))).toBe(false);
    expect(two?.texts.map((t) => t.id)).toEqual(ids);
    expect(three?.texts).toMatchObject([{ id: TALK, title: 'vi:tình huống', last: null }]);
  });

  it('serves a text by sentence with readings; the model answer stays on the server', async () => {
    const { call } = setup();
    const text = readAloudTextSchema.parse((await call('GET', `/text?id=${DOC}&level=2`)).body);
    expect(text.lines.map((l) => l.map((s) => s.ja))).toEqual([[BUTTON], [RELEASE]]);
    expect(text.checklist).toEqual(['points', 'facts', 'register']);
    expect(text.prepSeconds).toBe(60);
    const talk = await call('GET', `/text?id=${TALK}&level=3`);
    expect(readAloudTextSchema.parse(talk.body)).toMatchObject({
      facts: ['vi:dữ kiện'],
      checklist: ['vi:kết luận trước', 'vi:có ngày'],
      lines: [],
    });
    expect(JSON.stringify(talk.body)).not.toContain(RELEASE);
    expect((await call('GET', `/text?id=${TALK}&level=1`)).status).toBe(404);
    expect((await call('GET', '/text?id=x&level=4')).status).toBe(400);
  });
});

describe('level 1 – reading aloud', () => {
  it('scores the words heard, the speed against the model voice, and proposes weak sentences', async () => {
    const { read, call, attempt } = setup();
    const a = await read(`${BUTTON}リリースの上は変わりました`, { modelMs: 8000, longPauses: 2 });
    expect(a.speed).toBeCloseTo(0.8);
    expect(a.longPauses).toBe(2);
    expect(a.share).toBeGreaterThan(0.6);
    expect(a.share).toBeLessThan(1);
    expect(a.sentences[0]?.share).toBe(1);
    expect(a.proposals).toMatchObject([{ index: 1, correct: RELEASE, added: false }]);
    expect(a.proposals[0]?.recorded).toBe('リリースの上は変わりました');

    // S13: nothing is added until Long says so, and each sentence once
    const add = { index: 1, correct: RELEASE };
    expect(
      (await call('POST', `/attempts/${a.id}/phrases`, { index: 0, correct: 'x' })).status,
    ).toBe(404);
    expect((await call('POST', `/attempts/${a.id}/phrases`, add)).status).toBe(200);
    expect((await call('POST', `/attempts/${a.id}/phrases`, add)).status).toBe(409);

    const again = await attempt('/attempts', {
      textId: DOC,
      level: 1,
      transcript: BUTTON + RELEASE,
      durationMs: 9000,
    });
    expect(again.share).toBe(1);
    // no measured model voice: estimated from the length of the text
    expect(again.speed).toBeGreaterThan(0);
    const o = readAloudOverviewSchema.parse((await call('GET', '')).body);
    expect(o.levels[0]?.trend.map((p) => p.id)).toEqual([a.id, again.id]);
    expect(o.levels[0]?.texts.find((t) => t.id === DOC)?.last?.share).toBe(1);
    expect(o.levels[1]?.trend).toEqual([]);
  });

  it('the phrase joins the review queue with its origin', async () => {
    const { ctx, read, call } = setup();
    const a = await read(BUTTON);
    await call('POST', `/attempts/${a.id}/phrases`, { index: 1, correct: RELEASE });
    const [item] = ctx.user.select().from(userSchema.userItems).all();
    expect(item?.origin).toBe('read-aloud');
    expect(item?.data).toMatchObject({
      situation: 'Đọc to: Email',
      correct: RELEASE,
      aiSuggested: false,
    });
    expect(ctx.index.personalPhrases.get(item?.itemId ?? '')?.origin).toBe('read-aloud');
  });

  it('without recognition: no share, but the attempt and its speed are kept (S7.2)', async () => {
    const { read, call } = setup();
    const a = await read('');
    expect(a).toMatchObject({ share: null, status: 'done', sentences: [], proposals: [] });
    expect(a.speed).toBeGreaterThan(0);
    const text = readAloudTextSchema.parse((await call('GET', `/text?id=${DOC}&level=1`)).body);
    expect(text.history).toMatchObject([{ id: a.id, share: null, parts: [] }]);
    const o = readAloudOverviewSchema.parse((await call('GET', '')).body);
    expect(o.levels[0]?.trend).toEqual([]);
  });
});

const review = (ok: boolean[]): SpokenReview => ({
  summary_vi: 'vi:tóm tắt',
  points: ok.map((x) => ({ ok: x, note_vi: 'vi:ghi chú' })),
  issues: [],
  better: [{ original: 'リリース変わらない', suggestion_ja: RELEASE }],
  register_ok: true,
});

describe('levels 2–3 – explaining and presenting', () => {
  it('AI ticks the checklist; it gets text from content/ and the transcript only', async () => {
    let task: SpokenTask | null = null;
    const { provider, sent } = fakeAi({
      reviewSpoken: async (t) => {
        task = t;
        return { result: review([true, false]), usage: FAKE_USAGE };
      },
    });
    const { attempt, call } = setup(provider);
    const a = await attempt('/attempts', {
      textId: TALK,
      level: 3,
      transcript: 'リリース変わらない',
      durationMs: 60_000,
    });
    expect(a).toMatchObject({ status: 'done', share: 0.5, aiNotice: null });
    expect(a.checklist).toEqual([
      { text: 'vi:kết luận trước', ok: true },
      { text: 'vi:có ngày', ok: false },
    ]);
    expect(a.models).toEqual([RELEASE]);
    expect(task).toMatchObject({ kind: 'present', language: 'ja', facts: ['vi:dữ kiện'] });
    expect(sent.at(-1)).toBe('リリース変わらない');
    expect(a.proposals).toMatchObject([{ index: 0, correct: RELEASE, aiSuggested: true }]);
    expect(
      (await call('POST', `/attempts/${a.id}/phrases`, { index: 0, correct: RELEASE })).status,
    ).toBe(200);
    expect((await call('POST', `/attempts/${a.id}/self-grade`, { ok: [true, true] })).status).toBe(
      409,
    );
  });

  it('retelling to the team is in Vietnamese: other model answer, no sentence to add', async () => {
    let task: SpokenTask | null = null;
    const { provider } = fakeAi({
      reviewSpoken: async (t) => {
        task = t;
        return { result: review([true, true, true]), usage: FAKE_USAGE };
      },
    });
    const { attempt, call } = setup(provider);
    const body = { textId: DOC, level: 2, transcript: 'vi:lời giải thích', durationMs: null };
    expect((await call('POST', '/attempts', body)).status).toBe(400); // to whom?
    const a = await attempt('/attempts', { ...body, audience: 'team' });
    expect(a).toMatchObject({ share: 1, audience: 'team', proposals: [], models: ['vi:mẫu đoạn'] });
    expect(task).toMatchObject({ kind: 'retell', language: 'vi' });
    const toClient = await attempt('/attempts', { ...body, audience: 'client' });
    expect(toClient.models).toEqual([`${BUTTON}\n${RELEASE}`]);
  });

  it('AI off, failed or skipping a point: Long ticks the list himself', async () => {
    const off = setup();
    const body = { textId: TALK, level: 3, transcript: 'メモ', durationMs: 50_000 };
    const a = await off.attempt('/attempts', body);
    expect(a).toMatchObject({ status: 'self', share: null, aiNotice: 'disabled' });
    expect(a.models).toEqual([RELEASE]);
    expect((await off.call('POST', `/attempts/${a.id}/self-grade`, { ok: [true] })).status).toBe(
      400,
    );
    const graded = await off.attempt(`/attempts/${a.id}/self-grade`, { ok: [true, false] });
    expect(graded).toMatchObject({ status: 'done', share: 0.5 });
    expect(graded.checklist.map((c) => c.ok)).toEqual([true, false]);

    expect(await setup(fakeAi().provider).attempt('/attempts', body)).toMatchObject({
      status: 'self',
      aiNotice: 'error',
    });
    const short = fakeAi({
      reviewSpoken: async () => ({ result: review([true]), usage: FAKE_USAGE }),
    });
    expect(await setup(short.provider).attempt('/attempts', body)).toMatchObject({
      status: 'self',
      aiNotice: 'error',
    });
  });

  it('nothing recognized: no AI call, straight to the checklist', async () => {
    const { provider, sent } = fakeAi();
    const a = await setup(provider).attempt('/attempts', {
      textId: TALK,
      level: 3,
      transcript: ' ',
      durationMs: 50_000,
    });
    expect(a).toMatchObject({ status: 'self', aiNotice: null });
    expect(sent).toEqual([]);
  });
});

describe('recordings (S21, S11)', () => {
  it('keeps the parts of the newest attempts of each text; the scores stay', async () => {
    const { read, record, call, app, recordings } = setup();
    const ids: number[] = [];
    for (let i = 0; i < 4; i++) {
      const a = await read(BUTTON);
      ids.push(a.id);
      expect(await (await record(a.id, 1)).json()).toEqual({ stored: true });
      await record(a.id, 2);
    }
    expect(readdirSync(recordings).sort()).toEqual(ids.slice(1).map(String).sort());
    const text = readAloudTextSchema.parse((await call('GET', `/text?id=${DOC}&level=1`)).body);
    expect(text.history.map((h) => h.parts)).toEqual([[1, 2], [1, 2], [1, 2], []]);

    const res = await app.request(`/api/read-aloud/attempts/${ids[3]}/recording/2`);
    expect(res.headers.get('content-type')).toBe('audio/webm');
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([1, 2, 2]);
    expect((await call('GET', `/attempts/${ids[0]}/recording/1`)).status).toBe(404);

    // fewer kept → the older ones go at once; delete all
    expect(recordingsInfoSchema.parse((await call('GET', '/recordings')).body)).toEqual({
      attempts: 3,
      bytes: 18,
      kept: 3,
    });
    expect((await call('PUT', '/recordings', { kept: 1 })).body).toMatchObject({ attempts: 1 });
    expect((await call('DELETE', '/recordings')).body).toMatchObject({ attempts: 0, bytes: 0 });
    expect(readdirSync(recordings)).toEqual([]);
  });

  it('takes audio only, for an attempt that exists, and nothing when Long keeps none', async () => {
    const { read, record, call, recordings } = setup();
    const a = await read(BUTTON);
    expect((await record(a.id, 1, 'text/html')).status).toBe(415);
    expect((await record(999, 1)).status).toBe(404);
    expect((await record(a.id, 0)).status).toBe(400);
    await call('PUT', '/recordings', { kept: 0 });
    expect(await (await record(a.id, 1)).json()).toEqual({ stored: false });
    expect(existsSync(path.join(recordings, String(a.id)))).toBe(false);
    expect((await call('PUT', '/recordings', { kept: 11 })).status).toBe(400);
  });
});
