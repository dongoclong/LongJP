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
  /** The next draft shows at once; the server's list (all override files read again) follows. */
  const settle = (reviewed: number) => (_: unknown, word: { form: string; reading: string }) => {
    queryClient.setQueriesData<MeaningDraftsResponse>({ queryKey: ['meanings'] }, (old) => {
      const done = old?.drafts.find((d) => d.form === word.form && d.reading === word.reading);
      if (!old || !done) return old;
      return {
        drafts: old.drafts.filter((d) => d !== done),
        counts: old.counts.map((c) =>
          c.level === done.jlptLevel ? { ...c, count: c.count - 1 } : c,
        ),
        reviewed: old.reviewed + reviewed,
      };
    });
    void queryClient.invalidateQueries({ queryKey: ['meanings'] });
  };
  return {
    review: useMutation({ mutationFn: meaningsApi.review, onSuccess: settle(1) }),
    reject: useMutation({ mutationFn: meaningsApi.reject, onSuccess: settle(0) }),
  };
}
