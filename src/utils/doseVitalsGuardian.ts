import { MultiAccountPrescription } from './prescriptionOfflineEngine';
import { getLocalPatientContext, parseSystolicDiastolic } from './telehealthCallEngine';

export interface PatientVitalsSnapshot {
  heartRate: number;
  systolicBP: number;
  diastolicBP: number;
  spO2: number;
  temperature: number;
  bpText: string;
  sourceLabel: string;
}

export interface DoseVitalsAlert {
  id: string;
  severity: 'critical' | 'caution' | 'safe';
  medName: string;
  category: string;
  ruleTitle: string;
  recommendation: string;
  actionType: 'hold_and_call' | 'check_glucose_hydrate' | 'escalate_fever_rx' | 'bleeding_caution' | 'ok';
}

export function readCurrentPatientVitals(): PatientVitalsSnapshot {
  const ctx = getLocalPatientContext();
  const { systolic, diastolic } = parseSystolicDiastolic(ctx.vitals.bp);
  let sourceLabel = 'Baseline Telemetry';

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    if (localStorage.getItem('doctorian_last_telemetry')) {
      sourceLabel = 'Live Biometric Sensor';
    } else if (localStorage.getItem('arduino_vitals')) {
      sourceLabel = 'Hardware Bridge';
    }
  }

  return {
    heartRate: ctx.vitals.hr,
    systolicBP: systolic,
    diastolicBP: diastolic,
    spO2: ctx.vitals.spo2,
    temperature: ctx.vitals.temp,
    bpText: ctx.vitals.bp,
    sourceLabel
  };
}

