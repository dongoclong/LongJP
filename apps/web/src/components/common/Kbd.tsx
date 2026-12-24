import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Keys drawn as icons: the UI font has no such glyphs, so the browser picked tiny fallbacks. */
const KEY_ICONS: Record<string, string> = {
  '↵': 'M12.5 3.5v4a2 2 0 0 1-2 2h-7M6.5 6.5l-3 3 3 3',
  '←': 'M13 8H3.5M7 4.5 3.5 8 7 11.5',
  '→': 'M3 8h9.5M9 4.5 12.5 8 9 11.5',
  '↑': 'M8 13V3.5M4.5 7 8 3.5 11.5 7',
  '↓': 'M8 3v9.5M4.5 9 8 12.5 11.5 9',
};

function KeyFace({ children }: { children: string }) {
  const d = KEY_ICONS[children];
  if (!d) return children;
  return (
    <>
      <svg
        viewBox="0 0 16 16"
        aria-hidden="true"
        className="size-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={d} />
      </svg>
      <span className="sr-only">{children}</span>
    </>
  );
}

/**
 * A key cap (design.md §6): 11px/600, a currentColor border, 75% opacity – it takes the color of
 * what holds it. Hidden on touch screens, which have no keys (`.kbd`, index.css).
 */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'kbd inline-flex min-w-5 items-center justify-center gap-0.5 rounded-sm border border-current px-1 font-sans text-[11px] leading-5 font-semibold opacity-75',
        className,
      )}
    >
      {typeof children === 'string'
        ? children
            .split(' ')
            // biome-ignore lint/suspicious/noArrayIndexKey: the caps of one key never reorder
            .map((part, i) => <KeyFace key={i}>{part}</KeyFace>)
        : children}
    </kbd>
  );
}

/** "Kbd label" pair for the shortcut line of a screen. */
export function Shortcut({ keys, label }: { keys: string; label: string }) {
  return (
    <span className="shortcut inline-flex items-center gap-1.5 whitespace-nowrap">
      <Kbd>{keys}</Kbd>
      <span>{label}</span>
    </span>
  );
}
