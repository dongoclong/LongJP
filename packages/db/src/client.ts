import { mkdirSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as contentSchema from './content-schema';
import { userMigrationsDir } from './paths';
import * as userSchema from './user-schema';

export type ContentDb = ReturnType<typeof drizzle<typeof contentSchema>>;
export type UserDb = ReturnType<typeof drizzle<typeof userSchema>>;

/** content.db is read-only at runtime (architecture.md §4.2). */
export function openContentDb(file: string) {
  const sqlite = new Database(file, { readonly: true, fileMustExist: true });
  return { sqlite, db: drizzle({ client: sqlite, schema: contentSchema }) };
}

/** user.db with WAL so the API and backups can read while writing. ":memory:" works for tests. */
export function openUserDb(file: string) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  return { sqlite, db: drizzle({ client: sqlite, schema: userSchema }) };
}

/** Applies committed migrations from packages/db/migrations (idempotent). */
export function migrateUserDb(db: UserDb): void {
  migrate(db, { migrationsFolder: userMigrationsDir });
}
