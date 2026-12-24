/** Answer normalization – specs.md S4.1. Applied to both the given answer and every expected one. */
import { isRomaji, toKana } from 'wanakana';

const PUNCTUATION = /[。、．，！？!?.,「」『』()（）"'“”‘’〝〟＂]/g;
const WHITESPACE = /\s+/g;

/** Steps 1–3: NFKC, trim, drop punctuation; Japanese drops inner whitespace. */
export function normalizeJa(text: string): string {
  return text.normalize('NFKC').replace(PUNCTUATION, '').replace(WHITESPACE, '');
}

/** Katakana → hiragana, keeping ー (step 4). */
export function katakanaToHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/** Step 4 for `kana` inputs: romaji → kana (final n → ん), katakana → hiragana. */
export function normalizeKana(text: string): string {
  const ja = normalizeJa(text);
  // Upper-case romaji becomes katakana in wanakana, which then folds to hiragana.
  return katakanaToHiragana(/[a-zA-Z]/.test(ja) ? toKana(ja) : ja);
}

/** `ime` inputs: as typed, but a pure-romaji answer (IME off) is read as kana. */
export function normalizeIme(text: string): string {
  const ja = normalizeJa(text);
  return ja !== '' && isRomaji(ja) ? katakanaToHiragana(toKana(ja)) : ja;
}

/** Step 5: lower case, no diacritics at all (tones and ă/â/ê/ô/ơ/ư; đ → d), single spaces. */
export function normalizeVi(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(PUNCTUATION, ' ')
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(WHITESPACE, ' ')
    .trim();
}

/** Notes for the reader, not part of the answer: "nóng (thời tiết)", "… nào đó". */
const VI_NOTE = /\([^)]*\)|（[^）]*）/g;
/** "a/b" written as one word: "anh/chị" is "anh" or "chị". */
const VI_CHOICE = /([^\s/]+(?:\/[^\s/]+)+)/;
/**
 * Words a noun often starts with that nobody has to type: "(con) mèo", "(màu) đỏ". "cái" stays in
 * "cái này" / "cái kia": these are これ / あれ, not この / あの. Matched with diacritics, so that
 * "còn lại" keeps its "còn".
 */
const VI_LEAD = /^(?:con|chiếc|sự|màu|cuộc|cái(?! (?:này|đó|kia|ấy|nào)(?: |$)))\s+(?=\S)/;

/** Every way of typing one Vietnamese meaning that counts as that meaning (S4.5), normalized. */
export function viForms(text: string): string[] {
  const raw = text.normalize('NFC').toLowerCase().replace(/…/g, ' ');
  const forms = new Set<string>();
  const add = (s: string): void => {
    const clean = s.replace(WHITESPACE, ' ').trim();
    const choice = VI_CHOICE.exec(clean);
    if (choice) {
      for (const one of (choice[1] as string).split('/')) add(clean.replace(VI_CHOICE, one));
      return;
    }
    for (const form of [clean, clean.replace(VI_LEAD, '')]) {
      const n = normalizeVi(form);
      if (n) forms.add(n);
    }
  };
  add(raw);
  add(raw.replace(VI_NOTE, ' '));
  return [...forms];
}

const VOWEL_KANA: Record<string, string> = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' };
const KANA_VOWEL: Record<string, string> = {};
for (const [vowel, chars] of Object.entries({
  a: 'あかさたなはまやらわがざだばぱぁゃゎ',
  i: 'いきしちにひみりぎじぢびぴぃ',
  u: 'うくすつぬふむゆるぐずづぶぷぅゅゔ',
  e: 'えけせてねへめれげぜでべぺぇ',
  o: 'おこそとのほもよろをごぞどぼぽぉょ',
})) {
  for (const c of chars) KANA_VOWEL[c] = vowel;
}

/** Vowel a hiragana character ends in (small ゃゅょ give the vowel of the combined sound). */
export const vowelOf = (c: string): string | undefined => KANA_VOWEL[c];

/** ー replaced by the vowel of the character before it (こーひー → こおひい). */
export function expandChoon(kana: string): string {
  let out = '';
  for (const c of kana) {
    const prev = out.at(-1);
    const vowel = c === 'ー' && prev ? vowelOf(prev) : undefined;
    out += vowel ? (VOWEL_KANA[vowel] ?? c) : c;
  }
  return out;
}

/** Comparison forms of a kana string: as is, and with ー expanded (S4.1 step 4). */
export const kanaVariants = (kana: string): string[] => [...new Set([kana, expandChoon(kana)])];
