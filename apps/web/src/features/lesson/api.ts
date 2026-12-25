import type { CompleteLessonResponse, LessonsNextResponse } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

/** What to take the batch from: a curriculum lesson, an IT stage, or the head of the queue (S17). */
export interface LessonSource {
  lesson?: string | undefined;
  stage?: string | undefined;
}

export const getNextLesson = ({ lesson, stage }: LessonSource) => {
  const query = new URLSearchParams({ ...(lesson && { lesson }), ...(stage && { stage }) });
  return apiFetch<LessonsNextResponse>(`/api/lessons/next${query.size > 0 ? `?${query}` : ''}`);
};

export const completeLesson = (itemIds: string[]) =>
  apiFetch<CompleteLessonResponse>('/api/lessons/complete', {
    method: 'POST',
    body: JSON.stringify({ itemIds }),
  });
