/** Runs once when the server starts (specs.md S1.3, S6): content may have been rebuilt. */
import type { ServiceContext } from '../context';
import { openExtraCards } from './cards';
import { syncSuspendedCards } from './reviews';
import { syncItemProgress } from './unlock';

export function onServerStart(ctx: ServiceContext) {
  const cards = syncSuspendedCards(ctx);
  const progress = syncItemProgress(ctx);
  const extra = openExtraCards(ctx);
  return { ...cards, ...progress, extraCards: extra };
}
