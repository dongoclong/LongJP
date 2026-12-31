import type { JlptLevel } from '@nihongo/shared';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { curriculumQuery } from '@/components/curriculum/api';
import { getRuleDetail } from '@/components/session/api';
import { getCoverage, getDashboard } from '../api';

export const dashboardQuery = () =>
  queryOptions({ queryKey: ['dashboard'], queryFn: getDashboard, retry: false });

export function useDashboardQuery() {
  return useQuery(dashboardQuery());
}

export function useCoverageQuery() {
  return useQuery({ queryKey: ['dashboard', 'coverage'], queryFn: getCoverage, retry: false });
}

/** The lessons of the level being studied. */
export function useLevelLessonsQuery(level: JlptLevel | undefined) {
  return useQuery({ ...curriculumQuery(level), enabled: !!level });
}

/** The tip of the day with its examples (same cache as the rule page). */
export function useTipQuery(ruleId: string | undefined) {
  return useQuery({
    queryKey: ['rules', ruleId],
    queryFn: () => getRuleDetail(ruleId ?? ''),
    enabled: !!ruleId,
    retry: false,
  });
}
