/**
 * Writing practice and role-play (specs.md S16 phần 2, S7.1, S4.2). Every exercise has its own
 * FSRS card in exercise_cards – outside the Review session and the Lesson new-card quota.
 * Long's answer is saved before any AI call; without AI (off, over the daily limit, failed) the
 * model answer is shown and Long grades himself.
 */

import { randomUUID } from 'node:crypto';
import { contentSchema, userSchema } from '@nihongo/db';
import {
  type AiGrade,
  type AiNotice,
  EXERCISE_KINDS,
  type ExerciseKind,
  type RatingName,
  ROLEPLAY_MAX_TURNS,
  type RoleplayReview,
  type SelfRating,
  type SpeakingPhraseAddRequest,
  type SpeakingScenarios,
  WRITING_NEW_PER_DAY,
  type WritingAttempt,
  type WritingExercise,
  type WritingNextResponse,
  type WritingSummary,
} from '@nihongo/shared';
import { and, eq, gte } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import type { AiProvider, RoleplayScenario, RoleplayTurn } from '../providers/ai/provider';
import { fromContent, fromLearnerAnswer } from '../providers/ai/safe-text';
import { recordUsage, usedToday } from '../providers/ai/usage';
import { registerPersonalPhrase } from './personal';
import { getSetting } from './settings';
import { newSrsState, type SrsState, schedule } from './srs';

export const WRITING_NEW_PER_DAY_KEY = 'writingNewPerDay';

export interface WritingAi {
  provider: AiProvider | null;
  dailyLimit: number;
}

type ExerciseRow = typeof contentSchema.exercises.$inferSelect;
type AttemptRow = typeof userSchema.exerciseAttempts.$inferSelect;
type StoredTurn = NonNullable<AttemptRow['turns']>[number];

interface RoleplayData {
  aiRole: string;
  userRole: string;
  goalVi: string;
  opening: string;
  turns: { modelJa: string; hintVi?: string }[];
}

const SELF_TO_RATING: Record<SelfRating, RatingName> = {
  good: 'Good',
  ok: 'Hard',
  'not-yet': 'Again',
};
const VERDICT_TO_RATING = { correct: 'Good', near: 'Hard', wrong: 'Again' } as const;

const roleplayData = (x: ExerciseRow) =>
  x.kind === 'roleplay' ? (x.data as unknown as RoleplayData | null) : null;
const checklist = (x: ExerciseRow) =>
  x.kind === 'email' ? ((x.data as { checklist?: string[] } | null)?.checklist ?? []) : [];
/** translate-ja key terms (S18 G3). */
const terms = (x: ExerciseRow) =>
  x.kind === 'translate-ja'
    ? ((x.data as { terms?: { ja: string; vi: string }[] } | null)?.terms ?? [])
    : [];
/** Something to grade against without AI (S7.1): model answers, or model turns of a role-play. */
const selfGradable = (x: ExerciseRow) =>
  x.modelAnswers.length > 0 || (roleplayData(x)?.turns.length ?? 0) > 0;
const maxTurns = (x: ExerciseRow, mode: 'ai' | 'self') =>
  mode === 'ai'
    ? ROLEPLAY_MAX_TURNS
    : Math.min(ROLEPLAY_MAX_TURNS, roleplayData(x)?.turns.length ?? 0);
const userTurns = (turns: StoredTurn[]) => turns.filter((t) => t.role === 'user').length;

// ---------- AI availability ----------

function aiState(
  ctx: ServiceContext,
  ai: WritingAi,
): { mode: 'ai' | 'self'; notice: AiNotice | null } {
  if (!ai.provider) return { mode: 'self', notice: 'disabled' };
  if (usedToday(ctx) >= ai.dailyLimit) return { mode: 'self', notice: 'limit' };
  return { mode: 'ai', notice: null };
}

