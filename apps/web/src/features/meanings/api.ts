import type { JlptLevel, MeaningDraftsResponse, MeaningReviewResponse } from '@nihongo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';

export const meaningsApi = {
  drafts: (level?: JlptLevel) =>
    apiFetch<MeaningDraftsResponse>(`/api/meanings/drafts${level ? `?level=${level}` : ''}`),
  review: (body: { form: string; reading: string; meaningsVi: string[] }) =>
    apiFetch<MeaningReviewResponse>('/api/meanings/review', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reject: (body: { form: string; reading: string }) =>
    apiFetch<MeaningReviewResponse>('/api/meanings/reject', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export function useMeaningDraftsQuery(level?: JlptLevel) {
  return useQuery({
    queryKey: ['meanings', 'drafts', level ?? null],
    queryFn: () => meaningsApi.drafts(level),
    retry: false,
  });
}

export function useMeaningMutations() {
  const queryClient = useQueryClient();
  const onSuccess = () => void queryClient.invalidateQueries({ queryKey: ['meanings'] });
  return {
    review: useMutation({ mutationFn: meaningsApi.review, onSuccess }),
    reject: useMutation({ mutationFn: meaningsApi.reject, onSuccess }),
  };
}
