/**
 * Review queue and answers – specs.md S4.2 (grading order, near/other), architecture.md §4.5, §6.
 *
 * Answer flow (stateless – the client sends the first attempt with its retry):
 *   other → not graded, nothing logged, type again;
 *   near  → not graded yet: `retry: true` + errorType; the retry carries `firstAttempt`;
 *   then  → one review_logs row with the FSRS state before the answer, card rescheduled
 *           (practice mode logs but never touches FSRS), unlock check and extra cards (S1.3, S5).
 */
import { userSchema } from '@nihongo/db';
import {
  type CardType,
  type CheckResult,
  checkAnswer,
  finalRating,
  type RatingName,
} from '@nihongo/shared';
import { and, asc, desc, eq, inArray, lte } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { openExtraCards } from './cards';
import { getRule } from './items';
import { buildQuestion, type CardRef, checkContextFor, type Question } from './questions';
import { ratingValue, type SrsState, schedule } from './srs';
import { solidItemIds, syncItemProgress } from './unlock';

export type ReviewMode = 'lesson' | 'review' | 'practice';
type CardRow = typeof userSchema.cards.$inferSelect;

const srsOf = (c: CardRow): SrsState => ({
  due: c.due,
  stability: c.stability,
  difficulty: c.difficulty,
  elapsedDays: c.elapsedDays,
  scheduledDays: c.scheduledDays,
  learningSteps: c.learningSteps,
  reps: c.reps,
  lapses: c.lapses,
  state: c.state,
  lastReview: c.lastReview,
});

const refOf = (c: CardRow): CardRef => ({
  id: c.id,
  itemId: c.itemId,
  cardType: c.cardType as CardType,
  reps: c.reps,
});

/** Same-item cards are never next to each other when another card can go in between. */
export function separateSiblings<T extends { itemId: string }>(cards: T[]): T[] {
  const rest = [...cards];
  const out: T[] = [];
  while (rest.length > 0) {
    const last = out.at(-1)?.itemId;
    // An item holding more than half of the rest must go now, or two of its cards meet later.
    const counts = new Map<string, number>();
    for (const c of rest) counts.set(c.itemId, (counts.get(c.itemId) ?? 0) + 1);
    const [top, topCount] = [...counts].reduce((a, b) => (b[1] > a[1] ? b : a));
    const forced = top !== last && topCount > rest.length - topCount;
    const i = rest.findIndex((c) => (forced ? c.itemId === top : c.itemId !== last));
    out.push(...rest.splice(i === -1 ? 0 : i, 1));
  }
  return out;
}

export interface DueReviews {
  total: number;
  questions: Question[];
}

/** Cards due now (not suspended), oldest first, siblings apart. */
export function dueReviews(ctx: ServiceContext, limit = 50): DueReviews {
  const now = ctx.now().toISOString();
  const due = ctx.user
    .select()
    .from(userSchema.cards)
    .where(and(eq(userSchema.cards.suspended, false), lte(userSchema.cards.due, now)))
    .orderBy(asc(userSchema.cards.due), asc(userSchema.cards.id))
    .all()
    .filter((c) => ctx.index.isLearnable(c.itemId));
  const questions: Question[] = [];
  for (const card of separateSiblings(due)) {
    if (questions.length >= limit) break;
    const q = buildQuestion(ctx, refOf(card));
    if (q) questions.push(q);
  }
  return { total: due.length, questions };
}

/** Questions for given cards (lesson quiz), in the given order with siblings apart. */
export function questionsForCards(ctx: ServiceContext, cardIds: string[]): Question[] {
  if (cardIds.length === 0) return [];
  const rows = ctx.user
    .select()
    .from(userSchema.cards)
    .where(inArray(userSchema.cards.id, cardIds))
    .all();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const ordered = cardIds.flatMap((id) => byId.get(id) ?? []).filter((c) => !c.suspended);
  return separateSiblings(ordered).flatMap((c) => buildQuestion(ctx, refOf(c)) ?? []);
}

