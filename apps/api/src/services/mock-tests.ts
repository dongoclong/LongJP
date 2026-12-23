/**
 * JLPT mock papers – specs.md S9, S19 "Chi tiết (h)".
 * - 漢字読み / 表記: generated as in S10.2 from the level's vocabulary (learned or not), words with a
 *   Tatoeba sentence first.
 * - Other types: reviewed questions of the level from the bank (content.db jlpt_questions); 読解
 *   from reviewed reading passages (all questions of a passage). Questions used least in earlier
 *   mocks come first, then random.
 * - A part the bank cannot fill is a shortage: no paper is made (no drafts to fill up).
 */
import { contentSchema, userSchema } from '@nihongo/db';
import {
  type CardType,
  type ListeningSection,
  MOCK_KINDS,
  type MockKind,
  type MockLevel,
  type MockPart,
  type MockSection,
  type MockShortage,
  mockPlan,
  SPOKEN_CHOICE_SECTIONS,
  type TestQuestionType,
} from '@nihongo/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { reviewedPassages } from './reading';
import { shuffle } from './test-distractors';
import {
  hasKanji,
  itemsWithSentence,
  kanjiLookalikes,
  type StoredQuestion,
  vocabQuestion,
} from './test-questions';

export interface PaperQuestion {
  itemId: string | null;
  question: StoredQuestion;
}

const VOCAB_TYPES = new Set<TestQuestionType>(['文脈規定', '言い換え類義', '用法']);
/** 読解 may run past its count by the rest of the last passage (S19 "Chi tiết (h)"). */
const READING_OVERFLOW = 3;

interface BankRow {
  id: string;
  type: string;
  section: string | null;
  itemId: string | null;
  data: Record<string, unknown>;
  answer: number | null;
  explanationVi: string;
}

/** How often each bank / passage question was put in a mock paper. */
function usage(ctx: ServiceContext): Map<string, number> {
  const t = userSchema.tests;
  const a = userSchema.testAnswers;
  const out = new Map<string, number>();
  const rows = ctx.user
    .select({ question: a.question })
    .from(a)
    .innerJoin(t, eq(t.id, a.testId))
    .where(inArray(t.kind, [...MOCK_KINDS]))
    .all();
  for (const r of rows) {
    const id = (r.question as { bankId?: string } | null)?.bankId;
    if (id) out.set(id, (out.get(id) ?? 0) + 1);
  }
  return out;
}

function bankRows(ctx: ServiceContext, level: MockLevel): BankRow[] {
  const q = contentSchema.jlptQuestions;
  return ctx.content
    .select({
      id: q.id,
      type: q.type,
      section: q.section,
      itemId: q.itemId,
      data: q.data,
      answer: q.answer,
      explanationVi: q.explanationVi,
    })
    .from(q)
    .where(and(eq(q.reviewed, true), eq(q.jlptLevel, level)))
    .orderBy(q.sortKey)
    .all();
}

const partMatches = (row: BankRow, part: MockPart) =>
  row.type === part.type && (part.listening ? row.section === part.listening : true);

/** Least used first, ties in random order. */
function byUsage<T>(list: T[], key: (x: T) => number, random: () => number): T[] {
  return shuffle(list, random).sort((x, y) => key(x) - key(y));
}

function dueOf(itemId: string | null): { dueCardTypes: CardType[]; dueEach?: boolean } {
  if (itemId?.startsWith('v:')) return { dueCardTypes: ['vocab-meaning'] };
  if (itemId?.startsWith('g:'))
    return { dueCardTypes: ['grammar-cloze', 'grammar-contrast'], dueEach: true };
  return { dueCardTypes: [] };
}

