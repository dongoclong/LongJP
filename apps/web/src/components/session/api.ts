import type {
  AnswerRequest,
  AnswerResponse,
  DueReviewsResponse,
  ItemDetailDto,
  OverrideResponse,
} from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getDueReviews = (limit = 50) =>
  apiFetch<DueReviewsResponse>(`/api/reviews/due?limit=${limit}`);

/** keepalive: the request still completes when the page is left (Esc, closing the tab). */
export const postAnswer = (cardId: string, body: AnswerRequest) =>
  apiFetch<AnswerResponse>(`/api/reviews/${encodeURIComponent(cardId)}/answer`, {
    method: 'POST',
    body: JSON.stringify(body),
    keepalive: true,
  });

export const postOverride = (logId: number) =>
  apiFetch<OverrideResponse>(`/api/reviews/${logId}/override`, { method: 'POST' });

export interface SessionApi {
  answer: typeof postAnswer;
  override: typeof postOverride;
}

export const sessionApi: SessionApi = { answer: postAnswer, override: postOverride };

export const getItemDetail = (id: string) =>
  apiFetch<ItemDetailDto>(`/api/items/${encodeURIComponent(id)}`);

export const getRuleDetail = (id: string) =>
  apiFetch<ItemDetailDto>(`/api/rules/${encodeURIComponent(id)}`);
