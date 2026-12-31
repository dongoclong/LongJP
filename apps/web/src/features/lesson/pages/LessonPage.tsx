/**
 * Lesson (business 8.1, design.md §5.4): the rule first, then each item of the batch
 * (← → to move), then a short quiz on the new cards – the same session screen as Review,
 * answered with mode "lesson".
 */
import type { QuestionDto } from '@nihongo/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useFuriganaStore } from '@/components/common/furigana-store';
import { Kbd, Shortcut } from '@/components/common/Kbd';
import { ItemSheet, itemSpeech } from '@/components/item/ItemView';
import { SessionHeader } from '@/components/session/SessionHeader';
import { StudySession } from '@/components/session/StudySession';
import { SessionQuizOffer } from '@/components/tests/SessionQuizOffer';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { tts } from '@/lib/tts';
import { useCompleteLessonMutation, useNextLessonQuery } from '../hooks/useLesson';

const t = vi.lesson;
const [ENTER, ESC, LEFT, RIGHT] = ['Enter', 'Escape', 'ArrowLeft', 'ArrowRight'];

export function LessonPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // "Học bài này" (specs.md S17): ?lesson=l:n5-03 → batch from that lesson, back to it after
  // "Học nhóm này": ?stage=stage-test → batch of that IT stage
  const [params] = useSearchParams();
  const lessonId = params.get('lesson') ?? undefined;
  const stage = params.get('stage') ?? undefined;
  const next = useNextLessonQuery({ lesson: lessonId, stage });
  const complete = useCompleteLessonMutation();
  const toggleFurigana = useFuriganaStore((s) => s.toggle);
  const [step, setStep] = useState(0);
  const [quiz, setQuiz] = useState<QuestionDto[] | null>(null);

  const items = next.data?.items ?? [];
  const item = items[step];
  const last = step === items.length - 1;

  const leave = () => {
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    void queryClient.invalidateQueries({ queryKey: ['curriculum'] });
    if (stage) navigate(ROUTES.curriculumBrse);
    else navigate(lessonId ? ROUTES.curriculumLesson(lessonId) : ROUTES.dashboard);
  };

  function finish() {
    const ids = next.data?.batch?.itemIds;
    if (!ids || complete.isPending) return;
    complete.mutate(ids, {
      onSuccess: (done) => (done.questions.length > 0 ? setQuiz(done.questions) : leave()),
    });
  }

  const forward = () => (last ? finish() : setStep((s) => Math.min(s + 1, items.length - 1)));

  useHotkeys(
    {
      [ESC]: leave,
      // held down it would run through the whole lesson
      [ENTER]: (e) => !e.repeat && forward(),
      [RIGHT]: forward,
      [LEFT]: () => setStep((s) => Math.max(0, s - 1)),
      r: () => {
        const text = item && itemSpeech(item);
        if (text) tts.speak(text);
      },
      h: toggleFurigana,
    },
    { enabled: quiz === null && !!item },
  );
  useHotkeys(
    { [ESC]: leave, [ENTER]: leave },
    { enabled: quiz === null && !item && !next.isPending },
  );

  if (quiz) {
    return (
      <StudySession
        mode="lesson"
        questions={quiz}
        onExit={leave}
        afterSession={<SessionQuizOffer />}
      />
    );
  }
  if (next.isPending) return <div className="min-h-dvh" />;

  if (!item) {
    const message = next.isError
      ? vi.session.loadError
      : next.data?.reason === 'quota'
        ? t.quota
        : lessonId
          ? t.lessonEmpty
          : t.empty;
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 p-6">
        <p>{message}</p>
        <Button onClick={leave}>
          {lessonId ? t.backToLesson : t.back}{' '}
          <Kbd className="border-primary-foreground/30 bg-transparent text-primary-foreground">
            ↵
          </Kbd>
        </Button>
      </main>
    );
  }

  const highlight = next.data?.batch?.itemIds ?? [];
  return (
    <div className="flex min-h-dvh flex-col">
      <SessionHeader
        onExit={leave}
        title={item.type === 'rule' ? t.ruleLabel : t.title}
        progress={(step + 1) / items.length}
        label={t.position(step + 1, items.length)}
        className="mx-auto max-w-5xl px-(--gutter)"
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-(--gutter) pt-4">
        <article
          key={item.id}
          className="flex flex-col gap-6"
          style={{ animation: 'question-in var(--dur-base) var(--ease-standard) both' }}
        >
          <ItemSheet item={item} highlight={highlight} shortcut={<Kbd>R</Kbd>} />
        </article>
        {complete.isError && <p className="text-destructive">⚠ {t.completeError}</p>}
        <nav className="flex items-center justify-between gap-2">
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            <Kbd>←</Kbd> {t.prev}
          </Button>
          <Button
            variant={last ? 'default' : 'outline'}
            onClick={forward}
            disabled={complete.isPending}
          >
            {last ? t.startQuiz : t.next}
            <Kbd
              className={
                last
                  ? 'border-primary-foreground/30 bg-transparent text-primary-foreground'
                  : undefined
              }
            >
              {last ? '↵' : '→'}
            </Kbd>
          </Button>
        </nav>
      </main>

      <footer className="mx-auto hidden w-full max-w-5xl flex-wrap gap-x-5 gap-y-2 px-(--gutter) pt-8 pb-6 text-xs text-muted-foreground sm:flex">
        <Shortcut keys="← →" label={`${t.prev} / ${t.next}`} />
        <Shortcut keys="R" label={t.listen} />
        <Shortcut keys="H" label={vi.session.keys.furigana} />
        <Shortcut keys="↵" label={last ? t.startQuiz : t.next} />
        <Shortcut keys="Esc" label={vi.session.keys.exit} />
      </footer>
    </div>
  );
}