export function evaluateDoseVitalsSafety(
  prescriptions: MultiAccountPrescription[],
  vitals: PatientVitalsSnapshot
): DoseVitalsAlert[] {
  const alerts: DoseVitalsAlert[] = [];
  const activeRx = prescriptions.filter((p) => p.status !== 'Completed' && p.status !== 'Paused');

  for (const rx of activeRx) {
    const label = `${rx.medicine} ${rx.dosage}`.trim();
    const hay = `${rx.medicine} ${rx.category} ${rx.instructions}`.toLowerCase();

    const isAntihypertensive =
      hay.includes('amlodipine') ||
      hay.includes('lisinopril') ||
      hay.includes('losartan') ||
      hay.includes('nifedipine') ||
      hay.includes('atenolol') ||
      hay.includes('propranolol') ||
      hay.includes('enalapril') ||
      hay.includes('furosemide') ||
      hay.includes('antihypertensive') ||
      hay.includes('pressure');

    const isAntidiabetic =
      hay.includes('metformin') ||
      hay.includes('glibenclamide') ||
      hay.includes('gliclazide') ||
      hay.includes('insulin') ||
      hay.includes('antidiabetic') ||
      hay.includes('glucose');

    const isAntimicrobial =
      hay.includes('coartem') ||
      hay.includes('artemether') ||
      hay.includes('amoxicillin') ||
      hay.includes('azithromycin') ||
      hay.includes('ciprofloxacin') ||
      hay.includes('ceftriaxone') ||
      hay.includes('antimalarial') ||
      hay.includes('antibiotic');

    const isNsaidOrBloodThinner =
      hay.includes('ibuprofen') ||
      hay.includes('diclofenac') ||
      hay.includes('aspirin') ||
      hay.includes('warfarin') ||
      hay.includes('clopidogrel') ||
      hay.includes('nsaid');

    if (isAntihypertensive && (vitals.systolicBP < 95 || vitals.heartRate < 52)) {
      alerts.push({
        id: `guard-bp-${rx.id}`,
        severity: 'critical',
        medName: label,
        category: rx.category || 'Antihypertensive',
        ruleTitle: `Hold Dose Check · Low BP/HR (${vitals.bpText} mmHg, HR ${vitals.heartRate} bpm)`,
        recommendation:
          `Systolic BP < 95 mmHg or bradycardia detected. Hold ${rx.medicine}, sit/lie down safely, repeat vitals in 15 min, and contact clinician before administering.`,
        actionType: 'hold_and_call'
      });
      continue;
    }

    if (isAntidiabetic && (vitals.systolicBP < 95 || vitals.spO2 < 94 || vitals.temperature >= 38.5)) {
      alerts.push({
        id: `guard-dm-${rx.id}`,
        severity: 'caution',
        medName: label,
        category: rx.category || 'Antidiabetic',
        ruleTitle: `Check Blood Glucose Before Dose (Temp ${vitals.temperature}°C, SpO2 ${vitals.spO2}%)`,
        recommendation:
          `Acute physiologic stress can destabilize glucose or risk lactic acidosis with Metformin. Verify capillary blood glucose and hydration before taking ${rx.medicine}.`,
        actionType: 'check_glucose_hydrate'
      });
      continue;
    }

    if (isAntimicrobial && (vitals.temperature >= 38.0 || vitals.spO2 < 93)) {
      const isHigh = vitals.temperature >= 39.0 || vitals.spO2 < 92;
      alerts.push({
        id: `guard-inf-${rx.id}`,
        severity: isHigh ? 'critical' : 'caution',
        medName: label,
        category: rx.category || 'Antimicrobial',
        ruleTitle: `Active Fever / Hypoxia Alert (${vitals.temperature}°C · SpO2 ${vitals.spO2}%)`,
        recommendation:
          isHigh
            ? `High pyrexia or low oxygen while on ${rx.medicine}. Maintain strict dosing schedule and alert Doctor / Mentor immediately for facility evaluation.`
            : `Elevated temperature (${vitals.temperature}°C). Do not skip ${rx.medicine}; maintain full 2.5L hydration and monitor fever response.`,
        actionType: 'escalate_fever_rx'
      });
      continue;
    }

    if (isNsaidOrBloodThinner && vitals.systolicBP >= 165) {
      alerts.push({
        id: `guard-nsaid-${rx.id}`,
        severity: 'caution',
        medName: label,
        category: rx.category || 'Analgesic / Anti-inflammatory',
        ruleTitle: `Elevated BP Caution (${vitals.bpText} mmHg)`,
        recommendation:
          `Avoid excessive NSAID dosing while BP is elevated (${vitals.bpText}); verify blood pressure control with your doctor.`,
        actionType: 'bleeding_caution'
      });
    }
  }

  if (alerts.length === 0) {
    alerts.push({
      id: 'guard-all-safe',
      severity: 'safe',
      medName: `${activeRx.length} Active Regimen${activeRx.length === 1 ? '' : 's'}`,
      category: 'Vitals Cross-Check',
      ruleTitle: `Vitals Within Safe Dosing Window (${vitals.bpText} mmHg · HR ${vitals.heartRate} bpm · SpO2 ${vitals.spO2}%)`,
      recommendation:
        'No hypotension, bradycardia, hypoxemia, or high-pyrexia contraindications detected against your current medications.',
      actionType: 'ok'
    });
  }

  return alerts;
}

export function buildEmergencyGpsSmsPayload(params: {
  patientName: string;
  latitude: number;
  longitude: number;
  hospitalName: string;
  distanceKm: number;
  cardinal: string;
  vitals: PatientVitalsSnapshot;
}): string {
  const latStr = params.latitude.toFixed(5);
  const lngStr = params.longitude.toFixed(5);
  const mapUrl = `https://maps.google.com/?q=${latStr},${lngStr}`;
  return (
    `SOS DOCTORIAN EMERGENCY: ${params.patientName} needs urgent assistance. ` +
    `GPS: ${latStr},${lngStr} (${mapUrl}). ` +
    `Nearest Facility: ${params.hospitalName} (${params.distanceKm} km ${params.cardinal}). ` +
    `Vitals: BP ${params.vitals.bpText}, HR ${params.vitals.heartRate}bpm, SpO2 ${params.vitals.spO2}%, Temp ${params.vitals.temperature}C.`
  );
}

export function buildSmsDeepLink(phone: string, body: string): string {
  const cleanPhone = String(phone || '').replace(/[^\d+]/g, '');
  return `sms:${cleanPhone}?body=${encodeURIComponent(body)}`;
}
