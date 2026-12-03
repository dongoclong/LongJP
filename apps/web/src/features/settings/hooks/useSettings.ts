import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getHealth, getSettings, putSettings } from '../api';

export function useHealthQuery() {
  return useQuery({ queryKey: ['settings', 'health'], queryFn: getHealth, retry: false });
}

export function useSettingsQuery() {
  return useQuery({ queryKey: ['settings', 'learning'], queryFn: getSettings, retry: false });
}

export function useSaveSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: putSettings,
    onSuccess: (data) => {
      queryClient.setQueryData(['settings', 'learning'], data);
      // quota and unlocking depend on these values
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
