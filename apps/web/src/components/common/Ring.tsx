/**
 * A progress ring around something (design.md §6): Ryū-chan on Today, the score at the end of a
 * session. Decoration – the caller writes the numbers next to it.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const RADIUS = 46;
const LENGTH = 2 * Math.PI * RADIUS;

export function Ring({
  value,
  size,
  className,
  children,
}: {
  /** 0–1 */
  value: number;
  size: number;
  /** The text color draws the finished share. */
  className?: string;
  children: ReactNode;
}) {
  const share = Math.max(0, Math.min(1, value));
  return (
    <div
      className={cn('relative grid shrink-0 place-items-center text-matcha', className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={RADIUS}
          fill="none"
          stroke="var(--ring-track, var(--card))"
          strokeWidth="5"
        />
        {share > 0 && (
          <circle
            className="ring-in"
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - share)}
            style={{ ['--ring-length' as string]: LENGTH }}
          />
        )}
      </svg>
      {children}
    </div>
  );
}
