import type {
  BrseGroups,
  BrseStage,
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

/** IT words by project stage (specs.md S17). */
export const getBrseGroups = () => apiFetch<BrseGroups>('/api/curriculum/brse');
export const unlockGroup = (stage: BrseStage) =>
  apiFetch<BrseGroups>(`/api/curriculum/brse/${stage}/unlock`, { method: 'POST' });

/** "Học vượt" (specs.md S1.3). */
export const unlockItem = (itemId: string) =>
  apiFetch<UnlockItemResponse>(`/api/items/${encodeURIComponent(itemId)}/unlock`, {
    method: 'POST',
  });
