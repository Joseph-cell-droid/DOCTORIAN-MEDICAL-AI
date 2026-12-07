-- Rollback 004: Drop normalized clinical EHR tables (legacy tables untouched)
DROP TABLE IF EXISTS medical_documents CASCADE;
DROP TABLE IF EXISTS ehr_lab_results CASCADE;
DROP TABLE IF EXISTS lab_orders CASCADE;
DROP TABLE IF EXISTS medication_administrations CASCADE;
DROP TABLE IF EXISTS ehr_prescriptions CASCADE;
DROP TABLE IF EXISTS allergies CASCADE;
DROP TABLE IF EXISTS diagnoses CASCADE;
DROP TABLE IF EXISTS consultations CASCADE;
DROP TABLE IF EXISTS encounters CASCADE;
UPDATE schema_migrations SET rolled_back_at = NOW() WHERE version = '004';
