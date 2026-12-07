import crypto from 'crypto';
import { db as sqliteDb } from '../db.ts';
import { sha256Hex } from './encryption.ts';
import { sendAdminSecurityAlert } from '../mailer.ts';
import type { EhrActorContext } from './types.ts';

let lastHashMemory: string | null = null;

function getPreviousAuditHash(): string {
  if (lastHashMemory) return lastHashMemory;
  const row = sqliteDb
    .prepare('SELECT entry_hash FROM audit_logs_immutable ORDER BY rowid DESC LIMIT 1')
    .get() as { entry_hash?: string } | undefined;
  return row?.entry_hash || 'GENESIS-DOCTORIAN-EHR-2026';
}

export function recordImmutableAudit(params: {
  actor: Partial<EhrActorContext>;
  hospitalId?: string | null;
  patientId?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  breakGlass?: boolean;
  dppaPurpose?: string;
  details?: string;
}) {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const prevHash = getPreviousAuditHash();
  const canonicalPayload = JSON.stringify({
    id,
    actorId: params.actor.userId || null,
    actorEmail: params.actor.email || 'system@doctorian.org',
    actorRole: params.actor.role || 'system',
    hospitalId: params.hospitalId || params.actor.hospitalId || null,
    patientId: params.patientId || null,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    breakGlass: Boolean(params.breakGlass),
    dppaPurpose: params.dppaPurpose || 'clinical_care',
    details: params.details || '',
    prevHash,
    createdAt
  });
  const entryHash = sha256Hex(canonicalPayload);

  sqliteDb.prepare(`
    INSERT INTO audit_logs_immutable (
      id, actor_id, actor_email, actor_role, hospital_id, patient_id,
      action, resource_type, resource_id, break_glass, dppa_purpose,
      ip_address, device_id, details, prev_hash, entry_hash, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.actor.userId || null,
    params.actor.email || 'system@doctorian.org',
    params.actor.role || 'system',
    params.hospitalId || params.actor.hospitalId || null,
    params.patientId || null,
    params.action,
    params.resourceType,
    params.resourceId,
    params.breakGlass ? 1 : 0,
    params.dppaPurpose || 'clinical_care',
    params.actor.ip || null,
    params.actor.deviceId || null,
    params.details || '',
    prevHash,
    entryHash,
    createdAt
  );
  lastHashMemory = entryHash;

  if (params.breakGlass) {
    void sendAdminSecurityAlert({
      event: 'SECURITY_ALERT',
      accountEmail: params.actor.email || 'unknown',
      accountName: params.actor.displayName || 'Clinician',
      role: String(params.actor.role || 'doctor'),
      ip: params.actor.ip || 'unknown',
      details: `EMERGENCY BREAK-GLASS triggered for patient ${params.patientId || params.resourceId}: ${params.details || 'Emergency life-saving access'}`
    });
  }

  return { id, entryHash, prevHash, createdAt };
}

export function listImmutableAuditLogs(filters: {
  patientId?: string;
  hospitalId?: string;
  breakGlassOnly?: boolean;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 25));
  const offset = (page - 1) * limit;

  const where: string[] = [];
  const args: any[] = [];
  if (filters.patientId) {
    where.push('patient_id = ?');
    args.push(filters.patientId);
  }
  if (filters.hospitalId) {
    where.push('hospital_id = ?');
    args.push(filters.hospitalId);
  }
  if (filters.breakGlassOnly) {
    where.push('break_glass = 1');
  }
  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (sqliteDb.prepare(`SELECT COUNT(*) as cnt FROM audit_logs_immutable ${whereClause}`).get(...args) as { cnt: number }).cnt;
  const rows = sqliteDb
    .prepare(`SELECT * FROM audit_logs_immutable ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .all(...args, limit, offset);

  return { logs: rows, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

export function verifyImmutableAuditChain(limit = 500) {
  const rows = sqliteDb
    .prepare('SELECT * FROM audit_logs_immutable ORDER BY rowid ASC LIMIT ?')
    .all(limit) as any[];
  let brokenAt: string | null = null;
  let expectedPrev = 'GENESIS-DOCTORIAN-EHR-2026';

  for (const r of rows) {
    if (r.prev_hash !== expectedPrev) {
      brokenAt = r.id;
      break;
    }
    expectedPrev = r.entry_hash;
  }

  return {
    verified: brokenAt === null,
    checkedCount: rows.length,
    brokenAt
  };
}
