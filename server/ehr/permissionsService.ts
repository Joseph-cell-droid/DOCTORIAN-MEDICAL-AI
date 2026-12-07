import crypto from 'crypto';
import { db as sqliteDb } from '../db.ts';
import { recordImmutableAudit } from './auditService.ts';
import { ehrCache } from './redisCache.ts';
import {
  ALL_EHR_SCOPES,
  normalizeEhrRole,
  type AccessDecision,
  type AccessScope,
  type EhrActorContext
} from './types.ts';

export function getUserMemberships(userId: string) {
  return sqliteDb
    .prepare(`
      SELECT hm.*, h.name as hospital_name, h.code as hospital_code, h.district as hospital_district
      FROM hospital_memberships hm
      JOIN hospitals h ON h.id = hm.hospital_id
      WHERE hm.user_id = ? AND hm.status = 'active'
    `)
    .all(userId) as any[];
}

export function resolveActorHospitalId(actor: EhrActorContext, requestedHospitalId?: string | null): string | null {
  if (requestedHospitalId) return requestedHospitalId;
  if (actor.hospitalId) return actor.hospitalId;
  const memberships = getUserMemberships(actor.userId);
  if (memberships.length > 0) return memberships[0].hospital_id;
  // Match user facility string if present
  if (actor.hospitalName) {
    const h = sqliteDb
      .prepare('SELECT id FROM hospitals WHERE LOWER(name) LIKE LOWER(?) LIMIT 1')
      .get(`%${actor.hospitalName.split(' ')[0]}%`) as { id?: string } | undefined;
    if (h?.id) return h.id;
  }
  return null;
}

export function evaluatePatientAccess(
  actor: EhrActorContext,
  patientRow: any,
  requiredScope: AccessScope = 'demographics'
): AccessDecision {
  const role = normalizeEhrRole(actor.role);
  if (!patientRow || role === 'guest') {
    return { allowed: false, mode: 'denied', scopes: [], reason: 'Authentication required.' };
  }

  if (role === 'system_admin') {
    return {
      allowed: true,
      mode: 'system_admin',
      scopes: ALL_EHR_SCOPES,
      hospitalId: actor.hospitalId || patientRow.home_hospital_id
    };
  }

  // Patient accessing own Doctorian record
  if (role === 'patient') {
    const owns =
      (patientRow.user_id && patientRow.user_id === actor.userId) ||
      (patientRow.email && actor.email && patientRow.email.toLowerCase() === actor.email.toLowerCase());
    if (owns) {
      return {
        allowed: true,
        mode: 'self',
        scopes: ALL_EHR_SCOPES,
        hospitalId: patientRow.home_hospital_id
      };
    }
    return { allowed: false, mode: 'denied', scopes: [], reason: 'Patients may only access their own Doctorian record.' };
  }

  // Clinician / Hospital Staff checks
  if (actor.unverifiedHospitalContext) {
    return {
      allowed: false,
      mode: 'denied',
      scopes: [],
      reason: 'Active hospital context (x-hospital-id) is not an authorized hospital membership for your account.'
    };
  }

  const memberships = getUserMemberships(actor.userId);
  const verifiedMemberHospitalIds = new Set(memberships.map((m) => m.hospital_id));
  const effectiveHospitalIds =
    actor.hospitalId && verifiedMemberHospitalIds.has(actor.hospitalId)
      ? new Set([actor.hospitalId])
      : verifiedMemberHospitalIds;

  // Same home hospital isolation boundary (role-filtered least-privilege scopes)
  if (patientRow.home_hospital_id && effectiveHospitalIds.has(patientRow.home_hospital_id)) {
    const roleScopes = getRoleDefaultScopes(role);
    if (!roleScopes.includes(requiredScope) && !roleScopes.includes('full_ehr')) {
      return {
        allowed: false,
        mode: 'denied',
        scopes: roleScopes,
        reason: `Role '${role}' does not include scope '${requiredScope}'.`
      };
    }
    return {
      allowed: true,
      mode: 'same_hospital',
      scopes: roleScopes,
      hospitalId: patientRow.home_hospital_id
    };
  }

  // Cross-hospital access requires active, non-revoked, non-expired grant
  const nowIso = new Date().toISOString();
  const grants = sqliteDb
    .prepare(`
      SELECT * FROM patient_access_grants
      WHERE patient_id = ?
        AND revoked_at IS NULL
        AND (expires_at IS NULL OR expires_at > ?)
      ORDER BY created_at DESC
    `)
    .all(patientRow.id, nowIso) as any[];

  for (const grant of grants) {
    const matchesHospital = effectiveHospitalIds.has(grant.hospital_id);
    const matchesUser = grant.granted_to_user_id && grant.granted_to_user_id === actor.userId;
    if (!matchesHospital && !matchesUser) continue;

    let scopes: AccessScope[] = [];
    try {
      scopes = JSON.parse(grant.access_scopes_json || '[]');
    } catch {
      scopes = [];
    }
    const roleScopes = getRoleDefaultScopes(role);
    const effectiveScopes = scopes.filter((s) => s === 'full_ehr' || roleScopes.includes(s) || role === 'hospital_admin');
    const hasRequired =
      effectiveScopes.includes('full_ehr') ||
      effectiveScopes.includes(requiredScope) ||
      (scopes.includes('full_ehr') && roleScopes.includes(requiredScope));

    if (hasRequired) {
      return {
        allowed: true,
        mode: grant.grant_type === 'emergency_break_glass' ? 'emergency_break_glass' : 'explicit_consent',
        scopes: effectiveScopes.length > 0 ? effectiveScopes : scopes,
        grantId: grant.id,
        hospitalId: grant.hospital_id,
        expiresAt: grant.expires_at
      };
    }
  }

  return {
    allowed: false,
    mode: 'denied',
    scopes: [],
    reason: 'Cross-hospital isolation active. Explicit patient consent grant or emergency break-glass authorization is required.'
  };
}

