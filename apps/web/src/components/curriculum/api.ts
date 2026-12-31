/** Lessons of a level with their progress: the curriculum page and "Hôm nay" (design.md §5.2). */
import type { CurriculumResponse, JlptLevel } from '@nihongo/shared';
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';

const getCurriculum = (level?: JlptLevel) =>
  apiFetch<CurriculumResponse>(`/api/curriculum${level ? `?level=${level}` : ''}`);

export const curriculumQuery = (level?: JlptLevel) =>
  queryOptions({
    queryKey: ['curriculum', 'levels', level ?? null],
    queryFn: () => getCurriculum(level),
    placeholderData: keepPreviousData,
    retry: false,
  });
