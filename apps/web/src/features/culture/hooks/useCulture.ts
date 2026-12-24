import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { cultureApi } from '../api';

export const useCultureListQuery = () =>
  useQuery({ queryKey: ['culture', 'list'], queryFn: cultureApi.list });

export const useCultureStoryQuery = (id: string) =>
  useQuery({
    queryKey: ['culture', 'story', id],
    queryFn: () => cultureApi.story(id),
    retry: false,
  });

/** Opening a story counts as reading it (specs.md S19 "Chi tiết (f)"). */
export function useMarkStoryRead(id: string | undefined) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!id) return;
    void cultureApi
      .markRead(id)
      .then(() => {
        void queryClient.invalidateQueries({ queryKey: ['culture', 'list'] });
        void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      })
      .catch(() => {}); // only a reminder: the story itself is on screen
  }, [id, queryClient]);
}
