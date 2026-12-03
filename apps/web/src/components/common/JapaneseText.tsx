/**
 * Japanese text always carries lang="ja" so the browser picks Japanese glyph shapes
 * (frontend-dev skill). `study` = the character being learned, in Klee One (design.md §3.1).
 */
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function JapaneseText({
  study = false,
  className,
  ...props
}: ComponentProps<'span'> & { study?: boolean }) {
  return <span lang="ja" className={cn(study ? 'font-study' : 'font-ja', className)} {...props} />;
}
