/** Văn hóa công sở (business.md 7.1, specs.md S19 "Chi tiết (f)"): reviewed stories, read freely. */
import { z } from 'zod';
import { JLPT_LEVELS, REGISTERS } from '../constants';

export const cultureStorySummarySchema = z.object({
  id: z.string(),
  topic: z.string(),
  title: z.string(),
  titleJa: z.string().nullable(),
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  /** Last time it was opened; null = not read yet. */
  readAt: z.string().nullable(),
});
export type CultureStorySummary = z.infer<typeof cultureStorySummarySchema>;

export const cultureListSchema = z.object({ stories: z.array(cultureStorySummarySchema) });
export type CultureList = z.infer<typeof cultureListSchema>;

export const cultureStorySchema = cultureStorySummarySchema.extend({
  storyVi: z.string(),
  outcomeVi: z.string().nullable(),
  lessonVi: z.string(),
  phrases: z.array(z.object({ ja: z.string(), vi: z.string(), register: z.enum(REGISTERS) })),
  dos: z.array(z.string()),
  donts: z.array(z.string()),
  /** Self-check on the story page (not graded): `answer` is 1-based. */
  quiz: z.object({
    situationVi: z.string(),
    choices: z.array(z.string()),
    answer: z.number().int(),
    explanationVi: z.string(),
  }),
});
export type CultureStory = z.infer<typeof cultureStorySchema>;
