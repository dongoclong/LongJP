/**
 * Personal items (specs.md S8.3, S13): words picked in Mining live in user.db `user_items`, not in
 * content.db. Their data comes from the imported dictionary (`dict_entries`) – nothing is written
 * by hand. They join the in-memory content index so lessons, cards, questions and the item page
 * treat them like any word; their sort key puts them at the head of the lesson queue.
 * A word that already is a content item only moves to the head of the queue (and is unlocked).
 */
import { contentSchema, userSchema } from '@nihongo/db';
import type { JlptLevel } from '@nihongo/shared';
import { eq } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import type { VocabData } from './items';
import { unlockManually } from './lessons';
import { syncItemProgress } from './unlock';

/** Before every content sort key ("0-…" N5, "9-…" outside JLPT): the head of the queue, oldest first. */
const headKey = (createdAt: string) => `!${createdAt}`;

export interface MiningWordData {
  entSeq: number;
  form: string;
  reading: string;
  /** true when the word already was a content item (only moved up). */
  existing?: boolean;
}

function fromDictionary(ctx: ServiceContext, data: MiningWordData): VocabData | null {
  const entry = ctx.content
    .select()
    .from(contentSchema.dictEntries)
    .where(eq(contentSchema.dictEntries.entSeq, data.entSeq))
    .get();
  if (!entry) return null;
  return {
    entSeq: entry.entSeq,
    form: data.form,
    reading: data.reading,
    forms: entry.kanji.map((k) => k.text),
    readings: entry.kana.map((k) => k.text),
    meaningsVi: null, // shown in English until a reviewed Vietnamese meaning exists (S8.2)
    synonymsVi: null,
    meaningsEn: entry.senses.map((s) => s.glosses.join('; ')).filter(Boolean),
    pos: [...new Set(entry.senses.flatMap((s) => s.pos))],
  };
}

function jlptOf(ctx: ServiceContext, entSeq: number): JlptLevel | null {
  return (
    ctx.content
      .select({ level: contentSchema.dictEntries.jlptLevel })
      .from(contentSchema.dictEntries)
      .where(eq(contentSchema.dictEntries.entSeq, entSeq))
      .get()?.level ?? null
  );
}

function register(ctx: ServiceContext, itemId: string, data: MiningWordData, createdAt: string) {
  const indexed = ctx.index.items.get(itemId);
  if (indexed && !ctx.index.isPersonal(itemId)) {
    // a content word: only to the head of the queue
    ctx.index.putItem({ ...indexed, sortKey: headKey(createdAt) }, false);
    return;
  }
  const vocab = fromDictionary(ctx, data);
  if (!vocab) return; // entry gone from JMdict → the card is suspended by syncSuspendedCards
  ctx.index.personalVocab.set(itemId, vocab);
  ctx.index.putWord(itemId, vocab.form, vocab.readings);
  ctx.index.putItem(
    {
      id: itemId,
      type: 'vocab',
      jlptLevel: jlptOf(ctx, data.entSeq),
      sortKey: headKey(createdAt),
      reviewed: true,
      deprecated: false,
    },
    true,
  );
}

/** A `u:` item with a right sentence joins the index as a phrase (S13); without one it waits. */
function registerPhrase(
  ctx: ServiceContext,
  row: typeof userSchema.userItems.$inferSelect,
): boolean {
  if (row.origin === 'mining' || !row.itemId.startsWith('u:')) return false;
  const d = row.data;
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const correct = str(d.correct);
  if (!correct) return false;
  ctx.index.personalPhrases.set(row.itemId, {
    origin: row.origin,
    situation: str(d.situation),
    recorded: str(d.recorded),
    correct,
    kind: str(d.kind),
    aiSuggested: d.aiSuggested === true,
  });
  ctx.index.putItem(
    {
      id: row.itemId,
      type: 'phrase',
      jlptLevel: null,
      sortKey: headKey(row.createdAt),
      reviewed: true, // Long added it himself – that click is the review (S13)
      deprecated: false,
    },
    true,
  );
  return true;
}

/** At startup: personal Mining words and phrases join the index (before progress is synced). */
export function loadPersonalItems(ctx: ServiceContext): number {
  const rows = ctx.user.select().from(userSchema.userItems).all();
  let n = 0;
  for (const r of rows) {
    if (r.origin === 'mining') {
      register(ctx, r.itemId, r.data as unknown as MiningWordData, r.createdAt);
      n++;
    } else if (registerPhrase(ctx, r)) n++;
  }
  return n;
}

/** A phrase just added or given its right sentence: into the index and the lesson queue (S13). */
export function registerPersonalPhrase(ctx: ServiceContext, itemId: string): boolean {
  const row = ctx.user
    .select()
    .from(userSchema.userItems)
    .where(eq(userSchema.userItems.itemId, itemId))
    .get();
  if (!row || !registerPhrase(ctx, row)) return false;
  syncItemProgress(ctx);
  return true;
}

export type AddWordResult = 'added' | 'moved-up' | 'already-learning';

/** S8.3 – a word picked in Mining goes to the head of the lesson queue. */
export function addMiningWord(ctx: ServiceContext, data: MiningWordData): AddWordResult {
  const itemId = `v:${data.entSeq}`;
  const status = ctx.user
    .select({ status: userSchema.itemProgress.status })
    .from(userSchema.itemProgress)
    .where(eq(userSchema.itemProgress.itemId, itemId))
    .get()?.status;
  if (status === 'learning' || status === 'learned') return 'already-learning';

  const existing = ctx.index.items.has(itemId) && !ctx.index.isPersonal(itemId);
  const createdAt = ctx.now().toISOString();
  const row = { ...data, existing };
  ctx.user
    .insert(userSchema.userItems)
    .values({
      itemId,
      origin: 'mining',
      data: row as unknown as Record<string, unknown>,
      createdAt,
    })
    .onConflictDoUpdate({
      target: userSchema.userItems.itemId,
      set: { data: row as unknown as Record<string, unknown>, createdAt },
    })
    .run();
  register(ctx, itemId, row, createdAt);
  syncItemProgress(ctx);
  // a content word still locked behind its kanji is unlocked: Long asked for it ("học vượt", S1.3)
  if (existing && status !== 'available') unlockManually(ctx, itemId);
  return existing ? 'moved-up' : 'added';
}
