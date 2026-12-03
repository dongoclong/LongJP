import { useQuery } from '@tanstack/react-query';
import { getItem } from '../api';

export function useItemQuery(id: string) {
  return useQuery({ queryKey: ['items', id], queryFn: () => getItem(id), retry: false });
}
