import type {
  HealthResponse,
  RecordingsInfo,
  SettingsResponse,
  TelegramSettings,
  TestSettings,
  UpdateSettingsRequest,
  UpdateTelegramSettingsRequest,
  UpdateTestSettingsRequest,
} from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getHealth = () => apiFetch<HealthResponse>('/api/health');
export const getSettings = () => apiFetch<SettingsResponse>('/api/settings');
export const putSettings = (body: UpdateSettingsRequest) =>
  apiFetch<SettingsResponse>('/api/settings', { method: 'PUT', body: JSON.stringify(body) });
export const getTestSettings = () => apiFetch<TestSettings>('/api/settings/tests');
export const putTestSettings = (body: UpdateTestSettingsRequest) =>
  apiFetch<TestSettings>('/api/settings/tests', { method: 'PUT', body: JSON.stringify(body) });
export const getTelegramSettings = () => apiFetch<TelegramSettings>('/api/settings/telegram');
export const putTelegramSettings = (body: UpdateTelegramSettingsRequest) =>
  apiFetch<TelegramSettings>('/api/settings/telegram', {
    method: 'PUT',
    body: JSON.stringify(body),
  });
/** Recordings of Đọc to on Long's server (specs.md S21). */
export const getRecordings = () => apiFetch<RecordingsInfo>('/api/read-aloud/recordings');
export const putRecordingsKept = (kept: number) =>
  apiFetch<RecordingsInfo>('/api/read-aloud/recordings', {
    method: 'PUT',
    body: JSON.stringify({ kept }),
  });
export const deleteRecordings = () =>
  apiFetch<RecordingsInfo>('/api/read-aloud/recordings', { method: 'DELETE' });
