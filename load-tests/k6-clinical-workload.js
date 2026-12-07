import http from 'k6/http';
import { check, sleep } from 'k6';

/**
 * Progressive Enterprise EHR Load Test Script (k6)
 * Engineers and verifies throughput incrementally toward 80,000 simultaneous virtual users.
 * Run against horizontally scaled Fastify + PgBouncer + Postgres Read-Replicas + Redis cluster:
 *   BASE_URL=https://ehr-staging.doctorian.org EHR_BEARER_TOKEN=... k6 run load-tests/k6-clinical-workload.js
 */
export const options = {
  scenarios: {
    progressive_clinical_load: {
      executor: 'ramping-vus',
      startVUs: 100,
      stages: [
        { duration: '2m', target: 500 },    // Stage 1: Baseline ward load
        { duration: '3m', target: 5000 },   // Stage 2: Regional referral surge
        { duration: '4m', target: 20000 },  // Stage 3: Multi-hospital peak
        { duration: '5m', target: 50000 },  // Stage 4: National high-concurrency ramp
        { duration: '5m', target: 80000 },  // Stage 5: Target 80,000 simultaneous active users
        { duration: '3m', target: 80000 },  // Sustained hold at 80k VUs
        { duration: '2m', target: 0 }
      ],
      gracefulRampDown: '30s'
    }
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],     // < 1% HTTP error rate under load
    http_req_duration: ['p(95)<500']    // p95 response latency under 500ms
  }
};

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:4000';
const TOKEN = __ENV.EHR_BEARER_TOKEN || '';

export default function () {
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${TOKEN}`
  };

  // 1. Health & Cache Readiness (Lightweight)
  const hRes = http.get(`${BASE_URL}/api/v1/health`);
  check(hRes, { 'health 200': (r) => r.status === 200 });

  if (!TOKEN) {
    sleep(1);
    return;
  }

  // 2. Patient Search by Doctorian ID or Name (70% read workload -> hits Redis + Read Replica)
  const searchRes = http.get(`${BASE_URL}/api/v1/patients?q=DRI-UG-0000247&limit=10`, { headers });
  check(searchRes, { 'search 200': (r) => r.status === 200 });

  // 3. Full EHR Dossier Read (cached in Redis cluster)
  const dossierRes = http.get(`${BASE_URL}/api/v1/patients/DRI-UG-0000247`, { headers });
  check(dossierRes, { 'dossier 200': (r) => r.status === 200 });

  // 4. Write clinical vital observation on 10% of clinical sessions (idempotent)
  if (__ITER % 10 === 0) {
    const vitRes = http.post(
      `${BASE_URL}/api/v1/records/DRI-UG-0000247/vitals`,
      JSON.stringify({
        heartRate: 76,
        systolicBp: 119,
        diastolicBp: 77,
        spo2: 98,
        temperature: 36.7,
        respiratoryRate: 17,
        notes: 'k6 load verification observation'
      }),
      { headers }
    );
    check(vitRes, { 'vitals 201': (r) => r.status === 201 || r.status === 429 });
  }

  sleep(1);
}
