/**
 * Cards per item – specs.md S5. Core cards are created when a lesson is completed; extra cards
 * open one step at a time (S5): vocab-writing once the word is solid, vocab-recall and
 * listening-dictation once vocab-writing is solid, grammar-contrast once the grammar is solid and
 * has a contrastWith question. A word written only in kana is heard instead of read: its dictation
 * is a core card, vocab-recall opens once it is solid. Every new card counts against the daily new-card limit (S5.1).
 */
import { userSchema } from '@nihongo/db';
import type { CardType } from '@nihongo/shared';
import { gte } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { getGrammar, getRule, getVocab } from './items';
import { getLearningSettings } from './settings';
import { newSrsState } from './srs';
import { isCardSolid, solidItemIds } from './unlock';

export const cardId = (itemId: string, cardType: CardType) => `${itemId}#${cardType}`;

const KANJI = /\p{Script=Han}/u;

/** Core cards of an item (S5 table); only types the content can actually ask. */
export function coreCardTypes(ctx: ServiceContext, itemId: string): CardType[] {
  const item = ctx.index.items.get(itemId);
  switch (item?.type) {
    case 'radical':
      return ['radical-meaning'];
    case 'kanji':
      return ['kanji-reading', 'kanji-meaning'];
    case 'vocab':
      return ctx.index.kanaWords.has(itemId)
        ? ['listening-dictation', 'vocab-meaning']
        : ['vocab-reading', 'vocab-meaning'];
    case 'grammar':
      return (getGrammar(ctx, itemId)?.questions.length ?? 0) > 0 ? ['grammar-cloze'] : [];
    case 'phrase':
      return ['phrase-recall'];
    case 'rule':
      return getRule(ctx, itemId)?.question ? ['rule-question'] : [];
    case 'culture':
      return ['culture-quiz'];
    default:
      return [];
  }
}

/** A card this item no longer has: the reading of a word written in kana (S5). */
export const isRetiredCard = (
  ctx: ServiceContext,
  card: { itemId: string; cardType: CardType },
): boolean => card.cardType === 'vocab-reading' && ctx.index.kanaWords.has(card.itemId);

export interface Quota {
  limit: number;
  used: number;
  remaining: number;
}

/** New cards created during the current study day (S5.1 counts cards, not items). */
export function newCardQuota(ctx: ServiceContext): Quota {
  const now = ctx.now();
  const today = ctx.studyDay(now);
  // A study day is at most ~25 hours long; look back 2 days and compare study days exactly.
  const since = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const used = ctx.user
    .select({ createdAt: userSchema.cards.createdAt })
    .from(userSchema.cards)
    .where(gte(userSchema.cards.createdAt, since))
    .all()
    .filter((c) => ctx.studyDay(new Date(c.createdAt)) === today).length;
  const limit = getLearningSettings(ctx).newCardsPerDay;
  return { limit, used, remaining: Math.max(0, limit - used) };
}

type Tx = Parameters<Parameters<ServiceContext['user']['transaction']>[0]>[0];

/** Inserts New cards (due now); existing ones are left alone. Returns the IDs created. */
export function insertCards(
  db: Tx | ServiceContext['user'],
  ctx: ServiceContext,
  itemId: string,
  types: CardType[],
): string[] {
  const now = ctx.now();
  const created: string[] = [];
  for (const cardType of types) {
    const id = cardId(itemId, cardType);
    const result = db
      .insert(userSchema.cards)
      .values({ id, itemId, cardType, ...newSrsState(now), createdAt: now.toISOString() })
      .onConflictDoNothing()
      .run();
    if (result.changes > 0) created.push(id);
  }
  return created;
}

/** Extra cards that are due to open now (S5), in a stable order. */
export function pendingExtraCards(ctx: ServiceContext): { itemId: string; cardType: CardType }[] {
  const threshold = getLearningSettings(ctx).unlockStabilityDays;
  const solid = solidItemIds(ctx, threshold);
  const cards = ctx.user.select().from(userSchema.cards).all();
  const have = new Set(cards.map((c) => c.id));
  const out: { itemId: string; cardType: CardType }[] = [];
  const want = (itemId: string, cardType: CardType) => {
    if (!have.has(cardId(itemId, cardType))) out.push({ itemId, cardType });
  };
  const items = [...new Set(cards.filter((c) => !c.suspended).map((c) => c.itemId))].sort();
  for (const itemId of items) {
    if (!ctx.index.isLearnable(itemId)) continue;
    const type = ctx.index.items.get(itemId)?.type;
    if (type === 'vocab' && ctx.index.kanaWords.has(itemId)) {
      // missing on words learned before they were asked by ear (S6)
      if (!have.has(cardId(itemId, 'listening-dictation'))) want(itemId, 'listening-dictation');
      else if (solid.has(itemId)) want(itemId, 'vocab-recall');
    } else if (type === 'vocab' && solid.has(itemId)) {
      // 表記 only makes sense for words written with kanji
      const vocab = getVocab(ctx, itemId);
      if (!vocab || !KANJI.test(vocab.form)) continue;
      want(itemId, 'vocab-writing');
      const writing = cards.find((c) => c.id === cardId(itemId, 'vocab-writing'));
      if (writing && !writing.suspended && isCardSolid(writing, threshold)) {
        want(itemId, 'vocab-recall');
        want(itemId, 'listening-dictation');
      }
    }
    if (type === 'grammar' && solid.has(itemId)) {
      if (getGrammar(ctx, itemId)?.questions.some((q) => q.contrastWith)) {
        want(itemId, 'grammar-contrast');
      }
    }
  }
  return out;
}

/** Opens pending extra cards while the daily quota allows; the rest wait for another day (S5.1). */
export function openExtraCards(ctx: ServiceContext): string[] {
  const pending = pendingExtraCards(ctx);
  let remaining = newCardQuota(ctx).remaining;
  const created: string[] = [];
  ctx.user.transaction((tx) => {
    for (const p of pending) {
      if (remaining <= 0) break;
      const ids = insertCards(tx, ctx, p.itemId, [p.cardType]);
      remaining -= ids.length;
      created.push(...ids);
    }
  });
  return created;
}
