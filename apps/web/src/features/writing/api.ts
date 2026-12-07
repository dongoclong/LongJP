import type {
  ExerciseKind,
  SelfRating,
  WritingAttempt,
  WritingNextResponse,
  WritingSummary,
} from '@nihongo/shared';
import { apiFetch } from '@/lib/api-client';

const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(path, {
    method: 'POST',
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

export const writingApi = {
  summary: () => apiFetch<WritingSummary>('/api/writing/summary'),
  next: (kind?: ExerciseKind) =>
    apiFetch<WritingNextResponse>(`/api/writing/next${kind ? `?kind=${kind}` : ''}`),
  answer: (exerciseId: string, answer: string) =>
    post<WritingAttempt>('/api/writing/answer', { exerciseId, answer }),
  retry: (attemptId: number, answer: string) =>
    post<WritingAttempt>(`/api/writing/attempts/${attemptId}/retry`, { answer }),
  selfGrade: (attemptId: number, selfRating: SelfRating) =>
    post<WritingAttempt>(`/api/writing/attempts/${attemptId}/self-grade`, { selfRating }),
  startRoleplay: (exerciseId: string) =>
    post<WritingAttempt>('/api/writing/roleplay/start', { exerciseId }),
  turn: (attemptId: number, text: string) =>
    post<WritingAttempt>(`/api/writing/roleplay/${attemptId}/turn`, { text }),
  finish: (attemptId: number) => post<WritingAttempt>(`/api/writing/roleplay/${attemptId}/finish`),
};
