/**
 * AI (specs.md S7.1, S11, S16) with a fake provider that records what it was sent.
 * Proves that only the confirmed, redacted preview leaves the machine.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { userSchema } from '@nihongo/db';
import { aiStatusSchema, redactResponseSchema } from '@nihongo/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import type { AiProvider } from './providers/ai/provider';
import { redact } from './providers/ai/safe-text';
import { createTestContext, RULE_CONTENT } from './test-support/fixture';

// a line of content/_examples/passages.yaml + synthetic personal data
const SENTENCE = 'ロンさん、ログイン画面の作業はどうですか。';
const SECRET = `${SENTENCE} 担当: 田中商事 tanaka@example.com https://jira.example.com/T-1 090-1234-5678 見積 1250000円`;

function fakeProvider(fail = false) {
  const sent: string[] = [];
  const provider: AiProvider = {
    model: 'fake-model',
    async explainSentence(text) {
      sent.push(text);
      if (fail) throw new Error('timeout');
      return {
        result: { translationVi: 'vi', words: [], grammar: [], registerNote: 'note' },
        usage: { inputTokens: 10, outputTokens: 20 },
      };
    },
  };
  return { provider, sent };
}

function setup(ai: AiProvider | null, env: Record<string, string> = {}) {
  const ctx = createTestContext(RULE_CONTENT);
  const app = createApp(loadConfig(env), { services: ctx, ai });
  const call = async (method: string, p: string, body?: unknown) => {
    const res = await app.request(`/api/ai${p}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { ctx, call };
}

describe('redact (S11)', () => {
  it('hides e-mails, URLs, phone numbers, long numbers and the terms Long listed', () => {
    const r = redact(SECRET, ['田中商事']);
    expect(r.text).toBe(
      `${SENTENCE} 担当: ［伏字］ ［メール］ ［URL］ ［電話番号］ 見積 ［数字］円`,
    );
    expect(r.hidden).toEqual([
      { kind: 'term', count: 1 },
      { kind: 'email', count: 1 },
      { kind: 'url', count: 1 },
      { kind: 'phone', count: 1 },
      { kind: 'number', count: 1 },
    ]);
  });
});

describe('/api/ai', () => {
  it('AI off: status says so, explain refuses, redaction still works', async () => {
    const { call } = setup(null);
    expect(aiStatusSchema.parse((await call('GET', '/status')).body)).toEqual({
      enabled: false,
      model: null,
      dailyLimit: 50,
      usedToday: 0,
    });
    const preview = redactResponseSchema.parse(
      (await call('POST', '/redact', { text: SENTENCE })).body,
    );
    const res = await call('POST', '/explain', { previewId: preview.previewId });
    expect(res).toMatchObject({ status: 409, body: { error: { code: 'AI_DISABLED' } } });
  });

  it('only the confirmed preview is sent – nothing secret, once – and usage is counted', async () => {
    const { provider, sent } = fakeProvider();
    const { ctx, call } = setup(provider);
    await call('PUT', '/redact-terms', { terms: ['田中商事'] });
    const preview = redactResponseSchema.parse(
      (await call('POST', '/redact', { text: SECRET })).body,
    );
    expect(sent).toEqual([]); // nothing left on redact

    const res = await call('POST', '/explain', { previewId: preview.previewId });
    expect(res).toMatchObject({ status: 200, body: { translationVi: 'vi' } });
    expect(sent).toEqual([preview.text]);
    for (const secret of [
      '田中商事',
      'tanaka@example.com',
      'jira.example.com',
      '090-1234-5678',
      '1250000',
    ]) {
      expect(sent[0]).not.toContain(secret);
    }
    // a preview is used once
    expect((await call('POST', '/explain', { previewId: preview.previewId })).body).toMatchObject({
      error: { code: 'AI_PREVIEW_EXPIRED' },
    });
    expect(ctx.user.select().from(userSchema.aiUsage).all()).toMatchObject([
      { requests: 1, inputTokens: 10, outputTokens: 20 },
    ]);
  });

  it('daily limit, and a failed call does not count', async () => {
    const failing = fakeProvider(true);
    const a = setup(failing.provider, { AI_DAILY_LIMIT: '1' });
    const p1 = redactResponseSchema.parse(
      (await a.call('POST', '/redact', { text: SENTENCE })).body,
    );
    expect((await a.call('POST', '/explain', { previewId: p1.previewId })).body).toMatchObject({
      error: { code: 'AI_FAILED' },
    });
    expect((await a.call('GET', '/status')).body).toMatchObject({ usedToday: 0 });

    const ok = fakeProvider();
    const b = setup(ok.provider, { AI_DAILY_LIMIT: '1' });
    for (const expected of [200, 429]) {
      const p = redactResponseSchema.parse(
        (await b.call('POST', '/redact', { text: SENTENCE })).body,
      );
      expect((await b.call('POST', '/explain', { previewId: p.previewId })).status).toBe(expected);
    }
  });

  it('providers/ai never imports the Mining module (S11)', () => {
    const dir = fileURLToPath(new URL('./providers/ai', import.meta.url));
    for (const file of readdirSync(dir)) {
      const source = readFileSync(path.join(dir, file), 'utf8');
      expect(source, file).not.toMatch(/from ['"][^'"]*mining[^'"]*['"]/i);
    }
  });
});
