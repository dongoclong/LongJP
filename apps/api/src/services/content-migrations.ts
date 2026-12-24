/**
 * ID changes of the content (content/migrations/*.yaml, specs.md S6), applied once to user.db at
 * server start: the progress, cards and history of the old ID move to the new one. When Long
 * already has the new item too, the two are merged – a card type both have keeps the one reviewed
 * last, and no answer history is lost.
 */
import { contentSchema, userSchema } from '@nihongo/db';
import type { ItemStatus } from '@nihongo/shared';
import { asc, eq } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { cardId } from './cards';
import { getSetting, setSetting } from './settings';

export const APPLIED_KEY = 'applied_content_migrations';

type Tx = Parameters<Parameters<ServiceContext['user']['transaction']>[0]>[0];
type Progress = typeof userSchema.itemProgress.$inferSelect;

const STATUS_ORDER: ItemStatus[] = ['locked', 'available', 'learning', 'learned'];
const earliest = (a: string | null, b: string | null) => (a && b ? (a < b ? a : b) : (a ?? b));

function mergedProgress(from: Progress, to: Progress | undefined): Omit<Progress, 'itemId'> {
  const { itemId: _, ...old } = from;
  if (!to) return old;
  const ahead = STATUS_ORDER.indexOf(from.status) > STATUS_ORDER.indexOf(to.status) ? from : to;
  return {
    status: ahead.status,
    unlockedAt: earliest(from.unlockedAt, to.unlockedAt),
    unlockedReason: ahead.unlockedReason,
    learnedAt: earliest(from.learnedAt, to.learnedAt),
  };
}

function moveItem(tx: Tx, from: string, to: string): void {
  const {
    itemProgress,
    cards,
    reviewLogs,
    testAnswers,
    shadowingLogs,
    userItems,
    cultureReads,
    readAloudAttempts,
  } = userSchema;

  const progress = (id: string) =>
    tx.select().from(itemProgress).where(eq(itemProgress.itemId, id)).get();
  const old = progress(from);
  if (old) {
    const next = mergedProgress(old, progress(to));
    tx.insert(itemProgress)
      .values({ itemId: to, ...next })
      .onConflictDoUpdate({ target: itemProgress.itemId, set: next })
      .run();
    tx.delete(itemProgress).where(eq(itemProgress.itemId, from)).run();
  }

  for (const card of tx.select().from(cards).where(eq(cards.itemId, from)).all()) {
    const id = cardId(to, card.cardType);
    const other = tx.select().from(cards).where(eq(cards.id, id)).get();
    if (other && (other.lastReview ?? '') >= (card.lastReview ?? '')) {
      tx.delete(cards).where(eq(cards.id, card.id)).run();
    } else {
      if (other) tx.delete(cards).where(eq(cards.id, id)).run();
      tx.update(cards).set({ id, itemId: to }).where(eq(cards.id, card.id)).run();
    }
    tx.update(reviewLogs).set({ cardId: id }).where(eq(reviewLogs.cardId, card.id)).run();
  }

  tx.update(testAnswers).set({ itemId: to }).where(eq(testAnswers.itemId, from)).run();
  const read = tx.select().from(cultureReads).where(eq(cultureReads.storyId, from)).get();
  if (read) {
    tx.insert(cultureReads)
      .values({ ...read, storyId: to })
      .onConflictDoNothing()
      .run();
    tx.delete(cultureReads).where(eq(cultureReads.storyId, from)).run();
  }
  tx.update(readAloudAttempts)
    .set({ passageId: to })
    .where(eq(readAloudAttempts.passageId, from))
    .run();
  tx.update(shadowingLogs).set({ itemId: to }).where(eq(shadowingLogs.itemId, from)).run();
  const personal = (id: string) =>
    tx.select().from(userItems).where(eq(userItems.itemId, id)).get();
  if (personal(from)) {
    if (personal(to)) tx.delete(userItems).where(eq(userItems.itemId, from)).run();
    else tx.update(userItems).set({ itemId: to }).where(eq(userItems.itemId, from)).run();
  }
}

/** Applies the migrations this user.db has not seen, oldest first. Returns their IDs. */
export function applyContentMigrations(ctx: ServiceContext): string[] {
  const applied = getSetting<string[]>(ctx, APPLIED_KEY) ?? [];
  const { contentMigrations } = contentSchema;
  const byId = new Map<string, { fromId: string; toId: string }[]>();
  for (const row of ctx.content
    .select()
    .from(contentMigrations)
    .orderBy(asc(contentMigrations.migrationId), asc(contentMigrations.fromId))
    .all()) {
    if (applied.includes(row.migrationId)) continue;
    byId.set(row.migrationId, [...(byId.get(row.migrationId) ?? []), row]);
  }
  if (byId.size === 0) return [];
  ctx.user.transaction((tx) => {
    for (const pairs of byId.values()) for (const p of pairs) moveItem(tx, p.fromId, p.toId);
    setSetting({ ...ctx, user: tx as unknown as ServiceContext['user'] }, APPLIED_KEY, [
      ...applied,
      ...byId.keys(),
    ]);
  });
  return [...byId.keys()];
}
