import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import pkg from 'pg';
import type { Pool as PgPoolType, PoolClient } from 'pg';
import { db as sqliteDb } from '../db.ts';
import { sha256Hex } from './encryption.ts';
import type { EhrActorContext } from './types.ts';

const { Pool } = pkg;

let primaryPgPool: PgPoolType | null = null;
let replicaPgPool: PgPoolType | null = null;
let pgAvailable: boolean | null = null;

/**
 * Lazy PostgreSQL / PgBouncer Pool Configuration (Object Method).
 * Never executes eager startup probes or infinite reconnect loops.
 */
export function getPrimaryPgPool(): PgPoolType | null {
  if (primaryPgPool) return primaryPgPool;
  const host = (process.env.SQL_PGBOUNCER_HOST || process.env.SQL_HOST || '').trim();
  const user = (process.env.SQL_USER || '').trim();
  const password = process.env.SQL_PASSWORD || '';
  const database = (process.env.SQL_DB_NAME || '').trim();
  if (!host || !user || !database) return null;

  const usePgBouncer = Boolean((process.env.SQL_PGBOUNCER_HOST || '').trim());
  primaryPgPool = new Pool({
    host,
    port: Number(usePgBouncer ? (process.env.SQL_PGBOUNCER_PORT || 6432) : (process.env.SQL_PORT || 5432)),
    user,
    password,
    database,
    max: Number(process.env.PG_POOL_MAX || 25),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 8000,
  });
  primaryPgPool.on('error', (err) => {
    console.warn('[EHR-PG-POOL] Idle connection error:', err.message);
  });
  return primaryPgPool;
}

export function getReplicaPgPool(): PgPoolType | null {
  if (replicaPgPool) return replicaPgPool;
  const replicaHost = (process.env.SQL_REPLICA_HOST || '').trim();
  if (!replicaHost) return getPrimaryPgPool();

  replicaPgPool = new Pool({
    host: replicaHost,
    port: Number(process.env.SQL_REPLICA_PORT || process.env.SQL_PORT || 5432),
    user: (process.env.SQL_USER || '').trim(),
    password: process.env.SQL_PASSWORD || '',
    database: (process.env.SQL_DB_NAME || '').trim(),
    max: Number(process.env.PG_REPLICA_POOL_MAX || 30),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 8000,
  });
  replicaPgPool.on('error', (err) => {
    console.warn('[EHR-PG-REPLICA] Idle connection error:', err.message);
  });
  return replicaPgPool;
}

export async function isPostgresReachable(): Promise<boolean> {
  if (pgAvailable !== null) return pgAvailable;
  const pool = getPrimaryPgPool();
  if (!pool) {
    pgAvailable = false;
    return false;
  }
  try {
    await pool.query('SELECT 1');
    pgAvailable = true;
    return true;
  } catch {
    pgAvailable = false;
    return false;
  }
}

/**
 * Executes a callback inside a PostgreSQL transaction with RLS session variables set via SET LOCAL.
 */
