import { queryOptions, useQuery } from '@tanstack/react-query';
import { readingApi } from '../api';

export const readingSummaryQuery = () =>
  queryOptions({ queryKey: ['reading', 'summary'], queryFn: readingApi.summary, retry: false });

export function useReadingSummaryQuery() {
  return useQuery(readingSummaryQuery());
}

/** The passage to read now; refetched (invalidated) when Long moves on after the result. */
export function useNextPassageQuery() {
  return useQuery({
    queryKey: ['reading', 'next'],
    queryFn: readingApi.next,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}
