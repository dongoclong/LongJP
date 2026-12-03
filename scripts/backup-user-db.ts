/** pnpm db:backup – copies data/user.db into BACKUP_DIR (architecture.md §4.6). */
import path from 'node:path';
import { backupUserDb, loadRootEnv, repoRoot, userDbPath } from '@nihongo/db';

loadRootEnv();
const dir = process.env.BACKUP_DIR?.trim();
if (!dir) {
  console.error(
    'BACKUP_DIR is not set. Add it to .env, e.g. a folder in iCloud Drive or Google Drive (see .env.example).',
  );
  process.exit(1);
}
try {
  const target = await backupUserDb(userDbPath(), path.resolve(repoRoot, dir));
  console.log(`✓ ${target}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
