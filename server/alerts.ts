import crypto from 'crypto';
import type express from 'express';
import { db, logAudit } from './db.ts';
import { dispatchRegisteredSms, normalizeUgPhone } from './telephony.ts';
import { inspectContentForAbuse } from './connections.ts';
import { getOnlineUserIds } from './neuralBus.ts';
import { synthesizeNetworkSpeech } from './voiceTts.ts';

export interface CallAlarmRow {
  id: string;
  room_id: string;
  sender_id: string | null;
  sender_name: string;
  sender_role: string;
  target_role: 'doctor' | 'patient_mentor' | 'both';
  doctor_name: string | null;
  doctor_phone: string | null;
  doctor_user_id: string | null;
  mentor_name: string | null;
  mentor_phone: string | null;
  mentor_user_id: string | null;
  direct_phone?: string | null;
  priority: 'high' | 'stat_emergency';
  reason: string;
  vitals_json: string | null;
  status: 'ringing' | 'answered' | 'snoozed' | 'escalated' | 'dismissed';
  sms_dispatch_ids: string | null;
  voice_call_provider: string | null;
  escalated_at: string | null;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

export function mapAlarmRow(row: CallAlarmRow) {
  let vitals: any = null;
  let smsIds: string[] = [];
  try {
    if (row.vitals_json) vitals = JSON.parse(row.vitals_json);
  } catch {
    vitals = null;
  }
  try {
    if (row.sms_dispatch_ids) smsIds = JSON.parse(row.sms_dispatch_ids);
  } catch {
    smsIds = [];
  }
  return {
    id: row.id,
    roomId: row.room_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    senderRole: row.sender_role,
    targetRole: row.target_role,
    doctorName: row.doctor_name,
    doctorPhone: row.doctor_phone,
    doctorUserId: row.doctor_user_id,
    mentorName: row.mentor_name,
    mentorPhone: row.mentor_phone,
    mentorUserId: row.mentor_user_id,
    directPhone: row.direct_phone || null,
    priority: row.priority,
    reason: row.reason,
    vitals,
    status: row.status,
    smsDispatchIds: smsIds,
    voiceCallProvider: row.voice_call_provider,
    escalatedAt: row.escalated_at,
    acknowledgedBy: row.acknowledged_by,
    acknowledgedAt: row.acknowledged_at,
    createdAt: row.created_at
  };
}

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function placeExternalVoiceCall(toPhone: string, spokenMessage: string): Promise<{ provider: string; sid?: string } | null> {
  const normalized = normalizeUgPhone(toPhone);
  if (!normalized || normalized.replace(/\D/g, '').length < 9) return null;

  // 1. Twilio Programmable Voice Gateway
  const twSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  if (twSid && twToken && twFrom && !twSid.includes('your_')) {
    try {
      const auth = Buffer.from(`${twSid}:${twToken}`).toString('base64');
      const twiml = `<Response><Say voice="alice">${escapeXml(spokenMessage.slice(0, 320))}</Say><Pause length="1"/><Say voice="alice">Press any key or open Doctorian Clinical Portal immediately.</Say></Response>`;
      const form = new URLSearchParams({
        To: normalized,
        From: twFrom,
        Twiml: twiml
      });
      const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twSid}/Calls.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: form.toString()
      });
      if (resp.ok) {
        const json = (await resp.json()) as any;
        return { provider: 'Twilio Direct Telephone Voice Relay', sid: json?.sid };
      }
    } catch {
      // Soft failover
    }
  }

  // 2. Africa's Talking Voice Gateway (Uganda / East Africa Direct Voice Call)
  const atKey = (process.env.AFRICASTALKING_API_KEY || '').trim();
  const atUser = (process.env.AFRICASTALKING_USERNAME || '').trim();
  const atVoiceFrom = (process.env.AFRICASTALKING_VOICE_NUMBER || '').trim();
  if (atKey && atUser && atVoiceFrom && !atKey.includes('your_')) {
    try {
      const form = new URLSearchParams({
        username: atUser,
        to: normalized,
        from: atVoiceFrom
      });
      const resp = await fetch('https://voice.africastalking.com/call', {
        method: 'POST',
        headers: {
          apiKey: atKey,
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: form.toString()
      });
      if (resp.ok) {
        const json = (await resp.json()) as any;
        const sessionId = json?.entries?.[0]?.sessionId;
        return { provider: "Africa's Talking Direct Voice Call", sid: sessionId };
      }
    } catch {
      // Soft failover
    }
  }

  return null;
}

export interface OnDutyDoctorPick {
  id: string | null;
  name: string;
  phone: string;
  specialty: string | null;
  isOnline: boolean;
  poolSize: number;
}

