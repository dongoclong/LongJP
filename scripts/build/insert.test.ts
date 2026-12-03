import { readFileSync } from 'node:fs';
import { contentSchemaSqlFile } from '@nihongo/db';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { writeState } from './insert';
import { BuildState } from './model';

describe('writeState', () => {
  it('writes into the real content.db schema, including columns named like SQL keywords', () => {
    const sqlite = new Database(':memory:');
    sqlite.exec(readFileSync(contentSchemaSqlFile, 'utf8'));
    const state = new BuildState();
    state.syllabusLevels.push({ jlptLevel: 'N5', complete: false, source: 'test' });
    state.syllabus.push({ jlptLevel: 'N5', kind: 'kanji', itemId: null, entry: 'k:学', order: 0 });

    writeState(sqlite, state);

    expect(sqlite.prepare('select * from syllabus').all()).toEqual([
      { jlpt_level: 'N5', kind: 'kanji', item_id: null, entry: 'k:学', order: 0 },
    ]);
    expect(sqlite.prepare('select complete from syllabus_levels').get()).toEqual({ complete: 0 });
    sqlite.close();
  });
});
