import type { CompleteLessonResponse, LessonsNextResponse } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

export const getNextLesson = () => apiFetch<LessonsNextResponse>('/api/lessons/next');

export const completeLesson = (itemIds: string[]) =>
  apiFetch<CompleteLessonResponse>('/api/lessons/complete', {
    method: 'POST',
    body: JSON.stringify({ itemIds }),
  });
