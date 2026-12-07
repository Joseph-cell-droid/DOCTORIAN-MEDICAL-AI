-- Rollback 005: Only intended for pre-production migration rollback
DROP TABLE IF EXISTS sync_conflicts CASCADE;
DROP TABLE IF EXISTS offline_sync_queue CASCADE;
DROP TABLE IF EXISTS device_registrations CASCADE;
DROP TRIGGER IF EXISTS trg_prevent_audit_mutation ON audit_logs_immutable;
DROP FUNCTION IF EXISTS prevent_audit_mutation();
DROP TABLE IF EXISTS audit_logs_immutable CASCADE;
DROP TABLE IF EXISTS ehr_vital_signs CASCADE;
UPDATE schema_migrations SET rolled_back_at = NOW() WHERE version = '005';
