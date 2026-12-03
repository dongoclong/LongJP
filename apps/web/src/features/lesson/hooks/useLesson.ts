import { useMutation, useQuery } from '@tanstack/react-query';
import { completeLesson, getNextLesson } from '../api';

export function useNextLessonQuery() {
  return useQuery({
    queryKey: ['lesson', 'next'],
    queryFn: getNextLesson,
    gcTime: 0,
    retry: false,
  });
}

export function useCompleteLessonMutation() {
  return useMutation({ mutationFn: completeLesson });
}