/** Choices in a fresh order; `answer` (0-based) follows its choice. */
function shuffled(choices: string[], answer: number, random: () => number) {
  const order = shuffle(
    choices.map((_, i) => i),
    random,
  );
  return { choices: order.map((i) => choices[i] as string), answer: order.indexOf(answer) };
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const strings = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

/** One bank row → its question(s): 文章の文法 gives one per blank. */
function bankQuestions(row: BankRow, section: MockSection, random: () => number): PaperQuestion[] {
  const type = row.type as TestQuestionType;
  const d = row.data;
  const base = {
    questionType: type,
    prompt: null,
    section,
    explanationVi: row.explanationVi,
    bankId: row.id,
    ...dueOf(row.itemId),
  };
  if (type === '文章の文法') {
    const blanks = Array.isArray(d.blanks) ? (d.blanks as Record<string, unknown>[]) : [];
    return blanks.map((b, i) => ({
      itemId: row.itemId,
      question: {
        ...base,
        textJa: `（${i + 1}）`,
        passage: { key: row.id, title: str(d.title) || null, text: str(d.passageJa) },
        // passage blanks keep their printed order (1–4 read top to bottom)
        choices: strings(b.choices),
        answer: Number(b.answer) - 1,
      },
    }));
  }
  const { choices, answer } = shuffled(strings(d.choices), (row.answer ?? 1) - 1, random);
  const question: StoredQuestion = { ...base, choices, answer };
  if (type === '用法') question.textJa = str(d.targetJa);
  else if (type === '聴解') {
    const listening = row.section as ListeningSection;
    question.listening = listening;
    question.spokenChoices = SPOKEN_CHOICE_SECTIONS.includes(listening);
    question.script = {
      speakers: (d.speakers as { id: string; name: string; voice?: string }[]) ?? [],
      lines: (d.lines as { speaker: string; ja: string }[]) ?? [],
      questionJa: str(d.questionJa),
    };
  } else question.textJa = str(d.sentenceJa);
  return [{ itemId: row.itemId, question }];
}

/** 漢字読み / 表記 on the level's words (S10.2 generator). */
function wordQuestions(
  ctx: ServiceContext,
  level: MockLevel,
  type: '漢字読み' | '表記',
  count: number,
  used: Set<string>,
): PaperQuestion[] {
  const i = contentSchema.items;
  const v = contentSchema.vocab;
  const words = ctx.content
    .select({ id: i.id, form: v.form })
    .from(i)
    .innerJoin(v, eq(v.itemId, i.id))
    .where(and(eq(i.type, 'vocab'), eq(i.jlptLevel, level), eq(i.deprecated, false)))
    .all()
    .filter((w) => hasKanji(w.form) && !used.has(w.id));
  const withSentence = itemsWithSentence(
    ctx,
    words.map((w) => w.id),
  );
  const ordered = shuffle(words, ctx.random).sort(
    (x, y) => Number(withSentence.has(y.id)) - Number(withSentence.has(x.id)),
  );
  const lookalikes = kanjiLookalikes(ctx);
  const out: PaperQuestion[] = [];
  for (const w of ordered) {
    if (out.length >= count) break;
    const q = vocabQuestion(ctx, w.id, type, lookalikes);
    if (!q) continue;
    used.add(w.id);
    out.push({ itemId: w.id, question: { ...q, section: '文字・語彙' } });
  }
  return out;
}

/** 読解: whole reviewed passages of the level until the count is reached. */
function readingQuestions(
  ctx: ServiceContext,
  level: MockLevel,
  count: number,
  uses: Map<string, number>,
): PaperQuestion[] {
  const passages = byUsage(
    reviewedPassages(ctx).filter((p) => p.jlptLevel === level && p.questions.length > 0),
    (p) => uses.get(p.questions[0]?.id ?? '') ?? 0,
    ctx.random,
  );
  const out: PaperQuestion[] = [];
  for (const p of passages) {
    if (out.length >= count) break;
    if (out.length + p.questions.length > count + READING_OVERFLOW) continue;
    for (const q of p.questions) {
      out.push({
        itemId: null,
        question: {
          questionType: '読解',
          prompt: null,
          section: '文法・読解',
          textJa: q.promptJa,
          passage: { key: p.id, title: null, text: p.ja },
          choices: q.choices,
          answer: q.answer - 1,
          dueCardTypes: [],
          explanationVi: null,
          bankId: q.id,
        },
      });
    }
  }
  return out;
}

export interface MockBuild {
  questions: PaperQuestion[];
  shortages: MockShortage[];
}

/** Paper of a mock test, or the parts the bank cannot fill (S19 "Chi tiết (h)"). */
export function buildMockPaper(ctx: ServiceContext, level: MockLevel, kind: MockKind): MockBuild {
  const uses = usage(ctx);
  const bank = bankRows(ctx, level);
  const usedWords = new Set<string>();
  const questions: PaperQuestion[] = [];
  const shortages: MockShortage[] = [];
  for (const plan of mockPlan(level, kind)) {
    for (const part of plan.parts) {
      let got: PaperQuestion[];
      if (part.type === '漢字読み' || part.type === '表記') {
        got = wordQuestions(ctx, level, part.type, part.count, usedWords);
      } else if (part.type === '読解') {
        got = readingQuestions(ctx, level, part.count, uses);
      } else {
        const rows = byUsage(
          bank.filter((r) => partMatches(r, part)),
          (r) => uses.get(r.id) ?? 0,
          ctx.random,
        );
        got = [];
        for (const row of rows) {
          if (got.length >= part.count) break;
          const qs = bankQuestions(row, plan.section, ctx.random);
          // a 文章の文法 passage only goes in whole
          if (got.length + qs.length > part.count) continue;
          got.push(...qs);
        }
      }
      if (got.length < part.count) {
        shortages.push({
          questionType: part.type,
          ...(part.listening && { listening: part.listening }),
          needed: part.count,
          available: got.length,
        });
      }
      questions.push(...got);
    }
  }
  return { questions, shortages };
}

/** Reviewed questions per part, without building a paper – for the Mock screen. */
export function mockShortages(
  ctx: ServiceContext,
  level: MockLevel,
  kind: MockKind,
): MockShortage[] {
  const bank = bankRows(ctx, level);
  const passages = reviewedPassages(ctx).filter((p) => p.jlptLevel === level);
  const words = ctx.content
    .select({ form: contentSchema.vocab.form })
    .from(contentSchema.items)
    .innerJoin(contentSchema.vocab, eq(contentSchema.vocab.itemId, contentSchema.items.id))
    .where(and(eq(contentSchema.items.type, 'vocab'), eq(contentSchema.items.jlptLevel, level)))
    .all()
    .filter((w) => hasKanji(w.form)).length;
  const out: MockShortage[] = [];
  for (const plan of mockPlan(level, kind)) {
    for (const part of plan.parts) {
      let available: number;
      if (part.type === '漢字読み' || part.type === '表記') available = words;
      else if (part.type === '読解')
        available = passages.reduce((sum, p) => sum + p.questions.length, 0);
      else
        available = bank
          .filter((r) => partMatches(r, part))
          .reduce(
            (sum, r) =>
              sum +
              (r.type === '文章の文法' && Array.isArray(r.data.blanks) ? r.data.blanks.length : 1),
            0,
          );
      if (available < part.count) {
        out.push({
          questionType: part.type,
          ...(part.listening && { listening: part.listening }),
          needed: part.count,
          available,
        });
      }
    }
  }
  return out;
}
