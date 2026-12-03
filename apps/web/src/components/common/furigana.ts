/**
 * Split a word into ruby segments: kana shared at the start/end of form and reading stays plain,
 * the rest gets the reading on top (晴れ/はれ → 晴(は) れ). Kanji in the middle with kana between
 * them keep one ruby over the whole middle – never guess where a reading splits.
 */
import { toHiragana } from 'wanakana';

export interface RubySegment {
  text: string;
  reading?: string;
}

const isKana = (ch: string) => /[\p{Script=Hiragana}\p{Script=Katakana}ー]/u.test(ch);
const same = (a: string, b: string) => toHiragana(a) === toHiragana(b);

export function rubySegments(form: string, reading: string): RubySegment[] {
  if (!reading || same(form, reading)) return [{ text: form }];
  const f = [...form];
  const r = [...reading];
  let start = 0;
  while (
    start < f.length &&
    start < r.length &&
    isKana(f[start] ?? '') &&
    same(f[start] ?? '', r[start] ?? '')
  ) {
    start++;
  }
  let end = 0;
  while (
    end < f.length - start &&
    end < r.length - start &&
    isKana(f[f.length - 1 - end] ?? '') &&
    same(f[f.length - 1 - end] ?? '', r[r.length - 1 - end] ?? '')
  ) {
    end++;
  }
  const middle = f.slice(start, f.length - end).join('');
  const middleReading = r.slice(start, r.length - end).join('');
  if (!middle || !middleReading) return [{ text: form }];
  const out: RubySegment[] = [];
  if (start > 0) out.push({ text: f.slice(0, start).join('') });
  out.push({ text: middle, reading: middleReading });
  if (end > 0) out.push({ text: f.slice(f.length - end).join('') });
  return out;
}
