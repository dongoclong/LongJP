/** Curriculum by lesson (specs.md S17): lesson lists with progress and lesson contents. */
import { contentSchema, userSchema } from '@nihongo/db';
import {
  type CurriculumLesson,
  type CurriculumResponse,
  type ItemStatus,
  JLPT_LEVELS,
  type JlptLevel,
} from '@nihongo/shared';
import { asc, eq } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { getKanji, getPhrase, getVocab } from './items';
import { syncItemProgress } from './unlock';

type Entry = typeof contentSchema.lessonItems.$inferSelect;

function statuses(ctx: ServiceContext): Map<string, ItemStatus> {
  return new Map(
    ctx.user
      .select()
      .from(userSchema.itemProgress)
      .all()
      .map((p) => [p.itemId, p.status]),
  );
}

/** Learnable now: built, reviewed, not deprecated (S8.2); else the entry is "pending". */
const learnable = (ctx: ServiceContext, e: Entry) => !!e.itemId && ctx.index.isLearnable(e.itemId);

function countsOf(ctx: ServiceContext, entries: Entry[], status: Map<string, ItemStatus>) {
  const c = { total: entries.length, learned: 0, available: 0, locked: 0, pending: 0 };
  for (const e of entries) {
    if (!learnable(ctx, e)) {
      c.pending += 1;
      continue;
    }
    const s = status.get(e.itemId as string);
    if (s === 'learning' || s === 'learned') c.learned += 1;
    else if (s === 'available') c.available += 1;
    else c.locked += 1;
  }
  return c;
}

function entriesByLesson(ctx: ServiceContext): Map<string, Entry[]> {
  const map = new Map<string, Entry[]>();
  for (const e of ctx.content
    .select()
    .from(contentSchema.lessonItems)
    .orderBy(asc(contentSchema.lessonItems.lessonId), asc(contentSchema.lessonItems.order))
    .all()) {
    const list = map.get(e.lessonId) ?? [];
    list.push(e);
    map.set(e.lessonId, list);
  }
  return map;
}

export function getCurriculum(ctx: ServiceContext, level?: JlptLevel): CurriculumResponse {
  syncItemProgress(ctx);
  const levels = JLPT_LEVELS.filter((l) => ctx.index.lessons.some((x) => x.jlptLevel === l));
  const chosen = level ?? levels[0] ?? 'N5';
  const status = statuses(ctx);
  const entries = entriesByLesson(ctx);
  return {
    levels,
    level: chosen,
    lessons: ctx.index.lessons
      .filter((l) => l.jlptLevel === chosen)
      .map((l) => ({
        id: l.id,
        number: l.number,
        title: l.title,
        reviewed: l.reviewed,
        counts: countsOf(ctx, entries.get(l.id) ?? [], status),
      })),
  };
}

export function getCurriculumLesson(ctx: ServiceContext, lessonId: string): CurriculumLesson {
  syncItemProgress(ctx);
  const all = ctx.index.lessons;
  const i = all.findIndex((l) => l.id === lessonId);
  const lesson = all[i];
  if (!lesson) throw new AppError(404, 'LESSON_NOT_FOUND', `No lesson ${lessonId}`);
  const status = statuses(ctx);
  const entries = ctx.content
    .select()
    .from(contentSchema.lessonItems)
    .where(eq(contentSchema.lessonItems.lessonId, lessonId))
    .orderBy(asc(contentSchema.lessonItems.order))
    .all();
  const same = (j: number) =>
    all[j]?.jlptLevel === lesson.jlptLevel ? (all[j]?.id ?? null) : null;
  return {
    id: lesson.id,
    level: lesson.jlptLevel,
    number: lesson.number,
    title: lesson.title,
    reviewed: lesson.reviewed,
    counts: countsOf(ctx, entries, status),
    prevId: same(i - 1),
    nextId: same(i + 1),
    entries: entries.map((e) => {
      const ok = learnable(ctx, e);
      const v = e.kind === 'vocab' && e.itemId ? getVocab(ctx, e.itemId) : undefined;
      const k = e.kind === 'kanji' && e.itemId ? getKanji(ctx, e.itemId) : undefined;
      const p = e.kind === 'phrase' && e.itemId ? getPhrase(ctx, e.itemId) : undefined;
      return {
        kind: e.kind,
        label: e.label,
        itemId: e.itemId,
        status: ok ? (status.get(e.itemId as string) ?? 'locked') : null,
        reading: v
          ? v.reading
          : k
            ? [...k.onReadings.slice(0, 2), ...k.kunReadings.slice(0, 2)].join('、')
            : null,
        meaning: v
          ? (v.meaningsVi ?? v.meaningsEn).slice(0, 2).join('; ')
          : k
            ? (k.meaningsVi ?? k.meaningsEn).slice(0, 2).join('; ')
            : (p?.vi ?? null),
      };
    }),
  };
}
