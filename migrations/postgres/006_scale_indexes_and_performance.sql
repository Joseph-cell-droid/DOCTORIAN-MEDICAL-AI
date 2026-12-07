-- Migration 006: High-Scale Indexes for 1,000,000+ Patients & 80,000 Concurrent Users

CREATE INDEX IF NOT EXISTS idx_ehr_patients_doctorian_id ON ehr_patients (doctorian_id);
CREATE INDEX IF NOT EXISTS idx_ehr_patients_home_hospital_updated ON ehr_patients (home_hospital_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ehr_patients_user_id ON ehr_patients (user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ehr_patients_nin_hash ON ehr_patients (national_id_hash) WHERE national_id_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ehr_patients_phone ON ehr_patients (phone) WHERE phone IS NOT NULL;

DO $$
BEGIN
  CREATE INDEX IF NOT EXISTS idx_ehr_patients_fullname_trgm ON ehr_patients USING GIN (full_name gin_trgm_ops);
EXCEPTION WHEN undefined_object THEN
  CREATE INDEX IF NOT EXISTS idx_ehr_patients_fullname_lower ON ehr_patients (LOWER(full_name));
END $$;

CREATE INDEX IF NOT EXISTS idx_hospital_memberships_user_active ON hospital_memberships (user_id, status, hospital_id);
CREATE INDEX IF NOT EXISTS idx_patient_grants_active ON patient_access_grants (patient_id, hospital_id, expires_at) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_encounters_patient_started ON encounters (patient_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_consultations_patient_created ON consultations (patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_diagnoses_patient_status ON diagnoses (patient_id, clinical_status);
CREATE INDEX IF NOT EXISTS idx_allergies_patient_active ON allergies (patient_id, status);
CREATE INDEX IF NOT EXISTS idx_ehr_rx_patient_status ON ehr_prescriptions (patient_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_med_admin_rx_time ON medication_administrations (prescription_id, administered_at DESC);
CREATE INDEX IF NOT EXISTS idx_lab_orders_patient_status ON lab_orders (patient_id, status, ordered_at DESC);
CREATE INDEX IF NOT EXISTS idx_ehr_lab_results_patient_time ON ehr_lab_results (patient_id, reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_medical_docs_patient_time ON medical_documents (patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vital_signs_patient_recorded ON ehr_vital_signs (patient_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_vital_signs_idempotency ON ehr_vital_signs (idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_patient_created ON audit_logs_immutable (patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_hospital_created ON audit_logs_immutable (hospital_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_conflicts_pending ON sync_conflicts (patient_id, resolution_status, created_at DESC);
