/** Telegram settings in user.db (specs.md S12, S15.1); defaults from TELEGRAM_DEFAULTS. */
import {
  BOT_SESSION_LIMITS,
  PROACTIVE_KINDS,
  type ProactiveKind,
  TELEGRAM_DEFAULTS,
  type TelegramSettings,
  type UpdateTelegramSettingsRequest,
} from '@nihongo/shared';
import type { ServiceContext } from '../context';
import { getSetting, setSetting } from './settings';

const KEY = 'telegram';
/** Kept under its own key – the bot reads it on every /review. */
const SESSION_KEY = 'botSessionSize';

type Stored = Partial<Omit<TelegramSettings, 'enabled' | 'botSessionSize'>>;

export function getTelegramSettings(ctx: ServiceContext, enabled: boolean): TelegramSettings {
  const s = getSetting<Stored>(ctx, KEY) ?? {};
  const size = getSetting<number>(ctx, SESSION_KEY);
  return {
    enabled,
    morningTime: s.morningTime ?? TELEGRAM_DEFAULTS.morningTime,
    maxPerDay: s.maxPerDay ?? TELEGRAM_DEFAULTS.maxPerDay,
    kinds: Object.fromEntries(PROACTIVE_KINDS.map((k) => [k, s.kinds?.[k] ?? true])) as Record<
      ProactiveKind,
      boolean
    >,
    botSessionSize:
      typeof size === 'number'
        ? Math.min(BOT_SESSION_LIMITS.max, Math.max(BOT_SESSION_LIMITS.min, Math.round(size)))
        : TELEGRAM_DEFAULTS.botSessionSize,
  };
}

export function updateTelegramSettings(
  ctx: ServiceContext,
  body: UpdateTelegramSettingsRequest,
): void {
  const current = getTelegramSettings(ctx, false);
  const { botSessionSize, ...rest } = body;
  setSetting(ctx, KEY, {
    morningTime: rest.morningTime ?? current.morningTime,
    maxPerDay: rest.maxPerDay ?? current.maxPerDay,
    kinds: { ...current.kinds, ...rest.kinds },
  });
  if (botSessionSize !== undefined) setSetting(ctx, SESSION_KEY, botSessionSize);
}
