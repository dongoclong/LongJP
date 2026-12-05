/** Key/value settings in user.db; learning parameters fall back to specs.md S12 defaults. */
import { userSchema } from '@nihongo/db';
import { LEARNING_DEFAULTS, LEARNING_LIMITS, type LearningSettings } from '@nihongo/shared';
import { eq } from 'drizzle-orm';
import type { ServiceContext } from '../context';

export function getSetting<T>(ctx: ServiceContext, key: string): T | undefined {
  const row = ctx.user
    .select()
    .from(userSchema.settings)
    .where(eq(userSchema.settings.key, key))
    .get();
  return row?.value as T | undefined;
}

export function setSetting(ctx: ServiceContext, key: string, value: unknown): void {
  ctx.user
    .insert(userSchema.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: userSchema.settings.key, set: { value } })
    .run();
}

export function deleteSetting(ctx: ServiceContext, key: string): void {
  ctx.user.delete(userSchema.settings).where(eq(userSchema.settings.key, key)).run();
}

const clamp = (value: number, { min, max }: { min: number; max: number }) =>
  Math.min(max, Math.max(min, value));

export function getLearningSettings(ctx: ServiceContext): LearningSettings {
  const read = (key: keyof LearningSettings) => {
    const value = getSetting<unknown>(ctx, key);
    return typeof value === 'number' && Number.isFinite(value) ? value : LEARNING_DEFAULTS[key];
  };
  return {
    unlockStabilityDays: clamp(read('unlockStabilityDays'), LEARNING_LIMITS.unlockStabilityDays),
    newCardsPerDay: clamp(read('newCardsPerDay'), LEARNING_LIMITS.newCardsPerDay),
    lessonBatchSize: LEARNING_DEFAULTS.lessonBatchSize,
  };
}
