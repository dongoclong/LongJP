/**
 * Builds one 漢字読み / 表記 question (specs.md S10, S10.2) for a vocab item – in its Tatoeba
 * sentence when there is one – or a 漢字読み question on a kanji alone. Wrong options come from
 * test-distractors.ts; anything that is a valid answer (or, for 表記, any real JMdict spelling)
 * is removed so exactly one option is right.
 */
import { contentSchema } from '@nihongo/db';
import {
  type CardType,
  kanjidicReadingText,
  kanjiReadingQuestion,
  katakanaToHiragana,
  type ListeningSection,
  type MockSection,
  normalizeKana,
  type TestQuestionType,
} from '@nihongo/shared';
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { getKanji, getVocab } from './items';
import {
  lookalikeKanji,
  otherReadingVariants,
  pickDistractors,
  readingVariants,
  shuffle,
  writingVariants,
} from './test-distractors';

/** What test_answers.question stores. The right option never leaves the server before hand-in. */
export interface StoredQuestion {
  questionType: TestQuestionType;
  /** 漢字読み / 表記 only; bank questions carry textJa / passage / script instead. */
  prompt: { before: string; target: string; after: string; sentenceId: string | null } | null;
  choices: string[];
  /** Right option, 0-based. */
  answer: number;
  /** Card made due when the answer is wrong (S10.1): the first that exists, or each with dueEach. */
  dueCardTypes: CardType[];
  dueEach?: boolean;
  // --- mock tests (specs.md S19 "Chi tiết (h)") ---
  section?: MockSection;
  listening?: ListeningSection;
  textJa?: string;
  passage?: { key: string; title: string | null; text: string };
  script?: {
    speakers: { id: string; name: string; voice?: string }[];
    lines: { speaker: string; ja: string }[];
    questionJa: string;
  };
  spokenChoices?: boolean;
  explanationVi?: string | null;
  /** Bank question (q:…) or passage question (rd:…#qN) – to prefer unused ones next time. */
  bankId?: string;
}

const HAN = /[㐀-鿿豈-﫿々]/u;
export const hasKanji = (text: string) => HAN.test(text);

/** Preferred sentence of a vocab item (rank 0), split around the word. */
export function sentenceOf(
  ctx: ServiceContext,
  itemId: string,
): { id: string; before: string; word: string; after: string } | null {
  const s = contentSchema;
  const row = ctx.content
    .select({
      id: s.sentenceWords.sentenceId,
      start: s.sentenceWords.start,
      length: s.sentenceWords.length,
      ja: s.sentences.ja,
    })
    .from(s.sentenceWords)
    .innerJoin(s.sentences, eq(s.sentences.itemId, s.sentenceWords.sentenceId))
    .where(eq(s.sentenceWords.itemId, itemId))
    .orderBy(asc(s.sentenceWords.rank))
    .limit(1)
    .get();
  if (!row) return null;
  return {
    id: row.id,
    before: row.ja.slice(0, row.start),
    word: row.ja.slice(row.start, row.start + row.length),
    after: row.ja.slice(row.start + row.length),
  };
}

/** Vocab items that have at least one example sentence. */
export function itemsWithSentence(ctx: ServiceContext, itemIds: string[]): Set<string> {
  if (itemIds.length === 0) return new Set();
  const s = contentSchema;
  return new Set(
    ctx.content
      .selectDistinct({ id: s.sentenceWords.itemId })
      .from(s.sentenceWords)
      .where(inArray(s.sentenceWords.itemId, itemIds))
      .all()
      .map((r) => r.id),
  );
}

export interface Lookalikes {
  /** Confusable (item_links) and look-alike kanji (shared components). */
  shape: (char: string) => string[];
  /** Kanji sharing an On reading, most frequent first. */
  sound: (char: string) => string[];
}

/** Replacement kanji for 表記 options from kanji_ref (falls back to the learnable kanji). */
// explicit columns: content.db built before kanji_ref.han_viet (S20) still works
const REF = contentSchema.kanjiRef;
const refColumns = {
  char: REF.char,
  onReadings: REF.onReadings,
  kunReadings: REF.kunReadings,
  components: REF.components,
  strokeCount: REF.strokeCount,
  frequency: REF.frequency,
};

export function kanjiLookalikes(ctx: ServiceContext): Lookalikes {
  let rows = ctx.content.select(refColumns).from(REF).all();
  if (rows.length === 0) {
    rows = ctx.content
      .select()
      .from(contentSchema.kanji)
      .all()
      .map((k) => ({
        char: k.char,
        onReadings: k.onReadings,
        kunReadings: k.kunReadings,
        components: k.components,
        strokeCount: k.strokeCount,
        frequency: k.frequency,
      }));
  }
  const byChar = new Map(rows.map((r) => [r.char, r]));
  const byOn = new Map<string, typeof rows>();
  for (const r of rows) for (const on of r.onReadings) byOn.set(on, [...(byOn.get(on) ?? []), r]);
  const rank = (r: (typeof rows)[number]) => r.frequency ?? Number.MAX_SAFE_INTEGER;

  return {
    shape: (char) => {
      const confusable = (ctx.index.confusable.get(`k:${char}`) ?? [])
        .filter((id) => id.startsWith('k:'))
        .map((id) => id.slice(2));
      const self = byChar.get(char);
      const similar = self ? lookalikeKanji(self, rows) : [];
      return [...new Set([...confusable, ...similar])].filter((c) => c !== char);
    },
    sound: (char) =>
      [
        ...new Set(
          (byChar.get(char)?.onReadings ?? [])
            .flatMap((on) => byOn.get(on) ?? [])
            .sort((a, b) => rank(a) - rank(b))
            .map((r) => r.char),
        ),
      ]
        .filter((c) => c !== char)
        .slice(0, 8),
  };
}

