import type { ReadAloudLevel } from '@nihongo/shared';
import { useQuery } from '@tanstack/react-query';
import { readAloudApi } from '../api';

export const READ_ALOUD_KEY = ['speaking', 'read-aloud'] as const;

export const useReadAloudOverviewQuery = () =>
  useQuery({
    queryKey: [...READ_ALOUD_KEY, 'overview'],
    queryFn: readAloudApi.overview,
    retry: false,
  });

/** A text for one sitting: not fetched again while Long is reading it. */
export const useReadAloudTextQuery = (level: ReadAloudLevel, id: string) =>
  useQuery({
    queryKey: [...READ_ALOUD_KEY, 'text', level, id],
    queryFn: () => readAloudApi.text(level, id),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
