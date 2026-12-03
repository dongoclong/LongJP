import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { backupFileName, backupUserDb } from './backup';
import { migrateUserDb, openUserDb } from './client';

const dirs: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'nihongo-backup-'));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('backupUserDb', () => {
  it('names files by local time', () => {
    expect(backupFileName(new Date(2026, 0, 2, 3, 4, 5))).toBe('user-20260102-030405.db');
  });

  it('copies a user.db that is open (WAL) into the backup dir', async () => {
    const source = path.join(tempDir(), 'user.db');
    const { sqlite, db } = openUserDb(source);
    migrateUserDb(db);
    const tables = (s: Database.Database) =>
      s.prepare("select count(*) n from sqlite_master where type = 'table'").get();

    const target = await backupUserDb(source, path.join(tempDir(), 'nested'), new Date(2026, 0, 2));
    const copy = new Database(target, { readonly: true });
    expect(tables(copy)).toEqual(tables(sqlite));
    copy.close();
    sqlite.close();
  });

  it('refuses a missing source or an existing target', async () => {
    const dir = tempDir();
    await expect(backupUserDb(path.join(dir, 'none.db'), dir)).rejects.toThrow('does not exist');
    const source = path.join(dir, 'user.db');
    openUserDb(source).sqlite.close();
    const when = new Date(2026, 0, 2);
    await backupUserDb(source, dir, when);
    expect(existsSync(path.join(dir, backupFileName(when)))).toBe(true);
    await expect(backupUserDb(source, dir, when)).rejects.toThrow('already exists');
  });
});
