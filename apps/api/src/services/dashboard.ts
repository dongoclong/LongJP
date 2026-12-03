/** Dashboard (architecture.md §6): due reviews, lessons, items, tip of the day + weak rules (S14). */
import { userSchema } from '@nihongo/db';
import type { DashboardResponse } from '@nihongo/shared';
import { and, eq, gt, lte } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { nextLesson } from './lessons';
import { countDue } from './reviews';
import { getTips } from './tips';

export function getDashboard(ctx: ServiceContext): DashboardResponse {
  const now = ctx.now();
  const today = ctx.studyDay(now);
  const lessons = nextLesson(ctx);

  // due later in the same study day (a study day is at most ~25 hours long)
  const horizon = new Date(now.getTime() + 26 * 60 * 60 * 1000).toISOString();
  const dueLaterToday = ctx.user
    .select({ itemId: userSchema.cards.itemId, due: userSchema.cards.due })
    .from(userSchema.cards)
    .where(
      and(
        eq(userSchema.cards.suspended, false),
        gt(userSchema.cards.due, now.toISOString()),
        lte(userSchema.cards.due, horizon),
      ),
    )
    .all()
    .filter(
      (c) => ctx.index.isLearnable(c.itemId) && ctx.studyDay(new Date(c.due)) === today,
    ).length;

  const statuses = ctx.user
    .select({ status: userSchema.itemProgress.status })
    .from(userSchema.itemProgress)
    .all();
  return {
    studyDay: today,
    reviews: { dueNow: countDue(ctx, now), dueLaterToday },
    lessons: {
      available: lessons.available,
      nextBatchSize: lessons.batch?.itemIds.length ?? 0,
      reason: lessons.reason,
      quota: lessons.quota,
    },
    items: {
      learning: statuses.filter((s) => s.status === 'learning').length,
      learned: statuses.filter((s) => s.status === 'learned').length,
    },
    ...getTips(ctx),
  };
}
