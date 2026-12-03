/**
 * API + built web app for the Playwright e2e (apps/web/e2e). A fresh data dir in the OS temp
 * folder: content.db from the test fixture (content/_examples data), empty user.db.
 * Never touches data/. Usage: node --import tsx apps/api/src/test-support/e2e-server.ts
 */
import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createContentDb, RULE_CONTENT } from './fixture';

const dataDir = path.join(tmpdir(), 'nihongo-app-e2e');
rmSync(dataDir, { recursive: true, force: true });
mkdirSync(dataDir, { recursive: true });
const content = createContentDb(RULE_CONTENT, path.join(dataDir, 'content.db'));
content.sqlite.close();

process.env.DATA_DIR = dataDir;
process.env.PORT = process.env.E2E_PORT ?? '3199';
process.env.HOST = '127.0.0.1';
process.env.ACCESS_PIN = '';
process.argv.push('--serve-web');
await import('../index');
