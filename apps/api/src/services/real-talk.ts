/**
 * Real-talk log (specs.md S18 G8c, S13): after a real meeting or conversation Long notes what he
 * could not catch or could not say. Nothing enters the review queue by itself: Long adds each
 * phrase (edited if needed) – that click is the review step. A phrase without its right sentence
 * waits in "Chờ bổ sung câu đúng"; with one it is shadowed (services/shadowing.ts) and gets a
 * phrase-recall card (S13).
 *
 * SENSITIVE (S11): this data never leaves user.db – no AI, no Telegram, no log line with its text.
 * bot/ and providers/ai/ must never import this file (checked in real-talk.test.ts).
 */
import { randomUUID } from 'node:crypto';
import { userSchema } from '@nihongo/db';
import type {
  RealTalkAdd,
  RealTalkCreate,
  RealTalkKind,
  RealTalkList,
  RealTalkLog,
} from '@nihongo/shared';
import { desc, eq } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { AppError } from '../errors';
import { registerPersonalPhrase } from './personal';

/** How many sessions the list shows (newest first). */
const LIST_SIZE = 20;

/** A phrase as stored in real_talk_logs.missed_phrases. */
interface StoredPhrase {
  kind: RealTalkKind;
  recorded: string;
  correct: string | null;
  itemId: string | null;
}

/** user_items.data of a real-talk item. */
export interface RealTalkItemData {
  logId: number;
  index: number;
  situation: string;
  kind: RealTalkKind;
  recorded: string;
  /** Right Japanese sentence; '' until Long knows it. */
  correct: string;
  [key: string]: unknown;
}

type LogRow = typeof userSchema.realTalkLogs.$inferSelect;

const phrasesOf = (row: LogRow) => row.missedPhrases as unknown as StoredPhrase[];

function toLog(row: LogRow): RealTalkLog {
  return {
    id: row.id,
    date: row.date,
    context: row.context,
    notes: row.notes ?? null,
    phrases: phrasesOf(row).map((p, index) => ({
      index,
      kind: p.kind,
      recorded: p.recorded,
      correct: p.correct ?? null,
      itemId: p.itemId ?? null,
    })),
  };
}

function getLog(ctx: ServiceContext, id: number): LogRow {
  const t = userSchema.realTalkLogs;
  const row = ctx.user.select().from(t).where(eq(t.id, id)).get();
  if (!row) throw new AppError(404, 'REAL_TALK_NOT_FOUND', `No real-talk session ${id}`);
  return row;
}

function realTalkItems(ctx: ServiceContext) {
  return ctx.user
    .select()
    .from(userSchema.userItems)
    .where(eq(userSchema.userItems.origin, 'real-talk'))
    .all()
    .map((u) => ({ ...u, data: u.data as RealTalkItemData }));
}

export function listRealTalk(ctx: ServiceContext): RealTalkList {
  const t = userSchema.realTalkLogs;
  const logs = ctx.user.select().from(t).orderBy(desc(t.date), desc(t.id)).limit(LIST_SIZE).all();
  return {
    logs: logs.map(toLog),
    pending: realTalkItems(ctx)
      .filter((u) => !u.data.correct)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((u) => ({
        itemId: u.itemId,
        situation: u.data.situation,
        kind: u.data.kind,
        recorded: u.data.recorded,
      })),
  };
}

export function createRealTalk(ctx: ServiceContext, input: RealTalkCreate): RealTalkLog {
  const phrases: StoredPhrase[] = input.phrases.map((p) => ({
    kind: p.kind,
    recorded: p.recorded,
    correct: p.correct ?? null,
    itemId: null,
  }));
  const row = ctx.user
    .insert(userSchema.realTalkLogs)
    .values({
      date: input.date ?? ctx.studyDay(ctx.now()),
      context: input.context,
      notes: input.notes ?? null,
      missedPhrases: phrases,
    })
    .returning()
    .get();
  return toLog(row);
}

/** Long adds one phrase (as edited on screen) to his review queue as a personal item. */
export function addRealTalkPhrase(
  ctx: ServiceContext,
  logId: number,
  index: number,
  edited: RealTalkAdd,
): RealTalkLog {
  const row = getLog(ctx, logId);
  const phrases = phrasesOf(row);
  const phrase = phrases[index];
  if (!phrase) throw new AppError(404, 'REAL_TALK_NOT_FOUND', `No phrase ${index}`);
  if (phrase.itemId) throw new AppError(409, 'ALREADY_ADDED', 'This phrase is already added');
  const itemId = `u:${randomUUID()}`;
  const recorded = edited.recorded;
  const correct = edited.correct ?? null;
  const data: RealTalkItemData = {
    logId,
    index,
    situation: row.context,
    kind: phrase.kind,
    recorded,
    correct: correct ?? '',
  };
  const next = phrases.map((p, i) => (i === index ? { ...p, recorded, correct, itemId } : p));
  ctx.user.transaction((tx) => {
    tx.insert(userSchema.userItems)
      .values({ itemId, origin: 'real-talk', data, createdAt: ctx.now().toISOString() })
      .run();
    tx.update(userSchema.realTalkLogs)
      .set({ missedPhrases: next })
      .where(eq(userSchema.realTalkLogs.id, logId))
      .run();
  });
  // with its right sentence it is learnable now: head of the lesson queue (S13)
  registerPersonalPhrase(ctx, itemId);
  return toLog(getLog(ctx, logId));
}

/** Fills in (or fixes) the right sentence of a real-talk item. */
export function setRealTalkCorrect(ctx: ServiceContext, itemId: string, correct: string): void {
  const item = realTalkItems(ctx).find((u) => u.itemId === itemId);
  if (!item) throw new AppError(404, 'REAL_TALK_NOT_FOUND', `No real-talk item ${itemId}`);
  ctx.user.transaction((tx) => {
    tx.update(userSchema.userItems)
      .set({ data: { ...item.data, correct } })
      .where(eq(userSchema.userItems.itemId, itemId))
      .run();
    // keep the session view in step
    const log = tx
      .select()
      .from(userSchema.realTalkLogs)
      .where(eq(userSchema.realTalkLogs.id, item.data.logId))
      .get();
    if (!log) return;
    const next = phrasesOf(log).map((p) => (p.itemId === itemId ? { ...p, correct } : p));
    tx.update(userSchema.realTalkLogs)
      .set({ missedPhrases: next })
      .where(eq(userSchema.realTalkLogs.id, log.id))
      .run();
  });
  registerPersonalPhrase(ctx, itemId);
}