export function countDue(ctx: ServiceContext, at: Date = ctx.now()): number {
  return ctx.user
    .select({ id: userSchema.cards.id })
    .from(userSchema.cards)
    .where(and(eq(userSchema.cards.suspended, false), lte(userSchema.cards.due, at.toISOString())))
    .all()
    .filter((c) => ctx.index.isLearnable(c.id.slice(0, c.id.indexOf('#')))).length;
}

export interface AnswerInput {
  answer: string;
  mode: ReviewMode;
  /** The first answer when this is the retry after `near`. */
  firstAttempt?: string;
  /** Long pressed the key for Easy (only used when correct on the first try). */
  easy?: boolean;
  durationMs?: number;
}

export interface AnswerOutcome extends CheckResult {
  /** false for `other` and for the first `near` (type again). */
  graded: boolean;
  retry: boolean;
  rating?: RatingName;
  logId?: number;
  nextDue?: string;
  /** Accepted answers, shown after grading. */
  accepted?: string[];
  /** Rules of the item (feedback shows the tip). */
  rules: { id: string; title: string }[];
  /** Prerequisites that are not solid right now – shown after a wrong answer (S2). */
  foundations: string[];
}

function loadCard(ctx: ServiceContext, cardId: string): CardRow {
  const card = ctx.user
    .select()
    .from(userSchema.cards)
    .where(eq(userSchema.cards.id, cardId))
    .get();
  if (!card || !ctx.index.items.has(card.itemId)) {
    throw new AppError(404, 'REVIEW_CARD_NOT_FOUND', `No card ${cardId}`);
  }
  if (card.suspended)
    throw new AppError(409, 'REVIEW_CARD_SUSPENDED', `Card ${cardId} is suspended`);
  return card;
}

function rulesOf(ctx: ServiceContext, itemId: string) {
  return (ctx.index.rulesOfItem.get(itemId) ?? [])
    .filter((r) => ctx.index.isLearnable(r))
    .map((id) => ({ id, title: getRule(ctx, id)?.title ?? id }));
}

export function answerCard(ctx: ServiceContext, cardId: string, input: AnswerInput): AnswerOutcome {
  const card = loadCard(ctx, cardId);
  const question = buildQuestion(ctx, refOf(card));
  if (!question) {
    throw new AppError(
      409,
      'REVIEW_CARD_UNSUPPORTED',
      `Card type ${card.cardType} cannot be asked yet`,
    );
  }
  const checkCtx = checkContextFor(ctx, refOf(card));
  const grade = (given: string) => checkAnswer({ ...question.check, given }, checkCtx);

  let first: CheckResult | null = null;
  if (input.firstAttempt !== undefined) {
    first = grade(input.firstAttempt);
    if (first.result !== 'near') {
      throw new AppError(400, 'INVALID_RETRY', 'firstAttempt is only for the retry after "near"');
    }
  }
  const result = grade(input.answer);
  const rules = rulesOf(ctx, card.itemId);
  const notGraded = (r: CheckResult, retry: boolean): AnswerOutcome => ({
    ...r,
    graded: false,
    retry,
    rules,
    foundations: [],
  });

  // other: never graded, never logged; the next attempt is graded as a first attempt
  if (result.result === 'other') return notGraded(result, first !== null);
  // near on the first try: one retry, nothing saved yet
  if (!first && result.result === 'near') return notGraded(result, true);

  const attempts = first ? [first.result, result.result] : [result.result];
  const rating = finalRating(attempts, { easy: input.easy === true }) ?? 'Again';
  const logged = first ?? result; // a near followed by its retry is logged as near (with its error type)
  const now = ctx.now();
  const before = srsOf(card);
  const after = input.mode === 'practice' ? before : schedule(before, rating, now);

  const logId = ctx.user.transaction((tx) => {
    if (input.mode !== 'practice') {
      tx.update(userSchema.cards).set(after).where(eq(userSchema.cards.id, card.id)).run();
    }
    const row = tx
      .insert(userSchema.reviewLogs)
      .values({
        cardId: card.id,
        mode: input.mode,
        answerText: input.answer,
        result:
          logged.result === 'near' ? 'near' : result.result === 'correct' ? 'correct' : 'wrong',
        errorType: logged.result === 'near' ? (logged.errorType ?? null) : null,
        ruleIds: rules.map((r) => r.id),
        rating: ratingValue(rating),
        durationMs: input.durationMs ?? null,
        reviewedAt: now.toISOString(),
        studyDay: ctx.studyDay(now),
        cardBefore: { ...before },
      })
      .returning({ id: userSchema.reviewLogs.id })
      .get();
    return row.id;
  });

  syncItemProgress(ctx);
  openExtraCards(ctx);

  const failed = rating === 'Again';
  const solid = failed ? solidItemIds(ctx) : new Set<string>();
  return {
    ...result,
    ...(first?.errorType && { errorType: first.errorType }),
    graded: true,
    retry: false,
    rating,
    logId,
    nextDue: after.due,
    accepted: question.check.accepted,
    rules,
    foundations: failed ? ctx.index.gatingRequires(card.itemId).filter((id) => !solid.has(id)) : [],
  };
}

