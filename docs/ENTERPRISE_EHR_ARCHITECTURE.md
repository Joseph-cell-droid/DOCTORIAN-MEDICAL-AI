# Doctorian Enterprise Patient Records Management System (EHR) Architecture

## 1. Existing Architecture Inspection & Preservation Strategy
The existing **Doctorian Medical AI** platform runs an integrated React/Vite frontend (`src/`) backed by an Express + WebSocket (`NeuralBus`) server (`server.ts`), local SQLite operational database (`.data/doctorian.db`), and PostgreSQL Drizzle ORM schema (`src/db/schema.ts`).

**Preservation Guarantees:**
- All existing frontend routes, dashboard modules, AI diagnosis tools, Pharmacy & Mobile Money billing, NeuralBus live calls/chat, Prescription Studio, FHIR export, and QR Scanner remain intact.
- All 19 existing Drizzle `pgTable` definitions in `src/db/schema.ts` and all 26 existing SQLite tables in `server/db.ts` were preserved without destructive drops or resets.
- Existing patients (e.g., `pat-001` Grace Namukasa, `pat-002` Robert Okello, `pat-003` Miriam Tumusiime, `pat-004` Isaac Wanyama), prescriptions, vitals, and lab results were backfilled non-destructively into the normalized enterprise EHR schema, assigning Grace Namukasa her permanent portable ID **`DRI-UG-0000247`**.

---

## 2. Changed & Added Files Inventory
### Database Migrations & Schema
- `migrations/postgres/001_migration_tracking_and_extensions.sql` — `schema_migrations` tracking table, `pgcrypto`, `pg_trgm` extensions.
- `migrations/postgres/002_core_identities_users_hospitals.sql` — `hospitals`, `hospital_memberships`, `dri_ug_seq`, `generate_doctorian_patient_id()`, `ehr_patients`, `patient_identity_duplicates`.
- `migrations/postgres/003_patient_access_grants_and_rls.sql` — `patient_access_grants`, `app_patient_access_allowed()`, PostgreSQL Row-Level Security (RLS) policies.
- `migrations/postgres/004_normalized_clinical_tables.sql` — `encounters`, `consultations`, `diagnoses`, `allergies`, `ehr_prescriptions`, `medication_administrations`, `lab_orders`, `ehr_lab_results`, `medical_documents` with RLS.
- `migrations/postgres/005_partitioned_observations_audit_and_sync.sql` — Monthly `RANGE`-partitioned `ehr_vital_signs` and `audit_logs_immutable` (with DB trigger blocking `UPDATE`/`DELETE`), `device_registrations`, `offline_sync_queue`, `sync_conflicts`.
- `migrations/postgres/006_scale_indexes_and_performance.sql` — Composite B-tree and trigram (`gin_trgm_ops`) search indexes for 1M+ accounts.
- `migrations/postgres/rollback/002_rollback.sql` .. `006_rollback.sql` — Additive rollback scripts.
- `src/db/schema.ts` — Additive Drizzle PostgreSQL table definitions alongside existing tables.
- `scripts/run-migrations.ts` — Version-controlled PostgreSQL & SQLite mirror migration runner.

### Modular Enterprise Backend (`server/ehr/*` + Fastify v5)
- `server/ehr/types.ts` — 7 enterprise roles (`patient`, `doctor`, `nurse`, `laboratory`, `pharmacist`, `hospital_admin`, `system_admin`) + legacy `'admin'` alias and granular clinical scopes.
- `server/ehr/encryption.ts` — AES-256-GCM field encryption, HMAC blind indexing for National IDs (NIN), masking helpers, SHA-256 hashing.
- `server/ehr/redisCache.ts` — `ioredis` client with bounded LRU memory fallback.
- `server/ehr/jobQueue.ts` — Asynchronous background queue for duplicate scans & critical lab alerts.
- `server/ehr/pgAdapter.ts` — Lazy primary/replica `pg.Pool` (PgBouncer-aware), `withPgRlsContext()` (`SET LOCAL app.current_*`), SQLite parity schema & backfill.
- `server/ehr/auditService.ts` — SHA-256 hash-chained `audit_logs_immutable`, chain verifier, automatic Break-Glass alerts to `josephhaxzy@gmail.com`.
- `server/ehr/permissionsService.ts` — Multi-hospital isolation, least-privilege scopes, explicit consent expiration/revocation, Emergency Break-Glass.
- `server/ehr/identityService.ts` — `DRI-UG-XXXXXXX` registration, NIN/email/phone/DOB duplicate detection, non-destructive FK merge.
- `server/ehr/clinicalService.ts` — Patient search, full patient dossier + chronological timeline + statistics, consultations, vitals, prescriptions, labs, encrypted documents.
- `server/ehr/syncService.ts` — Offline device registration, `idempotencyKey` dedup, optimistic `version` conflict detection, non-destructive conflict resolution (`merged_as_addendum`, `kept_server`, `accepted_client`).
- `server/fastifyApp.ts` — Versioned `/api/v1/*` Fastify v5 API with Helmet, CORS, and sliding-window rate limiting.
- `server/ehrServer.ts` — Standalone Fastify microservice entrypoint for horizontal container scaling.
- `server.ts`, `server/db.ts`, `server/security.ts` — Mounted `/api/v1/*` Fastify bridge, non-destructive 7-role `users` upgrade, automatic `DRI-UG-XXXXXXX` provisioning on patient signup.

