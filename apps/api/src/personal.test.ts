/**
 * Personal Mining words (specs.md S8.3). The dictionary entry 9100001 is synthetic ("てすとご",
 * placeholder gloss) – not JMdict data; 晴れ / 学校 come from the fixture (content/_examples).
 */
import { userSchema } from '@nihongo/db';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { ContentIndex } from './services/content-index';
import { getItemDetail, getVocab } from './services/items';
import { completeLesson, nextLesson } from './services/lessons';
import { addMiningWord } from './services/personal';
import { questionsForCards } from './services/reviews';
import { onServerStart } from './services/startup';
import { createTestContext, EXAMPLE_CONTENT } from './test-support/fixture';

const FAKE = { entSeq: 9100001, form: 'てすとご', reading: 'てすとご' };
const FIXTURE = {
  ...EXAMPLE_CONTENT,
  dictEntries: [
    {
      entSeq: 9100001,
      kanji: [],
      kana: [{ text: 'てすとご', common: false }],
      senses: [{ pos: ['n'], glosses: ['en:placeholder'] }],
      common: false,
      jlptLevel: 'N2',
    },
  ],
};

function setup() {
  const ctx = createTestContext(FIXTURE);
  onServerStart(ctx);
  return ctx;
}

describe('Mining words become personal items (S8.3)', () => {
  it('a new word: available at once, head of the lesson queue, learnable like any word', () => {
    const ctx = setup();
    expect(addMiningWord(ctx, FAKE)).toBe('added');
    const next = nextLesson(ctx);
    expect(next.batch?.itemIds[0]).toBe('v:9100001');

    expect(getVocab(ctx, 'v:9100001')).toMatchObject({
      form: 'てすとご',
      readings: ['てすとご'],
      meaningsVi: null,
      meaningsEn: ['en:placeholder'],
    });
    const detail = getItemDetail(ctx, 'v:9100001');
    expect(detail).toMatchObject({
      type: 'vocab',
      jlptLevel: 'N2',
      tracks: ['brse'],
      status: 'available',
    });

    const done = completeLesson(ctx, ['v:9100001']);
    const questions = questionsForCards(ctx, done.cardIds);
    expect(questions.map((q) => q.cardType).sort()).toEqual([
      'listening-dictation',
      'vocab-meaning',
    ]);
    expect(questions.find((q) => q.cardType === 'listening-dictation')?.check.accepted).toEqual([
      'てすとご',
    ]);
    expect(addMiningWord(ctx, FAKE)).toBe('already-learning');
  });

  it('survives a restart: reloaded before orphaned cards are suspended', () => {
    const ctx = setup();
    addMiningWord(ctx, FAKE);
    completeLesson(ctx, ['v:9100001']);
    // restart: a fresh index from content.db, then the startup routine
    ctx.index = new ContentIndex(ctx.content);
    onServerStart(ctx);
    const cards = ctx.user
      .select()
      .from(userSchema.cards)
      .where(eq(userSchema.cards.itemId, 'v:9100001'))
      .all();
    expect(cards).toHaveLength(2);
    expect(cards.every((c) => !c.suspended)).toBe(true);
  });

  it('a word already in content.db only moves to the head of the queue (and is unlocked)', () => {
    const ctx = setup();
    // 晴れ requires 晴, not learned yet → locked
    expect(getItemDetail(ctx, 'v:9000001')?.status).toBe('locked');
    expect(addMiningWord(ctx, { entSeq: 9000001, form: '晴れ', reading: 'はれ' })).toBe('moved-up');
    expect(getItemDetail(ctx, 'v:9000001')?.status).toBe('available');
    expect(nextLesson(ctx).batch?.itemIds[0]).toBe('v:9000001');
    expect(ctx.index.isPersonal('v:9000001')).toBe(false);
  });
});
