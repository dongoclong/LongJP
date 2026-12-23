import { describe, expect, it, vi } from 'vitest';
import { geminiMeanings, geminiRequest } from './gemini';

const reply = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('geminiMeanings (ADR 012)', () => {
  it('sends the key in a header and the prompt with a JSON schema; reads the answer and usage', async () => {
    const send = reply({
      candidates: [
        { content: { parts: [{ text: '{"words":[{"n":1,"meaningsVi":["vi:a","vi:b"]}]}' }] } },
      ],
      usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 30 },
    });
    const result = await geminiMeanings({
      apiKey: 'test-key',
      model: 'gemini-flash-latest',
      system: 'sys',
      prompt: '1. x',
      fetch: send,
    });
    expect(result).toEqual({
      reply: { words: [{ n: 1, meaningsVi: ['vi:a', 'vi:b'] }] },
      inputTokens: 120,
      outputTokens: 30,
    });
    const [url, init] = vi.mocked(send).mock.calls[0] ?? [];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent',
    );
    expect(String(url)).not.toContain('test-key');
    expect(init?.headers).toMatchObject({ 'x-goog-api-key': 'test-key' });
    expect(JSON.parse(String(init?.body))).toEqual(geminiRequest('sys', '1. x'));
  });

  it('an answer that is not the expected JSON gives no reply (words count as missing)', async () => {
    const send = reply({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] });
    const result = await geminiMeanings({
      apiKey: 'k',
      model: 'm',
      system: 's',
      prompt: 'p',
      fetch: send,
    });
    expect(result.reply).toBeNull();
  });

  it('HTTP errors throw with Google’s message', async () => {
    const send = reply({ error: { message: 'API key not valid' } }, 400);
    await expect(
      geminiMeanings({ apiKey: 'k', model: 'm', system: 's', prompt: 'p', fetch: send }),
    ).rejects.toThrow('Gemini 400: API key not valid');
  });
});
