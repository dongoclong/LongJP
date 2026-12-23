/**
 * Batches of Vietnamese meaning drafts (specs.md S16 phần 2): which words still need one, a rough
 * token estimate, and appending drafts to content/overrides/meanings-vi/<level>.yaml as
 * `source: ai-draft`, `reviewed: false` – only Long turns them into reviewed meanings.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Document, isSeq, parse, parseDocument, YAMLSeq } from 'yaml';

export interface MeaningCandidate {
  form: string;
  reading: string;
  /** JMdict glosses – the only meaning source the AI translates from. */
  meaningsEn: string[];
  pos: string[];
}

export interface MeaningDraft {
  form: string;
  reading: string;
  meaningsVi: string[];
}

export const wordKey = (form: string, reading: string) => `${form}|${reading}`;
export const BATCH_SIZE = 40;
export const MAX_MEANINGS = 3;

/** form|reading of every entry already in content/overrides/meanings-vi (draft or reviewed). */
export function existingKeys(dir: string): Set<string> {
  const keys = new Set<string>();
  if (!existsSync(dir)) return keys;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.yaml')) continue;
    const list = parse(readFileSync(path.join(dir, name), 'utf8')) as unknown;
    if (!Array.isArray(list)) continue;
    for (const e of list as { form?: unknown; reading?: unknown }[]) {
      if (typeof e?.form === 'string' && typeof e.reading === 'string') {
        keys.add(wordKey(e.form, e.reading));
      }
    }
  }
  return keys;
}

/** Words without a draft yet, in course order, at most `limit`. */
export function pickCandidates(
  rows: MeaningCandidate[],
  existing: Set<string>,
  limit: number,
): MeaningCandidate[] {
  const seen = new Set(existing);
  const out: MeaningCandidate[] = [];
  for (const r of rows) {
    if (out.length >= limit) break;
    const key = wordKey(r.form, r.reading);
    if (seen.has(key) || r.meaningsEn.length === 0) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

export const SYSTEM_PROMPT = [
  'You translate Japanese dictionary entries into Vietnamese for a Vietnamese learner of Japanese',
  '(JLPT N5–N3). For each word you get the word, its reading, its part of speech and its English',
  'glosses from JMdict. Give 1–3 short Vietnamese meanings (a few words each, most common first),',
  'based only on the English glosses – do not add senses that are not in them, no explanations,',
  'no Japanese, no Hán Việt. Answer for every numbered word with the same number.',
].join(' ');

export function batchPrompt(words: MeaningCandidate[]): string {
  return words
    .map(
      (w, i) =>
        `${i + 1}. ${w.form} [${w.reading}] (${w.pos.join(', ') || '-'}): ${w.meaningsEn.join(' / ')}`,
    )
    .join('\n');
}

/** Rough count (≈ 3 characters per token) – printed before anything is sent. */
export function estimateTokens(words: MeaningCandidate[], batchSize = BATCH_SIZE) {
  const requests = Math.ceil(words.length / batchSize);
  let inputChars = 0;
  for (let i = 0; i < words.length; i += batchSize) {
    inputChars += SYSTEM_PROMPT.length + batchPrompt(words.slice(i, i + batchSize)).length;
  }
  return {
    requests,
    inputTokens: Math.ceil(inputChars / 3),
    outputTokens: words.length * 25 + requests * 20,
  };
}

/** Cleans one AI answer: trimmed, non-empty, unique, at most MAX_MEANINGS. */
export function cleanMeanings(list: string[]): string[] {
  return [...new Set(list.map((m) => m.trim()).filter(Boolean))].slice(0, MAX_MEANINGS);
}

const HEADER = [
  ' Nghĩa tiếng Việt NHÁP do AI dịch từ nghĩa tiếng Anh JMdict (scripts/draft-vi-meanings.ts).',
  ' Duyệt ở màn "Duyệt nghĩa" của app (Enter = chấp nhận) – chỉ mục reviewed: true mới vào build.',
].join('\n');

/** Appends drafts to a YAML list, keeping what is already there (comments included). */
export function appendDrafts(file: string, drafts: MeaningDraft[]): void {
  if (drafts.length === 0) return;
  const exists = existsSync(file);
  const doc: Document = exists ? parseDocument(readFileSync(file, 'utf8')) : new Document();
  if (!exists) doc.commentBefore = HEADER;
  const seq = isSeq(doc.contents) ? doc.contents : new YAMLSeq();
  doc.contents = seq;
  seq.flow = false;
  for (const d of drafts) {
    const node = doc.createNode({
      form: d.form,
      reading: d.reading,
      meaningsVi: d.meaningsVi,
      source: 'ai-draft',
      reviewed: false,
    });
    const list = node.get('meaningsVi', true);
    if (isSeq(list)) list.flow = true;
    if (seq.items.length > 0) node.spaceBefore = true;
    seq.items.push(node);
  }
  // the first draft of a fresh clone: content/overrides/meanings-vi/ does not exist yet
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, doc.toString({ lineWidth: 0 }), 'utf8');
}
