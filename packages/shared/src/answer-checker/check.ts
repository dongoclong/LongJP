/**
 * checkAnswer – specs.md S4.2 (order), S4.3 (kana near-miss), S4.4 (per card type), S4.5 (Vietnamese),
 * S4.7 (contract). Pure: lookups the server has (reading of a sentence, dictionary) come in `ctx`.
 */
import type { CardType, ErrorType, Register } from '../constants';
import { cer, type DiffSegment, diffChars, levenshtein } from './distance';
import { kanaNearMiss } from './kana-near';
import { kanaVariants, normalizeIme, normalizeJa, normalizeKana, viForms } from './normalize';

/** `choice` = pick one option (S5.3: English multiple choice while no reviewed Vietnamese meaning). */
export type InputMode = 'kana' | 'ime' | 'vi' | 'choice';

export interface CheckInput {
  cardType: CardType;
  inputMode: InputMode;
  given: string;
  accepted: string[];
  /** Valid readings/spellings of the item that are not being asked → `other` (S4.2 step 2). */
  otherValid?: string[];
  /** Readings used for kana near-miss when `accepted` mixes spellings and readings (vocab-recall). */
  acceptedReadings?: string[];
  nearMiss?: { answer: string; hint: string }[];
  confusableGroups?: string[][];
  altRegisters?: { register: Register; ja: string }[];
}

export interface CheckContext {
  /** Reading (hiragana) of a Japanese sentence – kuromoji, server only. */
  toReading?: (text: string) => string;
  /** Dictionary word written with exactly this kana, if any – dict_forms, server only. */
  lookupWord?: (kana: string) => { form: string } | null;
}

export type CheckResultKind = 'correct' | 'other' | 'near' | 'wrong';

export interface CheckResult {
  result: CheckResultKind;
  errorType?: ErrorType;
  hint?: string;
  otherWord?: string;
  diff?: DiffSegment[];
}

const KANJI = /\p{Script=Han}/u;
const ONLY_KANA = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u;

/** Thresholds – specs.md S12. */
export const DICTATION_CER = { correct: 0.05, near: 0.15 } as const;
export const PHRASE_NEAR_CER = 0.1;

const anyVariantMatch = (given: string, expected: string[]) => {
  const g = kanaVariants(given);
  return expected.some((e) => kanaVariants(e).some((v) => g.includes(v)));
};

function checkKana(input: CheckInput, ctx: CheckContext | undefined): CheckResult {
  const given = normalizeKana(input.given);
  if (anyVariantMatch(given, input.accepted.map(normalizeKana))) return { result: 'correct' };
  if (anyVariantMatch(given, (input.otherValid ?? []).map(normalizeKana))) {
    // a word: the reading of another word written the same way (S4.4)
    const word = input.cardType === 'vocab-reading';
    return { result: 'other', hint: word ? 'same-spelling' : 'not-asked' };
  }
  return kanaNear(given, (input.acceptedReadings ?? input.accepted).map(normalizeKana), ctx);
}

function kanaNear(given: string, expected: string[], ctx: CheckContext | undefined): CheckResult {
  const word = ctx?.lookupWord?.(given) ?? null;
  let typo = false;
  for (const e of expected) {
    const hit = kanaNearMiss(e, given);
    if (hit === 'typo') typo = true;
    else if (hit) return { result: 'near', errorType: hit, ...(word && { otherWord: word.form }) };
  }
  // A one-character slip that spells another real word is a different word, not a typo (S4.3).
  if (typo && word) return { result: 'wrong', otherWord: word.form };
  if (typo) return { result: 'near', errorType: 'typo-kana' };
  return { result: 'wrong' };
}

/** S4.5 – Levenshtein ≤ 1 for 5–9 characters, ≤ 2 from 10 characters. */
function viTolerance(length: number): number {
  if (length >= 10) return 2;
  if (length >= 5) return 1;
  return 0;
}

function checkVi(input: CheckInput): CheckResult {
  const given = viForms(input.given);
  for (const a of input.accepted.flatMap(viForms)) {
    const tolerance = viTolerance([...a].length);
    if (given.some((g) => g === a || levenshtein(a, g) <= tolerance)) return { result: 'correct' };
  }
  return { result: 'wrong' };
}

const kanjiOf = (s: string) => [...s].filter((c) => KANJI.test(c)).join('');

/** 表記 – S4.4: confusable kanji, wrong okurigana; all-kana answer → other. */
function checkWriting(input: CheckInput): CheckResult {
  const given = normalizeIme(input.given);
  const accepted = input.accepted.map(normalizeJa);
  if (accepted.includes(given)) return { result: 'correct' };
  if (ONLY_KANA.test(given) && accepted.some((a) => KANJI.test(a))) {
    return { result: 'other', hint: 'use-kanji' };
  }
  for (const a of accepted) {
    const x = [...a];
    const y = [...given];
    if (x.length === y.length) {
      const diffs = x.map((c, i) => [c, y[i] as string] as const).filter(([c, g]) => c !== g);
      const [pair] = diffs;
      if (
        diffs.length === 1 &&
        pair &&
        (input.confusableGroups ?? []).some((g) => g.includes(pair[0]) && g.includes(pair[1]))
      ) {
        return { result: 'near', errorType: 'confusable-kanji' };
      }
    }
    if (kanjiOf(a) !== '' && kanjiOf(a) === kanjiOf(given)) {
      return { result: 'near', errorType: 'wrong-okurigana' };
    }
  }
  return { result: 'wrong' };
}

