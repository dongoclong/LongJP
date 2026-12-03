/**
 * Dictionary lookup on content.db (architecture.md §4.4, R4). FTS5's default tokenizer cannot split
 * Japanese, so: 1–2 character queries use dict_forms (exact, then prefix); ≥ 3 characters also use
 * the trigram FTS index. Romaji is converted to kana first.
 */
import type Database from 'better-sqlite3';
import { isRomaji, toHiragana, toKatakana } from 'wanakana';

export interface DictHit {
  entSeq: number;
  /** exact form match, prefix match, or FTS (substring / gloss) match. */
  match: 'exact' | 'prefix' | 'fts';
}

export function normalizeQuery(query: string): string[] {
  const q = query.normalize('NFKC').trim();
  if (!q) return [];
  if (/^[a-z' -]+$/i.test(q) && isRomaji(q)) {
    const hira = toHiragana(q.toLowerCase());
    // Only treat it as romaji when it converts completely (otherwise it is an English word).
    if (!/[a-z]/i.test(hira)) return [hira, toKatakana(hira), q];
  }
  return [q];
}

export function searchDictionary(sqlite: Database.Database, query: string, limit = 20): DictHit[] {
  const variants = normalizeQuery(query);
  const hits = new Map<number, DictHit>();
  const add = (rows: { ent_seq: number }[], match: DictHit['match']) => {
    for (const r of rows)
      if (!hits.has(r.ent_seq) && hits.size < limit)
        hits.set(r.ent_seq, { entSeq: r.ent_seq, match });
  };

  const exact = sqlite.prepare(
    'select ent_seq from dict_forms where text = ? group by ent_seq order by max(common) desc, ent_seq limit ?',
  );
  const prefix = sqlite.prepare(
    "select ent_seq from dict_forms where text like ? escape '!' group by ent_seq order by max(common) desc, min(length(text)), ent_seq limit ?",
  );
  const fts = sqlite.prepare(
    'select ent_seq from dict_fts where dict_fts match ? order by rank, ent_seq limit ?',
  );

  for (const v of variants) add(exact.all(v, limit) as { ent_seq: number }[], 'exact');
  for (const v of variants) {
    const like = `${v.replace(/[!%_]/g, '!$&')}%`;
    add(prefix.all(like, limit) as { ent_seq: number }[], 'prefix');
  }
  for (const v of variants) {
    if ([...v].length < 3) continue; // trigram needs at least 3 characters
    add(fts.all(`"${v.replace(/"/g, '""')}"`, limit) as { ent_seq: number }[], 'fts');
  }
  return [...hits.values()];
}
