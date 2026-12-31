/**
 * The head of a tab (design.md §5.1): the teal field over the whole width, right under the nav,
 * holding the title, a short intro and what belongs to the whole page (sub-tabs, the page's main
 * button). `figure` is the one number of the page, big on the right.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PageHead({
  back,
  title,
  intro,
  aside,
  figure,
  figureLabel,
  children,
  className,
}: {
  /** Above the title: the page this one was opened from. */
  back?: ReactNode;
  title: ReactNode;
  intro?: ReactNode;
  /** Top-right (a level or a period to choose). */
  aside?: ReactNode;
  figure?: ReactNode;
  figureLabel?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'field bleed -mt-(--page-top) flex flex-col gap-6 pt-8 pb-8 md:pt-10',
        className,
      )}
    >
      {back && <div className="-mt-2 text-sm">{back}</div>}
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-title leading-[1.1] font-bold tracking-tight">{title}</h1>
          {intro && <p className="max-w-[60ch] text-muted-foreground">{intro}</p>}
        </div>
        {figure !== undefined && (
          <p className="flex items-baseline gap-3 tabular-nums">
            <span className="text-title leading-none font-bold tracking-tight">{figure}</span>
            {figureLabel && <span className="text-muted-foreground">{figureLabel}</span>}
          </p>
        )}
      </div>
      {(children || aside) && (
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          {children && <div className="flex min-w-0 flex-col items-start gap-4">{children}</div>}
          {aside}
        </div>
      )}
    </header>
  );
}
