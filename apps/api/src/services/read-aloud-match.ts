/**
 * Read-aloud level 1 (specs.md S21): how much of a text the browser heard right. Both the text and
 * the recognized words are turned into sounds (kuromoji), so 下さい/ください or 二時/2時 are the same.
 * A word counts when all its sounds were heard in one piece; punctuation and Latin letters are not
 * graded.
 */
import type { ReadAloudToken } from '@nihongo/shared';
import type { Token, Tokenizer } from '../providers/tokenizer';

/** A graded piece of a source text (code-unit offsets) and its sound. */
interface Unit {
  start: number;
  end: number;
  sound: string;
}

export interface SentenceMatch {
  /** Parts of the sentence with their reading; ok = null when not graded. */
  tokens: (ReadAloudToken & { ok: boolean | null })[];
  /** What was heard in the place of this sentence. */
  heard: string;
  /** Share of the sounds in words heard right; null when nothing of it is graded. */
  share: number | null;
}

export interface TextMatch {
  share: number;
  sentences: SentenceMatch[];
}

const KANJI = /\p{Script=Han}/u;
const GRADED = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}\p{N}]/u;
const DIGITS: Record<string, number> = {
  〇: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};
const TENS: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };
/** Kanji numerals before a counter: 二時 and 2時 are the same, 一緒 stays a word. */
const COUNTED =
  /[〇一二三四五六七八九十百千]+(?=[日月時分秒年回件人個円本階度番週名割点台枚行つ万]|[ヶかカケ]月|%)/g;

function kanjiNumber(text: string): string {
  if (![...text].some((c) => TENS[c])) return [...text].map((c) => DIGITS[c]).join('');
  let total = 0;
  let digit = 0;
  for (const c of text) {
    const ten = TENS[c];
    if (ten) {
      total += (digit || 1) * ten;
      digit = 0;
    } else digit = DIGITS[c] ?? 0;
  }
  return String(total + digit);
}

/** Full-width → half-width and counted kanji numerals → digits, remembering where each came from. */
function normalize(text: string): { text: string; from: number[]; to: number[] } {
  let out = '';
  const from: number[] = [];
  const to: number[] = [];
  const push = (s: string, start: number, end: number) => {
    out += s;
    for (let i = 0; i < s.length; i++) {
      from.push(start);
      to.push(end);
    }
  };
  let plain = '';
  const at: [number, number][] = [];
  let offset = 0;
  for (const c of text) {
    const n = c.normalize('NFKC');
    for (let i = 0; i < n.length; i++) at.push([offset, offset + c.length]);
    plain += n;
    offset += c.length;
  }
  const start = (i: number) => at[i]?.[0] ?? text.length;
  const end = (i: number) => at[i]?.[1] ?? text.length;
  let last = 0;
  const copy = (upTo: number) => {
    for (let i = last; i < upTo; i++) push(plain[i] as string, start(i), end(i));
  };
  for (const m of plain.matchAll(COUNTED)) {
    copy(m.index);
    last = m.index + m[0].length;
    push(kanjiNumber(m[0]), start(m.index), end(last - 1));
  }
  copy(plain.length);
  return { text: out, from, to };
}

/** Sounds that are written in two ways but said the same. */
const sameSound = (s: string) => s.replace(/を/g, 'お').replace(/ぢ/g, 'じ').replace(/づ/g, 'ず');

const soundOf = (t: Token): string => {
  if (!GRADED.test(t.surface)) return '';
  if (/^\d+$/.test(t.surface)) return t.surface;
  if (t.sound) return sameSound(t.sound);
  // a word the dictionary does not know: kana as written, a rare kanji as itself
  return sameSound(
    t.surface.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)),
  );
};

function unitsOf(text: string, tokenizer: Tokenizer): Unit[] {
  const n = normalize(text);
  return tokenizer.tokenize(n.text).flatMap((t) => {
    const sound = soundOf(t);
    if (!sound) return [];
    const last = t.start + t.surface.length - 1;
    return [{ start: n.from[t.start] ?? 0, end: n.to[last] ?? text.length, sound }];
  });
}

const MATCH = 2;
const MISMATCH = -1;
const GAP_OPEN = -1.5;
const GAP_EXTEND = -0.25;

/**
 * Global alignment that prefers unbroken runs (affine gaps): for every sound of `a` the position
 * in `b` it was heard at (-1 = not heard), and how much of `b` had been used up before it.
 */
