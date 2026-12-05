/**
 * Wrong options for 漢字読み / 表記 built by rules from the right answer (specs.md S10, S10.2) –
 * never invented data: readings are transformed (dakuten, っ, long vowel, small kana, another
 * reading of the same kanji), writings swap one kanji for a confusable or same-On kanji.
 * Pure functions; the caller removes options that are valid answers or real words.
 */
import { kanjidicReadingText, katakanaToHiragana, vowelOf } from '@nihongo/shared';

const UNVOICED = 'かきくけこさしすせそたちつてとはひふへほ';
const VOICED = 'がぎぐげござじずぜぞだぢづでどばびぶべぼ';
const H_ROW = 'はひふへほ';
const P_ROW = 'ぱぴぷぺぽ';
const B_ROW = 'ばびぶべぼ';
const SMALL = 'ゃゅょ';
const LARGE = 'やゆよ';
/** Rows a っ can stand before (k, s, t, p). */
const GEMINATE_BEFORE = 'かきくけこさしすせそたちつてとぱぴぷぺぽ';
const I_ROW = 'きしちにひみりぎじびぴ';

const replaceAt = (chars: string[], i: number, c: string) =>
  [...chars.slice(0, i), c, ...chars.slice(i + 1)].join('');
const insertAt = (chars: string[], i: number, c: string) =>
  [...chars.slice(0, i), c, ...chars.slice(i)].join('');
const removeAt = (chars: string[], i: number) =>
  [...chars.slice(0, i), ...chars.slice(i + 1)].join('');

/** No っ right after っ, ん, ー or a long vowel (どう, せい): no word is spelled like that. */
function afterLongOrN(chars: string[], i: number): boolean {
  const prev = chars[i - 1] as string;
  if ('っんー'.includes(prev)) return true;
  const before = chars[i - 2];
  const v = before ? vowelOf(before) : undefined;
  return (prev === 'う' && (v === 'o' || v === 'u')) || (prev === 'い' && v === 'e');
}

export type ReadingRule = 'dakuten' | 'sokuon' | 'long-vowel' | 'small-kana' | 'other-reading';

/** Variants of a hiragana reading grouped by the rule that made them. */
export function readingVariants(
  reading: string,
): Record<Exclude<ReadingRule, 'other-reading'>, string[]> {
  const chars = [...reading];
  const dakuten: string[] = [];
  const sokuon: string[] = [];
  const longVowel: string[] = [];
  const small: string[] = [];

  chars.forEach((c, i) => {
    const u = UNVOICED.indexOf(c);
    const v = VOICED.indexOf(c);
    // ち/つ → ぢ/づ almost never spell a word: not a believable wrong option
    if (u >= 0 && c !== 'ち' && c !== 'つ') dakuten.push(replaceAt(chars, i, VOICED[u] as string));
    if (v >= 0) dakuten.push(replaceAt(chars, i, UNVOICED[v] as string));
    const h = H_ROW.indexOf(c);
    const p = P_ROW.indexOf(c);
    const b = B_ROW.indexOf(c);
    if (h >= 0) dakuten.push(replaceAt(chars, i, P_ROW[h] as string));
    if (p >= 0) dakuten.push(replaceAt(chars, i, H_ROW[p] as string));
    if (b >= 0) dakuten.push(replaceAt(chars, i, P_ROW[b] as string));

    if (c === 'っ') sokuon.push(removeAt(chars, i));
    else if (i > 0 && GEMINATE_BEFORE.includes(c) && !afterLongOrN(chars, i)) {
      sokuon.push(insertAt(chars, i, 'っ'));
    }

    const prev = chars[i - 1];
    const prevVowel = prev ? vowelOf(prev) : undefined;
    const isLong =
      prevVowel !== undefined &&
      ((c === 'う' && (prevVowel === 'o' || prevVowel === 'u')) ||
        (c === 'い' && prevVowel === 'e') ||
        ('あいうえお'.includes(c) && vowelOf(c) === prevVowel));
    if (isLong) longVowel.push(removeAt(chars, i));
    const vowel = vowelOf(c);
    const next = chars[i + 1];
    if (
      !'ゃゅょっん'.includes(c) &&
      next !== 'う' &&
      next !== 'い' &&
      !SMALL.includes(next ?? '')
    ) {
      if (vowel === 'o' || vowel === 'u') longVowel.push(insertAt(chars, i + 1, 'う'));
      if (vowel === 'e') longVowel.push(insertAt(chars, i + 1, 'い'));
    }

    const s = SMALL.indexOf(c);
    const l = LARGE.indexOf(c);
    if (s >= 0) small.push(replaceAt(chars, i, LARGE[s] as string));
    if (l >= 0 && i > 0 && I_ROW.includes(chars[i - 1] as string)) {
      small.push(replaceAt(chars, i, SMALL[l] as string));
    }
  });
  return { dakuten, sokuon, 'long-vowel': longVowel, 'small-kana': small };
}

