/**
 * What a card asks and how the answer is graded (specs.md S4.4, S5, S5.3).
 * The question carries its CheckInput (minus `given`) so the web app can grade first (S4.7);
 * the server grades again with dictionary lookups and has the final word.
 */
import { contentSchema } from '@nihongo/db';
import {
  type CardType,
  type CheckContext,
  type CheckInput,
  type InputMode,
  type JlptLevel,
  kanjiReadingQuestion,
  normalizeKana,
} from '@nihongo/shared';
import { and, eq, inArray, ne } from 'drizzle-orm';
import type { ServiceContext } from '../context';
import { getCulture, getGrammar, getKanji, getPhrase, getRule, getVocab } from './items';

export interface QuestionPrompt {
  /** Main thing shown: kanji, word, sentence with a blank, meaning, or the rule question. */
  text: string;
  /** Extra line: Vietnamese translation of a sentence, reading of a word, etc. */
  sub?: string;
  /** kanji-reading: which kind of reading is asked (shown on the card). */
  asking?: 'on' | 'kun';
  /** Text for TTS (listening-dictation). */
  audioText?: string;
}

export interface Question {
  cardId: string;
  itemId: string;
  level?: JlptLevel | null;
  cardType: CardType;
  inputMode: InputMode;
  prompt: QuestionPrompt;
  /** Read aloud after the answer, for a word spelled like another one (S4.4). */
  speech?: string;
  /** Options for `choice` cards, in display order. */
  choices?: string[];
  /** Grading input without `given` – for grading on the web app first. */
  check: Omit<CheckInput, 'given'>;
  /** Grammar question ID when the card asks one (`g:…#q<n>`). */
  questionId?: string;
  /** Rules of the item – the tip shown after answering (business 8.1, key F). */
  rules: { id: string; title: string }[];
}

/** Card row fields a question depends on. */
export interface CardRef {
  id: string;
  itemId: string;
  cardType: CardType;
  reps: number;
}

// --- deterministic choice (same card + same reps → same question and options) -------------------

function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/** English options for a meaning card with no reviewed Vietnamese meaning (S5.3): 1 right + 3 others of the same type/level. */
function englishChoices(
  ctx: ServiceContext,
  card: CardRef,
  correct: string,
): { choices: string[]; accepted: string[] } {
  const item = ctx.index.items.get(card.itemId);
  const table = item?.type === 'kanji' ? contentSchema.kanji : contentSchema.vocab;
  const sameLevel = [...ctx.index.items.values()]
    .filter((i) => i.type === item?.type && i.jlptLevel === item?.jlptLevel && i.id !== card.itemId)
    .map((i) => i.id);
  const pool =
    sameLevel.length === 0
      ? []
      : ctx.content
          .select({ meaningsEn: table.meaningsEn })
          .from(table)
          .where(inArray(table.itemId, sameLevel))
          .all()
          .map((r) => r.meaningsEn[0])
          .filter((m): m is string => !!m && m !== correct);
  const random = seededRandom(`${card.id}|${card.reps}`);
  const distractors = shuffle([...new Set(pool)], random).slice(0, 3);
  return { choices: shuffle([correct, ...distractors], random), accepted: [correct] };
}

function meaningQuestion(
  ctx: ServiceContext,
  card: CardRef,
  text: string,
  vi: string[] | null,
  en: string[],
): Omit<Question, 'cardId' | 'itemId' | 'cardType' | 'rules'> {
  if (vi && vi.length > 0) {
    return {
      inputMode: 'vi',
      prompt: { text },
      check: { cardType: card.cardType, inputMode: 'vi', accepted: vi },
    };
  }
  const { choices, accepted } = englishChoices(ctx, card, en[0] ?? '');
  return {
    inputMode: 'choice',
    prompt: { text },
    choices,
    check: { cardType: card.cardType, inputMode: 'choice', accepted },
  };
}

const KANJI = /\p{Script=Han}/gu;

/** Groups of easily confused kanji for each kanji of a word (item_links.confusable). */
function confusableGroups(ctx: ServiceContext, form: string): string[][] {
  const groups: string[][] = [];
  for (const ch of new Set(form.match(KANJI) ?? [])) {
    const others = (ctx.index.confusable.get(`k:${ch}`) ?? []).map((id) => id.slice(2));
    if (others.length > 0) groups.push([ch, ...others]);
  }
  return groups;
}

/** Learnable rules of an item with their titles. */
export function rulesOf(ctx: ServiceContext, itemId: string): { id: string; title: string }[] {
  return (ctx.index.rulesOfItem.get(itemId) ?? [])
    .filter((r) => ctx.index.isLearnable(r))
    .map((id) => ({ id, title: getRule(ctx, id)?.title ?? id }));
}

