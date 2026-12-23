import type { CultureList, CultureStory } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const cultureApi = {
  list: () => apiFetch<CultureList>('/api/culture'),
  story: (id: string) => apiFetch<CultureStory>(`/api/culture/${encodeURIComponent(id)}`),
};
