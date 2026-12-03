import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getCoverage, getStats } from '../api';

export function useStatsQuery(days: number) {
  return useQuery({
    queryKey: ['stats', 'accuracy', days],
    queryFn: () => getStats(days),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useCoverageQuery() {
  return useQuery({ queryKey: ['stats', 'coverage'], queryFn: getCoverage, retry: false });
}
