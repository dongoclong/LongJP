/**
 * Tatoeba example sentences (specs.md S10.2, ADR 010).
 * jpn_indices links each Japanese sentence to its JMdict headwords ("B-lines" of the Tanaka corpus):
 *   headword(reading)(#ent_seq)[sense]{form in sentence}~
 * Every decoration is optional; "~" marks a checked good example. Sentences are not learnable items.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import Bunzip from 'seek-bzip';
import { sourcesDir } from '../lib/paths';

export interface IndexToken {
  headword: string;
  reading?: string;
  entSeq?: number;
  surface: string;
  checked: boolean;
}

/** Parses one token of a B-line; null when it has no headword. */
export function parseIndexToken(token: string): IndexToken | null {
  const m = /^([^([{~]+)(.*)$/u.exec(token);
  if (!m?.[1]) return null;
  const headword = m[1];
  let rest = m[2] ?? '';
  const result: IndexToken = { headword, surface: headword, checked: false };
  while (rest.length > 0) {
    const group = /^(\(([^)]*)\)|\[([^\]]*)\]|\{([^}]*)\}|~)/u.exec(rest);
    if (!group) return null;
    if (group[2] !== undefined) {
      if (group[2].startsWith('#')) result.entSeq = Number(group[2].slice(1));
      else result.reading = group[2];
    } else if (group[4] !== undefined) {
      result.surface = group[4];
    } else if (group[1] === '~') {
      result.checked = true;
    }
    rest = rest.slice(group[1]?.length ?? 1);
  }
  return result;
}

/** One line of jpn_indices.csv: sentence id, meaning id, B-line. */
export function parseIndexLine(line: string): { sentenceId: number; tokens: IndexToken[] } | null {
  const [id, , bLine] = line.split('\t');
  if (!id || !bLine) return null;
  const tokens = bLine
    .split(' ')
    .map((t) => parseIndexToken(t.trim()))
    .filter((t): t is IndexToken => t !== null);
  return { sentenceId: Number(id), tokens };
}

export interface VocabForSentences {
  itemId: string;
  entSeq: number;
  /** The form the cards ask – must appear unchanged in the sentence. */
  form: string;
  forms: string[];
  readings: string[];
}

export interface SentenceLink {
  sentenceId: string;
  itemId: string;
  start: number;
  length: number;
  checked: boolean;
  rank: number;
}

export interface SentenceBuild {
  sentences: { itemId: string; ja: string }[];
  words: SentenceLink[];
  /** Vocab item IDs without any sentence. */
  vocabWithoutSentence: string[];
}

export const SENTENCE_LIMITS = { minChars: 6, maxChars: 40, perItem: 5 } as const;

const charLength = (s: string) => [...s].length;

/**
 * Links sentences to vocab items following specs.md S10.2: headword (+ reading / ent_seq when the
 * index gives them) identifies exactly one item, the form in the sentence equals the item's form and
 * occurs once, the sentence is 6–40 characters. Keeps up to 5 per item: checked, shorter, lower ID.
 */
export function linkSentences(
  vocab: VocabForSentences[],
  indexLines: Iterable<string>,
  sentenceText: ReadonlyMap<number, string>,
): SentenceBuild {
  const byHeadword = new Map<string, VocabForSentences[]>();
  for (const v of vocab) {
    const keys = new Set(v.forms.length > 0 ? v.forms : v.readings);
    keys.add(v.form);
    for (const key of keys) {
      const list = byHeadword.get(key) ?? [];
      list.push(v);
      byHeadword.set(key, list);
    }
  }

  const candidates = new Map<
    string,
    { id: number; text: string; start: number; checked: boolean }[]
  >();
  for (const line of indexLines) {
    const parsed = parseIndexLine(line);
    if (!parsed) continue;
    const text = sentenceText.get(parsed.sentenceId);
    if (!text) continue;
    const chars = charLength(text);
    if (chars < SENTENCE_LIMITS.minChars || chars > SENTENCE_LIMITS.maxChars) continue;
    const seen = new Set<string>();
    for (const token of parsed.tokens) {
      const matches = (byHeadword.get(token.headword) ?? []).filter(
        (v) =>
          (token.entSeq === undefined || token.entSeq === v.entSeq) &&
          (token.reading === undefined || v.readings.includes(token.reading)),
      );
      const item = matches.length === 1 ? matches[0] : undefined;
      if (!item || token.surface !== item.form || seen.has(item.itemId)) continue;
      const start = text.indexOf(item.form);
      if (start < 0 || text.indexOf(item.form, start + 1) >= 0) continue;
      seen.add(item.itemId);
      const list = candidates.get(item.itemId) ?? [];
      // a sentence can have several index lines (one per translation): keep it once, checked if any is
      const existing = list.find((c) => c.id === parsed.sentenceId);
      if (existing) existing.checked ||= token.checked;
      else list.push({ id: parsed.sentenceId, text, start, checked: token.checked });
      candidates.set(item.itemId, list);
    }
  }

  const words: SentenceLink[] = [];
  const sentences = new Map<string, string>();
  for (const v of vocab) {
    const list = (candidates.get(v.itemId) ?? [])
      .sort(
        (a, b) =>
          Number(b.checked) - Number(a.checked) ||
          charLength(a.text) - charLength(b.text) ||
          a.id - b.id,
      )
      .slice(0, SENTENCE_LIMITS.perItem);
    list.forEach((c, rank) => {
      const sentenceId = `s:tatoeba:${c.id}`;
      sentences.set(sentenceId, c.text);
      words.push({
        sentenceId,
        itemId: v.itemId,
        start: c.start,
        length: v.form.length,
        checked: c.checked,
        rank,
      });
    });
  }
  return {
    sentences: [...sentences.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([itemId, ja]) => ({ itemId, ja })),
    words,
    vocabWithoutSentence: vocab.filter((v) => !candidates.has(v.itemId)).map((v) => v.itemId),
  };
}