export async function withPgRlsContext<T>(
  actor: EhrActorContext,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = getPrimaryPgPool();
  if (!pool) throw new Error('PostgreSQL pool unavailable');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [actor.userId || '']);
    await client.query(`SELECT set_config('app.current_role', $1, true)`, [actor.role || 'patient']);
    await client.query(`SELECT set_config('app.current_hospital_id', $1, true)`, [actor.hospitalId || '']);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function runPostgresMigrationsFromDisk(): Promise<{
  mode: 'postgresql' | 'sqlite_only';
  applied: string[];
  skipped: string[];
}> {
  const pool = getPrimaryPgPool();
  if (!pool || !(await isPostgresReachable())) {
    return { mode: 'sqlite_only', applied: [], skipped: [] };
  }

  const migDir = path.resolve(process.cwd(), 'migrations', 'postgres');
  if (!fs.existsSync(migDir)) return { mode: 'postgresql', applied: [], skipped: [] };

  const files = fs
    .readdirSync(migDir)
    .filter((f) => /^\d+_.*\.sql$/.test(f))
    .sort();

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const file of files) {
    const version = file.split('_')[0];
    const sqlText = fs.readFileSync(path.join(migDir, file), 'utf8');
    const checksum = sha256Hex(sqlText);

    let alreadyApplied = false;
    try {
      const check = await pool.query(
        'SELECT version, checksum FROM schema_migrations WHERE version = $1 AND rolled_back_at IS NULL',
        [version]
      );
      if (check.rows.length > 0) alreadyApplied = true;
    } catch {
      // schema_migrations doesn't exist yet before 001
    }

    if (alreadyApplied) {
      skipped.push(file);
      continue;
    }

    const start = Date.now();
    await pool.query(sqlText);
    const ms = Date.now() - start;
    await pool.query(
      `INSERT INTO schema_migrations (version, name, checksum, execution_ms)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (version) DO UPDATE SET checksum = EXCLUDED.checksum, applied_at = NOW(), rolled_back_at = NULL`,
      [version, file, checksum, ms]
    );
    applied.push(file);
  }

  return { mode: 'postgresql', applied, skipped };
}

/**
 * Ensures additive enterprise EHR schema & seed data exist in the local operational SQLite store
 * (providing full feature parity and immediate transactional execution alongside PostgreSQL migrations).
 */
