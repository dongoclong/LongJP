/**
 * Nhật → Việt translation in Luyện viết (specs.md S18 G3) through the HTTP API, with a fake AI.
 * Content = TRANSLATE_JA_CONTENT (placeholders for the Vietnamese).
 */
import {
  type AiGrade,
  writingAttemptSchema,
  writingNextResponseSchema,
  writingSummarySchema,
} from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import type { AiProvider, WritingTask } from './providers/ai/provider';
import { FAKE_USAGE, fakeAi } from './test-support/fake-ai';
import { createTestContext, TRANSLATE_JA_CONTENT } from './test-support/fixture';

const ANSWER = 'vi:bản dịch của Long';

function setup(ai: AiProvider | null) {
  const ctx = createTestContext(TRANSLATE_JA_CONTENT);
  const app = createApp(loadConfig({}), { services: ctx, ai });
  const call = async (method: string, p: string, body?: unknown) => {
    const res = await app.request(`/api/writing${p}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as unknown };
  };
  const attempt = async (method: string, p: string, body?: unknown) => {
    const r = await call(method, p, body);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    return writingAttemptSchema.parse(r.body);
  };
  return { ctx, call, attempt };
}

describe('Nhật → Việt (S18 G3)', () => {
  it('has its own kind in the summary; the next one shows the Japanese, not the answers', async () => {
    const { call } = setup(null);
    const summary = writingSummarySchema.parse((await call('GET', '/summary')).body);
    expect(summary.kinds.find((k) => k.kind === 'translate-ja')).toMatchObject({
      due: 0,
      fresh: 2,
      needsAi: 0,
    });
    const next = writingNextResponseSchema.parse(
      (await call('GET', '/next?kind=translate-ja')).body,
    );
    expect(next.exercise).toMatchObject({
      id: 'x:tatoeba-ja:1',
      kind: 'translate-ja',
      sourceJa: 'リリースの日は変わりません。',
    });
    expect(JSON.stringify(next)).not.toContain('vi:mẫu');
  });

  it('AI off: every model translation and the terms, then a self-grade', async () => {
    const { attempt } = setup(null);
    const a = await attempt('POST', '/answer', {
      exerciseId: 'x:example-translate-ja',
      answer: ANSWER,
    });
    expect(a).toMatchObject({
      mode: 'self',
      aiNotice: 'disabled',
      modelAnswers: ['vi:mẫu đoạn'],
      terms: [{ ja: 'リリース', vi: 'vi:thuật ngữ' }],
    });
    const graded = await attempt('POST', `/attempts/${a.attemptId}/self-grade`, {
      selfRating: 'good',
    });
    expect(graded.rating).toBe('Good');
  });

  it('AI on: the task carries the Japanese text and the terms; near → retry without the answer', async () => {
    const tasks: WritingTask[] = [];
    const near: AiGrade = {
      verdict: 'near',
      issues: [{ type: 'terminology', text_vi: 'vi:một thuật ngữ sai' }],
      suggestion_ja: 'vi:bản sửa',
      register_ok: true,
    };
    const { provider } = fakeAi({
      gradeWriting: async (task) => {
        tasks.push(task);
        return {
          result: tasks.length === 1 ? near : { ...near, verdict: 'correct', issues: [] },
          usage: FAKE_USAGE,
        };
      },
    });
    const { attempt } = setup(provider);
    const first = await attempt('POST', '/answer', {
      exerciseId: 'x:example-translate-ja',
      answer: ANSWER,
    });
    expect(tasks[0]).toMatchObject({
      kind: 'translate-ja',
      sourceJa: 'ボタンの場所は、ログインボタンの下でお願いします。\nリリースの日は変わりません。',
      terms: [{ ja: 'リリース', vi: 'vi:thuật ngữ' }],
    });
    expect(first).toMatchObject({ status: 'retry', modelAnswers: [], terms: [] });
    expect(first.grade?.suggestion_ja).toBe('');

    const second = await attempt('POST', `/attempts/${first.attemptId}/retry`, {
      answer: `${ANSWER} (sửa)`,
    });
    expect(second).toMatchObject({ status: 'done', rating: 'Hard', modelAnswers: ['vi:mẫu đoạn'] });
  });
});
