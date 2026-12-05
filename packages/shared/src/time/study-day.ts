import { DEFAULT_DAY_START_HOUR, DEFAULT_TZ_STUDY } from '../constants';

export interface StudyDayOptions {
  /** IANA time zone, e.g. "Asia/Ho_Chi_Minh". */
  timeZone?: string;
  /** Local hour (0–23) at which a new study day begins. */
  dayStartHour?: number;
}

/** A study day as "YYYY-MM-DD". */
export type StudyDay = string;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/**
 * The single source of "today" for the whole app (architecture.md R3).
 * Takes the wall-clock time in `timeZone`; before `dayStartHour` it still counts as the previous day.
 * Uses local calendar parts (not a fixed UTC offset) so it stays correct in zones with DST.
 */
export function getStudyDay(instant: Date | string, options: StudyDayOptions = {}): StudyDay {
  const timeZone = options.timeZone ?? DEFAULT_TZ_STUDY;
  const dayStartHour = options.dayStartHour ?? DEFAULT_DAY_START_HOUR;
  if (!Number.isInteger(dayStartHour) || dayStartHour < 0 || dayStartHour > 23) {
    throw new RangeError(`dayStartHour must be an integer 0–23, got ${dayStartHour}`);
  }

  const date = typeof instant === 'string' ? new Date(instant) : instant;
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Invalid instant: ${String(instant)}`);
  }

  const parts = getFormatter(timeZone).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value);

  const year = part('year');
  const month = part('month');
  const day = part('day');
  const hour = part('hour');

  // Calendar arithmetic on a UTC date avoids any dependency on the host time zone.
  const local = new Date(Date.UTC(year, month - 1, day));
  if (hour < dayStartHour) {
    local.setUTCDate(local.getUTCDate() - 1);
  }
  return local.toISOString().slice(0, 10);
}

/** Calendar arithmetic on study days ("YYYY-MM-DD"): addStudyDays('2026-12-31', 1) → '2027-01-01'. */
export function addStudyDays(day: StudyDay, days: number): StudyDay {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) throw new RangeError(`not a study day: ${day}`);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function studyDaysBetween(from: StudyDay, to: StudyDay): number {
  const ms = (day: StudyDay) => Date.parse(`${day}T00:00:00Z`);
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}
