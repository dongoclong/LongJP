import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const packageRoot = path.resolve(here, '..');
export const repoRoot = path.resolve(packageRoot, '..', '..');
export const userMigrationsDir = path.join(packageRoot, 'migrations');
export const contentSchemaSqlFile = path.join(packageRoot, 'content-sql', 'schema.sql');

/** Loads the repo-root .env once (same file the API reads); real env vars win. */
export function loadRootEnv(): void {
  const envFile = path.join(repoRoot, '.env');
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}

/** DATA_DIR from env (relative paths are relative to the repo root), default ./data. */
export function dataDir(env: Record<string, string | undefined> = process.env): string {
  return path.resolve(repoRoot, env.DATA_DIR?.trim() || './data');
}

export const contentDbPath = (env?: Record<string, string | undefined>) =>
  path.join(dataDir(env), 'content.db');
export const userDbPath = (env?: Record<string, string | undefined>) =>
  path.join(dataDir(env), 'user.db');
/** Long's voice (specs.md S21, S11): one folder per read-aloud attempt, never committed or sent. */
export const recordingsDir = (env?: Record<string, string | undefined>) =>
  path.join(dataDir(env), 'recordings');
