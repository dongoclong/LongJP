import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { StudySession } from '@/components/session/StudySession';
import { SessionQuizOffer } from '@/components/tests/SessionQuizOffer';
import { Button } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { useDueReviewsQuery, useLoadMoreReviews } from '../hooks/useDueReviews';

export function ReviewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const due = useDueReviewsQuery();
  const loadMore = useLoadMoreReviews();

  const exit = () => {
    // dashboard numbers change only once per session (frontend-dev skill "Dữ liệu")
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    navigate(ROUTES.dashboard);
  };

  if (due.isPending) return <div className="min-h-dvh" />;
  if (due.isError) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-3 p-6">
        <p className="text-destructive">⚠ {vi.session.loadError}</p>
        <Button variant="outline" onClick={() => due.refetch()}>
          {vi.health.retry}
        </Button>
      </main>
    );
  }
  return (
    <StudySession
      mode="review"
      questions={due.data.questions}
      total={due.data.total}
      loadMore={loadMore}
      onExit={exit}
      afterSession={<SessionQuizOffer />}
    />
  );
}