/** null = this card type cannot be asked with the content we have (it is skipped). */
export function buildQuestion(ctx: ServiceContext, card: CardRef): Question | null {
  const q = questionBody(ctx, card);
  return (
    q && {
      ...q,
      level: ctx.index.items.get(card.itemId)?.jlptLevel ?? null,
      rules: rulesOf(ctx, card.itemId),
    }
  );
}

function questionBody(ctx: ServiceContext, card: CardRef): Omit<Question, 'rules'> | null {
  const base = { cardId: card.id, itemId: card.itemId, cardType: card.cardType };
  const t = card.cardType;

  if (t === 'kanji-reading' || t === 'kanji-meaning') {
    const k = getKanji(ctx, card.itemId);
    if (!k) return null;
    if (t === 'kanji-meaning') {
      return { ...base, ...meaningQuestion(ctx, card, k.char, k.meaningsVi, k.meaningsEn) };
    }
    const taught =
      k.taughtOn || k.taughtKun ? { on: k.taughtOn ?? [], kun: k.taughtKun ?? [] } : null;
    const q = kanjiReadingQuestion({ on: k.onReadings, kun: k.kunReadings }, taught);
    return {
      ...base,
      inputMode: 'kana',
      prompt: { text: k.char, asking: q.asking },
      check: { cardType: t, inputMode: 'kana', accepted: q.accepted, otherValid: q.otherValid },
    };
  }

  if (
    t === 'vocab-reading' ||
    t === 'vocab-meaning' ||
    t === 'vocab-writing' ||
    t === 'vocab-recall' ||
    t === 'listening-dictation'
  ) {
    const v = getVocab(ctx, card.itemId);
    if (!v) return null;
    const meaning = (v.meaningsVi ?? v.meaningsEn).join('; ');
    const kanaWord = ctx.index.kanaWords.has(card.itemId);
    // words written the same way: say which one is asked, never punish the other one (S4.4)
    const twinReadings = ctx.index
      .sameSpelling(card.itemId)
      .flatMap((id) => getVocab(ctx, id)?.readings ?? [])
      .filter((r) => !v.readings.includes(r));
    const twins = twinReadings.length > 0;
    const word = { ...base, ...(twins && { speech: v.reading }) };
    switch (t) {
      case 'vocab-reading':
        return {
          ...word,
          inputMode: 'kana',
          prompt: { text: v.form, ...(twins && { sub: meaning }) },
          check: {
            cardType: t,
            inputMode: 'kana',
            accepted: v.readings,
            ...(twins && { otherValid: twinReadings }),
          },
        };
      case 'vocab-meaning': {
        // synonyms count only alongside a reviewed meaning (S4.4)
        const vi = v.meaningsVi ? [...v.meaningsVi, ...(v.synonymsVi ?? [])] : null;
        const q = meaningQuestion(ctx, card, v.form, vi, v.meaningsEn);
        return { ...word, ...q, prompt: { ...q.prompt, ...(twins && { sub: v.reading }) } };
      }
      case 'vocab-writing':
        return {
          ...word,
          inputMode: 'ime',
          prompt: { text: v.reading, sub: meaning },
          check: {
            cardType: t,
            inputMode: 'ime',
            accepted: v.forms.length > 0 ? v.forms : [v.form],
            confusableGroups: confusableGroups(ctx, v.form),
          },
        };
      case 'vocab-recall':
        return {
          ...word,
          inputMode: kanaWord ? 'kana' : 'ime',
          prompt: { text: meaning },
          check: {
            cardType: t,
            inputMode: kanaWord ? 'kana' : 'ime',
            accepted: [...new Set([v.form, ...v.forms])],
            acceptedReadings: v.readings,
          },
        };
      default:
        return {
          ...word,
          inputMode: kanaWord ? 'kana' : 'ime',
          // the spelling gives the voice the right accent, but only the reading tells twins apart
          prompt: { text: '', audioText: twins ? v.reading : v.form, sub: meaning },
          check: {
            cardType: t,
            inputMode: kanaWord ? 'kana' : 'ime',
            accepted: [...new Set([v.form, v.reading])],
          },
        };
    }
  }

  if (t === 'grammar-cloze' || t === 'grammar-contrast') {
    const g = getGrammar(ctx, card.itemId);
    const pool = (g?.questions ?? []).filter((q) => t === 'grammar-cloze' || q.contrastWith);
    if (pool.length === 0) return null;
    // rotate through the questions as the card is reviewed; stable between a near and its retry
    const q = pool[card.reps % pool.length];
    if (!q) return null;
    const contrast =
      t === 'grammar-contrast' && q.contrastWith ? getGrammar(ctx, q.contrastWith) : undefined;
    return {
      ...base,
      inputMode: 'ime',
      prompt: {
        text: q.sentenceWithBlank,
        sub: contrast ? `${g?.pattern} / ${contrast.pattern}` : q.vi,
      },
      questionId: q.id,
      check: { cardType: t, inputMode: 'ime', accepted: q.accepted, nearMiss: q.nearMiss },
    };
  }

  if (t === 'rule-question') {
    const r = getRule(ctx, card.itemId);
    if (!r?.question) return null;
    const mode: InputMode =
      r.question.input === 'vi' ? 'vi' : r.question.input === 'ime' ? 'ime' : 'kana';
    return {
      ...base,
      inputMode: mode,
      prompt: { text: r.question.promptVi, sub: r.title },
      check: { cardType: t, inputMode: mode, accepted: r.question.accepted },
    };
  }

  if (t === 'phrase-recall') {
    // content phrases (S19, S4.4): the situation + meaning → type the sentence
    const c = ctx.index.personalPhrases.has(card.itemId) ? undefined : getPhrase(ctx, card.itemId);
    if (c) {
      return {
        ...base,
        inputMode: 'ime',
        prompt: { text: c.situation, sub: c.vi },
        check: {
          cardType: t,
          inputMode: 'ime',
          accepted: [c.ja, ...c.accepted],
          altRegisters: c.altRegisters,
        },
      };
    }
    // personal phrases (S13): the situation and what Long noted → type the right sentence
    const p = ctx.index.personalPhrases.get(card.itemId);
    if (!p) return null;
    return {
      ...base,
      inputMode: 'ime',
      prompt: { text: p.recorded ?? p.situation ?? '', ...(p.situation && { sub: p.situation }) },
      check: { cardType: t, inputMode: 'ime', accepted: [p.correct] },
    };
  }

  if (t === 'culture-quiz') {
    // business 7.1, specs.md S19 f: the quiz situation → pick the right way to handle it
    const story = getCulture(ctx, card.itemId);
    const quiz = story?.quiz as
      | { situationVi: string; choices: string[]; answer: number }
      | undefined;
    const right = quiz?.choices[quiz.answer - 1];
    if (!story || !quiz || !right) return null;
    const random = seededRandom(`${card.id}|${card.reps}`);
    return {
      ...base,
      inputMode: 'choice',
      prompt: { text: quiz.situationVi, sub: story.title },
      choices: shuffle([...quiz.choices], random),
      check: { cardType: t, inputMode: 'choice', accepted: [right] },
    };
  }

  // phrase-register, radical-meaning: no such content yet
  return null;
}

