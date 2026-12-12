import { api } from '../api';
import type { NeuralSignalPacket } from './neuralClient';

export type CallAlarmTargetRole = 'doctor' | 'patient_mentor' | 'both';
export type CallAlarmStatus = 'ringing' | 'answered' | 'snoozed' | 'escalated' | 'dismissed';

export interface ActiveCallAlarmState {
  id: string;
  roomId: string;
  direction: 'outgoing' | 'incoming';
  targetRole: CallAlarmTargetRole;
  doctorName: string;
  doctorPhone?: string | null;
  doctorUserId?: string | null;
  mentorName: string;
  mentorPhone?: string | null;
  mentorUserId?: string | null;
  senderName: string;
  priority: 'high' | 'stat_emergency';
  reason: string;
  vitals?: {
    heartRate?: number;
    spo2?: number;
    temperature?: number;
    systolicBP?: number;
  } | null;
  status: CallAlarmStatus;
  selectionMode?: 'random_on_duty_doctor' | 'assigned_doctor';
  voiceProvider?: string;
  offline?: boolean;
  muted?: boolean;
  autoEscalateSeconds: number;
  startedAtMs: number;
  snoozeUntilMs?: number | null;
}

const ACTIVE_ALARM_STORAGE_KEY = 'doctorian_active_call_alarm_v1';
const ALARM_CHANGED_EVENT = 'doctorian-call-alarm-changed';

let ringIntervalId: number | null = null;
let snoozeTimeoutId: number | null = null;
let audioCtxRef: AudioContext | null = null;
let alarmBc: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return null;
  if (!alarmBc) {
    alarmBc = new BroadcastChannel('doctorian_call_alarm_sync');
  }
  return alarmBc;
}

function notifyStateListeners(state: ActiveCallAlarmState | null, broadcast = true) {
  if (typeof window === 'undefined') return;
  try {
    if (state) {
      localStorage.setItem(ACTIVE_ALARM_STORAGE_KEY, JSON.stringify(state));
    } else {
      localStorage.removeItem(ACTIVE_ALARM_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }

  window.dispatchEvent(new CustomEvent(ALARM_CHANGED_EVENT, { detail: state }));

  if (broadcast) {
    try {
      getBroadcastChannel()?.postMessage({ type: 'ALARM_SYNC', alarm: state });
    } catch {
      // ignore broadcast errors
    }
  }
}

export function getActiveCallAlarm(): ActiveCallAlarmState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_ALARM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveCallAlarmState;
    if (!parsed || !parsed.id) return null;
    if (parsed.status === 'answered' || parsed.status === 'dismissed') return null;
    return parsed;
  } catch {
    return null;
  }
}

let audioUnlockAttached = false;

export function ensureAlarmAudioUnlocked() {
  if (typeof window === 'undefined' || audioUnlockAttached) return;
  audioUnlockAttached = true;
  const unlock = () => {
    const ctx = getOrCreateAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true, once: true });
  window.addEventListener('keydown', unlock, { passive: true, once: true });
}

function dispatchNativeAlarmNotification(alarm: ActiveCallAlarmState) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const n = new Notification(
      alarm.status === 'escalated' ? `ESCALATED STAT ALARM · ${alarm.doctorName}` : `Clinical Call Alarm · ${alarm.senderName}`,
      {
        body: `${alarm.reason}${alarm.roomId ? ` (Room ${alarm.roomId})` : ''}`,
        tag: `doctorian-alarm-${alarm.id}`,
        requireInteraction: true
      }
    );
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // ignore unsupported environments
  }
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtxRef || audioCtxRef.state === 'closed') {
    audioCtxRef = new AudioCtx();
  }
  if (audioCtxRef.state === 'suspended') {
    void audioCtxRef.resume().catch(() => {});
  }
  return audioCtxRef;
}

