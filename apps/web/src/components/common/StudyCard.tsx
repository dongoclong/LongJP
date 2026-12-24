/**
 * The study paper (design.md §5.3, §6): Shiro surface, radius-xl, soft shadow. A single kanji sits
 * on a 田字格 square: warm paper, a thin frame and dashed center lines. The prompt area has a fixed height so changing
 * question never moves the input below it.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { JapaneseText } from './JapaneseText';

export type PromptSize = 'char' | 'word' | 'sentence' | 'text';

const SIZE: Record<PromptSize, string> = {
  char: 'text-study leading-none',
  word: 'text-study-word leading-tight',
  sentence: 'ja-phrases text-xl leading-[1.8] sm:text-2xl',
  text: 'text-xl leading-snug',
};

/** Picks the size from the text: one kanji/kana → char, short Japanese → word, else sentence. */
export function promptSize(text: string, japanese: boolean): PromptSize {
  if (!japanese) return 'text';
  const length = [...text].length;
  if (length === 1) return 'char';
  return length <= 6 ? 'word' : 'sentence';
}

/** 田字格 square of the study paper; also behind the big kanji of an item. */
export function GridBackdrop({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute top-1/2 left-1/2 size-[clamp(120px,22vw,190px)] -translate-x-1/2 -translate-y-1/2 text-[var(--grid-line)]',
        className,
      )}
    >
      <rect
        x="1"
        y="1"
        width="98"
        height="98"
        rx="6"
        fill="var(--grid-paper)"
        stroke="currentColor"
        strokeWidth="1"
      />
      <path
        d="M50 1v98M1 50h98"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="4 4"
      />
    </svg>
  );
}

export function StudyCard({
  text,
  japanese,
  study = true,
  labels,
  asking,
  className,
  children,
}: {
  text: ReactNode;
  /** Shown text is Japanese (lang="ja", study font). */
  japanese: boolean;
  /** Use the study font (Klee One) for Japanese – false for sentences with a blank. */
  study?: boolean;
  /** Top-left: what kind of item, its level. */
  labels?: ReactNode;
  /** Bottom: what is being asked (Đọc âm On). */
  asking?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  const size = typeof text === 'string' ? promptSize(text, japanese) : 'sentence';
  return (
    <div
      className={cn(
        'relative flex h-[clamp(240px,42vh,340px)] w-full items-center justify-center overflow-hidden rounded-xl bg-card px-6 text-center shadow-soft',
        className,
      )}
    >
      {labels && (
        <div className="absolute top-4 left-4 flex items-center gap-2 sm:top-5 sm:left-5">
          {labels}
        </div>
      )}
      {asking && (
        <p className="absolute inset-x-4 bottom-4 font-semibold text-matcha-ink sm:bottom-5">
          {asking}
        </p>
      )}
      {size === 'char' && <GridBackdrop />}
      {japanese ? (
        <JapaneseText study={study} className={cn('relative', SIZE[size])}>
          {text}
        </JapaneseText>
      ) : (
        <span className={cn('relative', SIZE[size])}>{text}</span>
      )}
      {children}
    </div>
  );
}
