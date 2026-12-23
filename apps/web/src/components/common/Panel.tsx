/**
 * A block of a page (design.md §4, §6 Panel): white with a soft shadow on the paper, or a flavor
 * with no shadow; the head block of a page uses the bigger radius.
 */
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { TONE_SURFACE, type Tone } from './tone';

export function Panel({
  tone,
  head = false,
  className,
  ...props
}: ComponentProps<'section'> & {
  /** Omit for a white block. */
  tone?: Tone;
  /** The head block of a page: radius-xl and more room. */
  head?: boolean;
}) {
  return (
    <section
      className={cn(
        tone ? TONE_SURFACE[tone] : 'bg-card shadow-soft',
        head ? 'rounded-xl p-5 sm:p-8' : 'rounded-lg p-5 sm:p-6',
        className,
      )}
      {...props}
    />
  );
}
