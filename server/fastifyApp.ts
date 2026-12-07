import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { db as sqliteDb } from './db.ts';
import { SERVER_SECRETS, isTrackedSessionValid } from './security.ts';
import { ehrCache } from './ehr/redisCache.ts';
import { ehrJobQueue } from './ehr/jobQueue.ts';
import {
  ensureEnterpriseEhrSqliteSchema,
  getMigrationStatus,
  isPostgresReachable
} from './ehr/pgAdapter.ts';
import {
  normalizeEhrRole,
  type AccessScope,
  type EhrActorContext,
  type EhrRole
} from './ehr/types.ts';
import {
  registerPermanentPatientIdentity,
  resolveDuplicateIdentity,
  sanitizePatientRow
} from './ehr/identityService.ts';
import {
  createEhrLabResult,
  createEhrPrescription,
  createVitalObservation,
  createConsultationRecord,
  findEhrPatient,
  getFullPatientRecord,
  registerMedicalDocument,
  searchPatients
} from './ehr/clinicalService.ts';
import {
  createAccessGrant,
  evaluatePatientAccess,
  getUserMemberships,
  resolveActorHospitalId,
  revokeAccessGrant
} from './ehr/permissionsService.ts';
import {
  listImmutableAuditLogs,
  recordImmutableAudit,
  verifyImmutableAuditChain
} from './ehr/auditService.ts';
import {
  processSyncBatch,
  registerOfflineDevice,
  resolveSyncConflictNonDestructive
} from './ehr/syncService.ts';

declare module 'fastify' {
  interface FastifyRequest {
    ehrActor?: EhrActorContext;
  }
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    out[k] = v;
  }
  return out;
}

function extractActorFromRequest(req: FastifyRequest): EhrActorContext | null {
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
  const cookies = parseCookies(typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined);
  const token = bearer || cookies['doctorian_token'];
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, SERVER_SECRETS.jwtSecret) as {
      id: string;
      email: string;
      displayName: string;
      role: string;
      jti?: string;
    };
    if (!isTrackedSessionValid(decoded.jti, decoded.id)) return null;
    if (decoded.role === 'guest') return null;

    const row = sqliteDb
      .prepare('SELECT id, email, display_name, role, facility, license_number, status, mfa_enabled FROM users WHERE id = ?')
      .get(decoded.id) as any;
    if (!row || row.status !== 'active') return null;

    const role = normalizeEhrRole(row.role);
    const memberships = getUserMemberships(row.id);
    const memberHospitalIds = new Set(memberships.map((m) => m.hospital_id));
    const requestedHospitalHeader =
      typeof req.headers['x-hospital-id'] === 'string' && req.headers['x-hospital-id'].trim()
        ? req.headers['x-hospital-id'].trim()
        : null;

    let activeHospitalId: string | null = memberships[0]?.hospital_id || null;
    let unverifiedHospitalContext = false;

    if (requestedHospitalHeader) {
      if (role === 'system_admin' || memberHospitalIds.has(requestedHospitalHeader)) {
        activeHospitalId = requestedHospitalHeader;
      } else {
        activeHospitalId = requestedHospitalHeader;
        unverifiedHospitalContext = true;
      }
    }

    return {
      userId: row.id,
      email: row.email,
      displayName: row.display_name,
      role,
      hospitalId: activeHospitalId,
      hospitalName: row.facility || memberships[0]?.hospital_name || null,
      licenseNumber: row.license_number || null,
      mfaVerified: Boolean(row.mfa_enabled),
      unverifiedHospitalContext,
      ip: req.ip,
      deviceId: typeof req.headers['x-device-id'] === 'string' ? req.headers['x-device-id'] : undefined
    };
  } catch {
    return null;
  }
}

async function requireEhrAuth(req: FastifyRequest, reply: FastifyReply) {
  const actor = extractActorFromRequest(req);
  if (!actor) {
    return reply.status(401).send({ error: 'Authentication required. Please sign in with an active Doctorian account.' });
  }
  req.ehrActor = actor;
}

function requireEhrRoles(allowedRoles: EhrRole[]) {
  const allowed = new Set(allowedRoles.map((r) => normalizeEhrRole(r)));
  return async (req: FastifyRequest, reply: FastifyReply) => {
    await requireEhrAuth(req, reply);
    if (reply.sent) return;
    const actor = req.ehrActor!;
    if (actor.role === 'system_admin') return;
    if (!allowed.has(actor.role)) {
      return reply.status(403).send({ error: `Role '${actor.role}' is not authorized for this clinical operation.` });
    }
  };
}

