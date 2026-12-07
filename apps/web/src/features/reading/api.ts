import type {
  ReadingAnswerRequest,
  ReadingNextResponse,
  ReadingResult,
  ReadingSummary,
} from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const readingApi = {
  summary: () => apiFetch<ReadingSummary>('/api/reading/summary'),
  next: () => apiFetch<ReadingNextResponse>('/api/reading/next'),
  answer: (body: ReadingAnswerRequest) =>
    apiFetch<ReadingResult>('/api/reading/answer', { method: 'POST', body: JSON.stringify(body) }),
};