/** Runs one AI call; null (and the reason) when AI is unavailable or failed – never throws. */
async function callAi<T>(
  ctx: ServiceContext,
  ai: WritingAi,
  call: (
    p: AiProvider,
  ) => Promise<{ result: T; usage: { inputTokens: number; outputTokens: number } }>,
): Promise<{ result: T } | { notice: AiNotice }> {
  const state = aiState(ctx, ai);
  if (state.mode === 'self' || !ai.provider) return { notice: state.notice ?? 'disabled' };
  try {
    const { result, usage } = await call(ai.provider);
    recordUsage(ctx, usage);
    return { result };
  } catch (err) {
    // the kind of failure only, never the prompt or the answer (S11)
    console.error('ai writing failed:', (err as Error).name);
    return { notice: 'error' };
  }
}

// ---------- exercises, cards, quota ----------

function reviewedExercises(ctx: ServiceContext, kind?: ExerciseKind): ExerciseRow[] {
  const x = contentSchema.exercises;
  return ctx.content
    .select()
    .from(x)
    .where(kind ? and(eq(x.reviewed, true), eq(x.kind, kind)) : eq(x.reviewed, true))
    .orderBy(x.sortKey)
    .all();
}

function getExercise(ctx: ServiceContext, id: string): ExerciseRow {
  const x = contentSchema.exercises;
  const row = ctx.content
    .select()
    .from(x)
    .where(and(eq(x.id, id), eq(x.reviewed, true)))
    .get();
  if (!row) throw new AppError(404, 'EXERCISE_NOT_FOUND', `No exercise ${id}`);
  return row;
}

const allCards = (ctx: ServiceContext) =>
  new Map(
    ctx.user
      .select()
      .from(userSchema.exerciseCards)
      .all()
      .map((c) => [c.exerciseId, c]),
  );

export function writingNewPerDay(ctx: ServiceContext): number {
  const value = getSetting<unknown>(ctx, WRITING_NEW_PER_DAY_KEY);
  const n =
    typeof value === 'number' && Number.isFinite(value) ? value : WRITING_NEW_PER_DAY.default;
  return Math.min(WRITING_NEW_PER_DAY.max, Math.max(WRITING_NEW_PER_DAY.min, Math.round(n)));
}

/** Exercise cards created during the current study day. */
function newToday(ctx: ServiceContext): number {
  const now = ctx.now();
  const today = ctx.studyDay(now);
  const since = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  return ctx.user
    .select({ createdAt: userSchema.exerciseCards.createdAt })
    .from(userSchema.exerciseCards)
    .where(gte(userSchema.exerciseCards.createdAt, since))
    .all()
    .filter((c) => ctx.studyDay(new Date(c.createdAt)) === today).length;
}

function applyRating(ctx: ServiceContext, exerciseId: string, rating: RatingName): string {
  const now = ctx.now();
  const t = userSchema.exerciseCards;
  const existing = ctx.user.select().from(t).where(eq(t.exerciseId, exerciseId)).get();
  const state: SrsState = existing ?? newSrsState(now);
  const next = schedule(state, rating, now);
  ctx.user
    .insert(t)
    .values({ exerciseId, ...next, createdAt: now.toISOString() })
    .onConflictDoUpdate({ target: t.exerciseId, set: next })
    .run();
  return next.due;
}

// ---------- summary / next ----------

export function writingSummary(ctx: ServiceContext, ai: WritingAi): WritingSummary {
  const { mode, notice } = aiState(ctx, ai);
  const now = ctx.now().toISOString();
  const cards = allCards(ctx);
  const perDay = writingNewPerDay(ctx);
  const used = newToday(ctx);
  const remaining = Math.max(0, perDay - used);
  const all = reviewedExercises(ctx);
  return {
    mode,
    aiNotice: notice,
    kinds: EXERCISE_KINDS.map((kind) => {
      const ofKind = all.filter((x) => x.kind === kind);
      const usable = ofKind.filter((x) => mode === 'ai' || selfGradable(x));
      const due = usable.filter((x) => {
        const c = cards.get(x.id);
        return c !== undefined && c.due <= now;
      }).length;
      const fresh = usable.filter((x) => !cards.has(x.id)).length;
      return {
        kind,
        due,
        fresh: Math.min(fresh, remaining),
        needsAi: ofKind.length - usable.length,
      };
    }),
    newToday: used,
    newPerDay: perDay,
  };
}

