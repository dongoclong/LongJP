import type { JlptLevel } from '@nihongo/shared';
import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { getBrseGroups, getCurriculum, getCurriculumLesson, unlockGroup, unlockItem } from '../api';

export const curriculumQuery = (level?: JlptLevel) =>
  queryOptions({
    queryKey: ['curriculum', 'levels', level ?? null],
    queryFn: () => getCurriculum(level),
    placeholderData: keepPreviousData,
    retry: false,
  });

export function useCurriculumQuery(level?: JlptLevel) {
  return useQuery(curriculumQuery(level));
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

export function useBrseGroupsQuery() {
  return useQuery({ queryKey: ['curriculum', 'brse'], queryFn: getBrseGroups, retry: false });
}

export function useUnlockGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: unlockGroup,
    onSuccess: (data) => {
      queryClient.setQueryData(['curriculum', 'brse'], data);
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
