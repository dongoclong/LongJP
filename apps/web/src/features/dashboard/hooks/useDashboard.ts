import { queryOptions, useQuery } from '@tanstack/react-query';
import { getCoverage, getDashboard } from '../api';

export const dashboardQuery = () =>
  queryOptions({ queryKey: ['dashboard'], queryFn: getDashboard, retry: false });

export function useDashboardQuery() {
  return useQuery(dashboardQuery());
}

export function useCoverageQuery() {
  return useQuery({ queryKey: ['dashboard', 'coverage'], queryFn: getCoverage, retry: false });
}
