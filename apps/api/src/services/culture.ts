/**
 * Văn hóa công sở (business.md 7.1, specs.md S19 "Chi tiết (f)"): reviewed, not deprecated
 * stories for the Culture screen. Reading them is free – no grade, no streak; the culture-quiz
 * card of each story lives in Lesson/Review like any other item.
 */
import { contentSchema } from '@nihongo/db';
import type { CultureList, CultureStory } from '@nihongo/shared';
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

export function listCulture(ctx: ServiceContext): CultureList {
  return {
    stories: rows(ctx).map(({ story, jlptLevel }) => ({
      id: story.itemId,
      topic: story.topic,
      title: story.title,
      titleJa: story.titleJa,
      jlptLevel,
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
    storyVi: story.storyVi,
    outcomeVi: story.outcomeVi,
    lessonVi: story.lessonVi,
    phrases: story.dialogue,
    dos: story.dos,
    donts: story.donts,
    quiz: story.quiz as CultureStory['quiz'],
  };
}