// --- reading the downloaded files ---------------------------------------------------------------

const decodeBz2 = (bytes: Uint8Array) => Bunzip.decode(bytes, undefined, true);

/** Returns the content of one file inside a (ustar) tar archive. */
export function readTarEntry(tar: Uint8Array, name: string): Uint8Array | null {
  const decoder = new TextDecoder();
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((b) => b === 0)) return null;
    const entryName = decoder.decode(header.subarray(0, 100)).replace(/\0.*$/s, '');
    const prefix = decoder.decode(header.subarray(345, 500)).replace(/\0.*$/s, '');
    const size = Number.parseInt(
      decoder.decode(header.subarray(124, 136)).replace(/\0.*$/s, '').trim() || '0',
      8,
    );
    const fullName = prefix ? `${prefix}/${entryName}` : entryName;
    const dataStart = offset + 512;
    if (path.posix.basename(fullName) === name) return tar.subarray(dataStart, dataStart + size);
    offset = dataStart + Math.ceil(size / 512) * 512;
  }
  return null;
}

export const TATOEBA_FILES = {
  indices: 'tatoeba/jpn_indices.tar.bz2',
  sentences: 'tatoeba/jpn_sentences.tsv.bz2',
  vieSentences: 'tatoeba/vie_sentences.tsv.bz2',
  jpnVieLinks: 'tatoeba/jpn-vie_links.tsv.bz2',
} as const;

/**
 * Vietnamese translations of Japanese sentences (jpn-vie links): jpn sentence id → texts, lowest
 * vie id first. null when the two files are not downloaded.
 */
export function loadTatoebaVie(): Map<number, string[]> | null {
  const sentencesFile = path.join(sourcesDir, TATOEBA_FILES.vieSentences);
  const linksFile = path.join(sourcesDir, TATOEBA_FILES.jpnVieLinks);
  if (!existsSync(sentencesFile) || !existsSync(linksFile)) return null;
  const vie = new Map<number, string>();
  for (const line of new TextDecoder().decode(decodeBz2(readFileSync(sentencesFile))).split('\n')) {
    const [id, lang, text] = line.split('\t');
    if (id && lang === 'vie' && text) vie.set(Number(id), text.trim());
  }
  const pairs: [number, number][] = [];
  for (const line of new TextDecoder().decode(decodeBz2(readFileSync(linksFile))).split('\n')) {
    const [jpn, vieId] = line.split('\t').map(Number);
    if (jpn && vieId && vie.has(vieId)) pairs.push([jpn, vieId]);
  }
  pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = new Map<number, string[]>();
  for (const [jpn, vieId] of pairs) {
    const list = out.get(jpn) ?? [];
    list.push(vie.get(vieId) as string);
    out.set(jpn, list);
  }
  return out;
}

/** Lines of jpn_indices.csv and the text of every Japanese sentence; null when not downloaded. */
export function loadTatoeba(): { indexLines: string[]; sentenceText: Map<number, string> } | null {
  const indicesFile = path.join(sourcesDir, TATOEBA_FILES.indices);
  const sentencesFile = path.join(sourcesDir, TATOEBA_FILES.sentences);
  if (!existsSync(indicesFile) || !existsSync(sentencesFile)) return null;

  const csv = readTarEntry(decodeBz2(readFileSync(indicesFile)), 'jpn_indices.csv');
  if (!csv) throw new Error(`${TATOEBA_FILES.indices}: jpn_indices.csv not found in the archive`);
  const indexLines = new TextDecoder().decode(csv).split('\n');

  const sentenceText = new Map<number, string>();
  for (const line of new TextDecoder().decode(decodeBz2(readFileSync(sentencesFile))).split('\n')) {
    const [id, lang, text] = line.split('\t');
    if (id && lang === 'jpn' && text) sentenceText.set(Number(id), text.trim());
  }
  return { indexLines, sentenceText };
}
