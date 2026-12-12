import { db } from './db.ts';

export type PatientWatchHealthStatus =
  | 'CRITICAL'
  | 'WORSENING'
  | 'ATTENTION'
  | 'IMPROVING'
  | 'STABLE';

export interface ConditionSensorEvaluation {
  condition: string;
  monitoredSensors: string;
  thresholdRule: string;
  status: PatientWatchHealthStatus;
  reason: string;
}

export interface WatchVitalsSnapshot {
  heartRate: number;
  spo2: number;
  temperature: number;
  systolicBP: number;
  diastolicBP: number;
  respiratoryRate: number;
  timestamp: number;
}

export interface PatientConditionWorseningReport {
  isWorsening: boolean;
  isImproving: boolean;
  healthStatus: PatientWatchHealthStatus;
  previousStatus: PatientWatchHealthStatus | null;
  statusChanged: boolean;
  severity: 'critical' | 'worsening' | 'attention' | 'improving' | 'stable';
  triggers: string[];
  improvements: string[];
  matchedConditions: string[];
  conditionEvaluations: ConditionSensorEvaluation[];
  deltas: {
    hrDelta: number;
    spo2Delta: number;
    tempDelta: number;
    sbpDelta: number;
    rrDelta: number;
  };
  summary: string;
}

export interface CachedPatientWatchState {
  patientId: string;
  patientName: string;
  deviceId: string;
  heartRate: number;
  spo2: number;
  temperature: number;
  systolicBP: number;
  diastolicBP: number;
  respiratoryRate: number;
  ecg: number[];
  registeredConditions: string[];
  triage: {
    status: 'STABLE' | 'WATCH' | 'URGENT';
    score: number;
    explanations: { en: string; lg: string; sw: string };
  };
  worseningReport: PatientConditionWorseningReport;
  source: string;
  timestamp: number;
  lastPersistedAt: number;
}

const patientHistoryRing = new Map<string, WatchVitalsSnapshot[]>();
const patientLatestState = new Map<string, CachedPatientWatchState>();

export function parseConditionsField(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(raw.map((c) => String(c || '').trim()).filter(Boolean))
    );
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set(parsed.map((c) => String(c || '').trim()).filter(Boolean))
        );
      }
    } catch {
      // CSV / delimited string
    }
    return Array.from(
      new Set(
        raw
          .split(/[,;|]+/)
          .map((s) => s.trim())
          .filter((s) => s && !/^none documented$/i.test(s))
      )
    );
  }
  return [];
}

export function loadPatientRecordForWatch(patientId?: string, patientName?: string, userId?: string) {
  try {
    if (patientId) {
      const byId = db
        .prepare(
          'SELECT id, mrn, full_name, age, gender, district, blood_group, allergies, chronic_conditions, risk_tier, user_id, assigned_clinician_id, mentor_name, mentor_phone, mentor_user_id FROM patients WHERE id = ? LIMIT 1'
        )
        .get(patientId) as any;
      if (byId) return byId;
    }
    if (userId) {
      const byUser = db
        .prepare(
          'SELECT id, mrn, full_name, age, gender, district, blood_group, allergies, chronic_conditions, risk_tier, user_id, assigned_clinician_id, mentor_name, mentor_phone, mentor_user_id FROM patients WHERE user_id = ? LIMIT 1'
        )
        .get(userId) as any;
      if (byUser) return byUser;
    }
    if (patientName) {
      const byName = db
        .prepare(
          'SELECT id, mrn, full_name, age, gender, district, blood_group, allergies, chronic_conditions, risk_tier, user_id, assigned_clinician_id, mentor_name, mentor_phone, mentor_user_id FROM patients WHERE LOWER(full_name) = LOWER(?) LIMIT 1'
        )
        .get(patientName) as any;
      if (byName) return byName;
    }
  } catch {}
  return null;
}

