import crypto from 'crypto';
import { db as sqliteDb } from '../db.ts';
import { ehrCache } from './redisCache.ts';
import { recordImmutableAudit } from './auditService.ts';
import { evaluatePatientAccess, resolveActorHospitalId } from './permissionsService.ts';
import { sanitizePatientRow } from './identityService.ts';
import { encryptSensitiveField, decryptSensitiveField, sha256Hex } from './encryption.ts';
import { ehrJobQueue } from './jobQueue.ts';
import type { EhrActorContext } from './types.ts';

export function findEhrPatient(identifier: string): any | null {
  const clean = String(identifier || '').trim();
  if (!clean) return null;
  return (
    sqliteDb.prepare('SELECT * FROM ehr_patients WHERE id = ? OR UPPER(doctorian_id) = UPPER(?) OR legacy_patient_id = ?').get(clean, clean, clean) ||
    sqliteDb.prepare('SELECT * FROM ehr_patients WHERE user_id = ?').get(clean) ||
    null
  );
}

export function resolvePatientForActor(actor: EhrActorContext): any | null {
  let pat = sqliteDb.prepare('SELECT * FROM ehr_patients WHERE user_id = ? AND merged_into_patient_id IS NULL').get(actor.userId) as any;
  if (!pat && actor.email) {
    pat = sqliteDb.prepare('SELECT * FROM ehr_patients WHERE LOWER(email) = LOWER(?) AND merged_into_patient_id IS NULL').get(actor.email) as any;
  }
  if (!pat && actor.displayName) {
    pat = sqliteDb.prepare('SELECT * FROM ehr_patients WHERE LOWER(full_name) = LOWER(?) AND merged_into_patient_id IS NULL').get(actor.displayName) as any;
  }
  return pat || null;
}

export async function searchPatients(actor: EhrActorContext, params: {
  q?: string;
  hospitalId?: string;
  riskTier?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 20));
  const offset = (page - 1) * limit;
  const q = String(params.q || '').trim();

  if (actor.role === 'patient') {
    const own = resolvePatientForActor(actor);
    return {
      patients: own ? [enrichPatientWithHospital(own)] : [],
      total: own ? 1 : 0,
      page: 1,
      limit,
      pages: 1
    };
  }

  const where: string[] = ['ep.merged_into_patient_id IS NULL', 'ep.is_active = 1'];
  const args: any[] = [];
  if (q) {
    where.push('(LOWER(ep.full_name) LIKE LOWER(?) OR UPPER(ep.doctorian_id) LIKE UPPER(?) OR ep.phone LIKE ?)');
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (params.hospitalId) {
    where.push('ep.home_hospital_id = ?');
    args.push(params.hospitalId);
  }
  if (params.riskTier && params.riskTier !== 'all') {
    where.push('ep.risk_tier = ?');
    args.push(params.riskTier);
  }

  const allMatching = sqliteDb
    .prepare(`
      SELECT ep.*, h.name as hospital_name, h.code as hospital_code, h.district as hospital_district
      FROM ehr_patients ep
      LEFT JOIN hospitals h ON h.id = ep.home_hospital_id
      WHERE ${where.join(' AND ')}
      ORDER BY ep.updated_at DESC
      LIMIT 500
    `)
    .all(...args) as any[];

  const authorized = allMatching.filter((row) => evaluatePatientAccess(actor, row, 'demographics').allowed);
  const sliced = authorized.slice(offset, offset + limit).map((row) => ({
    ...sanitizePatientRow(row),
    hospitalName: row.hospital_name || 'Mulago National Referral Hospital',
    hospitalCode: row.hospital_code || 'MULAGO-NRH',
    hospitalDistrict: row.hospital_district || row.district
  }));

  return {
    patients: sliced,
    total: authorized.length,
    page,
    limit,
    pages: Math.max(1, Math.ceil(authorized.length / limit))
  };
}

function enrichPatientWithHospital(row: any) {
  const h = row.home_hospital_id
    ? (sqliteDb.prepare('SELECT id, code, name, district, region, facility_level FROM hospitals WHERE id = ?').get(row.home_hospital_id) as any)
    : null;
  return {
    ...sanitizePatientRow(row),
    hospitalName: h?.name || 'Mulago National Referral Hospital',
    hospitalCode: h?.code || 'MULAGO-NRH',
    hospitalDistrict: h?.district || row.district,
    hospitalLevel: h?.facility_level || 'Regional Referral Hospital'
  };
}

