/**
 * Proactive Telegram messages – specs.md S15, S15.1. tick() runs every minute:
 * - ≤ maxPerDay (3) per study day, in priority order streak_warning > morning > milestone >
 *   test_result > tip; a lower one is dropped when there is no room (never sent the next day);
 * - before 21:00 on a day not yet studied (and not on vacation) one slot stays free for the
 *   streak reminder;
 * - each message is written to `notifications` (sent_at) BEFORE it is sent, so a restart never
 *   sends it twice; a failed send is logged, not retried;
 * - nothing is sent late, except the morning message until 12:00.
 * Mining text and real-talk items never reach this file (S11): it only reads counts and content/.
 */
import { userSchema } from '@nihongo/db';
import { type ProactiveKind, TELEGRAM_DEFAULTS } from '@nihongo/shared';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { storyToRead } from '../services/culture';
import { getDashboard } from '../services/dashboard';
import { getStreak } from '../services/streak';
import { getTelegramSettings } from '../services/telegram-settings';
import { testsDue } from '../services/tests';
import { getTips } from '../services/tips';
import { shortDay } from './format';
import { T } from './texts';

/** Where proactive messages go (architecture.md §7 NotificationChannel). */
export interface NotificationChannel {
  send(text: string): Promise<void>;
}

/** A scheduled time is only honoured this long after it (no catching up, S15). */
const ON_TIME_MINUTES = 15;

