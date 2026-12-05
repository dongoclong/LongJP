/** Optional AI (specs.md S7, S11) – shared by Mining and Settings. */
import type { AiStatus, RedactResponse, RedactTerms, SentenceExplanation } from '@nihongo/shared';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';

export const aiApi = {
  status: () => apiFetch<AiStatus>('/api/ai/status'),
  redact: (text: string) =>
    apiFetch<RedactResponse>('/api/ai/redact', { method: 'POST', body: JSON.stringify({ text }) }),
  explain: (previewId: string) =>
    apiFetch<SentenceExplanation>('/api/ai/explain', {
      method: 'POST',
      body: JSON.stringify({ previewId }),
    }),
  getTerms: () => apiFetch<RedactTerms>('/api/ai/redact-terms'),
  putTerms: (terms: string[]) =>
    apiFetch<RedactTerms>('/api/ai/redact-terms', {
      method: 'PUT',
      body: JSON.stringify({ terms }),
    }),
};

export function useAiStatusQuery() {
  return useQuery({ queryKey: ['ai', 'status'], queryFn: aiApi.status, retry: false });
}
