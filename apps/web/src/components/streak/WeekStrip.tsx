/**
 * This week, Monday to Sunday, as stamps (design.md §5.2): hanko = studied, 休 = leave ticket,
 * 暇 = vacation, an outlined square = today still open. Same meaning as the stamp card of /streak.
 */
import { addStudyDays, type StreakResponse, type StudyDay } from '@nihongo/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { streakQuery, useStreakQuery } from './api';
import { HankoStamp } from './Stickers';

type Day = StreakResponse['days'][number];

/** Monday to Sunday around a study day. */
export function weekOf(today: string): string[] {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addStudyDays(today as StudyDay, i - weekday));
}

function label(day: Day | undefined): string {
  if (day?.completed) return vi.streak.card.completed;
  if (day?.ticket) return vi.streak.card.ticket;
  return day?.vacation ? vi.streak.card.vacation : '';
}

export function WeekStrip() {
  const { data } = useStreakQuery();
  const today = data?.studyDay;
  const week = today ? weekOf(today) : [];
  // the first days of a month: the start of the week is on the card of the month before
  const before = week[0]?.slice(0, 7);
  const crosses = !!before && before !== today?.slice(0, 7);
  const previous = useQuery({ ...streakQuery(before), enabled: crosses });
  const known = new Map(
    [...(crosses ? (previous.data?.days ?? []) : []), ...(data?.days ?? [])].map((d) => [d.day, d]),
  );

  return (
    <Link
      to={ROUTES.streak}
      title={vi.nav.streak}
      aria-label={vi.dashboard.week}
      className="grid w-full max-w-88 grid-cols-7 gap-2 sm:gap-2.5"
    >
      {vi.dashboard.weekdays.map((name, i) => {
        const id = week[i];
        const day = id ? known.get(id as StudyDay) : undefined;
        const isToday = !!id && id === today;
        const text = label(day);
        return (
          <span key={name} className="flex min-w-0 flex-col items-center gap-1.5 text-xs">
            <span className={cn(isToday ? 'font-bold text-accent' : 'text-muted-foreground')}>
              {name}
            </span>
            <span
              className={cn(
                'grid aspect-square w-full max-w-9 place-items-center',
                !day?.completed && !isToday && 'bg-muted',
                isToday && !day?.completed && 'border-2 border-accent',
              )}
            >
              {day?.completed ? (
                <HankoStamp size={36} />
              ) : (
                <span lang="ja" className="font-ja text-sm font-semibold leading-none">
                  {day?.ticket ? '休' : day?.vacation ? '暇' : ''}
                </span>
              )}
            </span>
            <span className="sr-only">{text}</span>
          </span>
        );
      })}
    </Link>
  );
}
