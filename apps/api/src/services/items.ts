/**
 * Content of one item from content.db, shaped for lessons, review questions and GET /api/items/:id.
 * Missing Vietnamese meanings stay null – the UI shows English (specs.md S8.2).
 */
import { contentSchema, userSchema } from '@nihongo/db';
import type { ItemStatus, ItemType, JlptLevel, Register, Track } from '@nihongo/shared';
import { asc, eq, inArray, sql } from 'drizzle-orm';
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

/** Hán Việt of one kanji of a word (Unihan / reviewed override, from the kanji table). */
export interface CharHanViet {
  char: string;
  hanViet: string[];
}

/** A Tatoeba sentence of a word; `start`/`length` = where the word sits in `ja` (code units). */
export interface VocabExample {
  id: string;
  ja: string;
  vi: string | null;
  start: number;
  length: number;
}

/** Word as shown on study cards (specs.md S20): plus Hán Việt per kanji and example sentences. */
export interface VocabDetail extends VocabData {
  speech: string;
  kanjiHanViet: CharHanViet[];
  examples: VocabExample[];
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

export interface RuleDetail extends RuleData {
  members: { id: string; role: string; note: string | null; status: ItemStatus | null }[];
}

export interface ItemDetail {
  id: string;
  type: ItemType;
  jlptLevel: JlptLevel | null;
  register: string;
  tracks: string[];
  kanji?: KanjiData;
  vocab?: VocabDetail;
  grammar?: GrammarData;
  rule?: RuleDetail;
  /** Rules this item belongs to, with the note for this item. */
  rules: { id: string; title: string | null; note: string | null }[];
  requires: string[];
  confusable: string[];
  /** Display text of every referenced item ID. */
  labels: Record<string, string>;
  status: ItemStatus | null;
}

export function getKanji(ctx: ServiceContext, itemId: string): KanjiData | undefined {
  const row = ctx.content.select().from(s.kanji).where(eq(s.kanji.itemId, itemId)).get();
  if (!row) return undefined;
  const { itemId: _, hanVietSource: __, frequency: ___, ...data } = row;
  return data;
}

export function getVocab(ctx: ServiceContext, itemId: string): VocabData | undefined {
  const row = ctx.content.select().from(s.vocab).where(eq(s.vocab.itemId, itemId)).get();
  // personal word from Mining (S8.3): built from the dictionary at startup
  if (!row) return ctx.index.personalVocab.get(itemId) as VocabData | undefined;
  const { itemId: _, frequencyRank: __, ...data } = row;
  return data;
}

const EXAMPLES_PER_WORD = 2;
const HAN = /\p{Script=Han}/u;

/**
 * Hán Việt of every kanji of `form` (S20): the kanji item (Unihan / reviewed override) first, else
 * the common-kanji table (Unihan); a kanji with none is left out.
 */
export function kanjiHanViet(ctx: ServiceContext, form: string): CharHanViet[] {
  const chars = [...new Set([...form].filter((c) => HAN.test(c)))];
  if (chars.length === 0) return [];
  const items = new Map(
    ctx.content
      .select({ char: s.kanji.char, hanViet: s.kanji.hanViet })
      .from(s.kanji)
      .where(inArray(s.kanji.char, chars))
      .all()
      .map((r) => [r.char, r.hanViet]),
  );
  const rest = chars.filter((c) => !items.has(c));
  const common = new Map(rest.length === 0 ? [] : commonHanViet(ctx, rest));
  return chars.flatMap((char) => {
    const hanViet = items.get(char) ?? common.get(char) ?? [];
    return hanViet.length > 0 ? [{ char, hanViet }] : [];
  });
}

function commonHanViet(ctx: ServiceContext, chars: string[]): [string, string[]][] {
  try {
    return ctx.content
      .select({ char: s.kanjiRef.char, hanViet: s.kanjiRef.hanViet })
      .from(s.kanjiRef)
      .where(inArray(s.kanjiRef.char, chars))
      .all()
      .map((r) => [r.char, r.hanViet ?? []]);
  } catch {
    // content.db built before kanji_ref.han_viet existed: only kanji items until the next build
    return [];
  }
}

/** Up to 2 example sentences of a word: ones with a Vietnamese translation first, then by rank (S20). */
export function vocabExamples(ctx: ServiceContext, itemId: string): VocabExample[] {
  return ctx.content
    .select({
      id: s.sentences.itemId,
      ja: s.sentences.ja,
      vi: s.sentences.vi,
      start: s.sentenceWords.start,
      length: s.sentenceWords.length,
    })
    .from(s.sentenceWords)
    .innerJoin(s.sentences, eq(s.sentences.itemId, s.sentenceWords.sentenceId))
    .where(eq(s.sentenceWords.itemId, itemId))
    .orderBy(sql`${s.sentences.vi} is null`, asc(s.sentenceWords.rank))
    .limit(EXAMPLES_PER_WORD)
    .all();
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

/** A culture story (business 7.1, specs.md S19 f). */
export function getCulture(ctx: ServiceContext, itemId: string) {
  return ctx.content
    .select()
    .from(s.cultureStories)
    .where(eq(s.cultureStories.itemId, itemId))
    .get();
}

/** A phrase of content/phrases (specs.md S19): situation, the sentence, accepted variants. */
export function getPhrase(ctx: ServiceContext, itemId: string) {
  return ctx.content.select().from(s.phrases).where(eq(s.phrases.itemId, itemId)).get();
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

/** A rule with its items and their learning status (rule page, lesson rule card). */
export function getRuleDetail(ctx: ServiceContext, itemId: string): RuleDetail | undefined {
  const rule = getRule(ctx, itemId);
  if (!rule) return undefined;
  const members = ctx.index.ruleMembers.get(itemId) ?? [];
  const statuses = itemStatuses(
    ctx,
    members.map((m) => m.itemId),
  );
  return {
    ...rule,
    members: members.map((m) => ({
      id: m.itemId,
      role: m.role,
      note: m.note,
      status: statuses.get(m.itemId) ?? null,
    })),
  };
}

/** Learning status of items (item_progress); items without a row are left out. */
export function itemStatuses(ctx: ServiceContext, ids: string[]): Map<string, ItemStatus> {
  if (ids.length === 0) return new Map();
  return new Map(
    ctx.user
      .select({ itemId: userSchema.itemProgress.itemId, status: userSchema.itemProgress.status })
      .from(userSchema.itemProgress)
      .where(inArray(userSchema.itemProgress.itemId, ids))
      .all()
      .map((r) => [r.itemId, r.status]),
  );
}

/** Short display text of items: kanji/radical → the character, word → its form, grammar → pattern, rule → title. */
export function itemLabels(ctx: ServiceContext, ids: Iterable<string>): Record<string, string> {
  const byType = new Map<ItemType, string[]>();
  const labels: Record<string, string> = {};
  for (const id of new Set(ids)) {
    const type = ctx.index.items.get(id)?.type;
    if (!type) continue;
    byType.set(type, [...(byType.get(type) ?? []), id]);
  }
  const put = (rows: { id: string; label: string }[]) => {
    for (const r of rows) labels[r.id] = r.label;
  };
  const kanji = byType.get('kanji');
  if (kanji) {
    put(
      ctx.content
        .select({ id: s.kanji.itemId, label: s.kanji.char })
        .from(s.kanji)
        .where(inArray(s.kanji.itemId, kanji))
        .all(),
    );
  }
  const radicals = byType.get('radical');
  if (radicals) {
    put(
      ctx.content
        .select({ id: s.radicals.itemId, label: s.radicals.char })
        .from(s.radicals)
        .where(inArray(s.radicals.itemId, radicals))
        .all(),
    );
  }
  const vocab = byType.get('vocab');
  if (vocab) {
    put(
      ctx.content
        .select({ id: s.vocab.itemId, label: s.vocab.form })
        .from(s.vocab)
        .where(inArray(s.vocab.itemId, vocab))
        .all(),
    );
    for (const id of vocab) {
      const personal = ctx.index.personalVocab.get(id) as VocabData | undefined;
      if (personal) labels[id] = personal.form;
    }
  }
  const grammar = byType.get('grammar');
  if (grammar) {
    put(
      ctx.content
        .select({ id: s.grammar.itemId, label: s.grammar.pattern })
        .from(s.grammar)
        .where(inArray(s.grammar.itemId, grammar))
        .all(),
    );
  }
  const rules = byType.get('rule');
  if (rules) {
    put(
      ctx.content
        .select({ id: s.rules.itemId, label: s.rules.title })
        .from(s.rules)
        .where(inArray(s.rules.itemId, rules))
        .all(),
    );
  }
  return labels;
}

export function getItemDetail(ctx: ServiceContext, id: string): ItemDetail | undefined {
  const indexed = ctx.index.items.get(id);
  if (!indexed) return undefined;
  // personal words (Mining, S8.3) have no content row: words from work documents → track brse
  const row =
    ctx.content.select().from(s.items).where(eq(s.items.id, id)).get() ??
    (ctx.index.isPersonal(id)
      ? { register: 'neutral' as Register, tracks: ['brse'] as Track[] }
      : undefined);
  if (!row) return undefined;
  const ruleNotes = new Map(
    ctx.content
      .select()
      .from(s.ruleItems)
      .where(eq(s.ruleItems.itemId, id))
      .all()
      .map((r) => [r.ruleId, r.note]),
  );
  const kanji = indexed.type === 'kanji' ? getKanji(ctx, id) : undefined;
  const word = indexed.type === 'vocab' ? getVocab(ctx, id) : undefined;
  const vocab: VocabDetail | undefined = word && {
    ...word,
    speech: ctx.index.sameSpelling(id).length > 0 ? word.reading : word.form,
    kanjiHanViet: kanjiHanViet(ctx, word.form),
    examples: vocabExamples(ctx, id),
  };
  const grammar = indexed.type === 'grammar' ? getGrammar(ctx, id) : undefined;
  const rule = indexed.type === 'rule' ? getRuleDetail(ctx, id) : undefined;
  const personal = ctx.index.personalPhrases.get(id);
  const content = indexed.type === 'phrase' && !personal ? getPhrase(ctx, id) : undefined;
  const phrase = personal
    ? { ...personal, vi: null, altRegisters: [] }
    : content && {
        origin: 'content',
        situation: content.situation,
        recorded: null,
        correct: content.ja,
        kind: null,
        aiSuggested: false,
        vi: content.vi,
        altRegisters: content.altRegisters,
      };
  const story = indexed.type === 'culture' ? getCulture(ctx, id) : undefined;
  const culture = story && {
    title: story.title,
    titleJa: story.titleJa,
    lessonVi: story.lessonVi,
    phrases: story.dialogue,
  };
  const requires = ctx.index.requires.get(id) ?? [];
  const confusable = ctx.index.confusable.get(id) ?? [];
  const rules = [...ruleNotes.keys()];
  const detail: ItemDetail = {
    id,
    type: indexed.type,
    jlptLevel: indexed.jlptLevel,
    register: row.register,
    tracks: row.tracks,
    rules: rules.map((ruleId) => ({
      id: ruleId,
      title: getRule(ctx, ruleId)?.title ?? null,
      note: ruleNotes.get(ruleId) ?? null,
    })),
    requires,
    confusable,
    labels: itemLabels(ctx, [
      ...requires,
      ...confusable,
      ...rules,
      ...(rule?.members.map((m) => m.id) ?? []),
      ...(rule?.examples.map((e) => e.item) ?? []),
      ...(rule?.exceptions.map((e) => e.item) ?? []),
      ...(grammar?.questions.flatMap((q) => (q.contrastWith ? [q.contrastWith] : [])) ?? []),
    ]),
    status: itemStatuses(ctx, [id]).get(id) ?? null,
  };
  return {
    ...detail,
    ...(kanji && { kanji }),
    ...(vocab && { vocab }),
    ...(grammar && { grammar }),
    ...(rule && { rule }),
    ...(phrase && { phrase }),
    ...(culture && { culture }),
  };
}
