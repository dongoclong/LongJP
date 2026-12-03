import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { userSchema } from '@nihongo/db';
import { CARD_TYPES, type CardType, type ItemStatus } from '@nihongo/shared';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { createTestContext } from '../test-support/fixture';
import { CARD_STATE, newSrsState } from './srs';
import {
  isCardSolid,
  isItemSolid,
  isLessonDeferred,
  solidItemIds,
  syncItemProgress,
  unlockedStatus,
} from './unlock';

const GOLDEN = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../docs/test-cases/unlock.yaml',
);
const THRESHOLD = 7; // the file header: UNLOCK_STABILITY_DAYS = 7

type StateName = keyof typeof CARD_STATE;
interface GoldenCase {
  name: string;
  card?: { state: StateName; stability: number };
  solid?: boolean;
  cards?: { type: CardType; core: boolean; state: StateName; stability: number }[];
  itemSolid?: boolean;
  child?: { id: string; requires: string[]; status: ItemStatus };
  parentsSolid?: Record<string, boolean>;
  expectChildStatus?: ItemStatus;
  expectLessonDeferred?: boolean;
}

describe('docs/test-cases/unlock.yaml', () => {
  const cases = parse(readFileSync(GOLDEN, 'utf8')) as GoldenCase[];
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    if (c.card) {
      const card = { state: CARD_STATE[c.card.state], stability: c.card.stability };
      expect(isCardSolid(card, THRESHOLD)).toBe(c.solid);
    }
    if (c.cards) {
      for (const card of c.cards) expect(CARD_TYPES[card.type].core).toBe(card.core);
      const cards = c.cards.map((x) => ({
        cardType: x.type,
        state: CARD_STATE[x.state],
        stability: x.stability,
      }));
      expect(isItemSolid(cards, THRESHOLD)).toBe(c.itemSolid);
    }
    if (c.child) {
      const isSolid = (id: string) => c.parentsSolid?.[id] === true;
      expect(unlockedStatus(c.child.status, c.child.requires, isSolid)).toBe(c.expectChildStatus);
      if (c.expectLessonDeferred !== undefined) {
        expect(isLessonDeferred(c.child.status, c.child.requires, isSolid)).toBe(
          c.expectLessonDeferred,
        );
      }
    }
  });
});

describe('syncItemProgress', () => {
  const status = (ctx: ReturnType<typeof createTestContext>, id: string) =>
    ctx.user
      .select()
      .from(userSchema.itemProgress)
      .where(eq(userSchema.itemProgress.itemId, id))
      .get()?.status;

  /** Gives an item its two core cards in the given FSRS state. */
  function giveCards(
    ctx: ReturnType<typeof createTestContext>,
    itemId: string,
    types: CardType[],
    state: number,
    stability: number,
  ) {
    for (const cardType of types) {
      ctx.user
        .insert(userSchema.cards)
        .values({
          id: `${itemId}#${cardType}`,
          itemId,
          cardType,
          ...newSrsState(ctx.now()),
          state,
          stability,
        })
        .onConflictDoUpdate({ target: userSchema.cards.id, set: { state, stability } })
        .run();
    }
  }

  it('creates progress rows: no requires → available, otherwise locked', () => {
    const ctx = createTestContext();
    const result = syncItemProgress(ctx);
    expect(result.unlocked.sort()).toEqual(['k:学', 'k:晴', 'v:9000003']);
    expect(status(ctx, 'v:9000001')).toBe('locked');
  });

  it('unlocks a word once its kanji is solid, marks the kanji learned, never re-locks', () => {
    const ctx = createTestContext();
    syncItemProgress(ctx);
    ctx.user
      .update(userSchema.itemProgress)
      .set({ status: 'learning' })
      .where(eq(userSchema.itemProgress.itemId, 'k:晴'))
      .run();
    giveCards(ctx, 'k:晴', ['kanji-reading', 'kanji-meaning'], CARD_STATE.Review, 8);

    const result = syncItemProgress(ctx);
    expect(result).toEqual({ unlocked: ['v:9000001'], learned: ['k:晴'] });
    expect(solidItemIds(ctx)).toEqual(new Set(['k:晴']));

    // forgotten: the kanji relearns – the word stays available, the kanji stays learned
    giveCards(ctx, 'k:晴', ['kanji-reading'], CARD_STATE.Relearning, 2);
    expect(syncItemProgress(ctx)).toEqual({ unlocked: [], learned: [] });
    expect(status(ctx, 'v:9000001')).toBe('available');
    expect(status(ctx, 'k:晴')).toBe('learned');
  });

  it('suspended cards do not count', () => {
    const ctx = createTestContext();
    giveCards(ctx, 'k:晴', ['kanji-reading', 'kanji-meaning'], CARD_STATE.Review, 8);
    ctx.user.update(userSchema.cards).set({ suspended: true }).run();
    expect(solidItemIds(ctx).size).toBe(0);
  });
});
