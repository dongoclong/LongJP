/** Curriculum by lesson (specs.md S17): levels → numbered lessons → their items. */
import { z } from 'zod';
import { BRSE_STAGES, ITEM_STATUSES, JLPT_LEVELS } from '../constants';

const level = z.enum(JLPT_LEVELS);
const counts = z.object({
  total: z.number().int(),
  /** learning or learned (S1.4) */
  learned: z.number().int(),
  available: z.number().int(),
  locked: z.number().int(),
  /** Grammar points / rules listed but without reviewed content yet. */
  pending: z.number().int(),
});

export const curriculumResponseSchema = z.object({
  levels: z.array(level),
  level,
  lessons: z.array(
    z.object({
      id: z.string(),
      number: z.number().int(),
      title: z.string(),
      reviewed: z.boolean(),
      counts,
    }),
  ),
});
export type CurriculumResponse = z.infer<typeof curriculumResponseSchema>;

export const curriculumQuerySchema = z.object({ level: level.optional() });

export const LESSON_ENTRY_KINDS = ['rule', 'kanji', 'vocab', 'grammar', 'phrase'] as const;

const lessonEntry = z.object({
  kind: z.enum(LESSON_ENTRY_KINDS),
  label: z.string(),
  itemId: z.string().nullable(),
  /** null = no learnable content yet (grammar not written, or written but not reviewed). */
  status: z.enum(ITEM_STATUSES).nullable(),
  reading: z.string().nullable(),
  meaning: z.string().nullable(),
});

export const curriculumLessonSchema = z.object({
  id: z.string(),
  level,
  number: z.number().int(),
  title: z.string(),
  reviewed: z.boolean(),
  counts,
  entries: z.array(lessonEntry),
  /** Neighbours for ← → navigation. */
  prevId: z.string().nullable(),
  nextId: z.string().nullable(),
});
export type CurriculumLesson = z.infer<typeof curriculumLessonSchema>;

/** IT words by project stage ("Từ IT theo giai đoạn", specs.md S17). */
export const brseGroupsSchema = z.object({
  groups: z.array(z.object({ stage: z.enum(BRSE_STAGES), counts, entries: z.array(lessonEntry) })),
});
export type BrseGroups = z.infer<typeof brseGroupsSchema>;

/** One lesson of the curriculum or one stage of the IT words; neither = the head of the queue. */
export const lessonsNextQuerySchema = z.object({
  lesson: z
    .string()
    .regex(/^l:n[1-5]-\d{2}$/)
    .optional(),
  stage: z.enum(BRSE_STAGES).optional(),
});

/** POST /api/items/:id/unlock – "học vượt" (specs.md S1.3): locked → available. */
export const unlockItemResponseSchema = z.object({
  itemId: z.string(),
  status: z.enum(ITEM_STATUSES),
});
export type UnlockItemResponse = z.infer<typeof unlockItemResponseSchema>;
