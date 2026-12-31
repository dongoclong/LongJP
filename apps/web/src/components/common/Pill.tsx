/** A small label (design.md §6 Pill): content type, JLPT level, status. The words carry the meaning. */
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const TONE = {
  soft: 'border-transparent bg-accent-soft text-accent',
  caution: 'border-transparent bg-caution-soft text-caution-ink',
} as const;

export type PillTone = keyof typeof TONE;

export function Pill({
  tone,
  className,
  ...props
}: ComponentProps<'span'> & {
  /** Omit for the outlined label. */
  tone?: PillTone;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-md border px-2 py-1 text-xs leading-none font-semibold',
        tone ? TONE[tone] : 'border-input text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}
