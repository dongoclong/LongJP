/**
 * Reading comprehension (specs.md S18 G2). Every reviewed `reading` passage has its own FSRS card
 * in reading_cards – outside the Review session and the Lesson new-card quota. The server grades:
 * answers are never sent before the submit. All right → Good, any wrong → Again.
 * Not a study day for the streak (like writing).
 */
import { contentSchema, userSchema } from '@nihongo/db';
import {
  type RatingName,
  READING_AVG_OF,
  READING_NEW_PER_DAY,
  READING_TREND_SIZE,
  type ReadingAnswerRequest,
  type ReadingNextResponse,
  type ReadingPassage,
  type ReadingResult,
  type ReadingSummary,
  readingSpeed,
  readingSuggestedSeconds,
} from '@nihongo/shared';
import { and, desc, eq, gte } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { getSetting } from './settings';
import { newSrsState, type SrsState, schedule } from './srs';

export const READING_NEW_PER_DAY_KEY = 'readingNewPerDay';

/** Question as stored in content.db (content YAML: `answer` is 1-based). */
interface StoredQuestion {
  id: string;
  promptJa: string;
  choices: string[];
  answer: number;
}

interface PassageRow {
  id: string;
  jlptLevel: ReadingPassage['jlptLevel'];
  register: ReadingPassage['register'];
  ja: string;
  vi: string | null;
  charCount: number;
  questions: StoredQuestion[];
}

/** Reviewed, not deprecated `reading` passages in content order (S18 G2, S8.2). */
export function reviewedPassages(ctx: ServiceContext, id?: string): PassageRow[] {
  const i = contentSchema.items;
  const p = contentSchema.passages;
  const where = [eq(i.reviewed, true), eq(i.deprecated, false), eq(p.kind, 'reading')];
  if (id) where.push(eq(i.id, id));
  return ctx.content
    .select({
      id: i.id,
      jlptLevel: i.jlptLevel,
      register: i.register,
      ja: p.ja,
      vi: p.vi,
      charCount: p.charCount,
      questions: p.questions,
    })
    .from(p)
    .innerJoin(i, eq(i.id, p.itemId))
    .where(and(...where))
    .orderBy(i.sortKey)
    .all()
    .map((r) => ({ ...r, questions: r.questions as StoredQuestion[] }));
}

function getPassage(ctx: ServiceContext, id: string): PassageRow {
  const row = reviewedPassages(ctx, id)[0];
  if (!row) throw new AppError(404, 'PASSAGE_NOT_FOUND', `No passage ${id}`);
  return row;
}

const suggested = (p: PassageRow) =>
  readingSuggestedSeconds(p.charCount, p.questions.length, p.jlptLevel);

const allCards = (ctx: ServiceContext) =>
  new Map(
    ctx.user
      .select()
      .from(userSchema.readingCards)
      .all()
      .map((c) => [c.passageId, c]),
  );

export function readingNewPerDay(ctx: ServiceContext): number {
  const value = getSetting<unknown>(ctx, READING_NEW_PER_DAY_KEY);
  const n =
    typeof value === 'number' && Number.isFinite(value) ? value : READING_NEW_PER_DAY.default;
  return Math.min(READING_NEW_PER_DAY.max, Math.max(READING_NEW_PER_DAY.min, Math.round(n)));
}

/** Reading cards created during the current study day. */
function newToday(ctx: ServiceContext): number {
  const now = ctx.now();
  const today = ctx.studyDay(now);
  const since = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  return ctx.user
    .select({ createdAt: userSchema.readingCards.createdAt })
    .from(userSchema.readingCards)
    .where(gte(userSchema.readingCards.createdAt, since))
    .all()
    .filter((c) => ctx.studyDay(new Date(c.createdAt)) === today).length;
}

// ---------- summary / next ----------

