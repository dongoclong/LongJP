/**
 * user.db backup (architecture.md §4.6): SQLite online backup API, so it is safe while the API
 * has the database open. Output: <dir>/user-YYYYMMDD-HHmmss.db (local time).
 */
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const two = (n: number) => String(n).padStart(2, '0');

export function backupFileName(now: Date): string {
  const date = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}`;
  const time = `${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
  return `user-${date}-${time}.db`;
}

export async function backupUserDb(
  source: string,
  backupDir: string,
  now: Date = new Date(),
): Promise<string> {
  if (!existsSync(source)) throw new Error(`${source} does not exist – nothing to back up.`);
  mkdirSync(backupDir, { recursive: true });
  const target = path.join(backupDir, backupFileName(now));
  if (existsSync(target)) throw new Error(`${target} already exists.`);
  const sqlite = new Database(source, { readonly: true, fileMustExist: true });
  try {
    await sqlite.backup(target);
  } finally {
    sqlite.close();
  }
  return target;
}
