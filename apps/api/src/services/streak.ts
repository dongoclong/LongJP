/**
 * Streak and 有給 leave tickets – specs.md S3 (S3.4 settle, S3.6 record, S3.7 milestones).
 * - Counters live in settings.streakState; one `streak` row per study day touched.
 * - settleStreak(today) walks lastSettledDay+1 … today−1: completed days were counted when they
 *   were recorded; a run of missed days (outside a vacation) is covered by tickets only if there
 *   are enough for the whole run, otherwise the streak breaks and no ticket is spent.
 * - recordCompletion(today) settles first, then counts today once.
 * Results must equal a replay of docs/test-cases/streak.yaml.
 */
import { userSchema } from '@nihongo/db';
import {
  addStudyDays,
  type Celebration,
  MAX_LEAVE_TICKETS,
  MAX_VACATION_DAYS,
  nextRank,
  rankFor,
  ryuStage,
  SECRET_TITLE,
  type StreakResponse,
  type StudyDay,
  studyDaysBetween,
  TICKET_EVERY_DAYS,
  type Vacation,
} from '@nihongo/shared';
import { and, eq, inArray, like } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { deleteSetting, getSetting, setSetting } from './settings';

const STATE_KEY = 'streakState';
const VACATION_KEY = 'vacation';
const NOTICE_KEY = 'streakNotice';

export interface StreakState {
  current: number;
  best: number;
  tickets: number;
  /** Ryū-chan sleeps from a break until the next completed day. */
  sleeping: boolean;
  lastSettledDay: StudyDay | null;
}

const EMPTY: StreakState = {
  current: 0,
  best: 0,
  tickets: 0,
  sleeping: false,
  lastSettledDay: null,
};

export function readState(ctx: ServiceContext): StreakState {
  return { ...EMPTY, ...(getSetting<Partial<StreakState>>(ctx, STATE_KEY) ?? {}) };
}

function writeState(ctx: ServiceContext, state: StreakState): void {
  setSetting(ctx, STATE_KEY, state);
}

function vacationOf(ctx: ServiceContext): Vacation | null {
  return getSetting<Vacation>(ctx, VACATION_KEY) ?? null;
}

const inVacation = (v: Vacation | null, day: StudyDay) => !!v && day >= v.from && day <= v.to;

function dayRow(ctx: ServiceContext, day: StudyDay) {
  return ctx.user.select().from(userSchema.streak).where(eq(userSchema.streak.studyDay, day)).get();
}

function upsertDay(
  ctx: ServiceContext,
  day: StudyDay,
  values: Partial<{ completed: boolean; usedLeaveTicket: boolean; vacation: boolean }>,
): void {
  ctx.user
    .insert(userSchema.streak)
    .values({ studyDay: day, ...values })
    .onConflictDoUpdate({ target: userSchema.streak.studyDay, set: values })
    .run();
}

/** One completed day: +1, best, a ticket at every multiple of 7 (max 3). Returns true if a ticket came. */
function countDay(state: StreakState): boolean {
  state.current += 1;
  state.best = Math.max(state.best, state.current);
  state.sleeping = false;
  if (state.current % TICKET_EVERY_DAYS === 0 && state.tickets < MAX_LEAVE_TICKETS) {
    state.tickets += 1;
    return true;
  }
  return false;
}

/**
 * A run of missed days: covered when tickets ≥ length (one ticket per day), otherwise the streak
 * breaks and no ticket is spent. With no streak there is nothing to protect.
 */
function missRun(state: StreakState, days: StudyDay[]): { covered: StudyDay[]; broken: boolean } {
  if (days.length === 0 || state.current === 0) return { covered: [], broken: false };
  if (days.length <= state.tickets) {
    state.tickets -= days.length;
    return { covered: days, broken: false };
  }
  state.current = 0;
  state.sleeping = true;
  return { covered: [], broken: true };
}

export interface SettleResult {
  ticketDays: StudyDay[];
  broken: boolean;
}

/** S3.4 – settles every day before `today` not settled yet. Safe to call any number of times. */
export function settleStreak(ctx: ServiceContext, today: StudyDay): SettleResult {
  const state = readState(ctx);
  const result: SettleResult = { ticketDays: [], broken: false };
  const yesterday = addStudyDays(today, -1);
  if (state.lastSettledDay === null) {
    // first use: nothing before today counts
    writeState(ctx, { ...state, lastSettledDay: yesterday });
    return result;
  }
  if (state.lastSettledDay >= yesterday) return result;

  const vacation = vacationOf(ctx);
  ctx.userSqlite.transaction(() => {
    let run: StudyDay[] = [];
    const closeRun = () => {
      const r = missRun(state, run);
      for (const d of r.covered) upsertDay(ctx, d, { usedLeaveTicket: true });
      result.ticketDays.push(...r.covered);
      result.broken ||= r.broken;
      run = [];
    };
    for (
      let d = addStudyDays(state.lastSettledDay as StudyDay, 1);
      d <= yesterday;
      d = addStudyDays(d, 1)
    ) {
      const row = dayRow(ctx, d);
      if (row?.completed) {
        closeRun();
      } else if (row?.vacation || inVacation(vacation, d)) {
        closeRun();
        upsertDay(ctx, d, { vacation: true });
      } else {
        run.push(d);
      }
    }
    closeRun(); // a run reaching yesterday is judged on the days gone by (S3.4)
    state.lastSettledDay = yesterday;
    writeState(ctx, state);

    if (result.ticketDays.length > 0 || result.broken) {
      setSetting(ctx, NOTICE_KEY, { studyDay: today, ...result, best: state.best });
      ctx.user
        .insert(userSchema.notifications)
        .values({ kind: 'streak_settled', studyDay: today, channel: 'telegram' })
        .run();
    }
  })();
  return result;
}

