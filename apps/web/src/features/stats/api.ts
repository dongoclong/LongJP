import type { CoverageResponse, StatsResponse } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getStats = (days: number) => apiFetch<StatsResponse>(`/api/stats?days=${days}`);
export const getCoverage = () => apiFetch<CoverageResponse>('/api/stats/coverage');
