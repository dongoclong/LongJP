import { useMutation, useQuery } from '@tanstack/react-query';
import { completeLesson, getNextLesson, type LessonSource } from '../api';

export function useNextLessonQuery(source: LessonSource) {
  return useQuery({
    queryKey: ['lesson', 'next', source.lesson ?? source.stage ?? null],
    queryFn: () => getNextLesson(source),
    gcTime: 0,
    retry: false,
  });
}

export function useCompleteLessonMutation() {
  return useMutation({ mutationFn: completeLesson });
}