/** vocab-recall – spelling or reading; kana near-miss on the reading (S4.4). */
function checkRecall(input: CheckInput, ctx: CheckContext | undefined): CheckResult {
  const given = normalizeIme(input.given);
  if (input.accepted.map(normalizeJa).includes(given)) return { result: 'correct' };
  const readings = (input.acceptedReadings ?? []).map(normalizeKana);
  const kana = normalizeKana(input.given);
  if (anyVariantMatch(kana, readings)) return { result: 'correct' };
  if (ONLY_KANA.test(kana)) return kanaNear(kana, readings, ctx);
  return { result: 'wrong' };
}

/** grammar-cloze / grammar-contrast: declared answers and declared near misses only. */
function checkGrammar(input: CheckInput): CheckResult {
  const given = normalizeIme(input.given);
  if (input.accepted.map(normalizeJa).includes(given)) return { result: 'correct' };
  const near = (input.nearMiss ?? []).find((n) => normalizeJa(n.answer) === given);
  if (near) return { result: 'near', errorType: 'grammar-near', hint: near.hint };
  return { result: 'wrong' };
}

function requireReading(ctx: CheckContext | undefined): (text: string) => string {
  if (!ctx?.toReading) throw new Error('this card type is graded on the server (needs toReading)');
  return ctx.toReading;
}

/** listening-dictation – CER on readings (S4.4, thresholds S12). Always returns a diff. */
function checkDictation(input: CheckInput, ctx: CheckContext | undefined): CheckResult {
  const toReading = requireReading(ctx);
  const given = normalizeKana(toReading(normalizeJa(input.given)));
  let best: { rate: number; expected: string } | null = null;
  for (const a of input.accepted) {
    const expected = normalizeKana(toReading(normalizeJa(a)));
    const rate = cer(expected, given);
    if (!best || rate < best.rate) best = { rate, expected };
  }
  if (!best) return { result: 'wrong' };
  const diff = diffChars(best.expected, given);
  if (best.rate <= DICTATION_CER.correct) return { result: 'correct', diff };
  if (best.rate <= DICTATION_CER.near)
    return { result: 'near', errorType: 'dictation-minor', diff };
  return { result: 'wrong', diff };
}

/** phrase-recall – S4.4 steps 1–5. */
function checkPhrase(input: CheckInput, ctx: CheckContext | undefined): CheckResult {
  const toReading = requireReading(ctx);
  const given = normalizeJa(input.given);
  const accepted = input.accepted.map(normalizeJa);
  const closest = accepted.reduce(
    (best, a) => (levenshtein(a, given) < levenshtein(best, given) ? a : best),
    accepted[0] ?? '',
  );
  const diff = diffChars(closest, given);
  if (accepted.includes(given)) return { result: 'correct', diff };
  const reading = (s: string) => normalizeKana(toReading(s));
  const givenReading = reading(given);
  const acceptedReadings = accepted.map(reading);
  if (acceptedReadings.includes(givenReading)) return { result: 'correct', diff };
  const alt = (input.altRegisters ?? []).find((r) => normalizeJa(r.ja) === given);
  if (alt) return { result: 'near', errorType: 'wrong-register', hint: alt.register, diff };
  if (acceptedReadings.some((r) => cer(r, givenReading) <= PHRASE_NEAR_CER)) {
    return { result: 'near', errorType: 'phrase-minor', diff };
  }
  return { result: 'wrong', diff };
}

export function checkAnswer(input: CheckInput, ctx?: CheckContext): CheckResult {
  if (input.inputMode === 'choice') {
    return { result: input.accepted.includes(input.given) ? 'correct' : 'wrong' };
  }
  if (input.inputMode === 'vi') return checkVi(input);
  switch (input.cardType) {
    case 'vocab-writing':
      return checkWriting(input);
    case 'vocab-recall':
      return checkRecall(input, ctx);
    case 'grammar-cloze':
    case 'grammar-contrast':
      return checkGrammar(input);
    case 'listening-dictation':
      // a word written only in kana is typed in kana: the kana near-misses fit it, not a CER (S4.4)
      return input.inputMode === 'kana' ? checkKana(input, ctx) : checkDictation(input, ctx);
    case 'phrase-recall':
      return checkPhrase(input, ctx);
    default:
      if (input.inputMode === 'kana') return checkKana(input, ctx);
      return input.accepted.map(normalizeJa).includes(normalizeIme(input.given))
        ? { result: 'correct' }
        : { result: 'wrong' };
  }
}

/** Cards only the server can grade – they need the reading of a sentence (S4.7). */
export const gradedOnServer = ({
  cardType,
  inputMode,
}: Pick<CheckInput, 'cardType' | 'inputMode'>): boolean =>
  cardType === 'phrase-recall' || (cardType === 'listening-dictation' && inputMode !== 'kana');
