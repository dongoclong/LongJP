import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { migrateUserDb, openUserDb } from './client';
import { contentSchemaSqlFile } from './paths';

const tableNames = (sqlite: Database.Database) =>
  (
    sqlite
      .prepare(
        "select name from sqlite_master where type = 'table' and name not glob '__*' and name not glob 'sqlite_*' order by name",
      )
      .all() as { name: string }[]
  ).map((r) => r.name);

describe('user.db migrations', () => {
  it('create every table from architecture.md §4.5 and are idempotent', () => {
    const { db, sqlite } = openUserDb(':memory:');
    migrateUserDb(db);
    migrateUserDb(db);
    expect(tableNames(sqlite)).toEqual(
      [
        'ai_usage',
        'bot_sessions',
        'cards',
        'culture_reads',
        'exercise_attempts',
        'exercise_cards',
        'item_progress',
        'mining_entries',
        'notifications',
        'read_aloud_attempts',
        'reading_attempts',
        'reading_cards',
        'real_talk_logs',
        'review_logs',
        'settings',
        'shadowing_logs',
        'speaking_sessions',
        'streak',
        'test_answers',
        'tests',
        'user_items',
      ].sort(),
    );
    sqlite.close();
  });
});

describe('content-sql/schema.sql', () => {
  it('creates the content tables and a trigram FTS index on an empty database', () => {
    const sqlite = new Database(':memory:');
    sqlite.exec(readFileSync(contentSchemaSqlFile, 'utf8'));
    const names = tableNames(sqlite);
    for (const t of [
      'items',
      'kanji',
      'vocab',
      'dict_entries',
      'dict_forms',
      'syllabus',
      'item_links',
      'dict_fts',
    ]) {
      expect(names).toContain(t);
    }
    sqlite.prepare('insert into dict_fts (text, ent_seq) values (?, ?)').run('学校教育', 1);
    const hit = sqlite.prepare("select ent_seq from dict_fts where dict_fts match '学校教'").get();
    expect(hit).toEqual({ ent_seq: 1 });
    sqlite.close();
  });
});