export function readingSummary(ctx: ServiceContext): ReadingSummary {
  const now = ctx.now().toISOString();
  const cards = allCards(ctx);
  const passages = reviewedPassages(ctx);
  const perDay = readingNewPerDay(ctx);
  const used = newToday(ctx);
  const recent = ctx.user
    .select()
    .from(userSchema.readingAttempts)
    .orderBy(desc(userSchema.readingAttempts.createdAt), desc(userSchema.readingAttempts.id))
    .limit(READING_TREND_SIZE)
    .all();
  const forAvg = recent.slice(0, READING_AVG_OF);
  return {
    due: passages.filter((p) => {
      const c = cards.get(p.id);
      return c !== undefined && c.due <= now;
    }).length,
    fresh: Math.min(passages.filter((p) => !cards.has(p.id)).length, Math.max(0, perDay - used)),
    newToday: used,
    newPerDay: perDay,
    total: passages.length,
    trend: recent.reverse().map((a) => ({
      attemptId: a.id,
      studyDay: ctx.studyDay(new Date(a.createdAt)),
      passageId: a.passageId,
      cpm: a.cpm,
      correct: a.correct,
      total: a.total,
    })),
    avgCpm:
      forAvg.length > 0
        ? Math.round(forAvg.reduce((sum, a) => sum + a.cpm, 0) / forAvg.length)
        : null,
  };
}

function toPassage(p: PassageRow, isNew: boolean): ReadingPassage {
  return {
    id: p.id,
    jlptLevel: p.jlptLevel,
    register: p.register,
    ja: p.ja,
    charCount: p.charCount,
    suggestedSeconds: suggested(p),
    questions: p.questions.map((q) => ({ id: q.id, promptJa: q.promptJa, choices: q.choices })),
    isNew,
  };
}

/** Due passages first (earliest due), then new ones in content order within today's quota. */
export function nextPassage(ctx: ServiceContext): ReadingNextResponse {
  const now = ctx.now().toISOString();
  const cards = allCards(ctx);
  const passages = reviewedPassages(ctx);
  const due = passages
    .filter((p) => {
      const c = cards.get(p.id);
      return c !== undefined && c.due <= now;
    })
    .sort((a, b) => (cards.get(a.id)?.due ?? '').localeCompare(cards.get(b.id)?.due ?? ''));
  if (due[0]) return { passage: toPassage(due[0], false), reason: null };
  const fresh = passages.find((p) => !cards.has(p.id));
  if (!fresh) return { passage: null, reason: passages.length > 0 ? 'done' : 'empty' };
  if (newToday(ctx) >= readingNewPerDay(ctx)) return { passage: null, reason: 'new-limit' };
  return { passage: toPassage(fresh, true), reason: null };
}

// ---------- submit ----------

function applyRating(ctx: ServiceContext, passageId: string, rating: RatingName): string {
  const now = ctx.now();
  const t = userSchema.readingCards;
  const existing = ctx.user.select().from(t).where(eq(t.passageId, passageId)).get();
  const state: SrsState = existing ?? newSrsState(now);
  const next = schedule(state, rating, now);
  ctx.user
    .insert(t)
    .values({ passageId, ...next, createdAt: now.toISOString() })
    .onConflictDoUpdate({ target: t.passageId, set: next })
    .run();
  return next.due;
}

/**
 * Grades one submit. Any passage may be redone (due or not); a passage never submitted counts
 * against today's new limit.
 */
export function submitReading(ctx: ServiceContext, req: ReadingAnswerRequest): ReadingResult {
  const p = getPassage(ctx, req.passageId);
  if (req.answers.length !== p.questions.length) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Expected ${p.questions.length} answers, got ${req.answers.length}`,
    );
  }
  const isNew = !allCards(ctx).has(p.id);
  if (isNew && newToday(ctx) >= readingNewPerDay(ctx)) {
    throw new AppError(409, 'READING_NEW_LIMIT', 'New passage limit reached for today');
  }
  const questions = p.questions.map((q, n) => {
    const chosen = req.answers[n] ?? null;
    const answer = q.answer - 1;
    return {
      id: q.id,
      promptJa: q.promptJa,
      choices: q.choices,
      answer,
      chosen,
      correct: chosen === answer,
    };
  });
  const correct = questions.filter((q) => q.correct).length;
  const total = questions.length;
  const rating: RatingName = correct === total ? 'Good' : 'Again';
  const cpm = readingSpeed(p.charCount, req.seconds);

  const due = ctx.user.transaction(() => {
    ctx.user
      .insert(userSchema.readingAttempts)
      .values({
        passageId: p.id,
        answers: req.answers.map((a) => a ?? null),
        correct,
        total,
        seconds: req.seconds,
        charCount: p.charCount,
        cpm,
        rating,
        createdAt: ctx.now().toISOString(),
      })
      .run();
    return applyRating(ctx, p.id, rating);
  });

  return {
    passageId: p.id,
    correct,
    total,
    rating,
    due,
    seconds: req.seconds,
    suggestedSeconds: suggested(p),
    cpm,
    vi: p.vi,
    questions,
  };
}