function toExercise(x: ExerciseRow, isNew: boolean): WritingExercise {
  const rp = roleplayData(x);
  return {
    id: x.id,
    kind: x.kind,
    jlptLevel: x.jlptLevel,
    register: x.register,
    title: x.title,
    promptVi: x.promptVi,
    sourceJa: x.sourceJa,
    checklist: checklist(x),
    roleplay: rp
      ? {
          aiRole: rp.aiRole,
          userRole: rp.userRole,
          goalVi: rp.goalVi,
          opening: rp.opening,
          maxTurns: ROLEPLAY_MAX_TURNS,
        }
      : null,
    isNew,
  };
}

/** Due exercises first (earliest due), then new ones in content order within today's quota. */
export function nextExercise(
  ctx: ServiceContext,
  ai: WritingAi,
  kind?: ExerciseKind,
): WritingNextResponse {
  const { mode } = aiState(ctx, ai);
  const now = ctx.now().toISOString();
  const cards = allCards(ctx);
  const usable = reviewedExercises(ctx, kind).filter((x) => mode === 'ai' || selfGradable(x));
  const due = usable
    .filter((x) => {
      const c = cards.get(x.id);
      return c !== undefined && c.due <= now;
    })
    .sort((a, b) => (cards.get(a.id)?.due ?? '').localeCompare(cards.get(b.id)?.due ?? ''));
  if (due[0]) return { exercise: toExercise(due[0], false), reason: null };
  const fresh = usable.find((x) => !cards.has(x.id));
  if (!fresh) return { exercise: null, reason: usable.length > 0 ? 'done' : 'empty' };
  if (newToday(ctx) >= writingNewPerDay(ctx)) return { exercise: null, reason: 'new-limit' };
  return { exercise: toExercise(fresh, true), reason: null };
}

// ---------- attempts ----------

function getAttempt(ctx: ServiceContext, id: number): AttemptRow {
  const t = userSchema.exerciseAttempts;
  const row = ctx.user.select().from(t).where(eq(t.id, id)).get();
  if (!row) throw new AppError(404, 'ATTEMPT_NOT_FOUND', `No attempt ${id}`);
  return row;
}

function updateAttempt(
  ctx: ServiceContext,
  id: number,
  set: Partial<typeof userSchema.exerciseAttempts.$inferInsert>,
): AttemptRow {
  const t = userSchema.exerciseAttempts;
  ctx.user.update(t).set(set).where(eq(t.id, id)).run();
  return getAttempt(ctx, id);
}

/** Closes an attempt with a rating and schedules the exercise. */
function grade(
  ctx: ServiceContext,
  attempt: AttemptRow,
  rating: RatingName,
  extra: Partial<typeof userSchema.exerciseAttempts.$inferInsert> = {},
) {
  const nextDue = applyRating(ctx, attempt.exerciseId, rating);
  const row = updateAttempt(ctx, attempt.id, {
    ...extra,
    status: 'done',
    rating,
    gradedAt: ctx.now().toISOString(),
  });
  return { row, nextDue };
}

const finished = (x: ExerciseRow, a: AttemptRow) => {
  const turns = a.turns ?? [];
  return turns.at(-1)?.end === true || userTurns(turns) >= maxTurns(x, a.mode);
};

