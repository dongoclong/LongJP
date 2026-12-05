/**
 * Statistics: syllabus coverage and accuracy (business.md §10).
 *
 * Syllabus coverage – specs.md S9. The denominator is the checklist in content/syllabus (table
 * `syllabus`), not the items in the DB: a checklist entry without content counts as not learned.
 * Learned = status learning/learned (S1.4); solid = S1.2 right now.
 */
import { contentSchema, userSchema } from '@nihongo/db';
import {
  addStudyDays,
  type CoverageResponse,
  type ErrorType,
  JLPT_LEVELS,
  type StatsResponse,
  WEAK_RULE_MIN_ANSWERS,
} from '@nihongo/shared';
import { asc } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { type AnswerFact, answerFacts, byWeakness, ruleTallies } from './answer-facts';
import { itemLabels } from './items';
import { solidItemIds } from './unlock';

/** S9 / S12 – share of learned items in each part needed before the full mock opens. */
export const FULL_MOCK_LEARNED_RATIO = 0.8;

export function getCoverage(ctx: ServiceContext): CoverageResponse {
  const status = new Map(
    ctx.user
      .select()
      .from(userSchema.itemProgress)
      .all()
      .map((p) => [p.itemId, p.status]),
  );
  const solid = solidItemIds(ctx);
  const rows = ctx.content.select().from(contentSchema.syllabus).all();
  const levels = ctx.content
    .select()
    .from(contentSchema.syllabusLevels)
    .orderBy(asc(contentSchema.syllabusLevels.jlptLevel))
    .all()
    .sort((a, b) => JLPT_LEVELS.indexOf(a.jlptLevel) - JLPT_LEVELS.indexOf(b.jlptLevel));

  return {
    levels: levels.map((lvl) => {
      const part = (kind: 'kanji' | 'vocab' | 'grammar') => {
        const entries = rows.filter((r) => r.jlptLevel === lvl.jlptLevel && r.kind === kind);
        const ids = entries.map((e) => e.itemId);
        return {
          total: entries.length,
          learned: ids.filter((id) => id && ['learning', 'learned'].includes(status.get(id) ?? ''))
            .length,
          solid: ids.filter((id) => id && solid.has(id)).length,
        };
      };
      const kanji = part('kanji');
      const vocab = part('vocab');
      const grammar = part('grammar');
      const ready = [kanji, vocab, grammar].every(
        (p) => p.total > 0 && p.learned / p.total >= FULL_MOCK_LEARNED_RATIO,
      );
      return {
        level: lvl.jlptLevel,
        complete: lvl.complete,
        source: lvl.source,
        kanji,
        vocab,
        grammar,
        fullMockReady: ready && lvl.complete,
      };
    }),
  };
}

// --- Stats screen (business.md §10) ------------------------------------------------------------

const REPEATED_MIN_WRONG = 2;
const REPEATED_LIMIT = 10;

/** Accuracy by rule, error type, card type and JLPT level over the last `days` study days. */
export function getStats(ctx: ServiceContext, days: number): StatsResponse {
  const to = ctx.studyDay(ctx.now());
  const from = addStudyDays(to, -(days - 1));
  const facts = answerFacts(ctx, from, to);

  const tallies = ruleTallies(facts);
  const titles = itemLabels(
    ctx,
    [...tallies.keys()].filter((id) => ctx.index.items.has(id)),
  );
  const rules = [...tallies.entries()]
    .map(([ruleId, t]) => ({
      ruleId,
      title: titles[ruleId] ?? null,
      ...t,
      ranked: t.answers >= WEAK_RULE_MIN_ANSWERS,
    }))
    .sort((a, b) => Number(b.ranked) - Number(a.ranked) || byWeakness(a, b));

  const count = <K>(key: (f: AnswerFact) => K | undefined) => {
    const map = new Map<K, { answers: number; correct: number }>();
    for (const f of facts) {
      const k = key(f);
      if (k === undefined) continue;
      const t = map.get(k) ?? { answers: 0, correct: 0 };
      t.answers += 1;
      if (f.correct) t.correct += 1;
      map.set(k, t);
    }
    return map;
  };

  const errorCounts = new Map<ErrorType, number>();
  for (const f of facts) {
    if (f.errorType) errorCounts.set(f.errorType, (errorCounts.get(f.errorType) ?? 0) + 1);
  }

  const perItem = new Map<string, { answers: number; wrong: number }>();
  for (const f of facts) {
    const t = perItem.get(f.itemId) ?? { answers: 0, wrong: 0 };
    t.answers += 1;
    if (!f.correct) t.wrong += 1;
    perItem.set(f.itemId, t);
  }
  const repeatedIds = [...perItem.entries()]
    .filter(([, t]) => t.wrong >= REPEATED_MIN_WRONG)
    .sort(([, a], [, b]) => b.wrong - a.wrong || byWeakness(a, b))
    .slice(0, REPEATED_LIMIT);
  const labels = itemLabels(
    ctx,
    repeatedIds.map(([id]) => id),
  );

  return {
    from,
    to,
    days,
    rules,
    errorTypes: [...errorCounts.entries()]
      .map(([errorType, n]) => ({ errorType, count: n }))
      .sort((a, b) => b.count - a.count),
    cardTypes: [...count((f) => f.cardType ?? undefined).entries()]
      .map(([cardType, t]) => ({ cardType, ...t }))
      .sort((a, b) => a.cardType.localeCompare(b.cardType)),
    levels: [...count((f) => ctx.index.items.get(f.itemId)?.jlptLevel ?? null).entries()]
      .map(([level, t]) => ({ level, ...t }))
      .sort((a, b) => levelOrder(a.level) - levelOrder(b.level)),
    repeated: repeatedIds.map(([itemId, t]) => ({ itemId, label: labels[itemId] ?? itemId, ...t })),
  };
}

const levelOrder = (level: string | null) =>
  level === null ? JLPT_LEVELS.length : JLPT_LEVELS.indexOf(level as (typeof JLPT_LEVELS)[number]);