export function ensureEnterpriseEhrSqliteSchema(): void {
  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      execution_ms INTEGER NOT NULL DEFAULT 0,
      rolled_back_at TEXT
    );

    CREATE TABLE IF NOT EXISTS ehr_sequences (
      name TEXT PRIMARY KEY,
      current_value INTEGER NOT NULL
    );
    INSERT OR IGNORE INTO ehr_sequences (name, current_value) VALUES ('dri_ug_seq', 247);
    UPDATE ehr_sequences SET current_value = 247 WHERE name = 'dri_ug_seq' AND current_value < 247;

    CREATE TABLE IF NOT EXISTS hospitals (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      facility_level TEXT NOT NULL DEFAULT 'Regional Referral Hospital',
      district TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'Central',
      country TEXT NOT NULL DEFAULT 'Uganda',
      gps_lat REAL,
      gps_lng REAL,
      bed_capacity INTEGER NOT NULL DEFAULT 500,
      phone TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hospital_memberships (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN (
        'patient', 'doctor', 'nurse', 'laboratory', 'pharmacist', 'hospital_admin', 'system_admin'
      )),
      department TEXT,
      license_number TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'suspended', 'revoked')),
      verified_by TEXT,
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, hospital_id, role),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ehr_patients (
      id TEXT PRIMARY KEY,
      legacy_patient_id TEXT UNIQUE,
      doctorian_id TEXT UNIQUE NOT NULL,
      user_id TEXT,
      home_hospital_id TEXT,
      full_name TEXT NOT NULL,
      date_of_birth TEXT,
      age INTEGER,
      gender TEXT NOT NULL DEFAULT 'Unknown',
      district TEXT NOT NULL DEFAULT 'Kampala',
      sub_county TEXT,
      village TEXT,
      phone TEXT,
      email TEXT,
      national_id_hash TEXT,
      national_id_encrypted TEXT,
      blood_group TEXT DEFAULT 'Unknown',
      allergies_summary TEXT DEFAULT 'None documented',
      chronic_conditions_summary TEXT DEFAULT 'None documented',
      emergency_contact_name TEXT,
      emergency_contact_phone TEXT,
      risk_tier TEXT NOT NULL DEFAULT 'Stable',
      identity_verification_status TEXT NOT NULL DEFAULT 'unverified',
      merged_into_patient_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (home_hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS patient_identity_duplicates (
      id TEXT PRIMARY KEY,
      primary_patient_id TEXT NOT NULL,
      duplicate_patient_id TEXT NOT NULL,
      match_score REAL NOT NULL DEFAULT 0,
      match_reasons_json TEXT NOT NULL DEFAULT '[]',
      resolution_status TEXT NOT NULL DEFAULT 'pending',
      resolved_by TEXT,
      resolved_at TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(primary_patient_id, duplicate_patient_id),
      FOREIGN KEY (primary_patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (duplicate_patient_id) REFERENCES ehr_patients(id)
    );

    CREATE TABLE IF NOT EXISTS patient_access_grants (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      doctorian_id TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      granted_to_user_id TEXT,
      granted_by_user_id TEXT NOT NULL,
      grant_type TEXT NOT NULL CHECK (grant_type IN ('explicit_consent', 'hospital_care', 'emergency_break_glass', 'referral')),
      access_scopes_json TEXT NOT NULL DEFAULT '["demographics","vitals","consultations","prescriptions","labs"]',
      reason TEXT,
      consent_version TEXT NOT NULL DEFAULT 'UG-DPPA-2019-v1',
      expires_at TEXT,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS encounters (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      doctorian_id TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      clinician_id TEXT NOT NULL,
      clinician_name TEXT NOT NULL,
      encounter_type TEXT NOT NULL,
      chief_complaint TEXT,
      triage_level TEXT NOT NULL DEFAULT 'Routine',
      status TEXT NOT NULL DEFAULT 'active',
      started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      ended_at TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      idempotency_key TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS consultations (
      id TEXT PRIMARY KEY,
      encounter_id TEXT,
      patient_id TEXT NOT NULL,
      doctorian_id TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      clinician_id TEXT NOT NULL,
      clinician_name TEXT NOT NULL,
      specialty TEXT,
      subjective TEXT,
      objective TEXT,
      assessment TEXT,
      plan TEXT,
      follow_up_date TEXT,
      follow_up_instructions TEXT,
      clinical_notes_encrypted TEXT,
      status TEXT NOT NULL DEFAULT 'finalized',
      version INTEGER NOT NULL DEFAULT 1,
      idempotency_key TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS diagnoses (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      encounter_id TEXT,
      clinician_id TEXT NOT NULL,
      icd11_code TEXT,
      title TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'moderate',
      clinical_status TEXT NOT NULL DEFAULT 'active',
      onset_date TEXT,
      notes TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      idempotency_key TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS allergies (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      recorded_by TEXT NOT NULL,
      allergen TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'medication',
      reaction TEXT,
      severity TEXT NOT NULL DEFAULT 'moderate',
      status TEXT NOT NULL DEFAULT 'active',
      verified INTEGER NOT NULL DEFAULT 1,
      version INTEGER NOT NULL DEFAULT 1,
      idempotency_key TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS ehr_prescriptions (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      doctorian_id TEXT NOT NULL,
      encounter_id TEXT,
      hospital_id TEXT NOT NULL,
      prescriber_id TEXT NOT NULL,
      prescriber_name TEXT NOT NULL,
      medication_name TEXT NOT NULL,
      dosage TEXT NOT NULL,
      frequency TEXT NOT NULL,
      route TEXT NOT NULL DEFAULT 'Oral',
      duration TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 30,
      instructions TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      adherence_percent INTEGER NOT NULL DEFAULT 95,
      start_date TEXT NOT NULL DEFAULT CURRENT_DATE,
      end_date TEXT,
      version INTEGER NOT NULL DEFAULT 1,
      idempotency_key TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS medication_administrations (
      id TEXT PRIMARY KEY,
      prescription_id TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      administered_by TEXT NOT NULL,
      administered_by_name TEXT NOT NULL,
      dose_given TEXT NOT NULL,
      route TEXT NOT NULL DEFAULT 'Oral',
      status TEXT NOT NULL DEFAULT 'given',
      notes TEXT,
      administered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      idempotency_key TEXT UNIQUE,
      FOREIGN KEY (prescription_id) REFERENCES ehr_prescriptions(id),
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id)
    );

    CREATE TABLE IF NOT EXISTS lab_orders (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      doctorian_id TEXT NOT NULL,
      encounter_id TEXT,
      hospital_id TEXT NOT NULL,
      ordered_by TEXT NOT NULL,
      ordered_by_name TEXT NOT NULL,
      test_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      priority TEXT NOT NULL DEFAULT 'routine',
      status TEXT NOT NULL DEFAULT 'ordered',
      clinical_notes TEXT,
      ordered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      version INTEGER NOT NULL DEFAULT 1,
      idempotency_key TEXT UNIQUE,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS ehr_lab_results (
      id TEXT PRIMARY KEY,
      lab_order_id TEXT,
      patient_id TEXT NOT NULL,
      doctorian_id TEXT NOT NULL,
      hospital_id TEXT NOT NULL,
      performed_by TEXT NOT NULL,
      verified_by TEXT,
      test_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      result_value TEXT NOT NULL,
      unit TEXT DEFAULT '',
      reference_range TEXT NOT NULL DEFAULT 'See clinical guideline',
      interpretation TEXT NOT NULL DEFAULT 'Normal',
      notes TEXT,
      reported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      version INTEGER NOT NULL DEFAULT 1,
      idempotency_key TEXT UNIQUE,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS medical_documents (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      encounter_id TEXT,
      hospital_id TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      document_type TEXT NOT NULL DEFAULT 'clinical_report',
      title TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      storage_key TEXT NOT NULL,
      checksum_sha256 TEXT NOT NULL,
      encryption_alg TEXT NOT NULL DEFAULT 'AES-256-GCM',
      encrypted_dek TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      idempotency_key TEXT UNIQUE,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id),
      FOREIGN KEY (hospital_id) REFERENCES hospitals(id)
    );

    CREATE TABLE IF NOT EXISTS ehr_vital_signs (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      doctorian_id TEXT NOT NULL,
      hospital_id TEXT,
      recorded_by TEXT NOT NULL,
      heart_rate INTEGER NOT NULL,
      systolic_bp INTEGER NOT NULL,
      diastolic_bp INTEGER NOT NULL,
      spo2 INTEGER NOT NULL,
      temperature REAL NOT NULL,
      respiratory_rate INTEGER NOT NULL DEFAULT 18,
      weight_kg REAL,
      height_cm REAL,
      status_flag TEXT NOT NULL DEFAULT 'Stable',
      notes TEXT,
      device_id TEXT,
      idempotency_key TEXT UNIQUE,
      recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES ehr_patients(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs_immutable (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      hospital_id TEXT,
      patient_id TEXT,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      break_glass INTEGER NOT NULL DEFAULT 0,
      dppa_purpose TEXT NOT NULL DEFAULT 'clinical_care',
      ip_address TEXT,
      device_id TEXT,
      details TEXT,
      prev_hash TEXT NOT NULL,
      entry_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TRIGGER IF NOT EXISTS trg_sqlite_prevent_audit_update
    BEFORE UPDATE ON audit_logs_immutable
    BEGIN
      SELECT RAISE(ABORT, 'audit_logs_immutable cannot be modified');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_sqlite_prevent_audit_delete
    BEFORE DELETE ON audit_logs_immutable
    BEGIN
      SELECT RAISE(ABORT, 'audit_logs_immutable cannot be deleted');
    END;

    CREATE TABLE IF NOT EXISTS device_registrations (
      id TEXT PRIMARY KEY,
      device_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      hospital_id TEXT,
      platform TEXT NOT NULL DEFAULT 'android',
      device_name TEXT,
      app_version TEXT,
      public_key_fingerprint TEXT,
      last_sync_at TEXT,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS offline_sync_queue (
      id TEXT PRIMARY KEY,
      idempotency_key TEXT UNIQUE NOT NULL,
      device_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      patient_id TEXT,
      hospital_id TEXT,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      operation TEXT NOT NULL CHECK (operation IN ('create', 'update', 'amend')),
      base_version INTEGER NOT NULL DEFAULT 1,
      server_version INTEGER,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'applied',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sync_conflicts (
      id TEXT PRIMARY KEY,
      sync_operation_id TEXT,
      idempotency_key TEXT NOT NULL,
      device_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      patient_id TEXT,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      base_version INTEGER NOT NULL,
      server_version INTEGER NOT NULL,
      client_payload_json TEXT NOT NULL,
      server_snapshot_json TEXT NOT NULL,
      resolution_status TEXT NOT NULL DEFAULT 'pending',
      resolved_by TEXT,
      resolved_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_sq_ehr_patients_dri ON ehr_patients(doctorian_id);
    CREATE INDEX IF NOT EXISTS idx_sq_ehr_patients_name ON ehr_patients(full_name);
    CREATE INDEX IF NOT EXISTS idx_sq_ehr_patients_hosp ON ehr_patients(home_hospital_id);
    CREATE INDEX IF NOT EXISTS idx_sq_grants_patient ON patient_access_grants(patient_id, hospital_id);
    CREATE INDEX IF NOT EXISTS idx_sq_consult_patient ON consultations(patient_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_sq_rx_patient ON ehr_prescriptions(patient_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_sq_lab_patient ON ehr_lab_results(patient_id, reported_at);
    CREATE INDEX IF NOT EXISTS idx_sq_vit_patient ON ehr_vital_signs(patient_id, recorded_at);
    CREATE INDEX IF NOT EXISTS idx_sq_audit_patient ON audit_logs_immutable(patient_id, created_at);
  `);

  seedHospitalsAndBackfillEhr();
}

export function nextDoctorianId(): string {
  const tx = sqliteDb.transaction(() => {
    for (let attempt = 0; attempt < 50; attempt++) {
      sqliteDb.prepare("UPDATE ehr_sequences SET current_value = current_value + 1 WHERE name = 'dri_ug_seq'").run();
      const row = sqliteDb.prepare("SELECT current_value FROM ehr_sequences WHERE name = 'dri_ug_seq'").get() as { current_value: number };
      const candidate = `DRI-UG-${String(row.current_value).padStart(7, '0')}`;
      const exists = sqliteDb.prepare('SELECT 1 FROM ehr_patients WHERE doctorian_id = ?').get(candidate);
      if (!exists) return candidate;
    }
    return `DRI-UG-${Date.now().toString().slice(-7)}`;
  });
  return tx();
}

function seedHospitalsAndBackfillEhr(): void {
  const hospSeed = [
    {
      id: 'hosp-mulago-001',
      code: 'MULAGO-NRH',
      name: 'Mulago National Referral Hospital',
      level: 'National Referral Hospital',
      district: 'Kampala',
      region: 'Central',
      lat: 0.3389,
      lng: 32.5761,
      beds: 100500,
      phone: '+256 414 554 001'
    },
    {
      id: 'hosp-mbarara-002',
      code: 'MRRH-WEST',
      name: 'Mbarara Regional Referral Hospital',
      level: 'Regional Referral Hospital',
      district: 'Mbarara',
      region: 'Western',
      lat: -0.6167,
      lng: 30.6589,
      beds: 100250,
      phone: '+256 485 420 007'
    },
    {
      id: 'hosp-gulu-003',
      code: 'GRRH-NORTH',
      name: 'Gulu Regional Referral Hospital',
      level: 'Regional Referral Hospital',
      district: 'Gulu',
      region: 'Northern',
      lat: 2.7724,
      lng: 32.2881,
      beds: 100180,
      phone: '+256 471 432 061'
    },
    {
      id: 'hosp-lira-004',
      code: 'LRRH-NORTH',
      name: 'Lira Regional Referral Hospital',
      level: 'Regional Referral Hospital',
      district: 'Lira',
      region: 'Northern',
      lat: 2.2499,
      lng: 32.8998,
      beds: 100120,
      phone: '+256 473 420 024'
    },
    {
      id: 'hosp-mbale-005',
      code: 'MBRRH-EAST',
      name: 'Mbale Regional Referral Hospital',
      level: 'Regional Referral Hospital',
      district: 'Mbale',
      region: 'Eastern',
      lat: 1.0802,
      lng: 34.175,
      beds: 100200,
      phone: '+256 454 433 193'
    }
  ];

  const insHosp = sqliteDb.prepare(`
    INSERT OR IGNORE INTO hospitals (id, code, name, facility_level, district, region, gps_lat, gps_lng, bed_capacity, phone)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const h of hospSeed) {
    insHosp.run(h.id, h.code, h.name, h.level, h.district, h.region, h.lat, h.lng, h.beds, h.phone);
  }

  // Seed hospital memberships for baseline users so existing clinicians & admins work seamlessly
  const membershipSeeds = [
    { id: 'hm-doctor-01', userId: 'usr-doctor-01', hospitalId: 'hosp-mulago-001', role: 'doctor', dept: 'Internal Medicine', lic: 'UMDPC-UG-4821' },
    { id: 'hm-nurse-01', userId: 'usr-nurse-01', hospitalId: 'hosp-mbale-005', role: 'nurse', dept: 'Triage & Nursing', lic: 'UNMC-UG-9104' },
    { id: 'hm-lab-01', userId: 'usr-lab-01', hospitalId: 'hosp-mulago-001', role: 'laboratory', dept: 'Clinical Pathology', lic: 'AHPC-LAB-3310' },
    { id: 'hm-pharm-01', userId: 'usr-pharm-01', hospitalId: 'hosp-mulago-001', role: 'pharmacist', dept: 'Clinical Pharmacy', lic: 'PSU-PH-2209' },
    { id: 'hm-hospadmin-01', userId: 'usr-hospadmin-01', hospitalId: 'hosp-mbarara-002', role: 'hospital_admin', dept: 'Hospital Records & Compliance', lic: 'HADM-MRRH-002' },
    { id: 'hm-admin-01', userId: 'usr-admin-01', hospitalId: 'hosp-mulago-001', role: 'hospital_admin', dept: 'Hospital Operations', lic: 'ADMIN-UG-001' },
    { id: 'hm-admin-joseph', userId: 'usr-admin-joseph', hospitalId: 'hosp-mulago-001', role: 'system_admin', dept: 'Platform Architecture', lic: 'ADMIN-MASTER-001' }
  ];
  const insMem = sqliteDb.prepare(`
    INSERT OR IGNORE INTO hospital_memberships (id, user_id, hospital_id, role, department, license_number, status, verified_by, verified_at)
    VALUES (?, ?, ?, ?, ?, ?, 'active', 'system', CURRENT_TIMESTAMP)
  `);
  for (const m of membershipSeeds) {
    insMem.run(m.id, m.userId, m.hospitalId, m.role, m.dept, m.lic);
  }

  // Non-destructive backfill of existing legacy `patients` into `ehr_patients` with permanent DRI-UG-XXXXXXX IDs
  const legacyPatients = sqliteDb.prepare('SELECT * FROM patients ORDER BY created_at ASC').all() as any[];
  for (const lp of legacyPatients) {
    const existingEhr = sqliteDb.prepare('SELECT id, doctorian_id FROM ehr_patients WHERE legacy_patient_id = ?').get(lp.id) as any;
    if (existingEhr) continue;

    const ehrUuid = crypto.randomUUID();
    const driId = lp.id === 'pat-001' ? 'DRI-UG-0000247' : nextDoctorianId();
    const homeHospitalId =
      String(lp.district || '').toLowerCase().includes('gulu')
        ? 'hosp-gulu-003'
        : String(lp.district || '').toLowerCase().includes('mbarara')
        ? 'hosp-mbarara-002'
        : String(lp.district || '').toLowerCase().includes('mbale')
        ? 'hosp-mbale-005'
        : 'hosp-mulago-001';

    const existingByDri = sqliteDb.prepare('SELECT id FROM ehr_patients WHERE doctorian_id = ?').get(driId) as any;
    const effectiveDri = existingByDri ? nextDoctorianId() : driId;

    sqliteDb.prepare(`
      INSERT INTO ehr_patients (
        id, legacy_patient_id, doctorian_id, user_id, home_hospital_id, full_name, age, gender, district,
        phone, blood_group, allergies_summary, chronic_conditions_summary, risk_tier, identity_verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'phone_verified')
    `).run(
      ehrUuid,
      lp.id,
      effectiveDri,
      lp.user_id || null,
      homeHospitalId,
      lp.full_name,
      lp.age || null,
      lp.gender || 'Unknown',
      lp.district || 'Kampala',
      lp.phone || null,
      lp.blood_group || 'Unknown',
      lp.allergies || 'None documented',
      lp.chronic_conditions || 'None documented',
      lp.risk_tier || 'Stable'
    );

    if (lp.allergies && lp.allergies !== 'None documented') {
      sqliteDb.prepare(`
        INSERT OR IGNORE INTO allergies (id, patient_id, hospital_id, recorded_by, allergen, category, reaction, severity)
        VALUES (?, ?, ?, 'usr-doctor-01', ?, 'medication', 'Documented hypersensitivity', 'moderate')
      `).run(crypto.randomUUID(), ehrUuid, homeHospitalId, lp.allergies);
    }

    if (lp.chronic_conditions && lp.chronic_conditions !== 'None documented') {
      sqliteDb.prepare(`
        INSERT OR IGNORE INTO diagnoses (id, patient_id, hospital_id, clinician_id, icd11_code, title, severity, clinical_status)
        VALUES (?, ?, ?, 'usr-doctor-01', 'MG30', ?, 'moderate', 'chronic')
      `).run(crypto.randomUUID(), ehrUuid, homeHospitalId, lp.chronic_conditions);
    }

    // Backfill prescriptions
    const legacyRx = sqliteDb.prepare('SELECT * FROM prescriptions WHERE patient_id = ?').all(lp.id) as any[];
    for (const rx of legacyRx) {
      sqliteDb.prepare(`
        INSERT OR IGNORE INTO ehr_prescriptions (
          id, patient_id, doctorian_id, hospital_id, prescriber_id, prescriber_name,
          medication_name, dosage, frequency, route, duration, instructions, status, adherence_percent
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        rx.id,
        ehrUuid,
        effectiveDri,
        homeHospitalId,
        rx.prescriber_id || 'usr-doctor-01',
        rx.prescriber_name || 'Attending Clinician',
        rx.medication_name,
        rx.dosage,
        rx.frequency,
        rx.route || 'Oral',
        rx.duration,
        rx.instructions || '',
        rx.status || 'active',
        rx.adherence_percent ?? 95
      );
    }

    // Backfill lab results
    const legacyLabs = sqliteDb.prepare('SELECT * FROM lab_results WHERE patient_id = ?').all(lp.id) as any[];
    for (const lb of legacyLabs) {
      sqliteDb.prepare(`
        INSERT OR IGNORE INTO ehr_lab_results (
          id, patient_id, doctorian_id, hospital_id, performed_by, verified_by,
          test_name, category, result_value, unit, reference_range, interpretation, reported_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        lb.id,
        ehrUuid,
        effectiveDri,
        homeHospitalId,
        lb.ordered_by || 'Laboratory Officer',
        lb.reviewed_by || null,
        lb.test_name,
        lb.category || 'General',
        lb.result_value,
        lb.unit || '',
        lb.reference_range || 'See guideline',
        lb.interpretation || 'Normal',
        lb.created_at || new Date().toISOString()
      );
    }

    // Backfill vital signs
    const legacyVitals = sqliteDb.prepare('SELECT * FROM vital_signs WHERE patient_id = ?').all(lp.id) as any[];
    for (const vt of legacyVitals) {
      const statusFlag = vt.spo2 < 92 || vt.systolic_bp >= 160 || vt.heart_rate >= 130
        ? 'Critical'
        : vt.systolic_bp >= 140 || vt.temperature >= 38.0
        ? 'Attention'
        : 'Stable';
      sqliteDb.prepare(`
        INSERT OR IGNORE INTO ehr_vital_signs (
          id, patient_id, doctorian_id, hospital_id, recorded_by,
          heart_rate, systolic_bp, diastolic_bp, spo2, temperature, respiratory_rate, status_flag, notes, recorded_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        vt.id,
        ehrUuid,
        effectiveDri,
        homeHospitalId,
        vt.recorded_by || 'Triage Nurse',
        vt.heart_rate,
        vt.systolic_bp,
        vt.diastolic_bp,
        vt.spo2,
        vt.temperature,
        vt.respiratory_rate || 18,
        statusFlag,
        vt.notes || '',
        vt.recorded_at || new Date().toISOString()
      );
    }
  }

  // Seed initial consultation + encounter for DRI-UG-0000247 if none exist
  const patGrace = sqliteDb.prepare("SELECT id, doctorian_id, home_hospital_id FROM ehr_patients WHERE doctorian_id = 'DRI-UG-0000247'").get() as any;
  if (patGrace) {
    const cCount = (sqliteDb.prepare('SELECT COUNT(*) as cnt FROM consultations WHERE patient_id = ?').get(patGrace.id) as { cnt: number }).cnt;
    if (cCount === 0) {
      const encId = 'enc-seed-grace-001';
      sqliteDb.prepare(`
        INSERT OR IGNORE INTO encounters (id, patient_id, doctorian_id, hospital_id, clinician_id, clinician_name, encounter_type, chief_complaint, triage_level, status)
        VALUES (?, ?, ?, ?, 'usr-doctor-01', 'Dr. Sarah M. Nakitto', 'outpatient', 'Routine asthma review & respiratory follow-up', 'Routine', 'completed')
      `).run(encId, patGrace.id, patGrace.doctorian_id, patGrace.home_hospital_id);

      sqliteDb.prepare(`
        INSERT OR IGNORE INTO consultations (
          id, encounter_id, patient_id, doctorian_id, hospital_id, clinician_id, clinician_name, specialty,
          subjective, objective, assessment, plan, follow_up_date, follow_up_instructions, status
        ) VALUES (?, ?, ?, ?, ?, 'usr-doctor-01', 'Dr. Sarah M. Nakitto', 'Internal Medicine & Infectious Diseases',
          'Patient reports mild nocturnal wheezing 1x/week; no fever or chest pain.',
          'BP 118/76 mmHg, HR 74 bpm, SpO2 98% on room air, clear bilateral air entry.',
          'Well-controlled mild intermittent bronchial asthma; post-URI recovery.',
          'Continue rescue Salbutamol inhaler PRN, complete remaining antibiotic course, return for spirometry review.',
          '2026-12-21', 'Return to Mulago Outpatient Clinic in 14 days for peak flow check or earlier if SpO2 < 94%.', 'finalized'
        )
      `).run('cons-seed-grace-001', encId, patGrace.id, patGrace.doctorian_id, patGrace.home_hospital_id);

      sqliteDb.prepare(`
        INSERT OR IGNORE INTO patient_access_grants (
          id, patient_id, doctorian_id, hospital_id, granted_to_user_id, granted_by_user_id,
          grant_type, access_scopes_json, reason, expires_at
        ) VALUES (
          'grant-seed-mbarara-001', ?, ?, 'hosp-mbarara-002', 'usr-doctor-01', 'usr-patient-01',
          'explicit_consent', '["demographics","vitals","consultations","prescriptions","labs","diagnoses","allergies"]',
          'Patient-authorized specialist follow-up sharing with Mbarara Regional Referral Hospital',
          '2027-12-31T23:59:59Z'
        )
      `).run(patGrace.id, patGrace.doctorian_id);
    }
  }

  // Record migration tracking metadata for SQLite mirror
  const migVersion = '006';
  sqliteDb.prepare(`
    INSERT OR IGNORE INTO schema_migrations (version, name, checksum, execution_ms)
    VALUES (?, 'enterprise_ehr_sqlite_parity_v1', ?, 1)
  `).run(migVersion, sha256Hex('enterprise_ehr_sqlite_parity_v1'));
}

export function getMigrationStatus() {
  const migrations = sqliteDb.prepare('SELECT * FROM schema_migrations ORDER BY version ASC').all();
  return {
    postgresqlConfigured: Boolean(process.env.SQL_HOST && process.env.SQL_DB_NAME),
    pgAvailable: Boolean(pgAvailable),
    migrations
  };
}
