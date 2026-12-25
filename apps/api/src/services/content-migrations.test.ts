import { userSchema } from '@nihongo/db';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import type { ServiceContext } from '../context';
import { createTestContext, EXAMPLE_CONTENT } from '../test-support/fixture';
import { APPLIED_KEY, applyContentMigrations } from './content-migrations';
import { getSetting } from './settings';
import { newSrsState } from './srs';
import { onServerStart } from './startup';

const OLD = 'v:8000001'; // an ID that is gone from content.db
const NEW = 'v:9000003';

const context = () =>
  createTestContext({
    ...EXAMPLE_CONTENT,
    contentMigrations: [{ migration_id: '20261224-test', from_id: OLD, to_id: NEW }],
  });

function giveCard(ctx: ServiceContext, itemId: string, lastReview: string, stability: number) {
  const cardType = 'vocab-meaning' as const;
  ctx.user
    .insert(userSchema.cards)
    .values({
      id: `${itemId}#${cardType}`,
      itemId,
      cardType,
      ...newSrsState(ctx.now()),
      state: 2,
      stability,
      lastReview,
    })
    .run();
  ctx.user
    .insert(userSchema.reviewLogs)
    .values({
      cardId: `${itemId}#${cardType}`,
      mode: 'review',
      answerText: 'x',
      result: 'correct',
      ruleIds: [],
      rating: 3,
      reviewedAt: lastReview,
      studyDay: lastReview.slice(0, 10),
    })
    .run();
}

function giveProgress(ctx: ServiceContext, itemId: string, status: 'available' | 'learned') {
  ctx.user.insert(userSchema.itemProgress).values({ itemId, status }).run();
}

const cardsOf = (ctx: ServiceContext, id: string) =>
  ctx.user.select().from(userSchema.cards).where(eq(userSchema.cards.itemId, id)).all();
const logs = (ctx: ServiceContext) => ctx.user.select().from(userSchema.reviewLogs).all();
const progress = (ctx: ServiceContext, id: string) =>
  ctx.user
    .select()
    .from(userSchema.itemProgress)
    .where(eq(userSchema.itemProgress.itemId, id))
    .get();

describe('content migrations (specs.md S6)', () => {
  it('moves progress, cards and history to the new ID, once', () => {
    const ctx = context();
    giveProgress(ctx, OLD, 'learned');
    giveCard(ctx, OLD, '2026-12-01T00:00:00.000Z', 9);

    expect(applyContentMigrations(ctx)).toEqual(['20261224-test']);
    expect(progress(ctx, OLD)).toBeUndefined();
    expect(progress(ctx, NEW)?.status).toBe('learned');
    expect(cardsOf(ctx, OLD)).toEqual([]);
    expect(cardsOf(ctx, NEW)).toMatchObject([{ id: `${NEW}#vocab-meaning`, stability: 9 }]);
    expect(logs(ctx).map((l) => l.cardId)).toEqual([`${NEW}#vocab-meaning`]);
    expect(getSetting(ctx, APPLIED_KEY)).toEqual(['20261224-test']);

    expect(applyContentMigrations(ctx)).toEqual([]);
  });

  it('merges into an item already learned: the card reviewed last wins, all history stays', () => {
    const ctx = context();
    giveProgress(ctx, OLD, 'learned');
    giveProgress(ctx, NEW, 'available');
    giveCard(ctx, OLD, '2026-12-01T00:00:00.000Z', 9);
    giveCard(ctx, NEW, '2026-12-05T00:00:00.000Z', 4);

    applyContentMigrations(ctx);
    expect(progress(ctx, NEW)?.status).toBe('learned');
    expect(cardsOf(ctx, NEW)).toMatchObject([{ stability: 4 }]);
    expect(logs(ctx)).toHaveLength(2);
    expect(new Set(logs(ctx).map((l) => l.cardId))).toEqual(new Set([`${NEW}#vocab-meaning`]));
  });

  it('runs before the server suspends cards of unknown items', () => {
    const ctx = context();
    giveProgress(ctx, OLD, 'learned');
    giveCard(ctx, OLD, '2026-12-01T00:00:00.000Z', 9);
    const start = onServerStart(ctx);
    expect(start.migrated).toEqual(['20261224-test']);
    expect(start.suspended).toEqual([]);
    expect(cardsOf(ctx, NEW).some((c) => c.stability === 9 && !c.suspended)).toBe(true);
  });
});
