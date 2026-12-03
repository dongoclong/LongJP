/**
 * Progress of one item for the item and rule pages (business 11): FSRS state of its cards,
 * answer history, and the accuracy of a rule's items. Read-only.
 */
import { userSchema } from '@nihongo/db';
import type { CardType, ErrorType } from '@nihongo/shared';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { ratingFromValue } from './srs';

const HISTORY_LIMIT = 30;

export function itemCards(ctx: ServiceContext, itemId: string) {
  return ctx.user
    .select()
    .from(userSchema.cards)
    .where(eq(userSchema.cards.itemId, itemId))
    .orderBy(userSchema.cards.id)
    .all()
    .map((c) => ({
      id: c.id,
      cardType: c.cardType as CardType,
      due: c.due,
      stability: c.stability,
      reps: c.reps,
      lapses: c.lapses,
      state: c.state,
      suspended: c.suspended,
    }));
}

/** Latest answers to the cards of an item, newest first. */
export function itemHistory(ctx: ServiceContext, itemId: string, limit = HISTORY_LIMIT) {
  const cards = ctx.user
    .select({ id: userSchema.cards.id, cardType: userSchema.cards.cardType })
    .from(userSchema.cards)
    .where(eq(userSchema.cards.itemId, itemId))
    .all();
  if (cards.length === 0) return [];
  const typeOf = new Map(cards.map((c) => [c.id, c.cardType as CardType]));
  const logs = userSchema.reviewLogs;
  return ctx.user
    .select()
    .from(logs)
    .where(inArray(logs.cardId, [...typeOf.keys()]))
    .orderBy(desc(logs.id))
    .limit(limit)
    .all()
    .map((l) => ({
      id: l.id,
      cardId: l.cardId,
      cardType: typeOf.get(l.cardId) as CardType,
      mode: l.mode,
      answerText: l.answerText,
      result: l.result,
      errorType: (l.errorType ?? null) as ErrorType | null,
      rating: ratingFromValue(l.rating),
      overridden: l.overridden,
      reviewedAt: l.reviewedAt,
    }));
}

/** Answers that counted this rule (review_logs.rule_ids); "Tôi đúng" counts as correct. */
export function ruleAccuracy(ctx: ServiceContext, ruleId: string) {
  const logs = userSchema.reviewLogs;
  const inRule = sql`exists (select 1 from json_each(${logs.ruleIds}) where value = ${ruleId})`;
  const row = ctx.user
    .select({
      total: sql<number>`count(*)`,
      correct: sql<number>`coalesce(sum(case when ${logs.result} = 'correct' or ${logs.overridden} then 1 else 0 end), 0)`,
    })
    .from(logs)
    .where(and(inRule))
    .get();
  return { correct: Number(row?.correct ?? 0), total: Number(row?.total ?? 0) };
}