function view(
  x: ExerciseRow,
  a: AttemptRow,
  extra: { aiNotice?: AiNotice | null; nextDue?: string | null } = {},
): WritingAttempt {
  const isRoleplay = x.kind === 'roleplay';
  const rp = roleplayData(x);
  const turns = a.turns ?? [];
  const done = isRoleplay ? finished(x, a) : false;
  const aiGrade = !isRoleplay ? ((a.aiResult as unknown as AiGrade | null) ?? null) : null;
  const n = userTurns(turns);
  const showModel = a.status !== 'retry';
  return {
    attemptId: a.id,
    exerciseId: a.exerciseId,
    kind: x.kind,
    mode: a.mode,
    status: a.status,
    aiNotice: extra.aiNotice ?? null,
    grade: aiGrade && a.status === 'retry' ? { ...aiGrade, suggestion_ja: '' } : aiGrade,
    modelAnswers: showModel && !isRoleplay ? x.modelAnswers : [],
    terms: showModel ? terms(x) : [],
    rating: a.rating ?? null,
    nextDue: extra.nextDue ?? null,
    turns: isRoleplay ? turns.map((t) => ({ role: t.role, text: t.text })) : null,
    turnsLeft: isRoleplay ? Math.max(0, maxTurns(x, a.mode) - n) : null,
    finished: done,
    modelTurns:
      isRoleplay && a.mode === 'self'
        ? (rp?.turns ?? [])
            .slice(0, done ? undefined : n)
            .map((t) => ({ modelJa: t.modelJa, hintVi: t.hintVi ?? null }))
        : [],
    nextHintVi: isRoleplay && a.mode === 'self' && !done ? (rp?.turns[n]?.hintVi ?? null) : null,
    review: isRoleplay ? ((a.aiResult as unknown as RoleplayReview | null) ?? null) : null,
  };
}

export function getWritingAttempt(ctx: ServiceContext, id: number): WritingAttempt {
  const a = getAttempt(ctx, id);
  return view(getExercise(ctx, a.exerciseId), a);
}

const writingTask = (x: ExerciseRow) => ({
  kind: x.kind as Exclude<ExerciseKind, 'roleplay'>,
  register: x.register,
  promptVi: fromContent(x.promptVi),
  sourceJa: x.sourceJa ? fromContent(x.sourceJa) : null,
  checklist: checklist(x).map(fromContent),
  modelAnswers: x.modelAnswers.map(fromContent),
  terms: terms(x).map((term) => ({ ja: fromContent(term.ja), vi: fromContent(term.vi) })),
});

/** First answer to a translate (either way) / register / email exercise. */
export async function answerExercise(
  ctx: ServiceContext,
  ai: WritingAi,
  exerciseId: string,
  answer: string,
): Promise<WritingAttempt> {
  const x = getExercise(ctx, exerciseId);
  if (x.kind === 'roleplay') {
    throw new AppError(409, 'USE_ROLEPLAY', 'Role-play is played turn by turn');
  }
  const { mode } = aiState(ctx, ai);
  // saved before any AI call (S7.1)
  const created = ctx.user
    .insert(userSchema.exerciseAttempts)
    .values({
      exerciseId,
      kind: x.kind,
      mode,
      status: 'open',
      answer,
      createdAt: ctx.now().toISOString(),
    })
    .returning()
    .get();
  const r = await callAi(ctx, ai, (p) => p.gradeWriting(writingTask(x), fromLearnerAnswer(answer)));
  if ('notice' in r) {
    return view(x, updateAttempt(ctx, created.id, { mode: 'self' }), { aiNotice: r.notice });
  }
  const g = r.result;
  if (g.verdict === 'near') {
    return view(
      x,
      updateAttempt(ctx, created.id, {
        mode: 'ai',
        status: 'retry',
        verdict: 'near',
        aiResult: g as unknown as Record<string, unknown>,
      }),
    );
  }
  const { row, nextDue } = grade(ctx, created, g.verdict === 'correct' ? 'Good' : 'Again', {
    mode: 'ai',
    verdict: g.verdict,
    aiResult: g as unknown as Record<string, unknown>,
  });
  return view(x, row, { nextDue });
}

/** The one second try after AI said `near` (S4.2): correct → Hard, otherwise Again. */
export async function retryExercise(
  ctx: ServiceContext,
  ai: WritingAi,
  attemptId: number,
  answer: string,
): Promise<WritingAttempt> {
  const a = getAttempt(ctx, attemptId);
  if (a.status !== 'retry') throw new AppError(409, 'NOT_RETRY', 'This attempt takes no retry');
  const x = getExercise(ctx, a.exerciseId);
  const saved = updateAttempt(ctx, a.id, { retryAnswer: answer });
  const r = await callAi(ctx, ai, (p) => p.gradeWriting(writingTask(x), fromLearnerAnswer(answer)));
  if ('notice' in r) {
    return view(x, updateAttempt(ctx, a.id, { mode: 'self', status: 'open' }), {
      aiNotice: r.notice,
    });
  }
  const { row, nextDue } = grade(ctx, saved, r.result.verdict === 'correct' ? 'Hard' : 'Again', {
    aiResult: r.result as unknown as Record<string, unknown>,
  });
  return view(x, row, { nextDue });
}

