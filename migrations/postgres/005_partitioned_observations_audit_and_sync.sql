-- Migration 005: Partitioned High-Volume Vital Signs & Immutable Hash-Chained Audit Logs + Sync Queue

CREATE TABLE IF NOT EXISTS ehr_vital_signs (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  doctorian_id TEXT NOT NULL,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE SET NULL,
  recorded_by TEXT NOT NULL,
  heart_rate INTEGER NOT NULL,
  systolic_bp INTEGER NOT NULL,
  diastolic_bp INTEGER NOT NULL,
  spo2 INTEGER NOT NULL,
  temperature REAL NOT NULL,
  respiratory_rate INTEGER NOT NULL DEFAULT 18,
  weight_kg REAL,
  height_cm REAL,
  status_flag TEXT NOT NULL DEFAULT 'Stable' CHECK (status_flag IN ('Stable', 'Attention', 'Critical')),
  notes TEXT,
  device_id TEXT,
  idempotency_key TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, recorded_at)
) PARTITION BY RANGE (recorded_at);

CREATE TABLE IF NOT EXISTS ehr_vital_signs_2025 PARTITION OF ehr_vital_signs
  FOR VALUES FROM ('2025-01-01 00:00:00+00') TO ('2026-01-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS ehr_vital_signs_2026 PARTITION OF ehr_vital_signs
  FOR VALUES FROM ('2026-01-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS ehr_vital_signs_2027 PARTITION OF ehr_vital_signs
  FOR VALUES FROM ('2027-01-01 00:00:00+00') TO ('2028-01-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS ehr_vital_signs_default PARTITION OF ehr_vital_signs DEFAULT;

ALTER TABLE ehr_vital_signs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_vital_signs ON ehr_vital_signs;
CREATE POLICY rls_vital_signs ON ehr_vital_signs USING (app_patient_access_allowed(patient_id, hospital_id));

-- Partitioned Tamper-Evident Audit Log Table
CREATE TABLE IF NOT EXISTS audit_logs_immutable (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  actor_id TEXT,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE SET NULL,
  patient_id UUID REFERENCES ehr_patients(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  break_glass BOOLEAN NOT NULL DEFAULT FALSE,
  dppa_purpose TEXT NOT NULL DEFAULT 'clinical_care',
  ip_address TEXT,
  device_id TEXT,
  details TEXT,
  prev_hash TEXT NOT NULL,
  entry_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE TABLE IF NOT EXISTS audit_logs_immutable_2026 PARTITION OF audit_logs_immutable
  FOR VALUES FROM ('2026-01-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS audit_logs_immutable_2027 PARTITION OF audit_logs_immutable
  FOR VALUES FROM ('2027-01-01 00:00:00+00') TO ('2028-01-01 00:00:00+00');
CREATE TABLE IF NOT EXISTS audit_logs_immutable_default PARTITION OF audit_logs_immutable DEFAULT;

CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs_immutable records cannot be updated or deleted (tamper-evident compliance).';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_audit_mutation ON audit_logs_immutable;
CREATE TRIGGER trg_prevent_audit_mutation
  BEFORE UPDATE OR DELETE ON audit_logs_immutable
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

-- Device Registrations & Offline Sync Queue / Conflict Resolution
CREATE TABLE IF NOT EXISTS device_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT UNIQUE NOT NULL,
  user_id TEXT NOT NULL,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE SET NULL,
  platform TEXT NOT NULL DEFAULT 'android',
  device_name TEXT,
  app_version TEXT,
  public_key_fingerprint TEXT,
  last_sync_at TIMESTAMPTZ,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS offline_sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT UNIQUE NOT NULL,
  device_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  patient_id UUID REFERENCES ehr_patients(id) ON DELETE SET NULL,
  hospital_id UUID REFERENCES hospitals(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('create', 'update', 'amend')),
  base_version INTEGER NOT NULL DEFAULT 1,
  server_version INTEGER,
  payload_json JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'applied' CHECK (status IN ('queued', 'applied', 'conflict', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sync_conflicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_operation_id UUID REFERENCES offline_sync_queue(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL,
  device_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  patient_id UUID REFERENCES ehr_patients(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  base_version INTEGER NOT NULL,
  server_version INTEGER NOT NULL,
  client_payload_json JSONB NOT NULL,
  server_snapshot_json JSONB NOT NULL,
  resolution_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    resolution_status IN ('pending', 'merged_as_addendum', 'accepted_client', 'kept_server')
  ),
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
