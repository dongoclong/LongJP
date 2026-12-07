import type { JlptLevel } from '@nihongo/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getCurriculum, getCurriculumLesson, unlockItem } from '../api';

export function useCurriculumQuery(level?: JlptLevel) {
  return useQuery({
    queryKey: ['curriculum', 'levels', level ?? null],
    queryFn: () => getCurriculum(level),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useCurriculumLessonQuery(id: string) {
  return useQuery({
    queryKey: ['curriculum', 'lesson', id],
    queryFn: () => getCurriculumLesson(id),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useUnlockItemMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unlockItem,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['curriculum'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
