import type {
  ApproveDraftRequest,
  ApproveDraftResponse,
  ContentDraftsResponse,
  ReviewKind,
} from '@nihongo/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';

export const contentReviewApi = {
  drafts: (kind: ReviewKind) => apiFetch<ContentDraftsResponse>(`/api/content-review?kind=${kind}`),
  approve: (body: ApproveDraftRequest) =>
    apiFetch<ApproveDraftResponse>('/api/content-review/approve', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export function useDraftsQuery(kind: ReviewKind) {
  return useQuery({
    queryKey: ['content-review', kind],
    queryFn: () => contentReviewApi.drafts(kind),
    retry: false,
  });
}

export function useApproveDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: contentReviewApi.approve,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['content-review'] }),
  });
}
