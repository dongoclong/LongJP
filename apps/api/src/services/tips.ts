/**
 * Dashboard "Mẹo hôm nay" and the 3 weak rules – specs.md S14.
 * - Fixed for the study day: chosen at the first Dashboard of the day, kept in settings.tipOfDay.
 * - Wrong rate per rule over 7 study days (answer-facts.ts); < 5 answers → not ranked.
 * - Tip = ranked rule with the highest wrong rate; ties → the rule that was tip longest ago;
 *   never yesterday's tip when there is another choice.
 * - Not enough data → rule of the most recently learned item never used as tip → first rule in
 *   lesson order → none (block hidden).
 */
import { contentSchema, userSchema } from '@nihongo/db';
import {
  addStudyDays,
  type DashboardResponse,
  type StudyDay,
  WEAK_RULE_MIN_ANSWERS,
  WEAK_RULE_WINDOW_DAYS,
} from '@nihongo/shared';
import { desc } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { answerFacts, byWeakness, ruleTallies, splitCardId, type Tally } from './answer-facts';
import { getSetting, setSetting } from './settings';

const WEAK_RULES_SHOWN = 3;
const TIP_KEY = 'tipOfDay';
/** ruleId → last study day it was the tip. */
const TIP_HISTORY_KEY = 'tipHistory';

type Tips = Pick<DashboardResponse, 'tipOfDay' | 'weakRules'>;

export function getTips(ctx: ServiceContext): Tips {
  const today = ctx.studyDay(ctx.now());
  const tallies = ruleTallies(
    answerFacts(ctx, addStudyDays(today, -(WEAK_RULE_WINDOW_DAYS - 1)), today),
  );
  const isRule = (id: string) =>
    ctx.index.items.get(id)?.type === 'rule' && ctx.index.isLearnable(id);
  const ranked = [...tallies.entries()]
    .filter(([id, t]) => isRule(id) && t.answers >= WEAK_RULE_MIN_ANSWERS)
    .sort(([, a], [, b]) => byWeakness(a, b));

  const tipId = tipOfDay(ctx, today, ranked);
  const ruleRows = new Map(
    ctx.content
      .select()
      .from(contentSchema.rules)
      .all()
      .map((r) => [r.itemId, r]),
  );
  const tipRow = tipId ? ruleRows.get(tipId) : undefined;
  const tipTally = tipId ? tallies.get(tipId) : undefined;

  return {
    tipOfDay: tipRow
      ? {
          ruleId: tipRow.itemId,
          title: tipRow.title,
          explanationVi: tipRow.explanationVi,
          stats:
            tipTally && tipTally.answers >= WEAK_RULE_MIN_ANSWERS
              ? { answers: tipTally.answers, wrong: tipTally.wrong }
              : null,
        }
      : null,
    weakRules: ranked
      .filter(([id]) => id !== tipId)
      .slice(0, WEAK_RULES_SHOWN)
      .map(([ruleId, t]) => ({ ruleId, title: ruleRows.get(ruleId)?.title ?? ruleId, ...t })),
  };
}

function tipOfDay(ctx: ServiceContext, today: StudyDay, ranked: [string, Tally][]): string | null {
  const stored = getSetting<{ studyDay: string; ruleId: string }>(ctx, TIP_KEY);
  if (stored?.studyDay === today && ctx.index.isLearnable(stored.ruleId)) return stored.ruleId;

  const history = getSetting<Record<string, string>>(ctx, TIP_HISTORY_KEY) ?? {};
  const yesterday = addStudyDays(today, -1);
  const lastTip = (id: string) => history[id] ?? '';

  let chosen: string | null = null;
  if (ranked.length > 0) {
    const sorted = [...ranked].sort(
      ([a, ta], [b, tb]) => byWeakness(ta, tb) || lastTip(a).localeCompare(lastTip(b)),
    );
    chosen = (sorted.find(([id]) => lastTip(id) !== yesterday) ?? sorted[0])?.[0] ?? null;
  }
  chosen ??= recentItemRule(ctx, history) ?? firstLessonRule(ctx);
  if (!chosen) return null;

  setSetting(ctx, TIP_KEY, { studyDay: today, ruleId: chosen });
  setSetting(ctx, TIP_HISTORY_KEY, { ...history, [chosen]: today });
  return chosen;
}

/** Rule of the most recently learned item that has never been the tip. */
function recentItemRule(ctx: ServiceContext, history: Record<string, string>): string | null {
  const recent = ctx.user
    .select({ id: userSchema.cards.id })
    .from(userSchema.cards)
    .orderBy(desc(userSchema.cards.createdAt), desc(userSchema.cards.id))
    .limit(200)
    .all();
  for (const { id } of recent) {
    const { itemId } = splitCardId(id);
    const rule = (ctx.index.rulesOfItem.get(itemId) ?? []).find(
      (r) => ctx.index.isLearnable(r) && !history[r],
    );
    if (rule) return rule;
  }
  return null;
}

/** First reviewed rule in lesson order (S5.2). */
function firstLessonRule(ctx: ServiceContext): string | null {
  const rules = ctx.index
    .learnableItems()
    .filter((i) => i.type === 'rule')
    .sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0));
  return rules[0]?.id ?? null;
}
