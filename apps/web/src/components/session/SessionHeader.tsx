/**
 * Top of a full-screen session (design.md §5.3): progress bar, position, leave. The caller gives it
 * its column (`className`).
 */
import type { ReactNode } from 'react';
import { Kbd } from '@/components/common/Kbd';
import { Progress } from '@/components/common/Progress';
import { vi } from '@/i18n/vi';
import { cn } from '@/lib/utils';

const t = vi.session;

export function SessionHeader({
  onExit,
  exitLabel = t.exit,
  progress,
  label,
  title,
  aside,
  className,
  children,
}: {
  onExit: () => void;
  exitLabel?: string;
  /** 0–1 */
  progress: number;
  label: string;
  /** Before the bar (Học mới). */
  title?: ReactNode;
  /** After the position (the clock of a test). */
  aside?: ReactNode;
  className?: string;
  /** Hangs under the bar on the right without taking room (a streak of right answers). */
  children?: ReactNode;
}) {
  return (
    <header className={cn('relative flex w-full items-center gap-4 py-3 sm:py-5', className)}>
      {title && <span className="font-semibold">{title}</span>}
      <Progress value={progress} total={1} className="flex-1" />
      <span className="min-w-14 text-right font-semibold tabular-nums">{label}</span>
      {aside}
      <button
        type="button"
        onClick={onExit}
        aria-label={`${exitLabel} (Esc)`}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-foreground px-3 transition-colors duration-[var(--dur-fast)] hover:bg-muted"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
          <path
            d="M3.5 3.5l9 9M12.5 3.5l-9 9"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        <Kbd className="hidden sm:inline-flex">Esc</Kbd>
      </button>
      {children && (
        <div className="pointer-events-none absolute top-full left-0 -translate-y-2">
          {children}
        </div>
      )}
    </header>
  );
}
