/**
 * Văn hóa công sở (business.md 7.1, specs.md S19 "Chi tiết (f)"): reviewed, not deprecated
 * stories for the Culture screen. Reading them is free – no grade, no streak; the culture-quiz
 * card of each story lives in Lesson/Review like any other item.
 */
import { contentSchema, userSchema } from '@nihongo/db';
import type { CultureList, CultureStory, DashboardResponse } from '@nihongo/shared';
import { and, eq } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';

const c = contentSchema.cultureStories;
const i = contentSchema.items;

function rows(ctx: ServiceContext, id?: string) {
  const where = [eq(i.reviewed, true), eq(i.deprecated, false)];
  if (id) where.push(eq(i.id, id));
  return ctx.content
    .select({ story: c, jlptLevel: i.jlptLevel })
    .from(c)
    .innerJoin(i, eq(i.id, c.itemId))
    .where(and(...where))
    .orderBy(i.sortKey)
    .all();
}

const reads = (ctx: ServiceContext) =>
  new Map(
    ctx.user
      .select()
      .from(userSchema.cultureReads)
      .all()
      .map((r) => [r.storyId, r.readAt]),
  );

/** A story read this many days ago is offered again once all are read (business.md 8). */
const REREAD_DAYS = 30;

/** Dashboard: the first story not read yet, else the one read longest ago (≥ 30 days). */
export function storyToRead(ctx: ServiceContext): DashboardResponse['culture'] {
  const { stories } = listCulture(ctx);
  const unread = stories.find((s) => !s.readAt);
  if (unread) return { id: unread.id, title: unread.title, unread: true };
  const before = new Date(ctx.now().getTime() - REREAD_DAYS * 86_400_000).toISOString();
  const oldest = stories
    .filter((s) => (s.readAt ?? '') < before)
    .sort((a, b) => ((a.readAt ?? '') < (b.readAt ?? '') ? -1 : 1))[0];
  return oldest ? { id: oldest.id, title: oldest.title, unread: false } : null;
}

export function markStoryRead(ctx: ServiceContext, id: string): void {
  if (!rows(ctx, id)[0]) throw new AppError(404, 'NOT_FOUND', `culture story ${id} not found`);
  const readAt = ctx.now().toISOString();
  ctx.user
    .insert(userSchema.cultureReads)
    .values({ storyId: id, readAt })
    .onConflictDoUpdate({ target: userSchema.cultureReads.storyId, set: { readAt } })
    .run();
}

export function listCulture(ctx: ServiceContext): CultureList {
  const read = reads(ctx);
  return {
    stories: rows(ctx).map(({ story, jlptLevel }) => ({
      id: story.itemId,
      topic: story.topic,
      title: story.title,
      titleJa: story.titleJa,
      jlptLevel,
      readAt: read.get(story.itemId) ?? null,
    })),
  };
}

export function getCultureStory(ctx: ServiceContext, id: string): CultureStory {
  const row = rows(ctx, id)[0];
  if (!row) throw new AppError(404, 'NOT_FOUND', `culture story ${id} not found`);
  const { story, jlptLevel } = row;
  return {
    id: story.itemId,
    topic: story.topic,
    title: story.title,
    titleJa: story.titleJa,
    jlptLevel,
    readAt: reads(ctx).get(id) ?? null,
    storyVi: story.storyVi,
    outcomeVi: story.outcomeVi,
    lessonVi: story.lessonVi,
    phrases: story.dialogue,
    dos: story.dos,
    donts: story.donts,
    quiz: story.quiz as CultureStory['quiz'],
  };
}
