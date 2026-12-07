import 'dotenv/config';
import { initDatabase } from './db.ts';
import { createFastifyEhrApp } from './fastifyApp.ts';
import { runPostgresMigrationsFromDisk } from './ehr/pgAdapter.ts';

async function bootstrap() {
  initDatabase();
  const mig = await runPostgresMigrationsFromDisk().catch((err) => {
    console.warn('[EHR-SERVER] PostgreSQL migration check bypassed:', err?.message);
    return { mode: 'sqlite_only', applied: [], skipped: [] };
  });
  console.log('[EHR-SERVER] Migration status:', JSON.stringify(mig));

  const app = await createFastifyEhrApp();
  const port = Number(process.env.EHR_PORT || process.env.PORT || 4000);
  const host = process.env.HOST || '0.0.0.0';
  await app.listen({ port, host });
  console.log(`[EHR-SERVER] Doctorian Fastify EHR API listening on http://${host}:${port}`);
}

bootstrap().catch((err) => {
  console.error('[EHR-SERVER] Fatal boot error:', err);
  process.exit(1);
});
