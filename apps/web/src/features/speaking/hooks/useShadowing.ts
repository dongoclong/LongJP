import { useQuery } from '@tanstack/react-query';
import { speakingApi } from '../api';

/** One session of sentences; fetched again for "Phiên mới". */
export function useShadowingSessionQuery() {
  return useQuery({
    queryKey: ['speaking', 'shadowing'],
    queryFn: speakingApi.shadowingSession,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
}
