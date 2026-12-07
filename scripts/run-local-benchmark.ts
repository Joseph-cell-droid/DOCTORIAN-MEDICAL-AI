import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { initDatabase, db } from '../server/db.ts';
import { SERVER_SECRETS } from '../server/security.ts';
import { ensureEnterpriseEhrSqliteSchema } from '../server/ehr/pgAdapter.ts';
import { createFastifyEhrApp } from '../server/fastifyApp.ts';

async function runLocalBenchmark() {
  initDatabase();
  ensureEnterpriseEhrSqliteSchema();
  const app = await createFastifyEhrApp();

  const row = db.prepare("SELECT id, email, display_name, role FROM users WHERE id = 'usr-doctor-01'").get() as any;
  const jti = `bench_jti_${crypto.randomBytes(6).toString('hex')}`;
  db.prepare(
    `INSERT INTO sessions (jti, user_id, role, ip, ua_hash, expires_at, revoked) VALUES (?, ?, ?, '127.0.0.1', 'bench', ?, 0)`
  ).run(jti, row.id, row.role, Date.now() + 3600_000);

  const token = jwt.sign(
    { id: row.id, email: row.email, displayName: row.display_name, role: row.role, jti },
    SERVER_SECRETS.jwtSecret,
    { expiresIn: '1h' }
  );

  // Warm cache first
  await app.inject({
    method: 'GET',
    url: '/api/v1/patients/DRI-UG-0000247',
    headers: { Authorization: `Bearer ${token}` }
  });

  const concurrencyLevels = [25, 100, 250];
  console.log('Doctorian Enterprise EHR — Measured Single-Node Container Benchmark:');

  for (const concurrency of concurrencyLevels) {
    const totalRequests = concurrency * 4;
    const latencies: number[] = [];
    let errors = 0;
    const startWall = performance.now();

    for (let batch = 0; batch < 4; batch++) {
      await Promise.all(
        Array.from({ length: concurrency }, async () => {
          const t0 = performance.now();
          const res = await app.inject({
            method: 'GET',
            url: '/api/v1/patients/DRI-UG-0000247',
            headers: { Authorization: `Bearer ${token}` }
          });
          latencies.push(performance.now() - t0);
          if (res.statusCode !== 200 && res.statusCode !== 429) errors++;
        })
      );
    }

    const totalMs = performance.now() - startWall;
    latencies.sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
    const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
    const rps = (totalRequests / (totalMs / 1000)).toFixed(1);

    console.log(
      `  Concurrency=${concurrency} | Total=${totalRequests} | Throughput=${rps} req/s | p50=${p50.toFixed(2)}ms | p95=${p95.toFixed(2)}ms | Errors=${errors}`
    );
  }

  await app.close();
}

runLocalBenchmark().catch((err) => {
  console.error('Benchmark error:', err);
  process.exit(1);
});
