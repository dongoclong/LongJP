/**
 * The head of a tab (design.md §5.5): a block in the open tab's flavor (--tab-*, set by
 * AppLayout) holding the title, a short intro and what belongs to the whole page (sub-tabs,
 * counts, the page's main button).
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Panel } from './Panel';

export function PageHead({
  title,
  intro,
  aside,
  children,
  className,
}: {
  title: ReactNode;
  intro?: ReactNode;
  /** Top-right of the block (a count, a small link). */
  aside?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Panel tone="tab" head className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-bold">{title}</h1>
          {intro && <p className="max-w-[70ch] text-sm opacity-85 sm:text-base">{intro}</p>}
        </div>
        {aside}
      </div>
      {children}
    </Panel>
  );
}

/**
 * Sub-tabs of a page, inside its head block: rounded segments, the open one white
 * (design.md §5.5). `role="tablist"` with arrow-free buttons, as before.
 */
export function TabList<K extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string;
  tabs: readonly { key: K; label: ReactNode }[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className={TABLIST_CLASS}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={value === tab.key}
          onClick={() => onChange(tab.key)}
          className={tabClass(value === tab.key)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** For pages that draw their own sub-tab buttons (labels with counts): the same look as TabList. */
export const TABLIST_CLASS = 'flex w-fit max-w-full flex-wrap gap-1 rounded-[22px] bg-card/50 p-1';
export const tabClass = (active: boolean) =>
  cn(
    'flex min-h-10 flex-col items-center justify-center rounded-[18px] px-4 py-1 text-sm font-semibold leading-tight transition-colors duration-[var(--dur-fast)]',
    active ? 'bg-card text-tab-ink shadow-small' : 'hover:bg-card/60',
  );