/** "HH:MM" of `now` in the study time zone. */
export function localTime(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('hour')}:${get('minute')}`;
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const within = (now: string, from: string, until: string) =>
  minutes(now) >= minutes(from) && minutes(now) < minutes(until);

function rows(ctx: ServiceContext, day: string) {
  return ctx.user
    .select()
    .from(userSchema.notifications)
    .where(eq(userSchema.notifications.studyDay, day))
    .all();
}

export interface TickResult {
  sent: ProactiveKind[];
}

export async function tick(
  ctx: ServiceContext,
  channel: NotificationChannel,
  enabled: boolean,
  timeZone: string,
): Promise<TickResult> {
  const result: TickResult = { sent: [] };
  if (!enabled) return result;
  const settings = getTelegramSettings(ctx, enabled);
  const now = ctx.now();
  const today = ctx.studyDay(now);
  const clock = localTime(now, timeZone);
  const streak = getStreak(ctx);
  const onVacation = !!streak.vacation && streak.vacation.from <= today;
  const all = rows(ctx, today);
  const sentKinds = new Set(all.filter((r) => r.sentAt).map((r) => r.kind));
  let used = all.filter((r) => r.sentAt).length;

  const warningPossible =
    settings.kinds.streak_warning &&
    !streak.todayCompleted &&
    !onVacation &&
    !sentKinds.has('streak_warning');
  const reserve =
    warningPossible && minutes(clock) < minutes(TELEGRAM_DEFAULTS.streakWarningTime) ? 1 : 0;
  const room = (kind: ProactiveKind) =>
    settings.kinds[kind] && used < settings.maxPerDay - (kind === 'streak_warning' ? 0 : reserve);

  async function send(kind: ProactiveKind, text: string, pendingId?: number) {
    const at = now.toISOString();
    if (pendingId !== undefined) {
      ctx.user
        .update(userSchema.notifications)
        .set({ sentAt: at })
        .where(eq(userSchema.notifications.id, pendingId))
        .run();
    } else {
      ctx.user
        .insert(userSchema.notifications)
        .values({ kind, studyDay: today, sentAt: at, channel: 'telegram' })
        .run();
    }
    used += 1;
    sentKinds.add(kind);
    result.sent.push(kind);
    try {
      await channel.send(text);
    } catch (err) {
      console.error(`telegram ${kind} not sent:`, (err as Error).message);
    }
  }

  // 1. streak reminder at 21:00
  if (
    warningPossible &&
    within(clock, TELEGRAM_DEFAULTS.streakWarningTime, plus(TELEGRAM_DEFAULTS.streakWarningTime)) &&
    room('streak_warning')
  ) {
    await send('streak_warning', T.notify.streakWarning(streak.current));
  }

  // 2. morning (may still go out late until 12:00); carries the settle result (streak_settled)
  if (
    !sentKinds.has('morning') &&
    within(clock, settings.morningTime, TELEGRAM_DEFAULTS.morningUntil) &&
    room('morning')
  ) {
    const d = getDashboard(ctx);
    const due = testsDue(ctx);
    const notice = streak.notice;
    await send(
      'morning',
      T.notify.morning({
        due: d.reviews.dueNow,
        lessons: d.lessons.available,
        kanjiTest: due.kanji.due,
        mock: due.mock && T.mockName(due.mock.kind, due.mock.level),
        streak: streak.current,
        settled: notice
          ? notice.broken
            ? T.notify.broken(notice.best)
            : T.notify.tickets(notice.ticketDays.map(shortDay).join(', '))
          : '',
      }),
    );
    for (const r of all.filter((x) => x.kind === 'streak_settled' && !x.sentAt)) {
      ctx.user
        .update(userSchema.notifications)
        .set({ sentAt: now.toISOString() })
        .where(eq(userSchema.notifications.id, r.id))
        .run();
    }
  }

  // 3–4. events of today waiting to be sent
  for (const kind of ['milestone', 'test_result'] as const) {
    const pending = ctx.user
      .select()
      .from(userSchema.notifications)
      .where(
        and(
          eq(userSchema.notifications.studyDay, today),
          eq(userSchema.notifications.kind, kind),
          isNull(userSchema.notifications.sentAt),
        ),
      )
      .orderBy(userSchema.notifications.id)
      .all();
    const first = pending[0];
    if (!first || !room(kind)) continue;
    const text = kind === 'milestone' ? milestoneText(ctx) : testResultText(ctx);
    if (text) await send(kind, text, first.id);
    // several events of one kind make one message
    for (const r of pending.slice(1)) {
      ctx.user
        .update(userSchema.notifications)
        .set({ sentAt: now.toISOString() })
        .where(eq(userSchema.notifications.id, r.id))
        .run();
    }
  }

  // 5. tip of the day, after the morning message
  if (sentKinds.has('morning') && !sentKinds.has('tip') && room('tip')) {
    const tip = getTips(ctx).tipOfDay;
    // no tip today → a story not read yet (business.md 9: "mẹo hoặc câu chuyện văn hóa")
    const story = tip ? null : storyToRead(ctx);
    if (tip) await send('tip', T.notify.tip(tip.title, tip.explanationVi));
    else if (story) await send('tip', T.notify.story(story.title));
  }
  return result;
}

const plus = (hhmm: string) => {
  const m = minutes(hhmm) + ON_TIME_MINUTES;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

function milestoneText(ctx: ServiceContext): string {
  const s = getStreak(ctx);
  return T.notify.milestone({
    stage: T.stages[s.stage] ?? s.stage,
    rank: s.rank,
    streak: s.current,
    secret: s.secretTitle,
  });
}

function testResultText(ctx: ServiceContext): string | null {
  const test = ctx.user
    .select()
    .from(userSchema.tests)
    .where(isNotNull(userSchema.tests.finishedAt))
    .orderBy(desc(userSchema.tests.finishedAt))
    .limit(1)
    .get();
  const score = test?.scoreJson as { correct?: number; total?: number; madeDue?: number } | null;
  if (!test || !score) return null;
  return T.notify.testResult(test.kind, score.correct ?? 0, score.total ?? 0, score.madeDue ?? 0);
}

/** Runs tick() every minute; errors never stop the timer. */
export function startScheduler(
  ctx: ServiceContext,
  channel: NotificationChannel,
  timeZone: string,
  everyMs = 60_000,
): () => void {
  const timer = setInterval(() => {
    tick(ctx, channel, true, timeZone).catch((err: Error) =>
      console.error('telegram scheduler:', err.message),
    );
  }, everyMs);
  timer.unref();
  return () => clearInterval(timer);
}