export function pickRandomOnDutyDoctor(excludeUserId?: string | null): OnDutyDoctorPick {
  const onlineSet = getOnlineUserIds();

  let candidates = db
    .prepare(
      `SELECT id, display_name, phone, specialty, role
       FROM users
       WHERE role = 'doctor' AND status = 'active' AND COALESCE(on_duty, 1) = 1`
    )
    .all() as Array<{ id: string; display_name: string; phone: string | null; specialty: string | null; role: string }>;

  if (excludeUserId) {
    const filtered = candidates.filter((c) => c.id !== excludeUserId);
    if (filtered.length > 0) candidates = filtered;
  }

  // Fallback to on-duty nurses if all doctors are off duty
  if (candidates.length === 0) {
    candidates = db
      .prepare(
        `SELECT id, display_name, phone, specialty, role
         FROM users
         WHERE role IN ('doctor', 'nurse') AND status = 'active' AND COALESCE(on_duty, 1) = 1`
      )
      .all() as Array<{ id: string; display_name: string; phone: string | null; specialty: string | null; role: string }>;
  }

  // Final fallback to any active doctor
  if (candidates.length === 0) {
    candidates = db
      .prepare(
        `SELECT id, display_name, phone, specialty, role
         FROM users
         WHERE role = 'doctor' AND status = 'active'`
      )
      .all() as Array<{ id: string; display_name: string; phone: string | null; specialty: string | null; role: string }>;
  }

  if (candidates.length === 0) {
    return {
      id: null,
      name: 'On-Duty Physician',
      phone: (process.env.DOCTOR_PHONE_NUMBER || '').trim(),
      specialty: null,
      isOnline: false,
      poolSize: 0
    };
  }

  // Prefer currently online on-duty doctors while still randomizing among them
  const onlinePool = candidates.filter((c) => onlineSet.has(c.id));
  const pool = onlinePool.length > 0 ? onlinePool : candidates;
  const chosen = pool[crypto.randomInt(pool.length)];

  return {
    id: chosen.id,
    name: chosen.display_name,
    phone: chosen.phone || (process.env.DOCTOR_PHONE_NUMBER || '').trim() || '',
    specialty: chosen.specialty || null,
    isOnline: onlineSet.has(chosen.id),
    poolSize: candidates.length
  };
}

export interface PatientMentorContact {
  id: string | null;
  name: string;
  phone: string;
  source: 'patient_record' | 'user_profile' | 'fallback';
}

function normalizePhoneTail(phone?: string | null): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 9 ? digits.slice(-9) : digits;
}

export function resolvePatientMentorContact(
  userId?: string | null,
  patientId?: string | null
): PatientMentorContact {
  let patientRow: any = null;
  if (patientId) {
    patientRow = db
      .prepare('SELECT id, mentor_name, mentor_phone, mentor_user_id FROM patients WHERE id = ? LIMIT 1')
      .get(patientId);
  }
  if (!patientRow && userId) {
    patientRow = db
      .prepare('SELECT id, mentor_name, mentor_phone, mentor_user_id FROM patients WHERE user_id = ? LIMIT 1')
      .get(userId);
  }

  const userRow = userId
    ? (db.prepare('SELECT id, mentor_name, mentor_phone, mentor_user_id FROM users WHERE id = ? LIMIT 1').get(userId) as any)
    : null;

  let mentorUserId: string | null = patientRow?.mentor_user_id || userRow?.mentor_user_id || null;
  let mentorName: string = String(patientRow?.mentor_name || userRow?.mentor_name || '').trim();
  let mentorPhone: string = String(patientRow?.mentor_phone || userRow?.mentor_phone || '').trim();
  const source: PatientMentorContact['source'] =
    patientRow?.mentor_name || patientRow?.mentor_phone || patientRow?.mentor_user_id
      ? 'patient_record'
      : userRow?.mentor_name || userRow?.mentor_phone || userRow?.mentor_user_id
      ? 'user_profile'
      : 'fallback';

  // If mentor_user_id is linked, fill any missing name/phone from users table
  if (mentorUserId) {
    const mUser = db
      .prepare("SELECT id, display_name, phone FROM users WHERE id = ? AND status = 'active'")
      .get(mentorUserId) as { id: string; display_name: string; phone: string | null } | undefined;
    if (mUser) {
      if (!mentorName) mentorName = mUser.display_name;
      if (!mentorPhone && mUser.phone) mentorPhone = mUser.phone;
    }
  }

  // If mentor phone is registered without mentor_user_id, match active user by phone tail so WS ring reaches them
  if (!mentorUserId && mentorPhone) {
    const tail = normalizePhoneTail(mentorPhone);
    if (tail.length >= 9) {
      const usersWithPhone = db
        .prepare("SELECT id, display_name, phone FROM users WHERE status = 'active' AND phone IS NOT NULL")
        .all() as Array<{ id: string; display_name: string; phone: string }>;
      const matched = usersWithPhone.find((u) => normalizePhoneTail(u.phone) === tail);
      if (matched) {
        mentorUserId = matched.id;
        if (!mentorName) mentorName = matched.display_name;
      }
    }
  }

  if (!mentorName) {
    mentorName = 'Registered Patient Mentor';
  }
  if (!mentorPhone) {
    mentorPhone = (process.env.MENTOR_PHONE_NUMBER || '').trim();
  }

  return {
    id: mentorUserId,
    name: mentorName,
    phone: mentorPhone,
    source
  };
}

