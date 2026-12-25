/**
 * Lesson queue and batches – specs.md S5.2; new-card limit S5.1; deferral S2.
 *
 * Queue = learnable items with status `available`, in sort_key order (level, then rule order,
 * then list order – built by `pnpm content:build`). An item whose prerequisite is currently
 * forgotten waits (S2) unless nothing else is left.
 *
 * Batch from the head of the queue:
 * - head has a reviewed rule (or is a rule): that rule (if not learned yet) + its available items,
 *   at most `lessonBatchSize` items, never padded with items outside the rule;
 * - otherwise: up to `lessonBatchSize` consecutive queue items of the same type without a rule.
 * A batch is offered only when the remaining new-card quota covers all of its cards. The first
 * batch of a study day is cut to fit when the daily limit is smaller than one full batch.
 */
import { userSchema } from '@nihongo/db';
import { and, eq, inArray } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { coreCardTypes, insertCards, newCardQuota, type Quota } from './cards';
import { getLearningSettings } from './settings';
import { isLessonDeferred, solidItemIds, syncItemProgress } from './unlock';

export interface LessonBatch {
  /** Rule taught first in this batch (null for a "no tip" batch or when the rule is learned). */
  ruleId: string | null;
  /** Items of the batch, the rule first when present. */
  itemIds: string[];
  /** Core cards completing this batch will create. */
  newCards: number;
}

export type NoLessonReason = 'empty' | 'quota';

export interface NextLesson {
  batch: LessonBatch | null;
  reason: NoLessonReason | null;
  quota: Quota;
  /** Items available for lessons right now (queue length). */
  available: number;
}

function progressMap(ctx: ServiceContext) {
  return new Map(
    ctx.user
      .select()
      .from(userSchema.itemProgress)
      .all()
      .map((p) => [p.itemId, p.status]),
  );
}

/**
 * Available items in lesson order, deferred ones (S2) last-resort only. An item Long unlocked
 * himself ("học vượt" S1.3, or picked in Mining S8.3) is never deferred – he asked for it.
 */
export function lessonQueue(ctx: ServiceContext, lessonId?: string, stage?: string): string[] {
  const status = progressMap(ctx);
  const manual = new Set(
    ctx.user
      .select({ id: userSchema.itemProgress.itemId })
      .from(userSchema.itemProgress)
      .where(eq(userSchema.itemProgress.unlockedReason, 'manual'))
      .all()
      .map((r) => r.id),
  );
  const solid = solidItemIds(ctx);
  const isSolid = (id: string) => solid.has(id);
  const available = ctx.index
    .learnableItems()
    .filter((i) => status.get(i.id) === 'available')
    // "Học bài này" (S17): only the items of that lesson
    .filter((i) => !lessonId || ctx.index.lessonOf.get(i.id) === lessonId)
    // "Học nhóm này" (S17): only the IT words of that project stage
    .filter((i) => !stage || ctx.index.stageOf.get(i.id) === stage)
    .sort((a, b) => (a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0));
  const ready = available.filter(
    (i) =>
      manual.has(i.id) || !isLessonDeferred('available', ctx.index.gatingRequires(i.id), isSolid),
  );
  return (ready.length > 0 ? ready : available).map((i) => i.id);
}