/** On/Kun readings of any common kanji: the learnable ones first, else kanji_ref. */
function kanjiReadings(
  ctx: ServiceContext,
  char: string,
): { char: string; on: string[]; kun: string[] } | undefined {
  const k = getKanji(ctx, `k:${char}`);
  if (k) return { char, on: k.onReadings, kun: k.kunReadings };
  const ref = ctx.content.select(refColumns).from(REF).where(eq(REF.char, char)).get();
  return ref ? { char, on: ref.onReadings, kun: ref.kunReadings } : undefined;
}

function isDictionaryForm(ctx: ServiceContext, text: string): boolean {
  return !!ctx.content
    .select({ e: contentSchema.dictForms.entSeq })
    .from(contentSchema.dictForms)
    .where(and(eq(contentSchema.dictForms.text, text)))
    .get();
}

function withChoices(
  ctx: ServiceContext,
  base: Omit<StoredQuestion, 'choices' | 'answer'>,
  right: string,
  wrong: string[],
): StoredQuestion {
  const choices = shuffle([right, ...wrong], ctx.random);
  return { ...base, choices, answer: choices.indexOf(right) };
}

/**
 * 3 wrong readings: one rule at a time first; when single changes are not enough (かいぎ has only
 * がいぎ, かいき), also two changes of the same rules (がいき).
 */
function readingDistractors(
  reading: string,
  extra: string[][],
  exclude: (o: string) => boolean,
  random: () => number,
): string[] | null {
  const single = [...Object.values(readingVariants(reading)), ...extra];
  const all = (o: string) => o === reading || exclude(o);
  const picked = pickDistractors(single, all, 3, random);
  if (picked) return picked;
  const double = single.flat().flatMap((once) => Object.values(readingVariants(once)).flat());
  return pickDistractors([...single, double], all, 3, random);
}

export function vocabQuestion(
  ctx: ServiceContext,
  itemId: string,
  type: TestQuestionType,
  lookalikes: Lookalikes,
): StoredQuestion | null {
  const v = getVocab(ctx, itemId);
  if (!v || !hasKanji(v.form)) return null;
  const sentence = sentenceOf(ctx, itemId);
  const reading = normalizeKana(v.reading);
  const readings = new Set(v.readings.map(normalizeKana));

  if (type === '漢字読み') {
    const first = [...v.form][0] as string;
    const wrong = readingDistractors(
      reading,
      [otherReadingVariants(v.form, reading, kanjiReadings(ctx, first))],
      (o) => readings.has(o),
      ctx.random,
    );
    if (!wrong) return null;
    return withChoices(
      ctx,
      {
        questionType: type,
        prompt: sentence
          ? {
              before: sentence.before,
              target: v.form,
              after: sentence.after,
              sentenceId: sentence.id,
            }
          : { before: '', target: v.form, after: '', sentenceId: null },
        dueCardTypes: ['vocab-reading'],
      },
      reading,
      wrong,
    );
  }

  const forms = new Set([v.form, ...v.forms]);
  const wrong = pickDistractors(
    [writingVariants(v.form, lookalikes.shape), writingVariants(v.form, lookalikes.sound)],
    (o) => forms.has(o) || isDictionaryForm(ctx, o),
    3,
    ctx.random,
  );
  if (!wrong) return null;
  return withChoices(
    ctx,
    {
      questionType: type,
      prompt: sentence
        ? {
            before: sentence.before,
            target: reading,
            after: sentence.after,
            sentenceId: sentence.id,
          }
        : { before: '', target: reading, after: '', sentenceId: null },
      dueCardTypes: ['vocab-writing', 'vocab-reading'],
    },
    v.form,
    wrong,
  );
}

/**
 * 漢字読み on a kanji alone: the reading its kanji-reading card asks (S4.4), shown in hiragana.
 * Besides the kana rules, wrong options can be a reading of a look-alike kanji (日 → 目, 白).
 */
export function kanjiQuestion(
  ctx: ServiceContext,
  itemId: string,
  lookalikes: Lookalikes,
): StoredQuestion | null {
  const k = getKanji(ctx, itemId);
  if (!k) return null;
  const taught =
    k.taughtOn || k.taughtKun ? { on: k.taughtOn ?? [], kun: k.taughtKun ?? [] } : null;
  const q = kanjiReadingQuestion({ on: k.onReadings, kun: k.kunReadings }, taught);
  const valid = new Set([...q.accepted, ...q.otherValid].map((r) => katakanaToHiragana(r)));
  const right = katakanaToHiragana(q.accepted[0] ?? '');
  if (!right) return null;
  const neighbours = lookalikes.shape(k.char).flatMap((c) => {
    const r = kanjiReadings(ctx, c);
    const list = q.asking === 'on' ? (r?.on ?? []) : (r?.kun ?? []);
    return list.map((x) => katakanaToHiragana(kanjidicReadingText(x)));
  });
  const wrong = readingDistractors(right, [neighbours], (o) => valid.has(o), ctx.random);
  if (!wrong) return null;
  return withChoices(
    ctx,
    {
      questionType: '漢字読み',
      prompt: { before: '', target: k.char, after: '', sentenceId: null },
      dueCardTypes: ['kanji-reading'],
    },
    right,
    wrong,
  );
}
