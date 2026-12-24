/**
 * A block of a page (design.md §4, §6 Panel): white with a soft shadow on the paper, or a flavor
 * with no shadow; the head block of a page uses the bigger radius.
 */
import type { ComponentProps, ReactNode } from 'react';
import { RyuChan } from '@/components/streak/Stickers';
import { cn } from '@/lib/utils';
import { TONE_SURFACE, type Tone } from './tone';
import { useTabTone } from './tone-context';
import { Wagara } from './Wagara';

export function Panel({
  tone,
  head = false,
  className,
  children,
  ...props
}: ComponentProps<'section'> & {
  /** Omit for a white block. */
  tone?: Tone;
  /** The head block of a page: radius-xl, more room, the flavor's 和柄 pattern (§2.4). */
  head?: boolean;
}) {
  const tabTone = useTabTone();
  return (
    <section
      className={cn(
        tone ? TONE_SURFACE[tone] : 'bg-card shadow-soft',
        head
          ? 'page-head relative isolate overflow-hidden rounded-xl p-5 sm:p-8'
          : 'rounded-lg p-5 sm:p-6',
        className,
      )}
      {...props}
    >
      {head && tone && <Wagara tone={tone === 'tab' ? tabTone : tone} />}
      {children}
    </section>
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
        'flex min-h-40 flex-col items-center justify-center gap-4 text-center text-muted-foreground',
        className,
      )}
    >
      {asleep && <RyuChan stage="sleeping" size={88} />}
      {children}
    </Panel>
  );
}

/** A titled white block: the default home of a list or a form inside a page (design.md §5.5). */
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
        <h2 className="text-lg font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </Panel>
  );
}
