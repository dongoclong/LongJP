/**
 * One ruled row with a horizontal accuracy bar (design.md §5.5 Stats: horizontal bars, no pies;
 * §6 ProgressRule look). The numbers carry the information; the bar only illustrates them.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function AccuracyRow({
  label,
  correct,
  answers,
  value,
  muted = false,
}: {
  label: ReactNode;
  correct: number;
  answers: number;
  /** Text on the right; defaults to "correct/answers". */
  value?: ReactNode;
  /** Not enough answers to compare – drawn lighter. */
  muted?: boolean;
}) {
  const pct = answers === 0 ? 0 : Math.round((correct / answers) * 100);
  return (
    <div
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_4.5rem_6.5rem] items-center gap-4 border-b py-2 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_10rem_6rem]',
        muted && 'text-muted-foreground',
      )}
    >
      <span className="min-w-0 truncate text-sm">{label}</span>
      <div className="relative h-1 overflow-hidden rounded-sm bg-border" aria-hidden="true">
        <div
          className={cn('absolute inset-y-0 left-0', muted ? 'bg-growth/40' : 'bg-growth')}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-right text-sm tabular-nums text-muted-foreground">
        {value ?? `${pct}% · ${correct}/${answers}`}
      </span>
    </div>
  );
}
