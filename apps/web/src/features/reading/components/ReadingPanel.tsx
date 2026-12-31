/**
 * One reading passage (specs.md S18 G2): the text, a count-up timer with the suggested time, every
 * question on the same screen, one submit. The server grades – answers arrive only with the result.
 * Keys while answering: 1–4 choose for the active question (then the next one becomes active),
 * ←/→ move between questions, Enter submits. After the result Enter goes to the next passage.
 */
import type { ReadingPassage, ReadingResult } from '@nihongo/shared';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ChoiceList } from '@/components/common/ChoiceList';
import { JapaneseText } from '@/components/common/JapaneseText';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { Panel } from '@/components/common/Panel';
import { JlptBadge, RegisterTag } from '@/components/common/RegisterTag';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { cn } from '@/lib/utils';
import { readingApi } from '../api';

const t = vi.reading;
// constants, not literal keys: Biome reads capitalised object keys as components
const [ENTER, LEFT, RIGHT] = ['Enter', 'ArrowLeft', 'ArrowRight'];
const ON_PRIMARY = 'border-primary-foreground/30 bg-transparent text-primary-foreground';

/** m:ss */
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const when = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

/** Whole seconds since mount, ticking once a second until `stopped`. */
function useElapsed(stopped: boolean): () => number {
  const start = useRef(Date.now());
  const [, setTick] = useState(0);
  useEffect(() => {
    if (stopped) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [stopped]);
  return () => Math.max(1, Math.round((Date.now() - start.current) / 1000));
}

export function ReadingPanel({
  passage,
  onSubmitted,
  onNext,
}: {
  passage: ReadingPassage;
  onSubmitted: () => void;
  onNext: () => void;
}) {
  const total = passage.questions.length;
  const [answers, setAnswers] = useState<(number | null)[]>(() => Array(total).fill(null));
  const [active, setActive] = useState(0);
  const submit = useMutation({
    mutationFn: (seconds: number) => readingApi.answer({ passageId: passage.id, answers, seconds }),
    onSuccess: onSubmitted,
  });
  const result = submit.data ?? null;
  const elapsed = useElapsed(result !== null);
  const seconds = result ? result.seconds : elapsed();
  const over = !result && seconds > passage.suggestedSeconds;
  const answering = !result && !submit.isPending;

  const choose = (q: number, choice: number) => {
    setAnswers((a) => a.map((x, i) => (i === q ? choice : x)));
    setActive(Math.min(total - 1, q + 1));
  };
  const blanks = answers.filter((a) => a === null).length;

  useHotkeys(
    {
      [RIGHT]: () => setActive((a) => Math.min(total - 1, a + 1)),
      [LEFT]: () => setActive((a) => Math.max(0, a - 1)),
      [ENTER]: () => submit.mutate(elapsed()),
    },
    { enabled: answering },
  );
  useHotkeys({ [ENTER]: onNext }, { enabled: result !== null });

  return (
    <article className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{passage.isNew ? t.isNew : t.dueAgain}</span>
          <JlptBadge level={passage.jlptLevel} />
          <RegisterTag register={passage.register} />
          <span>{t.chars(passage.charCount)}</span>
        </div>
        <p
          role="timer"
          aria-label={t.timer}
          className={cn(
            'shrink-0 text-sm tabular-nums',
            over ? 'text-caution-ink' : 'text-muted-foreground',
          )}
        >
          <span className="text-base text-foreground">{clock(seconds)}</span>
          {' · '}
          {t.suggested(clock(passage.suggestedSeconds))}
        </p>
      </div>

      <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[3fr_2fr]">
        {/* the text stays in view while the questions scroll; a long text scrolls by itself */}
        <Panel
          aria-label={t.passage}
          className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto"
        >
          <JapaneseText className="block whitespace-pre-wrap text-lg leading-loose">
            {passage.ja.trim()}
          </JapaneseText>
        </Panel>

        <Panel aria-label={t.questions} className="flex flex-col gap-5">
          {passage.questions.map((q, n) => {
            const graded = result?.questions[n] ?? null;
            return (
              <div
                key={q.id}
                className={cn(
                  'flex flex-col gap-2 border-l-2 pl-3',
                  answering && n === active ? 'border-accent' : 'border-transparent',
                )}
              >
                <p className="flex items-start gap-2">
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {t.question(n + 1)}
                  </span>
                  {/* ○ / × sit on the choice rows (ChoiceList), not repeated here */}
                  <JapaneseText className="flex-1">{q.promptJa}</JapaneseText>
                </p>
                <ChoiceList
                  label={t.choicesOf(n + 1)}
                  lang="ja"
                  className="mx-0 max-w-none"
                  choices={q.choices}
                  chosen={graded ? graded.chosen : (answers[n] ?? null)}
                  correct={graded ? graded.answer : null}
                  disabled={!answering}
                  hotkeys={answering && n === active}
                  onChoose={(i) => choose(n, i)}
                />
                {graded && graded.chosen === null && (
                  <p className="text-sm text-muted-foreground">{t.blank}</p>
                )}
              </div>
            );
          })}

          {submit.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}

          {result ? (
            <ResultBlock result={result} onNext={onNext} />
          ) : (
            <div className="flex flex-col gap-3 border-t pt-4">
              <p className="min-h-5 text-sm text-muted-foreground">
                {blanks > 0 && blanks < total ? t.unanswered(blanks) : ''}
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <Button disabled={!answering} onClick={() => submit.mutate(elapsed())}>
                  {submit.isPending ? t.submitting : t.submit} <Kbd className={ON_PRIMARY}>↵</Kbd>
                </Button>
                <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <Shortcut keys="1–4" label={t.keys.choose} />
                  <Shortcut keys="← →" label={t.keys.move} />
                </span>
              </div>
            </div>
          )}
        </Panel>
      </div>
    </article>
  );
}

function ResultBlock({ result, onNext }: { result: ReadingResult; onNext: () => void }) {
  return (
    <div className="flex flex-col gap-3 border-t pt-4" aria-live="polite">
      <p className="text-lg font-semibold">{t.score(result.correct, result.total)}</p>
      <p className="text-sm">
        {t.time(clock(result.seconds), clock(result.suggestedSeconds))}
        {' · '}
        {t.speed(result.cpm)}
      </p>
      {result.vi && (
        <p className="text-sm text-muted-foreground">
          {t.summaryVi}: {result.vi}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm">
          {t.rating[result.rating]} · {t.nextDue(when(result.due))}
        </span>
        {/* Enter is a page hotkey; no autofocus here, or Enter would also click the button */}
        <Button onClick={onNext}>
          {t.next} <Kbd className={ON_PRIMARY}>↵</Kbd>
        </Button>
      </div>
    </div>
  );
}
