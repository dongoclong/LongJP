import { useQuery } from '@tanstack/react-query';
import { getRule } from '../api';

export function useRuleQuery(id: string) {
  return useQuery({ queryKey: ['rules', id], queryFn: () => getRule(id), retry: false });
}
