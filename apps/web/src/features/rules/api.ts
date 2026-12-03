import type { ItemDetailDto } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getRule = (id: string) =>
  apiFetch<ItemDetailDto>(`/api/rules/${encodeURIComponent(id)}`);
