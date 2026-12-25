/**
 * Tokenizer (architecture.md §7): kuromoji (IPADIC) on the server, built once (loading the
 * dictionary takes a few seconds) and reused. Mining text is split on this machine only (S11).
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { katakanaToHiragana } from '@nihongo/shared';
import kuromoji from 'kuromoji';

export interface Token {
  surface: string;
  /** Dictionary form (食べた → 食べる); the surface when kuromoji has none. */
  basic: string;
  /** Reading of the surface, hiragana ('' when unknown). */
  reading: string;
  /**
   * How the surface sounds, hiragana with long vowels as ー (は the particle → わ, 東京 → とーきょー);
   * '' when unknown. For comparing what was said, not for showing.
   */
  sound: string;
  /** Reading of the dictionary form when it differs only in the inflected ending ('' if unknown). */
  basicReading: string;
  pos: string;
  posDetail: string;
  /** Code-unit offset in the text. */
  start: number;
  /** A word worth learning (S16): content parts of speech, not particles, numbers, suffixes… */
  content: boolean;
}

export interface Tokenizer {
  tokenize(text: string): Token[];
  /** Reading of a whole text in hiragana (for dictation / phrase grading later). */
  reading(text: string): string;
}

const CONTENT_POS = new Set(['名詞', '動詞', '形容詞', '副詞', '連体詞', '接続詞', '感動詞']);
const NOT_CONTENT_DETAIL = new Set(['数', '非自立', '接尾', '特殊']);

const hira = (s: string | undefined) => (s && s !== '*' ? katakanaToHiragana(s) : '');

/** Reading of the dictionary form: the surface reading with its inflected tail replaced. */
function basicReadingOf(surface: string, basic: string, reading: string): string {
  if (!reading) return '';
  if (surface === basic) return reading;
  // common prefix of surface and basic is the unchanged stem (食べ|た → 食べ|る)
  let i = 0;
  while (i < surface.length && i < basic.length && surface[i] === basic[i]) i++;
  const surfaceTail = hira(surface.slice(i));
  if (!reading.endsWith(surfaceTail)) return '';
  return reading.slice(0, reading.length - surfaceTail.length) + hira(basic.slice(i));
}

function wrap(t: kuromoji.Tokenizer<kuromoji.IpadicFeatures>): Tokenizer {
  return {
    tokenize(text) {
      return t.tokenize(text).map((k) => {
        const basic = k.basic_form && k.basic_form !== '*' ? k.basic_form : k.surface_form;
        const reading = hira(k.reading);
        return {
          surface: k.surface_form,
          basic,
          reading,
          sound: hira(k.pronunciation) || reading,
          basicReading: basicReadingOf(k.surface_form, basic, reading),
          pos: k.pos,
          posDetail: k.pos_detail_1,
          start: k.word_position - 1,
          content: CONTENT_POS.has(k.pos) && !NOT_CONTENT_DETAIL.has(k.pos_detail_1),
        };
      });
    },
    reading(text) {
      return t
        .tokenize(text)
        .map((k) => hira(k.reading) || k.surface_form)
        .join('');
    },
  };
}

let shared: Promise<Tokenizer> | null = null;

/** The one tokenizer of the process (built on first use). */
export function getTokenizer(): Promise<Tokenizer> {
  if (!shared) {
    const dicPath = path.join(
      path.dirname(createRequire(import.meta.url).resolve('kuromoji/package.json')),
      'dict',
    );
    shared = new Promise((resolve, reject) => {
      kuromoji.builder({ dicPath }).build((err, t) => (err ? reject(err) : resolve(wrap(t))));
    });
    shared.catch(() => {
      shared = null; // try again next time
    });
  }
  return shared;
}
