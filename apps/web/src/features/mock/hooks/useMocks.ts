import { useQuery } from '@tanstack/react-query';
import { testsApi } from '@/components/tests/api';

/** The Mock screen data (specs.md S19 "Chi tiết (h)"). */
export const useMocksQuery = () =>
  useQuery({ queryKey: ['tests', 'mocks'], queryFn: testsApi.mocks, retry: false });
