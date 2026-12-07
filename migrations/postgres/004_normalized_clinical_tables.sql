-- Migration 004: Normalized Clinical Tables with Foreign Keys, Versioning, Idempotency & RLS

CREATE TABLE IF NOT EXISTS encounters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  doctorian_id TEXT NOT NULL,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE RESTRICT,
  clinician_id TEXT NOT NULL,
  clinician_name TEXT NOT NULL,
  encounter_type TEXT NOT NULL CHECK (encounter_type IN ('outpatient', 'inpatient', 'emergency', 'telemedicine', 'lab_visit', 'pharmacy_dispense')),
  chief_complaint TEXT,
  triage_level TEXT NOT NULL DEFAULT 'Routine' CHECK (triage_level IN ('Routine', 'Urgent', 'Emergency')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planned', 'active', 'completed', 'cancelled')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  version INTEGER NOT NULL DEFAULT 1,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS consultations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  encounter_id UUID REFERENCES encounters(id) ON DELETE SET NULL,
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  doctorian_id TEXT NOT NULL,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE RESTRICT,
  clinician_id TEXT NOT NULL,
  clinician_name TEXT NOT NULL,
  specialty TEXT,
  subjective TEXT,
  objective TEXT,
  assessment TEXT,
  plan TEXT,
  follow_up_date DATE,
  follow_up_instructions TEXT,
  clinical_notes_encrypted TEXT,
  status TEXT NOT NULL DEFAULT 'finalized' CHECK (status IN ('draft', 'finalized', 'amended')),
  version INTEGER NOT NULL DEFAULT 1,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS diagnoses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  encounter_id UUID REFERENCES encounters(id) ON DELETE SET NULL,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE RESTRICT,
  clinician_id TEXT NOT NULL,
  icd11_code TEXT,
  title TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'moderate' CHECK (severity IN ('mild', 'moderate', 'severe', 'critical')),
  clinical_status TEXT NOT NULL DEFAULT 'active' CHECK (clinical_status IN ('active', 'resolved', 'chronic', 'ruled_out')),
  onset_date DATE,
  notes TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS allergies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE RESTRICT,
  recorded_by TEXT NOT NULL,
  allergen TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'medication' CHECK (category IN ('medication', 'food', 'environment', 'latex', 'other')),
  reaction TEXT,
  severity TEXT NOT NULL DEFAULT 'moderate' CHECK (severity IN ('mild', 'moderate', 'severe', 'life_threatening')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'resolved')),
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ehr_prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  doctorian_id TEXT NOT NULL,
  encounter_id UUID REFERENCES encounters(id) ON DELETE SET NULL,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE RESTRICT,
  prescriber_id TEXT NOT NULL,
  prescriber_name TEXT NOT NULL,
  medication_name TEXT NOT NULL,
  dosage TEXT NOT NULL,
  frequency TEXT NOT NULL,
  route TEXT NOT NULL DEFAULT 'Oral',
  duration TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 30,
  instructions TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending_approval', 'active', 'dispensed', 'completed', 'discontinued')),
  adherence_percent INTEGER NOT NULL DEFAULT 95 CHECK (adherence_percent BETWEEN 0 AND 100),
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  version INTEGER NOT NULL DEFAULT 1,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS medication_administrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id UUID NOT NULL REFERENCES ehr_prescriptions(id) ON DELETE RESTRICT,
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE RESTRICT,
  administered_by TEXT NOT NULL,
  administered_by_name TEXT NOT NULL,
  dose_given TEXT NOT NULL,
  route TEXT NOT NULL DEFAULT 'Oral',
  status TEXT NOT NULL DEFAULT 'given' CHECK (status IN ('given', 'held', 'refused', 'missed')),
  notes TEXT,
  administered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  idempotency_key TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS lab_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  doctorian_id TEXT NOT NULL,
  encounter_id UUID REFERENCES encounters(id) ON DELETE SET NULL,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE RESTRICT,
  ordered_by TEXT NOT NULL,
  ordered_by_name TEXT NOT NULL,
  test_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  priority TEXT NOT NULL DEFAULT 'routine' CHECK (priority IN ('routine', 'urgent', 'stat')),
  status TEXT NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered', 'sample_collected', 'in_progress', 'completed', 'cancelled')),
  clinical_notes TEXT,
  ordered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  version INTEGER NOT NULL DEFAULT 1,
  idempotency_key TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS ehr_lab_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lab_order_id UUID REFERENCES lab_orders(id) ON DELETE SET NULL,
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  doctorian_id TEXT NOT NULL,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE RESTRICT,
  performed_by TEXT NOT NULL,
  verified_by TEXT,
  test_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  result_value TEXT NOT NULL,
  unit TEXT DEFAULT '',
  reference_range TEXT NOT NULL DEFAULT 'See clinical guideline',
  interpretation TEXT NOT NULL DEFAULT 'Normal' CHECK (interpretation IN ('Normal', 'Attention', 'Critical')),
  notes TEXT,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  version INTEGER NOT NULL DEFAULT 1,
  idempotency_key TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS medical_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE RESTRICT,
  encounter_id UUID REFERENCES encounters(id) ON DELETE SET NULL,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE RESTRICT,
  uploaded_by TEXT NOT NULL,
  document_type TEXT NOT NULL DEFAULT 'clinical_report',
  title TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  storage_key TEXT NOT NULL,
  checksum_sha256 TEXT NOT NULL,
  encryption_alg TEXT NOT NULL DEFAULT 'AES-256-GCM',
  encrypted_dek TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  idempotency_key TEXT UNIQUE
);

-- Enable RLS across clinical tables
ALTER TABLE encounters ENABLE ROW LEVEL SECURITY;
ALTER TABLE consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE diagnoses ENABLE ROW LEVEL SECURITY;
ALTER TABLE allergies ENABLE ROW LEVEL SECURITY;
ALTER TABLE ehr_prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE medication_administrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE lab_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE ehr_lab_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE medical_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_encounters ON encounters;
CREATE POLICY rls_encounters ON encounters USING (app_patient_access_allowed(patient_id, hospital_id));

DROP POLICY IF EXISTS rls_consultations ON consultations;
CREATE POLICY rls_consultations ON consultations USING (app_patient_access_allowed(patient_id, hospital_id));

DROP POLICY IF EXISTS rls_diagnoses ON diagnoses;
CREATE POLICY rls_diagnoses ON diagnoses USING (app_patient_access_allowed(patient_id, hospital_id));

DROP POLICY IF EXISTS rls_allergies ON allergies;
CREATE POLICY rls_allergies ON allergies USING (app_patient_access_allowed(patient_id, hospital_id));

DROP POLICY IF EXISTS rls_prescriptions ON ehr_prescriptions;
CREATE POLICY rls_prescriptions ON ehr_prescriptions USING (app_patient_access_allowed(patient_id, hospital_id));

DROP POLICY IF EXISTS rls_med_admin ON medication_administrations;
CREATE POLICY rls_med_admin ON medication_administrations USING (app_patient_access_allowed(patient_id, hospital_id));

DROP POLICY IF EXISTS rls_lab_orders ON lab_orders;
CREATE POLICY rls_lab_orders ON lab_orders USING (app_patient_access_allowed(patient_id, hospital_id));

DROP POLICY IF EXISTS rls_lab_results ON ehr_lab_results;
CREATE POLICY rls_lab_results ON ehr_lab_results USING (app_patient_access_allowed(patient_id, hospital_id));

DROP POLICY IF EXISTS rls_medical_docs ON medical_documents;
CREATE POLICY rls_medical_docs ON medical_documents USING (app_patient_access_allowed(patient_id, hospital_id));