/** Self-grade after seeing the model answer (AI off/limit/error): Tốt/Tạm/Chưa → Good/Hard/Again. */
export function selfGradeExercise(
  ctx: ServiceContext,
  attemptId: number,
  selfRating: SelfRating,
): WritingAttempt {
  const a = getAttempt(ctx, attemptId);
  const x = getExercise(ctx, a.exerciseId);
  if (a.status !== 'open' || a.mode !== 'self') {
    throw new AppError(409, 'NOT_SELF_GRADED', 'This attempt is not waiting for a self-grade');
  }
  if (x.kind === 'roleplay' && !finished(x, a)) {
    throw new AppError(409, 'ROLEPLAY_RUNNING', 'Finish the conversation first');
  }
  const { row, nextDue } = grade(ctx, a, SELF_TO_RATING[selfRating], { selfRating });
  return view(x, row, { nextDue });
}

// ---------- role-play ----------

function scenario(x: ExerciseRow): RoleplayScenario {
  const rp = roleplayData(x);
  if (!rp) throw new AppError(409, 'NOT_ROLEPLAY', `${x.id} is not a role-play`);
  return {
    register: x.register,
    promptVi: fromContent(x.promptVi),
    aiRole: fromContent(rp.aiRole),
    userRole: fromContent(rp.userRole),
    goalVi: fromContent(rp.goalVi),
    maxTurns: ROLEPLAY_MAX_TURNS,
  };
}

/** AI lines come from content/ or an earlier AI reply; user lines are Long's own answers. */
const safeTurns = (turns: StoredTurn[]): RoleplayTurn[] =>
  turns.map((t) => ({
    role: t.role,
    text: t.role === 'ai' ? fromContent(t.text) : fromLearnerAnswer(t.text),
  }));

export function startRoleplay(
  ctx: ServiceContext,
  ai: WritingAi,
  exerciseId: string,
): WritingAttempt {
  const x = getExercise(ctx, exerciseId);
  const rp = roleplayData(x);
  if (!rp) throw new AppError(409, 'NOT_ROLEPLAY', `${exerciseId} is not a role-play`);
  const { mode, notice } = aiState(ctx, ai);
  const row = ctx.user
    .insert(userSchema.exerciseAttempts)
    .values({
      exerciseId,
      kind: 'roleplay',
      mode,
      status: 'open',
      turns: [{ role: 'ai', text: rp.opening }],
      createdAt: ctx.now().toISOString(),
    })
    .returning()
    .get();
  return view(x, row, { aiNotice: notice });
}

function openRoleplay(ctx: ServiceContext, attemptId: number) {
  const a = getAttempt(ctx, attemptId);
  const x = getExercise(ctx, a.exerciseId);
  if (x.kind !== 'roleplay' || a.status !== 'open') {
    throw new AppError(409, 'ROLEPLAY_CLOSED', 'This conversation is closed');
  }
  return { a, x };
}

/** Long's next line; in AI mode the partner answers. AI unavailable → the rest is self mode. */
export async function roleplayTurn(
  ctx: ServiceContext,
  ai: WritingAi,
  attemptId: number,
  text: string,
): Promise<WritingAttempt> {
  const { a, x } = openRoleplay(ctx, attemptId);
  if (finished(x, a)) throw new AppError(409, 'ROLEPLAY_FINISHED', 'No turn left');
  const turns: StoredTurn[] = [...(a.turns ?? []), { role: 'user', text }];
  let row = updateAttempt(ctx, a.id, { turns }); // saved first
  if (row.mode === 'self') return view(x, row);
  const max = maxTurns(x, 'ai');
  const r = await callAi(ctx, ai, (p) => p.roleplayReply(scenario(x), safeTurns(turns)));
  if ('notice' in r) {
    return view(x, updateAttempt(ctx, a.id, { mode: 'self' }), { aiNotice: r.notice });
  }
  const end = r.result.done || userTurns(turns) >= max;
  row = updateAttempt(ctx, a.id, {
    turns: [...turns, { role: 'ai', text: r.result.reply_ja, ...(end && { end: true }) }],
  });
  return view(x, row);
}

