import { userSchema } from '@nihongo/db';
import { asc, eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { AppError } from '../errors';
import { createTestContext, EXAMPLE_CONTENT, item } from '../test-support/fixture';
import { completeLesson } from './lessons';
import {
  answerCard,
  dueReviews,
  overrideReview,
  separateSiblings,
  syncSuspendedCards,
} from './reviews';
import { CARD_STATE } from './srs';
import { syncItemProgress } from './unlock';

type Ctx = ReturnType<typeof createTestContext>;

function learned(ctx: Ctx, ids: string[]) {
  syncItemProgress(ctx);
  completeLesson(ctx, ids);
}

const logs = (ctx: Ctx) =>
  ctx.user.select().from(userSchema.reviewLogs).orderBy(asc(userSchema.reviewLogs.id)).all();
const card = (ctx: Ctx, id: string) =>
  ctx.user.select().from(userSchema.cards).where(eq(userSchema.cards.id, id)).get();
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof AppError ? e.code : String(e);
  }
  return null;
};

describe('due queue', () => {
  it('builds questions; cards of one item are kept apart', () => {
    const ctx = createTestContext();
    learned(ctx, ['k:晴', 'k:学']);
    const due = dueReviews(ctx);
    expect(due.total).toBe(4);
    expect(due.questions.map((q) => q.itemId)).toEqual(['k:学', 'k:晴', 'k:学', 'k:晴']);
    const reading = due.questions.find((q) => q.cardId === 'k:晴#kanji-reading');
    expect(reading).toMatchObject({
      inputMode: 'kana',
      prompt: { text: '晴', asking: 'on' },
      check: { accepted: ['セイ'], otherValid: ['はれる', 'はれ'] },
    });
    expect(due.questions.find((q) => q.cardId === 'k:晴#kanji-meaning')).toMatchObject({
      inputMode: 'vi',
      check: { accepted: ['trời nắng', 'quang đãng', 'trong'] },
    });
  });

  it('separateSiblings keeps order otherwise', () => {
    const list = ['a', 'a', 'b', 'c'].map((itemId, i) => ({ itemId, i }));
    expect(separateSiblings(list).map((x) => x.i)).toEqual([0, 2, 1, 3]);
  });

  it('separateSiblings takes an item first when it holds more than half of the cards', () => {
    const list = ['r', 'k', 'k'].map((itemId, i) => ({ itemId, i }));
    expect(separateSiblings(list).map((x) => x.itemId)).toEqual(['k', 'r', 'k']);
  });

  it('a word without a reviewed Vietnamese meaning is asked as English multiple choice (S5.3)', () => {
    const ctx = createTestContext();
    learned(ctx, ['v:9000003']);
    const q = dueReviews(ctx).questions.find((x) => x.cardId === 'v:9000003#vocab-meaning');
    expect(q?.inputMode).toBe('choice');
    expect(q?.choices?.sort()).toEqual(['en:会議', 'en:学校', 'en:晴れ']);
    expect(
      answerCard(ctx, 'v:9000003#vocab-meaning', { answer: 'en:会議', mode: 'review' }).result,
    ).toBe('correct');
  });
});

