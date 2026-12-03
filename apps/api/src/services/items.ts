/**
 * Content of one item from content.db, shaped for lessons, review questions and GET /api/items/:id.
 * Missing Vietnamese meanings stay null – the UI shows English (specs.md S8.2).
 */
import { contentSchema } from '@nihongo/db';
import type { ItemType, JlptLevel } from '@nihongo/shared';
import { eq } from 'drizzle-orm';
import type { ServiceContext } from '../context';

const s = contentSchema;

export interface KanjiData {
  char: string;
  onReadings: string[];
  kunReadings: string[];
  hanViet: string[];
  meaningsVi: string[] | null;
  meaningsEn: string[];
  strokeCount: number | null;
  components: string[];
  taughtOn: string[] | null;
  taughtKun: string[] | null;
}

export interface VocabData {
  entSeq: number;
  form: string;
  reading: string;
  forms: string[];
  readings: string[];
  meaningsVi: string[] | null;
  synonymsVi: string[] | null;
  meaningsEn: string[];
  pos: string[];
}

export interface GrammarData {
  pattern: string;
  structure: string;
  explanationVi: string;
  notes: string | null;
  examples: { ja: string; vi: string; register: string }[];
  questions: {
    id: string;
    sentenceWithBlank: string;
    accepted: string[];
    nearMiss: { answer: string; hint: string }[];
    contrastWith: string | null;
    vi: string;
  }[];
}

export interface RuleData {
  ruleType: string;
  title: string;
  explanationVi: string;
  examples: { item: string; note?: string }[];
  exceptions: { item: string; note?: string }[];
  question: { promptVi: string; input: string; accepted: string[] } | null;
}

export interface ItemDetail {
  id: string;
  type: ItemType;
  jlptLevel: JlptLevel | null;
  register: string;
  tracks: string[];
  kanji?: KanjiData;
  vocab?: VocabData;
  grammar?: GrammarData;
  rule?: RuleData;
  /** Rules this item belongs to, with the note for this item. */
  rules: { id: string; title: string | null; note: string | null }[];
  requires: string[];
}

export function getKanji(ctx: ServiceContext, itemId: string): KanjiData | undefined {
  const row = ctx.content.select().from(s.kanji).where(eq(s.kanji.itemId, itemId)).get();
  if (!row) return undefined;
  const { itemId: _, hanVietSource: __, frequency: ___, ...data } = row;
  return data;
}

export function getVocab(ctx: ServiceContext, itemId: string): VocabData | undefined {
  const row = ctx.content.select().from(s.vocab).where(eq(s.vocab.itemId, itemId)).get();
  if (!row) return undefined;
  const { itemId: _, frequencyRank: __, ...data } = row;
  return data;
}

export function getGrammar(ctx: ServiceContext, itemId: string): GrammarData | undefined {
  const row = ctx.content.select().from(s.grammar).where(eq(s.grammar.itemId, itemId)).get();
  if (!row) return undefined;
  const questions = ctx.content
    .select()
    .from(s.grammarQuestions)
    .where(eq(s.grammarQuestions.grammarId, itemId))
    .all()
    // unreviewed questions never reach Review (specs.md S8.2)
    .filter((q) => q.reviewed)
    .map(({ grammarId: _, reviewed: __, register: ___, ...q }) => q);
  return {
    pattern: row.pattern,
    structure: row.structure,
    explanationVi: row.explanationVi,
    notes: row.notes,
    examples: row.examples,
    questions,
  };
}

export function getRule(ctx: ServiceContext, itemId: string): RuleData | undefined {
  const row = ctx.content.select().from(s.rules).where(eq(s.rules.itemId, itemId)).get();
  if (!row) return undefined;
  return {
    ruleType: row.ruleType,
    title: row.title,
    explanationVi: row.explanationVi,
    examples: row.examples,
    exceptions: row.exceptions,
    question: row.question,
  };
}

export function getItemDetail(ctx: ServiceContext, id: string): ItemDetail | undefined {
  const indexed = ctx.index.items.get(id);
  if (!indexed) return undefined;
  const row = ctx.content.select().from(s.items).where(eq(s.items.id, id)).get();
  if (!row) return undefined;
  const ruleNotes = new Map(
    ctx.content
      .select()
      .from(s.ruleItems)
      .where(eq(s.ruleItems.itemId, id))
      .all()
      .map((r) => [r.ruleId, r.note]),
  );
  const detail: ItemDetail = {
    id,
    type: indexed.type,
    jlptLevel: indexed.jlptLevel,
    register: row.register,
    tracks: row.tracks,
    rules: [...ruleNotes].map(([ruleId, note]) => ({
      id: ruleId,
      title: getRule(ctx, ruleId)?.title ?? null,
      note,
    })),
    requires: ctx.index.requires.get(id) ?? [],
  };
  const kanji = indexed.type === 'kanji' ? getKanji(ctx, id) : undefined;
  const vocab = indexed.type === 'vocab' ? getVocab(ctx, id) : undefined;
  const grammar = indexed.type === 'grammar' ? getGrammar(ctx, id) : undefined;
  const rule = indexed.type === 'rule' ? getRule(ctx, id) : undefined;
  return {
    ...detail,
    ...(kanji && { kanji }),
    ...(vocab && { vocab }),
    ...(grammar && { grammar }),
    ...(rule && { rule }),
  };
}
