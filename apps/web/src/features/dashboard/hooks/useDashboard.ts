import { useQuery } from '@tanstack/react-query';
import { getCoverage, getDashboard } from '../api';

export function useDashboardQuery() {
  return useQuery({ queryKey: ['dashboard'], queryFn: getDashboard, retry: false });
}

export function useCoverageQuery() {
  return useQuery({ queryKey: ['dashboard', 'coverage'], queryFn: getCoverage, retry: false });
}
