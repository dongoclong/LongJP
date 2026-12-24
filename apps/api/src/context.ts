/**
 * What every learning service needs: both databases, the clock and "today" (architecture.md R3).
 * Built once at startup (index.ts) or per test with in-memory databases.
 */
import {
  type ContentDb,
  contentDbPath,
  migrateUserDb,
  openContentDb,
  openUserDb,
  recordingsDir,
  type UserDb,
  userDbPath,
} from '@nihongo/db';
import { getStudyDay, type StudyDay } from '@nihongo/shared';
import type Database from 'better-sqlite3';
import type { Config } from './config';
import { ContentIndex } from './services/content-index';

export interface ServiceContext {
  content: ContentDb;
  contentSqlite: Database.Database;
  user: UserDb;
  userSqlite: Database.Database;
  /** Cached lookups over the read-only content.db. */
  index: ContentIndex;
  now: () => Date;
  studyDay: (at: Date) => StudyDay;
  /** 0 ≤ x < 1 – shuffling test papers; tests replace it with a seeded generator. */
  random: () => number;
  /**
   * Hiragana reading of a whole sentence (kuromoji), set once the tokenizer has loaded – grades
   * phrase-recall (S4.4). Until then sentences are compared as written.
   */
  sentenceReading?: (text: string) => string;
  /** Folder of the read-aloud recordings (specs.md S21); unset = recordings are not stored. */
  recordingsDir?: string;
}

export function createServiceContext(
  dbs: { content: ReturnType<typeof openContentDb>; user: ReturnType<typeof openUserDb> },
  config: Pick<Config, 'TZ_STUDY' | 'DAY_START_HOUR'>,
  now: () => Date = () => new Date(),
): ServiceContext {
  return {
    content: dbs.content.db,
    contentSqlite: dbs.content.sqlite,
    user: dbs.user.db,
    userSqlite: dbs.user.sqlite,
    index: new ContentIndex(dbs.content.db),
    now,
    random: Math.random,
    studyDay: (at) =>
      getStudyDay(at, { timeZone: config.TZ_STUDY, dayStartHour: config.DAY_START_HOUR }),
  };
}

/** Opens data/content.db (read-only) and data/user.db (migrated) for the running server. */
export function openServiceContext(config: Config): ServiceContext {
  const env = { DATA_DIR: config.DATA_DIR };
  const content = openContentDb(contentDbPath(env));
  const user = openUserDb(userDbPath(env));
  migrateUserDb(user.db);
  const ctx = createServiceContext({ content, user }, config);
  ctx.recordingsDir = recordingsDir(env);
  return ctx;
}
