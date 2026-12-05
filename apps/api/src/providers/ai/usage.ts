/** Daily AI budget (specs.md S7.1, S12): ai_usage per study day; only counts go to the log. */
import { userSchema } from '@nihongo/db';
import { eq, sql } from 'drizzle-orm';
import type { ServiceContext } from '../../context';
import type { AiUsage } from './provider';

export function usedToday(ctx: ServiceContext): number {
  const today = ctx.studyDay(ctx.now());
  return (
    ctx.user
      .select({ requests: userSchema.aiUsage.requests })
      .from(userSchema.aiUsage)
      .where(eq(userSchema.aiUsage.date, today))
      .get()?.requests ?? 0
  );
}

/** Counted only once a reply arrived (a cancelled call does not count, S7.1). */
export function recordUsage(ctx: ServiceContext, usage: AiUsage): void {
  const today = ctx.studyDay(ctx.now());
  ctx.user
    .insert(userSchema.aiUsage)
    .values({
      date: today,
      requests: 1,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
    })
    .onConflictDoUpdate({
      target: userSchema.aiUsage.date,
      set: {
        requests: sql`${userSchema.aiUsage.requests} + 1`,
        inputTokens: sql`${userSchema.aiUsage.inputTokens} + ${usage.inputTokens}`,
        outputTokens: sql`${userSchema.aiUsage.outputTokens} + ${usage.outputTokens}`,
      },
    })
    .run();
  console.log(`ai: 1 request, ${usage.inputTokens} in / ${usage.outputTokens} out tokens`);
}
