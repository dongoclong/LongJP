import type { SelfRating, ShadowingLogResponse, ShadowingSession } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const speakingApi = {
  shadowingSession: () => apiFetch<ShadowingSession>('/api/shadowing/session'),
  logShadowing: (itemId: string, selfRating: SelfRating) =>
    apiFetch<ShadowingLogResponse>('/api/shadowing/logs', {
      method: 'POST',
      body: JSON.stringify({ itemId, selfRating }),
    }),
};
