/**
 * A progress bar (design.md §6 Progress): 4px, square; `secondary` draws a lighter second share
 * under the first (learned-not-yet-solid).
 * Decoration only – the numbers next to it carry the information.
 */
import { cn } from '@/lib/utils';

const pct = (part: number, total: number) =>
  total <= 0 ? 0 : Math.max(0, Math.min(100, (part / total) * 100));

export function Progress({
  value,
  secondary,
  total,
  className,
}: {
  value: number;
  secondary?: number;
  total: number;
  className?: string;
}) {
  return (
    <div className={cn('relative h-1 overflow-hidden bg-muted', className)} aria-hidden="true">
      {secondary !== undefined && (
        <div
          className="bar absolute inset-0 bg-accent opacity-40"
          style={{ transform: `translateX(${pct(secondary, total) - 100}%)` }}
        />
      )}
      <div
        className="bar absolute inset-0 bg-accent"
        style={{ transform: `translateX(${pct(value, total) - 100}%)` }}
      />
    </div>
  );
}
