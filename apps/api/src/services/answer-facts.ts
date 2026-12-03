/**
 * Every graded answer in a window of study days, in one shape, for Stats and the Dashboard tips
 * (business.md §10, specs.md S4.6, S14). Sources: review_logs of Lesson/Review (Practice does not
 * count) and answers of finished tests. "Tôi đúng" counts as correct; near counts as wrong.
 * Rules = the item's rules at answer time + the rule derived from the error type (S4.6).
 */
import { userSchema } from '@nihongo/db';
import { type CardType, ERROR_TYPE_RULE, type ErrorType, type StudyDay } from '@nihongo/shared';
import { and, gte, inArray, isNotNull, lte } from 'drizzle-orm';
import type { ServiceContext } from '../context';

export interface AnswerFact {
  itemId: string;
  /** null for test answers (a test question is not a card). */
  cardType: CardType | null;
  errorType: ErrorType | null;
  correct: boolean;
  ruleIds: string[];
  studyDay: StudyDay;
}

/** `k:晴#kanji-reading` → item `k:晴`, card type `kanji-reading` (specs.md S5). */
export function splitCardId(cardId: string): { itemId: string; cardType: CardType } {
  const at = cardId.lastIndexOf('#');
  return { itemId: cardId.slice(0, at), cardType: cardId.slice(at + 1) as CardType };
}

export function answerFacts(ctx: ServiceContext, from: StudyDay, to: StudyDay): AnswerFact[] {
  const logs = userSchema.reviewLogs;
  const facts: AnswerFact[] = ctx.user
    .select()
    .from(logs)
    .where(
      and(
        gte(logs.studyDay, from),
        lte(logs.studyDay, to),
        inArray(logs.mode, ['lesson', 'review']),
      ),
    )
    .all()
    .map((l) => {
      const { itemId, cardType } = splitCardId(l.cardId);
      const errorType = (l.errorType ?? null) as ErrorType | null;
      return {
        itemId,
        cardType,
        errorType,
        correct: l.result === 'correct' || l.overridden,
        ruleIds: withErrorRule(l.ruleIds, errorType),
        studyDay: l.studyDay,
      };
    });

  // tests are dated by when they were handed in
  const finished = ctx.user
    .select({ id: userSchema.tests.id, finishedAt: userSchema.tests.finishedAt })
    .from(userSchema.tests)
    .where(isNotNull(userSchema.tests.finishedAt))
    .all()
    .map((t) => ({ id: t.id, day: ctx.studyDay(new Date(t.finishedAt as string)) }))
    .filter((t) => t.day >= from && t.day <= to);
  if (finished.length > 0) {
    const dayOf = new Map(finished.map((t) => [t.id, t.day]));
    const answers = ctx.user
      .select()
      .from(userSchema.testAnswers)
      .where(inArray(userSchema.testAnswers.testId, [...dayOf.keys()]))
      .all();
    for (const a of answers) {
      if (!a.itemId) continue;
      facts.push({
        itemId: a.itemId,
        cardType: null,
        errorType: null,
        correct: a.isCorrect === true,
        ruleIds: a.ruleIds,
        studyDay: dayOf.get(a.testId) as StudyDay,
      });
    }
  }
  return facts;
}

function withErrorRule(ruleIds: string[], errorType: ErrorType | null): string[] {
  const derived = errorType ? ERROR_TYPE_RULE[errorType] : undefined;
  return derived && !ruleIds.includes(derived) ? [...ruleIds, derived] : ruleIds;
}

export interface Tally {
  answers: number;
  wrong: number;
}

/** Answers and wrong answers per rule. */
export function ruleTallies(facts: AnswerFact[]): Map<string, Tally> {
  const tallies = new Map<string, Tally>();
  for (const f of facts) {
    for (const ruleId of f.ruleIds) {
      const t = tallies.get(ruleId) ?? { answers: 0, wrong: 0 };
      t.answers += 1;
      if (!f.correct) t.wrong += 1;
      tallies.set(ruleId, t);
    }
  }
  return tallies;
}

/** Higher wrong rate first; equal rates → more answers first. */
export const byWeakness = (a: Tally, b: Tally) =>
  b.wrong / b.answers - a.wrong / a.answers || b.answers - a.answers;
