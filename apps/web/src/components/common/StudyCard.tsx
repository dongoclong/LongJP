/**
 * The study paper (design.md §5.3, §6): Shiro surface, radius-xl, soft shadow. A single kanji sits
 * on a 田字格 square: warm paper, a thin frame and dashed center lines. The card has one height
 * (--card-h, from the height of the screen) so changing question never moves the input below it; only a
 * text too long for it makes it grow. The square leaves room for the labels and for what is asked.
 * On a wide screen the card fills the left half (`split`), so the character is much bigger there.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { JapaneseText } from './JapaneseText';

export type PromptSize = 'char' | 'word' | 'sentence' | 'text';

const SIZE: Record<PromptSize, string> = {
  char: 'text-[length:min(var(--text-study),calc((100cqh-92px)*0.74))] leading-none split:text-[length:calc(var(--grid-size)*0.74)]',
  word: 'text-study-word leading-tight split:text-[clamp(56px,6vw,84px)]',
  sentence: 'ja-phrases text-xl leading-[1.8] sm:text-2xl split:text-[30px]',
  text: 'text-lg leading-snug sm:text-xl split:text-2xl',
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
        'pointer-events-none absolute top-1/2 left-1/2 size-[var(--grid-size,min(clamp(120px,22vw,190px),calc(100cqh-92px)))] -translate-x-1/2 -translate-y-1/2 text-[var(--grid-line)]',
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
        'relative flex w-full items-center justify-center overflow-hidden rounded-xl bg-card px-6 text-center shadow-soft [--card-h:clamp(200px,30dvh,340px)] sm:[--card-h:clamp(200px,calc(100dvh-490px),340px)] split:[--card-h:clamp(400px,calc(100dvh-170px),600px)]',
        size === 'char'
          ? 'h-[var(--card-h)] [container-type:size] split:[--grid-size:min(100cqh-140px,76cqw,360px)]'
          : 'min-h-[var(--card-h)] py-13 sm:py-14',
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
