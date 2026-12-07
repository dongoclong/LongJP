import { useMutation, useQuery } from '@tanstack/react-query';
import { completeLesson, getNextLesson } from '../api';

export function useNextLessonQuery(lessonId?: string) {
  return useQuery({
    queryKey: ['lesson', 'next', lessonId ?? null],
    queryFn: () => getNextLesson(lessonId),
    gcTime: 0,
    retry: false,
  });
}

export function useCompleteLessonMutation() {
  return useMutation({ mutationFn: completeLesson });
}