/**
 * "Tôi đúng" (Z): the latest graded answer of a card was right after all. The card goes back to
 * its state before that answer and is graded Good; the log keeps its answer (to add synonyms)
 * and is marked overridden – the only column of review_logs that ever changes.
 */
export function overrideReview(ctx: ServiceContext, logId: number) {
  const log = ctx.user
    .select()
    .from(userSchema.reviewLogs)
    .where(eq(userSchema.reviewLogs.id, logId))
    .get();
  if (!log) throw new AppError(404, 'REVIEW_LOG_NOT_FOUND', `No review log ${logId}`);
  const latest = ctx.user
    .select({ id: userSchema.reviewLogs.id })
    .from(userSchema.reviewLogs)
    .where(eq(userSchema.reviewLogs.cardId, log.cardId))
    .orderBy(desc(userSchema.reviewLogs.id))
    .get();
  if (latest?.id !== log.id) {
    throw new AppError(
      409,
      'OVERRIDE_NOT_LATEST',
      'Only the latest answer of a card can be overridden',
    );
  }
  if (log.overridden || log.result === 'correct') {
    throw new AppError(409, 'OVERRIDE_NOT_ALLOWED', 'This answer is already counted as correct');
  }
  const card = loadCard(ctx, log.cardId);
  const before = (log.cardBefore ?? srsOf(card)) as SrsState;
  const reviewedAt = new Date(log.reviewedAt);
  const after = log.mode === 'practice' ? srsOf(card) : schedule(before, 'Good', reviewedAt);

  ctx.user.transaction((tx) => {
    if (log.mode !== 'practice') {
      tx.update(userSchema.cards).set(after).where(eq(userSchema.cards.id, card.id)).run();
    }
    tx.update(userSchema.reviewLogs)
      .set({ overridden: true })
      .where(eq(userSchema.reviewLogs.id, log.id))
      .run();
  });
  syncItemProgress(ctx);
  openExtraCards(ctx);
  return { logId: log.id, cardId: card.id, rating: 'Good' as const, nextDue: after.due };
}

/**
 * Cards whose item is gone from content.db or deprecated → suspended (specs.md S6); they come
 * back if the item returns. Runs at startup.
 */
export function syncSuspendedCards(ctx: ServiceContext): {
  suspended: string[];
  restored: string[];
} {
  const result = { suspended: [] as string[], restored: [] as string[] };
  const cards = ctx.user.select().from(userSchema.cards).all();
  ctx.user.transaction((tx) => {
    for (const c of cards) {
      const ok = ctx.index.isLearnable(c.itemId);
      if (ok === !c.suspended) continue;
      tx.update(userSchema.cards)
        .set({ suspended: !ok })
        .where(eq(userSchema.cards.id, c.id))
        .run();
      (ok ? result.restored : result.suspended).push(c.id);
    }
  });
  return result;
}
