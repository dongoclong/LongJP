/**
 * Gemini (Google AI Studio) for Vietnamese meaning drafts only (ADR 012): one generateContent call
 * over REST with a JSON response schema – no SDK. Only dictionary data is ever sent (specs.md S11).
 */
import { z } from 'zod';

export const GEMINI_DEFAULT_MODEL = 'gemini-flash-latest';
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Answer of one batch: Vietnamese meanings per numbered word. */
export const meaningsReplySchema = z.object({
  words: z.array(z.object({ n: z.number().int(), meaningsVi: z.array(z.string()) })),
});
export type MeaningsReply = z.infer<typeof meaningsReplySchema>;

/** Same shape as meaningsReplySchema, in Gemini's OpenAPI-subset schema. */
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    words: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          n: { type: 'INTEGER' },
          meaningsVi: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['n', 'meaningsVi'],
      },
    },
  },
  required: ['words'],
};

export function geminiRequest(system: string, prompt: string) {
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: RESPONSE_SCHEMA },
  };
}

const responseSchema = z.object({
  candidates: z
    .array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string() })) }) }))
    .optional(),
  usageMetadata: z
    .object({
      promptTokenCount: z.number().optional(),
      candidatesTokenCount: z.number().optional(),
    })
    .optional(),
});

export interface GeminiResult {
  reply: MeaningsReply | null;
  inputTokens: number;
  outputTokens: number;
}

/** Calls Gemini once. HTTP errors throw with Google's message (never the key). */
export async function geminiMeanings(options: {
  apiKey: string;
  model: string;
  system: string;
  prompt: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): Promise<GeminiResult> {
  const send = options.fetch ?? fetch;
  const res = await send(`${ENDPOINT}/${encodeURIComponent(options.model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': options.apiKey },
    body: JSON.stringify(geminiRequest(options.system, options.prompt)),
    signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(`Gemini ${res.status}: ${body?.error?.message ?? res.statusText}`);
  }
  const data = responseSchema.parse(await res.json());
  const text = data.candidates?.[0]?.content.parts.map((p) => p.text).join('') ?? '';
  let reply: MeaningsReply | null = null;
  try {
    const parsed = meaningsReplySchema.safeParse(JSON.parse(text));
    reply = parsed.success ? parsed.data : null;
  } catch {
    reply = null;
  }
  return {
    reply,
    inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
  };
}
