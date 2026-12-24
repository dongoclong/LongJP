/**
 * State of one study session (review, or the quiz after a lesson) – Zustand, session only
 * (frontend-dev skill "Dữ liệu"). Grading follows specs.md S4.2 / S4.7:
 *
 * - The web app grades first with `checkAnswer` (same function as the server) → the mark shows
 *   at once (design.md §7.2). The server confirms; when it disagrees its result wins and a small
 *   notice says so.
 * - `other` → not graded, box cleared, type again (nothing sent).
 * - `near` → △, keep the text, one retry; the retry carries `firstAttempt`.
 * - A right first answer is sent when leaving the question, so E (Easy) can still change it.
 *   Everything else is sent at once (Z needs the log ID).
 * - Z ("Tôi đúng") overrides the latest graded answer that was not right.
 */
import {
  type AnswerResponse,
  type CheckResult,
  type CheckResultKind,
  checkAnswer,
  gradedOnServer,
  type QuestionDto,
} from '@nihongo/shared';
import { createStore } from 'zustand/vanilla';
import type { SessionApi } from './api';

export type Mode = 'lesson' | 'review' | 'practice';
export type Phase = 'answering' | 'retry' | 'result';
export type Sync = 'none' | 'deferred' | 'sending' | 'done' | 'error';

export interface Shown {
  kind: CheckResultKind | 'checking';
  errorType?: CheckResult['errorType'];
  hint?: string;
  otherWord?: string;
  /** Right only on the retry after near (rating Hard). */
  secondTry?: boolean;
}

export interface Current {
  /** Increases with every question shown – stale server replies are ignored. */
  token: number;
  phase: Phase;
  input: string;
  /** Answer that was near; sent with the retry. */
  firstAttempt: string | null;
  /** Last graded/submitted answer text. */
  given: string | null;
  chosen: number | null;
  shown: Shown | null;
  outcome: AnswerResponse | null;
  sync: Sync;
  /** The server graded differently from the first look. */
  corrected: boolean;
  overridden: boolean;
  easy: boolean;
  nudge: number;
  notice: 'kanji-in-kana' | null;
  startedAt: number;
  /** Time to the graded answer (review_logs.duration_ms). */
  durationMs: number | null;
}

export interface SessionState {
  mode: Mode;
  queue: QuestionDto[];
  index: number;
  /** Graded questions and how many were right (overrides included). */
  answered: number;
  right: number;
  /** Final result of each graded question, by its place in the queue. */
  results: Record<number, boolean>;
  startedAt: number;
  /** A server reply for an earlier question changed its result. */
  lateCorrection: boolean;
  /** A request failed – said on this question only. */
  saveError: boolean;
  /** Answers that never reached the server: their cards come back later (said at the end). */
  unsaved: number;
  /** Listening cards put off (no sound here) – not graded, still due. */
  skipped: string[];
  current: Current;
}

export interface SessionActions {
  setInput: (value: string) => void;
  invalid: (reason: 'kanji-in-kana') => void;
  submit: (text: string) => void;
  choose: (index: number) => void;
  toggleEasy: () => void;
  override: () => Promise<void>;
  /** Leave the result: send what is left, go to the next question. false = session over. */
  next: () => boolean;
  /** No sound here: every listening card leaves this session. false = nothing left to ask. */
  skipListening: () => boolean;
  /** Add questions (prefetch); cards already waiting in the queue are skipped. */
  append: (questions: QuestionDto[]) => void;
  /** Send a pending right answer now (leaving the session). */
  flush: () => void;
  /** Resolves when every answer sent so far has its reply (before fetching more cards). */
  settled: () => Promise<void>;
}

export type SessionStore = ReturnType<typeof createSessionStore>;

const now = () => performance.now();

function freshCurrent(token: number): Current {
  return {
    token,
    phase: 'answering',
    input: '',
    firstAttempt: null,
    given: null,
    chosen: null,
    shown: null,
    outcome: null,
    sync: 'none',
    corrected: false,
    overridden: false,
    easy: false,
    nudge: 0,
    notice: null,
    startedAt: now(),
    durationMs: null,
  };
}

const FIRST_TOKEN = 1;

/** The counters always follow `results`, so they cannot drift apart. */
function tally(results: Record<number, boolean>) {
  const list = Object.values(results);
  return { results, answered: list.length, right: list.filter(Boolean).length };
}

