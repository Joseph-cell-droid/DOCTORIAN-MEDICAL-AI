-- Migration 003: Multi-Hospital Access Grants, Consent Management, Emergency Break-Glass & PostgreSQL RLS

CREATE TABLE IF NOT EXISTS patient_access_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE CASCADE,
  doctorian_id TEXT NOT NULL,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  granted_to_user_id TEXT,
  granted_by_user_id TEXT NOT NULL,
  grant_type TEXT NOT NULL CHECK (
    grant_type IN ('explicit_consent', 'hospital_care', 'emergency_break_glass', 'referral')
  ),
  access_scopes JSONB NOT NULL DEFAULT '["demographics","vitals","consultations","prescriptions","labs"]'::jsonb,
  reason TEXT,
  consent_version TEXT NOT NULL DEFAULT 'UG-DPPA-2019-v1',
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper function used by PostgreSQL Row-Level Security policies
-- Expects session parameters set per transaction via SET LOCAL:
--   app.current_user_id, app.current_role, app.current_hospital_id
CREATE OR REPLACE FUNCTION app_patient_access_allowed(p_patient_id UUID, p_record_hospital_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_user_id TEXT := NULLIF(current_setting('app.current_user_id', true), '');
  v_role TEXT := NULLIF(current_setting('app.current_role', true), '');
  v_hospital_id TEXT := NULLIF(current_setting('app.current_hospital_id', true), '');
BEGIN
  IF v_role IN ('system_admin', 'admin') THEN
    RETURN TRUE;
  END IF;

  IF v_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Patient accessing own record
  IF v_role = 'patient' THEN
    RETURN EXISTS (
      SELECT 1 FROM ehr_patients ep
      WHERE ep.id = p_patient_id AND ep.user_id = v_user_id
    );
  END IF;

  -- Hospital isolation: clinician in the same home/record hospital
  IF v_hospital_id IS NOT NULL AND p_record_hospital_id IS NOT NULL AND v_hospital_id::UUID = p_record_hospital_id THEN
    IF EXISTS (
      SELECT 1 FROM hospital_memberships hm
      WHERE hm.user_id = v_user_id
        AND hm.hospital_id = p_record_hospital_id
        AND hm.status = 'active'
    ) THEN
      RETURN TRUE;
    END IF;
  END IF;

  -- Cross-hospital explicit patient consent or active emergency break-glass grant
  RETURN EXISTS (
    SELECT 1 FROM patient_access_grants g
    WHERE g.patient_id = p_patient_id
      AND g.revoked_at IS NULL
      AND (g.expires_at IS NULL OR g.expires_at > NOW())
      AND (
        (v_hospital_id IS NOT NULL AND g.hospital_id = v_hospital_id::UUID)
        OR g.granted_to_user_id = v_user_id
      )
  );
END;
$$ LANGUAGE plpgsql STABLE;

ALTER TABLE ehr_patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_access_grants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ehr_patients_isolation ON ehr_patients;
CREATE POLICY rls_ehr_patients_isolation ON ehr_patients
  USING (app_patient_access_allowed(id, home_hospital_id));

DROP POLICY IF EXISTS rls_patient_grants_isolation ON patient_access_grants;
CREATE POLICY rls_patient_grants_isolation ON patient_access_grants
  USING (
    current_setting('app.current_role', true) IN ('system_admin', 'admin')
    OR granted_by_user_id = current_setting('app.current_user_id', true)
    OR granted_to_user_id = current_setting('app.current_user_id', true)
    OR (
      NULLIF(current_setting('app.current_hospital_id', true), '') IS NOT NULL
      AND hospital_id = NULLIF(current_setting('app.current_hospital_id', true), '')::UUID
    )
    OR EXISTS (
      SELECT 1 FROM ehr_patients ep
      WHERE ep.id = patient_access_grants.patient_id
        AND ep.user_id = current_setting('app.current_user_id', true)
    )
  );