/** First reviewed rule of an item, in lesson order (S5.2). */
function firstRule(ctx: ServiceContext, itemId: string): string | null {
  const rules = (ctx.index.rulesOfItem.get(itemId) ?? [])
    .filter((r) => ctx.index.isLearnable(r))
    .sort((a, b) => {
      const ka = ctx.index.items.get(a)?.sortKey ?? '';
      const kb = ctx.index.items.get(b)?.sortKey ?? '';
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
  return rules[0] ?? null;
}

const cardCount = (ctx: ServiceContext, ids: string[]) =>
  ids.reduce((n, id) => n + coreCardTypes(ctx, id).length, 0);

/** The batch at the head of the queue, ignoring the quota. */
export function headBatch(ctx: ServiceContext, queue = lessonQueue(ctx)): LessonBatch | null {
  const head = queue[0];
  if (!head) return null;
  const size = getLearningSettings(ctx).lessonBatchSize;
  const status = progressMap(ctx);
  const headType = ctx.index.items.get(head)?.type;
  const ruleId = headType === 'rule' ? head : firstRule(ctx, head);
  // a batch never spans two lessons of the curriculum (S17)
  const lesson = ctx.index.lessonOf.get(head);
  const sameLesson = (id: string) => ctx.index.lessonOf.get(id) === lesson;

  let itemIds: string[];
  let teachRule: string | null = null;
  if (ruleId) {
    const learned = ['learning', 'learned'].includes(status.get(ruleId) ?? '');
    if (!learned && queue.includes(ruleId)) teachRule = ruleId;
    const members = new Set((ctx.index.ruleMembers.get(ruleId) ?? []).map((m) => m.itemId));
    const inRule = queue
      .filter((id) => id !== ruleId && members.has(id) && sameLesson(id))
      .slice(0, size);
    itemIds = teachRule ? [teachRule, ...inRule] : inRule;
  } else {
    itemIds = [];
    for (const id of queue) {
      if (itemIds.length >= size) break;
      if (ctx.index.items.get(id)?.type !== headType || firstRule(ctx, id) || !sameLesson(id)) {
        break;
      }
      itemIds.push(id);
    }
  }
  return { ruleId: teachRule, itemIds, newCards: cardCount(ctx, itemIds) };
}

/** A stage is one subject: its words come together, whatever lesson or rule they belong to. */
function stageBatch(ctx: ServiceContext, queue: string[]): LessonBatch | null {
  const itemIds = queue.slice(0, getLearningSettings(ctx).lessonBatchSize);
  return itemIds.length > 0 ? { ruleId: null, itemIds, newCards: cardCount(ctx, itemIds) } : null;
}

export function nextLesson(ctx: ServiceContext, lessonId?: string, stage?: string): NextLesson {
  syncItemProgress(ctx);
  const queue = lessonQueue(ctx, lessonId, stage);
  const quota = newCardQuota(ctx);
  const batch = stage ? stageBatch(ctx, queue) : headBatch(ctx, queue);
  const base = { quota, available: queue.length };
  if (!batch) return { ...base, batch: null, reason: 'empty' };
  if (batch.newCards <= quota.remaining) return { ...base, batch, reason: null };
  if (quota.used === 0 && quota.limit > 0) {
    // daily limit smaller than one batch: cut the batch so it fits (keep at least one item)
    const itemIds: string[] = [];
    for (const id of batch.itemIds) {
      if (itemIds.length > 0 && cardCount(ctx, [...itemIds, id]) > quota.remaining) break;
      itemIds.push(id);
    }
    return {
      ...base,
      batch: { ...batch, itemIds, newCards: cardCount(ctx, itemIds) },
      reason: null,
    };
  }
  return { ...base, batch: null, reason: 'quota' };
}

export interface CompletedLesson {
  itemIds: string[];
  cardIds: string[];
  quota: Quota;
}

/**
 * Marks a finished lesson: core cards are created (New, due now – the lesson quiz answers them
 * with mode "lesson") and the items move to `learning` (S1.4). Items already learned are skipped.
 */
export function completeLesson(ctx: ServiceContext, itemIds: string[]): CompletedLesson {
  syncItemProgress(ctx);
  const status = progressMap(ctx);
  const todo = [...new Set(itemIds)].filter(
    (id) => status.get(id) !== 'learning' && status.get(id) !== 'learned',
  );
  for (const id of todo) {
    if (!ctx.index.isLearnable(id)) {
      throw new AppError(404, 'ITEM_NOT_FOUND', `No learnable item ${id}`);
    }
    if (status.get(id) !== 'available') {
      throw new AppError(409, 'ITEM_LOCKED', `Item ${id} is not available for lessons yet`);
    }
  }
  const quota = newCardQuota(ctx);
  const needed = cardCount(ctx, todo);
  const firstOfDay = quota.used === 0 && quota.limit > 0 && todo.length === 1;
  if (needed > quota.remaining && !firstOfDay) {
    throw new AppError(
      409,
      'NEW_CARD_LIMIT',
      `This lesson needs ${needed} new cards, ${quota.remaining} left today`,
    );
  }

  const cardIds: string[] = [];
  ctx.user.transaction((tx) => {
    for (const id of todo) {
      cardIds.push(...insertCards(tx, ctx, id, coreCardTypes(ctx, id)));
    }
    if (todo.length > 0) {
      tx.update(userSchema.itemProgress)
        .set({ status: 'learning' })
        .where(inArray(userSchema.itemProgress.itemId, todo))
        .run();
    }
  });
  return { itemIds: todo, cardIds, quota: newCardQuota(ctx) };
}

/** Manual "learn ahead" (S1.3): locked → available with reason manual; other statuses unchanged. */
export function unlockManually(ctx: ServiceContext, itemId: string): void {
  if (!ctx.index.isLearnable(itemId))
    throw new AppError(404, 'ITEM_NOT_FOUND', `No item ${itemId}`);
  syncItemProgress(ctx);
  ctx.user
    .update(userSchema.itemProgress)
    .set({ status: 'available', unlockedAt: ctx.now().toISOString(), unlockedReason: 'manual' })
    .where(
      and(eq(userSchema.itemProgress.itemId, itemId), eq(userSchema.itemProgress.status, 'locked')),
    )
    .run();
}
