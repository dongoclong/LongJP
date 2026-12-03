import type { CoverageResponse, DashboardResponse } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getDashboard = () => apiFetch<DashboardResponse>('/api/dashboard');
export const getCoverage = () => apiFetch<CoverageResponse>('/api/stats/coverage');
