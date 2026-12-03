import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { getDueReviews } from '@/components/session/api';

/** Due cards when the session opens – never from an old cache (gcTime 0). */
export function useDueReviewsQuery() {
  return useQuery({
    queryKey: ['reviews', 'due'],
    queryFn: () => getDueReviews(),
    gcTime: 0,
    retry: false,
  });
}

/** Next due cards while the session runs (prefetch). */
export function useLoadMoreReviews() {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      queryClient
        .fetchQuery({
          queryKey: ['reviews', 'due', 'more', performance.now()],
          queryFn: () => getDueReviews(),
          gcTime: 0,
        })
        .then((r) => r.questions),
    [queryClient],
  );
}
