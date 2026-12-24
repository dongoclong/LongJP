/** Periodic tests API (specs.md S10.2) – shared by the Dashboard, the session end and the test page. */
import type {
  AnswerTestRequest,
  MockLevel,
  MocksResponse,
  TestKind,
  TestResponse,
  TestSectionRequest,
  TestsDueResponse,
} from '@nihongo/shared';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';

export const testsApi = {
  due: () => apiFetch<TestsDueResponse>('/api/tests/due'),
  create: (kind: TestKind, level?: MockLevel) =>
    apiFetch<TestResponse>('/api/tests', { method: 'POST', body: JSON.stringify({ kind, level }) }),
  /** JLPT mock tests (specs.md S19 "Chi tiết (h)"). */
  mocks: () => apiFetch<MocksResponse>('/api/tests/mocks'),
  get: (id: number) => apiFetch<TestResponse>(`/api/tests/${id}`),
  answer: (id: number, body: AnswerTestRequest) =>
    apiFetch<void>(`/api/tests/${id}/answers`, { method: 'POST', body: JSON.stringify(body) }),
  finish: (id: number) => apiFetch<TestResponse>(`/api/tests/${id}/finish`, { method: 'POST' }),
  /** Full mock: lock the running part, or start the next one (S19 "Chi tiết (h2)"). */
  section: (id: number, action: TestSectionRequest['action']) =>
    apiFetch<TestResponse>(`/api/tests/${id}/section`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),
  postpone: (kind: 'kanji' | 'mock') =>
    apiFetch<TestsDueResponse>('/api/tests/postpone', {
      method: 'POST',
      body: JSON.stringify({ kind }),
    }),
};

export const testsDueQuery = () =>
  queryOptions({ queryKey: ['tests', 'due'], queryFn: testsApi.due, retry: false });

export function useTestsDueQuery(enabled = true) {
  return useQuery({ ...testsDueQuery(), enabled });
}