### Frontend & Offline Encryption (`src/`)
- `src/utils/ehrOfflineVault.ts` — Web Crypto `AES-GCM` (256-bit) encrypted IndexedDB vault, persistent device UUID, pending sync queue (`UUID` + `idempotencyKey` + `baseVersion`), and conflict queue.
- `src/api.ts` — Typed `api.ehr.*` client layer for `/api/v1/*` with automatic encrypted offline queueing.
- `src/components/PatientRecordsManager.tsx` — Navy-blue (`#0B1F3A`), Clinical-White (`#FFFFFF`), Teal (`#0D9488`) Android-first EHR workstation.
- `src/components/HealthRecords.tsx` — Integrated `PatientRecordsManager` as default Patient Records mode while keeping Rx Studio, FHIR export, Templates, and QR Scanner accessible.
- `src/App.tsx` — Hid `MobileBottomNav` on `currentView === 'records'` and wired `user`, `onNavigate`, and `addToast` props.

---

## 3. Environment Variables (`.env.example`)
| Variable | Purpose |
| --- | --- |
| `SQL_HOST`, `SQL_PORT`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` | Primary PostgreSQL connection |
| `SQL_PGBOUNCER_HOST`, `SQL_PGBOUNCER_PORT` | PgBouncer transaction pool endpoint |
| `SQL_REPLICA_HOST`, `SQL_REPLICA_PORT` | Read replica endpoint for heavy searches |
| `PG_POOL_MAX`, `PG_REPLICA_POOL_MAX` | Pool sizing per Fastify worker |
| `REDIS_URL`, `REDIS_HOST`, `REDIS_PORT` | Redis cluster cache & rate-limit backend |
| `EHR_PORT` | Standalone Fastify EHR API port (`4000`) |
| `EHR_ENCRYPTION_KEY` | Dedicated AES-256-GCM field encryption key |
| `API_RATE_LIMIT_MAX` | Per-minute IP/token rate limit threshold |
| `VITE_API_BASE_URL` | Optional remote API base for split Vercel frontend |
| `BACKUP_ENCRYPTION_PASSPHRASE` | OpenSSL AES-256-CBC key for `.sql.gz.enc` backups |

---

## 4. Migration, Test, Backup & Deployment Commands
### Run Additive Migrations
```bash
npm run migrate
```

### Run Security & RBAC Integration Tests
```bash
npm run test:ehr
```

### Run Encrypted PostgreSQL Backups & Verified Restore (Uganda DPPA 2019)
```bash
BACKUP_ENCRYPTION_PASSPHRASE="..." SQL_HOST="..." SQL_USER="..." SQL_DB_NAME="..." ./scripts/backup-postgres.sh
BACKUP_ENCRYPTION_PASSPHRASE="..." ./scripts/restore-postgres.sh ./backups/postgres/doctorian_ehr_*.sql.gz.enc
```

### Deploy Frontend (Vercel) & Scalable Backend Cluster (Docker + PgBouncer + Redis)
- **Frontend (Vercel):** Existing `vercel.json` builds with `npm run build` and deploys `dist/`.
- **Backend Staging/Production Cluster:**
```bash
docker compose up -d --build --scale ehr-api=4
```

### Progressive Load Testing Toward 80,000 Simultaneous Active Users
> **Important Engineering Disclosure:** In-sandbox verification measures single-container Fastify throughput and latency (`npm run bench:ehr`), NOT a full 80,000-VU multi-node cluster test. Use `load-tests/k6-clinical-workload.js` against your multi-node Fastify + PgBouncer + PostgreSQL Primary/Replica + Redis 7 production-like staging cluster to verify the 80,000 simultaneous user SLA:
```bash
npm run bench:ehr
BASE_URL=https://ehr-staging.doctorian.org EHR_BEARER_TOKEN="<token>" k6 run load-tests/k6-clinical-workload.js
```
