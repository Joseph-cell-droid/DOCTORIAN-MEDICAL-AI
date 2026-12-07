import crypto from 'crypto';
import { db as sqliteDb } from '../db.ts';
import { nextDoctorianId } from './pgAdapter.ts';
import { encryptSensitiveField, hashBlindIndex, maskNationalId } from './encryption.ts';
import { recordImmutableAudit } from './auditService.ts';
import { ehrJobQueue } from './jobQueue.ts';
import { ehrCache } from './redisCache.ts';
import type { EhrActorContext } from './types.ts';

function normalizePhone(phone?: string | null): string {
  return String(phone || '').replace(/[^\d]/g, '').slice(-9);
}

export function detectDuplicatePatientCandidates(input: {
  fullName: string;
  phone?: string | null;
  nationalId?: string | null;
  dateOfBirth?: string | null;
  email?: string | null;
  excludePatientId?: string;
}) {
  const candidates: Array<{ patient: any; score: number; reasons: string[] }> = [];
  const ninHash = hashBlindIndex(input.nationalId, 'nin');
  const cleanName = input.fullName.trim().toLowerCase();
  const phoneTail = normalizePhone(input.phone);

  const rows = sqliteDb
    .prepare('SELECT * FROM ehr_patients WHERE merged_into_patient_id IS NULL AND is_active = 1 LIMIT 500')
    .all() as any[];

  for (const row of rows) {
    if (input.excludePatientId && row.id === input.excludePatientId) continue;
    let score = 0;
    const reasons: string[] = [];

    if (ninHash && row.national_id_hash && row.national_id_hash === ninHash) {
      score += 0.95;
      reasons.push('Exact National ID (NIN) cryptographic hash match');
    }
    if (input.email && row.email && row.email.trim().toLowerCase() === input.email.trim().toLowerCase()) {
      score += 0.7;
      reasons.push('Exact registered email match');
    }
    if (phoneTail && phoneTail.length >= 9 && normalizePhone(row.phone) === phoneTail) {
      score += 0.5;
      reasons.push('Phone number match');
    }
    if (row.full_name && row.full_name.trim().toLowerCase() === cleanName) {
      score += 0.35;
      reasons.push('Exact full name match');
      if (input.dateOfBirth && row.date_of_birth && row.date_of_birth === input.dateOfBirth) {
        score += 0.45;
        reasons.push('Exact Date of Birth match');
      }
    }

    if (score >= 0.75) {
      candidates.push({ patient: sanitizePatientRow(row), score: Math.min(1, Number(score.toFixed(2))), reasons });
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
}

export function sanitizePatientRow(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    legacyPatientId: row.legacy_patient_id,
    doctorianId: row.doctorian_id,
    userId: row.user_id,
    homeHospitalId: row.home_hospital_id,
    fullName: row.full_name,
    dateOfBirth: row.date_of_birth,
    age: row.age,
    gender: row.gender,
    district: row.district,
    subCounty: row.sub_county,
    village: row.village,
    phone: row.phone,
    email: row.email,
    nationalIdMasked: maskNationalId(row.national_id_encrypted),
    bloodGroup: row.blood_group,
    allergiesSummary: row.allergies_summary,
    chronicConditionsSummary: row.chronic_conditions_summary,
    emergencyContactName: row.emergency_contact_name,
    emergencyContactPhone: row.emergency_contact_phone,
    riskTier: row.risk_tier,
    identityVerificationStatus: row.identity_verification_status,
    mergedIntoPatientId: row.merged_into_patient_id,
    isActive: Boolean(row.is_active),
    version: row.version || 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export async function registerPermanentPatientIdentity(params: {
  actor: EhrActorContext;
  fullName: string;
  dateOfBirth?: string | null;
  age?: number | null;
  gender?: string;
  district?: string;
  subCounty?: string | null;
  village?: string | null;
  phone?: string | null;
  email?: string | null;
  nationalId?: string | null;
  bloodGroup?: string;
  allergiesSummary?: string;
  chronicConditionsSummary?: string;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  homeHospitalId?: string | null;
  userId?: string | null;
  allowDuplicateOverride?: boolean;
}) {
  const duplicates = detectDuplicatePatientCandidates({
    fullName: params.fullName,
    phone: params.phone,
    nationalId: params.nationalId,
    dateOfBirth: params.dateOfBirth,
    email: params.email
  });

  if (duplicates.length > 0 && !params.allowDuplicateOverride) {
    return {
      duplicateDetected: true,
      duplicates,
      patient: null
    };
  }

  const id = crypto.randomUUID();
  const doctorianId = nextDoctorianId();
  const ninHash = hashBlindIndex(params.nationalId, 'nin');
  const ninEncrypted = encryptSensitiveField(params.nationalId);
  const hospitalId = params.homeHospitalId || params.actor.hospitalId || 'hosp-mulago-001';
  const verificationStatus = ninHash ? 'nin_verified' : params.phone ? 'phone_verified' : 'unverified';
  const legacyId = `pat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const tx = sqliteDb.transaction(() => {
    sqliteDb.prepare(`
      INSERT INTO ehr_patients (
        id, legacy_patient_id, doctorian_id, user_id, home_hospital_id, full_name,
        date_of_birth, age, gender, district, sub_county, village, phone, email,
        national_id_hash, national_id_encrypted, blood_group, allergies_summary,
        chronic_conditions_summary, emergency_contact_name, emergency_contact_phone,
        risk_tier, identity_verification_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Stable', ?)
    `).run(
      id,
      legacyId,
      doctorianId,
      params.userId || null,
      hospitalId,
      params.fullName.trim(),
      params.dateOfBirth || null,
      params.age ?? null,
      params.gender || 'Unknown',
      params.district || 'Kampala',
      params.subCounty || null,
      params.village || null,
      params.phone || null,
      params.email ? params.email.trim().toLowerCase() : null,
      ninHash,
      ninEncrypted,
      params.bloodGroup || 'Unknown',
      params.allergiesSummary || 'None documented',
      params.chronicConditionsSummary || 'None documented',
      params.emergencyContactName || null,
      params.emergencyContactPhone || null,
      verificationStatus
    );

    // Keep legacy `patients` table synced non-destructively for older dashboard modules
    sqliteDb.prepare(`
      INSERT OR IGNORE INTO patients (
        id, mrn, user_id, full_name, age, gender, district, phone, blood_group, allergies, chronic_conditions, risk_tier, assigned_clinician_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Stable', ?)
    `).run(
      legacyId,
      doctorianId,
      params.userId || null,
      params.fullName.trim(),
      params.age ?? 30,
      params.gender || 'Unknown',
      params.district || 'Kampala',
      params.phone || null,
      params.bloodGroup || 'Unknown',
      params.allergiesSummary || 'None documented',
      params.chronicConditionsSummary || 'None documented',
      params.actor.userId || null
    );

    for (const d of duplicates) {
      sqliteDb.prepare(`
        INSERT OR IGNORE INTO patient_identity_duplicates (
          id, primary_patient_id, duplicate_patient_id, match_score, match_reasons_json, resolution_status
        ) VALUES (?, ?, ?, ?, ?, 'pending')
      `).run(crypto.randomUUID(), d.patient.id, id, d.score, JSON.stringify(d.reasons));
    }
  });
  tx();

  recordImmutableAudit({
    actor: params.actor,
    hospitalId,
    patientId: id,
    action: 'DOCTORIAN_IDENTITY_REGISTERED',
    resourceType: 'ehr_patients',
    resourceId: doctorianId,
    dppaPurpose: 'patient_registration',
    details: `Assigned permanent ID ${doctorianId} (${verificationStatus})`
  });

  ehrJobQueue.enqueue('duplicate_scan', { patientId: id, doctorianId });
  await ehrCache.invalidatePrefix('ehr:search:');

  const created = sqliteDb.prepare('SELECT * FROM ehr_patients WHERE id = ?').get(id);
  return { duplicateDetected: false, duplicates, patient: sanitizePatientRow(created) };
}

export async function resolveDuplicateIdentity(params: {
  actor: EhrActorContext;
  primaryPatientId: string;
  duplicatePatientId: string;
  action: 'merge' | 'confirmed_distinct';
  notes?: string;
}) {
  const primary = sqliteDb.prepare('SELECT * FROM ehr_patients WHERE id = ?').get(params.primaryPatientId) as any;
  const dup = sqliteDb.prepare('SELECT * FROM ehr_patients WHERE id = ?').get(params.duplicatePatientId) as any;
  if (!primary || !dup) throw new Error('Patient identity record not found.');
  if (primary.id === dup.id) throw new Error('Cannot merge an identity into itself.');

  const nowIso = new Date().toISOString();
  const tx = sqliteDb.transaction(() => {
    if (params.action === 'merge') {
      // Reassign clinical history references safely to primary patient without deleting historical records
      for (const tbl of ['encounters', 'consultations', 'diagnoses', 'allergies', 'ehr_prescriptions', 'medication_administrations', 'lab_orders', 'ehr_lab_results', 'medical_documents', 'ehr_vital_signs', 'patient_access_grants']) {
        sqliteDb.prepare(`UPDATE ${tbl} SET patient_id = ? WHERE patient_id = ?`).run(primary.id, dup.id);
      }
      sqliteDb.prepare(`
        UPDATE ehr_patients
        SET merged_into_patient_id = ?, is_active = 0, updated_at = ?, version = version + 1
        WHERE id = ?
      `).run(primary.id, nowIso, dup.id);
    }

    sqliteDb.prepare(`
      INSERT INTO patient_identity_duplicates (
        id, primary_patient_id, duplicate_patient_id, match_score, match_reasons_json,
        resolution_status, resolved_by, resolved_at, notes
      ) VALUES (?, ?, ?, 1.0, '["Manual clinical identity review"]', ?, ?, ?, ?)
      ON CONFLICT(primary_patient_id, duplicate_patient_id) DO UPDATE SET
        resolution_status = excluded.resolution_status,
        resolved_by = excluded.resolved_by,
        resolved_at = excluded.resolved_at,
        notes = excluded.notes
    `).run(
      crypto.randomUUID(),
      primary.id,
      dup.id,
      params.action === 'merge' ? 'merged' : 'confirmed_distinct',
      params.actor.userId,
      nowIso,
      params.notes || ''
    );
  });
  tx();

  recordImmutableAudit({
    actor: params.actor,
    hospitalId: primary.home_hospital_id,
    patientId: primary.id,
    action: params.action === 'merge' ? 'IDENTITY_DUPLICATE_MERGED' : 'IDENTITY_CONFIRMED_DISTINCT',
    resourceType: 'ehr_patients',
    resourceId: `${primary.doctorian_id}<-${dup.doctorian_id}`,
    details: params.notes || `Resolution=${params.action}`
  });

  await ehrCache.invalidatePrefix(`ehr:patient:${primary.id}`);
  await ehrCache.invalidatePrefix(`ehr:patient:${dup.id}`);
  return {
    resolved: true,
    action: params.action,
    primaryDoctorianId: primary.doctorian_id,
    duplicateDoctorianId: dup.doctorian_id
  };
}
