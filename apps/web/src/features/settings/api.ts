import type {
  HealthResponse,
  SettingsResponse,
  TelegramSettings,
  UpdateSettingsRequest,
  UpdateTelegramSettingsRequest,
} from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getHealth = () => apiFetch<HealthResponse>('/api/health');
export const getSettings = () => apiFetch<SettingsResponse>('/api/settings');
export const putSettings = (body: UpdateSettingsRequest) =>
  apiFetch<SettingsResponse>('/api/settings', { method: 'PUT', body: JSON.stringify(body) });
export const getTelegramSettings = () => apiFetch<TelegramSettings>('/api/settings/telegram');
export const putTelegramSettings = (body: UpdateTelegramSettingsRequest) =>
  apiFetch<TelegramSettings>('/api/settings/telegram', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
