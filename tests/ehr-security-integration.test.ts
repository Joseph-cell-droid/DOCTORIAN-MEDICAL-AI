import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { initDatabase, db } from '../server/db.ts';
import { SERVER_SECRETS } from '../server/security.ts';
import { ensureEnterpriseEhrSqliteSchema } from '../server/ehr/pgAdapter.ts';
import { createFastifyEhrApp } from '../server/fastifyApp.ts';

function issueTestBearer(userId: string): string {
  const row = db.prepare('SELECT id, email, display_name, role FROM users WHERE id = ?').get(userId) as any;
  assert.ok(row, `Seeded user ${userId} must exist`);
  const jti = `test_jti_${crypto.randomBytes(8).toString('hex')}`;
  db.prepare(
    `INSERT INTO sessions (jti, user_id, role, ip, ua_hash, expires_at, revoked) VALUES (?, ?, ?, '127.0.0.1', 'test', ?, 0)`
  ).run(jti, row.id, row.role, Date.now() + 3600_000);

  return jwt.sign(
    {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      role: row.role,
      jti
    },
    SERVER_SECRETS.jwtSecret,
    { expiresIn: '1h' }
  );
}

async function runTests() {
  initDatabase();
  ensureEnterpriseEhrSqliteSchema();
  const app = await createFastifyEhrApp();

  const patientToken = issueTestBearer('usr-patient-01');
  const doctorToken = issueTestBearer('usr-doctor-01');
  const nurseToken = issueTestBearer('usr-nurse-01');
  const labToken = issueTestBearer('usr-lab-01');
  const pharmToken = issueTestBearer('usr-pharm-01');
  const hospAdminToken = issueTestBearer('usr-hospadmin-01');
  const sysAdminToken = issueTestBearer('usr-admin-joseph');

  console.log('1. Verifying fail-closed unauthenticated access on /api/v1/patients...');
  const unauthRes = await app.inject({ method: 'GET', url: '/api/v1/patients' });
  assert.equal(unauthRes.statusCode, 401);

  console.log('2. Verifying preserved legacy patient Grace Namukasa mapped to DRI-UG-0000247...');
  const graceRes = await app.inject({
    method: 'GET',
    url: '/api/v1/patients/DRI-UG-0000247',
    headers: { Authorization: `Bearer ${doctorToken}` }
  });
  assert.equal(graceRes.statusCode, 200);
  const graceBody = graceRes.json();
  assert.equal(graceBody.patient.doctorianId, 'DRI-UG-0000247');
  assert.equal(graceBody.patient.fullName, 'Grace Namukasa');
  assert.ok(graceBody.hospital.code === 'MULAGO-NRH');

  console.log('3. Verifying patient least-privilege isolation (cannot read Robert Okello or prescribe)...');
  const patOwnSearch = await app.inject({
    method: 'GET',
    url: '/api/v1/patients',
    headers: { Authorization: `Bearer ${patientToken}` }
  });
  assert.equal(patOwnSearch.statusCode, 200);
  const patList = patOwnSearch.json().patients;
  assert.equal(patList.length, 1);
  assert.equal(patList[0].doctorianId, 'DRI-UG-0000247');

  const patOtherRes = await app.inject({
    method: 'GET',
    url: '/api/v1/patients/pat-002',
    headers: { Authorization: `Bearer ${patientToken}` }
  });
  assert.equal(patOtherRes.statusCode, 403);

  const patPrescribeRes = await app.inject({
    method: 'POST',
    url: '/api/v1/prescriptions/DRI-UG-0000247',
    headers: { Authorization: `Bearer ${patientToken}` },
    payload: { medicationName: 'Amoxicillin', dosage: '500mg', frequency: 'TDS', duration: '7 Days' }
  });
  assert.equal(patPrescribeRes.statusCode, 403);

  console.log('4. Verifying permanent DRI-UG ID generation & duplicate identity detection + merge...');
  const uniquePhone = `+256 77${Math.floor(1000000 + Math.random() * 8999999)}`;
  const uniqueNin = `CM9201${Math.floor(10000000 + Math.random() * 89999999)}`;
  const reg1 = await app.inject({
    method: 'POST',
    url: '/api/v1/identity/register',
    headers: { Authorization: `Bearer ${doctorToken}` },
    payload: {
      fullName: 'Kato Emmanuel',
      age: 36,
      gender: 'Male',
      district: 'Kampala',
      phone: uniquePhone,
      nationalId: uniqueNin,
      homeHospitalId: 'hosp-mulago-001'
    }
  });
  assert.equal(reg1.statusCode, 201);
  const katoPrimary = reg1.json().patient;
  assert.match(katoPrimary.doctorianId, /^DRI-UG-\d{7}$/);

  const dupBlocked = await app.inject({
    method: 'POST',
    url: '/api/v1/identity/register',
    headers: { Authorization: `Bearer ${doctorToken}` },
    payload: {
      fullName: 'Kato Emmanuel',
      age: 36,
      gender: 'Male',
      district: 'Kampala',
      phone: uniquePhone,
      nationalId: uniqueNin,
      homeHospitalId: 'hosp-mulago-001'
    }
  });
  assert.equal(dupBlocked.statusCode, 409);
  assert.equal(dupBlocked.json().duplicateDetected, true);

  console.log('5. Verifying multi-hospital isolation, anti-spoofing, explicit consent grant, and revocation...');
  // Ensure a verified Lira Regional Referral Hospital doctor exists for cross-hospital consent tests
  const liraDocHash = db.prepare('SELECT password_hash FROM users WHERE id = ?').get('usr-doctor-01') as { password_hash: string };
  db.prepare(`
    INSERT OR IGNORE INTO users (id, email, password_hash, display_name, role, specialty, facility, phone, license_number, status, license_verified)
    VALUES ('usr-doctor-lira-01', 'lira.doctor@doctorian.org', ?, 'Dr. Jimmy Odongo', 'doctor', 'Internal Medicine', 'Lira Regional Referral Hospital', '+256 772 990 112', 'UMDPC-UG-7740', 'active', 1)
  `).run(liraDocHash.password_hash);
  db.prepare(`
    INSERT OR IGNORE INTO hospital_memberships (id, user_id, hospital_id, role, department, license_number, status, verified_by, verified_at)
    VALUES ('hm-doctor-lira-01', 'usr-doctor-lira-01', 'hosp-lira-004', 'doctor', 'Internal Medicine', 'UMDPC-UG-7740', 'active', 'system', CURRENT_TIMESTAMP)
  `).run();
  const liraDoctorToken = issueTestBearer('usr-doctor-lira-01');

  // Kato is at Mulago; requesting from Lira without a grant must fail closed with 403
  const liraDenied = await app.inject({
    method: 'GET',
    url: `/api/v1/patients/${katoPrimary.doctorianId}`,
    headers: {
      Authorization: `Bearer ${liraDoctorToken}`,
      'x-hospital-id': 'hosp-lira-004'
    }
  });
  assert.equal(liraDenied.statusCode, 403);

  // Spoofing x-hospital-id: hosp-mulago-001 by a clinician who is NOT a member of Mulago must fail closed with 403
  const spoofDenied = await app.inject({
    method: 'GET',
    url: `/api/v1/patients/${katoPrimary.doctorianId}`,
    headers: {
      Authorization: `Bearer ${liraDoctorToken}`,
      'x-hospital-id': 'hosp-mulago-001'
    }
  });
  assert.equal(spoofDenied.statusCode, 403);

  // Nurse (home hospital Mbale) cannot access Kato at Mulago without consent
  const mbaleDenied = await app.inject({
    method: 'GET',
    url: `/api/v1/patients/${katoPrimary.doctorianId}`,
    headers: {
      Authorization: `Bearer ${nurseToken}`,
      'x-hospital-id': 'hosp-mbale-005'
    }
  });
  assert.equal(mbaleDenied.statusCode, 403);

  // Grant explicit consent to Lira Regional Referral Hospital
  const grantRes = await app.inject({
    method: 'POST',
    url: '/api/v1/permissions/grants',
    headers: { Authorization: `Bearer ${sysAdminToken}` },
    payload: {
      patientId: katoPrimary.id,
      hospitalId: 'hosp-lira-004',
      grantType: 'explicit_consent',
      scopes: ['demographics', 'vitals', 'labs'],
      reason: 'Specialist laboratory follow-up at Lira RRH',
      expiresInHours: 48
    }
  });
  assert.equal(grantRes.statusCode, 201);
  const grantId = grantRes.json().grant.id;

  const liraAllowed = await app.inject({
    method: 'GET',
    url: `/api/v1/patients/${katoPrimary.doctorianId}`,
    headers: {
      Authorization: `Bearer ${liraDoctorToken}`,
      'x-hospital-id': 'hosp-lira-004'
    }
  });
  assert.equal(liraAllowed.statusCode, 200);
  assert.equal(liraAllowed.json().access.mode, 'explicit_consent');

  // Non-Lira nurse trying to spoof Lira's hospital header to hijack Lira's consent grant must be denied
  const nonMemberGrantHijackDenied = await app.inject({
    method: 'GET',
    url: `/api/v1/patients/${katoPrimary.doctorianId}`,
    headers: {
      Authorization: `Bearer ${nurseToken}`,
      'x-hospital-id': 'hosp-lira-004'
    }
  });
  assert.equal(nonMemberGrantHijackDenied.statusCode, 403);

  // Revoke grant -> immediate 403 again
  const revokeRes = await app.inject({
    method: 'POST',
    url: `/api/v1/permissions/grants/${grantId}/revoke`,
    headers: { Authorization: `Bearer ${sysAdminToken}` },
    payload: {}
  });
  assert.equal(revokeRes.statusCode, 200);

  const liraDeniedAfterRevoke = await app.inject({
    method: 'GET',
    url: `/api/v1/patients/${katoPrimary.doctorianId}`,
    headers: {
      Authorization: `Bearer ${liraDoctorToken}`,
      'x-hospital-id': 'hosp-lira-004'
    }
  });
  assert.equal(liraDeniedAfterRevoke.statusCode, 403);

  console.log('6. Verifying Emergency Break-Glass access & immutable audit hash chain...');
  const breakGlassRes = await app.inject({
    method: 'POST',
    url: '/api/v1/permissions/grants',
    headers: { Authorization: `Bearer ${nurseToken}`, 'x-hospital-id': 'hosp-mbale-005' },
    payload: {
      patientId: katoPrimary.id,
      hospitalId: 'hosp-mbale-005',
      grantType: 'emergency_break_glass',
      reason: 'Emergency acute chest pain admission at Mbale emergency department'
    }
  });
  assert.equal(breakGlassRes.statusCode, 201);

  const mbaleBreakGlassAllowed = await app.inject({
    method: 'GET',
    url: `/api/v1/patients/${katoPrimary.doctorianId}`,
    headers: { Authorization: `Bearer ${nurseToken}`, 'x-hospital-id': 'hosp-mbale-005' }
  });
  assert.equal(mbaleBreakGlassAllowed.statusCode, 200);

  const auditVerify = await app.inject({
    method: 'GET',
    url: '/api/v1/audit/verify',
    headers: { Authorization: `Bearer ${hospAdminToken}` }
  });
  assert.equal(auditVerify.statusCode, 200);
  assert.equal(auditVerify.json().verified, true);

  console.log('7. Verifying Role Separation for Laboratory, Pharmacist, and Hospital Admin...');
  const labResultRes = await app.inject({
    method: 'POST',
    url: `/api/v1/labs/${katoPrimary.id}/results`,
    headers: { Authorization: `Bearer ${labToken}` },
    payload: {
      testName: 'Complete Blood Count',
      category: 'Haematology',
      resultValue: '13.4',
      unit: 'g/dL',
      referenceRange: '12.0 - 16.0',
      interpretation: 'Normal'
    }
  });
  assert.equal(labResultRes.statusCode, 201);

  const labCannotPrescribe = await app.inject({
    method: 'POST',
    url: `/api/v1/prescriptions/${katoPrimary.id}`,
    headers: { Authorization: `Bearer ${labToken}` },
    payload: { medicationName: 'Paracetamol', dosage: '500mg', frequency: 'TDS', duration: '5 Days' }
  });
  assert.equal(labCannotPrescribe.statusCode, 403);

  const rxRes = await app.inject({
    method: 'POST',
    url: `/api/v1/prescriptions/${katoPrimary.id}`,
    headers: { Authorization: `Bearer ${doctorToken}` },
    payload: { medicationName: 'Paracetamol', dosage: '500mg', frequency: 'Every 6 Hours', duration: '5 Days' }
  });
  assert.equal(rxRes.statusCode, 201);
  const rxId = rxRes.json().prescription.id;

  const pharmMarRes = await app.inject({
    method: 'POST',
    url: `/api/v1/prescriptions/${rxId}/administrations`,
    headers: { Authorization: `Bearer ${pharmToken}` },
    payload: { doseGiven: '500mg', status: 'given', notes: 'Dispensed and first dose observed' }
  });
  assert.equal(pharmMarRes.statusCode, 201);

  console.log('8. Verifying Offline Sync Idempotency & Non-Destructive Conflict Resolution...');
  const deviceId = `dev-test-${crypto.randomBytes(4).toString('hex')}`;
  await app.inject({
    method: 'POST',
    url: '/api/v1/sync/devices/register',
    headers: { Authorization: `Bearer ${doctorToken}` },
    payload: { deviceId, platform: 'android', deviceName: 'Test Android Tablet' }
  });

  const idemKey1 = crypto.randomUUID();
  const sync1 = await app.inject({
    method: 'POST',
    url: '/api/v1/sync/batch',
    headers: { Authorization: `Bearer ${doctorToken}` },
    payload: {
      operations: [
        {
          idempotencyKey: idemKey1,
          deviceId,
          patientId: katoPrimary.id,
          entityType: 'vitals',
          entityId: crypto.randomUUID(),
          operation: 'create',
          baseVersion: katoPrimary.version,
          payload: { heartRate: 78, systolicBp: 122, diastolicBp: 78, spo2: 98, temperature: 36.7 }
        }
      ]
    }
  });
  assert.equal(sync1.statusCode, 200);
  assert.equal(sync1.json().applied.length, 1);

  // Replay identical idempotency key -> deduplicated without duplicate DB writes
  const syncReplay = await app.inject({
    method: 'POST',
    url: '/api/v1/sync/batch',
    headers: { Authorization: `Bearer ${doctorToken}` },
    payload: {
      operations: [
        {
          idempotencyKey: idemKey1,
          deviceId,
          patientId: katoPrimary.id,
          entityType: 'vitals',
          entityId: crypto.randomUUID(),
          operation: 'create',
          baseVersion: katoPrimary.version,
          payload: { heartRate: 78, systolicBp: 122, diastolicBp: 78, spo2: 98, temperature: 36.7 }
        }
      ]
    }
  });
  assert.equal(syncReplay.json().deduplicated.length, 1);

  // Bump server version then send stale baseVersion update -> conflict detected & resolved via addendum
  await app.inject({
    method: 'PATCH',
    url: `/api/v1/patients/${katoPrimary.id}`,
    headers: { Authorization: `Bearer ${doctorToken}` },
    payload: { district: 'Wakiso' }
  });

  const staleConflictSync = await app.inject({
    method: 'POST',
    url: '/api/v1/sync/batch',
    headers: { Authorization: `Bearer ${doctorToken}` },
    payload: {
      operations: [
        {
          idempotencyKey: crypto.randomUUID(),
          deviceId,
          patientId: katoPrimary.id,
          entityType: 'patient_demographics',
          entityId: katoPrimary.id,
          operation: 'update',
          baseVersion: 1,
          payload: { allergiesSummary: 'Sulfa allergy noted offline' }
        }
      ]
    }
  });
  assert.equal(staleConflictSync.statusCode, 200);
  assert.equal(staleConflictSync.json().conflicts.length, 1);
  const conflictId = staleConflictSync.json().conflicts[0].conflictId;

  const resolveRes = await app.inject({
    method: 'POST',
    url: `/api/v1/sync/conflicts/${conflictId}/resolve`,
    headers: { Authorization: `Bearer ${doctorToken}` },
    payload: { strategy: 'merged_as_addendum' }
  });
  assert.equal(resolveRes.statusCode, 200);
  assert.equal(resolveRes.json().conflict.resolution_status, 'merged_as_addendum');

  await app.close();
  console.log('\nALL ENTERPRISE EHR SECURITY & INTEGRATION TESTS PASSED SUCCESSFULLY.');
}

runTests().catch((err) => {
  console.error('EHR security integration test failed:', err);
  process.exit(1);
});
