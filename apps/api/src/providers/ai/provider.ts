/** AiProvider (architecture.md §7): only SafeText goes in, zod-checked JSON comes out (S7.1, S11). */
import { type SentenceExplanation, sentenceExplanationSchema } from '@nihongo/shared';
import type { SafeText } from './safe-text';

export type { SentenceExplanation };
export { sentenceExplanationSchema };

export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiProvider {
  readonly model: string;
  /** A Japanese sentence explained for a Vietnamese learner (Mining, after redaction). */
  explainSentence(sentence: SafeText): Promise<{ result: SentenceExplanation; usage: AiUsage }>;
}
