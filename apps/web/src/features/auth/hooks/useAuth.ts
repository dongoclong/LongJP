import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAuthSession, loginWithPin } from '../api';

export function useAuthSessionQuery() {
  return useQuery({ queryKey: ['auth', 'session'], queryFn: getAuthSession, retry: false });
}

export function usePinLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: loginWithPin,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['auth', 'session'] }),
  });
}
