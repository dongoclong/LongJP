/**
 * Streak, leave tickets (有給休暇), Ryū-chan, ranks – business.md §10.1, specs.md S3, S3.7.
 * Rank names are the ones of business.md §10.1 (company titles Long should know as a BrSE).
 */
import { z } from 'zod';

export const MAX_LEAVE_TICKETS = 3;
/** A ticket each time currentStreak reaches a multiple of this. */
export const TICKET_EVERY_DAYS = 7;
export const MAX_VACATION_DAYS = 14;

/** Ryū-chan stages by currentStreak (design/stickers/README.md); sticker file = `ryu-${index}-${key}`. */
export const RYU_STAGES = [
  { key: 'egg', from: 0 },
  { key: 'hatched', from: 3 },
  { key: 'horns', from: 7 },
  { key: 'wings', from: 14 },
  { key: 'flying', from: 30 },
  { key: 'adult', from: 100 },
] as const;
export type RyuStage = (typeof RYU_STAGES)[number]['key'] | 'sleeping';

/** Ranks by bestStreak – never demoted (S3.2). */
export const RANKS = [
  { title: '新入社員', from: 3 },
  { title: '主任', from: 7 },
  { title: '係長', from: 14 },
  { title: '課長', from: 30 },
  { title: '部長', from: 60 },
  { title: '本部長', from: 80 },
  { title: '社長', from: 100 },
  { title: '会長', from: 365 },
] as const;
export type Rank = (typeof RANKS)[number]['title'];

/** Hidden title at bestStreak ≥ 100 (business.md §10.1). */
export const SECRET_TITLE = { title: 'イケメンBrSE', from: 100 } as const;

export function rankFor(best: number): Rank | null {
  return [...RANKS].reverse().find((r) => best >= r.from)?.title ?? null;
}

export function nextRank(best: number): { title: Rank; from: number } | null {
  return RANKS.find((r) => best < r.from) ?? null;
}

/** Stage of Ryū-chan; after a break it wakes up no lower than "hatched" once best ≥ 3 (S3.2). */
export function ryuStage(current: number, best: number, sleeping: boolean): RyuStage {
  if (sleeping) return 'sleeping';
  const index = RYU_STAGES.reduce((at, s, i) => (current >= s.from ? i : at), 0);
  const floor = best >= (RYU_STAGES[1]?.from ?? 3) ? 1 : 0;
  return (RYU_STAGES[Math.max(index, floor)] as (typeof RYU_STAGES)[number]).key;
}

const studyDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const stage = z.enum(['egg', 'hatched', 'horns', 'wings', 'flying', 'adult', 'sleeping']);
const rank = z.enum(RANKS.map((r) => r.title) as [Rank, ...Rank[]]);

export const vacationSchema = z.object({ from: studyDay, to: studyDay });
export type Vacation = z.infer<typeof vacationSchema>;

export const streakDaySchema = z.object({
  day: studyDay,
  completed: z.boolean(),
  ticket: z.boolean(),
  vacation: z.boolean(),
});

export const streakResponseSchema = z.object({
  studyDay,
  current: z.number().int(),
  best: z.number().int(),
  tickets: z.number().int(),
  todayCompleted: z.boolean(),
  stage,
  rank: rank.nullable(),
  nextRank: z.object({ title: rank, from: z.number().int() }).nullable(),
  secretTitle: z.boolean(),
  vacation: vacationSchema.nullable(),
  /** What the last settle did, shown on the Dashboard on that study day (S3.7). */
  notice: z
    .object({
      studyDay,
      ticketDays: z.array(studyDay),
      broken: z.boolean(),
      best: z.number().int(),
    })
    .nullable(),
  /** Days of the stamp card month (`month` = YYYY-MM). */
  month: z.string(),
  days: z.array(streakDaySchema),
});
export type StreakResponse = z.infer<typeof streakResponseSchema>;

export const celebrationSchema = z.object({
  /** First completion of the study day – the hanko goes on the stamp card. */
  stamp: z.boolean(),
  stage: stage.nullable(),
  rank: rank.nullable(),
  secretTitle: z.boolean(),
  ticket: z.boolean(),
  /** Ryū-chan woke up after a broken streak. */
  woke: z.boolean(),
});
export type Celebration = z.infer<typeof celebrationSchema>;

export const completeStreakResponseSchema = z.object({
  /** false when there was no Lesson/Review answer today (nothing recorded). */
  recorded: z.boolean(),
  /** null on the 2nd, 3rd… session of the day. */
  celebrate: celebrationSchema.nullable(),
  streak: streakResponseSchema,
});
export type CompleteStreakResponse = z.infer<typeof completeStreakResponseSchema>;

export const streakQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});
export const setVacationRequestSchema = vacationSchema.strict();