export function getRecentReadingsForPatient(patientId: string, deviceId: string): WatchVitalsSnapshot[] {
  const cached = patientHistoryRing.get(patientId);
  if (cached && cached.length > 0) {
    return cached;
  }
  try {
    const rows = db
      .prepare(
        'SELECT heart_rate, spo2, temperature, systolic_bp, diastolic_bp, respiratory_rate, created_at FROM watch_device_vitals WHERE patient_id = ? OR device_id = ? ORDER BY created_at DESC LIMIT 6'
      )
      .all(patientId, deviceId) as any[];
    if (rows.length > 0) {
      const mapped = rows
        .map((r) => ({
          heartRate: Number(r.heart_rate || 74),
          spo2: Number(r.spo2 || 98),
          temperature: Number(r.temperature || 36.6),
          systolicBP: Number(r.systolic_bp || 120),
          diastolicBP: Number(r.diastolic_bp || 80),
          respiratoryRate: Number(r.respiratory_rate || 16),
          timestamp: Date.parse(r.created_at) || Date.now()
        }))
        .reverse();
      patientHistoryRing.set(patientId, mapped);
      return mapped;
    }
  } catch {}
  return [];
}

export function evaluatePerConditionSensors(
  conditions: string[],
  vitals: {
    heartRate: number;
    spo2: number;
    temperature: number;
    systolicBP: number;
    diastolicBP: number;
    respiratoryRate: number;
  },
  previousStatus?: PatientWatchHealthStatus | null
): ConditionSensorEvaluation[] {
  const list = conditions.length > 0 ? conditions : ['General Cardiopulmonary Baseline'];
  return list.map((condition) => {
    const lc = condition.toLowerCase();
    if (/asthma|copd|respiratory|bronch|pneumon|tb|tuberculosis/.test(lc)) {
      const critical = vitals.spo2 < 90 || vitals.respiratoryRate >= 28 || vitals.respiratoryRate <= 9;
      const worsening = !critical && (vitals.spo2 <= 93 || vitals.respiratoryRate >= 24);
      const attention = !critical && !worsening && (vitals.spo2 <= 95 || vitals.respiratoryRate >= 21);
      const improving =
        !critical &&
        !worsening &&
        !attention &&
        (previousStatus === 'WORSENING' || previousStatus === 'CRITICAL' || previousStatus === 'ATTENTION');
      return {
        condition,
        monitoredSensors: 'SpO2 + Respiratory Rate',
        thresholdRule: 'Alert if SpO2 ≤ 93% or RR ≥ 24/min',
        status: critical
          ? 'CRITICAL'
          : worsening
          ? 'WORSENING'
          : attention
          ? 'ATTENTION'
          : improving
          ? 'IMPROVING'
          : 'STABLE',
        reason: critical || worsening
          ? `Airway/oxygenation alert: SpO2 ${vitals.spo2}% · RR ${vitals.respiratoryRate}/min`
          : attention
          ? `Mild respiratory load: SpO2 ${vitals.spo2}% · RR ${vitals.respiratoryRate}/min`
          : `SpO2 ${vitals.spo2}% · RR ${vitals.respiratoryRate}/min within target`
      };
    }

    if (/hypertens|bp|preeclampsia|pre-eclampsia|gestational|cardiac|heart|arrhythmia|hf/.test(lc)) {
      const critical = vitals.systolicBP >= 170 || vitals.diastolicBP >= 108 || vitals.heartRate > 135 || vitals.heartRate < 42;
      const worsening = !critical && (vitals.systolicBP >= 150 || vitals.diastolicBP >= 96 || vitals.heartRate >= 120);
      const attention = !critical && !worsening && (vitals.systolicBP >= 138 || vitals.heartRate >= 105);
      const improving =
        !critical &&
        !worsening &&
        !attention &&
        (previousStatus === 'WORSENING' || previousStatus === 'CRITICAL' || previousStatus === 'ATTENTION');
      return {
        condition,
        monitoredSensors: 'Blood Pressure + Heart Rate',
        thresholdRule: 'Alert if BP ≥ 150/96 or HR ≥ 120 bpm',
        status: critical
          ? 'CRITICAL'
          : worsening
          ? 'WORSENING'
          : attention
          ? 'ATTENTION'
          : improving
          ? 'IMPROVING'
          : 'STABLE',
        reason: critical || worsening
          ? `Hemodynamic surge: BP ${vitals.systolicBP}/${vitals.diastolicBP} mmHg · HR ${vitals.heartRate} bpm`
          : attention
          ? `Borderline BP/rate: ${vitals.systolicBP}/${vitals.diastolicBP} mmHg · HR ${vitals.heartRate} bpm`
          : `BP ${vitals.systolicBP}/${vitals.diastolicBP} mmHg · HR ${vitals.heartRate} bpm steady`
      };
    }

    if (/diabet|glycem|metabolic|renal|kidney|ckd/.test(lc)) {
      const critical = vitals.heartRate > 132 || vitals.heartRate < 42 || vitals.respiratoryRate >= 28;
      const worsening = !critical && (vitals.heartRate >= 118 || vitals.heartRate <= 48 || vitals.respiratoryRate >= 24);
      const attention = !critical && !worsening && (vitals.heartRate >= 104 || vitals.respiratoryRate >= 21);
      const improving =
        !critical &&
        !worsening &&
        !attention &&
        (previousStatus === 'WORSENING' || previousStatus === 'CRITICAL' || previousStatus === 'ATTENTION');
      return {
        condition,
        monitoredSensors: 'Autonomic HR + Resp Drive',
        thresholdRule: 'Alert if HR ≥ 118 / ≤ 48 or RR ≥ 24/min',
        status: critical
          ? 'CRITICAL'
          : worsening
          ? 'WORSENING'
          : attention
          ? 'ATTENTION'
          : improving
          ? 'IMPROVING'
          : 'STABLE',
        reason: critical || worsening
          ? `Autonomic metabolic stress: HR ${vitals.heartRate} bpm · RR ${vitals.respiratoryRate}/min`
          : `Metabolic autonomic pulse steady (${vitals.heartRate} bpm)`
      };
    }

    if (/malaria|febrile|sepsis|typhoid|infect|hiv|viral/.test(lc)) {
      const critical = vitals.temperature >= 39.2 || (vitals.temperature >= 38.5 && vitals.heartRate >= 130);
      const worsening = !critical && (vitals.temperature >= 38.3 || (vitals.temperature >= 37.9 && vitals.heartRate >= 115));
      const attention = !critical && !worsening && vitals.temperature >= 37.6;
      const improving =
        !critical &&
        !worsening &&
        !attention &&
        (previousStatus === 'WORSENING' || previousStatus === 'CRITICAL' || previousStatus === 'ATTENTION');
      return {
        condition,
        monitoredSensors: 'Skin/Core Temp + Pulse',
        thresholdRule: 'Alert if Temp ≥ 38.3°C or fever + HR ≥ 115',
        status: critical
          ? 'CRITICAL'
          : worsening
          ? 'WORSENING'
          : attention
          ? 'ATTENTION'
          : improving
          ? 'IMPROVING'
          : 'STABLE',
        reason: critical || worsening
          ? `Febrile flare ${vitals.temperature.toFixed(1)}°C with HR ${vitals.heartRate} bpm`
          : `Temp ${vitals.temperature.toFixed(1)}°C afebrile`
      };
    }

    if (/sickle|anemia|anaemia/.test(lc)) {
      const critical = vitals.spo2 < 90 || vitals.heartRate >= 132 || vitals.temperature >= 38.8;
      const worsening = !critical && (vitals.spo2 <= 94 || vitals.heartRate >= 120 || vitals.temperature >= 38.2);
      const attention = !critical && !worsening && (vitals.spo2 <= 95 || vitals.heartRate >= 108);
      const improving =
        !critical &&
        !worsening &&
        !attention &&
        (previousStatus === 'WORSENING' || previousStatus === 'CRITICAL' || previousStatus === 'ATTENTION');
      return {
        condition,
        monitoredSensors: 'SpO2 + HR + Temp',
        thresholdRule: 'Alert if SpO2 ≤ 94%, HR ≥ 120, or Temp ≥ 38.2°C',
        status: critical
          ? 'CRITICAL'
          : worsening
          ? 'WORSENING'
          : attention
          ? 'ATTENTION'
          : improving
          ? 'IMPROVING'
          : 'STABLE',
        reason: critical || worsening
          ? `Hypoxic/vaso-occlusive risk: SpO2 ${vitals.spo2}% · Temp ${vitals.temperature.toFixed(1)}°C`
          : `Oxygenation ${vitals.spo2}% steady`
      };
    }

    const critical =
      vitals.spo2 < 90 ||
      vitals.heartRate > 135 ||
      vitals.heartRate < 42 ||
      vitals.temperature >= 39.2 ||
      vitals.systolicBP >= 175;
    const worsening =
      !critical &&
      (vitals.spo2 < 91 ||
        vitals.heartRate > 130 ||
        vitals.heartRate < 44 ||
        vitals.temperature >= 38.8 ||
        vitals.systolicBP >= 165);
    const attention =
      !critical &&
      !worsening &&
      (vitals.spo2 < 95 || vitals.heartRate > 105 || vitals.temperature >= 37.8 || vitals.systolicBP >= 142);
    const improving =
      !critical &&
      !worsening &&
      !attention &&
      (previousStatus === 'WORSENING' || previousStatus === 'CRITICAL' || previousStatus === 'ATTENTION');

    return {
      condition,
      monitoredSensors: 'HR + SpO2 + Temp + BP',
      thresholdRule: 'Alert if SpO2 < 91%, HR > 130, Temp ≥ 38.8°C, BP ≥ 165',
      status: critical
        ? 'CRITICAL'
        : worsening
        ? 'WORSENING'
        : attention
        ? 'ATTENTION'
        : improving
        ? 'IMPROVING'
        : 'STABLE',
      reason: critical || worsening
        ? `Acute physiological deviation detected`
        : attention
        ? `Mild baseline drift monitored`
        : `HR ${vitals.heartRate} bpm · SpO2 ${vitals.spo2}% · ${vitals.temperature.toFixed(1)}°C`
    };
  });
}

