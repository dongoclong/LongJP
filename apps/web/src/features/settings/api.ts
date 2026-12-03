import type { HealthResponse, SettingsResponse, UpdateSettingsRequest } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getHealth = () => apiFetch<HealthResponse>('/api/health');
export const getSettings = () => apiFetch<SettingsResponse>('/api/settings');
export const putSettings = (body: UpdateSettingsRequest) =>
  apiFetch<SettingsResponse>('/api/settings', { method: 'PUT', body: JSON.stringify(body) });