export function playDoctorMentorRingCycle(targetRole: CallAlarmTargetRole, escalated = false) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(escalated ? [500, 150, 500, 150, 700] : [380, 180, 380]);
    }
  } catch {
    // ignore vibration unsupported
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const playTone = (freq: number, startOffset: number, duration: number, type: OscillatorType = 'triangle', vol = 0.22) => {
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 1.5, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.linearRampToValueAtTime(vol, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);

      osc.connect(gain);
      harmonic.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + startOffset);
      harmonic.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
      harmonic.stop(now + startOffset + duration + 0.02);
    };

    if (escalated || targetRole === 'both') {
      // High-urgency 5-pulse IEC 60601-1-8 + dual-role chime
      [0, 0.16, 0.32, 0.56, 0.72].forEach((offset, idx) => {
        playTone(idx % 2 === 0 ? 1046.5 : 880, offset, 0.13, 'triangle', 0.24);
      });
    } else if (targetRole === 'patient_mentor') {
      // Distinct warm ascending triad for Patient Mentor call alarm
      playTone(659.25, 0, 0.18, 'sine', 0.2);
      playTone(783.99, 0.2, 0.18, 'sine', 0.2);
      playTone(987.77, 0.4, 0.28, 'triangle', 0.22);
    } else {
      // Sharp clinical dual-ring cadence for Attending Doctor call alarm
      playTone(880, 0, 0.18, 'triangle', 0.22);
      playTone(1046.5, 0.22, 0.2, 'triangle', 0.22);
      playTone(880, 0.52, 0.18, 'triangle', 0.22);
      playTone(1046.5, 0.74, 0.22, 'triangle', 0.22);
    }
  } catch {
    // Browser autoplay policies handle user-initiated trigger cleanly
  }
}

export function stopAlarmAudioLoop() {
  if (ringIntervalId !== null && typeof window !== 'undefined') {
    window.clearInterval(ringIntervalId);
    ringIntervalId = null;
  }
  if (snoozeTimeoutId !== null && typeof window !== 'undefined') {
    window.clearTimeout(snoozeTimeoutId);
    snoozeTimeoutId = null;
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(0);
    }
  } catch {
    // ignore
  }
}

export function startAlarmAudioLoop(alarm: ActiveCallAlarmState) {
  stopAlarmAudioLoop();
  if (alarm.muted || alarm.status === 'answered' || alarm.status === 'dismissed' || alarm.status === 'snoozed') {
    return;
  }
  const isEscalated = alarm.status === 'escalated';
  dispatchNativeAlarmNotification(alarm);
  playDoctorMentorRingCycle(alarm.targetRole, isEscalated);
  if (typeof window !== 'undefined') {
    ringIntervalId = window.setInterval(() => {
      const current = getActiveCallAlarm();
      if (!current || current.muted || current.status === 'answered' || current.status === 'dismissed' || current.status === 'snoozed') {
        stopAlarmAudioLoop();
        return;
      }
      playDoctorMentorRingCycle(current.targetRole, current.status === 'escalated');
    }, isEscalated ? 2000 : 2500);
  }
}

