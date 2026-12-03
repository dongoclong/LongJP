import { useQuery } from '@tanstack/react-query';
import { getHealth } from '../api';

export function useHealthQuery() {
  return useQuery({ queryKey: ['settings', 'health'], queryFn: getHealth, retry: false });
}
