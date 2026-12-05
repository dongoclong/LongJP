/**
 * After a Review/Lesson session: offer the end-of-session quiz when there are enough recent words
 * (specs.md S10.2). Skippable – Enter/Esc still leave the session; Q starts the quiz.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Kbd } from '@/components/common/Kbd';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { useHotkeys } from '@/lib/hotkeys';
import { ROUTES } from '@/lib/routes';
import { testsApi, useTestsDueQuery } from './api';

const t = vi.tests.quizOffer;

export function SessionQuizOffer() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // answers of the session just ended change what is "recent"
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ['tests', 'due'] });
  }, [queryClient]);
  const due = useTestsDueQuery();
  const [starting, setStarting] = useState(false);
  const quiz = due.data?.sessionQuiz;
  const show = !!quiz?.available;

  async function start() {
    if (!quiz || starting) return;
    setStarting(true);
    try {
      const res = quiz.openTestId ? { id: quiz.openTestId } : await create();
      navigate(ROUTES.test(res.id));
    } catch {
      setStarting(false);
    }
  }
  const create = async () => {
    const res = await testsApi.create('session_quiz');
    return { id: res.status === 'open' ? res.paper.id : res.result.id };
  };

  useHotkeys({ q: () => void start() }, { enabled: show });

  // fixed height whether or not the offer shows: the summary above never moves
  return (
    <div className="flex min-h-24 flex-col items-center gap-3">
      {show && (
        <>
          <p className="text-sm text-muted-foreground">{t.title(quiz.questionCount)}</p>
          <Button variant="outline" onClick={() => void start()} disabled={starting}>
            {t.start} <Kbd>Q</Kbd>
          </Button>
          <p className="text-xs text-muted-foreground">{t.skip}</p>
        </>
      )}
    </div>
  );
}
