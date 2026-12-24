/**
 * Solid cards/items and unlocking – specs.md S1–S2 (golden: docs/test-cases/unlock.yaml).
 * Unlocking is one-way: a forgotten parent never locks a child again. Item status (S1.4) only
 * moves forward: locked → available → learning → learned.
 */
import { userSchema } from '@nihongo/db';
import { type CardType, type ItemStatus, isCoreCard } from '@nihongo/shared';
import { eq } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { getLearningSettings } from './settings';
import { CARD_STATE } from './srs';

export interface CardSolidity {
  state: number;
  stability: number;
}

/** S1.1 */
export const isCardSolid = (card: CardSolidity, thresholdDays: number): boolean =>
  card.state === CARD_STATE.Review && card.stability >= thresholdDays;

/** S1.2 – every core card solid; an item without core cards (not learned yet) is not solid. */
export function isItemSolid(
  cards: (CardSolidity & { cardType: CardType })[],
  thresholdDays: number,
  kanaWord = false,
): boolean {
  const core = cards.filter((c) => isCoreCard(c.cardType, kanaWord));
  return core.length > 0 && core.every((c) => isCardSolid(c, thresholdDays));
}

/** S1.3 – locked → available once every prerequisite is solid; nothing else changes here. */
export function unlockedStatus(
  status: ItemStatus,
  requires: string[],
  isSolid: (id: string) => boolean,
): ItemStatus {
  return status === 'locked' && requires.every(isSolid) ? 'available' : status;
}

/** S2 – a not-yet-learned child waits while a prerequisite is forgotten. */
export const isLessonDeferred = (
  status: ItemStatus,
  requires: string[],
  isSolid: (id: string) => boolean,
): boolean => status === 'available' && !requires.every(isSolid);

/** Items whose core cards are all solid right now (suspended cards are ignored). */
export function solidItemIds(ctx: ServiceContext, thresholdDays?: number): Set<string> {
  const threshold = thresholdDays ?? getLearningSettings(ctx).unlockStabilityDays;
  const byItem = new Map<string, (CardSolidity & { cardType: CardType })[]>();
  for (const c of ctx.user.select().from(userSchema.cards).all()) {
    if (c.suspended) continue;
    const list = byItem.get(c.itemId) ?? [];
    list.push(c);
    byItem.set(c.itemId, list);
  }
  const solid = new Set<string>();
  for (const [itemId, cards] of byItem) {
    if (isItemSolid(cards, threshold, ctx.index.kanaWords.has(itemId))) solid.add(itemId);
  }
  return solid;
}

export interface UnlockResult {
  unlocked: string[];
  learned: string[];
}

/**
 * Brings item_progress up to date (S1.3: after every answer and once at startup): creates rows
 * for new content, unlocks items whose prerequisites are solid, marks first-time solid items learned.
 */
export function syncItemProgress(ctx: ServiceContext): UnlockResult {
  const now = ctx.now().toISOString();
  const solid = solidItemIds(ctx);
  const isSolid = (id: string) => solid.has(id);
  const progress = new Map(
    ctx.user
      .select()
      .from(userSchema.itemProgress)
      .all()
      .map((p) => [p.itemId, p]),
  );
  const result: UnlockResult = { unlocked: [], learned: [] };

  ctx.user.transaction((tx) => {
    for (const item of ctx.index.learnableItems()) {
      const row = progress.get(item.id);
      const requires = ctx.index.gatingRequires(item.id);
      if (!row) {
        const status = unlockedStatus('locked', requires, isSolid);
        tx.insert(userSchema.itemProgress)
          .values({
            itemId: item.id,
            status,
            ...(status === 'available' && { unlockedAt: now, unlockedReason: 'auto' as const }),
          })
          .run();
        if (status === 'available') result.unlocked.push(item.id);
        continue;
      }
      const next = unlockedStatus(row.status, requires, isSolid);
      if (next !== row.status) {
        tx.update(userSchema.itemProgress)
          .set({ status: next, unlockedAt: now, unlockedReason: 'auto' })
          .where(eqId(item.id))
          .run();
        result.unlocked.push(item.id);
      } else if (row.status === 'learning' && isSolid(item.id)) {
        tx.update(userSchema.itemProgress)
          .set({ status: 'learned', learnedAt: now })
          .where(eqId(item.id))
          .run();
        result.learned.push(item.id);
      }
    }
  });
  return result;
}

const eqId = (id: string) => eq(userSchema.itemProgress.itemId, id);
