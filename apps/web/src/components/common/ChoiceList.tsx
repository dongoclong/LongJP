/**
 * Multiple choice (specs.md S5.3 – meaning cards without a reviewed Vietnamese meaning):
 * rows numbered 1–4, keys 1–4 choose (there is no text box, so digits are free).
 * After grading the right row gets ○ and a wrong pick gets ×.
 */
import { useHotkeys } from '@/lib/hotkeys';
import { cn } from '@/lib/utils';
import { GradeMark } from './GradeMark';
import { Kbd } from './Kbd';

export function ChoiceList({
  choices,
  chosen,
  correct,
  onChoose,
  disabled = false,
  label,
  lang,
  hotkeys = true,
  className,
}: {
  choices: string[];
  chosen: number | null;
  /** Index of the right answer, known after grading. */
  correct: number | null;
  onChoose: (index: number) => void;
  disabled?: boolean;
  label: string;
  /** "ja" when the options are Japanese (design.md §3.1). */
  lang?: string;
  /** Keys 1–4 – off when several lists share a screen and only one may listen. */
  hotkeys?: boolean;
  className?: string;
}) {
  useHotkeys(Object.fromEntries(choices.map((_, i) => [String(i + 1), () => onChoose(i)])), {
    enabled: !disabled && hotkeys,
  });

  return (
    <ol
      aria-label={label}
      className={cn('mx-auto flex w-full max-w-[480px] flex-col gap-2', className)}
    >
      {choices.map((choice, i) => {
        const mark =
          correct === null ? null : i === correct ? 'correct' : i === chosen ? 'wrong' : null;
        return (
          <li key={choice}>
            <button
              type="button"
              disabled={disabled}
              aria-pressed={chosen === i}
              onClick={() => onChoose(i)}
              className={cn(
                'flex min-h-12 w-full items-center gap-3 rounded-md border-2 border-transparent bg-card px-3 text-left shadow-small transition-colors duration-[var(--dur-fast)] hover:border-matcha-bg disabled:cursor-default disabled:hover:border-transparent',
                chosen === i && 'border-matcha disabled:hover:border-matcha',
              )}
            >
              <Kbd>{i + 1}</Kbd>
              <span lang={lang} className={cn('flex-1', lang === 'ja' && 'text-lg')}>
                {choice}
              </span>
              <span className="size-8 shrink-0">
                {mark && <GradeMark grade={mark} className="size-8" />}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
