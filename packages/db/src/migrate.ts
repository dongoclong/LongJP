/** pnpm db:migrate – creates or updates data/user.db from committed migrations. */
import { migrateUserDb, openUserDb } from './client';
import { loadRootEnv, userDbPath } from './paths';

loadRootEnv();
const file = userDbPath();
const { db, sqlite } = openUserDb(file);
migrateUserDb(db);
const tables = sqlite
  .prepare(
    "select count(*) as n from sqlite_master where type = 'table' and name not glob '__*' and name not glob 'sqlite_*'",
  )
  .get() as { n: number };
sqlite.close();
console.log(`✓ user.db migrated (${tables.n} tables) at ${file}`);
