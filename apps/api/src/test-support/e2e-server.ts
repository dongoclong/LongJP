/**
 * API + built web app for the Playwright e2e (apps/web/e2e). A fresh data dir in the OS temp
 * folder: content.db from the test fixture (content/_examples data), empty user.db – except
 * settings.kanjiTest = { minKanji: 1 }: the fixture has only 2 kanji (S12 lets the value change).
 * Lessons: CURRICULUM_LESSONS. Writing exercises: WRITING_CONTENT (AI off). Reading: READING_CONTENT. Shadowing: one personal sentence. Never touches data/. Usage: node --import tsx apps/api/src/test-support/e2e-server.ts
 */
import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { migrateUserDb, openUserDb, userDbPath, userSchema } from '@nihongo/db';
import {
  CURRICULUM_LESSONS,
  createContentDb,
  MINING_DICT,
  READING_CONTENT,
  RULE_CONTENT,
  WRITING_CONTENT,
} from './fixture';

const dataDir = path.join(tmpdir(), 'nihongo-app-e2e');
rmSync(dataDir, { recursive: true, force: true });
mkdirSync(dataDir, { recursive: true });
const content = createContentDb(
  {
    ...RULE_CONTENT,
    ...MINING_DICT,
    ...CURRICULUM_LESSONS,
    ...WRITING_CONTENT,
    ...READING_CONTENT,
    items: [...(RULE_CONTENT.items ?? []), ...(READING_CONTENT.items ?? [])],
  },
  path.join(dataDir, 'content.db'),
);
content.sqlite.close();
const user = openUserDb(userDbPath({ DATA_DIR: dataDir }));
migrateUserDb(user.db);
user.db
  .insert(userSchema.settings)
  .values({ key: 'kanjiTest', value: { minKanji: 1 } })
  .run();
// one personal sentence for Shadowing (S18 G8a); the line is from content/_examples/passages.yaml
user.db
  .insert(userSchema.userItems)
  .values({
    itemId: 'u:e2e-shadowing',
    origin: 'manual',
    data: { situation: 'Họp với khách', correct: 'リリースの日は変わりません。' },
  })
  .run();
user.sqlite.close();

process.env.DATA_DIR = dataDir;
process.env.PORT = process.env.E2E_PORT ?? '3199';
process.env.HOST = '127.0.0.1';
process.env.ACCESS_PIN = '';
process.argv.push('--serve-web');
await import('../index');
