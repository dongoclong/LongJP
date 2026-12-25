import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getHealth,
  getSettings,
  getTelegramSettings,
  getTestSettings,
  putSettings,
  putTelegramSettings,
  putTestSettings,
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

export function useTestSettingsQuery() {
  return useQuery({ queryKey: ['settings', 'tests'], queryFn: getTestSettings, retry: false });
}

export function useSaveTestSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: putTestSettings,
    onSuccess: (data) => {
      queryClient.setQueryData(['settings', 'tests'], data);
      // what is due depends on these values
      void queryClient.invalidateQueries({ queryKey: ['tests'] });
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