export async function triggerDoctorMentorCallAlarm(params: {
  targetRole: CallAlarmTargetRole;
  doctorName?: string;
  doctorPhone?: string | null;
  doctorUserId?: string | null;
  mentorName?: string;
  mentorPhone?: string | null;
  mentorUserId?: string | null;
  senderName?: string;
  priority?: 'high' | 'stat_emergency';
  reason: string;
  vitals?: ActiveCallAlarmState['vitals'];
  autoEscalateSeconds?: number;
}): Promise<{ alarm: ActiveCallAlarmState; smsCount: number; offline?: boolean }> {
  const roomId = `ROOM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const optimistic: ActiveCallAlarmState = {
    id: `alm-temp-${Date.now()}`,
    roomId,
    direction: 'outgoing',
    targetRole: params.targetRole,
    doctorName: params.doctorName || 'Selecting Random On-Duty Doctor...',
    doctorPhone: params.doctorPhone || null,
    doctorUserId: params.doctorUserId || null,
    mentorName: params.mentorName || 'Registered Patient Mentor',
    mentorPhone: params.mentorPhone || null,
    mentorUserId: params.mentorUserId || null,
    senderName: params.senderName || 'Patient Station',
    priority: params.priority || 'stat_emergency',
    reason: params.reason.trim() || 'Urgent Random On-Duty Doctor & Patient Mentor Call Alarm',
    vitals: params.vitals || null,
    status: 'ringing',
    selectionMode: params.doctorUserId ? 'assigned_doctor' : 'random_on_duty_doctor',
    autoEscalateSeconds: params.autoEscalateSeconds ?? (params.targetRole === 'doctor' ? 30 : 0),
    startedAtMs: Date.now()
  };

  notifyStateListeners(optimistic, true);
  startAlarmAudioLoop(optimistic);

  const res = await api.alerts.triggerDoctorMentorAlarm({
    targetRole: params.targetRole,
    doctorName: params.doctorName || undefined,
    doctorPhone: params.doctorPhone || undefined,
    doctorUserId: params.doctorUserId || undefined,
    mentorName: params.mentorName || undefined,
    mentorPhone: params.mentorPhone || undefined,
    mentorUserId: params.mentorUserId || undefined,
    priority: optimistic.priority,
    reason: optimistic.reason,
    vitals: optimistic.vitals,
    roomId
  });

  const persisted: ActiveCallAlarmState = {
    ...optimistic,
    id: res.alarm?.id || optimistic.id,
    roomId: res.alarm?.roomId || roomId,
    doctorName: res.alarm?.doctorName || optimistic.doctorName,
    doctorPhone: res.alarm?.doctorPhone ?? optimistic.doctorPhone,
    doctorUserId: res.alarm?.doctorUserId ?? optimistic.doctorUserId,
    mentorName: res.alarm?.mentorName || optimistic.mentorName,
    mentorPhone: res.alarm?.mentorPhone ?? optimistic.mentorPhone,
    mentorUserId: res.alarm?.mentorUserId ?? optimistic.mentorUserId,
    selectionMode: (res as any).selectionMode || optimistic.selectionMode,
    voiceProvider: res.voiceProvider || res.alarm?.voiceCallProvider || 'Doctorian Targeted Neural Bus',
    offline: Boolean(res.offline)
  };

  const current = getActiveCallAlarm();
  if (current && (current.id === optimistic.id || current.roomId === roomId)) {
    notifyStateListeners({ ...persisted, muted: current.muted, status: current.status }, true);
  }

  return {
    alarm: persisted,
    smsCount: Array.isArray(res.smsDispatches) ? res.smsDispatches.length : 0,
    offline: res.offline
  };
}

export async function updateActiveCallAlarmStatus(
  status: 'answered' | 'dismissed' | 'escalated' | 'snoozed',
  snoozeMinutes = 2
): Promise<ActiveCallAlarmState | null> {
  const current = getActiveCallAlarm();
  if (!current) return null;

  if (status === 'answered' || status === 'dismissed') {
    stopAlarmAudioLoop();
    const ended: ActiveCallAlarmState = { ...current, status };
    notifyStateListeners(null, true);
    void api.alerts.updateDoctorMentorAlarm(current.id, status).catch(() => {});
    return ended;
  }

  if (status === 'snoozed') {
    stopAlarmAudioLoop();
    const snoozeMs = Math.max(1, snoozeMinutes) * 60 * 1000;
    const next: ActiveCallAlarmState = {
      ...current,
      status: 'snoozed',
      snoozeUntilMs: Date.now() + snoozeMs
    };
    notifyStateListeners(next, true);
    void api.alerts.updateDoctorMentorAlarm(current.id, 'snoozed').catch(() => {});

    if (typeof window !== 'undefined') {
      snoozeTimeoutId = window.setTimeout(() => {
        const latest = getActiveCallAlarm();
        if (latest && latest.id === next.id && latest.status === 'snoozed') {
          const resumed: ActiveCallAlarmState = {
            ...latest,
            status: 'ringing',
            snoozeUntilMs: null,
            startedAtMs: Date.now()
          };
          notifyStateListeners(resumed, true);
          startAlarmAudioLoop(resumed);
        }
      }, snoozeMs);
    }
    return next;
  }

  // Escalate immediately to Patient Mentor + Doctor dual-ring
  const escalated: ActiveCallAlarmState = {
    ...current,
    status: 'escalated',
    targetRole: 'both',
    autoEscalateSeconds: 0,
    muted: false
  };
  notifyStateListeners(escalated, true);
  startAlarmAudioLoop(escalated);
  void api.alerts.updateDoctorMentorAlarm(current.id, 'escalated').catch(() => {});
  return escalated;
}

export function toggleActiveCallAlarmMute(): ActiveCallAlarmState | null {
  const current = getActiveCallAlarm();
  if (!current) return null;
  const next: ActiveCallAlarmState = { ...current, muted: !current.muted };
  notifyStateListeners(next, false);
  if (next.muted) {
    stopAlarmAudioLoop();
  } else {
    startAlarmAudioLoop(next);
  }
  return next;
}

export function handleIncomingNeuralCallAlarm(sig: NeuralSignalPacket, currentUserId?: string | null) {
  if (!sig) return;
  if (sig.channel === 'clinical_call_alarm_sync' && sig.payload?.alarmId) {
    const current = getActiveCallAlarm();
    if (current && current.id === sig.payload.alarmId) {
      const nextStatus = sig.payload.status as CallAlarmStatus;
      if (nextStatus === 'answered' || nextStatus === 'dismissed') {
        stopAlarmAudioLoop();
        notifyStateListeners(null, false);
      } else if (nextStatus === 'escalated') {
        const escalated: ActiveCallAlarmState = { ...current, status: 'escalated', targetRole: 'both', muted: false };
        notifyStateListeners(escalated, false);
        startAlarmAudioLoop(escalated);
      }
    }
    return;
  }

  if (sig.channel !== 'clinical_call_alarm' || sig.eventType !== 'alarm') return;
  if (currentUserId && sig.senderId === currentUserId) return;

  const p = sig.payload || {};
  // Strict participant check: NEVER ring on devices of unrelated doctors or community members
  const targetedList: string[] = [
    ...(Array.isArray(p.targetedUserIds) ? p.targetedUserIds : []),
    p.doctorUserId || '',
    p.mentorUserId || '',
    sig.recipientId && sig.recipientId !== 'all' && !sig.recipientId.startsWith('role:') ? sig.recipientId : ''
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  if (currentUserId && (p.targetedOnly || targetedList.length > 0)) {
    if (!targetedList.includes(currentUserId)) {
      return;
    }
  }

  const existing = getActiveCallAlarm();
  if (existing && (existing.id === p.alarmId || existing.roomId === p.roomId)) return;

  const incoming: ActiveCallAlarmState = {
    id: String(p.alarmId || sig.id),
    roomId: String(p.roomId || `ROOM-${sig.id.slice(-5).toUpperCase()}`),
    direction: 'incoming',
    targetRole: (p.targetRole === 'patient_mentor' || p.targetRole === 'doctor' ? p.targetRole : 'both'),
    doctorName: String(p.doctorName || (sig as any).recipientName || 'On-Duty Doctor'),
    doctorPhone: p.doctorPhone || null,
    doctorUserId: p.doctorUserId || null,
    mentorName: String(p.mentorName || 'Registered Patient Mentor'),
    mentorPhone: p.mentorPhone || null,
    mentorUserId: p.mentorUserId || null,
    senderName: sig.senderName || 'Patient Station',
    priority: sig.priority === 'urgent' ? 'high' : 'stat_emergency',
    reason: sig.content || 'Urgent incoming clinical call alarm',
    vitals: p.vitals || null,
    status: 'ringing',
    selectionMode: p.selectionMode || 'random_on_duty_doctor',
    autoEscalateSeconds: 0,
    startedAtMs: Date.now()
  };

  notifyStateListeners(incoming, false);
  startAlarmAudioLoop(incoming);
}

export function subscribeToCallAlarm(listener: (state: ActiveCallAlarmState | null) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onEvent = (e: Event) => {
    const detail = (e as CustomEvent<ActiveCallAlarmState | null>).detail;
    listener(detail ?? null);
  };
  const bc = getBroadcastChannel();
  const onBc = (ev: MessageEvent) => {
    if (ev.data?.type === 'ALARM_SYNC') {
      const next = (ev.data.alarm as ActiveCallAlarmState | null) ?? null;
      if (!next) {
        stopAlarmAudioLoop();
      }
      listener(next);
    }
  };

  window.addEventListener(ALARM_CHANGED_EVENT, onEvent);
  bc?.addEventListener('message', onBc);

  return () => {
    window.removeEventListener(ALARM_CHANGED_EVENT, onEvent);
    bc?.removeEventListener('message', onBc);
  };
}

export function launchNativePhoneDial(phone?: string | null) {
  if (typeof document === 'undefined' || !phone) return;
  const clean = String(phone).replace(/[^\d+]/g, '');
  if (!clean) return;
  const a = document.createElement('a');
  a.href = `tel:${clean}`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function launchNativeSms(phone?: string | null, messageBody?: string) {
  if (typeof document === 'undefined' || !phone) return;
  const clean = String(phone).replace(/[^\d+]/g, '');
  if (!clean) return;
  const sep = /iphone|ipad|ipod/i.test(navigator.userAgent) ? '&' : '?';
  const a = document.createElement('a');
  a.href = `sms:${clean}${messageBody ? `${sep}body=${encodeURIComponent(messageBody)}` : ''}`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

let autoEngineStarted = false;
let autoEngineInterval: number | null = null;

export function startAutoBackgroundAlarmEngine(): () => void {
  if (typeof window === 'undefined') return () => {};
  if (autoEngineStarted) return () => {};
  autoEngineStarted = true;
  ensureAlarmAudioUnlocked();

  // 1. Resume existing stored alarm on boot / reload
  const existing = getActiveCallAlarm();
  if (existing) {
    if (existing.status === 'snoozed') {
      const now = Date.now();
      const snoozeUntil = existing.snoozeUntilMs || 0;
      if (now >= snoozeUntil) {
        const resumed: ActiveCallAlarmState = {
          ...existing,
          status: 'ringing',
          snoozeUntilMs: null,
          startedAtMs: Date.now()
        };
        notifyStateListeners(resumed, true);
        startAlarmAudioLoop(resumed);
      } else {
        snoozeTimeoutId = window.setTimeout(() => {
          const latest = getActiveCallAlarm();
          if (latest && latest.id === existing.id && latest.status === 'snoozed') {
            const resumed: ActiveCallAlarmState = {
              ...latest,
              status: 'ringing',
              snoozeUntilMs: null,
              startedAtMs: Date.now()
            };
            notifyStateListeners(resumed, true);
            startAlarmAudioLoop(resumed);
          }
        }, Math.max(100, snoozeUntil - now));
      }
    } else if (existing.status === 'ringing' || existing.status === 'escalated') {
      startAlarmAudioLoop(existing);
    }
  }

  // 2. Continuous background engine running silently (auto-escalation + remote ringing alarm sync)
  autoEngineInterval = window.setInterval(async () => {
    const cur = getActiveCallAlarm();
    if (cur && cur.status === 'ringing' && cur.autoEscalateSeconds > 0) {
      const elapsedSec = (Date.now() - cur.startedAtMs) / 1000;
      if (elapsedSec >= cur.autoEscalateSeconds) {
        void updateActiveCallAlarmStatus('escalated');
      }
    }

    // Check remote ringing alarms scoped strictly to the signed-in participant
    if (navigator.onLine && (!cur || cur.status === 'dismissed' || cur.status === 'answered')) {
      try {
        let activeUserId: string | null = null;
        try {
          const u = JSON.parse(localStorage.getItem('medical_user') || 'null');
          activeUserId = u?.id || null;
        } catch {}
        if (!activeUserId) return;

        const list = await api.alerts.listDoctorMentorAlarms();
        if (Array.isArray(list)) {
          const ringing = list.find((a: any) => {
            if (a.status !== 'ringing' && a.status !== 'escalated') return false;
            return (
              a.doctorUserId === activeUserId ||
              a.mentorUserId === activeUserId ||
              a.senderId === activeUserId
            );
          });
          if (ringing && (!cur || cur.id !== ringing.id)) {
            const remoteAlarm: ActiveCallAlarmState = {
              id: String(ringing.id),
              roomId: String(ringing.roomId || `ROOM-${ringing.id.slice(-5).toUpperCase()}`),
              direction: ringing.senderId === activeUserId ? 'outgoing' : 'incoming',
              targetRole: ringing.targetRole || 'both',
              doctorName: ringing.doctorName || 'On-Duty Doctor',
              doctorPhone: ringing.doctorPhone || null,
              doctorUserId: ringing.doctorUserId || null,
              mentorName: ringing.mentorName || 'Registered Patient Mentor',
              mentorPhone: ringing.mentorPhone || null,
              mentorUserId: ringing.mentorUserId || null,
              senderName: ringing.senderName || 'Clinical Telemetry Station',
              priority: ringing.priority === 'high' ? 'high' : 'stat_emergency',
              reason: ringing.reason || 'Urgent automatic clinical call alarm',
              vitals: ringing.vitals || null,
              status: ringing.status || 'ringing',
              selectionMode: 'random_on_duty_doctor',
              autoEscalateSeconds: 0,
              startedAtMs: Date.now()
            };
            notifyStateListeners(remoteAlarm, false);
            startAlarmAudioLoop(remoteAlarm);
          }
        }
      } catch {
        // silent background resilience
      }
    }
  }, 10000);

  return () => {
    if (autoEngineInterval !== null) {
      window.clearInterval(autoEngineInterval);
      autoEngineInterval = null;
    }
    autoEngineStarted = false;
  };
}

let lastAutoBaseline: { heartRate?: number; spo2?: number; temperature?: number; systolicBP?: number } | null = null;

export async function evaluateVitalsForAutomaticAlarm(params: {
  vitals?: {
    heartRate?: number;
    spo2?: number;
    temperature?: number;
    systolicBP?: number;
  } | null;
  user?: {
    id?: string;
    displayName?: string;
    email?: string;
    doctorPhone?: string | null;
    mentorName?: string | null;
    mentorPhone?: string | null;
    mentorUserId?: string | null;
    conditions?: string | null;
  } | null;
}): Promise<ActiveCallAlarmState | null> {
  const v = params.vitals;
  if (!v) return null;
  const hr = v.heartRate;
  const spo2 = v.spo2;
  const temp = v.temperature;
  const sbp = v.systolicBP;

  const condText = String(params.user?.conditions || '').toLowerCase();
  const hasAsthma = /asthma|copd|respiratory/.test(condText);
  const hasHtn = /hypertens|cardiac|heart/.test(condText);

  const hrCritical = typeof hr === 'number' && hr > 0 && (hr < 44 || hr > 135);
  const spo2Critical = typeof spo2 === 'number' && spo2 > 0 && (spo2 < 90 || (hasAsthma && spo2 <= 92));
  const tempCritical = typeof temp === 'number' && temp >= 39.0;
  const bpCritical = typeof sbp === 'number' && (sbp >= 168 || (hasHtn && sbp >= 155));

  // Detect abrupt worsening delta compared to previous reading
  let trendReason = '';
  if (lastAutoBaseline) {
    if (typeof spo2 === 'number' && typeof lastAutoBaseline.spo2 === 'number' && spo2 - lastAutoBaseline.spo2 <= -5 && spo2 <= 94) {
      trendReason = `Rapid SpO2 drop (${lastAutoBaseline.spo2}% -> ${spo2}%)`;
    } else if (typeof hr === 'number' && typeof lastAutoBaseline.heartRate === 'number' && hr - lastAutoBaseline.heartRate >= 28 && hr >= 115) {
      trendReason = `Sudden HR surge (${lastAutoBaseline.heartRate} -> ${hr} bpm)`;
    }
  }
  lastAutoBaseline = { heartRate: hr, spo2, temperature: temp, systolicBP: sbp };

  if (!hrCritical && !spo2Critical && !tempCritical && !bpCritical && !trendReason) {
    return null;
  }

  // Safe cooldown (3 minutes between automated calls to avoid repeated alarms during stabilizing)
  const COOLDOWN_MS = 3 * 60 * 1000;
  const lastAt = Number(localStorage.getItem('doctorian_last_auto_call_alarm_ms') || '0');
  if (Date.now() - lastAt < COOLDOWN_MS) {
    return null;
  }

  const reasons: string[] = [];
  if (hrCritical && typeof hr === 'number') reasons.push(`Cardiac threshold breach (HR: ${Math.round(hr)} bpm)`);
  if (spo2Critical && typeof spo2 === 'number') reasons.push(`Hypoxemia threshold breach (SpO2: ${Math.round(spo2)}%)`);
  if (tempCritical && typeof temp === 'number') reasons.push(`High fever threshold breach (Temp: ${temp.toFixed(1)}°C)`);
  if (bpCritical && typeof sbp === 'number') reasons.push(`Severe blood pressure surge (${Math.round(sbp)} mmHg)`);
  if (trendReason) reasons.push(trendReason);
  const finalReason = `Worsening Sensor Guardian: ${reasons.join(', ')}`;

  localStorage.setItem('doctorian_last_auto_call_alarm_ms', String(Date.now()));

  // Server selects 1 Random On-Duty Doctor + that Registered Patient's Mentor privately
  const res = await triggerDoctorMentorCallAlarm({
    targetRole: 'both',
    priority: 'stat_emergency',
    reason: finalReason,
    mentorName: params.user?.mentorName || undefined,
    mentorPhone: params.user?.mentorPhone || undefined,
    mentorUserId: params.user?.mentorUserId || undefined,
    senderName: params.user?.displayName || 'Automated Clinical Sensor Unit',
    vitals: v,
    autoEscalateSeconds: 0
  });

  return res.alarm;
}