/**
 * Server-side lookups for grading (S4.7). The reading function knows the word's own spellings;
 * full sentence readings need the kuromoji tokenizer (comes with Mining, M6).
 */
export function checkContextFor(ctx: ServiceContext, card: CardRef): CheckContext {
  const item = ctx.index.items.get(card.itemId);
  if (item?.type === 'phrase') {
    // whole-sentence reading from kuromoji once loaded; before that, as written (S4.4)
    return { toReading: ctx.sentenceReading ?? ((text) => normalizeKana(text)) };
  }
  if (item?.type !== 'vocab') return {};
  const v = getVocab(ctx, card.itemId);
  if (!v) return {};
  const spellings = new Set([v.form, ...v.forms]);
  return {
    toReading: (text) => (spellings.has(text) ? v.reading : normalizeKana(text)),
    lookupWord: (kana) => lookupOtherWord(ctx, kana, v.entSeq),
  };
}

/** A different dictionary word written with exactly this kana (common entries first). */
export function lookupOtherWord(
  ctx: ServiceContext,
  kana: string,
  excludeEntSeq: number,
): { form: string } | null {
  const s = contentSchema;
  const rows = ctx.content
    .select({ entSeq: s.dictForms.entSeq, common: s.dictForms.common })
    .from(s.dictForms)
    .where(and(eq(s.dictForms.text, kana), ne(s.dictForms.entSeq, excludeEntSeq)))
    .all()
    .sort((a, b) => Number(b.common) - Number(a.common) || a.entSeq - b.entSeq);
  const first = rows[0];
  if (!first) return null;
  const entry = ctx.content
    .select({ kanji: s.dictEntries.kanji })
    .from(s.dictEntries)
    .where(eq(s.dictEntries.entSeq, first.entSeq))
    .get();
  return { form: entry?.kanji[0]?.text ?? kana };
}
