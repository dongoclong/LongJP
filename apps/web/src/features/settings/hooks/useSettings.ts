import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getHealth,
  getSettings,
  getTelegramSettings,
  putSettings,
  putTelegramSettings,
} from '../api';

export function useHealthQuery() {
  return useQuery({ queryKey: ['settings', 'health'], queryFn: getHealth, retry: false });
}

export const settingsQuery = () =>
  queryOptions({ queryKey: ['settings', 'learning'], queryFn: getSettings, retry: false });

export function useSettingsQuery() {
  return useQuery(settingsQuery());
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

export function useTelegramSettingsQuery() {
  return useQuery({
    queryKey: ['settings', 'telegram'],
    queryFn: getTelegramSettings,
    retry: false,
  });
}

export function useSaveTelegramSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: putTelegramSettings,
    onSuccess: (data) => queryClient.setQueryData(['settings', 'telegram'], data),
  });
}
