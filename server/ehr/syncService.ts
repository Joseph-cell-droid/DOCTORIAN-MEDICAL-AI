import crypto from 'crypto';
import { db as sqliteDb } from '../db.ts';
import { recordImmutableAudit } from './auditService.ts';
import {
  createConsultationRecord,
  createEhrLabResult,
  createEhrPrescription,
  createVitalObservation,
  findEhrPatient
} from './clinicalService.ts';
import { ehrCache } from './redisCache.ts';
import type { EhrActorContext } from './types.ts';

export interface IncomingSyncOperation {
  idempotencyKey: string;
  deviceId: string;
  patientId: string;
  entityType: 'consultation' | 'vitals' | 'prescription' | 'lab_result' | 'patient_demographics';
  entityId: string;
  operation: 'create' | 'update' | 'amend';
  baseVersion: number;
  payload: Record<string, any>;
}

export function registerOfflineDevice(actor: EhrActorContext, body: {
  deviceId: string;
  platform?: string;
  deviceName?: string;
  appVersion?: string;
  publicKeyFingerprint?: string;
}) {
  const id = crypto.randomUUID();
  sqliteDb.prepare(`
    INSERT INTO device_registrations (
      id, device_id, user_id, hospital_id, platform, device_name, app_version, public_key_fingerprint, last_sync_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(device_id) DO UPDATE SET
      user_id = excluded.user_id,
      platform = excluded.platform,
      device_name = excluded.device_name,
      app_version = excluded.app_version,
      last_sync_at = CURRENT_TIMESTAMP
  `).run(
    id,
    body.deviceId,
    actor.userId,
    actor.hospitalId || null,
    body.platform || 'android',
    body.deviceName || 'Android Clinical Device',
    body.appVersion || '2.0.0',
    body.publicKeyFingerprint || null
  );
  return sqliteDb.prepare('SELECT * FROM device_registrations WHERE device_id = ?').get(body.deviceId);
}

