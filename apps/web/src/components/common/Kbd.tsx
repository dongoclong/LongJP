import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A key cap (design.md §6): grey 6% background, 12% border, radius-sm, text-xs. */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-sm border bg-muted px-1 font-sans text-xs leading-5 text-muted-foreground',
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/** "Kbd label" pair for the shortcut line of a screen. */
export function Shortcut({ keys, label }: { keys: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Kbd>{keys}</Kbd>
      <span>{label}</span>
    </span>
  );
}