/** Right answers in a row up to the latest graded question. */
export function currentRun(results: Record<number, boolean>): number {
  const list = Object.values(results);
  const lastWrong = list.lastIndexOf(false);
  return list.length - 1 - lastWrong;
}

export function longestRun(results: Record<number, boolean>): number {
  let best = 0;
  let run = 0;
  for (const right of Object.values(results)) {
    run = right ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function createSessionStore(mode: Mode, questions: QuestionDto[], api: SessionApi) {
  let token = FIRST_TOKEN;
  const inflight = new Set<Promise<unknown>>();
  const track = <T>(p: Promise<T>) => {
    inflight.add(p);
    p.finally(() => inflight.delete(p)).catch(() => {});
    return p;
  };
  const settled = () => Promise.allSettled([...inflight]).then(() => undefined);
  return createStore<SessionState & SessionActions>()((set, get) => {
    const question = () => get().queue[get().index];

    /** Apply a server reply to the question it belongs to. */
    function applyReply(forToken: number, given: string, reply: AnswerResponse) {
      const state = get();
      const cur = state.current;
      const at = forToken - FIRST_TOKEN; // one token per question
      if (cur.token !== forToken) {
        // already moved on: count it, and say so if the server graded differently
        if (reply.graded && !reply.retry) {
          const right = reply.result === 'correct';
          set({
            ...tally({ ...state.results, [at]: right }),
            lateCorrection: state.lateCorrection || !right,
          });
        }
        return;
      }
      const wasGraded = cur.phase === 'result';
      if (reply.graded) {
        const kind = reply.result;
        const differs = cur.shown?.kind !== 'checking' && cur.shown?.kind !== kind;
        const nowRight = kind === 'correct';
        set({
          ...tally({ ...state.results, [at]: nowRight }),
          current: {
            ...cur,
            phase: 'result',
            outcome: reply,
            sync: 'done',
            corrected: cur.corrected || differs,
            shown:
              differs || cur.shown?.kind === 'checking'
                ? {
                    kind,
                    errorType: reply.errorType,
                    hint: reply.hint,
                    otherWord: reply.otherWord,
                    secondTry: cur.firstAttempt !== null && nowRight,
                  }
                : { ...cur.shown, kind, otherWord: reply.otherWord ?? cur.shown?.otherWord },
          },
        });
        return;
      }
      // not graded: near (retry) or other (type again). Nothing to do when the screen already
      // shows it, or when the retry was already answered.
      const kind = reply.result;
      if (cur.shown?.kind === kind || (wasGraded && cur.firstAttempt !== null)) return;
      set({
        ...tally(
          Object.fromEntries(Object.entries(state.results).filter(([i]) => Number(i) !== at)),
        ),
        current: {
          ...cur,
          phase:
            reply.retry && kind === 'near' ? 'retry' : cur.firstAttempt ? 'retry' : 'answering',
          firstAttempt: kind === 'near' ? given : cur.firstAttempt,
          input: kind === 'near' ? given : '',
          sync: 'none',
          corrected: true,
          shown: { kind, errorType: reply.errorType, hint: reply.hint, otherWord: reply.otherWord },
        },
      });
    }

    function send(extra: { easy?: boolean } = {}) {
      const cur = get().current;
      const q = question();
      if (!q || cur.given === null) return;
      const forToken = cur.token;
      const given = cur.given;
      set({ current: { ...cur, sync: 'sending' } });
      track(
        api.answer(q.cardId, {
          answer: given,
          mode: get().mode,
          ...(cur.firstAttempt !== null && { firstAttempt: cur.firstAttempt }),
          ...(extra.easy && { easy: true }),
          ...(cur.durationMs !== null && { durationMs: cur.durationMs }),
        }),
      )
        .then((reply) => applyReply(forToken, given, reply))
        .catch(() => {
          set({ saveError: true, unsaved: get().unsaved + 1 });
          const c = get().current;
          if (c.token === forToken) set({ current: { ...c, sync: 'error' } });
        });
    }

    function grade(text: string, chosen: number | null) {
      const cur = get().current;
      const q = question();
      if (!q || cur.phase === 'result') return;
      const base = { ...cur, given: text, chosen, notice: null };

      if (gradedOnServer(q)) {
        set({ current: { ...base, phase: 'result', shown: { kind: 'checking' } } });
        send();
        return;
      }

      const r = checkAnswer({ ...q.check, given: text });
      const retrying = cur.phase === 'retry';

      if (r.result === 'other') {
        set({ current: { ...base, input: '', shown: { ...r, kind: 'other' } } });
        return;
      }
      if (r.result === 'near' && !retrying) {
        set({
          current: {
            ...base,
            phase: 'retry',
            firstAttempt: text,
            shown: { ...r, kind: 'near' },
            nudge: cur.nudge + 1,
          },
        });
        // the server may know better (a real other word → wrong): ask now
        const forToken = get().current.token;
        track(api.answer(q.cardId, { answer: text, mode: get().mode }))
          .then((reply) => applyReply(forToken, text, reply))
          .catch(() => set({ saveError: true }));
        return;
      }

      // graded: right/wrong on the first try, or the retry after near
      const right = r.result === 'correct';
      const shown: Shown = retrying
        ? {
            kind: right ? 'correct' : 'wrong',
            secondTry: right,
            errorType: cur.shown?.errorType,
            otherWord: r.otherWord,
          }
        : { ...r, kind: r.result };
      set({
        ...tally({ ...get().results, [get().index]: right }),
        current: {
          ...base,
          phase: 'result',
          shown,
          sync: right && !retrying ? 'deferred' : 'none',
          durationMs: Math.round(Math.min(now() - cur.startedAt, 3_600_000)),
        },
      });
      if (!(right && !retrying)) send();
    }

    return {
      mode,
      queue: questions,
      index: 0,
      answered: 0,
      right: 0,
      results: {},
      startedAt: now(),
      lateCorrection: false,
      saveError: false,
      unsaved: 0,
      skipped: [],
      current: freshCurrent(token),

      setInput: (value) => set({ current: { ...get().current, input: value, notice: null } }),
      invalid: (reason) => set({ current: { ...get().current, notice: reason } }),
      submit: (text) => grade(text, null),
      choose: (index) => {
        const q = question();
        const text = q?.choices?.[index];
        if (text !== undefined) grade(text, index);
      },

      toggleEasy: () => {
        const cur = get().current;
        if (cur.phase !== 'result' || cur.sync !== 'deferred') return;
        set({ current: { ...cur, easy: !cur.easy } });
      },

      override: async () => {
        const cur = get().current;
        if (cur.phase !== 'result' || cur.overridden) return;
        if (cur.shown?.kind === 'correct' && !cur.shown.secondTry) return;
        if (cur.shown?.kind === 'checking') return;
        const forToken = cur.token;
        if (cur.outcome?.logId === undefined) await settled(); // the reply carries the log ID
        const logId = get().current.outcome?.logId;
        if (logId === undefined || get().current.token !== forToken) return;
        try {
          await api.override(logId);
        } catch {
          set({ saveError: true });
          return;
        }
        const c = get().current;
        if (c.token !== forToken) return;
        set({
          ...tally({ ...get().results, [get().index]: true }),
          current: { ...c, overridden: true, shown: { kind: 'correct' } },
        });
      },

      flush: () => {
        const cur = get().current;
        if (cur.phase === 'result' && cur.sync === 'deferred') send({ easy: cur.easy });
      },

      next: () => {
        const state = get();
        if (state.current.phase !== 'result') return true;
        state.flush();
        token += 1;
        const index = state.index + 1;
        set({ index, current: freshCurrent(token), lateCorrection: false, saveError: false });
        return index < get().queue.length;
      },

      settled,

      skipListening: () => {
        const { queue, index, skipped, current } = get();
        const waiting = queue.slice(index);
        const quiet = waiting.filter((q) => !q.prompt.audioText);
        const put = waiting.filter((q) => q.prompt.audioText).map((q) => q.cardId);
        // same token: nothing was sent for this question, and tokens follow the places in the queue
        set({
          queue: [...queue.slice(0, index), ...quiet],
          skipped: [...new Set([...skipped, ...put])],
          current: freshCurrent(current.token),
        });
        return quiet.length > 0;
      },

      append: (more) => {
        const { queue, index, skipped } = get();
        const waiting = new Set(queue.slice(index).map((q) => q.cardId));
        const silent = skipped.length > 0;
        const put = silent ? more.filter((q) => q.prompt.audioText).map((q) => q.cardId) : [];
        const fresh = more.filter((q) => !waiting.has(q.cardId) && !(silent && q.prompt.audioText));
        if (put.length > 0) set({ skipped: [...new Set([...skipped, ...put])] });
        if (fresh.length > 0) set({ queue: [...queue, ...fresh] });
      },
    };
  });
}