export async function getFullPatientRecord(actor: EhrActorContext, identifier: string) {
  const patient = findEhrPatient(identifier);
  if (!patient) return { error: 'Patient record not found.', status: 404 };

  const decision = evaluatePatientAccess(actor, patient, 'demographics');
  if (!decision.allowed) {
    return { error: decision.reason || 'Access denied.', status: 403, patientId: patient.id, doctorianId: patient.doctorian_id };
  }

  const cacheKey = `ehr:patient:${patient.id}:${actor.role}:${actor.hospitalId || 'default'}`;
  const cached = await ehrCache.getJson<any>(cacheKey);
  if (cached) {
    return { status: 200, data: cached, cacheHit: true };
  }

  const scopes = new Set(decision.scopes);
  const full = scopes.has('full_ehr');

  const hospital = patient.home_hospital_id
    ? sqliteDb.prepare('SELECT * FROM hospitals WHERE id = ?').get(patient.home_hospital_id)
    : null;
  const linkedAccount = patient.user_id
    ? sqliteDb.prepare('SELECT id, email, display_name, role, phone, status, mfa_enabled, created_at FROM users WHERE id = ?').get(patient.user_id)
    : null;

  const encounters = (full || scopes.has('encounters'))
    ? sqliteDb.prepare('SELECT * FROM encounters WHERE patient_id = ? ORDER BY started_at DESC LIMIT 50').all(patient.id)
    : [];
  const consultationsRaw = (full || scopes.has('consultations'))
    ? sqliteDb.prepare('SELECT * FROM consultations WHERE patient_id = ? ORDER BY created_at DESC LIMIT 50').all(patient.id) as any[]
    : [];
  const consultations = consultationsRaw.map((c) => ({
    ...c,
    clinical_notes: c.clinical_notes_encrypted ? decryptSensitiveField(c.clinical_notes_encrypted) : null
  }));
  const diagnoses = (full || scopes.has('diagnoses'))
    ? sqliteDb.prepare('SELECT * FROM diagnoses WHERE patient_id = ? ORDER BY created_at DESC LIMIT 50').all(patient.id)
    : [];
  const allergies = (full || scopes.has('allergies'))
    ? sqliteDb.prepare('SELECT * FROM allergies WHERE patient_id = ? ORDER BY created_at DESC LIMIT 50').all(patient.id)
    : [];
  const prescriptions = (full || scopes.has('prescriptions'))
    ? sqliteDb.prepare('SELECT * FROM ehr_prescriptions WHERE patient_id = ? ORDER BY created_at DESC LIMIT 50').all(patient.id)
    : [];
  const administrations = (full || scopes.has('prescriptions'))
    ? sqliteDb.prepare('SELECT * FROM medication_administrations WHERE patient_id = ? ORDER BY administered_at DESC LIMIT 50').all(patient.id)
    : [];
  const labOrders = (full || scopes.has('labs'))
    ? sqliteDb.prepare('SELECT * FROM lab_orders WHERE patient_id = ? ORDER BY ordered_at DESC LIMIT 50').all(patient.id)
    : [];
  const labResults = (full || scopes.has('labs'))
    ? sqliteDb.prepare('SELECT * FROM ehr_lab_results WHERE patient_id = ? ORDER BY reported_at DESC LIMIT 50').all(patient.id)
    : [];
  const vitalSigns = (full || scopes.has('vitals'))
    ? sqliteDb.prepare('SELECT * FROM ehr_vital_signs WHERE patient_id = ? ORDER BY recorded_at DESC LIMIT 50').all(patient.id)
    : [];
  const documents = (full || scopes.has('documents'))
    ? sqliteDb.prepare('SELECT id, patient_id, encounter_id, hospital_id, uploaded_by, document_type, title, mime_type, size_bytes, checksum_sha256, encryption_alg, created_at FROM medical_documents WHERE patient_id = ? ORDER BY created_at DESC LIMIT 50').all(patient.id)
    : [];

  const grants = sqliteDb.prepare(`
    SELECT g.*, h.name as hospital_name, h.code as hospital_code
    FROM patient_access_grants g
    LEFT JOIN hospitals h ON h.id = g.hospital_id
    WHERE g.patient_id = ?
    ORDER BY g.created_at DESC
    LIMIT 30
  `).all(patient.id);

  const conflicts = sqliteDb.prepare(`
    SELECT * FROM sync_conflicts WHERE patient_id = ? AND resolution_status = 'pending' ORDER BY created_at DESC
  `).all(patient.id);

  // Build chronological unified medical timeline
  const timeline: any[] = [
    ...consultations.map((c) => ({
      id: c.id,
      kind: 'consultation',
      title: `Consultation · ${c.specialty || 'Clinical Review'}`,
      summary: c.assessment || c.plan || 'SOAP assessment documented',
      actor: c.clinician_name,
      timestamp: c.created_at,
      severity: 'normal'
    })),
    ...prescriptions.map((rx: any) => ({
      id: rx.id,
      kind: 'prescription',
      title: `Rx · ${rx.medication_name} (${rx.dosage})`,
      summary: `${rx.frequency} · ${rx.duration} · Status: ${rx.status}`,
      actor: rx.prescriber_name,
      timestamp: rx.created_at,
      severity: rx.status === 'active' ? 'normal' : 'info'
    })),
    ...labResults.map((lb: any) => ({
      id: lb.id,
      kind: 'lab',
      title: `Lab · ${lb.test_name}`,
      summary: `${lb.result_value} ${lb.unit || ''} (${lb.interpretation})`,
      actor: lb.performed_by,
      timestamp: lb.reported_at,
      severity: lb.interpretation === 'Critical' ? 'critical' : lb.interpretation === 'Attention' ? 'warning' : 'normal'
    })),
    ...vitalSigns.map((vt: any) => ({
      id: vt.id,
      kind: 'vitals',
      title: `Vitals · BP ${vt.systolic_bp}/${vt.diastolic_bp} · SpO2 ${vt.spo2}%`,
      summary: `HR ${vt.heart_rate} bpm · Temp ${vt.temperature}°C · ${vt.status_flag}`,
      actor: vt.recorded_by,
      timestamp: vt.recorded_at,
      severity: vt.status_flag === 'Critical' ? 'critical' : vt.status_flag === 'Attention' ? 'warning' : 'normal'
    }))
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const nextFollowUp = consultations.find((c) => c.follow_up_date) || null;
  const activePrescriptionsCount = prescriptions.filter((r: any) => r.status === 'active').length;
  const criticalLabsCount = labResults.filter((l: any) => l.interpretation === 'Critical').length;

  const responsePayload = {
    patient: sanitizePatientRow(patient),
    account: linkedAccount || null,
    hospital,
    access: decision,
    statistics: {
      activePrescriptions: activePrescriptionsCount,
      totalPrescriptions: prescriptions.length,
      consultationsCount: consultations.length,
      encountersCount: encounters.length,
      vitalsCount: vitalSigns.length,
      labResultsCount: labResults.length,
      criticalLabsCount,
      allergiesCount: allergies.length,
      activeDiagnosesCount: diagnoses.filter((d: any) => d.clinical_status === 'active' || d.clinical_status === 'chronic').length,
      pendingSyncConflicts: conflicts.length,
      nextFollowUpDate: nextFollowUp?.follow_up_date || null,
      nextFollowUpPlan: nextFollowUp?.follow_up_instructions || nextFollowUp?.plan || null
    },
    encounters,
    consultations,
    diagnoses,
    allergies,
    prescriptions,
    medicationAdministrations: administrations,
    labOrders,
    labResults,
    vitalSigns,
    documents,
    accessGrants: grants,
    syncConflicts: conflicts,
    timeline: timeline.slice(0, 40)
  };

  await ehrCache.setJson(cacheKey, responsePayload, 30);

  recordImmutableAudit({
    actor,
    hospitalId: decision.hospitalId || patient.home_hospital_id,
    patientId: patient.id,
    action: 'PATIENT_RECORD_VIEWED',
    resourceType: 'ehr_patients',
    resourceId: patient.doctorian_id,
    breakGlass: decision.mode === 'emergency_break_glass',
    dppaPurpose: decision.mode === 'emergency_break_glass' ? 'emergency_vital_interest' : 'clinical_care',
    details: `Mode=${decision.mode} Scopes=${decision.scopes.join(',')}`
  });

  return { status: 200, data: responsePayload, cacheHit: false };
}

export async function createConsultationRecord(actor: EhrActorContext, patientIdentifier: string, body: any) {
  const patient = findEhrPatient(patientIdentifier);
  if (!patient) return { status: 404, error: 'Patient not found.' };
  const decision = evaluatePatientAccess(actor, patient, 'consultations');
  if (!decision.allowed) return { status: 403, error: decision.reason };

  const idempotencyKey = body.idempotencyKey || crypto.randomUUID();
  const existing = sqliteDb.prepare('SELECT * FROM consultations WHERE idempotency_key = ?').get(idempotencyKey);
  if (existing) return { status: 200, consultation: existing, deduplicated: true };

  const hospitalId = resolveActorHospitalId(actor, body.hospitalId) || patient.home_hospital_id || 'hosp-mulago-001';
  const encounterId = body.encounterId || crypto.randomUUID();
  const consultationId = crypto.randomUUID();

  const tx = sqliteDb.transaction(() => {
    if (!body.encounterId) {
      sqliteDb.prepare(`
        INSERT INTO encounters (id, patient_id, doctorian_id, hospital_id, clinician_id, clinician_name, encounter_type, chief_complaint, triage_level, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')
      `).run(
        encounterId,
        patient.id,
        patient.doctorian_id,
        hospitalId,
        actor.userId,
        actor.displayName,
        body.encounterType || 'outpatient',
        body.subjective?.slice(0, 140) || 'Clinical consultation',
        body.triageLevel || 'Routine'
      );
    }

    sqliteDb.prepare(`
      INSERT INTO consultations (
        id, encounter_id, patient_id, doctorian_id, hospital_id, clinician_id, clinician_name, specialty,
        subjective, objective, assessment, plan, follow_up_date, follow_up_instructions, clinical_notes_encrypted, status, idempotency_key
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'finalized', ?)
    `).run(
      consultationId,
      encounterId,
      patient.id,
      patient.doctorian_id,
      hospitalId,
      actor.userId,
      actor.displayName,
      body.specialty || 'General Medicine',
      body.subjective || '',
      body.objective || '',
      body.assessment || '',
      body.plan || '',
      body.followUpDate || null,
      body.followUpInstructions || null,
      encryptSensitiveField(body.privateNotes || null),
      idempotencyKey
    );

    sqliteDb.prepare('UPDATE ehr_patients SET updated_at = CURRENT_TIMESTAMP, version = version + 1 WHERE id = ?').run(patient.id);
  });
  tx();

  recordImmutableAudit({
    actor,
    hospitalId,
    patientId: patient.id,
    action: 'CONSULTATION_CREATED',
    resourceType: 'consultations',
    resourceId: consultationId,
    breakGlass: decision.mode === 'emergency_break_glass',
    details: `Assessment: ${String(body.assessment || '').slice(0, 120)}`
  });

  await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
  return { status: 201, consultation: sqliteDb.prepare('SELECT * FROM consultations WHERE id = ?').get(consultationId) };
}

export async function createVitalObservation(actor: EhrActorContext, patientIdentifier: string, body: any) {
  const patient = findEhrPatient(patientIdentifier);
  if (!patient) return { status: 404, error: 'Patient not found.' };
  const decision = evaluatePatientAccess(actor, patient, 'vitals');
  if (!decision.allowed) return { status: 403, error: decision.reason };

  const idempotencyKey = body.idempotencyKey || crypto.randomUUID();
  const existing = sqliteDb.prepare('SELECT * FROM ehr_vital_signs WHERE idempotency_key = ?').get(idempotencyKey);
  if (existing) return { status: 200, vital: existing, deduplicated: true };

  const hr = Number(body.heartRate) || 76;
  const sys = Number(body.systolicBp) || 120;
  const dia = Number(body.diastolicBp) || 80;
  const spo2 = Number(body.spo2) || 98;
  const temp = Number(body.temperature) || 36.8;
  const rr = Number(body.respiratoryRate) || 18;
  const statusFlag = spo2 < 92 || sys >= 165 || hr >= 135 || temp >= 39.5
    ? 'Critical'
    : spo2 < 95 || sys >= 140 || temp >= 38.0
    ? 'Attention'
    : 'Stable';

  const id = crypto.randomUUID();
  const hospitalId = resolveActorHospitalId(actor, body.hospitalId) || patient.home_hospital_id;
  sqliteDb.prepare(`
    INSERT INTO ehr_vital_signs (
      id, patient_id, doctorian_id, hospital_id, recorded_by,
      heart_rate, systolic_bp, diastolic_bp, spo2, temperature, respiratory_rate,
      weight_kg, height_cm, status_flag, notes, device_id, idempotency_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    patient.id,
    patient.doctorian_id,
    hospitalId,
    actor.displayName,
    hr,
    sys,
    dia,
    spo2,
    temp,
    rr,
    body.weightKg ? Number(body.weightKg) : null,
    body.heightCm ? Number(body.heightCm) : null,
    statusFlag,
    body.notes || '',
    actor.deviceId || null,
    idempotencyKey
  );

  // Sync legacy vital_signs & patient risk tier non-destructively
  if (patient.legacy_patient_id) {
    sqliteDb.prepare(`
      INSERT INTO vital_signs (id, patient_id, recorded_by, heart_rate, systolic_bp, diastolic_bp, spo2, temperature, respiratory_rate, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, patient.legacy_patient_id, actor.displayName, hr, sys, dia, spo2, temp, rr, body.notes || '');
  }
  sqliteDb.prepare('UPDATE ehr_patients SET risk_tier = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(statusFlag, patient.id);

  recordImmutableAudit({
    actor,
    hospitalId,
    patientId: patient.id,
    action: 'VITAL_SIGNS_RECORDED',
    resourceType: 'ehr_vital_signs',
    resourceId: id,
    details: `BP ${sys}/${dia}, HR ${hr}, SpO2 ${spo2}%, Temp ${temp} (${statusFlag})`
  });

  await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
  return { status: 201, vital: sqliteDb.prepare('SELECT * FROM ehr_vital_signs WHERE id = ?').get(id) };
}

export async function createEhrPrescription(actor: EhrActorContext, patientIdentifier: string, body: any) {
  const patient = findEhrPatient(patientIdentifier);
  if (!patient) return { status: 404, error: 'Patient not found.' };
  const decision = evaluatePatientAccess(actor, patient, 'prescriptions');
  if (!decision.allowed) return { status: 403, error: decision.reason };

  const idempotencyKey = body.idempotencyKey || crypto.randomUUID();
  const existing = sqliteDb.prepare('SELECT * FROM ehr_prescriptions WHERE idempotency_key = ?').get(idempotencyKey);
  if (existing) return { status: 200, prescription: existing, deduplicated: true };

  const id = crypto.randomUUID();
  const hospitalId = resolveActorHospitalId(actor, body.hospitalId) || patient.home_hospital_id || 'hosp-mulago-001';
  sqliteDb.prepare(`
    INSERT INTO ehr_prescriptions (
      id, patient_id, doctorian_id, encounter_id, hospital_id, prescriber_id, prescriber_name,
      medication_name, dosage, frequency, route, duration, quantity, instructions, status, idempotency_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
  `).run(
    id,
    patient.id,
    patient.doctorian_id,
    body.encounterId || null,
    hospitalId,
    actor.userId,
    actor.displayName,
    String(body.medicationName).trim(),
    String(body.dosage).trim(),
    String(body.frequency).trim(),
    body.route || 'Oral',
    String(body.duration).trim(),
    Number(body.quantity) || 30,
    body.instructions || '',
    idempotencyKey
  );

  if (patient.legacy_patient_id) {
    sqliteDb.prepare(`
      INSERT OR IGNORE INTO prescriptions (
        id, patient_id, patient_name, prescriber_id, prescriber_name, medication_name, dosage, frequency, duration, route, instructions, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
    `).run(
      id,
      patient.legacy_patient_id,
      patient.full_name,
      actor.userId,
      actor.displayName,
      String(body.medicationName).trim(),
      String(body.dosage).trim(),
      String(body.frequency).trim(),
      String(body.duration).trim(),
      body.route || 'Oral',
      body.instructions || ''
    );
  }

  recordImmutableAudit({
    actor,
    hospitalId,
    patientId: patient.id,
    action: 'EHR_PRESCRIPTION_ISSUED',
    resourceType: 'ehr_prescriptions',
    resourceId: id,
    details: `${body.medicationName} ${body.dosage} (${body.frequency})`
  });

  await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
  return { status: 201, prescription: sqliteDb.prepare('SELECT * FROM ehr_prescriptions WHERE id = ?').get(id) };
}

export async function createEhrLabResult(actor: EhrActorContext, patientIdentifier: string, body: any) {
  const patient = findEhrPatient(patientIdentifier);
  if (!patient) return { status: 404, error: 'Patient not found.' };
  const decision = evaluatePatientAccess(actor, patient, 'labs');
  if (!decision.allowed) return { status: 403, error: decision.reason };

  const idempotencyKey = body.idempotencyKey || crypto.randomUUID();
  const existing = sqliteDb.prepare('SELECT * FROM ehr_lab_results WHERE idempotency_key = ?').get(idempotencyKey);
  if (existing) return { status: 200, labResult: existing, deduplicated: true };

  const id = crypto.randomUUID();
  const hospitalId = resolveActorHospitalId(actor, body.hospitalId) || patient.home_hospital_id || 'hosp-mulago-001';
  const interpretation = ['Normal', 'Attention', 'Critical'].includes(body.interpretation) ? body.interpretation : 'Normal';

  sqliteDb.prepare(`
    INSERT INTO ehr_lab_results (
      id, lab_order_id, patient_id, doctorian_id, hospital_id, performed_by, verified_by,
      test_name, category, result_value, unit, reference_range, interpretation, notes, idempotency_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    body.labOrderId || null,
    patient.id,
    patient.doctorian_id,
    hospitalId,
    actor.displayName,
    body.verifiedBy || actor.displayName,
    String(body.testName).trim(),
    body.category || 'General',
    String(body.resultValue).trim(),
    body.unit || '',
    body.referenceRange || 'See clinical guideline',
    interpretation,
    body.notes || '',
    idempotencyKey
  );

  if (interpretation === 'Critical') {
    ehrJobQueue.enqueue('critical_lab_notify', {
      patientId: patient.id,
      doctorianId: patient.doctorian_id,
      testName: body.testName,
      resultValue: body.resultValue
    });
  }

  recordImmutableAudit({
    actor,
    hospitalId,
    patientId: patient.id,
    action: 'EHR_LAB_RESULT_REPORTED',
    resourceType: 'ehr_lab_results',
    resourceId: id,
    details: `${body.testName}: ${body.resultValue} (${interpretation})`
  });

  await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
  return { status: 201, labResult: sqliteDb.prepare('SELECT * FROM ehr_lab_results WHERE id = ?').get(id) };
}

export async function registerMedicalDocument(actor: EhrActorContext, patientIdentifier: string, body: any) {
  const patient = findEhrPatient(patientIdentifier);
  if (!patient) return { status: 404, error: 'Patient not found.' };
  const decision = evaluatePatientAccess(actor, patient, 'documents');
  if (!decision.allowed) return { status: 403, error: decision.reason };

  const id = crypto.randomUUID();
  const hospitalId = resolveActorHospitalId(actor, body.hospitalId) || patient.home_hospital_id || 'hosp-mulago-001';
  const checksum = body.checksumSha256 || sha256Hex(`${patient.id}:${body.title}:${Date.now()}`);
  const storageKey = body.storageKey || `vault/${patient.doctorian_id}/${id}`;

  sqliteDb.prepare(`
    INSERT INTO medical_documents (
      id, patient_id, encounter_id, hospital_id, uploaded_by, document_type, title,
      mime_type, size_bytes, storage_key, checksum_sha256, encryption_alg, idempotency_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AES-256-GCM', ?)
  `).run(
    id,
    patient.id,
    body.encounterId || null,
    hospitalId,
    actor.userId,
    body.documentType || 'clinical_report',
    String(body.title || 'Clinical Document').trim(),
    body.mimeType || 'application/pdf',
    Number(body.sizeBytes) || 0,
    storageKey,
    checksum,
    body.idempotencyKey || crypto.randomUUID()
  );

  recordImmutableAudit({
    actor,
    hospitalId,
    patientId: patient.id,
    action: 'MEDICAL_DOCUMENT_STORED',
    resourceType: 'medical_documents',
    resourceId: id,
    details: `Stored encrypted document "${body.title}" (${storageKey})`
  });

  await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
  return { status: 201, document: sqliteDb.prepare('SELECT * FROM medical_documents WHERE id = ?').get(id) };
}
