/**
 * Load a tab's data while the pointer rests on (or focus reaches) its nav link, so the page opens
 * with its numbers already there (design.md §7.1). Only the read-only summaries a page opens
 * with: never the "next exercise" queries, which pick what to show.
 */
import type { QueryClient } from '@tanstack/react-query';
import { streakQuery } from '@/components/streak/api';
import { testsDueQuery } from '@/components/tests/api';
import { curriculumQuery } from '@/features/curriculum/hooks/useCurriculum';
import { dashboardQuery } from '@/features/dashboard/hooks/useDashboard';
import { readingSummaryQuery } from '@/features/reading/hooks/useReading';
import { settingsQuery } from '@/features/settings/hooks/useSettings';
import { coverageQuery, statsQuery } from '@/features/stats/hooks/useStats';
import { writingSummaryQuery } from '@/features/writing/hooks/useWriting';
import { ROUTES } from '@/lib/routes';

/** Data fetched within this window is not fetched again on hover. */
const FRESH_MS = 30_000;

const PREFETCH: Record<string, (qc: QueryClient) => Promise<void>[]> = {
  [ROUTES.dashboard]: (qc) => [
    qc.prefetchQuery({ ...dashboardQuery(), staleTime: FRESH_MS }),
    qc.prefetchQuery({ ...testsDueQuery(), staleTime: FRESH_MS }),
    qc.prefetchQuery({ ...streakQuery(), staleTime: FRESH_MS }),
  ],
  [ROUTES.stats]: (qc) => [
    qc.prefetchQuery({ ...statsQuery(7), staleTime: FRESH_MS }),
    qc.prefetchQuery({ ...coverageQuery(), staleTime: FRESH_MS }),
  ],
  [ROUTES.reading]: (qc) => [qc.prefetchQuery({ ...readingSummaryQuery(), staleTime: FRESH_MS })],
  [ROUTES.writing]: (qc) => [qc.prefetchQuery({ ...writingSummaryQuery(), staleTime: FRESH_MS })],
  [ROUTES.curriculum]: (qc) => [qc.prefetchQuery({ ...curriculumQuery(), staleTime: FRESH_MS })],
  [ROUTES.streak]: (qc) => [qc.prefetchQuery({ ...streakQuery(), staleTime: FRESH_MS })],
  [ROUTES.settings]: (qc) => [qc.prefetchQuery({ ...settingsQuery(), staleTime: FRESH_MS })],
};

export function prefetchRoute(queryClient: QueryClient, to: string) {
  // errors stay in the cache; the page shows them when it opens
  void Promise.all(PREFETCH[to]?.(queryClient) ?? []);
}
