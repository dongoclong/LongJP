/**
 * One row with a horizontal accuracy bar under it (design.md §5.5 Stats: horizontal bars, no pies;
 * same look as ProgressRule). The numbers carry the information; the bar only illustrates them.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Progress } from './Progress';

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
    <div className={cn('flex flex-col gap-1.5 py-2', muted && 'text-muted-foreground')}>
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="min-w-0">{label}</span>
        <span className="shrink-0 whitespace-nowrap tabular-nums text-muted-foreground">
          {value ?? `${pct}% · ${correct}/${answers}`}
        </span>
      </div>
      <Progress value={pct} total={100} className={cn('h-1.5', muted && 'opacity-40')} />
    </div>
  );
}