export function getRoleDefaultScopes(role: string): AccessScope[] {
  const norm = normalizeEhrRole(role);
  switch (norm) {
    case 'doctor':
      return ALL_EHR_SCOPES;
    case 'nurse':
      return ['demographics', 'vitals', 'encounters', 'allergies', 'diagnoses', 'prescriptions', 'consultations'];
    case 'laboratory':
      return ['demographics', 'labs'];
    case 'pharmacist':
      return ['demographics', 'allergies', 'prescriptions'];
    case 'hospital_admin':
      return ['demographics', 'encounters', 'documents'];
    case 'system_admin':
      return ALL_EHR_SCOPES;
    default:
      return ['demographics'];
  }
}

export async function createAccessGrant(params: {
  actor: EhrActorContext;
  patientRow: any;
  hospitalId: string;
  grantedToUserId?: string | null;
  grantType: 'explicit_consent' | 'hospital_care' | 'referral' | 'emergency_break_glass';
  scopes: AccessScope[];
  reason: string;
  expiresInHours?: number;
}) {
  const role = normalizeEhrRole(params.actor.role);
  const isOwnerPatient = role === 'patient' && (
    params.patientRow.user_id === params.actor.userId ||
    (params.patientRow.email && params.patientRow.email.toLowerCase() === params.actor.email.toLowerCase())
  );

  if (params.grantType === 'emergency_break_glass') {
    if (!['doctor', 'nurse', 'hospital_admin', 'system_admin'].includes(role)) {
      throw new Error('Only licensed clinicians or hospital admins may invoke emergency break-glass access.');
    }
    if (!params.reason || params.reason.trim().length < 10) {
      throw new Error('Emergency break-glass access requires a clinical justification of at least 10 characters.');
    }
  } else if (!isOwnerPatient && !['hospital_admin', 'system_admin', 'doctor'].includes(role)) {
    throw new Error('Unauthorized to issue cross-hospital patient access grant.');
  }

  const hours = params.grantType === 'emergency_break_glass'
    ? Math.min(6, Math.max(1, Number(params.expiresInHours) || 2))
    : Math.max(1, Number(params.expiresInHours) || 720);
  const expiresAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
  const grantId = crypto.randomUUID();
  const cleanScopes = params.scopes.length > 0 ? params.scopes : ['demographics', 'vitals', 'consultations', 'prescriptions', 'labs'];

  sqliteDb.prepare(`
    INSERT INTO patient_access_grants (
      id, patient_id, doctorian_id, hospital_id, granted_to_user_id, granted_by_user_id,
      grant_type, access_scopes_json, reason, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    grantId,
    params.patientRow.id,
    params.patientRow.doctorian_id,
    params.hospitalId,
    params.grantedToUserId || null,
    params.actor.userId,
    params.grantType,
    JSON.stringify(cleanScopes),
    params.reason,
    expiresAt
  );

  recordImmutableAudit({
    actor: params.actor,
    hospitalId: params.hospitalId,
    patientId: params.patientRow.id,
    action: params.grantType === 'emergency_break_glass' ? 'EMERGENCY_BREAK_GLASS_GRANTED' : 'PATIENT_CONSENT_GRANTED',
    resourceType: 'patient_access_grants',
    resourceId: grantId,
    breakGlass: params.grantType === 'emergency_break_glass',
    dppaPurpose: params.grantType === 'emergency_break_glass' ? 'emergency_vital_interest' : 'explicit_patient_consent',
    details: `${params.grantType} for hospital ${params.hospitalId} scopes=${cleanScopes.join(',')} reason="${params.reason}" expires=${expiresAt}`
  });

  await ehrCache.invalidatePrefix(`ehr:patient:${params.patientRow.id}`);
  return sqliteDb.prepare('SELECT * FROM patient_access_grants WHERE id = ?').get(grantId);
}

export async function revokeAccessGrant(actor: EhrActorContext, grantId: string) {
  const grant = sqliteDb.prepare('SELECT * FROM patient_access_grants WHERE id = ?').get(grantId) as any;
  if (!grant) throw new Error('Access grant not found.');
  const patient = sqliteDb.prepare('SELECT * FROM ehr_patients WHERE id = ?').get(grant.patient_id) as any;
  const role = normalizeEhrRole(actor.role);
  const isOwner = patient && (patient.user_id === actor.userId || (patient.email && patient.email.toLowerCase() === actor.email.toLowerCase()));
  if (!isOwner && role !== 'system_admin' && role !== 'hospital_admin' && grant.granted_by_user_id !== actor.userId) {
    throw new Error('Not authorized to revoke this access grant.');
  }

  const nowIso = new Date().toISOString();
  sqliteDb.prepare('UPDATE patient_access_grants SET revoked_at = ? WHERE id = ?').run(nowIso, grantId);
  recordImmutableAudit({
    actor,
    hospitalId: grant.hospital_id,
    patientId: grant.patient_id,
    action: 'PATIENT_CONSENT_REVOKED',
    resourceType: 'patient_access_grants',
    resourceId: grantId,
    dppaPurpose: 'consent_withdrawal',
    details: `Revoked ${grant.grant_type} grant for hospital ${grant.hospital_id}`
  });
  await ehrCache.invalidatePrefix(`ehr:patient:${grant.patient_id}`);
  return { revoked: true, grantId, revokedAt: nowIso };
}
