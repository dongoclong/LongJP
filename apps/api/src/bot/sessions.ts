/** One running session per chat (bot_sessions): `/review`, `/quiz` or a role-play (S15.1). */
import { userSchema } from '@nihongo/db';
import { eq } from 'drizzle-orm';
import type { ServiceContext } from '../context';

/** A session untouched this long counts as ended at the next message (S15.1). */
export const STALE_MS = 2 * 60 * 60 * 1000;

export interface ReviewData {
  answered: number;
  right: number;
  /** First answer of a "near" (retry once). */
  firstAttempt?: string;
  /** last_review of the current card when it was asked (R17). */
  lastReview: string | null;
  /** Latest graded log, for /z. */
  lastLogId?: number;
  lastWrong?: boolean;
  choices?: string[];
}

export interface QuizData {
  testId: number;
  position: number;
}

/** Role-play in chat (bot level 3): the writing attempt being played. */
export interface ChatData {
  attemptId: number;
}

export interface BotSession<D> {
  chatId: string;
  mode: 'review' | 'quiz' | 'chat';
  queue: string[];
  current: string | null;
  updatedAt: string;
  data: D;
}

export function loadSession<D>(ctx: ServiceContext, chatId: string): BotSession<D> | null {
  const row = ctx.user
    .select()
    .from(userSchema.botSessions)
    .where(eq(userSchema.botSessions.chatId, chatId))
    .get();
  if (!row) return null;
  return { ...row, mode: row.mode, data: (row.data ?? {}) as D };
}

export function saveSession<D>(ctx: ServiceContext, s: BotSession<D>): void {
  const values = {
    chatId: s.chatId,
    mode: s.mode,
    queue: s.queue,
    current: s.current,
    updatedAt: ctx.now().toISOString(),
    data: s.data as Record<string, unknown>,
  };
  ctx.user
    .insert(userSchema.botSessions)
    .values(values)
    .onConflictDoUpdate({ target: userSchema.botSessions.chatId, set: values })
    .run();
}

export function deleteSession(ctx: ServiceContext, chatId: string): void {
  ctx.user.delete(userSchema.botSessions).where(eq(userSchema.botSessions.chatId, chatId)).run();
}

export const isStale = (ctx: ServiceContext, s: { updatedAt: string }) =>
  ctx.now().getTime() - Date.parse(s.updatedAt) > STALE_MS;
