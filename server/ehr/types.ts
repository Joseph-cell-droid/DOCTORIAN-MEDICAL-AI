export type EhrRole =
  | 'patient'
  | 'doctor'
  | 'nurse'
  | 'laboratory'
  | 'pharmacist'
  | 'hospital_admin'
  | 'system_admin'
  | 'admin'
  | 'guest';

export type AccessScope =
  | 'demographics'
  | 'vitals'
  | 'encounters'
  | 'consultations'
  | 'diagnoses'
  | 'allergies'
  | 'prescriptions'
  | 'labs'
  | 'documents'
  | 'full_ehr';

export type IdentityVerificationStatus =
  | 'unverified'
  | 'phone_verified'
  | 'nin_verified'
  | 'biometric_verified';

export interface EhrActorContext {
  userId: string;
  email: string;
  displayName: string;
  role: EhrRole;
  hospitalId?: string | null;
  hospitalName?: string | null;
  licenseNumber?: string | null;
  mfaVerified?: boolean;
  unverifiedHospitalContext?: boolean;
  ip?: string;
  deviceId?: string;
}

export interface AccessDecision {
  allowed: boolean;
  mode: 'self' | 'system_admin' | 'same_hospital' | 'explicit_consent' | 'emergency_break_glass' | 'denied';
  scopes: AccessScope[];
  grantId?: string;
  hospitalId?: string | null;
  expiresAt?: string | null;
  reason?: string;
}

export const ALL_EHR_SCOPES: AccessScope[] = [
  'demographics',
  'vitals',
  'encounters',
  'consultations',
  'diagnoses',
  'allergies',
  'prescriptions',
  'labs',
  'documents',
  'full_ehr'
];

export const PRIVILEGED_ROLES: ReadonlySet<string> = new Set([
  'doctor',
  'nurse',
  'laboratory',
  'pharmacist',
  'hospital_admin',
  'system_admin',
  'admin'
]);

export function normalizeEhrRole(role?: string | null): EhrRole {
  const r = String(role || 'patient').trim().toLowerCase();
  if (r === 'admin') return 'system_admin';
  if (
    r === 'patient' ||
    r === 'doctor' ||
    r === 'nurse' ||
    r === 'laboratory' ||
    r === 'pharmacist' ||
    r === 'hospital_admin' ||
    r === 'system_admin' ||
    r === 'guest'
  ) {
    return r;
  }
  return 'patient';
}
