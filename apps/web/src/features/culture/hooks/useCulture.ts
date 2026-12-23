import { useQuery } from '@tanstack/react-query';
import { cultureApi } from '../api';

export const useCultureListQuery = () =>
  useQuery({ queryKey: ['culture', 'list'], queryFn: cultureApi.list });

export const useCultureStoryQuery = (id: string) =>
  useQuery({
    queryKey: ['culture', 'story', id],
    queryFn: () => cultureApi.story(id),
    retry: false,
  });
