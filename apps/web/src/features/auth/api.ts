import type { AuthSessionResponse, PinLoginRequest } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getAuthSession = () => apiFetch<AuthSessionResponse>('/api/auth/session');

export const loginWithPin = (body: PinLoginRequest) =>
  apiFetch<void>('/api/auth/pin', { method: 'POST', body: JSON.stringify(body) });
