import { userSchema } from '@nihongo/db';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { AppError } from '../errors';
import {
  type ContentFixture,
  createTestContext,
  EXAMPLE_CONTENT,
  item,
  vocabRow,
} from '../test-support/fixture';
import { cardId, newCardQuota, openExtraCards, pendingExtraCards } from './cards';
import { completeLesson, lessonQueue, nextLesson, unlockManually } from './lessons';
import { setSetting } from './settings';
import { CARD_STATE } from './srs';
import { syncItemProgress } from './unlock';

type Ctx = ReturnType<typeof createTestContext>;
const DAY = 24 * 60 * 60 * 1000;

function makeSolid(ctx: Ctx, itemId: string, stability = 10, state: number = CARD_STATE.Review) {
  ctx.user
    .update(userSchema.cards)
    .set({ state, stability })
    .where(eq(userSchema.cards.itemId, itemId))
    .run();
}

const status = (ctx: Ctx, id: string) =>
  ctx.user
    .select()
    .from(userSchema.itemProgress)
    .where(eq(userSchema.itemProgress.itemId, id))
    .get()?.status;

const errorCode = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof AppError ? e.code : String(e);
  }
  return null;
};

describe('lesson batches (S5.2)', () => {
  it('a "no tip" batch is consecutive items of one type; completing creates core cards', () => {
    const ctx = createTestContext();
    const next = nextLesson(ctx);
    expect(next.batch).toEqual({ ruleId: null, itemIds: ['k:晴', 'k:学'], newCards: 4 });
    expect(next.available).toBe(3);

    const done = completeLesson(ctx, next.batch?.itemIds ?? []);
    expect(done.cardIds).toEqual([
      'k:晴#kanji-reading',
      'k:晴#kanji-meaning',
      'k:学#kanji-reading',
      'k:学#kanji-meaning',
    ]);
    expect(done.quota).toEqual({ limit: 30, used: 4, remaining: 26 });
    expect(status(ctx, 'k:晴')).toBe('learning');

    // words that need the kanji stay locked; the kana-free word without requires is next
    expect(nextLesson(ctx).batch?.itemIds).toEqual(['v:9000003']);
  });

  it('completing twice is harmless; locked or unknown items are refused', () => {
    const ctx = createTestContext();
    syncItemProgress(ctx);
    completeLesson(ctx, ['k:晴']);
    expect(completeLesson(ctx, ['k:晴']).cardIds).toEqual([]);
    expect(errorCode(() => completeLesson(ctx, ['v:9000001']))).toBe('ITEM_LOCKED');
    expect(errorCode(() => completeLesson(ctx, ['k:無']))).toBe('ITEM_NOT_FOUND');
  });

  it('teaches the rule first, then only that rule’s items (never padded)', () => {
    const fixture: ContentFixture = {
      ...EXAMPLE_CONTENT,
      items: [
        ...(EXAMPLE_CONTENT.items ?? []),
        item('r:han-viet-nh-to-ei', 'rule', '0-0-000001', { source: 'own' }),
      ],
      rules: [
        {
          itemId: 'r:han-viet-nh-to-ei',
          ruleType: 'han-viet-on',
          title: 'Hán Việt tận cùng -nh → âm On tận cùng イ',
          explanationVi: 'Kanji có âm Hán Việt tận cùng bằng -nh thường có âm On tận cùng bằng イ',
          examples: [{ item: 'k:晴', note: 'tình → セイ' }],
          exceptions: [],
          question: {
            promptVi: 'Hán Việt tận cùng -nh, âm On thường tận cùng bằng gì?',
            input: 'kana',
            accepted: ['い'],
          },
          fileOrder: 0,
        },
      ],
      ruleItems: [
        { ruleId: 'r:han-viet-nh-to-ei', itemId: 'k:晴', note: 'tình → セイ', role: 'example' },
      ],
    };
    const ctx = createTestContext(fixture);
    const first = nextLesson(ctx).batch;
    expect(first).toEqual({
      ruleId: 'r:han-viet-nh-to-ei',
      itemIds: ['r:han-viet-nh-to-ei', 'k:晴'],
      newCards: 3,
    });
    completeLesson(ctx, first?.itemIds ?? []);
    expect(nextLesson(ctx).batch?.itemIds).toEqual(['k:学']);
  });
});