function align(a: string, b: string): { heardAt: Int32Array; usedBefore: Int32Array } {
  const n = a.length;
  const m = b.length;
  const w = m + 1;
  const size = (n + 1) * w;
  // best score ending in: a pair, a sound of `a` skipped, a sound of `b` skipped
  const pair = new Float32Array(size).fill(-Infinity);
  const skipA = new Float32Array(size).fill(-Infinity);
  const skipB = new Float32Array(size).fill(-Infinity);
  pair[0] = 0;
  const at = (x: Float32Array, i: number) => x[i] as number;
  const best = (i: number) => Math.max(at(pair, i), at(skipA, i), at(skipB, i));
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      const c = i * w + j;
      if (i > 0) {
        const up = c - w;
        skipA[c] = Math.max(best(up) + GAP_OPEN, at(skipA, up) + GAP_EXTEND);
      }
      if (j > 0) {
        const left = c - 1;
        skipB[c] = Math.max(best(left) + GAP_OPEN, at(skipB, left) + GAP_EXTEND);
      }
      if (i > 0 && j > 0) pair[c] = best(c - w - 1) + (a[i - 1] === b[j - 1] ? MATCH : MISMATCH);
    }
  }
  const heardAt = new Int32Array(n).fill(-1);
  const usedBefore = new Int32Array(n);
  let i = n;
  let j = m;
  const top = (c: number): 'pair' | 'a' | 'b' =>
    at(pair, c) >= at(skipA, c) && at(pair, c) >= at(skipB, c)
      ? 'pair'
      : at(skipA, c) >= at(skipB, c)
        ? 'a'
        : 'b';
  let state = top(n * w + m);
  while (i > 0 || j > 0) {
    const c = i * w + j;
    if (state === 'pair') {
      if (a[i - 1] === b[j - 1]) heardAt[i - 1] = j - 1;
      i--;
      j--;
      usedBefore[i] = j;
      state = top(i * w + j);
    } else if (state === 'a') {
      const up = c - w;
      const extend = at(skipA, up) + GAP_EXTEND >= best(up) + GAP_OPEN;
      i--;
      usedBefore[i] = j;
      state = extend ? 'a' : top(up);
    } else {
      const left = c - 1;
      const extend = at(skipB, left) + GAP_EXTEND >= best(left) + GAP_OPEN;
      j--;
      state = extend ? 'b' : top(left);
    }
  }
  return { heardAt, usedBefore };
}

/**
 * Pieces of a sentence with the reading shown as furigana. Numbers and the counters behind them
 * get none: the dictionary reads 3日 or 四時 wrong.
 */
export function readingTokens(
  text: string,
  tokenizer: Tokenizer,
): (ReadAloudToken & { start: number })[] {
  let afterNumber = false;
  return tokenizer.tokenize(text).map((t) => {
    const number = t.posDetail === '数' || /^[\d０-９]+$/.test(t.surface);
    const counter = afterNumber && t.pos === '名詞' && t.posDetail === '接尾';
    afterNumber = number;
    const reading = !number && !counter && KANJI.test(t.surface) && t.reading ? t.reading : null;
    return { text: t.surface, reading, start: t.start };
  });
}

/** Compares a text (its sentences, in reading order) with what was recognized. */
export function matchReading(
  sentences: string[],
  transcript: string,
  tokenizer: Tokenizer,
): TextMatch {
  const expected = sentences.map((s) => unitsOf(s, tokenizer));
  const given = unitsOf(transcript, tokenizer);
  const a = expected.flat().reduce((s, u) => s + u.sound, '');
  const b = given.reduce((s, u) => s + u.sound, '');
  const { heardAt, usedBefore } = align(a, b);

  let pos = 0;
  let okTotal = 0;
  const marks = expected.map((units) => {
    const from = pos;
    let ok = 0;
    const wrong: Unit[] = [];
    for (const u of units) {
      const first = heardAt[pos] ?? -1;
      let whole = first >= 0;
      for (let k = 1; whole && k < u.sound.length; k++) whole = heardAt[pos + k] === first + k;
      if (whole) ok += u.sound.length;
      else wrong.push(u);
      pos += u.sound.length;
    }
    okTotal += ok;
    return { from, to: pos, ok, wrong };
  });

  // where each sentence begins in the recognized text
  const usedAt = (i: number) => (i < a.length ? (usedBefore[i] ?? 0) : b.length);
  const heardBetween = (from: number, to: number) => {
    let at = 0;
    const inside = given.filter((u) => {
      const start = at;
      at += u.sound.length;
      return start >= from && start < to;
    });
    const head = inside[0];
    const tail = inside.at(-1);
    return head && tail ? transcript.slice(head.start, tail.end).trim() : '';
  };

  return {
    share: a.length === 0 ? 0 : okTotal / a.length,
    sentences: sentences.map((ja, s) => {
      const mark = marks[s] as (typeof marks)[number];
      const units = expected[s] as Unit[];
      const overlaps = (list: Unit[], start: number, end: number) =>
        list.some((u) => u.start < end && u.end > start);
      return {
        tokens: readingTokens(ja, tokenizer).map(({ start, ...t }) => {
          const end = start + t.text.length;
          return {
            ...t,
            ok: overlaps(units, start, end) ? !overlaps(mark.wrong, start, end) : null,
          };
        }),
        heard: mark.to > mark.from ? heardBetween(usedAt(mark.from), usedAt(mark.to)) : '',
        share: mark.to > mark.from ? mark.ok / (mark.to - mark.from) : null,
      };
    }),
  };
}
