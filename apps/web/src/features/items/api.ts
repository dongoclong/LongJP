import type { ItemDetailDto } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getItem = (id: string) =>
  apiFetch<ItemDetailDto>(`/api/items/${encodeURIComponent(id)}`);
