import type { CultureList, CultureStory } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const cultureApi = {
  list: () => apiFetch<CultureList>('/api/culture'),
  markRead: (id: string) =>
    apiFetch<void>(`/api/culture/${encodeURIComponent(id)}/read`, { method: 'POST' }),
  story: (id: string) => apiFetch<CultureStory>(`/api/culture/${encodeURIComponent(id)}`),
};