export function evaluateConditionAndTrendWorsening(opts: {
  heartRate: number;
  spo2: number;
  temperature: number;
  systolicBP: number;
  diastolicBP: number;
  respiratoryRate: number;
  conditions: string[];
  previousReadings: Array<{
    heart_rate?: number;
    heartRate?: number;
    spo2?: number;
    temperature?: number;
    systolic_bp?: number;
    systolicBP?: number;
    diastolic_bp?: number;
    diastolicBP?: number;
    respiratory_rate?: number;
    respiratoryRate?: number;
  }>;
  previousStatus?: PatientWatchHealthStatus | null;
}): PatientConditionWorseningReport {
  const triggers: string[] = [];
  const improvements: string[] = [];
  const matchedConditions: string[] = [];
  const condText = opts.conditions.join(' | ').toLowerCase();

  // 1. Absolute physiological emergency thresholds
  if (opts.spo2 < 91) triggers.push(`Severe Hypoxemia (SpO2 ${opts.spo2}%)`);
  if (opts.heartRate > 130) triggers.push(`Severe Tachycardia (${opts.heartRate} bpm)`);
  if (opts.heartRate < 44) triggers.push(`Severe Bradycardia (${opts.heartRate} bpm)`);
  if (opts.temperature >= 38.8) triggers.push(`High Fever (${opts.temperature}°C)`);
  if (opts.temperature <= 35.0) triggers.push(`Hypothermia (${opts.temperature}°C)`);
  if (opts.systolicBP >= 165 || opts.diastolicBP >= 105) {
    triggers.push(`Hypertensive Crisis (${opts.systolicBP}/${opts.diastolicBP} mmHg)`);
  }
  if (opts.respiratoryRate >= 28 || opts.respiratoryRate <= 9) {
    triggers.push(`Respiratory Distress (${opts.respiratoryRate}/min)`);
  }

  // 2. Registered-condition-specific smartwatch sensoring thresholds
  if (/asthma|copd|respiratory|bronch|pneumon|tb|tuberculosis/i.test(condText)) {
    if (opts.spo2 <= 93 || opts.respiratoryRate >= 24) {
      matchedConditions.push('Respiratory / Asthma');
      if (opts.spo2 <= 93 && opts.spo2 >= 91) triggers.push(`Asthma/Respiratory SpO2 Dip (${opts.spo2}%)`);
      if (opts.respiratoryRate >= 24 && opts.respiratoryRate < 28) triggers.push(`Tachypnea in Asthma (${opts.respiratoryRate}/min)`);
    }
  }
  if (/hypertens|bp|preeclampsia|pre-eclampsia|gestational|cardiac|heart|arrhythmia|hf/i.test(condText)) {
    if (opts.systolicBP >= 150 || opts.diastolicBP >= 96 || opts.heartRate >= 120) {
      matchedConditions.push('Hypertensive / Cardiac');
      if (opts.systolicBP >= 150 && opts.systolicBP < 165) triggers.push(`Hypertension Surge (${opts.systolicBP}/${opts.diastolicBP} mmHg)`);
      if (opts.heartRate >= 120 && opts.heartRate <= 130) triggers.push(`Cardiac Strain Rate (${opts.heartRate} bpm)`);
    }
  }
  if (/diabet|glycem|metabolic|renal|kidney|ckd/i.test(condText)) {
    if (opts.heartRate >= 118 || opts.heartRate <= 48 || opts.respiratoryRate >= 24) {
      matchedConditions.push('Diabetes / Metabolic');
      triggers.push(`Metabolic Stress Autonomic Shift (HR ${opts.heartRate} bpm · RR ${opts.respiratoryRate}/min)`);
    }
  }
  if (/malaria|febrile|sepsis|typhoid|infect/i.test(condText)) {
    if (opts.temperature >= 38.3 || (opts.temperature >= 37.9 && opts.heartRate >= 115)) {
      matchedConditions.push('Febrile / Infectious');
      if (opts.temperature >= 38.3 && opts.temperature < 38.8) triggers.push(`Febrile Progression (${opts.temperature}°C)`);
    }
  }
  if (/sickle|anemia|anaemia/i.test(condText)) {
    if (opts.spo2 <= 94 || opts.heartRate >= 120 || opts.temperature >= 38.2) {
      matchedConditions.push('Sickle Cell / Hematologic');
      triggers.push(`Hypoxic / Vaso-occlusive Stress Signal (SpO2 ${opts.spo2}% · HR ${opts.heartRate} bpm)`);
    }
  }

  // 3. Fast Trend delta detection against patient's previous sensor baseline
  let hrDelta = 0;
  let spo2Delta = 0;
  let tempDelta = 0;
  let sbpDelta = 0;
  let rrDelta = 0;

  if (opts.previousReadings.length > 0) {
    const count = opts.previousReadings.length;
    const avgHr = opts.previousReadings.reduce((a, r) => a + Number(r.heart_rate ?? r.heartRate ?? 74), 0) / count;
    const avgSpo2 = opts.previousReadings.reduce((a, r) => a + Number(r.spo2 ?? 98), 0) / count;
    const avgTemp = opts.previousReadings.reduce((a, r) => a + Number(r.temperature ?? 36.6), 0) / count;
    const avgSbp = opts.previousReadings.reduce((a, r) => a + Number(r.systolic_bp ?? r.systolicBP ?? 120), 0) / count;
    const avgRr = opts.previousReadings.reduce((a, r) => a + Number(r.respiratory_rate ?? r.respiratoryRate ?? 16), 0) / count;

    hrDelta = Math.round(opts.heartRate - avgHr);
    spo2Delta = Math.round(opts.spo2 - avgSpo2);
    tempDelta = Number((opts.temperature - avgTemp).toFixed(1));
    sbpDelta = Math.round(opts.systolicBP - avgSbp);
    rrDelta = Math.round(opts.respiratoryRate - avgRr);

    if (spo2Delta <= -4) triggers.push(`Worsening SpO2 Drop (${spo2Delta}% from baseline)`);
    if (hrDelta >= 22) triggers.push(`Sudden HR Surge (+${hrDelta} bpm vs baseline)`);
    if (hrDelta <= -20 && opts.heartRate < 55) triggers.push(`Sudden HR Drop (${hrDelta} bpm vs baseline)`);
    if (tempDelta >= 0.9 && opts.temperature >= 37.8) triggers.push(`Fever Escalation (+${tempDelta}°C vs baseline)`);
    if (sbpDelta >= 22 && opts.systolicBP >= 142) triggers.push(`BP Surge (+${sbpDelta} mmHg vs baseline)`);
    if (rrDelta >= 6 && opts.respiratoryRate >= 22) triggers.push(`Rising Respiratory Effort (+${rrDelta}/min vs baseline)`);

    // Recovery / Improving detection when coming off elevated values
    if (spo2Delta >= 3 && opts.spo2 >= 95 && avgSpo2 < 94) {
      improvements.push(`Oxygenation recovering (+${spo2Delta}% SpO2)`);
    }
    if (hrDelta <= -15 && opts.heartRate >= 60 && opts.heartRate <= 98 && avgHr > 105) {
      improvements.push(`Heart rate settling (${hrDelta} bpm toward baseline)`);
    }
    if (tempDelta <= -0.6 && opts.temperature < 37.5 && avgTemp >= 38.0) {
      improvements.push(`Fever defervescence (${tempDelta}°C)`);
    }
    if (sbpDelta <= -15 && opts.systolicBP <= 135 && avgSbp >= 145) {
      improvements.push(`Blood pressure normalizing (${sbpDelta} mmHg)`);
    }
  }

  const conditionEvaluations = evaluatePerConditionSensors(
    opts.conditions,
    {
      heartRate: opts.heartRate,
      spo2: opts.spo2,
      temperature: opts.temperature,
      systolicBP: opts.systolicBP,
      diastolicBP: opts.diastolicBP,
      respiratoryRate: opts.respiratoryRate
    },
    opts.previousStatus
  );

  const uniqueTriggers = Array.from(new Set(triggers));
  const isCritical =
    opts.spo2 < 90 ||
    opts.heartRate > 135 ||
    opts.heartRate < 42 ||
    opts.temperature >= 39.2 ||
    opts.systolicBP >= 175 ||
    uniqueTriggers.length >= 2 ||
    conditionEvaluations.some((c) => c.status === 'CRITICAL');

  const isWorsening = !isCritical && (uniqueTriggers.length > 0 || conditionEvaluations.some((c) => c.status === 'WORSENING'));
  const hasAttention = !isCritical && !isWorsening && conditionEvaluations.some((c) => c.status === 'ATTENTION');
  const isImproving =
    !isCritical &&
    !isWorsening &&
    !hasAttention &&
    (improvements.length > 0 ||
      opts.previousStatus === 'CRITICAL' ||
      opts.previousStatus === 'WORSENING' ||
      conditionEvaluations.some((c) => c.status === 'IMPROVING'));

  const healthStatus: PatientWatchHealthStatus = isCritical
    ? 'CRITICAL'
    : isWorsening
    ? 'WORSENING'
    : hasAttention
    ? 'ATTENTION'
    : isImproving
    ? 'IMPROVING'
    : 'STABLE';

  const severity: PatientConditionWorseningReport['severity'] =
    healthStatus === 'CRITICAL'
      ? 'critical'
      : healthStatus === 'WORSENING'
      ? 'worsening'
      : healthStatus === 'ATTENTION'
      ? 'attention'
      : healthStatus === 'IMPROVING'
      ? 'improving'
      : 'stable';

  const prev = opts.previousStatus ?? null;
  const statusChanged = Boolean(prev && prev !== healthStatus);

  return {
    isWorsening: isCritical || isWorsening,
    isImproving,
    healthStatus,
    previousStatus: prev,
    statusChanged,
    severity,
    triggers: uniqueTriggers,
    improvements,
    matchedConditions: Array.from(new Set(matchedConditions)),
    conditionEvaluations,
    deltas: { hrDelta, spo2Delta, tempDelta, sbpDelta, rrDelta },
    summary:
      isCritical || isWorsening
        ? `Worsening sensor trend detected: ${uniqueTriggers.join('; ') || conditionEvaluations.filter((c) => c.status === 'CRITICAL' || c.status === 'WORSENING').map((c) => c.reason).join('; ')}.`
        : hasAttention
        ? `Watch zone: ${conditionEvaluations.filter((c) => c.status === 'ATTENTION').map((c) => c.reason).join('; ') || 'Mild physiological drift detected.'}`
        : isImproving
        ? `Recovering toward baseline: ${improvements.join('; ') || 'Vitals normalizing across active condition sensors.'}`
        : 'Telemetry steady within patient condition baseline.'
  };
}

export function recordPatientWatchState(
  patientId: string,
  snapshot: WatchVitalsSnapshot,
  fullState: CachedPatientWatchState
) {
  const prevList = patientHistoryRing.get(patientId) || [];
  const nextList = [...prevList, snapshot].slice(-8);
  patientHistoryRing.set(patientId, nextList);
  patientLatestState.set(patientId, fullState);
}

export function getCachedPatientWatchState(patientId: string): CachedPatientWatchState | undefined {
  return patientLatestState.get(patientId);
}

export function getAllCachedPatientWatchStates(): CachedPatientWatchState[] {
  return Array.from(patientLatestState.values()).sort((a, b) => b.timestamp - a.timestamp);
}
