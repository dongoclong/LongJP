/**
 * A progress bar (design.md §6 Progress): 10px, rounded, Mizo track, the strong tone of the
 * flavor; `secondary` draws a lighter second share under the first (learned-not-yet-solid).
 * Decoration only – the numbers next to it carry the information.
 */
import { cn } from '@/lib/utils';
import { TONE_STRONG, type Tone } from './tone';

const pct = (part: number, total: number) =>
  total <= 0 ? 0 : Math.max(0, Math.min(100, (part / total) * 100));

export function Progress({
  value,
  secondary,
  total,
  tone = 'matcha',
  className,
}: {
  value: number;
  secondary?: number;
  total: number;
  tone?: Tone;
  className?: string;
}) {
  return (
    <div
      className={cn('relative h-2.5 overflow-hidden rounded-full bg-muted', className)}
      aria-hidden="true"
    >
      {secondary !== undefined && (
        <div
          className={cn('bar absolute inset-0 rounded-full opacity-40', TONE_STRONG[tone])}
          style={{ transform: `translateX(${pct(secondary, total) - 100}%)` }}
        />
      )}
      <div
        className={cn('bar absolute inset-0 rounded-full', TONE_STRONG[tone])}
        style={{ transform: `translateX(${pct(value, total) - 100}%)` }}
      />
    </div>
  );
}