/**
 * The first kanji read another way (another On/Kun reading of that same kanji):
 * - one kanji + kana ending (晴れ, 本, 上がる): the ending after each other reading;
 * - more kanji (茶色 ちゃいろ): when the reading starts with one of the kanji's readings (the longest
 *   that fits), that part is swapped for each other reading (さいろ).
 * KANJIDIC2 notation in, hiragana out.
 */
export function otherReadingVariants(
  form: string,
  reading: string,
  kanji: { char: string; on: string[]; kun: string[] } | undefined,
): string[] {
  if (!kanji || !form.startsWith(kanji.char)) return [];
  const stems = [
    ...new Set([
      ...kanji.on.map((r) => katakanaToHiragana(kanjidicReadingText(r))),
      // kun "は.れる": the part before the dot is what the kanji itself reads
      ...kanji.kun.map((r) => r.replace(/^-|-$/g, '').split('.')[0] as string),
    ]),
  ].filter(Boolean);
  const ending = form.slice(kanji.char.length);
  let stem: string;
  let tail: string;
  if (!/[㐀-鿿々]/u.test(ending)) {
    if (!reading.endsWith(ending)) return [];
    stem = reading.slice(0, reading.length - ending.length);
    tail = ending;
  } else {
    const fit = stems
      .filter((s) => reading.startsWith(s) && s.length < reading.length)
      .sort((a, b) => b.length - a.length)[0];
    if (!fit) return [];
    stem = fit;
    tail = reading.slice(fit.length);
  }
  return stems.filter((s) => s !== stem).map((s) => s + tail);
}

/** Kanji forms with one kanji replaced (表記). */
export function writingVariants(form: string, replacements: (char: string) => string[]): string[] {
  const chars = [...form];
  const out: string[] = [];
  chars.forEach((c, i) => {
    for (const r of replacements(c)) if (r !== c) out.push(replaceAt(chars, i, r));
  });
  return out;
}

/** Kana shapes no Japanese word has: っ/ん/small kana first, っ before a voiced sound, a vowel or at the end. */
const IMPOSSIBLE =
  /^[っんゃゅょー]|っ([がぎぐげござじずぜぞだぢづでどばびぶべぼあいうえおんー]|$)/u;

/**
 * Picks `count` options, one rule at a time in a shuffled order so the wrong answers vary in kind.
 * `exclude` holds valid answers / real words; duplicates and impossible kana starts are dropped.
 */
export function pickDistractors(
  groups: string[][],
  exclude: (option: string) => boolean,
  count: number,
  random: () => number,
): string[] | null {
  const pools = shuffle(
    groups.map((g) => shuffle([...new Set(g)], random)),
    random,
  ).filter((p) => p.length > 0);
  const chosen: string[] = [];
  const ok = (o: string) => !chosen.includes(o) && !IMPOSSIBLE.test(o) && !exclude(o);
  while (chosen.length < count && pools.some((p) => p.length > 0)) {
    for (const pool of pools) {
      while (pool.length > 0) {
        const o = pool.shift() as string;
        if (ok(o)) {
          chosen.push(o);
          break;
        }
      }
      if (chosen.length >= count) break;
    }
  }
  return chosen.length === count ? chosen : null;
}

export interface KanjiShape {
  char: string;
  components: string[];
  strokeCount: number | null;
}

/**
 * Kanji that look like `target`: share at least half of their KRADFILE components (Jaccard ≥ 0.5)
 * and have a similar stroke count (±3). Most similar first.
 */
export function lookalikeKanji(target: KanjiShape, pool: KanjiShape[], limit = 8): string[] {
  const own = new Set(target.components);
  if (own.size === 0) return [];
  return pool
    .filter((k) => k.char !== target.char)
    .filter(
      (k) =>
        target.strokeCount === null ||
        k.strokeCount === null ||
        Math.abs(k.strokeCount - target.strokeCount) <= 3,
    )
    .map((k) => {
      const shared = k.components.filter((c) => own.has(c)).length;
      const union = new Set([...own, ...k.components]).size;
      return { char: k.char, score: union === 0 ? 0 : shared / union };
    })
    .filter((k) => k.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((k) => k.char);
}

export function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

/** Small deterministic PRNG (mulberry32) – tests and reproducible papers. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
