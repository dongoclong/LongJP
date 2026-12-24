/**
 * Đọc hiểu (specs.md S18 G2): reviewed reading passages, each with its own FSRS schedule – due
 * ones first, then new ones within today's quota. Text beside its questions (design.md §5.5).
 */
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { PageHead } from '@/components/common/PageHead';
import { EmptyPanel, Section } from '@/components/common/Panel';
import { Skeleton, SkeletonGroup } from '@/components/common/Skeleton';
import { buttonVariants } from '@/components/ui/button';
import { vi } from '@/i18n/vi';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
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
    <div className="flex flex-col gap-6">
      <PageHead title={t.title} intro={t.intro}>
        <p className="min-h-5 text-sm font-semibold">
          {s && `${t.summary(s.due, s.fresh)} · ${t.newQuota(s.newToday, s.newPerDay)}`}
        </p>
        <Link
          to={ROUTES.culture}
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'w-fit')}
        >
          {vi.culture.open}
        </Link>
      </PageHead>

      {next.isPending && (
        <SkeletonGroup className="grid min-h-96 gap-4 lg:grid-cols-[3fr_2fr]">
          <Skeleton className="h-72 rounded-lg" />
          <Skeleton className="h-96 rounded-lg" />
        </SkeletonGroup>
      )}
      {next.isError && <p className="text-sm text-destructive">⚠ {t.error}</p>}
      {next.data && !passage && (
        <EmptyPanel>
          {next.data.reason === 'new-limit'
            ? t.newLimit
            : next.data.reason === 'done'
              ? t.done
              : t.empty}
        </EmptyPanel>
      )}
      {passage && (
        <ReadingPanel
          key={`${passage.id}-${next.dataUpdatedAt}`}
          passage={passage}
          onSubmitted={onSubmitted}
          onNext={onNext}
        />
      )}
      {/* after the passage has its place, or it would jump down */}
      {s && !next.isPending && (
        <Section title={t.trend}>
          <ReadingTrend summary={s} />
        </Section>
      )}
    </div>
  );
}
