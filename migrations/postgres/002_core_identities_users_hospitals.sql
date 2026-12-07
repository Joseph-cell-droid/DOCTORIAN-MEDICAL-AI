-- Migration 002: Hospitals, Roles, Memberships, Permanent Doctorian Patient Identity (DRI-UG-XXXXXXX)
-- Additive migration: preserves all existing tables and rows

CREATE TABLE IF NOT EXISTS hospitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  facility_level TEXT NOT NULL DEFAULT 'Regional Referral Hospital',
  district TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Central',
  country TEXT NOT NULL DEFAULT 'Uganda',
  gps_lat DOUBLE PRECISION,
  gps_lng DOUBLE PRECISION,
  bed_capacity INTEGER NOT NULL DEFAULT 500,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Additive columns on legacy users table if present
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') THEN
    ALTER TABLE users ADD COLUMN IF NOT EXISTS uuid_id UUID DEFAULT gen_random_uuid();
    ALTER TABLE users ADD COLUMN IF NOT EXISTS primary_hospital_id UUID REFERENCES hospitals(id);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_required BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret_encrypted TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS account_verified_at TIMESTAMPTZ;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS dppa_consent_accepted_at TIMESTAMPTZ;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS license_number TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS specialty TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS hospital_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  hospital_id UUID NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN (
    'patient', 'doctor', 'nurse', 'laboratory', 'pharmacist', 'hospital_admin', 'system_admin'
  )),
  department TEXT,
  license_number TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'suspended', 'revoked')),
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, hospital_id, role)
);

CREATE SEQUENCE IF NOT EXISTS dri_ug_seq START WITH 247 INCREMENT BY 1;

CREATE OR REPLACE FUNCTION generate_doctorian_patient_id()
RETURNS TEXT AS $$
DECLARE
  seq_val BIGINT;
BEGIN
  seq_val := nextval('dri_ug_seq');
  RETURN 'DRI-UG-' || LPAD(seq_val::TEXT, 7, '0');
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS ehr_patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_patient_id TEXT UNIQUE,
  doctorian_id TEXT UNIQUE NOT NULL DEFAULT generate_doctorian_patient_id(),
  user_id TEXT,
  home_hospital_id UUID REFERENCES hospitals(id),
  full_name TEXT NOT NULL,
  date_of_birth DATE,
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
  risk_tier TEXT NOT NULL DEFAULT 'Stable' CHECK (risk_tier IN ('Stable', 'Attention', 'Critical')),
  identity_verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (
    identity_verification_status IN ('unverified', 'phone_verified', 'nin_verified', 'biometric_verified')
  ),
  merged_into_patient_id UUID REFERENCES ehr_patients(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patient_identity_duplicates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE CASCADE,
  duplicate_patient_id UUID NOT NULL REFERENCES ehr_patients(id) ON DELETE CASCADE,
  match_score REAL NOT NULL DEFAULT 0,
  match_reasons_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  resolution_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    resolution_status IN ('pending', 'merged', 'confirmed_distinct', 'dismissed')
  ),
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (primary_patient_id, duplicate_patient_id)
);
