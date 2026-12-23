/** Streak API (specs.md S3.7) – Dashboard corner, streak page, Settings, end of a session. */
import type { CompleteStreakResponse, StreakResponse, Vacation } from '@nihongo/shared';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';

export const streakApi = {
  get: (month?: string) => apiFetch<StreakResponse>(`/api/streak${month ? `?month=${month}` : ''}`),
  complete: () => apiFetch<CompleteStreakResponse>('/api/streak/complete', { method: 'POST' }),
  setVacation: (v: Vacation) =>
    apiFetch<StreakResponse>('/api/streak/vacation', { method: 'PUT', body: JSON.stringify(v) }),
  cancelVacation: () => apiFetch<StreakResponse>('/api/streak/vacation', { method: 'DELETE' }),
};

export const streakQuery = (month?: string) =>
  queryOptions({
    queryKey: ['streak', month ?? 'current'],
    queryFn: () => streakApi.get(month),
    retry: false,
  });

export function useStreakQuery(month?: string) {
  return useQuery(streakQuery(month));
}
