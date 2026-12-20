import type {
  RealTalkAdd,
  RealTalkCreate,
  RealTalkList,
  RealTalkLog,
  SelfRating,
  ShadowingLogResponse,
  ShadowingSession,
} from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const speakingApi = {
  shadowingSession: () => apiFetch<ShadowingSession>('/api/shadowing/session'),
  logShadowing: (itemId: string, selfRating: SelfRating) =>
    apiFetch<ShadowingLogResponse>('/api/shadowing/logs', {
      method: 'POST',
      body: JSON.stringify({ itemId, selfRating }),
    }),
};

export const realTalkApi = {
  list: () => apiFetch<RealTalkList>('/api/real-talk'),
  create: (body: RealTalkCreate) =>
    apiFetch<RealTalkLog>('/api/real-talk', { method: 'POST', body: JSON.stringify(body) }),
  add: (logId: number, index: number, body: RealTalkAdd) =>
    apiFetch<RealTalkLog>(`/api/real-talk/${logId}/phrases/${index}/add`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  setCorrect: (itemId: string, correct: string) =>
    apiFetch<null>(`/api/real-talk/items/${encodeURIComponent(itemId)}/correct`, {
      method: 'PUT',
      body: JSON.stringify({ correct }),
    }),
};
