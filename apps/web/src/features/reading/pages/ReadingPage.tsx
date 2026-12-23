/**
 * Đọc hiểu (specs.md S18 G2): reviewed reading passages, each with its own FSRS schedule – due
 * ones first, then new ones within today's quota. One reading column, left-aligned (design.md §5.5).
 */
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { PageHead } from '@/components/common/PageHead';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { ReadingPanel } from '../components/ReadingPanel';
import { ReadingTrend } from '../components/ReadingTrend';
import { useNextPassageQuery, useReadingSummaryQuery } from '../hooks/useReading';

const t = vi.reading;

export function ReadingPage() {
  const queryClient = useQueryClient();
  const summary = useReadingSummaryQuery();
  const next = useNextPassageQuery();
  const s = summary.data;
  const passage = next.data?.passage ?? null;

  const onSubmitted = () =>
    void queryClient.invalidateQueries({ queryKey: ['reading', 'summary'] });
  const onNext = () => void queryClient.invalidateQueries({ queryKey: ['reading', 'next'] });

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHead title={t.title} intro={t.intro}>
        <p className="min-h-5 text-sm font-semibold">
          {s && `${t.summary(s.due, s.fresh)} · ${t.newQuota(s.newToday, s.newPerDay)}`}
        </p>
        <Link
          to={ROUTES.culture}
          className="w-fit text-sm font-semibold text-sora-ink underline-offset-4 hover:underline"
        >
          {vi.culture.open}
        </Link>
      </PageHead>

      {s && <ReadingTrend summary={s} />}

      {next.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {next.data && !passage && (
        <p className="text-sm text-muted-foreground">
          {next.data.reason === 'new-limit'
            ? t.newLimit
            : next.data.reason === 'done'
              ? t.done
              : t.empty}
        </p>
      )}
      {passage && (
        <ReadingPanel
          key={`${passage.id}-${next.dataUpdatedAt}`}
          passage={passage}
          onSubmitted={onSubmitted}
          onNext={onNext}
        />
      )}
    </div>
  );
}
