import type { HealthResponse } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getHealth = () => apiFetch<HealthResponse>('/api/health');
