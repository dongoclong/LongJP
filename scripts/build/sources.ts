/** Readers for the downloaded sources in .cache/sources (formats of scriptin/jmdict-simplified + Unihan). */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { sourcesDir } from '../lib/paths';

function readZipEntries(file: string, filter: (name: string) => boolean): Record<string, string> {
  const full = path.join(sourcesDir, file);
  const entries = unzipSync(readFileSync(full), { filter: (f) => filter(f.name) });
  return Object.fromEntries(Object.entries(entries).map(([name, data]) => [name, strFromU8(data)]));
}

function readSingleJson<T>(file: string): T {
  const entries = Object.values(readZipEntries(file, (n) => n.endsWith('.json')));
  if (entries.length !== 1 || !entries[0])
    throw new Error(`${file}: expected exactly one JSON file`);
  return JSON.parse(entries[0]) as T;
}

// --- JMdict ------------------------------------------------------------------------------------

interface JmdictRaw {
  version: string;
  dictDate: string;
  words: {
    id: string;
    kanji: { common: boolean; text: string; tags: string[] }[];
    kana: { common: boolean; text: string; tags: string[]; appliesToKanji: string[] }[];
    sense: { partOfSpeech: string[]; gloss: { lang: string; text: string }[] }[];
  }[];
}

export interface JmdictWord {
  entSeq: number;
  /** `tags`: JMdict form/reading info (ateji, gikun…) – used by rule matching (rule-match.ts). */
  kanji: { text: string; common: boolean; tags?: string[] }[];
  kana: { text: string; common: boolean; appliesToKanji: string[]; tags?: string[] }[];
  senses: { pos: string[]; glosses: string[] }[];
  common: boolean;
}

export function loadJmdict(): { version: string; dictDate: string; words: JmdictWord[] } {
  const raw = readSingleJson<JmdictRaw>('jmdict-eng.json.zip');
  const words = raw.words.map((w) => ({
    entSeq: Number(w.id),
    kanji: w.kanji.map((k) => ({ text: k.text, common: k.common, tags: k.tags })),
    kana: w.kana.map((k) => ({
      text: k.text,
      common: k.common,
      appliesToKanji: k.appliesToKanji,
      tags: k.tags,
    })),
    senses: w.sense.map((s) => ({
      pos: s.partOfSpeech,
      glosses: s.gloss.filter((g) => g.lang === 'eng').map((g) => g.text),
    })),
    common: w.kanji.some((k) => k.common) || w.kana.some((k) => k.common),
  }));
  words.sort((a, b) => a.entSeq - b.entSeq);
  return { version: raw.version, dictDate: raw.dictDate, words };
}

// --- KANJIDIC2 ---------------------------------------------------------------------------------

interface KanjidicRaw {
  version: string;
  dictDate: string;
  databaseVersion: string;
  characters: {
    literal: string;
    misc: { strokeCounts: number[]; frequency: number | null };
    readingMeaning: {
      groups: {
        readings: { type: string; value: string }[];
        meanings: { lang: string; value: string }[];
      }[];
    } | null;
  }[];
}

export interface KanjidicChar {
  char: string;
  on: string[];
  kun: string[];
  meaningsEn: string[];
  /** KANJIDIC2 `vietnam` readings – last-resort Hán Việt (includes Nôm readings). */
  vietnam: string[];
  strokeCount: number | null;
  frequency: number | null;
}

export function loadKanjidic(): {
  version: string;
  dictDate: string;
  chars: Map<string, KanjidicChar>;
} {
  const raw = readSingleJson<KanjidicRaw>('kanjidic2-en.json.zip');
  const chars = new Map<string, KanjidicChar>();
  for (const c of raw.characters) {
    const groups = c.readingMeaning?.groups ?? [];
    const readings = groups.flatMap((g) => g.readings);
    chars.set(c.literal, {
      char: c.literal,
      on: readings.filter((r) => r.type === 'ja_on').map((r) => r.value),
      kun: readings.filter((r) => r.type === 'ja_kun').map((r) => r.value),
      vietnam: readings.filter((r) => r.type === 'vietnam').map((r) => r.value),
      meaningsEn: groups.flatMap((g) =>
        g.meanings.filter((m) => m.lang === 'en').map((m) => m.value),
      ),
      strokeCount: c.misc.strokeCounts[0] ?? null,
      frequency: c.misc.frequency,
    });
  }
  return { version: raw.databaseVersion, dictDate: raw.dictDate, chars };
}

// --- KRADFILE ----------------------------------------------------------------------------------

export function loadKradfile(): Map<string, string[]> {
  const raw = readSingleJson<{ kanji: Record<string, string[]> }>('kradfile.json.zip');
  return new Map(Object.entries(raw.kanji));
}

// --- Unihan ------------------------------------------------------------------------------------

export interface UnihanData {
  /** kVietnamese readings by character. */
  vietnamese: Map<string, string[]>;
  /** Variant characters by character, in priority order (traditional, semantic, Z). */
  variants: Map<string, string[]>;
}

const fromCodePointToken = (token: string) =>
  String.fromCodePoint(Number.parseInt(token.replace(/^U\+/, '').split('<')[0] ?? '', 16));

export function loadUnihan(): UnihanData {
  const files = readZipEntries(
    'Unihan.zip',
    (n) => n === 'Unihan_Readings.txt' || n === 'Unihan_Variants.txt',
  );
  const vietnamese = new Map<string, string[]>();
  for (const line of (files['Unihan_Readings.txt'] ?? '').split('\n')) {
    const [cp, field, value] = line.split('\t');
    if (field !== 'kVietnamese' || !cp || !value) continue;
    vietnamese.set(fromCodePointToken(cp), value.trim().split(/\s+/));
  }
  const order = ['kTraditionalVariant', 'kSemanticVariant', 'kZVariant'];
  const byField = new Map<string, Map<string, string[]>>(order.map((f) => [f, new Map()]));
  for (const line of (files['Unihan_Variants.txt'] ?? '').split('\n')) {
    const [cp, field, value] = line.split('\t');
    const map = field ? byField.get(field) : undefined;
    if (!map || !cp || !value) continue;
    map.set(fromCodePointToken(cp), value.trim().split(/\s+/).map(fromCodePointToken));
  }
  const variants = new Map<string, string[]>();
  const add = (char: string, list: string[]) => {
    const existing = variants.get(char) ?? [];
    variants.set(char, [...existing, ...list.filter((v) => v !== char && !existing.includes(v))]);
  };
  for (const field of order) {
    for (const [char, list] of byField.get(field) ?? []) add(char, list);
  }
  // Unihan often records a variant pair in one direction only (氣 → 気), so also look backwards,
  // after every forward link.
  for (const field of order) {
    for (const [char, list] of byField.get(field) ?? []) for (const v of list) add(v, [char]);
  }
  return { vietnamese, variants };
}
