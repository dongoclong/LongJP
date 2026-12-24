/** Runs once when the server starts (specs.md S1.3, S6): content may have been rebuilt. */
import type { ServiceContext } from '../context';
import { openExtraCards } from './cards';
import { applyContentMigrations } from './content-migrations';
import { loadPersonalItems } from './personal';
import { syncSuspendedCards } from './reviews';
import { syncItemProgress } from './unlock';

export function onServerStart(ctx: ServiceContext) {
  // before anything reads cards: a renamed item would look orphaned and be suspended (S6)
  const migrated = applyContentMigrations(ctx);
  // personal Mining words first, or their cards would look orphaned and be suspended
  loadPersonalItems(ctx);
  const cards = syncSuspendedCards(ctx);
  const progress = syncItemProgress(ctx);
  const extra = openExtraCards(ctx);
  return { ...cards, ...progress, extraCards: extra, migrated };
}