export async function createFastifyEhrApp(): Promise<FastifyInstance> {
  ensureEnterpriseEhrSqliteSchema();

  const fastify = Fastify({
    logger: false,
    trustProxy: true,
    bodyLimit: 10 * 1024 * 1024
  });

  await fastify.register(cors, { origin: true, credentials: true });
  await fastify.register(helmet, { contentSecurityPolicy: false });
  await fastify.register(rateLimit, {
    max: Number(process.env.API_RATE_LIMIT_MAX || 400),
    timeWindow: '1 minute'
  });

  // -------------------------------------------------------------------------
  // HEALTH & TELEMETRY
  // -------------------------------------------------------------------------
  fastify.get('/api/v1/health', async () => {
    const pgUp = await isPostgresReachable();
    return {
      status: 'ok',
      engine: 'Doctorian Enterprise EHR (Fastify v5)',
      environment: {
        appUrl: (process.env.APP_URL || 'https://ais-dev-pd3xrehugkrrt23h54pwit-449076696503.europe-west2.run.app').trim(),
        sharedAppUrl: (process.env.SHARED_APP_URL || 'https://ais-pre-pd3xrehugkrrt23h54pwit-449076696503.europe-west2.run.app').trim(),
        cloudRegion: (process.env.CLOUD_SQL_REGION || 'europe-west2').trim(),
        host: process.env.HOST || '0.0.0.0',
        webPort: 3000,
        ehrPort: Number(process.env.EHR_PORT || 4000),
        sqlPort: Number(process.env.SQL_PORT || 5432),
        pgBouncerPort: Number(process.env.SQL_PGBOUNCER_PORT || 6432),
        redisPort: Number(process.env.REDIS_PORT || 6379)
      },
      database: {
        postgresqlReachable: pgUp,
        sqliteOperationalMirror: 'active',
        migrationStatus: getMigrationStatus()
      },
      cache: ehrCache.getStatus(),
      jobs: ehrJobQueue.getMetrics(),
      timestamp: new Date().toISOString()
    };
  });

  // -------------------------------------------------------------------------
  // AUTH & ACCOUNT CONTEXT MODULE
  // -------------------------------------------------------------------------
  fastify.get('/api/v1/auth/me', { preHandler: requireEhrAuth }, async (req) => {
    const actor = req.ehrActor!;
    const memberships = getUserMemberships(actor.userId);
    return {
      actor,
      memberships,
      compliance: {
        framework: 'Uganda Data Protection and Privacy Act (DPPA 2019)',
        rlsEnforced: true,
        auditHashChained: true
      }
    };
  });

  // -------------------------------------------------------------------------
  // HOSPITALS & MEMBERSHIPS MODULE
  // -------------------------------------------------------------------------
  fastify.get('/api/v1/hospitals', { preHandler: requireEhrAuth }, async () => {
    const cacheKey = 'ehr:hospitals:all';
    const cached = await ehrCache.getJson<any[]>(cacheKey);
    if (cached) return { hospitals: cached, cached: true };
    const hospitals = sqliteDb.prepare('SELECT * FROM hospitals WHERE is_active = 1 ORDER BY name ASC').all();
    await ehrCache.setJson(cacheKey, hospitals, 300);
    return { hospitals, cached: false };
  });

  fastify.post(
    '/api/v1/hospitals',
    { preHandler: requireEhrRoles(['system_admin', 'hospital_admin']) },
    async (req, reply) => {
      const body = (req.body || {}) as any;
      if (!body.code || !body.name || !body.district) {
        return reply.status(400).send({ error: 'Hospital code, name, and district are required.' });
      }
      const id = crypto.randomUUID();
      try {
        sqliteDb.prepare(`
          INSERT INTO hospitals (id, code, name, facility_level, district, region, gps_lat, gps_lng, bed_capacity, phone)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id,
          String(body.code).trim().toUpperCase(),
          String(body.name).trim(),
          body.facilityLevel || 'Regional Referral Hospital',
          String(body.district).trim(),
          body.region || 'Central',
          body.gpsLat ? Number(body.gpsLat) : null,
          body.gpsLng ? Number(body.gpsLng) : null,
          Math.max(10, Number(body.bedCapacity) || 500),
          body.phone || null
        );
      } catch (err: any) {
        return reply.status(409).send({ error: err?.message || 'Hospital code already exists.' });
      }
      await ehrCache.invalidatePrefix('ehr:hospitals:');
      recordImmutableAudit({
        actor: req.ehrActor!,
        hospitalId: id,
        action: 'HOSPITAL_REGISTERED',
        resourceType: 'hospitals',
        resourceId: id,
        details: `Registered hospital ${body.name} (${body.code})`
      });
      return reply.status(201).send({ hospital: sqliteDb.prepare('SELECT * FROM hospitals WHERE id = ?').get(id) });
    }
  );

  // -------------------------------------------------------------------------
  // PERMANENT IDENTITY MANAGEMENT MODULE (DRI-UG-XXXXXXX)
  // -------------------------------------------------------------------------
  fastify.post(
    '/api/v1/identity/register',
    { preHandler: requireEhrRoles(['doctor', 'nurse', 'hospital_admin', 'system_admin', 'patient']) },
    async (req, reply) => {
      const body = (req.body || {}) as any;
      if (!body.fullName || String(body.fullName).trim().length < 3) {
        return reply.status(400).send({ error: 'Patient full name (min 3 chars) is required.' });
      }
      const actor = req.ehrActor!;
      const result = await registerPermanentPatientIdentity({
        actor,
        fullName: String(body.fullName),
        dateOfBirth: body.dateOfBirth || null,
        age: body.age ? Number(body.age) : null,
        gender: body.gender || 'Unknown',
        district: body.district || 'Kampala',
        subCounty: body.subCounty || null,
        village: body.village || null,
        phone: body.phone || null,
        email: body.email || null,
        nationalId: body.nationalId || null,
        bloodGroup: body.bloodGroup || 'Unknown',
        allergiesSummary: body.allergiesSummary || 'None documented',
        chronicConditionsSummary: body.chronicConditionsSummary || 'None documented',
        emergencyContactName: body.emergencyContactName || null,
        emergencyContactPhone: body.emergencyContactPhone || null,
        homeHospitalId: body.homeHospitalId || resolveActorHospitalId(actor),
        userId: actor.role === 'patient' ? actor.userId : body.userId || null,
        allowDuplicateOverride: Boolean(body.allowDuplicateOverride)
      });

      if (result.duplicateDetected) {
        return reply.status(409).send({
          error: 'Potential duplicate patient identity detected. Review matches before creating a new Doctorian ID.',
          duplicateDetected: true,
          duplicates: result.duplicates
        });
      }
      return reply.status(201).send(result);
    }
  );

  fastify.post(
    '/api/v1/identity/duplicates/resolve',
    { preHandler: requireEhrRoles(['hospital_admin', 'system_admin', 'doctor']) },
    async (req, reply) => {
      const body = (req.body || {}) as any;
      if (!body.primaryPatientId || !body.duplicatePatientId || !['merge', 'confirmed_distinct'].includes(body.action)) {
        return reply.status(400).send({ error: 'primaryPatientId, duplicatePatientId, and valid action are required.' });
      }
      const res = await resolveDuplicateIdentity({
        actor: req.ehrActor!,
        primaryPatientId: body.primaryPatientId,
        duplicatePatientId: body.duplicatePatientId,
        action: body.action,
        notes: body.notes
      });
      return reply.send(res);
    }
  );

  // -------------------------------------------------------------------------
  // PATIENTS SEARCH, PROFILE & OPTIMISTIC UPDATE MODULE
  // -------------------------------------------------------------------------
  fastify.get('/api/v1/patients', { preHandler: requireEhrAuth }, async (req) => {
    const query = (req.query || {}) as any;
    return searchPatients(req.ehrActor!, {
      q: query.q,
      hospitalId: query.hospitalId,
      riskTier: query.riskTier,
      page: query.page ? Number(query.page) : 1,
      limit: query.limit ? Number(query.limit) : 20
    });
  });

  fastify.get('/api/v1/patients/:id', { preHandler: requireEhrAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const result = await getFullPatientRecord(req.ehrActor!, id);
    if (result.error) {
      return reply.status(result.status).send({
        error: result.error,
        patientId: result.patientId,
        doctorianId: result.doctorianId
      });
    }
    return reply.send(result.data);
  });

  fastify.patch(
    '/api/v1/patients/:id',
    { preHandler: requireEhrRoles(['doctor', 'nurse', 'hospital_admin', 'system_admin', 'patient']) },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const body = (req.body || {}) as any;
      const patient = findEhrPatient(id);
      if (!patient) return reply.status(404).send({ error: 'Patient not found.' });

      const decision = evaluatePatientAccess(req.ehrActor!, patient, 'demographics');
      if (!decision.allowed) return reply.status(403).send({ error: decision.reason });

      if (typeof body.baseVersion === 'number' && body.baseVersion !== Number(patient.version || 1)) {
        return reply.status(409).send({
          error: 'Version conflict detected. Refresh patient record before saving or submit via offline sync merge.',
          serverVersion: patient.version,
          serverSnapshot: sanitizePatientRow(patient)
        });
      }

      sqliteDb.prepare(`
        UPDATE ehr_patients
        SET full_name = COALESCE(?, full_name),
            phone = COALESCE(?, phone),
            district = COALESCE(?, district),
            blood_group = COALESCE(?, blood_group),
            allergies_summary = COALESCE(?, allergies_summary),
            chronic_conditions_summary = COALESCE(?, chronic_conditions_summary),
            emergency_contact_name = COALESCE(?, emergency_contact_name),
            emergency_contact_phone = COALESCE(?, emergency_contact_phone),
            risk_tier = COALESCE(?, risk_tier),
            version = version + 1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        body.fullName ?? null,
        body.phone ?? null,
        body.district ?? null,
        body.bloodGroup ?? null,
        body.allergiesSummary ?? null,
        body.chronicConditionsSummary ?? null,
        body.emergencyContactName ?? null,
        body.emergencyContactPhone ?? null,
        body.riskTier ?? null,
        patient.id
      );

      recordImmutableAudit({
        actor: req.ehrActor!,
        hospitalId: patient.home_hospital_id,
        patientId: patient.id,
        action: 'PATIENT_PROFILE_UPDATED',
        resourceType: 'ehr_patients',
        resourceId: patient.doctorian_id,
        details: `Updated fields=${Object.keys(body).join(',')}`
      });

      await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
      const updated = sqliteDb.prepare('SELECT * FROM ehr_patients WHERE id = ?').get(patient.id);
      return reply.send({ patient: sanitizePatientRow(updated) });
    }
  );

  // -------------------------------------------------------------------------
  // CLINICAL RECORDS, CONSULTATIONS, VITALS & DOCUMENTS MODULE
  // -------------------------------------------------------------------------
  fastify.post(
    '/api/v1/records/:patientId/consultations',
    { preHandler: requireEhrRoles(['doctor', 'nurse', 'system_admin']) },
    async (req, reply) => {
      const { patientId } = req.params as { patientId: string };
      const res = await createConsultationRecord(req.ehrActor!, patientId, req.body || {});
      return reply.status(res.status).send(res);
    }
  );

  fastify.post(
    '/api/v1/records/:patientId/vitals',
    { preHandler: requireEhrRoles(['doctor', 'nurse', 'patient', 'system_admin']) },
    async (req, reply) => {
      const { patientId } = req.params as { patientId: string };
      const res = await createVitalObservation(req.ehrActor!, patientId, req.body || {});
      return reply.status(res.status).send(res);
    }
  );

  fastify.post(
    '/api/v1/records/:patientId/diagnoses',
    { preHandler: requireEhrRoles(['doctor', 'system_admin']) },
    async (req, reply) => {
      const { patientId } = req.params as { patientId: string };
      const body = (req.body || {}) as any;
      const patient = findEhrPatient(patientId);
      if (!patient) return reply.status(404).send({ error: 'Patient not found.' });
      const decision = evaluatePatientAccess(req.ehrActor!, patient, 'diagnoses');
      if (!decision.allowed) return reply.status(403).send({ error: decision.reason });
      if (!body.title) return reply.status(400).send({ error: 'Diagnosis title is required.' });

      const id = crypto.randomUUID();
      const hospitalId = resolveActorHospitalId(req.ehrActor!, body.hospitalId) || patient.home_hospital_id || 'hosp-mulago-001';
      sqliteDb.prepare(`
        INSERT INTO diagnoses (id, patient_id, hospital_id, clinician_id, icd11_code, title, severity, clinical_status, onset_date, notes, idempotency_key)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        patient.id,
        hospitalId,
        req.ehrActor!.userId,
        body.icd11Code || null,
        String(body.title).trim(),
        body.severity || 'moderate',
        body.clinicalStatus || 'active',
        body.onsetDate || null,
        body.notes || '',
        body.idempotencyKey || crypto.randomUUID()
      );
      recordImmutableAudit({
        actor: req.ehrActor!,
        hospitalId,
        patientId: patient.id,
        action: 'DIAGNOSIS_RECORDED',
        resourceType: 'diagnoses',
        resourceId: id,
        details: `${body.icd11Code ? `[${body.icd11Code}] ` : ''}${body.title}`
      });
      await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
      return reply.status(201).send({ diagnosis: sqliteDb.prepare('SELECT * FROM diagnoses WHERE id = ?').get(id) });
    }
  );

  fastify.post(
    '/api/v1/records/:patientId/allergies',
    { preHandler: requireEhrRoles(['doctor', 'nurse', 'pharmacist', 'system_admin']) },
    async (req, reply) => {
      const { patientId } = req.params as { patientId: string };
      const body = (req.body || {}) as any;
      const patient = findEhrPatient(patientId);
      if (!patient) return reply.status(404).send({ error: 'Patient not found.' });
      const decision = evaluatePatientAccess(req.ehrActor!, patient, 'allergies');
      if (!decision.allowed) return reply.status(403).send({ error: decision.reason });
      if (!body.allergen) return reply.status(400).send({ error: 'Allergen name is required.' });

      const id = crypto.randomUUID();
      const hospitalId = resolveActorHospitalId(req.ehrActor!, body.hospitalId) || patient.home_hospital_id || 'hosp-mulago-001';
      sqliteDb.prepare(`
        INSERT INTO allergies (id, patient_id, hospital_id, recorded_by, allergen, category, reaction, severity, idempotency_key)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        patient.id,
        hospitalId,
        req.ehrActor!.userId,
        String(body.allergen).trim(),
        body.category || 'medication',
        body.reaction || 'Hypersensitivity reaction',
        body.severity || 'moderate',
        body.idempotencyKey || crypto.randomUUID()
      );
      recordImmutableAudit({
        actor: req.ehrActor!,
        hospitalId,
        patientId: patient.id,
        action: 'ALLERGY_RECORDED',
        resourceType: 'allergies',
        resourceId: id,
        details: `Allergen=${body.allergen} severity=${body.severity || 'moderate'}`
      });
      await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
      return reply.status(201).send({ allergy: sqliteDb.prepare('SELECT * FROM allergies WHERE id = ?').get(id) });
    }
  );

  fastify.post(
    '/api/v1/records/:patientId/documents',
    { preHandler: requireEhrRoles(['doctor', 'nurse', 'laboratory', 'patient', 'system_admin']) },
    async (req, reply) => {
      const { patientId } = req.params as { patientId: string };
      const res = await registerMedicalDocument(req.ehrActor!, patientId, req.body || {});
      return reply.status(res.status).send(res);
    }
  );

  // -------------------------------------------------------------------------
  // PRESCRIPTIONS & MEDICATION ADMINISTRATION (MAR) MODULE
  // -------------------------------------------------------------------------
  fastify.post(
    '/api/v1/prescriptions/:patientId',
    { preHandler: requireEhrRoles(['doctor', 'system_admin', 'hospital_admin']) },
    async (req, reply) => {
      const { patientId } = req.params as { patientId: string };
      const body = (req.body || {}) as any;
      if (!body.medicationName || !body.dosage || !body.frequency || !body.duration) {
        return reply.status(400).send({ error: 'medicationName, dosage, frequency, and duration are required.' });
      }
      const res = await createEhrPrescription(req.ehrActor!, patientId, body);
      return reply.status(res.status).send(res);
    }
  );

  fastify.post(
    '/api/v1/prescriptions/:rxId/administrations',
    { preHandler: requireEhrRoles(['nurse', 'pharmacist', 'doctor', 'system_admin']) },
    async (req, reply) => {
      const { rxId } = req.params as { rxId: string };
      const body = (req.body || {}) as any;
      const rx = sqliteDb.prepare('SELECT * FROM ehr_prescriptions WHERE id = ?').get(rxId) as any;
      if (!rx) return reply.status(404).send({ error: 'Prescription not found.' });
      const patient = findEhrPatient(rx.patient_id);
      if (!patient) return reply.status(404).send({ error: 'Patient not found.' });
      const decision = evaluatePatientAccess(req.ehrActor!, patient, 'prescriptions');
      if (!decision.allowed) return reply.status(403).send({ error: decision.reason });

      const id = crypto.randomUUID();
      sqliteDb.prepare(`
        INSERT INTO medication_administrations (id, prescription_id, patient_id, hospital_id, administered_by, administered_by_name, dose_given, route, status, notes, idempotency_key)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        rx.id,
        patient.id,
        rx.hospital_id,
        req.ehrActor!.userId,
        req.ehrActor!.displayName,
        body.doseGiven || rx.dosage,
        body.route || rx.route || 'Oral',
        body.status || 'given',
        body.notes || '',
        body.idempotencyKey || crypto.randomUUID()
      );
      recordImmutableAudit({
        actor: req.ehrActor!,
        hospitalId: rx.hospital_id,
        patientId: patient.id,
        action: 'MEDICATION_ADMINISTERED',
        resourceType: 'medication_administrations',
        resourceId: id,
        details: `${rx.medication_name} ${body.doseGiven || rx.dosage} (${body.status || 'given'})`
      });
      await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
      return reply.status(201).send({ administration: sqliteDb.prepare('SELECT * FROM medication_administrations WHERE id = ?').get(id) });
    }
  );

  // -------------------------------------------------------------------------
  // LABORATORIES MODULE
  // -------------------------------------------------------------------------
  fastify.post(
    '/api/v1/labs/:patientId/orders',
    { preHandler: requireEhrRoles(['doctor', 'nurse', 'laboratory', 'system_admin']) },
    async (req, reply) => {
      const { patientId } = req.params as { patientId: string };
      const body = (req.body || {}) as any;
      const patient = findEhrPatient(patientId);
      if (!patient) return reply.status(404).send({ error: 'Patient not found.' });
      const decision = evaluatePatientAccess(req.ehrActor!, patient, 'labs');
      if (!decision.allowed) return reply.status(403).send({ error: decision.reason });
      if (!body.testName) return reply.status(400).send({ error: 'testName is required.' });

      const id = crypto.randomUUID();
      const hospitalId = resolveActorHospitalId(req.ehrActor!, body.hospitalId) || patient.home_hospital_id || 'hosp-mulago-001';
      sqliteDb.prepare(`
        INSERT INTO lab_orders (id, patient_id, doctorian_id, encounter_id, hospital_id, ordered_by, ordered_by_name, test_name, category, priority, clinical_notes, idempotency_key)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        patient.id,
        patient.doctorian_id,
        body.encounterId || null,
        hospitalId,
        req.ehrActor!.userId,
        req.ehrActor!.displayName,
        String(body.testName).trim(),
        body.category || 'General',
        body.priority || 'routine',
        body.clinicalNotes || '',
        body.idempotencyKey || crypto.randomUUID()
      );
      recordImmutableAudit({
        actor: req.ehrActor!,
        hospitalId,
        patientId: patient.id,
        action: 'LAB_ORDER_CREATED',
        resourceType: 'lab_orders',
        resourceId: id,
        details: `${body.testName} (${body.priority || 'routine'})`
      });
      await ehrCache.invalidatePrefix(`ehr:patient:${patient.id}`);
      return reply.status(201).send({ labOrder: sqliteDb.prepare('SELECT * FROM lab_orders WHERE id = ?').get(id) });
    }
  );

  fastify.post(
    '/api/v1/labs/:patientId/results',
    { preHandler: requireEhrRoles(['laboratory', 'doctor', 'nurse', 'system_admin']) },
    async (req, reply) => {
      const { patientId } = req.params as { patientId: string };
      const body = (req.body || {}) as any;
      if (!body.testName || !body.resultValue) {
        return reply.status(400).send({ error: 'testName and resultValue are required.' });
      }
      const res = await createEhrLabResult(req.ehrActor!, patientId, body);
      return reply.status(res.status).send(res);
    }
  );

  // -------------------------------------------------------------------------
  // PERMISSIONS, CONSENT GRANTS & EMERGENCY BREAK-GLASS MODULE
  // -------------------------------------------------------------------------
  fastify.post('/api/v1/permissions/grants', { preHandler: requireEhrAuth }, async (req, reply) => {
    const body = (req.body || {}) as any;
    const patient = findEhrPatient(body.patientId);
    if (!patient) return reply.status(404).send({ error: 'Patient not found.' });
    if (!body.hospitalId) return reply.status(400).send({ error: 'Target hospitalId is required.' });

    try {
      const grant = await createAccessGrant({
        actor: req.ehrActor!,
        patientRow: patient,
        hospitalId: body.hospitalId,
        grantedToUserId: body.grantedToUserId || null,
        grantType: body.grantType || 'explicit_consent',
        scopes: Array.isArray(body.scopes) ? (body.scopes as AccessScope[]) : ['demographics', 'vitals', 'consultations', 'prescriptions', 'labs'],
        reason: String(body.reason || 'Authorized multi-hospital continuity of care'),
        expiresInHours: body.expiresInHours ? Number(body.expiresInHours) : 720
      });
      return reply.status(201).send({ grant });
    } catch (err: any) {
      return reply.status(403).send({ error: err?.message || 'Unable to create access grant.' });
    }
  });

  fastify.post('/api/v1/permissions/grants/:grantId/revoke', { preHandler: requireEhrAuth }, async (req, reply) => {
    const { grantId } = req.params as { grantId: string };
    try {
      const result = await revokeAccessGrant(req.ehrActor!, grantId);
      return reply.send(result);
    } catch (err: any) {
      return reply.status(403).send({ error: err?.message || 'Unable to revoke access grant.' });
    }
  });

  // -------------------------------------------------------------------------
  // IMMUTABLE AUDIT LOGGING MODULE
  // -------------------------------------------------------------------------
  fastify.get('/api/v1/audit/logs', { preHandler: requireEhrAuth }, async (req, reply) => {
    const query = (req.query || {}) as any;
    const actor = req.ehrActor!;
    let scopedPatientId = query.patientId;
    if (actor.role === 'patient') {
      const own = findEhrPatient(actor.userId);
      if (!own) return reply.send({ logs: [], total: 0, page: 1, limit: 25, pages: 1 });
      scopedPatientId = own.id;
    } else if (scopedPatientId) {
      const pat = findEhrPatient(scopedPatientId);
      if (pat) scopedPatientId = pat.id;
    }
    return listImmutableAuditLogs({
      patientId: scopedPatientId,
      hospitalId: query.hospitalId,
      breakGlassOnly: query.breakGlassOnly === 'true',
      page: query.page ? Number(query.page) : 1,
      limit: query.limit ? Number(query.limit) : 25
    });
  });

  fastify.get(
    '/api/v1/audit/verify',
    { preHandler: requireEhrRoles(['system_admin', 'hospital_admin']) },
    async () => verifyImmutableAuditChain()
  );

  // -------------------------------------------------------------------------
  // OFFLINE SYNCHRONIZATION & CONFLICT RESOLUTION MODULE
  // -------------------------------------------------------------------------
  fastify.post('/api/v1/sync/devices/register', { preHandler: requireEhrAuth }, async (req, reply) => {
    const body = (req.body || {}) as any;
    if (!body.deviceId) return reply.status(400).send({ error: 'deviceId is required.' });
    const device = registerOfflineDevice(req.ehrActor!, body);
    return reply.status(201).send({ device });
  });

  fastify.post('/api/v1/sync/batch', { preHandler: requireEhrAuth }, async (req, reply) => {
    const body = (req.body || {}) as any;
    const operations = Array.isArray(body.operations) ? body.operations : [];
    const result = await processSyncBatch(req.ehrActor!, operations);
    return reply.send(result);
  });

  fastify.post('/api/v1/sync/conflicts/:conflictId/resolve', { preHandler: requireEhrAuth }, async (req, reply) => {
    const { conflictId } = req.params as { conflictId: string };
    const body = (req.body || {}) as any;
    if (!['merged_as_addendum', 'kept_server', 'accepted_client'].includes(body.strategy)) {
      return reply.status(400).send({ error: 'Valid non-destructive resolution strategy is required.' });
    }
    try {
      const resolved = await resolveSyncConflictNonDestructive({
        actor: req.ehrActor!,
        conflictId,
        strategy: body.strategy
      });
      return reply.send({ conflict: resolved });
    } catch (err: any) {
      return reply.status(404).send({ error: err?.message || 'Conflict resolution failed.' });
    }
  });

  return fastify;
}
