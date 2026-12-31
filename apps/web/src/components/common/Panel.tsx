/**
 * A part of a page (design.md §4, §6 Panel): a strong rule on top and its content, no box around
 * it. `field` is the teal block, `caution` the pale yellow one.
 */
import type { ComponentProps, ReactNode } from 'react';
import { RyuChan } from '@/components/streak/Stickers';
import { cn } from '@/lib/utils';

const SURFACE = {
  field: 'field p-6 sm:p-8',
  caution: 'bg-caution-soft p-6 text-caution-ink sm:p-8',
} as const;

export function Panel({
  tone,
  className,
  ...props
}: ComponentProps<'section'> & {
  /** Omit for a plain part of the page. */
  tone?: keyof typeof SURFACE;
}) {
  return (
    <section
      className={cn(tone ? SURFACE[tone] : 'border-t-2 border-foreground pt-4', className)}
      {...props}
    />
  );
}

/** "Nothing here" / "all done" in the place of the content, with the sleeping Ryū-chan (§5.5). */
export function EmptyPanel({
  asleep = true,
  className,
  children,
}: {
  asleep?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Panel
      className={cn(
        'flex min-h-40 flex-col items-start gap-4 pt-6 text-muted-foreground',
        className,
      )}
    >
      {asleep && <RyuChan stage="sleeping" size={88} />}
      {children}
    </Panel>
  );
}

/** A titled part: the default home of a list or a form inside a page (design.md §5.5). */
export function Section({
  title,
  aside,
  className,
  children,
}: {
  title: ReactNode;
  /** Right of the title (a legend, small buttons). */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Panel className={cn('flex flex-col', className)}>
      <div className="mb-2 flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </Panel>
  );
}
