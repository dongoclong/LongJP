/**
 * Đọc hiểu (specs.md S18 G2): reviewed reading passages, each with its own FSRS schedule – due
 * ones first, then new ones within today's quota. One reading column, left-aligned (design.md §5.5).
 */
import { useQueryClient } from '@tanstack/react-query';
import { vi } from '@/i18n/vi';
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
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
        <p className="min-h-5 text-sm text-muted-foreground">
          {s && `${t.summary(s.due, s.fresh)} · ${t.newQuota(s.newToday, s.newPerDay)}`}
        </p>
      </div>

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