export async function processSyncBatch(actor: EhrActorContext, operations: IncomingSyncOperation[]) {
  const applied: any[] = [];
  const deduplicated: any[] = [];
  const conflicts: any[] = [];
  const errors: any[] = [];

  for (const op of operations) {
    if (!op.idempotencyKey || !op.deviceId || !op.entityType) {
      errors.push({ idempotencyKey: op.idempotencyKey || 'missing', error: 'Invalid sync operation envelope.' });
      continue;
    }

    // 1. Idempotency check
    const seen = sqliteDb.prepare('SELECT * FROM offline_sync_queue WHERE idempotency_key = ?').get(op.idempotencyKey) as any;
    if (seen) {
      deduplicated.push({ idempotencyKey: op.idempotencyKey, status: seen.status, entityId: seen.entity_id });
      continue;
    }

    const patient = findEhrPatient(op.patientId);
    if (!patient) {
      errors.push({ idempotencyKey: op.idempotencyKey, error: 'Target patient identity not found.' });
      continue;
    }

    // 2. Non-destructive version conflict detection on updates
    const serverVersion = Number(patient.version || 1);
    if (op.operation === 'update' && Number(op.baseVersion) < serverVersion) {
      const syncOpId = crypto.randomUUID();
      const conflictId = crypto.randomUUID();

      sqliteDb.prepare(`
        INSERT INTO offline_sync_queue (
          id, idempotency_key, device_id, user_id, patient_id, hospital_id, entity_type, entity_id,
          operation, base_version, server_version, payload_json, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'conflict')
      `).run(
        syncOpId,
        op.idempotencyKey,
        op.deviceId,
        actor.userId,
        patient.id,
        patient.home_hospital_id,
        op.entityType,
        op.entityId,
        op.operation,
        op.baseVersion,
        serverVersion,
        JSON.stringify(op.payload || {})
      );

      sqliteDb.prepare(`
        INSERT INTO sync_conflicts (
          id, sync_operation_id, idempotency_key, device_id, user_id, patient_id,
          entity_type, entity_id, base_version, server_version, client_payload_json, server_snapshot_json, resolution_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
      `).run(
        conflictId,
        syncOpId,
        op.idempotencyKey,
        op.deviceId,
        actor.userId,
        patient.id,
        op.entityType,
        op.entityId,
        op.baseVersion,
        serverVersion,
        JSON.stringify(op.payload || {}),
        JSON.stringify({
          fullName: patient.full_name,
          riskTier: patient.risk_tier,
          allergiesSummary: patient.allergies_summary,
          chronicConditionsSummary: patient.chronic_conditions_summary,
          version: serverVersion,
          updatedAt: patient.updated_at
        })
      );

      conflicts.push({
        conflictId,
        idempotencyKey: op.idempotencyKey,
        entityType: op.entityType,
        entityId: op.entityId,
        baseVersion: op.baseVersion,
        serverVersion
      });
      continue;
    }

    // 3. Execute additive clinical mutations safely
    try {
      let result: any = null;
      const actorWithDevice: EhrActorContext = { ...actor, deviceId: op.deviceId };
      if (op.entityType === 'consultation') {
        result = await createConsultationRecord(actorWithDevice, patient.id, { ...op.payload, idempotencyKey: op.idempotencyKey });
      } else if (op.entityType === 'vitals') {
        result = await createVitalObservation(actorWithDevice, patient.id, { ...op.payload, idempotencyKey: op.idempotencyKey });
      } else if (op.entityType === 'prescription') {
        result = await createEhrPrescription(actorWithDevice, patient.id, { ...op.payload, idempotencyKey: op.idempotencyKey });
      } else if (op.entityType === 'lab_result') {
        result = await createEhrLabResult(actorWithDevice, patient.id, { ...op.payload, idempotencyKey: op.idempotencyKey });
      } else if (op.entityType === 'patient_demographics') {
        sqliteDb.prepare(`
          UPDATE ehr_patients
          SET phone = COALESCE(?, phone),
              blood_group = COALESCE(?, blood_group),
              allergies_summary = COALESCE(?, allergies_summary),
              chronic_conditions_summary = COALESCE(?, chronic_conditions_summary),
              version = version + 1,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(
          op.payload.phone ?? null,
          op.payload.bloodGroup ?? null,
          op.payload.allergiesSummary ?? null,
          op.payload.chronicConditionsSummary ?? null,
          patient.id
        );
        result = { status: 200 };
      }

      if (result && result.status >= 400) {
        errors.push({ idempotencyKey: op.idempotencyKey, error: result.error });
        continue;
      }

      sqliteDb.prepare(`
        INSERT INTO offline_sync_queue (
          id, idempotency_key, device_id, user_id, patient_id, hospital_id, entity_type, entity_id,
          operation, base_version, server_version, payload_json, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'applied')
      `).run(
        crypto.randomUUID(),
        op.idempotencyKey,
        op.deviceId,
        actor.userId,
        patient.id,
        patient.home_hospital_id,
        op.entityType,
        op.entityId,
        op.operation,
        op.baseVersion,
        serverVersion + 1,
        JSON.stringify(op.payload || {})
      );

      applied.push({ idempotencyKey: op.idempotencyKey, entityType: op.entityType, entityId: op.entityId, status: 'applied' });
      await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
    } catch (err: any) {
      errors.push({ idempotencyKey: op.idempotencyKey, error: err?.message || 'Sync write failed' });
    }
  }

  sqliteDb.prepare('UPDATE device_registrations SET last_sync_at = CURRENT_TIMESTAMP WHERE device_id = ?').run(
    operations[0]?.deviceId || ''
  );

  return { applied, deduplicated, conflicts, errors, syncedAt: new Date().toISOString() };
}

export async function resolveSyncConflictNonDestructive(params: {
  actor: EhrActorContext;
  conflictId: string;
  strategy: 'merged_as_addendum' | 'kept_server' | 'accepted_client';
}) {
  const conflict = sqliteDb.prepare('SELECT * FROM sync_conflicts WHERE id = ?').get(params.conflictId) as any;
  if (!conflict) throw new Error('Sync conflict not found.');

  let clientPayload: any = {};
  try {
    clientPayload = JSON.parse(conflict.client_payload_json || '{}');
  } catch {
    clientPayload = {};
  }

  const nowIso = new Date().toISOString();

  if (params.strategy === 'merged_as_addendum' && conflict.patient_id) {
    // Non-destructive clinical addendum: appends offline clinical update as an audited consultation addendum
    await createConsultationRecord(params.actor, conflict.patient_id, {
      specialty: 'Offline Sync Clinical Addendum',
      subjective: clientPayload.subjective || clientPayload.notes || '',
      assessment: clientPayload.assessment || `Merged offline update (${conflict.entity_type}) without overwriting server v${conflict.server_version}`,
      plan: clientPayload.plan || JSON.stringify(clientPayload),
      idempotencyKey: `addendum-${conflict.id}`
    });
  } else if (params.strategy === 'accepted_client' && conflict.patient_id && conflict.entity_type === 'patient_demographics') {
    sqliteDb.prepare(`
      UPDATE ehr_patients
      SET phone = COALESCE(?, phone),
          allergies_summary = COALESCE(?, allergies_summary),
          chronic_conditions_summary = COALESCE(?, chronic_conditions_summary),
          version = version + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      clientPayload.phone ?? null,
      clientPayload.allergiesSummary ?? null,
      clientPayload.chronicConditionsSummary ?? null,
      conflict.patient_id
    );
  }

  sqliteDb.prepare(`
    UPDATE sync_conflicts
    SET resolution_status = ?, resolved_by = ?, resolved_at = ?
    WHERE id = ?
  `).run(params.strategy, params.actor.userId, nowIso, params.conflictId);

  recordImmutableAudit({
    actor: params.actor,
    patientId: conflict.patient_id,
    action: 'SYNC_CONFLICT_RESOLVED',
    resourceType: 'sync_conflicts',
    resourceId: params.conflictId,
    details: `Resolved conflict non-destructively via strategy=${params.strategy}`
  });

  if (conflict.patient_id) {
    await ehrCache.invalidatePrefix(`ehr:patient:${conflict.patient_id}`);
  }
  return sqliteDb.prepare('SELECT * FROM sync_conflicts WHERE id = ?').get(params.conflictId);
}
