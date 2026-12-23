import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { getCoverage, getStats } from '../api';

export const statsQuery = (days: number) =>
  queryOptions({
    queryKey: ['stats', 'accuracy', days],
    queryFn: () => getStats(days),
    placeholderData: keepPreviousData,
    retry: false,
  });

export function useStatsQuery(days: number) {
  return useQuery(statsQuery(days));
}

export const coverageQuery = () =>
  queryOptions({ queryKey: ['stats', 'coverage'], queryFn: getCoverage, retry: false });

export function useCoverageQuery() {
  return useQuery(coverageQuery());
}
