import type {
  CurriculumLesson,
  CurriculumResponse,
  JlptLevel,
  UnlockItemResponse,
} from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getCurriculum = (level?: JlptLevel) =>
  apiFetch<CurriculumResponse>(`/api/curriculum${level ? `?level=${level}` : ''}`);

export const getCurriculumLesson = (id: string) =>
  apiFetch<CurriculumLesson>(`/api/curriculum/lessons/${encodeURIComponent(id)}`);

/** "Học vượt" (specs.md S1.3). */
export const unlockItem = (itemId: string) =>
  apiFetch<UnlockItemResponse>(`/api/items/${encodeURIComponent(itemId)}/unlock`, {
    method: 'POST',
  });
