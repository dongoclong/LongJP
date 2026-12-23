import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A key cap (design.md §6): 11px/600, a currentColor border, 75% opacity – it takes the color of what holds it. */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-sm border border-current px-1.5 font-sans text-[11px] leading-5 font-semibold opacity-75',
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
