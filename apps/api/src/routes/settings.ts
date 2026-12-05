import {
  LEARNING_LIMITS,
  type SettingsResponse,
  type TelegramSettings,
  updateSettingsRequestSchema,
  updateTelegramSettingsRequestSchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { openExtraCards } from '../services/cards';
import { getLearningSettings, setSetting } from '../services/settings';
import { getTelegramSettings, updateTelegramSettings } from '../services/telegram-settings';
import { syncItemProgress } from '../services/unlock';
import { parseJson } from '../validation';

function current(ctx: ServiceContext): SettingsResponse {
  const { newCardsPerDay, unlockStabilityDays } = getLearningSettings(ctx);
  return { newCardsPerDay, unlockStabilityDays, limits: LEARNING_LIMITS };
}

/** GET/PUT /api/settings – learning parameters of specs.md S12 (new cards/day, unlock threshold). */
export function settingsRoutes(ctx: ServiceContext, telegramEnabled = false) {
  return (
    new Hono()
      // Telegram notifications + bot (specs.md S15.1); `enabled` comes from .env
      .get('/telegram', (c) =>
        c.json(getTelegramSettings(ctx, telegramEnabled) satisfies TelegramSettings),
      )
      .put('/telegram', async (c) => {
        updateTelegramSettings(ctx, await parseJson(c, updateTelegramSettingsRequestSchema));
        return c.json(getTelegramSettings(ctx, telegramEnabled) satisfies TelegramSettings);
      })
      .get('/', (c) => c.json(current(ctx)))
      .put('/', async (c) => {
        const body = await parseJson(c, updateSettingsRequestSchema);
        for (const [key, value] of Object.entries(body)) setSetting(ctx, key, value);
        // a lower threshold can unlock items now (one-way, S1.3); a higher limit lets waiting
        // extra cards open (S5.1)
        syncItemProgress(ctx);
        openExtraCards(ctx);
        return c.json(current(ctx));
      })
  );
}
