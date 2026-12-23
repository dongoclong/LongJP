import type { ExerciseKind } from '@nihongo/shared';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { writingApi } from '../api';

export const writingSummaryQuery = () =>
  queryOptions({ queryKey: ['writing', 'summary'], queryFn: writingApi.summary, retry: false });

export function useWritingSummaryQuery() {
  return useQuery(writingSummaryQuery());
}

/** The exercise to do now; refetched (invalidated) once the current one is graded. */
export function useNextExerciseQuery(kind: ExerciseKind | null) {
  return useQuery({
    queryKey: ['writing', 'next', kind],
    queryFn: () => writingApi.next(kind ?? undefined),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}
