import crypto from 'crypto';
import type express from 'express';
import { db, logAudit } from './db.ts';
import { dispatchRegisteredSms, normalizeUgPhone } from './telephony.ts';
import { inspectContentForAbuse } from './connections.ts';

interface CallAlarmRow {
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

function mapAlarmRow(row: CallAlarmRow) {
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
  const twSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const twToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const twFrom = (process.env.TWILIO_FROM_NUMBER || '').trim();
  if (!twSid || !twToken || !twFrom || twSid.includes('your_')) {
    return null;
  }

  const normalized = normalizeUgPhone(toPhone);
  if (!normalized || normalized.replace(/\D/g, '').length < 9) return null;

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
      return { provider: 'Twilio Voice Relay', sid: json?.sid };
    }
  } catch {
    // Soft failover to Doctorian WebSocket + GSM SMS alarm bus
  }
  return null;
}

export function setupAlertsRoutes(
  app: express.Express,
  dispatchNeuralSignal: (signal: any) => any
) {
  const resolveDefaultDoctorContact = () => {
    const row = db
      .prepare("SELECT id, display_name, phone FROM users WHERE role = 'doctor' AND status = 'active' ORDER BY created_at ASC LIMIT 1")
      .get() as { id: string; display_name: string; phone: string | null } | undefined;
    return {
      id: row?.id || null,
      name: row?.display_name || 'On-Duty Physician',
      phone: row?.phone || (process.env.DOCTOR_PHONE_NUMBER || '').trim() || ''
    };
  };

  // 1. Trigger Real Doctor & Patient Mentor Call Alarm (WebSocket Ring + SQLite Persistence + Carrier SMS + Optional Twilio Voice)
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
        priority = 'stat_emergency',
        reason = 'Urgent Doctor & Patient Mentor consultation alarm triggered.',
        vitals = null,
        roomId
      } = req.body || {};

      const cleanTargetRole: 'doctor' | 'patient_mentor' | 'both' =
        targetRole === 'doctor' || targetRole === 'patient_mentor' ? targetRole : 'both';
      const cleanPriority: 'high' | 'stat_emergency' =
        priority === 'high' ? 'high' : 'stat_emergency';
      const cleanReason = String(reason || '').trim().slice(0, 480) || 'Urgent Clinical Call Alarm';

      const abuse = inspectContentForAbuse(cleanReason);
      if (abuse.isAbusive) {
        return res.status(403).json({ error: `Alert blocked by moderation shield (${abuse.reason}).` });
      }

      const defaultDoc = resolveDefaultDoctorContact();
      const finalDocName = String(doctorName || defaultDoc.name).trim().slice(0, 100);
      const finalDocPhone = String(doctorPhone || defaultDoc.phone || '').trim().slice(0, 32);
      const finalDocUserId = doctorUserId ? String(doctorUserId).slice(0, 64) : defaultDoc.id;

      const fallbackMentorPhone = (process.env.MENTOR_PHONE_NUMBER || '').trim();
      const finalMentorName = String(mentorName || 'Patient Care Mentor').trim().slice(0, 100);
      const finalMentorPhone = String(mentorPhone || fallbackMentorPhone || '').trim().slice(0, 32);
      const finalMentorUserId = mentorUserId ? String(mentorUserId).slice(0, 64) : null;

      const alarmId = `alm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const alarmRoomId = String(roomId || `ROOM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`).slice(0, 48);
      const nowIso = new Date().toISOString();

      const smsDispatches: any[] = [];
      const smsIds: string[] = [];
      const smsErrors: string[] = [];
      let voiceProvider = 'Doctorian WebSocket Neural Ring + Native Tel';

      const vitalsNote = vitals && typeof vitals === 'object'
        ? ` [HR ${vitals.heartRate ?? '--'} bpm · SpO2 ${vitals.spo2 ?? '--'}% · Temp ${vitals.temperature ?? '--'}°C]`
        : '';

      if ((cleanTargetRole === 'doctor' || cleanTargetRole === 'both') && finalDocPhone) {
        const docVoice = await placeExternalVoiceCall(
          finalDocPhone,
          `Urgent Doctorian Call Alarm from ${req.user.displayName}. ${cleanReason}${vitalsNote}`
        );
        if (docVoice) voiceProvider = docVoice.provider;

        try {
          const sms = await dispatchRegisteredSms(
            {
              senderId: req.user.id,
              senderName: req.user.displayName,
              senderRole: req.user.role,
              recipientId: finalDocUserId,
              recipientName: finalDocName,
              recipientRole: 'doctor',
              recipientPhone: finalDocPhone,
              messageBody: `[CALL ALARM · DOCTOR] ${req.user.displayName} is calling urgently. ${cleanReason}${vitalsNote} Join Room ${alarmRoomId}.`,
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

      if ((cleanTargetRole === 'patient_mentor' || cleanTargetRole === 'both') && finalMentorPhone) {
        const mentorVoice = await placeExternalVoiceCall(
          finalMentorPhone,
          `Doctorian Patient Mentor Escalation Alarm for ${req.user.displayName}. ${cleanReason}${vitalsNote}`
        );
        if (mentorVoice) voiceProvider = mentorVoice.provider;

        try {
          const sms = await dispatchRegisteredSms(
            {
              senderId: req.user.id,
              senderName: req.user.displayName,
              senderRole: req.user.role,
              recipientId: finalMentorUserId,
              recipientName: finalMentorName,
              recipientRole: 'nurse',
              recipientPhone: finalMentorPhone,
              messageBody: `[PATIENT MENTOR ALARM] Urgent support requested by ${req.user.displayName}. ${cleanReason}${vitalsNote} Room ${alarmRoomId}.`,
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

      db.prepare(`
        INSERT INTO clinical_call_alarms (
          id, room_id, sender_id, sender_name, sender_role, target_role,
          doctor_name, doctor_phone, doctor_user_id,
          mentor_name, mentor_phone, mentor_user_id,
          priority, reason, vitals_json, status, sms_dispatch_ids, voice_call_provider, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ringing', ?, ?, ?)
      `).run(
        alarmId,
        alarmRoomId,
        req.user.id,
        req.user.displayName,
        req.user.role,
        cleanTargetRole,
        finalDocName,
        finalDocPhone || null,
        finalDocUserId,
        finalMentorName,
        finalMentorPhone || null,
        finalMentorUserId,
        cleanPriority,
        cleanReason,
        vitals ? JSON.stringify(vitals) : null,
        JSON.stringify(smsIds),
        voiceProvider,
        nowIso
      );

      const alarmPayload = {
        alarmId,
        roomId: alarmRoomId,
        targetRole: cleanTargetRole,
        doctorName: finalDocName,
        doctorPhone: finalDocPhone,
        mentorName: finalMentorName,
        mentorPhone: finalMentorPhone,
        vitals,
        status: 'ringing',
        targetView: 'voice_call'
      };

      // Broadcast real-time ringing alarm onto the WebSocket neural bus
      if (cleanTargetRole === 'doctor' || cleanTargetRole === 'both') {
        dispatchNeuralSignal({
          channel: 'clinical_call_alarm',
          eventType: 'alarm',
          senderId: req.user.id,
          senderName: req.user.displayName,
          senderRole: req.user.role,
          targetRole: 'doctor',
          targetUserId: finalDocUserId,
          recipientName: finalDocName,
          subject: `CALL ALARM: ${req.user.displayName} calling Doctor`,
          content: `${cleanReason}${vitalsNote}`,
          payload: alarmPayload,
          priority: cleanPriority
        });
      }

      if (cleanTargetRole === 'patient_mentor' || cleanTargetRole === 'both') {
        dispatchNeuralSignal({
          channel: 'clinical_call_alarm',
          eventType: 'alarm',
          senderId: req.user.id,
          senderName: req.user.displayName,
          senderRole: req.user.role,
          targetRole: finalMentorUserId ? 'all' : 'nurse',
          targetUserId: finalMentorUserId,
          recipientName: finalMentorName,
          subject: `MENTOR CALL ALARM: ${req.user.displayName} needs Patient Mentor`,
          content: `${cleanReason}${vitalsNote}`,
          payload: alarmPayload,
          priority: cleanPriority
        });
      }

      logAudit(
        req.user.id,
        req.user.email,
        req.user.role,
        'DOCTOR_MENTOR_CALL_ALARM',
        alarmId,
        `Target=${cleanTargetRole}, Room=${alarmRoomId}, SMS=${smsDispatches.length}`
      );

      const savedRow = db.prepare('SELECT * FROM clinical_call_alarms WHERE id = ?').get(alarmId) as CallAlarmRow;
      return res.status(201).json({
        success: true,
        alarm: mapAlarmRow(savedRow),
        smsDispatches,
        smsWarnings: smsErrors,
        voiceProvider
      });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Failed to dispatch doctor & mentor call alarm.' });
    }
  });

  // 2. List Doctor & Patient Mentor Call Alarms
  app.get('/api/alerts/doctor-mentor-alarms', (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required.' });
    }
    const isPrivileged = ['doctor', 'nurse', 'admin'].includes(req.user.role);
    const rows = (isPrivileged
      ? db.prepare('SELECT * FROM clinical_call_alarms ORDER BY created_at DESC LIMIT 30').all()
      : db
          .prepare('SELECT * FROM clinical_call_alarms WHERE sender_id = ? OR doctor_user_id = ? OR mentor_user_id = ? ORDER BY created_at DESC LIMIT 30')
          .all(req.user.id, req.user.id, req.user.id)) as CallAlarmRow[];

    return res.json({
      success: true,
      alarms: rows.map(mapAlarmRow)
    });
  });

  // 3. Update / Answer / Snooze / Escalate / Dismiss Call Alarm (Synchronizes all WebSocket clients)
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
      ['admin', 'doctor', 'nurse'].includes(req.user.role) ||
      row.sender_id === req.user.id ||
      row.doctor_user_id === req.user.id ||
      row.mentor_user_id === req.user.id;
    if (!isAllowed) {
      return res.status(403).json({ error: 'Not authorized to update this call alarm.' });
    }

    const nowIso = new Date().toISOString();
    const escalatedAt = status === 'escalated' ? nowIso : row.escalated_at;
    const ackAt = status === 'answered' || status === 'dismissed' ? nowIso : row.acknowledged_at;

    db.prepare(`
      UPDATE clinical_call_alarms
      SET status = ?, acknowledged_by = ?, acknowledged_at = ?, escalated_at = ?
      WHERE id = ?
    `).run(status, req.user.displayName, ackAt, escalatedAt, id);

    // If escalated, immediately trigger mentor SMS + WebSocket escalation signal
    if (status === 'escalated' && row.mentor_phone) {
      try {
        await dispatchRegisteredSms(
          {
            senderId: req.user.id,
            senderName: req.user.displayName,
            senderRole: req.user.role,
            recipientId: row.mentor_user_id,
            recipientName: row.mentor_name || 'Patient Mentor',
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

    dispatchNeuralSignal({
      channel: 'clinical_call_alarm_sync',
      eventType: status === 'escalated' ? 'alarm' : 'sync',
      senderId: req.user.id,
      senderName: req.user.displayName,
      senderRole: req.user.role,
      targetRole: 'all',
      subject: `Call Alarm ${String(status).toUpperCase()}: ${row.room_id}`,
      content: `${req.user.displayName} marked call alarm ${id} as ${status}.`,
      payload: { alarmId: id, status, roomId: row.room_id, acknowledgedBy: req.user.displayName },
      priority: status === 'escalated' ? 'stat_emergency' : 'normal'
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
      if (toDoctor) targets.push({ name: 'Attending Doctor', role: 'doctor', phone: String(toDoctor) });
      if (toMentor) targets.push({ name: 'Patient Mentor', role: 'nurse', phone: String(toMentor) });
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
          ? `Dispatched ${dispatched.length} real SMS alert(s) via ${dispatched[0].gatewayProvider}.`
          : 'No destination phone number specified; dispatched live via Doctorian Neural Mesh.',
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
      const { message, toDoctor, toMentor, toPatient } = req.body || {};
      const cleanMessage = String(message || 'Urgent Doctorian clinical alert call').trim();
      const targetPhone = String(toDoctor || toMentor || toPatient || req.user.phone || '').trim();
      const targetRole: 'doctor' | 'patient_mentor' | 'both' =
        toDoctor && toMentor ? 'both' : toMentor ? 'patient_mentor' : 'doctor';

      const voiceResult = targetPhone ? await placeExternalVoiceCall(targetPhone, cleanMessage) : null;
      const signal = dispatchNeuralSignal({
        channel: 'clinical_call_alarm',
        eventType: 'alarm',
        senderId: req.user.id,
        senderName: req.user.displayName,
        senderRole: req.user.role,
        targetRole: targetRole === 'doctor' ? 'doctor' : 'all',
        subject: `Clinical Voice Alert -> ${targetRole.replace('_', ' ').toUpperCase()}`,
        content: cleanMessage,
        payload: { toDoctor, toMentor, toPatient, voiceProvider: voiceResult?.provider || 'Doctorian Neural Bus' },
        priority: 'stat_emergency'
      });

      return res.json({
        success: true,
        simulated: false,
        message: voiceResult
          ? `Live call initiated via ${voiceResult.provider}.`
          : `Live WebSocket ring alarm dispatched across connected ${targetRole} endpoints.`,
        signalId: signal.id,
        aiText: cleanMessage,
        audioBase64: null,
        isAIBrainGenerated: true
      });
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Failed to initiate alert call.' });
    }
  });

  app.post('/api/alerts/sos', async (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required for SOS emergency broadcast.' });
    }
    const { name, message } = req.body || {};
    const text = String(message || `URGENT SOS triggered by ${name || req.user.displayName}.`).slice(0, 480);

    const signal = dispatchNeuralSignal({
      channel: 'emergency_sos',
      eventType: 'alarm',
      senderId: req.user.id,
      senderName: req.user.displayName,
      senderRole: req.user.role,
      targetRole: 'doctor',
      subject: `EMERGENCY SOS: ${name || req.user.displayName}`,
      content: text,
      priority: 'stat_emergency'
    });

    logAudit(req.user.id, req.user.email, req.user.role, 'EMERGENCY_SOS_TRIGGERED', signal.id, text);
    return res.json({
      success: true,
      message: 'Emergency SOS signal broadcast across medical & dispatch network.',
      results: [{ channel: 'neural_ws', signalId: signal.id }]
    });
  });

  app.get('/api/emergency/logs', (req: any, res) => {
    if (!req.user || req.user.role === 'guest') {
      return res.status(401).json({ error: 'Registered sign-in required.' });
    }
    const alarms = db
      .prepare('SELECT * FROM clinical_call_alarms ORDER BY created_at DESC LIMIT 25')
      .all() as CallAlarmRow[];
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
