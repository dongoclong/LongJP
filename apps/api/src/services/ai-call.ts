/** One AI call for a piece of practice (specs.md S7.1): availability, the daily limit, failures. */
import type { AiNotice } from '@nihongo/shared';
import type { ServiceContext } from '../context';
import type { AiProvider, AiResult } from '../providers/ai/provider';
import { recordUsage, usedToday } from '../providers/ai/usage';

export interface PracticeAi {
  provider: AiProvider | null;
  dailyLimit: number;
}

export function aiState(
  ctx: ServiceContext,
  ai: PracticeAi,
): { mode: 'ai' | 'self'; notice: AiNotice | null } {
  if (!ai.provider) return { mode: 'self', notice: 'disabled' };
  if (usedToday(ctx) >= ai.dailyLimit) return { mode: 'self', notice: 'limit' };
  return { mode: 'ai', notice: null };
}

/** Runs one AI call; null (and the reason) when AI is unavailable or failed – never throws. */
export async function callAi<T>(
  ctx: ServiceContext,
  ai: PracticeAi,
  call: (p: AiProvider) => Promise<AiResult<T>>,
): Promise<{ result: T } | { notice: AiNotice }> {
  const state = aiState(ctx, ai);
  if (state.mode === 'self' || !ai.provider) return { notice: state.notice ?? 'disabled' };
  try {
    const { result, usage } = await call(ai.provider);
    recordUsage(ctx, usage);
    return { result };
  } catch (err) {
    // the kind of failure only, never the prompt or the answer (S11)
    console.error('ai practice failed:', (err as Error).name);
    return { notice: 'error' };
  }
}
