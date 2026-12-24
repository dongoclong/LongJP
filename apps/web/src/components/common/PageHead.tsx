/**
 * The head of a tab (design.md §5.5): a block in the open tab's flavor (--tab-*, set by
 * AppLayout) holding the title, a short intro and what belongs to the whole page (sub-tabs,
 * counts, the page's main button).
 */
import type { ReactNode } from 'react';
import { Panel } from './Panel';

export function PageHead({
  title,
  intro,
  aside,
  art,
  children,
  className,
}: {
  title: ReactNode;
  intro?: ReactNode;
  /** Top-right of the block (a count, a small link). */
  aside?: ReactNode;
  /** Right of everything, from 640px (a ring, Ryū-chan). */
  art?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold">{title}</h1>
          {intro && <p className="max-w-[60ch] text-sm opacity-85 sm:text-base">{intro}</p>}
        </div>
        {aside}
      </div>
      {children}
    </>
  );
  return (
    <Panel tone="tab" head className={className}>
      <div className="flex items-center gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-4">{body}</div>
        {art && <div className="shrink-0 max-sm:hidden">{art}</div>}
      </div>
    </Panel>
  );
}
