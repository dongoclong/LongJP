import type { MiningAddRequest, MiningAddResponse, MiningParseResponse } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const miningApi = {
  parse: (text: string) =>
    apiFetch<MiningParseResponse>('/api/mining/parse', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  add: (body: MiningAddRequest) =>
    apiFetch<MiningAddResponse>('/api/mining/add', { method: 'POST', body: JSON.stringify(body) }),
};
