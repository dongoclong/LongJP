/**
 * Chuỗi ngày học (business.md §10.1, specs.md S3, S3.7): Ryū-chan, streak, 有給 tickets, rank,
 * secret title and the monthly stamp card (ラジオ体操-style): the card beside tickets and rank.
 */
import { MAX_LEAVE_TICKETS, RANKS, SECRET_TITLE, type StreakResponse } from '@nihongo/shared';
import { useState } from 'react';
import { PageHead } from '@/components/common/PageHead';
import { Section } from '@/components/common/Panel';
import { useStreakQuery } from '@/components/streak/api';
import {
  HankoStamp,
  LeaveTicket,
  RankBadge,
  RyuChan,
  SecretTitle,
} from '@/components/streak/Stickers';
import { StreakNotice as Notice } from '@/components/streak/StreakNotice';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';

const t = vi.streak;

function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y ?? 2000, (m ?? 1) - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

const monthLabel = (month: string) => {
  const [y, m] = month.split('-');
  return `${Number(m)}/${y}`;
};

export function StreakPage() {
  const [month, setMonth] = useState<string | undefined>(undefined);
  const streak = useStreakQuery(month);
  const s = streak.data;

  if (streak.isError) {
    return (
      <div className="flex items-center gap-3">
        <p className="text-destructive">⚠ {vi.dashboard.error}</p>
        <Button variant="outline" size="sm" onClick={() => streak.refetch()}>
          {vi.health.retry}
        </Button>
      </div>
    );
  }
  if (!s) return <div className="min-h-96" aria-busy="true" />;

  const shown = s.month;
  return (
    <div className="flex flex-col gap-10">
      <PageHead title={t.title}>
        <div className="flex items-center gap-4 sm:gap-6">
          <RyuChan stage={s.stage} size={140} className="max-sm:size-24" />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-sm font-semibold">{t.stage[s.stage]}</p>
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span
                lang="ja"
                className="text-[clamp(72px,11vw,140px)] leading-none font-bold tracking-tight tabular-nums"
              >
                {t.days(s.current)}
              </span>
              <span>{t.current}</span>
            </p>
            <p className="text-sm">
              {t.best}: {t.dayUnit(s.best)} · {s.todayCompleted ? t.todayDone : t.todayNot}
            </p>
          </div>
        </div>
      </PageHead>

      <Notice notice={s.notice} />

      <div className="grid items-start gap-x-12 gap-y-10 md:grid-cols-[3fr_2fr]">
        <Section
          title={t.card.title(monthLabel(shown))}
          aside={
            <div className="flex gap-1 max-sm:-ml-3 sm:-mr-3">
              <Button variant="ghost" size="sm" onClick={() => setMonth(shiftMonth(shown, -1))}>
                ← {t.card.prev}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={shown >= s.studyDay.slice(0, 7)}
                onClick={() => setMonth(shiftMonth(shown, 1))}
              >
                {t.card.next} →
              </Button>
            </div>
          }
        >
          <StampCard days={s.days} today={s.studyDay} />
          <p className="mt-4 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <HankoStamp size={18} /> {t.card.completed}
            </span>
            <span lang="ja">休 = {t.card.ticket}</span>
            <span lang="ja">暇 = {t.card.vacation}</span>
          </p>
        </Section>

        <div className="flex flex-col gap-10">
          <Section title={t.rank.title}>
            <div className="flex flex-wrap items-center gap-3">
              {s.rank ? (
                <RankBadge title={s.rank} from={RANKS.find((r) => r.title === s.rank)?.from ?? 0} />
              ) : (
                <p className="text-sm">{t.rank.none}</p>
              )}
              {s.secretTitle && <SecretTitle title={SECRET_TITLE.title} />}
            </div>
            {s.nextRank && (
              <p className="mt-3 text-sm text-muted-foreground">
                {t.nextRank(s.nextRank.title, s.nextRank.from - s.best)}
              </p>
            )}
          </Section>
          <Section title={t.tickets(s.tickets, MAX_LEAVE_TICKETS)}>
            <div className="flex flex-wrap gap-3">
              {Array.from({ length: MAX_LEAVE_TICKETS }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed slots
                <LeaveTicket key={i} dim={i >= s.tickets} />
              ))}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{t.ticketHint}</p>
          </Section>
        </div>
      </div>
    </div>
  );
}

/** Monday-first grid of the month; each cell keeps its size whether stamped or not. */
function StampCard({ days, today }: { days: StreakResponse['days']; today: string }) {
  const first = days[0]?.day ?? today;
  const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  return (
    <ol className="grid grid-cols-7 gap-1.5" aria-label={t.card.title(first.slice(0, 7))}>
      {Array.from({ length: weekday }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: empty leading cells
        <li key={`pad-${i}`} aria-hidden="true" />
      ))}
      {days.map((d) => {
        const label = d.completed
          ? t.card.completed
          : d.ticket
            ? t.card.ticket
            : d.vacation
              ? t.card.vacation
              : '';
        return (
          <li
            key={d.day}
            aria-label={`${Number(d.day.slice(8))}${label ? ` – ${label}` : ''}`}
            className={cn(
              'relative flex aspect-square flex-col items-center justify-center text-xs',
              d.day > today ? 'border' : 'bg-muted',
              d.day === today && 'border-2 border-accent',
            )}
          >
            <span className="absolute top-0.5 left-1 leading-none tabular-nums text-muted-foreground sm:top-1.5 sm:left-1.5">
              {Number(d.day.slice(8))}
            </span>
            {/* below the day number, so a small cell (375px) never hides it */}
            {d.completed && <HankoStamp size={28} className="mt-3.5 max-sm:size-6" />}
            {!d.completed && d.ticket && (
              <span lang="ja" className="mt-3 font-ja text-base text-[var(--ticket-ink)]">
                休
              </span>
            )}
            {!d.completed && !d.ticket && d.vacation && (
              <span lang="ja" className="mt-3 font-ja text-base text-muted-foreground">
                暇
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
