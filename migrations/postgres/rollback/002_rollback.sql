-- Rollback 002: Rollback enterprise identity & hospital tables (legacy users & patients untouched)
DROP TABLE IF EXISTS patient_identity_duplicates CASCADE;
DROP TABLE IF EXISTS ehr_patients CASCADE;
DROP FUNCTION IF EXISTS generate_doctorian_patient_id();
DROP SEQUENCE IF EXISTS dri_ug_seq;
DROP TABLE IF EXISTS hospital_memberships CASCADE;
DROP TABLE IF EXISTS hospitals CASCADE;
UPDATE schema_migrations SET rolled_back_at = NOW() WHERE version = '002';
