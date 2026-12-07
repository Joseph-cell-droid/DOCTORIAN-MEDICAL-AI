import 'dotenv/config';
import { initDatabase } from '../server/db.ts';
import {
  ensureEnterpriseEhrSqliteSchema,
  getMigrationStatus,
  runPostgresMigrationsFromDisk
} from '../server/ehr/pgAdapter.ts';

async function main() {
  console.log('[MIGRATIONS] Initializing baseline schema...');
  initDatabase();
  ensureEnterpriseEhrSqliteSchema();

  const pgResult = await runPostgresMigrationsFromDisk();
  console.log('[MIGRATIONS] Execution summary:', JSON.stringify({
    ...pgResult,
    status: getMigrationStatus()
  }, null, 2));
}

main().catch((err) => {
  console.error('[MIGRATIONS] Failed:', err);
  process.exit(1);
});
