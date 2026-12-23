/** A small rounded label (design.md §6 Pill): content type, "Mẹo hôm nay", or an outlined JLPT level. */
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { TONE_SURFACE, type Tone } from './tone';

export function Pill({
  tone,
  className,
  ...props
}: ComponentProps<'span'> & {
  /** Omit for the outlined pill (JLPT level, template, exercise). */
  tone?: Tone;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs leading-none font-semibold',
        tone ? TONE_SURFACE[tone] : 'border border-input text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}
