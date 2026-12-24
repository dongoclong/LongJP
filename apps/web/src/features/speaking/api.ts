import type {
  ReadAloudAttempt,
  ReadAloudAttemptRequest,
  ReadAloudLevel,
  ReadAloudOverview,
  ReadAloudPhraseRequest,
  ReadAloudText,
  RealTalkAdd,
  RealTalkCreate,
  RealTalkList,
  RealTalkLog,
  SelfRating,
  ShadowingLogResponse,
  ShadowingSession,
  SpeakingPhraseAddRequest,
  SpeakingPhraseAddResponse,
  SpeakingScenarios,
  WritingAttempt,
} from '@nihongo/shared';
import { ApiError, apiFetch } from '@/lib/api-client';

export const speakingApi = {
  shadowingSession: () => apiFetch<ShadowingSession>('/api/shadowing/session'),
  logShadowing: (itemId: string, selfRating: SelfRating) =>
    apiFetch<ShadowingLogResponse>('/api/shadowing/logs', {
      method: 'POST',
      body: JSON.stringify({ itemId, selfRating }),
    }),
};

export const realTalkApi = {
  list: () => apiFetch<RealTalkList>('/api/real-talk'),
  create: (body: RealTalkCreate) =>
    apiFetch<RealTalkLog>('/api/real-talk', { method: 'POST', body: JSON.stringify(body) }),
  add: (logId: number, index: number, body: RealTalkAdd) =>
    apiFetch<RealTalkLog>(`/api/real-talk/${logId}/phrases/${index}/add`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  setCorrect: (itemId: string, correct: string) =>
    apiFetch<null>(`/api/real-talk/items/${encodeURIComponent(itemId)}/correct`, {
      method: 'PUT',
      body: JSON.stringify({ correct }),
    }),
};

const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(path, { method: 'POST', ...(body !== undefined && { body: JSON.stringify(body) }) });

/** Nói với AI (S19 c): the role-play engine of /api/writing, spoken. */
export const talkApi = {
  scenarios: () => apiFetch<SpeakingScenarios>('/api/writing/roleplay/scenarios'),
  start: (exerciseId: string) =>
    post<WritingAttempt>('/api/writing/roleplay/start', { exerciseId }),
  turn: (attemptId: number, text: string) =>
    post<WritingAttempt>(`/api/writing/roleplay/${attemptId}/turn`, { text }),
  finish: (attemptId: number) => post<WritingAttempt>(`/api/writing/roleplay/${attemptId}/finish`),
  selfGrade: (attemptId: number, selfRating: SelfRating) =>
    post<WritingAttempt>(`/api/writing/attempts/${attemptId}/self-grade`, { selfRating }),
  addPhrase: (attemptId: number, body: SpeakingPhraseAddRequest) =>
    post<SpeakingPhraseAddResponse>(`/api/writing/roleplay/${attemptId}/phrases`, body),
};

/** Đọc to & trình bày (S21). */
export const readAloudApi = {
  overview: () => apiFetch<ReadAloudOverview>('/api/read-aloud'),
  text: (level: ReadAloudLevel, id: string) =>
    apiFetch<ReadAloudText>(`/api/read-aloud/text?level=${level}&id=${encodeURIComponent(id)}`),
  submit: (body: ReadAloudAttemptRequest) =>
    post<ReadAloudAttempt>('/api/read-aloud/attempts', body),
  selfGrade: (id: number, ok: boolean[]) =>
    post<ReadAloudAttempt>(`/api/read-aloud/attempts/${id}/self-grade`, { ok }),
  addPhrase: (id: number, body: ReadAloudPhraseRequest) =>
    post<SpeakingPhraseAddResponse>(`/api/read-aloud/attempts/${id}/phrases`, body),
  /** One file per sentence, to Long's own server only (S11). */
  saveRecording: async (id: number, parts: Blob[]) => {
    for (const [i, part] of parts.entries()) {
      if (part.size === 0) continue;
      const { stored } = await apiFetch<{ stored: boolean }>(
        `/api/read-aloud/attempts/${id}/recording/${i + 1}`,
        { method: 'PUT', body: part, headers: { 'Content-Type': part.type } },
      );
      if (!stored) return; // Long keeps no recordings
    }
  },
  recording: async (id: number, part: number): Promise<Blob> => {
    const res = await fetch(`/api/read-aloud/attempts/${id}/recording/${part}`, {
      credentials: 'same-origin',
    });
    if (!res.ok) throw new ApiError(res.status, 'HTTP_ERROR', `HTTP ${res.status}`);
    return res.blob();
  },
};
