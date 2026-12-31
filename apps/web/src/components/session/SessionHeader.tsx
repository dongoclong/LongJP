/** Top of a full-screen session (design.md §5.3): leave, progress bar, position – on the same column as the card. */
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
    <header
      className={cn(
        'relative mx-auto flex w-full max-w-3xl items-center gap-4 px-4 py-3 sm:py-5',
        className,
      )}
    >
      <button
        type="button"
        onClick={onExit}
        aria-label={`${exitLabel} (Esc)`}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md bg-card px-3 text-muted-foreground shadow-small transition-colors duration-[var(--dur-fast)] hover:text-foreground"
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
      {title && <span className="text-sm font-semibold text-matcha-ink">{title}</span>}
      <Progress value={progress} total={1} className="flex-1" />
      <span className="min-w-14 text-right text-sm font-semibold tabular-nums text-matcha-ink">
        {label}
      </span>
      {aside}
      {children && (
        <div className="pointer-events-none absolute top-full right-4 -translate-y-1">
          {children}
        </div>
      )}
    </header>
  );
}
