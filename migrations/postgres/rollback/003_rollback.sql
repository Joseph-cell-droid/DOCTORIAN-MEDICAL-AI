-- Rollback 003: Disable RLS policies and drop patient_access_grants
DROP POLICY IF EXISTS rls_patient_grants_isolation ON patient_access_grants;
DROP POLICY IF EXISTS rls_ehr_patients_isolation ON ehr_patients;
ALTER TABLE IF EXISTS ehr_patients DISABLE ROW LEVEL SECURITY;
DROP TABLE IF EXISTS patient_access_grants CASCADE;
DROP FUNCTION IF EXISTS app_patient_access_allowed(UUID, UUID);
UPDATE schema_migrations SET rolled_back_at = NOW() WHERE version = '003';
