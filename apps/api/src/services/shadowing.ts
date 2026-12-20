/**
 * Shadowing (specs.md S18 G8a): example sentences of learned words + personal `u:` items that
 * have a right sentence (S13). Long listens, says it along and grades himself; each grade is a row
 * of shadowing_logs. Not a study day for the streak (S3.1). Order of a session: last grade
 * "Chưa" → never practised (learning order) → "Tạm" → "Tốt", oldest practice first.
 * Real-talk items are sensitive (S11): they stay on this machine – this file never sends anything.
 */
import { contentSchema, userSchema } from '@nihongo/db';
import {
  type SelfRating,
  SHADOWING_PER_SESSION,
  type ShadowingSentence,
  type ShadowingSession,
} from '@nihongo/shared';
import { and, eq, gte, inArray, lt } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { getSetting } from './settings';

export const SHADOWING_PER_SESSION_KEY = 'shadowingPerSession';
/** Example sentences per learned word taken into shadowing (the best ranked ones). */
const SENTENCES_PER_WORD = 2;

interface Candidate extends Omit<ShadowingSentence, 'lastRating'> {
  /** Order among never-practised sentences. */
  orderKey: string;
}

export function shadowingPerSession(ctx: ServiceContext): number {
  const value = getSetting<unknown>(ctx, SHADOWING_PER_SESSION_KEY);
  const n =
    typeof value === 'number' && Number.isFinite(value) ? value : SHADOWING_PER_SESSION.default;
  return Math.min(SHADOWING_PER_SESSION.max, Math.max(SHADOWING_PER_SESSION.min, Math.round(n)));
}

/** A personal item's right sentence and situation (data written by Real-talk/Speaking, S13). */
export function personalSentence(data: Record<string, unknown>): {
  correct: string;
  situation: string | null;
} | null {
  const correct = typeof data.correct === 'string' ? data.correct.trim() : '';
  if (!correct) return null;
  return {
    correct,
    situation: typeof data.situation === 'string' && data.situation ? data.situation : null,
  };
}

function personalCandidates(ctx: ServiceContext): Candidate[] {
  return ctx.user
    .select()
    .from(userSchema.userItems)
    .all()
    .filter((u) => u.itemId.startsWith('u:'))
    .flatMap((u) => {
      const p = personalSentence(u.data);
      if (!p) return [];
      return [
        {
          id: u.itemId,
          ja: p.correct,
          reading: null,
          vi: null,
          source: 'personal' as const,
          word: null,
          situation: p.situation,
          // personal items first among the never-practised ones, oldest first
          orderKey: `!${u.createdAt}`,
        },
      ];
    });
}

function sentenceCandidates(ctx: ServiceContext): Candidate[] {
  const learned = ctx.user
    .select({ itemId: userSchema.itemProgress.itemId })
    .from(userSchema.itemProgress)
    .where(inArray(userSchema.itemProgress.status, ['learning', 'learned']))
    .all()
    .map((r) => r.itemId)
    .filter((id) => id.startsWith('v:'));
  if (learned.length === 0) return [];
  const s = contentSchema;
  const rows = ctx.content
    .select({
      sentenceId: s.sentenceWords.sentenceId,
      itemId: s.sentenceWords.itemId,
      start: s.sentenceWords.start,
      length: s.sentenceWords.length,
      ja: s.sentences.ja,
      reading: s.sentences.reading,
      vi: s.sentences.vi,
    })
    .from(s.sentenceWords)
    .innerJoin(s.sentences, eq(s.sentences.itemId, s.sentenceWords.sentenceId))
    .where(
      and(inArray(s.sentenceWords.itemId, learned), lt(s.sentenceWords.rank, SENTENCES_PER_WORD)),
    )
    .all();
  const out = new Map<string, Candidate>();
  for (const r of rows) {
    const item = ctx.index.items.get(r.itemId);
    const orderKey = `${item?.sortKey ?? '~'}|${r.sentenceId}`;
    const known = out.get(r.sentenceId);
    if (known && known.orderKey <= orderKey) continue; // a sentence of two words: the earlier word
    out.set(r.sentenceId, {
      id: r.sentenceId,
      ja: r.ja,
      reading: r.reading || null,
      vi: r.vi || null,
      source: 'sentence',
      // the word as written in the sentence (code-unit offsets, like the underline)
      word: { itemId: r.itemId, label: r.ja.slice(r.start, r.start + r.length) },
      situation: null,
      orderKey,
    });
  }
  return [...out.values()];
}

/** Latest self-grade of each practised sentence. */
function lastLogs(ctx: ServiceContext): Map<string, { rating: SelfRating; at: string }> {
  const out = new Map<string, { rating: SelfRating; at: string }>();
  const logs = ctx.user
    .select()
    .from(userSchema.shadowingLogs)
    .orderBy(userSchema.shadowingLogs.createdAt, userSchema.shadowingLogs.id)
    .all();
  for (const l of logs) out.set(l.itemId, { rating: l.selfRating, at: l.createdAt });
  return out;
}

function practicedToday(ctx: ServiceContext): number {
  const now = ctx.now();
  const today = ctx.studyDay(now);
  const since = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  return ctx.user
    .select({ createdAt: userSchema.shadowingLogs.createdAt })
    .from(userSchema.shadowingLogs)
    .where(gte(userSchema.shadowingLogs.createdAt, since))
    .all()
    .filter((l) => ctx.studyDay(new Date(l.createdAt)) === today).length;
}

const BUCKET: Record<SelfRating | 'never', number> = { 'not-yet': 0, never: 1, ok: 2, good: 3 };

export function shadowingSession(ctx: ServiceContext): ShadowingSession {
  const candidates = [...personalCandidates(ctx), ...sentenceCandidates(ctx)];
  const logs = lastLogs(ctx);
  const ranked = candidates
    .map((c) => {
      const last = logs.get(c.id);
      return { c, last, bucket: BUCKET[last?.rating ?? 'never'] };
    })
    .sort(
      (a, b) =>
        a.bucket - b.bucket ||
        (a.last && b.last ? a.last.at.localeCompare(b.last.at) : 0) ||
        a.c.orderKey.localeCompare(b.c.orderKey),
    );
  return {
    sentences: ranked.slice(0, shadowingPerSession(ctx)).map(({ c, last }) => {
      const { orderKey: _order, ...rest } = c;
      return { ...rest, lastRating: last?.rating ?? null };
    }),
    available: candidates.length,
    practicedToday: practicedToday(ctx),
  };
}

/** Records one self-grade; only sentences that can be shadowed now are accepted. */
export function logShadowing(
  ctx: ServiceContext,
  itemId: string,
  selfRating: SelfRating,
): { practicedToday: number } {
  const known = itemId.startsWith('u:')
    ? personalCandidates(ctx).some((c) => c.id === itemId)
    : sentenceCandidates(ctx).some((c) => c.id === itemId);
  if (!known) throw new AppError(404, 'SHADOWING_NOT_FOUND', `Nothing to shadow for ${itemId}`);
  ctx.user
    .insert(userSchema.shadowingLogs)
    .values({ itemId, selfRating, createdAt: ctx.now().toISOString() })
    .run();
  return { practicedToday: practicedToday(ctx) };
}
