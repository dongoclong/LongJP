/**
 * Words written only in kana are heard, not read (specs.md S5), and words spelled the same never
 * punish each other (S4.4). コーヒー comes from docs/test-cases, 一日 from specs.md S4.4.
 */
import { userSchema } from '@nihongo/db';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createTestContext, EXAMPLE_CONTENT, item, vocabRow } from '../test-support/fixture';
import { openExtraCards } from './cards';
import { getItemDetail } from './items';
import { completeLesson } from './lessons';
import { answerCard, dueReviews, questionsForCards } from './reviews';
import { CARD_STATE, newSrsState } from './srs';
import { onServerStart } from './startup';
import { solidItemIds, syncItemProgress } from './unlock';

const COFFEE = 'v:9000010';
const ONE_DAY = 'v:9000011';
const FIRST = 'v:9000012';

type Ctx = ReturnType<typeof createTestContext>;

function words(): Ctx {
  const ctx = createTestContext({
    ...EXAMPLE_CONTENT,
    items: [
      ...(EXAMPLE_CONTENT.items ?? []),
      item(COFFEE, 'vocab', '1-2-0010'),
      item(ONE_DAY, 'vocab', '1-2-0011'),
      item(FIRST, 'vocab', '1-2-0012'),
    ],
    vocab: [
      ...(EXAMPLE_CONTENT.vocab ?? []),
      vocabRow(COFFEE, 'コーヒー', 'コーヒー'),
      vocabRow(ONE_DAY, '一日', 'いちにち', { meaningsEn: ['en:one'] }),
      vocabRow(FIRST, '一日', 'ついたち', { meaningsEn: ['en:first'] }),
    ],
  });
  syncItemProgress(ctx);
  return ctx;
}

const cardsOf = (ctx: Ctx, itemId: string) =>
  ctx.user
    .select()
    .from(userSchema.cards)
    .where(eq(userSchema.cards.itemId, itemId))
    .all()
    .map((c) => ({ type: c.cardType, suspended: c.suspended }))
    .sort((a, b) => a.type.localeCompare(b.type));
const solidify = (ctx: Ctx, itemId: string) =>
  ctx.user
    .update(userSchema.cards)
    .set({ state: CARD_STATE.Review, stability: 30 })
    .where(eq(userSchema.cards.itemId, itemId))
    .run();
const question = (ctx: Ctx, cardId: string) =>
  dueReviews(ctx).questions.find((q) => q.cardId === cardId);

describe('words written only in kana (S5)', () => {
  it('are asked by ear, typed in kana, with the kana near-misses', () => {
    const ctx = words();
    completeLesson(ctx, [COFFEE]);
    expect(cardsOf(ctx, COFFEE).map((c) => c.type)).toEqual([
      'listening-dictation',
      'vocab-meaning',
    ]);
    const id = `${COFFEE}#listening-dictation`;
    expect(question(ctx, id)).toMatchObject({
      inputMode: 'kana',
      prompt: { text: '', audioText: 'コーヒー', sub: 'en:コーヒー' },
      check: { accepted: ['コーヒー'] },
    });
    expect(answerCard(ctx, id, { answer: 'こひー', mode: 'review' })).toMatchObject({
      result: 'near',
      errorType: 'long-vowel',
      graded: false,
    });
    expect(answerCard(ctx, id, { answer: 'こーひー', mode: 'review' }).result).toBe('correct');
  });

  it('the dictation is a core card; meaning → word opens once the word is solid', () => {
    const ctx = words();
    completeLesson(ctx, [COFFEE]);
    ctx.user
      .update(userSchema.cards)
      .set({ state: CARD_STATE.Review, stability: 30 })
      .where(eq(userSchema.cards.id, `${COFFEE}#vocab-meaning`))
      .run();
    expect(solidItemIds(ctx).has(COFFEE)).toBe(false);
    expect(openExtraCards(ctx)).toEqual([]);
    solidify(ctx, COFFEE);
    expect(openExtraCards(ctx)).toEqual([`${COFFEE}#vocab-recall`]);
    expect(question(ctx, `${COFFEE}#vocab-recall`)?.inputMode).toBe('kana');
  });

  it('a word learned before: its reading card rests, the dictation is added as a new card (S6)', () => {
    const ctx = words();
    const now = ctx.now();
    for (const cardType of ['vocab-reading', 'vocab-meaning'] as const) {
      ctx.user
        .insert(userSchema.cards)
        .values({
          id: `${COFFEE}#${cardType}`,
          itemId: COFFEE,
          cardType,
          ...newSrsState(now),
          createdAt: now.toISOString(),
        })
        .run();
    }
    const expected = [
      { type: 'listening-dictation', suspended: false },
      { type: 'vocab-meaning', suspended: false },
      { type: 'vocab-reading', suspended: true },
    ];
    onServerStart(ctx);
    expect(cardsOf(ctx, COFFEE)).toEqual(expected);
    onServerStart(ctx); // the next start changes nothing
    expect(cardsOf(ctx, COFFEE)).toEqual(expected);
  });

  it('words with kanji keep their reading card', () => {
    const ctx = words();
    completeLesson(ctx, ['v:9000003']);
    expect(cardsOf(ctx, 'v:9000003').map((c) => c.type)).toEqual([
      'vocab-meaning',
      'vocab-reading',
    ]);
  });
});

describe('words spelled the same (S4.4)', () => {
  it('the reading of the other word is not graded; the card says which word it asks', () => {
    const ctx = words();
    completeLesson(ctx, [FIRST]);
    const id = `${FIRST}#vocab-reading`;
    expect(question(ctx, id)).toMatchObject({
      prompt: { text: '一日', sub: 'en:first' },
      check: { accepted: ['ついたち'], otherValid: ['いちにち'] },
    });
    expect(answerCard(ctx, id, { answer: 'いちにち', mode: 'review' })).toMatchObject({
      result: 'other',
      hint: 'same-spelling',
      graded: false,
    });
    expect(answerCard(ctx, id, { answer: 'ついたち', mode: 'review' }).result).toBe('correct');
  });

  it('the meaning card shows the reading, and the voice reads the reading', () => {
    const ctx = words();
    completeLesson(ctx, [FIRST, 'v:9000003']);
    expect(question(ctx, `${FIRST}#vocab-meaning`)).toMatchObject({
      prompt: { text: '一日', sub: 'ついたち' },
      speech: 'ついたち',
    });
    // meaning → 一日 as well: the spelling alone would be read いちにち
    const recall = `${FIRST}#vocab-recall`;
    expect(questionsForCards(ctx, [recall])).toEqual([]);
    solidify(ctx, FIRST);
    expect(openExtraCards(ctx)).toEqual([`${FIRST}#vocab-writing`]);
    solidify(ctx, FIRST);
    expect(openExtraCards(ctx)).toContain(recall);
    expect(questionsForCards(ctx, [recall])[0]?.speech).toBe('ついたち');
    expect(getItemDetail(ctx, FIRST)?.vocab?.speech).toBe('ついたち');
    // 会議 has no twin: nothing extra
    const plain = question(ctx, 'v:9000003#vocab-meaning');
    expect([plain?.prompt, plain?.speech]).toEqual([{ text: '会議' }, undefined]);
    expect(getItemDetail(ctx, 'v:9000003')?.vocab?.speech).toBe('会議');
  });
});