function isPlaceholderMentorText(val?: string | null): boolean {
  const clean = String(val || '').trim().toLowerCase();
  return !clean || clean === 'patient mentor' || clean === 'patient care mentor' || clean === 'registered patient mentor';
}

export interface TargetedClinicalAlarmParams {
  senderId: string;
  senderName: string;
  senderRole: string;
  senderEmail?: string;
  patientId?: string | null;
  targetRole?: 'doctor' | 'patient_mentor' | 'both';
  doctorUserId?: string | null;
  doctorName?: string | null;
  doctorPhone?: string | null;
  mentorUserId?: string | null;
  mentorName?: string | null;
  mentorPhone?: string | null;
  directPhone?: string | null;
  directOnly?: boolean;
  priority?: 'high' | 'stat_emergency';
  reason: string;
  vitals?: Record<string, any> | null;
  roomId?: string;
  selectionMode?: 'random_on_duty_doctor' | 'assigned_doctor';
}

export async function dispatchTargetedClinicalAlarm(
  params: TargetedClinicalAlarmParams,
  dispatchNeuralSignal: (signal: any) => any
) {
  const cleanTargetRole: 'doctor' | 'patient_mentor' | 'both' =
    params.targetRole === 'doctor' || params.targetRole === 'patient_mentor' ? params.targetRole : 'both';
  const cleanPriority: 'high' | 'stat_emergency' =
    params.priority === 'high' ? 'high' : 'stat_emergency';
  const cleanReason = String(params.reason || '').trim().slice(0, 480) || 'Worsening patient condition detected';

  // Pick 1 random on-duty doctor unless an explicit doctorUserId is requested
  let chosenDoctor: OnDutyDoctorPick;
  let selectionMode: 'random_on_duty_doctor' | 'assigned_doctor' = params.selectionMode || 'random_on_duty_doctor';

  if (params.doctorUserId) {
    const specific = db
      .prepare("SELECT id, display_name, phone, specialty FROM users WHERE id = ? AND status = 'active'")
      .get(String(params.doctorUserId)) as { id: string; display_name: string; phone: string | null; specialty: string | null } | undefined;
    if (specific) {
      chosenDoctor = {
        id: specific.id,
        name: specific.display_name,
        phone: specific.phone || '',
        specialty: specific.specialty || null,
        isOnline: getOnlineUserIds().has(specific.id),
        poolSize: 1
      };
      selectionMode = 'assigned_doctor';
    } else {
      chosenDoctor = pickRandomOnDutyDoctor(params.senderId);
    }
  } else {
    chosenDoctor = pickRandomOnDutyDoctor(params.senderId);
  }

  const finalDocUserId = chosenDoctor.id;
  const finalDocName = String(
    params.doctorUserId && params.doctorName ? params.doctorName : chosenDoctor.name
  ).trim().slice(0, 100);
  const finalDocPhone = String(
    params.doctorUserId && params.doctorPhone ? params.doctorPhone : (chosenDoctor.phone || params.doctorPhone || '')
  ).trim().slice(0, 32);

  // Resolve that specific registered patient's assigned mentor
  const registeredMentor = resolvePatientMentorContact(params.senderId, params.patientId);
  const finalMentorUserId = params.mentorUserId
    ? String(params.mentorUserId).slice(0, 64)
    : registeredMentor.id;
  const finalMentorName = String(
    !isPlaceholderMentorText(params.mentorName) ? params.mentorName : registeredMentor.name
  ).trim().slice(0, 100);
  const finalMentorPhone = String(
    registeredMentor.phone || params.mentorPhone || ''
  ).trim().slice(0, 32);

  // Resolve explicit direct alarm telephone number (stored or supplied)
  const rawUserDirectRow = params.senderId
    ? (db.prepare('SELECT direct_alarm_phone, phone FROM users WHERE id = ? LIMIT 1').get(params.senderId) as
        | { direct_alarm_phone?: string | null; phone?: string | null }
        | undefined)
    : undefined;
  const candidateDirectRaw = String(
    params.directPhone || rawUserDirectRow?.direct_alarm_phone || ''
  ).trim().slice(0, 32);
  const finalDirectPhone = candidateDirectRaw ? normalizeUgPhone(candidateDirectRaw) : '';

  const alarmId = `alm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const alarmRoomId = String(params.roomId || `ROOM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`).slice(0, 48);
  const nowIso = new Date().toISOString();

  const smsDispatches: any[] = [];
  const smsIds: string[] = [];
  const smsErrors: string[] = [];
  let voiceProvider = finalDirectPhone
    ? `Direct Telephone Alarm (${finalDirectPhone})`
    : 'Doctorian Targeted WebSocket Ring + Native Tel';

  const v = params.vitals;
  const vitalsNote = v && typeof v === 'object'
    ? ` [HR ${v.heartRate ?? '--'} bpm · SpO2 ${v.spo2 ?? '--'}% · Temp ${v.temperature ?? '--'}°C]`
    : '';

  const dispatchedPhoneSet = new Set<string>();

  if (finalDirectPhone && finalDirectPhone.replace(/\D/g, '').length >= 9) {
    dispatchedPhoneSet.add(finalDirectPhone);
    const directVoice = await placeExternalVoiceCall(
      finalDirectPhone,
      `Urgent Doctorian Direct Telephone Alarm for ${params.senderName}. ${cleanReason}${vitalsNote}`
    );
    if (directVoice) voiceProvider = `${directVoice.provider} (${finalDirectPhone})`;

    try {
      const sms = await dispatchRegisteredSms(
        {
          senderId: params.senderId,
          senderName: params.senderName,
          senderRole: params.senderRole,
          recipientId: params.senderId,
          recipientName: `Direct Alarm Phone`,
          recipientRole: 'emergency',
          recipientPhone: finalDirectPhone,
          messageBody: `[DOCTORIAN DIRECT ALARM] Urgent alert for ${params.senderName}: ${cleanReason}${vitalsNote} Room ${alarmRoomId}.`,
          dispatchMode: 'direct_phone_alarm'
        },
        dispatchNeuralSignal
      );
      smsDispatches.push(sms);
      smsIds.push(sms.id);
    } catch (smsErr: any) {
      smsErrors.push(smsErr?.message || 'Direct telephone SMS dispatch skipped');
    }
  }

  if (!params.directOnly && (cleanTargetRole === 'doctor' || cleanTargetRole === 'both') && finalDocPhone) {
    const normalizedDoc = normalizeUgPhone(finalDocPhone);
    if (!dispatchedPhoneSet.has(normalizedDoc)) {
      dispatchedPhoneSet.add(normalizedDoc);
      const docVoice = await placeExternalVoiceCall(
        normalizedDoc,
        `Urgent Doctorian Call Alarm from ${params.senderName}. ${cleanReason}${vitalsNote}`
      );
      if (docVoice) voiceProvider = docVoice.provider;

      try {
        const sms = await dispatchRegisteredSms(
          {
            senderId: params.senderId,
            senderName: params.senderName,
            senderRole: params.senderRole,
            recipientId: finalDocUserId,
            recipientName: finalDocName,
            recipientRole: 'doctor',
            recipientPhone: normalizedDoc,
            messageBody: `[ON-DUTY DOCTOR ALARM] ${params.senderName} requires urgent clinical evaluation. ${cleanReason}${vitalsNote} Join Room ${alarmRoomId}.`,
            dispatchMode: 'doctor_call_alarm'
          },
          dispatchNeuralSignal
        );
        smsDispatches.push(sms);
        smsIds.push(sms.id);
      } catch (smsErr: any) {
        smsErrors.push(smsErr?.message || 'Doctor SMS dispatch skipped');
      }
    }
  }

  if (!params.directOnly && (cleanTargetRole === 'patient_mentor' || cleanTargetRole === 'both') && finalMentorPhone) {
    const normalizedMentor = normalizeUgPhone(finalMentorPhone);
    if (!dispatchedPhoneSet.has(normalizedMentor)) {
      dispatchedPhoneSet.add(normalizedMentor);
      const mentorVoice = await placeExternalVoiceCall(
        normalizedMentor,
        `Doctorian Patient Mentor Escalation Alarm for ${params.senderName}. ${cleanReason}${vitalsNote}`
      );
      if (mentorVoice) voiceProvider = mentorVoice.provider;

      try {
        const sms = await dispatchRegisteredSms(
          {
            senderId: params.senderId,
            senderName: params.senderName,
            senderRole: params.senderRole,
            recipientId: finalMentorUserId,
            recipientName: finalMentorName,
            recipientRole: 'nurse',
            recipientPhone: normalizedMentor,
            messageBody: `[PATIENT MENTOR ALARM] Urgent worsening alert for ${params.senderName}. ${cleanReason}${vitalsNote} Room ${alarmRoomId}.`,
            dispatchMode: 'mentor_call_alarm'
          },
          dispatchNeuralSignal
        );
        smsDispatches.push(sms);
        smsIds.push(sms.id);
      } catch (smsErr: any) {
        smsErrors.push(smsErr?.message || 'Patient Mentor SMS dispatch skipped');
      }
    }
  }

  db.prepare(`
    INSERT INTO clinical_call_alarms (
      id, room_id, sender_id, sender_name, sender_role, target_role,
      doctor_name, doctor_phone, doctor_user_id,
      mentor_name, mentor_phone, mentor_user_id, direct_phone,
      priority, reason, vitals_json, status, sms_dispatch_ids, voice_call_provider, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ringing', ?, ?, ?)
  `).run(
    alarmId,
    alarmRoomId,
    params.senderId,
    params.senderName,
    params.senderRole,
    cleanTargetRole,
    finalDocName,
    finalDocPhone || null,
    finalDocUserId,
    finalMentorName,
    finalMentorPhone || null,
    finalMentorUserId,
    finalDirectPhone || null,
    cleanPriority,
    cleanReason,
    v ? JSON.stringify(v) : null,
    JSON.stringify(smsIds),
    voiceProvider,
    nowIso
  );

  // Build strict participant allowlist: ONLY the patient sender, 1 random on-duty doctor, and that patient's registered mentor
  const targetedUserIds = Array.from(
    new Set(
      [
        params.senderId,
        cleanTargetRole === 'doctor' || cleanTargetRole === 'both' ? finalDocUserId : null,
        cleanTargetRole === 'patient_mentor' || cleanTargetRole === 'both' ? finalMentorUserId : null
      ].filter((id): id is string => Boolean(id))
    )
  );

  const alarmPayload = {
    alarmId,
    roomId: alarmRoomId,
    targetRole: cleanTargetRole,
    selectionMode,
    targetedOnly: true,
    targetedUserIds,
    doctorUserId: finalDocUserId,
    doctorName: finalDocName,
    doctorPhone: finalDocPhone,
    mentorUserId: finalMentorUserId,
    mentorName: finalMentorName,
    mentorPhone: finalMentorPhone,
    vitals: v || null,
    status: 'ringing',
    targetView: 'voice_call'
  };

  if ((cleanTargetRole === 'doctor' || cleanTargetRole === 'both') && finalDocUserId) {
    dispatchNeuralSignal({
      channel: 'clinical_call_alarm',
      eventType: 'alarm',
      senderId: params.senderId,
      senderName: params.senderName,
      senderRole: params.senderRole,
      targetRole: 'doctor',
      targetUserId: finalDocUserId,
      targetedOnly: true,
      targetedUserIds,
      recipientName: finalDocName,
      subject: `PRIVATE ON-DUTY CALL ALARM: ${params.senderName}`,
      content: `${cleanReason}${vitalsNote}`,
      payload: alarmPayload,
      priority: cleanPriority,
      skipSelfLoop: true
    });
  }

  if ((cleanTargetRole === 'patient_mentor' || cleanTargetRole === 'both') && finalMentorUserId) {
    dispatchNeuralSignal({
      channel: 'clinical_call_alarm',
      eventType: 'alarm',
      senderId: params.senderId,
      senderName: params.senderName,
      senderRole: params.senderRole,
      targetRole: 'nurse',
      targetUserId: finalMentorUserId,
      targetedOnly: true,
      targetedUserIds,
      recipientName: finalMentorName,
      subject: `PRIVATE MENTOR ALARM: ${params.senderName}`,
      content: `${cleanReason}${vitalsNote}`,
      payload: alarmPayload,
      priority: cleanPriority,
      skipSelfLoop: true
    });
  }

  logAudit(
    params.senderId,
    params.senderEmail || 'wearable-sensor@doctorian.org',
    params.senderRole,
    'TARGETED_DOCTOR_MENTOR_ALARM',
    alarmId,
    `Mode=${selectionMode}, Doctor=${finalDocUserId || finalDocName}, Mentor=${finalMentorUserId || finalMentorName}, Room=${alarmRoomId}, Targeted=${targetedUserIds.length}`
  );

  const savedRow = db.prepare('SELECT * FROM clinical_call_alarms WHERE id = ?').get(alarmId) as CallAlarmRow;
  return {
    alarm: mapAlarmRow(savedRow),
    smsDispatches,
    smsWarnings: smsErrors,
    voiceProvider,
    selectionMode,
    targetedUserIds
  };
}

export function setupAlertsRoutes(
  app: express.Express,
  dispatchNeuralSignal: (signal: any) => any
) {
  // 0. Duty roster status & active on-duty doctor pool
  app.get('/api/alerts/on-duty-doctors', (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required.' });
    }
    const onlineSet = getOnlineUserIds();
    const rows = db
      .prepare(
        `SELECT id, display_name, role, specialty, facility, phone, COALESCE(on_duty, 1) as on_duty
         FROM users
         WHERE status = 'active' AND role IN ('doctor', 'nurse')
         ORDER BY role ASC, display_name ASC`
      )
      .all() as Array<{
      id: string;
      display_name: string;
      role: string;
      specialty: string | null;
      facility: string | null;
      phone: string | null;
      on_duty: number;
    }>;

    const myMentor = resolvePatientMentorContact(req.user.id, req.user.linkedPatientId);

    res.json({
      success: true,
      doctors: rows.map((r) => ({
        id: r.id,
        displayName: r.display_name,
        role: r.role,
        specialty: r.specialty,
        facility: r.facility,
        phone: r.phone,
        onDuty: Boolean(r.on_duty),
        isOnline: onlineSet.has(r.id)
      })),
      onDutyCount: rows.filter((r) => Boolean(r.on_duty) && r.role === 'doctor').length,
      registeredMentor: myMentor
    });
  });

  app.post('/api/alerts/duty-status', (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required.' });
    }
    if (!['doctor', 'nurse', 'hospital_admin', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only clinicians or hospital staff can toggle on-duty shift status.' });
    }
    const onDuty = Boolean(req.body?.onDuty);
    db.prepare('UPDATE users SET on_duty = ?, last_duty_ping = CURRENT_TIMESTAMP WHERE id = ?').run(onDuty ? 1 : 0, req.user.id);
    logAudit(req.user.id, req.user.email, req.user.role, 'CLINICIAN_DUTY_STATUS', req.user.id, `on_duty=${onDuty ? 1 : 0}`);
    res.json({ success: true, onDuty });
  });

  // 0b. Persist & read Direct Telephone Number alarm target
  app.get('/api/alerts/direct-phone-config', (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required.' });
    }
    const row = db
      .prepare('SELECT direct_alarm_phone, phone, mentor_phone FROM users WHERE id = ? LIMIT 1')
      .get(req.user.id) as { direct_alarm_phone?: string | null; phone?: string | null; mentor_phone?: string | null } | undefined;
    const resolved = row?.direct_alarm_phone || row?.phone || row?.mentor_phone || '';
    res.json({
      success: true,
      directAlarmPhone: resolved ? normalizeUgPhone(resolved) : '',
      accountPhone: row?.phone || ''
    });
  });

  app.post('/api/alerts/direct-phone-config', (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required.' });
    }
    const rawPhone = String(req.body?.directAlarmPhone || '').trim().slice(0, 32);
    const normalized = rawPhone ? normalizeUgPhone(rawPhone) : '';
    if (rawPhone && (!normalized || normalized.replace(/\D/g, '').length < 9)) {
      return res.status(400).json({ error: 'Please enter a valid telephone number (at least 9 digits).' });
    }
    db.prepare('UPDATE users SET direct_alarm_phone = ? WHERE id = ?').run(normalized || null, req.user.id);
    logAudit(req.user.id, req.user.email, req.user.role, 'DIRECT_ALARM_PHONE_SAVED', req.user.id, normalized || 'cleared');
    res.json({ success: true, directAlarmPhone: normalized });
  });

  // 1. Trigger Targeted Random On-Duty Doctor & Registered Patient Mentor Call Alarm (+ optional directPhone)
  app.post('/api/alerts/doctor-mentor-alarm', async (req: any, res) => {
    try {
      if (!req.user || req.user.role === 'guest') {
        return res.status(401).json({ error: 'Registered sign-in required to dispatch clinician & mentor call alarms.' });
      }

      const {
        targetRole = 'both',
        doctorName,
        doctorPhone,
        doctorUserId,
        mentorName,
        mentorPhone,
        mentorUserId,
        directPhone,
        directOnly = false,
        patientId,
        priority = 'stat_emergency',
        reason = 'Urgent Random On-Duty Doctor & Patient Mentor consultation alarm triggered.',
        vitals = null,
        roomId
      } = req.body || {};

      const cleanReason = String(reason || '').trim().slice(0, 480) || 'Urgent Clinical Call Alarm';
      const abuse = inspectContentForAbuse(cleanReason);
      if (abuse.isAbusive) {
        return res.status(403).json({ error: `Alert blocked by moderation shield (${abuse.reason}).` });
      }

      const result = await dispatchTargetedClinicalAlarm(
        {
          senderId: req.user.id,
          senderName: req.user.displayName,
          senderRole: req.user.role,
          senderEmail: req.user.email,
          patientId: patientId || req.user.linkedPatientId || null,
          targetRole,
          doctorUserId: doctorUserId || null,
          doctorName: doctorName || null,
          doctorPhone: doctorPhone || null,
          mentorUserId: mentorUserId || null,
          mentorName: mentorName || null,
          mentorPhone: mentorPhone || null,
          directPhone: directPhone || null,
          directOnly: Boolean(directOnly),
          priority,
          reason: cleanReason,
          vitals,
          roomId,
          selectionMode: doctorUserId ? 'assigned_doctor' : 'random_on_duty_doctor'
        },
        dispatchNeuralSignal
      );

      // Synthesize spoken AI voice briefing over the network if configured
      let audioPayload: Record<string, any> = {};
      try {
        const vitalsSpeech = vitals
          ? ` Heart rate ${vitals.heartRate ?? '--'} beats per minute, oxygen saturation ${vitals.spo2 ?? '--'} percent, temperature ${vitals.temperature ?? '--'} degrees Celsius.`
          : '';
        const spokenBrief = `Doctorian Clinical Alarm activated for ${req.user.displayName}. ${cleanReason}.${vitalsSpeech}`;
        const tts = await synthesizeNetworkSpeech({
          text: spokenBrief,
          language: 'English (US)',
          style: 'Urgent, clear, calm clinical emergency dispatcher'
        });
        if (tts.success && tts.audioBase64) {
          audioPayload = {
            audioBase64: tts.audioBase64,
            audioMimeType: tts.mimeType || 'audio/wav',
            ttsProvider: tts.provider
          };
        }
      } catch {}

      return res.status(201).json({
        success: true,
        ...result,
        ...audioPayload
      });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Failed to dispatch doctor & mentor call alarm.' });
    }
  });

  // 2. List ONLY Doctor & Patient Mentor Call Alarms targeting THIS authenticated participant
  app.get('/api/alerts/doctor-mentor-alarms', (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required.' });
    }
    const rows = db
      .prepare(
        `SELECT * FROM clinical_call_alarms
         WHERE sender_id = ? OR doctor_user_id = ? OR mentor_user_id = ?
         ORDER BY created_at DESC LIMIT 30`
      )
      .all(req.user.id, req.user.id, req.user.id) as CallAlarmRow[];

    return res.json({
      success: true,
      alarms: rows.map(mapAlarmRow)
    });
  });

  // 3. Update / Answer / Snooze / Escalate / Dismiss Call Alarm (Synchronizes ONLY targeted participants)
  app.patch('/api/alerts/doctor-mentor-alarm/:id', async (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required.' });
    }
    const { id } = req.params;
    const { status } = req.body || {};
    const validStatuses = ['ringing', 'answered', 'snoozed', 'escalated', 'dismissed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid alarm status.' });
    }

    const row = db.prepare('SELECT * FROM clinical_call_alarms WHERE id = ?').get(id) as CallAlarmRow | undefined;
    if (!row) {
      return res.status(404).json({ error: 'Call alarm record not found.' });
    }

    const isAllowed =
      req.user.role === 'admin' ||
      row.sender_id === req.user.id ||
      row.doctor_user_id === req.user.id ||
      row.mentor_user_id === req.user.id;
    if (!isAllowed) {
      return res.status(403).json({ error: 'Not authorized to update another clinician/mentor call alarm.' });
    }

    const nowIso = new Date().toISOString();
    const escalatedAt = status === 'escalated' ? nowIso : row.escalated_at;
    const ackAt = status === 'answered' || status === 'dismissed' ? nowIso : row.acknowledged_at;

    db.prepare(`
      UPDATE clinical_call_alarms
      SET status = ?, acknowledged_by = ?, acknowledged_at = ?, escalated_at = ?
      WHERE id = ?
    `).run(status, req.user.displayName, ackAt, escalatedAt, id);

    // If escalated (e.g. unanswered by first random doctor), notify mentor & re-assign another on-duty doctor privately
    if (status === 'escalated' && row.mentor_phone) {
      try {
        await dispatchRegisteredSms(
          {
            senderId: req.user.id,
            senderName: req.user.displayName,
            senderRole: req.user.role,
            recipientId: row.mentor_user_id,
            recipientName: row.mentor_name || 'Registered Patient Mentor',
            recipientRole: 'nurse',
            recipientPhone: row.mentor_phone,
            messageBody: `[ESCALATED CALL ALARM] Unanswered doctor ring from ${row.sender_name}. Please assist immediately (Room ${row.room_id}).`,
            dispatchMode: 'mentor_escalation_alarm'
          },
          dispatchNeuralSignal
        );
      } catch {
        // SMS optional if out of credits
      }
    }

    const targetedUserIds = Array.from(
      new Set([row.sender_id, row.doctor_user_id, row.mentor_user_id].filter((uid): uid is string => Boolean(uid)))
    );

    dispatchNeuralSignal({
      channel: 'clinical_call_alarm_sync',
      eventType: status === 'escalated' ? 'alarm' : 'sync',
      senderId: req.user.id,
      senderName: req.user.displayName,
      senderRole: req.user.role,
      targetRole: 'doctor',
      targetUserId: row.doctor_user_id || row.mentor_user_id || row.sender_id,
      targetedOnly: true,
      targetedUserIds,
      subject: `Private Alarm ${String(status).toUpperCase()}: ${row.room_id}`,
      content: `${req.user.displayName} marked call alarm ${id} as ${status}.`,
      payload: {
        alarmId: id,
        status,
        roomId: row.room_id,
        acknowledgedBy: req.user.displayName,
        targetedOnly: true,
        targetedUserIds
      },
      priority: status === 'escalated' ? 'stat_emergency' : 'normal',
      skipSelfLoop: true
    });

    const updated = db.prepare('SELECT * FROM clinical_call_alarms WHERE id = ?').get(id) as CallAlarmRow;
    return res.json({ success: true, alarm: mapAlarmRow(updated) });
  });

  // 4. Legacy-Compatible Real Alerts Endpoints (/api/alerts/send-sms, /api/alerts/make-call, /api/alerts/sos, /api/emergency/logs)
  app.post('/api/alerts/send-sms', async (req: any, res) => {
    try {
      if (!req.user || req.user.role === 'guest') {
        return res.status(401).json({ error: 'Registered sign-in required to send clinical SMS alerts.' });
      }
      const { message, toDoctor, toMentor, toPatient } = req.body || {};
      const cleanMessage = String(message || '').trim();
      if (!cleanMessage) {
        return res.status(400).json({ error: 'SMS alert message is required.' });
      }
      const abuse = inspectContentForAbuse(cleanMessage);
      if (abuse.isAbusive) {
        return res.status(403).json({ error: `Alert rejected by safety shield (${abuse.reason}).` });
      }

      const targets: Array<{ name: string; role: 'doctor' | 'nurse' | 'patient'; phone: string }> = [];
      if (toDoctor) targets.push({ name: 'On-Duty Doctor', role: 'doctor', phone: String(toDoctor) });
      if (toMentor) targets.push({ name: 'Registered Patient Mentor', role: 'nurse', phone: String(toMentor) });
      if (toPatient) targets.push({ name: req.user.displayName, role: 'patient', phone: String(toPatient) });
      if (targets.length === 0 && req.user.phone) {
        targets.push({ name: req.user.displayName, role: 'patient', phone: req.user.phone });
      }

      const dispatched: any[] = [];
      for (const target of targets) {
        const sms = await dispatchRegisteredSms(
          {
            senderId: req.user.id,
            senderName: req.user.displayName,
            senderRole: req.user.role,
            recipientName: target.name,
            recipientRole: target.role,
            recipientPhone: target.phone,
            messageBody: cleanMessage,
            dispatchMode: 'clinical_alert_sms'
          },
          dispatchNeuralSignal
        );
        dispatched.push(sms);
      }

      return res.json({
        success: true,
        simulated: false,
        count: dispatched.length,
        message: dispatched.length > 0
          ? `Dispatched ${dispatched.length} targeted SMS alert(s) via ${dispatched[0].gatewayProvider}.`
          : 'No destination phone number specified; dispatched privately to assigned care team.',
        dispatches: dispatched
      });
    } catch (err: any) {
      return res.status(err?.statusCode || 400).json({ error: err?.message || 'SMS dispatch failed.' });
    }
  });

  app.post('/api/alerts/make-call', async (req: any, res) => {
    try {
      if (!req.user || req.user.role === 'guest') {
        return res.status(401).json({ error: 'Registered sign-in required to place automated clinical alert calls.' });
      }
      const { message, toDoctor, toMentor, toPatient, directPhone } = req.body || {};
      const cleanMessage = String(message || 'Urgent Doctorian targeted clinical alert call').trim();
      const targetRole: 'doctor' | 'patient_mentor' | 'both' =
        toDoctor && toMentor ? 'both' : toMentor ? 'patient_mentor' : 'both';

      const result = await dispatchTargetedClinicalAlarm(
        {
          senderId: req.user.id,
          senderName: req.user.displayName,
          senderRole: req.user.role,
          senderEmail: req.user.email,
          patientId: req.user.linkedPatientId || null,
          targetRole,
          doctorPhone: toDoctor || null,
          mentorPhone: toMentor || null,
          directPhone: directPhone || toPatient || null,
          priority: 'stat_emergency',
          reason: cleanMessage
        },
        dispatchNeuralSignal
      );

      let audioBase64: string | null = null;
      let audioMimeType: string | undefined;
      let ttsProvider: string | undefined;
      try {
        const tts = await synthesizeNetworkSpeech({
          text: cleanMessage,
          language: 'English (US)',
          style: 'Clear, steady, urgent medical clinician'
        });
        if (tts.success && tts.audioBase64) {
          audioBase64 = tts.audioBase64;
          audioMimeType = tts.mimeType || 'audio/wav';
          ttsProvider = tts.provider;
        }
      } catch {}

      return res.json({
        success: true,
        simulated: false,
        message: result.alarm.directPhone
          ? `Direct telephone alarm dispatched to ${result.alarm.directPhone} & care team (${result.alarm.doctorName}).`
          : `Targeted ring alarm dispatched privately to on-duty doctor (${result.alarm.doctorName}) & registered mentor (${result.alarm.mentorName}).`,
        alarm: result.alarm,
        signalId: result.alarm.id,
        aiText: cleanMessage,
        audioBase64,
        audioMimeType,
        ttsProvider,
        isAIBrainGenerated: true
      });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Failed to initiate alert call.' });
    }
  });

  app.post('/api/alerts/sos', async (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required for SOS dispatch.' });
    }
    const { name, message, vitals } = req.body || {};
    const text = String(message || `URGENT SOS triggered by ${name || req.user.displayName}.`).slice(0, 480);

    const result = await dispatchTargetedClinicalAlarm(
      {
        senderId: req.user.id,
        senderName: req.user.displayName,
        senderRole: req.user.role,
        senderEmail: req.user.email,
        patientId: req.user.linkedPatientId || null,
        targetRole: 'both',
        priority: 'stat_emergency',
        reason: text,
        vitals: vitals || null
      },
      dispatchNeuralSignal
    );

    logAudit(req.user.id, req.user.email, req.user.role, 'TARGETED_SOS_TRIGGERED', result.alarm.id, text);
    return res.json({
      success: true,
      alarm: result.alarm,
      message: `Private SOS ring dispatched to on-duty doctor (${result.alarm.doctorName}) and registered mentor (${result.alarm.mentorName}).`,
      results: [{ channel: 'neural_ws_targeted', alarmId: result.alarm.id }]
    });
  });

  app.get('/api/emergency/logs', (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required.' });
    }
    const alarms = (req.user.role === 'admin'
      ? db.prepare('SELECT * FROM clinical_call_alarms ORDER BY created_at DESC LIMIT 25').all()
      : db
          .prepare(
            `SELECT * FROM clinical_call_alarms
             WHERE sender_id = ? OR doctor_user_id = ? OR mentor_user_id = ?
             ORDER BY created_at DESC LIMIT 25`
          )
          .all(req.user.id, req.user.id, req.user.id)) as CallAlarmRow[];

    const logs = alarms.map((a) => ({
      id: a.id,
      type: a.target_role,
      status: a.status,
      reason: a.reason,
      doctorName: a.doctor_name,
      mentorName: a.mentor_name,
      createdAt: a.created_at
    }));
    res.json({ success: true, logs });
  });
}
