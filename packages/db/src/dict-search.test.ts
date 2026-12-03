import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { beforeAll, describe, expect, it } from 'vitest';
import { normalizeQuery, searchDictionary } from './dict-search';
import { contentSchemaSqlFile } from './paths';

// Words and readings come from content/_examples (CLAUDE.md: no invented Japanese data in fixtures).
// Entry numbers are synthetic test IDs, not real JMdict ent_seq values.
const FIXTURE = [
  { seq: 1, kanji: '学校', kana: 'がっこう' },
  { seq: 2, kanji: '晴れ', kana: 'はれ' },
  { seq: 3, kanji: '会議', kana: 'かいぎ' },
];

let sqlite: Database.Database;

beforeAll(() => {
  sqlite = new Database(':memory:');
  sqlite.exec(readFileSync(contentSchemaSqlFile, 'utf8'));
  const form = sqlite.prepare(
    'insert into dict_forms (ent_seq, text, kind, common) values (?, ?, ?, 1)',
  );
  const fts = sqlite.prepare('insert into dict_fts (text, ent_seq) values (?, ?)');
  for (const f of FIXTURE) {
    form.run(f.seq, f.kanji, 'kanji');
    form.run(f.seq, f.kana, 'kana');
    fts.run(`${f.kanji} ${f.kana}`, f.seq);
  }
});

describe('searchDictionary', () => {
  it('1 character: finds words starting with that kanji (dict_forms prefix)', () => {
    expect(searchDictionary(sqlite, '晴')).toEqual([{ entSeq: 2, match: 'prefix' }]);
  });

  it('2 characters: exact form match', () => {
    expect(searchDictionary(sqlite, '学校')[0]).toEqual({ entSeq: 1, match: 'exact' });
  });

  it('romaji is converted to kana', () => {
    expect(searchDictionary(sqlite, 'gakkou')[0]).toEqual({ entSeq: 1, match: 'exact' });
    expect(searchDictionary(sqlite, 'kaigi')[0]).toEqual({ entSeq: 3, match: 'exact' });
  });

  it('3+ characters: trigram FTS finds substrings', () => {
    expect(searchDictionary(sqlite, 'っこう')).toEqual([{ entSeq: 1, match: 'fts' }]);
  });

  it('returns nothing for an empty query', () => {
    expect(searchDictionary(sqlite, '  ')).toEqual([]);
  });
});

describe('normalizeQuery', () => {
  it('keeps English words that are not complete romaji', () => {
    expect(normalizeQuery('student')).toEqual(['student']);
  });

  it('adds hiragana and katakana variants for romaji', () => {
    expect(normalizeQuery('kaigi')).toEqual(['かいぎ', 'カイギ', 'kaigi']);
  });
});
