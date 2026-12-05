/**
 * /api/ai – optional AI (specs.md S7.1, S11, S16). With AI off every call answers AI_DISABLED and
 * the rest of the app works the same. Text from work documents reaches the provider only after
 * redaction + Long's confirmation of the exact preview.
 */
import {
  type AiStatus,
  explainRequestSchema,
  type RedactResponse,
  type RedactTerms,
  redactRequestSchema,
  redactTermsSchema,
  type SentenceExplanation,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { Config } from '../config';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import type { AiProvider } from '../providers/ai/provider';
import { confirmPreview, createPreview, redact } from '../providers/ai/safe-text';
import { recordUsage, usedToday } from '../providers/ai/usage';
import { getSetting, setSetting } from '../services/settings';
import { parseJson } from '../validation';

const TERMS_KEY = 'redactTerms';

export function aiRoutes(
  ctx: ServiceContext,
  config: Pick<Config, 'AI_DAILY_LIMIT'>,
  provider: AiProvider | null,
) {
  const terms = () => getSetting<string[]>(ctx, TERMS_KEY) ?? [];
  const status = (): AiStatus => ({
    enabled: provider !== null,
    model: provider?.model ?? null,
    dailyLimit: config.AI_DAILY_LIMIT,
    usedToday: usedToday(ctx),
  });

  return (
    new Hono()
      .get('/status', (c) => c.json(status() satisfies AiStatus))
      .get('/redact-terms', (c) => c.json({ terms: terms() } satisfies RedactTerms))
      .put('/redact-terms', async (c) => {
        const body = await parseJson(c, redactTermsSchema);
        setSetting(ctx, TERMS_KEY, [...new Set(body.terms)]);
        return c.json({ terms: terms() } satisfies RedactTerms);
      })
      // step 1: hide personal data; nothing is sent yet
      .post('/redact', async (c) => {
        const { text } = await parseJson(c, redactRequestSchema);
        const r = redact(text, terms());
        return c.json({ previewId: createPreview(r), ...r } satisfies RedactResponse);
      })
      // step 2: Long confirmed the preview → only that text goes out
      .post('/explain', async (c) => {
        const { previewId } = await parseJson(c, explainRequestSchema);
        if (!provider) throw new AppError(409, 'AI_DISABLED', 'AI is off (AI_ENABLED=false)');
        if (usedToday(ctx) >= config.AI_DAILY_LIMIT) {
          throw new AppError(429, 'AI_LIMIT', 'No AI requests left today – back at 04:00');
        }
        const text = confirmPreview(previewId);
        if (!text) throw new AppError(404, 'AI_PREVIEW_EXPIRED', 'Preview expired – redact again');
        try {
          const { result, usage } = await provider.explainSentence(text);
          recordUsage(ctx, usage);
          return c.json(result satisfies SentenceExplanation);
        } catch (err) {
          // log the kind of failure only, never the prompt (S11)
          console.error('ai explain failed:', (err as Error).name);
          throw new AppError(502, 'AI_FAILED', 'The AI did not answer – try again later');
        }
      })
  );
}
