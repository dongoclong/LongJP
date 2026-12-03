import {
  LEARNING_LIMITS,
  type SettingsResponse,
  updateSettingsRequestSchema,
} from '@nihongo/shared';
import { Hono } from 'hono';
import type { ServiceContext } from '../context';
import { openExtraCards } from '../services/cards';
import { getLearningSettings, setSetting } from '../services/settings';
import { syncItemProgress } from '../services/unlock';
import { parseJson } from '../validation';

function current(ctx: ServiceContext): SettingsResponse {
  const { newCardsPerDay, unlockStabilityDays } = getLearningSettings(ctx);
  return { newCardsPerDay, unlockStabilityDays, limits: LEARNING_LIMITS };
}

/** GET/PUT /api/settings – learning parameters of specs.md S12 (new cards/day, unlock threshold). */
export function settingsRoutes(ctx: ServiceContext) {
  return new Hono()
    .get('/', (c) => c.json(current(ctx)))
    .put('/', async (c) => {
      const body = await parseJson(c, updateSettingsRequestSchema);
      for (const [key, value] of Object.entries(body)) setSetting(ctx, key, value);
      // a lower threshold can unlock items now (one-way, S1.3); a higher limit lets waiting
      // extra cards open (S5.1)
      syncItemProgress(ctx);
      openExtraCards(ctx);
      return c.json(current(ctx));
    });
}