/** Ends the conversation: AI review → rating, or (self mode) all model turns for a self-grade. */
export async function finishRoleplay(
  ctx: ServiceContext,
  ai: WritingAi,
  attemptId: number,
): Promise<WritingAttempt> {
  const { a, x } = openRoleplay(ctx, attemptId);
  const turns = a.turns ?? [];
  if (userTurns(turns) === 0) throw new AppError(409, 'ROLEPLAY_EMPTY', 'Say something first');
  const closed: StoredTurn[] = finished(x, a)
    ? turns
    : [...turns.slice(0, -1), { ...(turns.at(-1) as StoredTurn), end: true }];
  const row = updateAttempt(ctx, a.id, { turns: closed });
  if (row.mode === 'self') return view(x, row);
  const r = await callAi(ctx, ai, (p) => p.reviewRoleplay(scenario(x), safeTurns(closed)));
  if ('notice' in r) {
    return view(x, updateAttempt(ctx, a.id, { mode: 'self' }), { aiNotice: r.notice });
  }
  const graded = grade(ctx, row, VERDICT_TO_RATING[r.result.verdict], {
    verdict: r.result.verdict,
    aiResult: r.result as unknown as Record<string, unknown>,
  });
  return view(x, graded.row, { nextDue: graded.nextDue });
}

// ---------- Nói với AI (specs.md S19 "Chi tiết (c)") ----------

/** The role-play scenarios Long can pick to speak; the same engine as typed role-play. */
export function roleplayScenarios(ctx: ServiceContext, ai: WritingAi): SpeakingScenarios {
  return {
    aiNotice: aiState(ctx, ai).notice,
    scenarios: reviewedExercises(ctx, 'roleplay').flatMap((x) => {
      const rp = roleplayData(x);
      return rp
        ? [
            {
              exerciseId: x.id,
              jlptLevel: x.jlptLevel,
              register: x.register,
              promptVi: x.promptVi,
              aiRole: rp.aiRole,
              userRole: rp.userRole,
              goalVi: rp.goalVi,
            },
          ]
        : [];
    }),
  };
}

/**
 * "Thêm vào hàng ôn" (S13): one better sentence of the AI review becomes a personal phrase
 * (origin 'speaking', AI suggested) at the head of the lesson queue. Each line once.
 */
export function addSpeakingPhrase(
  ctx: ServiceContext,
  attemptId: number,
  req: SpeakingPhraseAddRequest,
): { itemId: string } {
  const a = getAttempt(ctx, attemptId);
  const x = getExercise(ctx, a.exerciseId);
  const review = a.aiResult as unknown as RoleplayReview | null;
  if (x.kind !== 'roleplay' || !review?.better?.[req.index]) {
    throw new AppError(404, 'SUGGESTION_NOT_FOUND', `No suggestion ${req.index}`);
  }
  const u = userSchema.userItems;
  const taken = ctx.user
    .select()
    .from(u)
    .where(eq(u.origin, 'speaking'))
    .all()
    .some((row) => row.data.attemptId === attemptId && row.data.index === req.index);
  if (taken) throw new AppError(409, 'ALREADY_ADDED', 'This sentence is already added');
  const itemId = `u:${randomUUID()}`;
  ctx.user
    .insert(u)
    .values({
      itemId,
      origin: 'speaking',
      data: {
        attemptId,
        index: req.index,
        situation: x.promptVi,
        recorded: req.recorded,
        correct: req.correct,
        aiSuggested: true,
      },
      createdAt: ctx.now().toISOString(),
    })
    .run();
  registerPersonalPhrase(ctx, itemId);
  return { itemId };
}
