/**
 * "Almost right" kana answers – specs.md S4.3. Both strings are already normalized hiragana.
 * Rows are tried in table order; the first that matches wins. typo-kana is decided by the caller
 * because it depends on the dictionary (a 1-character slip that spells another word is wrong).
 */
import type { ErrorType } from '../constants';
import { levenshtein } from './distance';
import { vowelOf } from './normalize';

const DAKUTEN = '゙';
const HANDAKUTEN = '゚';

const marks = (c: string) => c.normalize('NFD');
const stripMarks = (s: string, which: RegExp) =>
  s.normalize('NFD').replace(which, '').normalize('NFC');

/** Positions where expected and given differ only in the given mark (same length assumed). */
function markDifference(expected: string, given: string, mark: string) {
  const x = [...expected];
  const y = [...given];
  let missing = 0;
  let extra = 0;
  x.forEach((e, i) => {
    const g = y[i] as string;
    if (e === g) return;
    const eHas = marks(e).includes(mark);
    const gHas = marks(g).includes(mark);
    if (eHas && !gHas) missing++;
    else if (gHas && !eHas) extra++;
  });
  return { missing, extra };
}

function dakuten(expected: string, given: string): ErrorType | null {
  if (stripMarks(expected, /゙/g) !== stripMarks(given, /゙/g)) return null;
  const { missing, extra } = markDifference(expected, given, DAKUTEN);
  if (missing > 0 && extra === 0) return 'missing-dakuten';
  if (extra > 0 && missing === 0) return 'extra-dakuten';
  return null;
}

function handakuten(expected: string, given: string): ErrorType | null {
  if (stripMarks(expected, /[゙゚]/g) !== stripMarks(given, /[゙゚]/g)) return null;
  const x = [...expected];
  const y = [...given];
  const diffs = x.map((e, i) => [e, y[i] as string] as const).filter(([e, g]) => e !== g);
  // every difference is ぱ-row in expected vs plain は-row in given
  const ok = diffs.every(
    ([e, g]) =>
      marks(e).includes(HANDAKUTEN) && !marks(g).includes(HANDAKUTEN) && marks(g).length === 1,
  );
  return diffs.length > 0 && ok ? 'missing-handakuten' : null;
}

const count = (s: string, c: string) => [...s].filter((x) => x === c).length;

function sokuon(expected: string, given: string): ErrorType | null {
  if (expected.replaceAll('っ', '') !== given.replaceAll('っ', '')) return null;
  const e = count(expected, 'っ');
  const g = count(given, 'っ');
  if (g < e) return 'missing-sokuon';
  if (g > e) return 'extra-sokuon';
  return null;
}

/** Drops long-vowel marks: う after o/u, い after e, a repeated vowel, ー. */
export function collapseLongVowels(kana: string): string {
  let out = '';
  let prevVowel: string | undefined;
  for (const c of kana) {
    const vowel = vowelOf(c);
    const isPlainVowel = 'あいうえお'.includes(c);
    const long =
      c === 'ー' ||
      (isPlainVowel &&
        prevVowel !== undefined &&
        (vowel === prevVowel ||
          (c === 'う' && (prevVowel === 'o' || prevVowel === 'u')) ||
          (c === 'い' && prevVowel === 'e')));
    if (long) continue;
    out += c;
    // っ and ん carry no vowel; small ゃゅょ replace the vowel of the kana before them
    prevVowel = c === 'っ' || c === 'ん' ? undefined : (vowel ?? prevVowel);
  }
  return out;
}

function longVowel(expected: string, given: string): ErrorType | null {
  return collapseLongVowels(expected) === collapseLongVowels(given) ? 'long-vowel' : null;
}

const SMALL_TO_LARGE: Record<string, string> = {
  ゃ: 'や',
  ゅ: 'ゆ',
  ょ: 'よ',
  ぁ: 'あ',
  ぃ: 'い',
  ぅ: 'う',
  ぇ: 'え',
  ぉ: 'お',
  っ: 'つ',
};
const enlarge = (s: string) => [...s].map((c) => SMALL_TO_LARGE[c] ?? c).join('');

function smallKana(expected: string, given: string): ErrorType | null {
  return enlarge(expected) === enlarge(given) ? 'small-kana' : null;
}

const RULES = [dakuten, handakuten, sokuon, longVowel, smallKana];

/**
 * Near-miss category of `given` against one expected answer, or 'typo' for a 1-character slip,
 * or null. Only considered when the lengths differ by at most 1.
 */
export function kanaNearMiss(expected: string, given: string): ErrorType | 'typo' | null {
  if (expected === given) return null;
  if (Math.abs([...expected].length - [...given].length) > 1) return null;
  for (const rule of RULES) {
    const hit = rule(expected, given);
    if (hit) return hit;
  }
  return levenshtein(expected, given) === 1 ? 'typo' : null;
}