describe('new-card limit per study day (S5.1)', () => {
  it('cuts the first batch to fit, then waits for the next study day', () => {
    const ctx = createTestContext();
    setSetting(ctx, 'newCardsPerDay', 3);
    const first = nextLesson(ctx);
    expect(first.batch?.itemIds).toEqual(['k:晴']);
    completeLesson(ctx, ['k:晴']);

    const blocked = nextLesson(ctx);
    expect(blocked).toMatchObject({ batch: null, reason: 'quota' });
    expect(errorCode(() => completeLesson(ctx, ['k:学']))).toBe('NEW_CARD_LIMIT');

    ctx.clock.advance(DAY);
    expect(newCardQuota(ctx).used).toBe(0);
    expect(nextLesson(ctx).batch?.itemIds).toEqual(['k:学']);
  });

  it('limit 0 means no lessons', () => {
    const ctx = createTestContext();
    setSetting(ctx, 'newCardsPerDay', 0);
    expect(nextLesson(ctx)).toMatchObject({ batch: null, reason: 'quota' });
  });
});

describe('forgotten prerequisite (S2)', () => {
  it('defers a not-yet-learned child while its kanji is forgotten, unless nothing else is left', () => {
    const ctx = createTestContext();
    completeLesson(ctx, nextLesson(ctx).batch?.itemIds ?? []);
    makeSolid(ctx, 'k:晴');
    makeSolid(ctx, 'k:学');
    syncItemProgress(ctx);
    expect(lessonQueue(ctx)).toEqual(['v:9000001', 'v:9000002', 'v:9000003']);

    makeSolid(ctx, 'k:晴', 2, CARD_STATE.Relearning);
    expect(lessonQueue(ctx)).toEqual(['v:9000002', 'v:9000003']);
    expect(status(ctx, 'v:9000001')).toBe('available');

    completeLesson(ctx, ['v:9000002', 'v:9000003']);
    expect(lessonQueue(ctx)).toEqual(['v:9000001']);
  });
});

describe('extra cards open step by step (S5)', () => {
  it('vocab-writing once the word is solid, then recall + dictation; a kana word goes straight to recall', () => {
    const fixture: ContentFixture = {
      ...EXAMPLE_CONTENT,
      items: [...(EXAMPLE_CONTENT.items ?? []), item('v:9000004', 'vocab', '1-2-0004')],
      vocab: [...(EXAMPLE_CONTENT.vocab ?? []), vocabRow('v:9000004', 'はれ', 'はれ')],
    };
    const ctx = createTestContext(fixture);
    syncItemProgress(ctx);
    completeLesson(ctx, ['v:9000003', 'v:9000004']);
    makeSolid(ctx, 'v:9000003');
    makeSolid(ctx, 'v:9000004');

    expect(pendingExtraCards(ctx)).toEqual([
      { itemId: 'v:9000003', cardType: 'vocab-writing' },
      { itemId: 'v:9000004', cardType: 'vocab-recall' },
    ]);
    expect(openExtraCards(ctx)).toEqual([
      cardId('v:9000003', 'vocab-writing'),
      cardId('v:9000004', 'vocab-recall'),
    ]);

    makeSolid(ctx, 'v:9000003');
    expect(openExtraCards(ctx)).toEqual([
      cardId('v:9000003', 'vocab-recall'),
      cardId('v:9000003', 'listening-dictation'),
    ]);
  });

  it('waits when the quota is used up', () => {
    const ctx = createTestContext();
    setSetting(ctx, 'newCardsPerDay', 2);
    syncItemProgress(ctx);
    completeLesson(ctx, ['v:9000003']);
    makeSolid(ctx, 'v:9000003');
    expect(openExtraCards(ctx)).toEqual([]);
    ctx.clock.advance(DAY);
    expect(openExtraCards(ctx)).toHaveLength(1);
  });
});

describe('manual unlock (S1.3)', () => {
  it('locked → available with reason manual; does not touch other statuses', () => {
    const ctx = createTestContext();
    unlockManually(ctx, 'v:9000001');
    const row = ctx.user
      .select()
      .from(userSchema.itemProgress)
      .where(eq(userSchema.itemProgress.itemId, 'v:9000001'))
      .get();
    expect(row).toMatchObject({ status: 'available', unlockedReason: 'manual' });
    completeLesson(ctx, ['k:晴']);
    unlockManually(ctx, 'k:晴');
    expect(status(ctx, 'k:晴')).toBe('learning');
  });
});
