/**
 * The question on the teal field (design.md §5.3, §6): labels on top, the text in the middle, what
 * is asked at the bottom. Beside the answer (`split`) it is as high as the screen; above it, it
 * has one height (--card-h) so changing question never moves the input below – only a text too
 * long for it makes it grow. A single character is as big as the room between the lines allows.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { JapaneseText } from './JapaneseText';

export type PromptSize = 'char' | 'word' | 'sentence' | 'text';

const SIZE: Record<PromptSize, string> = {
  char: 'text-[length:min(400px,88cqh,88cqw)] leading-none',
  word: 'text-study-word leading-tight split:text-[clamp(48px,6.4vw,96px)]',
  sentence: 'ja-phrases text-xl leading-[1.8] sm:text-2xl split:text-[clamp(26px,2.6vw,36px)]',
  text: 'text-xl leading-snug sm:text-2xl split:text-[clamp(26px,2.6vw,36px)]',
};

/** Picks the size from the text: one kanji/kana → char, short Japanese → word, else sentence. */
export function promptSize(text: string, japanese: boolean): PromptSize {
  if (!japanese) return 'text';
  const length = [...text].length;
  if (length === 1) return 'char';
  return length <= 6 ? 'word' : 'sentence';
}

export function StudyCard({
  text,
  japanese,
  study = true,
  labels,
  asking,
  note,
  className,
}: {
  text: ReactNode;
  /** Shown text is Japanese (lang="ja", study font). */
  japanese: boolean;
  /** Use the study font (Klee One) for Japanese – false for sentences with a blank. */
  study?: boolean;
  /** Top: what kind of item (left), its level (right). */
  labels?: ReactNode;
  /** Bottom: what is being asked (Đọc âm On). */
  asking?: ReactNode;
  /** Under it: a hint, or what the question was about once answered. Its line is always kept. */
  note?: ReactNode;
  className?: string;
}) {
  const size = typeof text === 'string' ? promptSize(text, japanese) : 'sentence';
  return (
    <div
      className={cn(
        'field flex w-full flex-col gap-3 px-(--gutter) py-5 [--card-h:clamp(220px,36dvh,380px)] split:sticky split:top-0 split:h-dvh split:py-7',
        size === 'char' ? 'h-[var(--card-h)]' : 'min-h-[var(--card-h)]',
        className,
      )}
    >
      <div className="flex min-h-7 justify-between gap-4 text-lg font-semibold">{labels}</div>
      <div
        className={cn(
          'flex min-h-0 flex-1 items-center justify-center text-center',
          size === 'char' && '[container-type:size]',
        )}
      >
        {japanese ? (
          <JapaneseText study={study} className={SIZE[size]}>
            {text}
          </JapaneseText>
        ) : (
          <span className={SIZE[size]}>{text}</span>
        )}
      </div>
      <div>
        {asking && <p className="text-xl leading-tight font-bold split:text-2xl">{asking}</p>}
        <p className="min-h-7 pt-0.5 text-muted-foreground">{note}</p>
      </div>
    </div>
  );
}
