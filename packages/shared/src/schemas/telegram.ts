/** Telegram notifications and bot settings – business.md §8.1c, specs.md S12, S15, S15.1. */
import { z } from 'zod';

/** Proactive kinds in priority order (S15). */
export const PROACTIVE_KINDS = [
  'streak_warning',
  'morning',
  'milestone',
  'test_result',
  'tip',
] as const;
export type ProactiveKind = (typeof PROACTIVE_KINDS)[number];

export const TELEGRAM_DEFAULTS = {
  morningTime: '07:30',
  /** S15: the streak reminder time (fixed). */
  streakWarningTime: '21:00',
  /** S15: a morning message may still go out late until this time (machine switched on late). */
  morningUntil: '12:00',
  /** S15: at most this many proactive messages per study day (0–3 in Settings). */
  maxPerDay: 3,
  botSessionSize: 20,
} as const;
export const BOT_SESSION_LIMITS = { min: 5, max: 50 } as const;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:MM');
const kinds = z.object(
  Object.fromEntries(PROACTIVE_KINDS.map((k) => [k, z.boolean()])) as Record<
    ProactiveKind,
    z.ZodBoolean
  >,
);

export const telegramSettingsSchema = z.object({
  /** From the server's .env (TELEGRAM_ENABLED) – read only here. */
  enabled: z.boolean(),
  morningTime: time,
  maxPerDay: z.number().int().min(0).max(3),
  kinds,
  botSessionSize: z.number().int().min(BOT_SESSION_LIMITS.min).max(BOT_SESSION_LIMITS.max),
});
export type TelegramSettings = z.infer<typeof telegramSettingsSchema>;

export const updateTelegramSettingsRequestSchema = telegramSettingsSchema
  .omit({ enabled: true })
  .extend({ kinds: kinds.partial() })
  .partial()
  .strict();
export type UpdateTelegramSettingsRequest = z.infer<typeof updateTelegramSettingsRequestSchema>;