/** S3.6 – today was completed (a Review/Lesson session ended). Idempotent within the day. */
export function recordCompletion(ctx: ServiceContext, today: StudyDay): Celebration | null {
  settleStreak(ctx, today);
  if (dayRow(ctx, today)?.completed) return null;

  const before = readState(ctx);
  const state = { ...before };
  const ticket = countDay(state);
  const stageBefore = ryuStage(before.current, before.best, false);
  const stageAfter = ryuStage(state.current, state.best, false);
  const rankBefore = rankFor(before.best);
  const rankAfter = rankFor(state.best);

  ctx.userSqlite.transaction(() => {
    upsertDay(ctx, today, { completed: true });
    writeState(ctx, state);
  })();

  const celebrate: Celebration = {
    stamp: true,
    stage: stageAfter !== stageBefore ? stageAfter : null,
    rank: rankAfter !== rankBefore ? rankAfter : null,
    secretTitle: before.best < SECRET_TITLE.from && state.best >= SECRET_TITLE.from,
    ticket,
    woke: before.sleeping,
  };
  if (celebrate.stage || celebrate.rank || celebrate.secretTitle || celebrate.ticket) {
    ctx.user
      .insert(userSchema.notifications)
      .values({ kind: 'milestone', studyDay: today, channel: 'telegram' })
      .run();
  }
  return celebrate;
}

/** S3.1 – a session counts only if Lesson/Review answers exist today (Practice/tests do not). */
export function answeredToday(ctx: ServiceContext, today: StudyDay): boolean {
  const logs = userSchema.reviewLogs;
  return !!ctx.user
    .select({ id: logs.id })
    .from(logs)
    .where(and(eq(logs.studyDay, today), inArray(logs.mode, ['lesson', 'review'])))
    .limit(1)
    .get();
}

// --- vacation (S3.5) ---------------------------------------------------------------------------

export function setVacation(ctx: ServiceContext, v: Vacation): void {
  const today = ctx.studyDay(ctx.now());
  if (v.from < today) {
    throw new AppError(400, 'VACATION_IN_PAST', 'A vacation cannot start before today');
  }
  if (v.to < v.from || studyDaysBetween(v.from, v.to) + 1 > MAX_VACATION_DAYS) {
    throw new AppError(400, 'VACATION_TOO_LONG', `A vacation is 1–${MAX_VACATION_DAYS} days`);
  }
  settleStreak(ctx, today);
  setSetting(ctx, VACATION_KEY, v);
}

/** Ends the vacation now: settled days stay vacation days, today onwards no longer are. */
export function cancelVacation(ctx: ServiceContext): void {
  const today = ctx.studyDay(ctx.now());
  settleStreak(ctx, today);
  const v = vacationOf(ctx);
  if (!v) return;
  if (v.from >= today) deleteSetting(ctx, VACATION_KEY);
  else setSetting(ctx, VACATION_KEY, { from: v.from, to: addStudyDays(today, -1) });
}

// --- read model --------------------------------------------------------------------------------

export function getStreak(ctx: ServiceContext, month?: string): StreakResponse {
  const today = ctx.studyDay(ctx.now());
  settleStreak(ctx, today);
  const state = readState(ctx);
  let vacation = vacationOf(ctx);
  if (vacation && vacation.to < today) vacation = null;
  const notice = getSetting<StreakResponse['notice']>(ctx, NOTICE_KEY);
  const m = month ?? today.slice(0, 7);
  const rows = ctx.user
    .select()
    .from(userSchema.streak)
    .where(like(userSchema.streak.studyDay, `${m}-%`))
    .all();
  const byDay = new Map(rows.map((r) => [r.studyDay, r]));
  const days: StreakResponse['days'] = [];
  for (let d = `${m}-01`; d.startsWith(m); d = addStudyDays(d, 1)) {
    const r = byDay.get(d);
    days.push({
      day: d,
      completed: r?.completed ?? false,
      ticket: r?.usedLeaveTicket ?? false,
      vacation: (r?.vacation ?? false) || (d >= today && inVacation(vacation, d)),
    });
  }
  const next = nextRank(state.best);
  return {
    studyDay: today,
    current: state.current,
    best: state.best,
    tickets: state.tickets,
    todayCompleted: dayRow(ctx, today)?.completed ?? false,
    stage: ryuStage(state.current, state.best, state.sleeping),
    rank: rankFor(state.best),
    nextRank: next ? { title: next.title, from: next.from } : null,
    secretTitle: state.best >= SECRET_TITLE.from,
    vacation,
    notice: notice && notice.studyDay === today ? notice : null,
    month: m,
    days,
  };
}

/** For the day-change timer: settle once per new study day. */
export function startStreakTimer(ctx: ServiceContext, everyMs = 60_000): () => void {
  let last = ctx.studyDay(ctx.now());
  settleStreak(ctx, last);
  const timer = setInterval(() => {
    const today = ctx.studyDay(ctx.now());
    if (today !== last) {
      last = today;
      try {
        settleStreak(ctx, today);
      } catch (err) {
        console.error('streak settle failed', err);
      }
    }
  }, everyMs);
  timer.unref();
  return () => clearInterval(timer);
}
