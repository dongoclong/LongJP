import type { CompleteLessonResponse, LessonsNextResponse } from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

/** The next batch of the queue, or of one curriculum lesson ("Học bài này", specs.md S17). */
export const getNextLesson = (lessonId?: string) =>
  apiFetch<LessonsNextResponse>(
    `/api/lessons/next${lessonId ? `?lesson=${encodeURIComponent(lessonId)}` : ''}`,
  );

export const completeLesson = (itemIds: string[]) =>
  apiFetch<CompleteLessonResponse>('/api/lessons/complete', {
    method: 'POST',
    body: JSON.stringify({ itemIds }),
  });