describe('answering (S4.2)', () => {
  it('correct → Good, one log row with every field', () => {
    const ctx = createTestContext();
    learned(ctx, ['k:晴']);
    const before = card(ctx, 'k:晴#kanji-reading');
    ctx.clock.advance(5_000);
    const out = answerCard(ctx, 'k:晴#kanji-reading', {
      answer: 'sei',
      mode: 'lesson',
      durationMs: 4200,
    });
    expect(out).toMatchObject({
      result: 'correct',
      graded: true,
      rating: 'Good',
      accepted: ['セイ'],
    });
    const [log] = logs(ctx);
    expect(log).toMatchObject({
      id: out.logId,
      cardId: 'k:晴#kanji-reading',
      mode: 'lesson',
      answerText: 'sei',
      result: 'correct',
      errorType: null,
      ruleIds: [],
      rating: 3,
      overridden: false,
      durationMs: 4200,
      reviewedAt: '2026-12-01T03:00:05.000Z',
      studyDay: '2026-12-01',
    });
    expect(log?.cardBefore).toMatchObject({ state: CARD_STATE.New, reps: 0, due: before?.due });
    expect(card(ctx, 'k:晴#kanji-reading')?.reps).toBe(1);
  });

  it('near → retry without saving; right on the retry → Hard, logged as near with its error type', () => {
    const ctx = createTestContext();
    learned(ctx, ['k:晴']);
    const first = answerCard(ctx, 'k:晴#kanji-reading', { answer: 'zei', mode: 'review' });
    expect(first).toMatchObject({
      result: 'near',
      errorType: 'extra-dakuten',
      graded: false,
      retry: true,
    });
    expect(logs(ctx)).toHaveLength(0);

    const retry = answerCard(ctx, 'k:晴#kanji-reading', {
      answer: 'sei',
      firstAttempt: 'zei',
      mode: 'review',
    });
    expect(retry).toMatchObject({ result: 'correct', rating: 'Hard', errorType: 'extra-dakuten' });
    expect(logs(ctx)[0]).toMatchObject({ result: 'near', errorType: 'extra-dakuten', rating: 2 });
  });

  it('near then wrong → Again', () => {
    const ctx = createTestContext();
    learned(ctx, ['k:晴']);
    const out = answerCard(ctx, 'k:晴#kanji-reading', {
      answer: 'あめ',
      firstAttempt: 'zei',
      mode: 'review',
    });
    expect(out).toMatchObject({ result: 'wrong', rating: 'Again' });
  });

  it('other is never graded or logged; a fake retry is refused', () => {
    const ctx = createTestContext();
    learned(ctx, ['k:晴']);
    expect(answerCard(ctx, 'k:晴#kanji-reading', { answer: 'はれ', mode: 'review' })).toMatchObject(
      {
        result: 'other',
        graded: false,
      },
    );
    expect(logs(ctx)).toHaveLength(0);
    expect(
      code(() =>
        answerCard(ctx, 'k:晴#kanji-reading', {
          answer: 'sei',
          firstAttempt: 'sei',
          mode: 'review',
        }),
      ),
    ).toBe('INVALID_RETRY');
  });

  it('practice logs but leaves FSRS alone', () => {
    const ctx = createTestContext();
    learned(ctx, ['k:晴']);
    const before = card(ctx, 'k:晴#kanji-reading');
    answerCard(ctx, 'k:晴#kanji-reading', { answer: 'sei', mode: 'practice' });
    expect(card(ctx, 'k:晴#kanji-reading')).toEqual(before);
    expect(logs(ctx)[0]?.mode).toBe('practice');
  });

  it('a wrong answer on a word shows its prerequisite kanji when that kanji is not solid (S2)', () => {
    const ctx = createTestContext();
    learned(ctx, ['k:晴']);
    syncItemProgress(ctx);
    // learn ahead so the word has cards while the kanji is still weak
    ctx.user
      .update(userSchema.itemProgress)
      .set({ status: 'available' })
      .where(eq(userSchema.itemProgress.itemId, 'v:9000001'))
      .run();
    completeLesson(ctx, ['v:9000001']);
    const out = answerCard(ctx, 'v:9000001#vocab-reading', { answer: 'あめ', mode: 'review' });
    expect(out.foundations).toEqual(['k:晴']);
  });

  it('unknown card → 404', () => {
    const ctx = createTestContext();
    expect(code(() => answerCard(ctx, 'k:晴#kanji-reading', { answer: 'x', mode: 'review' }))).toBe(
      'REVIEW_CARD_NOT_FOUND',
    );
  });
});

describe('"Tôi đúng" override', () => {
  it('re-grades the latest wrong answer as Good from the saved state', () => {
    const ctx = createTestContext();
    learned(ctx, ['k:晴']);
    const wrong = answerCard(ctx, 'k:晴#kanji-meaning', { answer: 'mưa', mode: 'review' });
    expect(wrong.rating).toBe('Again');

    const other = createTestContext();
    learned(other, ['k:晴']);
    const good = answerCard(other, 'k:晴#kanji-meaning', { answer: 'trời nắng', mode: 'review' });

    const out = overrideReview(ctx, wrong.logId ?? 0);
    expect(out.nextDue).toBe(good.nextDue);
    expect(logs(ctx)[0]).toMatchObject({ overridden: true, answerText: 'mưa', result: 'wrong' });
    expect(code(() => overrideReview(ctx, wrong.logId ?? 0))).toBe('OVERRIDE_NOT_ALLOWED');
  });

  it('only the latest answer of a card', () => {
    const ctx = createTestContext();
    learned(ctx, ['k:晴']);
    const a = answerCard(ctx, 'k:晴#kanji-meaning', { answer: 'mưa', mode: 'review' });
    answerCard(ctx, 'k:晴#kanji-meaning', { answer: 'mưa', mode: 'review' });
    expect(code(() => overrideReview(ctx, a.logId ?? 0))).toBe('OVERRIDE_NOT_LATEST');
    expect(code(() => overrideReview(ctx, 999))).toBe('REVIEW_LOG_NOT_FOUND');
  });
});

describe('deprecated or missing items (S6)', () => {
  it('their cards are suspended and leave the queue', () => {
    const before = createTestContext();
    learned(before, ['k:晴', 'k:学']);
    const cards = before.user.select().from(userSchema.cards).all();

    // the next content build deprecates 学
    const ctx = createTestContext({
      ...EXAMPLE_CONTENT,
      items: (EXAMPLE_CONTENT.items ?? []).map((i) =>
        i.id === 'k:学' ? item('k:学', 'kanji', String(i.sortKey), { deprecated: true }) : i,
      ),
    });
    for (const c of cards) ctx.user.insert(userSchema.cards).values(c).run();
    expect(syncSuspendedCards(ctx).suspended.sort()).toEqual([
      'k:学#kanji-meaning',
      'k:学#kanji-reading',
    ]);
    expect(dueReviews(ctx).questions.every((q) => q.itemId === 'k:晴')).toBe(true);
    expect(
      code(() => answerCard(ctx, 'k:学#kanji-reading', { answer: 'gaku', mode: 'review' })),
    ).toBe('REVIEW_CARD_SUSPENDED');
  });
});
