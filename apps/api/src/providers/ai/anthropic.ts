/**
 * AiProvider on the Claude API (@anthropic-ai/sdk). Model from AI_MODEL (default
 * claude-haiku-5-5, specs.md S16). One retry and AI_TIMEOUT_MS per attempt (S7.1); the reply is
 * parsed and validated with zod by the SDK – anything else counts as an error (S7.1).
 * Prompts are never logged (S11).
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { AiProvider } from './provider';
import { sentenceExplanationSchema } from './provider';

export const DEFAULT_AI_MODEL = 'claude-haiku-5-5';

const EXPLAIN_SYSTEM = [
  'You explain one Japanese sentence to a Vietnamese learner (JLPT N5–N3, a software engineer).',
  'Answer in Vietnamese. Give: a natural Vietnamese translation; the important words with',
  'reading (hiragana) and Vietnamese meaning; the grammar patterns used, each explained briefly;',
  'one line on the register (written/spoken, polite/casual) and where the sentence would be used.',
  'Parts in ［］ were hidden for privacy – treat them as placeholders and do not guess them.',
].join(' ');

export function createAnthropicProvider(options: {
  apiKey?: string;
  model?: string;
  timeoutMs: number;
}): AiProvider {
  const client = new Anthropic({
    ...(options.apiKey && { apiKey: options.apiKey }),
    timeout: options.timeoutMs,
    maxRetries: 1,
  });
  const model = options.model || DEFAULT_AI_MODEL;
  return {
    model,
    async explainSentence(sentence) {
      const response = await client.messages.parse({
        model,
        max_tokens: 4000,
        system: EXPLAIN_SYSTEM,
        messages: [{ role: 'user', content: sentence }],
        output_config: { format: zodOutputFormat(sentenceExplanationSchema) },
      });
      if (response.stop_reason === 'refusal' || !response.parsed_output) {
        throw new Error(`AI reply unusable (${response.stop_reason})`);
      }
      return {
        result: response.parsed_output,
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        },
      };
    },
  };
}
