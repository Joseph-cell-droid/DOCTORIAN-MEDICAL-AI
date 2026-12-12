import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Watch,
  Heart,
  Activity,
  Thermometer,
  Footprints,
  Flame,
  WifiOff,
  Bluetooth,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  BatteryCharging,
  Moon,
  FileText,
  Download,
  Sparkles,
  Cpu,
  Radio,
  ChevronDown,
  ChevronRight,
  Layers,
  AlertTriangle,
  Pill,
  PhoneCall,
  UserCheck
} from 'lucide-react';
import { api } from '../api';
import { useArduinoContext } from '../ArduinoContext';

interface DoctorianSmartWatchOSProps {
  onNavigate?: (view: string) => void;
  user?: any;
  addToast?: (msg: string, type: 'success' | 'error' | 'info') => void;
}

interface ConditionSensorEval {
  condition: string;
  monitoredSensors: string;
  thresholdRule: string;
  status: 'STABLE' | 'WATCH' | 'WORSENING';
  reason: string;
}

function parseConditionList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => String(x || '').trim()).filter(Boolean);
      }
    } catch {
      return raw
        .split(/[,;|]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function evaluatePerConditionSensors(
  conditions: string[],
  vitals: {
    heartRate: number;
    spo2: number;
    temperature: number;
    systolicBP: number;
    diastolicBP: number;
    respiratoryRate: number;
  }
): ConditionSensorEval[] {
  const list = conditions.length > 0 ? conditions : ['General Cardiopulmonary Baseline'];
  return list.map((condition) => {
    const lc = condition.toLowerCase();
    if (/asthma|copd|respiratory|bronch|pneumon/.test(lc)) {
      const worsening = vitals.spo2 <= 93 || vitals.respiratoryRate >= 24;
      const watch = !worsening && (vitals.spo2 <= 95 || vitals.respiratoryRate >= 21);
      return {
        condition,
        monitoredSensors: 'SpO2 + Respiratory Rate',
        thresholdRule: 'Alert if SpO2 ≤ 93% or RR ≥ 24/min',
        status: worsening ? 'WORSENING' : watch ? 'WATCH' : 'STABLE',
        reason: worsening
          ? `SpO2 ${vitals.spo2}% / RR ${vitals.respiratoryRate}/min indicates airway stress`
          : `SpO2 ${vitals.spo2}% · RR ${vitals.respiratoryRate}/min within target`
      };
    }
    if (/hypertens|bp|preeclampsia|pre-eclampsia|gestational|cardiac|heart|arrhythmia/.test(lc)) {
      const worsening = vitals.systolicBP >= 150 || vitals.diastolicBP >= 96 || vitals.heartRate >= 120;
      const watch = !worsening && (vitals.systolicBP >= 138 || vitals.heartRate >= 105);
      return {
        condition,
        monitoredSensors: 'Blood Pressure + Heart Rate',
        thresholdRule: 'Alert if BP ≥ 150/96 or HR ≥ 120 bpm',
        status: worsening ? 'WORSENING' : watch ? 'WATCH' : 'STABLE',
        reason: worsening
          ? `BP ${vitals.systolicBP}/${vitals.diastolicBP} mmHg · HR ${vitals.heartRate} bpm elevated`
          : `BP ${vitals.systolicBP}/${vitals.diastolicBP} mmHg · HR ${vitals.heartRate} bpm steady`
      };
    }
    if (/diabet|glycem|metabolic|renal|kidney/.test(lc)) {
      const worsening = vitals.heartRate >= 118 || vitals.heartRate <= 48 || vitals.respiratoryRate >= 24;
      const watch = !worsening && (vitals.heartRate >= 104 || vitals.respiratoryRate >= 21);
      return {
        condition,
        monitoredSensors: 'Autonomic HR + Resp Drive',
        thresholdRule: 'Alert if HR ≥ 118 / ≤ 48 or RR ≥ 24/min',
        status: worsening ? 'WORSENING' : watch ? 'WATCH' : 'STABLE',
        reason: worsening
          ? `Autonomic shift HR ${vitals.heartRate} bpm · RR ${vitals.respiratoryRate}/min`
          : `Metabolic autonomic pulse stable (${vitals.heartRate} bpm)`
      };
    }
    if (/malaria|febrile|sepsis|typhoid|infect/.test(lc)) {
      const worsening = vitals.temperature >= 38.3 || (vitals.temperature >= 37.9 && vitals.heartRate >= 115);
      const watch = !worsening && vitals.temperature >= 37.6;
      return {
        condition,
        monitoredSensors: 'Skin/Core Temp + Pulse',
        thresholdRule: 'Alert if Temp ≥ 38.3°C or fever + HR ≥ 115',
        status: worsening ? 'WORSENING' : watch ? 'WATCH' : 'STABLE',
        reason: worsening
          ? `Fever flare ${vitals.temperature.toFixed(1)}°C with HR ${vitals.heartRate} bpm`
          : `Temp ${vitals.temperature.toFixed(1)}°C afebrile`
      };
    }
    if (/sickle|anemia|anaemia/.test(lc)) {
      const worsening = vitals.spo2 <= 94 || vitals.heartRate >= 120 || vitals.temperature >= 38.2;
      const watch = !worsening && (vitals.spo2 <= 95 || vitals.heartRate >= 108);
      return {
        condition,
        monitoredSensors: 'SpO2 + HR + Temp',
        thresholdRule: 'Alert if SpO2 ≤ 94%, HR ≥ 120, or Temp ≥ 38.2°C',
        status: worsening ? 'WORSENING' : watch ? 'WATCH' : 'STABLE',
        reason: worsening
          ? `Hypoxic/vaso-occlusive risk: SpO2 ${vitals.spo2}% · Temp ${vitals.temperature.toFixed(1)}°C`
          : `Oxygenation ${vitals.spo2}% steady`
      };
    }
    const worsening =
      vitals.spo2 < 91 ||
      vitals.heartRate > 130 ||
      vitals.heartRate < 44 ||
      vitals.temperature >= 38.8 ||
      vitals.systolicBP >= 165;
    const watch = !worsening && (vitals.spo2 < 95 || vitals.heartRate > 105 || vitals.temperature >= 37.8);
    return {
      condition,
      monitoredSensors: 'HR + SpO2 + Temp + BP',
      thresholdRule: 'Alert if SpO2 < 91%, HR > 130, Temp ≥ 38.8°C, BP ≥ 165',
      status: worsening ? 'WORSENING' : watch ? 'WATCH' : 'STABLE',
      reason: worsening
        ? `Acute physiological deviation detected`
        : `HR ${vitals.heartRate} bpm · SpO2 ${vitals.spo2}% · ${vitals.temperature.toFixed(1)}°C`
    };
  });
}

export const DoctorianSmartWatchOS: React.FC<DoctorianSmartWatchOSProps> = ({
  onNavigate,
  user,
  addToast
}) => {
  const {
    vitals: hardwareVitals,
    connection: hwConnection,
    updateVitals,
    livePatientTelemetry,
    setActiveWatchPatient
  } = useArduinoContext();
  const toast = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (addToast) addToast(msg, type);
  };

  const [connectionMode, setConnectionMode] = useState<'near' | 'far'>('near');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(75);
  const [storedDataMB, setStoredDataMB] = useState(472);

  const [activeWatchScreen, setActiveWatchScreen] = useState<
    'main' | 'overview' | 'conditions' | 'insights' | 'storage' | 'ecg' | 'sleep' | 'sync' | 'ready'
  >('main');

  // Sensor Telemetry State (hydrated from ArduinoContext when hardware/BLE is connected)
  const [heartRate, setHeartRate] = useState(() => (hardwareVitals?.heartRate ? Math.round(hardwareVitals.heartRate) : 72));
  const [steps] = useState(8450);
  const [calories] = useState(412);
  const [temperature, setTemperature] = useState(() =>
    hardwareVitals?.temperature ? Number(hardwareVitals.temperature.toFixed(1)) : 36.6
  );
  const [spo2, setSpo2] = useState(() => (hardwareVitals?.spo2 ? Math.round(hardwareVitals.spo2) : 98));
  const [systolicBP, setSystolicBP] = useState(() => (hardwareVitals?.systolicBP ? Math.round(hardwareVitals.systolicBP) : 118));
  const [diastolicBP, setDiastolicBP] = useState(() =>
    hardwareVitals?.diastolicBP ? Math.round(hardwareVitals.diastolicBP) : 76
  );
  const [respiratoryRate, setRespiratoryRate] = useState(() =>
    hardwareVitals?.respiratoryRate ? Math.round(hardwareVitals.respiratoryRate) : 16
  );
  const [simulatingDeviation, setSimulatingDeviation] = useState(false);

  // Synced App Profile, Conditions, Prescriptions & Duty Pool
  const [patientProfile, setPatientProfile] = useState<{
    patientId: string;
    patientName: string;
    mrn: string;
    district: string;
    bloodGroup: string;
    allergies: string;
    riskTier: string;
    conditions: string[];
    mentorName: string;
    mentorPhone: string;
  }>({
    patientId: user?.linkedPatientId || 'pat-001',
    patientName: user?.displayName || 'Clinical Patient',
    mrn: 'Pending Sync',
    district: user?.address || user?.facility || 'Kampala',
    bloodGroup: user?.bloodGroup || 'O+',
    allergies: user?.allergies || 'None recorded',
    riskTier: 'LOW',
    conditions: parseConditionList(user?.conditions),
    mentorName: user?.mentorName || 'Registered Patient Mentor',
    mentorPhone: user?.mentorPhone || ''
  });
  const [availablePatients, setAvailablePatients] = useState<Array<{
    patientId: string;
    mrn: string;
    patientName: string;
    district: string;
    bloodGroup: string;
    allergies: string;
    riskTier: string;
    registeredConditions: string[];
    mentorName: string;
    mentorPhone: string;
    vitals: { heartRate: number; spo2: number; temperature: number; systolicBP: number; diastolicBP: number; respiratoryRate: number };
    healthStatus: string;
    deltas?: { hrDelta: number; spo2Delta: number; tempDelta: number; sbpDelta: number; rrDelta: number };
  }>>([]);
  const [activeMeds, setActiveMeds] = useState<Array<{ id: string; name: string; dosage: string; frequency: string; takenToday?: boolean }>>([]);
  const [onDutyDoctorCount, setOnDutyDoctorCount] = useState<number>(0);
  const [lastPrivateAlarm, setLastPrivateAlarm] = useState<{
    doctorName?: string;
    mentorName?: string;
    reason?: string;
    at: string;
  } | null>(null);

  const selectMonitoredPatient = useCallback((pt: {
    patientId: string;
    mrn: string;
    patientName: string;
    district: string;
    bloodGroup: string;
    allergies: string;
    riskTier: string;
    registeredConditions: string[];
    mentorName: string;
    mentorPhone: string;
    vitals?: { heartRate: number; spo2: number; temperature: number; systolicBP: number; diastolicBP: number; respiratoryRate: number };
  }) => {
    setSimulatingDeviation(false);
    setPatientProfile({
      patientId: pt.patientId,
      patientName: pt.patientName,
      mrn: pt.mrn || 'DRI-UG-SYNCED',
      district: pt.district || 'Kampala',
      bloodGroup: pt.bloodGroup || 'O+',
      allergies: pt.allergies || 'None recorded',
      riskTier: pt.riskTier || 'LOW',
      conditions: pt.registeredConditions || [],
      mentorName: pt.mentorName || 'Registered Patient Mentor',
      mentorPhone: pt.mentorPhone || ''
    });
    setActiveWatchPatient?.({
      patientId: pt.patientId,
      patientName: pt.patientName,
      deviceId: 'DRI-WATCH-OS',
      chronicConditions: pt.registeredConditions || []
    });
    if (pt.vitals) {
      setHeartRate(Math.round(pt.vitals.heartRate || 72));
      setSpo2(Math.round(pt.vitals.spo2 || 98));
      setTemperature(Number((pt.vitals.temperature || 36.6).toFixed(1)));
      setSystolicBP(Math.round(pt.vitals.systolicBP || 118));
      setDiastolicBP(Math.round(pt.vitals.diastolicBP || 76));
      setRespiratoryRate(Math.round(pt.vitals.respiratoryRate || 16));
    }
  }, [setActiveWatchPatient]);

  const loadSyncedAppDetails = useCallback(async () => {
    const fallbackConditions = parseConditionList(user?.conditions);
    setPatientProfile((prev) => ({
      ...prev,
      patientId: user?.linkedPatientId || prev.patientId,
      patientName: user?.displayName || prev.patientName,
      district: user?.address || user?.facility || prev.district,
      allergies: user?.allergies || prev.allergies,
      bloodGroup: user?.bloodGroup || prev.bloodGroup,
      conditions: fallbackConditions.length > 0 ? fallbackConditions : prev.conditions,
      mentorName: user?.mentorName || prev.mentorName,
      mentorPhone: user?.mentorPhone || prev.mentorPhone
    }));

    try {
      const [memRes, medsList, dutyRes, patientsRes] = await Promise.all([
        api.patientMemory.getMe().catch(() => null),
        api.medications.list().catch(() => []),
        api.alerts.listOnDutyDoctors().catch(() => null),
        fetch('/api/device/vitals/patients', { credentials: 'include' }).then((r) => r.ok ? r.json() : null).catch(() => null)
      ]);

      if (patientsRes?.patients && Array.isArray(patientsRes.patients)) {
        setAvailablePatients(patientsRes.patients);
      }

      const pm = memRes?.patientMemory;
      if (pm) {
        const memConditions = parseConditionList(pm.chronic_conditions);
        const mergedConditions = Array.from(new Set([...memConditions, ...fallbackConditions]));
        const nextPid = pm.id || user?.linkedPatientId || 'pat-001';
        const nextPname = pm.full_name || user?.displayName || 'Patient';
        setPatientProfile({
          patientId: nextPid,
          patientName: nextPname,
          mrn: pm.mrn || 'DRI-UG-SYNCED',
          district: pm.district || user?.address || 'Kampala',
          bloodGroup: pm.blood_group || user?.bloodGroup || 'O+',
          allergies: pm.allergies || user?.allergies || 'None recorded',
          riskTier: pm.risk_tier || 'LOW',
          conditions: mergedConditions,
          mentorName: pm.mentor_name || user?.mentorName || dutyRes?.registeredMentor?.name || 'Registered Patient Mentor',
          mentorPhone: pm.mentor_phone || user?.mentorPhone || dutyRes?.registeredMentor?.phone || ''
        });
        setActiveWatchPatient?.({
          patientId: nextPid,
          patientName: nextPname,
          deviceId: 'DRI-WATCH-OS',
          chronicConditions: mergedConditions
        });
      } else if (patientsRes?.patients?.[0]) {
        selectMonitoredPatient(patientsRes.patients[0]);
      } else if (dutyRes?.registeredMentor) {
        setPatientProfile((prev) => ({
          ...prev,
          mentorName: dutyRes.registeredMentor?.name || prev.mentorName,
          mentorPhone: dutyRes.registeredMentor?.phone || prev.mentorPhone
        }));
      }

      if (Array.isArray(medsList)) {
        setActiveMeds(medsList.slice(0, 5));
      }
      if (dutyRes && typeof dutyRes.onDutyCount === 'number') {
        setOnDutyDoctorCount(dutyRes.onDutyCount);
      }
    } catch {}
  }, [user, selectMonitoredPatient, setActiveWatchPatient]);

  useEffect(() => {
    void loadSyncedAppDetails();
  }, [loadSyncedAppDetails]);

  useEffect(() => {
    if (!hardwareVitals || simulatingDeviation) return;
    setHeartRate(Math.round(hardwareVitals.heartRate || 72));
    setSpo2(Math.round(hardwareVitals.spo2 || 98));
    setTemperature(Number((hardwareVitals.temperature || 36.6).toFixed(1)));
    setSystolicBP(Math.round(hardwareVitals.systolicBP || 118));
    setDiastolicBP(Math.round(hardwareVitals.diastolicBP || 76));
    setRespiratoryRate(Math.round(hardwareVitals.respiratoryRate || 16));
  }, [hardwareVitals, simulatingDeviation]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (!hwConnection.connected && !simulatingDeviation && connectionMode === 'near') {
        setHeartRate((prev) => {
          const delta = Math.floor(Math.random() * 3) - 1;
          const nextHr = Math.max(66, Math.min(82, prev + delta));
          updateVitals(
            {
              heartRate: nextHr,
              spo2,
              temperature,
              systolicBP,
              diastolicBP,
              respiratoryRate,
              timestamp: Date.now()
            },
            {
              patientId: patientProfile.patientId,
              patientName: patientProfile.patientName,
              deviceId: 'DRI-WATCH-OS',
              chronicConditions: patientProfile.conditions,
              streamToServer: true
            }
          );
          return nextHr;
        });
      }
      if (connectionMode === 'far') {
        setStoredDataMB((prev) => Number((prev + 0.05).toFixed(1)));
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [
    connectionMode,
    hwConnection.connected,
    simulatingDeviation,
    updateVitals,
    spo2,
    temperature,
    systolicBP,
    diastolicBP,
    respiratoryRate,
    patientProfile.patientId,
    patientProfile.patientName,
    patientProfile.conditions
  ]);

  const activeServerStream = livePatientTelemetry?.[patientProfile.patientId];

  const conditionEvaluations = useMemo(
    () =>
      evaluatePerConditionSensors(patientProfile.conditions, {
        heartRate,
        spo2,
        temperature,
        systolicBP,
        diastolicBP,
        respiratoryRate
      }),
    [patientProfile.conditions, heartRate, spo2, temperature, systolicBP, diastolicBP, respiratoryRate]
  );

  const anyConditionWorsening = conditionEvaluations.some((c) => c.status === 'WORSENING');
  const anyConditionWatch = conditionEvaluations.some((c) => c.status === 'WATCH');
  const bloodPressure = `${systolicBP}/${diastolicBP}`;

  const pushTelemetryToServer = async (
    vitalsSnapshot: {
      heartRate: number;
      spo2: number;
      temperature: number;
      systolicBP: number;
      diastolicBP: number;
      respiratoryRate: number;
    },
    forceAlarm: boolean = false
  ) => {
    if (connectionMode === 'far') {
      toast('Bringing watch near phone to establish Bluetooth 5.3 link...', 'info');
      setConnectionMode('near');
    }

    setIsSyncing(true);
    setActiveWatchScreen('sync');
    setSyncProgress(35);

    updateVitals(
      {
        ...vitalsSnapshot,
        timestamp: Date.now()
      },
      {
        patientId: patientProfile.patientId,
        patientName: patientProfile.patientName,
        deviceId: 'DRI-WATCH-OS',
        chronicConditions: patientProfile.conditions,
        streamToServer: true
      }
    );

    try {
      const res = await fetch('/api/device/vitals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          deviceId: 'DRI-WATCH-OS',
          patientId: patientProfile.patientId,
          patientName: patientProfile.patientName,
          chronicConditions: patientProfile.conditions,
          ...vitalsSnapshot,
          forceAlarm,
          source: 'smartwatch_os'
        })
      });
      setSyncProgress(85);
      const data = await res.json().catch(() => ({}));
      setSyncProgress(100);
      setIsSyncing(false);
      setActiveWatchScreen(data?.worseningReport?.isWorsening ? 'conditions' : 'ready');

      if (data?.dispatchedAlarm) {
        const docName = data.dispatchedAlarm.doctorName || 'On-Duty Doctor';
        const menName = data.dispatchedAlarm.mentorName || patientProfile.mentorName;
        setLastPrivateAlarm({
          doctorName: docName,
          mentorName: menName,
          reason: data.worseningReport?.summary || data.dispatchedAlarm.reason,
          at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
        toast(
          `Worsening detected! Privately alarming ${docName} (random on-duty) & ${menName} only.`,
          'error'
        );
      } else if (data?.worseningReport?.isWorsening) {
        toast(
          `Worsening condition logged (${data.worseningReport.triggers?.[0] || 'alert active'}).`,
          'info'
        );
      } else {
        toast(
          `Synced ${storedDataMB} MB telemetry + ${patientProfile.conditions.length || 1} condition sensor(s).`,
          'success'
        );
      }
    } catch {
      setSyncProgress(100);
      setIsSyncing(false);
      setActiveWatchScreen('ready');
      toast('Telemetry cached locally on watch (will auto-sync when server reconnects).', 'info');
    }
  };

  const handleTriggerSync = () => {
    void pushTelemetryToServer(
      { heartRate, spo2, temperature, systolicBP, diastolicBP, respiratoryRate },
      false
    );
  };

  const handleSimulateConditionWorsening = () => {
    const condText = patientProfile.conditions.join(' ').toLowerCase();
    let nextHr = 136;
    let nextSpo2 = 89;
    let nextTemp = 37.4;
    let nextSbp = 128;
    let nextDbp = 84;
    let nextRr = 26;

    if (/hypertens|cardiac|heart|preeclampsia/.test(condText)) {
      nextHr = 128;
      nextSpo2 = 95;
      nextSbp = 172;
      nextDbp = 108;
      nextRr = 22;
    } else if (/malaria|febrile|sepsis|typhoid/.test(condText)) {
      nextHr = 124;
      nextSpo2 = 94;
      nextTemp = 39.4;
      nextRr = 23;
    }

    setSimulatingDeviation(true);
    setHeartRate(nextHr);
    setSpo2(nextSpo2);
    setTemperature(nextTemp);
    setSystolicBP(nextSbp);
    setDiastolicBP(nextDbp);
    setRespiratoryRate(nextRr);

    void pushTelemetryToServer(
      {
        heartRate: nextHr,
        spo2: nextSpo2,
        temperature: nextTemp,
        systolicBP: nextSbp,
        diastolicBP: nextDbp,
        respiratoryRate: nextRr
      },
      true
    );
  };

  const handleResetBaselineVitals = () => {
    setSimulatingDeviation(false);
    setHeartRate(72);
    setSpo2(98);
    setTemperature(36.6);
    setSystolicBP(118);
    setDiastolicBP(76);
    setRespiratoryRate(16);
    setLastPrivateAlarm(null);
    toast('Watch sensors reset to calm baseline.', 'success');
  };

  const handleSaveEcgReport = () => {
    toast('Generating Doctorian Smart Watch Clinical ECG report...', 'info');
    setTimeout(() => {
      const ecgData = {
        device: 'Doctorian Smart Watch OS v2.1',
        patient: patientProfile.patientName,
        mrn: patientProfile.mrn,
        registeredConditions: patientProfile.conditions,
        timestamp: new Date().toISOString(),
        vitals: {
          heartRate: `${heartRate} bpm`,
          rhythm: anyConditionWorsening ? 'Condition-Specific Sensor Alert' : 'Normal Sinus Rhythm',
          spo2: `${spo2}%`,
          temperature: `${temperature} °C`,
          bloodPressure: bloodPressure,
          respiratoryRate: `${respiratoryRate}/min`
        }
      };
      const blob = new Blob([JSON.stringify(ecgData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Doctorian_Watch_ECG_Report_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('ECG Report saved to device storage!', 'success');
    }, 500);
  };

  return (
    <div className="w-full bg-[#030917] text-slate-100 min-h-screen p-4 sm:p-6 lg:p-8 space-y-6 select-none font-sans relative overflow-hidden">
      <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-blue-600/10 blur-[130px] rounded-full pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[500px] h-[500px] bg-cyan-500/10 blur-[120px] rounded-full pointer-events-none" />

      {/* Hero Header */}
      <header className="relative w-full rounded-3xl overflow-hidden bg-gradient-to-r from-[#0b1c3d] via-[#091b35] to-[#040f24] border border-blue-500/30 p-6 sm:p-8 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4 relative z-10">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-gradient-to-tr from-cyan-400 via-blue-600 to-purple-600 p-0.5 shadow-lg shadow-cyan-500/20">
            <img
              src="/assets/aistudio/image_3d2127ab.png"
              alt="Doctorian Smart Watch"
              className="w-full h-full object-cover rounded-[22px] bg-[#051126]"
            />
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight flex items-center gap-2">
              <span>Doctorian</span>
              <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
                Smart Watch OS
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-cyan-200/80 font-medium tracking-wide mt-1">
              Condition-Aware Sensoring · {patientProfile.patientName} · {patientProfile.mrn} ·{' '}
              {onDutyDoctorCount > 0 ? `${onDutyDoctorCount} on-duty doctor(s)` : 'Private clinician escalation'}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-semibold">
              <span className="text-cyan-300 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${anyConditionWorsening ? 'bg-rose-400 animate-ping' : 'bg-cyan-400 animate-pulse'}`} />
                {anyConditionWorsening ? 'Worsening Condition Alert' : 'Standalone Medical OS'}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-emerald-300">
                {connectionMode === 'near' ? 'Connected to Doctorian App' : 'Offline Local Storage Active'}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-300">
                Mentor: {patientProfile.mentorName}
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center md:items-end gap-3 w-full md:w-auto">
          <div className="bg-[#051329] border border-blue-900/60 p-1.5 rounded-2xl flex items-center gap-1.5 shadow-inner">
            <button
              type="button"
              onClick={() => {
                setConnectionMode('near');
                toast('Watch linked to Doctorian Phone App via Bluetooth 5.3', 'success');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                connectionMode === 'near'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-md shadow-blue-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Bluetooth size={13} />
              <span>Near Phone</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setConnectionMode('far');
                toast('Watch moved far away from phone. Storing locally.', 'info');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                connectionMode === 'far'
                  ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-md shadow-amber-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <WifiOff size={13} />
              <span>Offline Store</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleTriggerSync}
              disabled={isSyncing}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg shadow-cyan-500/20 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw size={14} className={isSyncing ? 'animate-spin text-slate-950' : 'text-slate-950'} />
              <span>{isSyncing ? `Syncing (${syncProgress}%)...` : 'Sync Vitals & Conditions'}</span>
            </button>
            <button
              type="button"
              onClick={simulatingDeviation ? handleResetBaselineVitals : handleSimulateConditionWorsening}
              disabled={isSyncing}
              className={`px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                simulatingDeviation
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-rose-600/90 hover:bg-rose-500 text-white'
              }`}
            >
              <AlertTriangle size={13} />
              <span>{simulatingDeviation ? 'Reset Calm Baseline' : 'Test Worsening Alarm'}</span>
            </button>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                Dashboard
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Per-Patient Watch Sensor Switcher & Fast Change Status Strip */}
      {availablePatients.length > 0 && (
        <div className="rounded-2xl bg-[#07152e]/90 border border-blue-500/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
              Patients ({availablePatients.length}):
            </span>
            {availablePatients.map((pt) => {
              const livePt = livePatientTelemetry?.[pt.patientId];
              const ptStatus = livePt?.healthStatus || pt.healthStatus || 'STABLE';
              const isSelected = patientProfile.patientId === pt.patientId;
              const statusDot =
                ptStatus === 'CRITICAL' || ptStatus === 'WORSENING'
                  ? 'bg-rose-400'
                  : ptStatus === 'ATTENTION'
                  ? 'bg-amber-400'
                  : ptStatus === 'IMPROVING'
                  ? 'bg-cyan-400'
                  : 'bg-emerald-400';
              return (
                <button
                  key={pt.patientId}
                  type="button"
                  onClick={() => selectMonitoredPatient(pt)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-blue-600/30 border-cyan-400 text-white'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${statusDot}`} />
                  <span>{pt.patientName}</span>
                  <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                    {Math.round(livePt?.vitals?.heartRate ?? pt.vitals.heartRate)} bpm · {ptStatus}
                  </span>
                </button>
              );
            })}
          </div>

          {activeServerStream && (
            <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-300 tabular-nums shrink-0">
              <span>Status: <strong>{activeServerStream.healthStatus}</strong></span>
              <span className="text-slate-600">·</span>
              <span>ΔHR {activeServerStream.deltas.hrDelta >= 0 ? `+${activeServerStream.deltas.hrDelta}` : activeServerStream.deltas.hrDelta}</span>
              <span>ΔSpO2 {activeServerStream.deltas.spo2Delta >= 0 ? `+${activeServerStream.deltas.spo2Delta}` : activeServerStream.deltas.spo2Delta}%</span>
              {activeServerStream.transmissionLatencyMs !== undefined && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-emerald-400">{activeServerStream.transmissionLatencyMs}ms WS</span>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Private On-Duty Doctor & Mentor Escalation Confirmation */}
      {lastPrivateAlarm && (
        <div className="rounded-2xl bg-rose-950/75 border border-rose-500/60 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <PhoneCall size={18} className="text-rose-300 shrink-0 animate-pulse" />
            <div>
              <p className="font-bold text-white">
                Private Clinical Alarm Sent ({lastPrivateAlarm.at}) — Not Broadcast Publicly
              </p>
              <p className="text-rose-200 mt-0.5">
                Ringing Random On-Duty Doctor: <strong>{lastPrivateAlarm.doctorName}</strong> &amp; Registered Mentor:{' '}
                <strong>{lastPrivateAlarm.mentorName}</strong>
                {lastPrivateAlarm.reason ? ` · ${lastPrivateAlarm.reason}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetBaselineVitals}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer whitespace-nowrap"
          >
            Clear Test Alert
          </button>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Physical Watch Hardware Simulator */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center p-6 rounded-3xl bg-gradient-to-b from-[#07152e] via-[#051126] to-[#020914] border border-blue-500/20 shadow-2xl relative">
          <div className="w-full flex items-center justify-between text-xs font-bold text-slate-400 mb-4 px-2">
            <span className="flex items-center gap-1.5 text-cyan-400">
              <Watch size={15} />
              Doctorian Watch Hardware
            </span>
            <span className="flex items-center gap-1 text-emerald-400">
              <BatteryCharging size={15} />
              100% Ready
            </span>
          </div>

          <div className="relative w-[280px] sm:w-[310px] h-[370px] sm:h-[400px] flex items-center justify-center">
            <div className="absolute -top-6 w-32 h-10 bg-gradient-to-b from-slate-800 to-slate-900 rounded-t-2xl shadow-inner border-t border-slate-700/50" />
            <div className="absolute -bottom-6 w-32 h-10 bg-gradient-to-t from-slate-800 to-slate-900 rounded-b-2xl shadow-inner border-b border-slate-700/50" />

            <div className="relative w-full h-full rounded-[48px] bg-gradient-to-br from-slate-600 via-slate-800 to-slate-950 p-3 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_25px_rgba(6,182,212,0.25)] border border-slate-600/60">
              <div className="w-full h-full rounded-[38px] bg-black p-4 flex flex-col justify-between overflow-hidden relative border border-white/10 shadow-inner">
                <div className="flex items-center justify-between text-white text-[11px] font-bold px-1 pt-1 z-10">
                  <span className="text-[10px] text-cyan-300 truncate max-w-[130px]">{patientProfile.patientName}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-mono font-bold tabular-nums">
                      {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="w-4 h-2 rounded-sm bg-emerald-500 border border-emerald-400 inline-block" />
                  </div>
                </div>

                <div className="flex-1 flex flex-col justify-between py-2 z-10 text-center">
                  {activeWatchScreen === 'main' && (
                    <motion.div
                      key="watch-main"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-center gap-3 mt-1">
                        <div className="relative">
                          <Heart
                            size={36}
                            className={`${anyConditionWorsening ? 'fill-rose-500 text-rose-500' : 'fill-red-500 text-red-500'} animate-pulse`}
                          />
                        </div>
                        <div className="text-left">
                          <div className="text-3xl font-black text-white tracking-tighter leading-none tabular-nums">
                            {heartRate} <span className="text-xs font-bold text-slate-400">bpm</span>
                          </div>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 mt-1 ${
                              anyConditionWorsening
                                ? 'text-rose-400'
                                : anyConditionWatch
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                            }`}
                          >
                            {anyConditionWorsening ? 'Worsening Alert' : anyConditionWatch ? 'Watch Zone' : 'Normal Range'}
                          </span>
                        </div>
                      </div>

                      <div className="h-10 w-full my-1 flex items-center justify-center overflow-hidden">
                        <svg className="w-full h-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                          <path
                            d="M 0,15 L 15,15 L 20,8 L 25,22 L 30,5 L 35,26 L 40,15 L 55,15 L 60,8 L 65,22 L 70,5 L 75,26 L 80,15 L 100,15"
                            fill="none"
                            stroke={anyConditionWorsening ? '#fb7185' : '#00e5ff'}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            className="animate-pulse"
                          />
                        </svg>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 px-1">
                        <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                          <Activity size={12} className="text-cyan-400 mx-auto" />
                          <p className="text-[11px] font-black text-white mt-0.5 leading-none tabular-nums">{spo2}%</p>
                          <span className="text-[7px] text-slate-400 uppercase font-bold">SpO2</span>
                        </div>
                        <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                          <Thermometer size={12} className="text-rose-400 mx-auto" />
                          <p className="text-[11px] font-black text-white mt-0.5 leading-none tabular-nums">{temperature}°C</p>
                          <span className="text-[7px] text-slate-400 uppercase font-bold">Temp</span>
                        </div>
                        <div className="p-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
                          <Footprints size={12} className="text-amber-400 mx-auto" />
                          <p className="text-[11px] font-black text-white mt-0.5 leading-none tabular-nums">{bloodPressure}</p>
                          <span className="text-[7px] text-slate-400 uppercase font-bold">BP</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveWatchScreen('conditions')}
                        className="w-full py-1.5 rounded-full bg-blue-600/40 hover:bg-blue-600 border border-blue-400/40 text-[10px] font-bold text-cyan-200 flex items-center justify-center gap-1 transition-all cursor-pointer mt-2"
                      >
                        <span>Condition Sensors ({conditionEvaluations.length})</span>
                        <ChevronDown size={12} />
                      </button>
                    </motion.div>
                  )}

                  {activeWatchScreen === 'conditions' && (
                    <motion.div
                      key="watch-conditions"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col justify-between text-left py-1"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                        <span className="text-[11px] font-black text-cyan-300 flex items-center gap-1">
                          <UserCheck size={12} />
                          App Conditions
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono">{patientProfile.mrn}</span>
                      </div>

                      <div className="space-y-1.5 py-1 max-h-[175px] overflow-y-auto">
                        {conditionEvaluations.slice(0, 3).map((ev) => (
                          <div key={ev.condition} className="p-1.5 rounded-lg bg-slate-900/90 border border-slate-800">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-bold text-white truncate">{ev.condition}</span>
                              <span
                                className={`text-[9px] font-black ${
                                  ev.status === 'WORSENING'
                                    ? 'text-rose-400'
                                    : ev.status === 'WATCH'
                                    ? 'text-amber-300'
                                    : 'text-emerald-400'
                                }`}
                              >
                                {ev.status}
                              </span>
                            </div>
                            <p className="text-[8px] text-slate-400 truncate">{ev.monitoredSensors}</p>
                          </div>
                        ))}
                        <div className="p-1.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[9px] text-slate-300">
                          Meds: {activeMeds.length} · Mentor: {patientProfile.mentorName}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveWatchScreen('overview')}
                        className="w-full py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-[10px] font-black text-white flex items-center justify-center gap-1 transition-all cursor-pointer"
                      >
                        <span>Next: Vitals Overview</span>
                        <ChevronRight size={12} />
                      </button>
                    </motion.div>
                  )}

                  {activeWatchScreen === 'overview' && (
                    <motion.div
                      key="watch-overview"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col justify-between text-left py-1"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                        <span className="text-[11px] font-black text-white flex items-center gap-1">
                          <Heart size={12} className="text-purple-400 fill-purple-400" />
                          Health Overview
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono">RR {respiratoryRate}/m</span>
                      </div>

                      <div className="space-y-1 text-xs py-1">
                        <div className="flex items-center justify-between p-1 rounded-lg bg-slate-900/90 border border-slate-800">
                          <span className="text-[10px] text-slate-300">Heart Rate</span>
                          <span className="text-[11px] font-black text-white tabular-nums">{heartRate} bpm</span>
                        </div>
                        <div className="flex items-center justify-between p-1 rounded-lg bg-slate-900/90 border border-slate-800">
                          <span className="text-[10px] text-slate-300">Blood Oxygen</span>
                          <span className="text-[11px] font-black text-white tabular-nums">{spo2}%</span>
                        </div>
                        <div className="flex items-center justify-between p-1 rounded-lg bg-slate-900/90 border border-slate-800">
                          <span className="text-[10px] text-slate-300">Body Temp</span>
                          <span className="text-[11px] font-black text-white tabular-nums">{temperature} °C</span>
                        </div>
                        <div className="flex items-center justify-between p-1 rounded-lg bg-slate-900/90 border border-slate-800">
                          <span className="text-[10px] text-slate-300">Blood Pressure</span>
                          <span className="text-[11px] font-black text-white tabular-nums">{bloodPressure}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveWatchScreen('insights')}
                        className="w-full py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-[10px] font-black text-white flex items-center justify-center gap-1 transition-all cursor-pointer"
                      >
                        <span>Next: AI Insights</span>
                        <ChevronRight size={12} />
                      </button>
                    </motion.div>
                  )}

                  {activeWatchScreen === 'insights' && (
                    <motion.div
                      key="watch-insights"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col justify-between text-left py-1"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                        <span className="text-[11px] font-black text-cyan-300 flex items-center gap-1">
                          <Sparkles size={12} />
                          Condition Analysis
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono">AI</span>
                      </div>

                      <div className="p-2 rounded-xl bg-blue-950/40 border border-blue-500/30 text-[10px] space-y-1">
                        <p className="font-bold text-white leading-tight">
                          {anyConditionWorsening
                            ? 'Worsening sensor trend detected — alerting assigned on-duty doctor & mentor.'
                            : 'Vitals stable against registered condition thresholds.'}
                        </p>
                        <p className={`text-[9px] ${anyConditionWorsening ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {conditionEvaluations[0]?.reason}
                        </p>
                        <p className="text-[9px] text-slate-300">Allergies: {patientProfile.allergies}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveWatchScreen('storage')}
                        className="w-full py-1.5 rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[10px] flex items-center justify-center gap-1 transition-all cursor-pointer"
                      >
                        <span>Check Offline Storage</span>
                        <ChevronRight size={12} />
                      </button>
                    </motion.div>
                  )}

                  {activeWatchScreen === 'storage' && (
                    <motion.div
                      key="watch-storage"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col justify-between text-center py-1"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-slate-800 text-left">
                        <span className="text-[11px] font-black text-cyan-300 flex items-center gap-1">
                          <Cpu size={12} />
                          Offline Storage
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono">7d</span>
                      </div>

                      <div className="my-auto space-y-1">
                        <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/40">
                          <CheckCircle2 size={22} />
                        </div>
                        <p className="text-xs font-black text-white">App Details &amp; Logs Cached</p>
                        <p className="text-sm font-black text-cyan-300 font-mono tabular-nums">{storedDataMB} MB</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveWatchScreen('ecg')}
                        className="w-full py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-[10px] font-black text-white flex items-center justify-center gap-1 transition-all cursor-pointer"
                      >
                        <span>View Live ECG</span>
                        <ChevronRight size={12} />
                      </button>
                    </motion.div>
                  )}

                  {activeWatchScreen === 'ecg' && (
                    <motion.div
                      key="watch-ecg"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col justify-between text-left py-1"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                        <span className="text-[11px] font-black text-cyan-300 flex items-center gap-1">
                          <Activity size={12} />
                          Live ECG
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono">Lead-I</span>
                      </div>

                      <div className="h-14 w-full bg-[#051126] rounded-xl border border-blue-500/30 p-1 flex items-center justify-center overflow-hidden">
                        <svg className="w-full h-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                          <path
                            d="M 0,15 L 20,15 L 25,6 L 30,24 L 35,2 L 40,28 L 45,15 L 65,15 L 70,6 L 75,24 L 80,2 L 85,28 L 90,15 L 100,15"
                            fill="none"
                            stroke="#00e5ff"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>

                      <div className="flex items-center justify-between text-[10px] px-1 font-bold">
                        <span className={anyConditionWorsening ? 'text-rose-400' : 'text-emerald-400'}>
                          {anyConditionWorsening ? 'Alert Triggered' : 'Normal Rhythm'}
                        </span>
                        <span className="text-white tabular-nums">{heartRate} bpm</span>
                      </div>

                      <button
                        type="button"
                        onClick={handleSaveEcgReport}
                        className="w-full py-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-[10px] font-black text-white flex items-center justify-center gap-1 transition-all cursor-pointer shadow-md"
                      >
                        <Download size={11} />
                        <span>Save Report</span>
                      </button>
                    </motion.div>
                  )}

                  {activeWatchScreen === 'sleep' && (
                    <motion.div
                      key="watch-sleep"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col justify-between text-left py-1"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                        <span className="text-[11px] font-black text-indigo-300 flex items-center gap-1">
                          <Moon size={12} />
                          Sleep &amp; Recovery
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono">06:45</span>
                      </div>

                      <div className="flex items-center justify-center gap-3 py-1">
                        <div className="w-12 h-12 rounded-full border-4 border-cyan-400 flex items-center justify-center text-center">
                          <span className="text-[10px] font-black text-white leading-none">7h 20m</span>
                        </div>
                        <div className="text-[9px] space-y-0.5">
                          <p className="text-cyan-300 font-bold">Deep: 2h 10m</p>
                          <p className="text-purple-300 font-bold">Light: 4h 30m</p>
                          <p className="text-pink-300 font-bold">REM: 0h 40m</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveWatchScreen('main')}
                        className="w-full py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-white flex items-center justify-center gap-1 transition-all cursor-pointer"
                      >
                        <span>Return to Watch Face</span>
                      </button>
                    </motion.div>
                  )}

                  {activeWatchScreen === 'sync' && (
                    <motion.div
                      key="watch-sync"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col justify-between text-center py-2"
                    >
                      <span className="text-[11px] font-black text-cyan-300 flex items-center justify-center gap-1">
                        <Bluetooth size={12} className="animate-spin" />
                        Syncing Sensor &amp; App Data...
                      </span>

                      <div className="w-10 h-10 rounded-2xl bg-blue-600/20 border border-blue-400/40 mx-auto flex items-center justify-center text-cyan-300">
                        <Heart size={20} className="animate-pulse" />
                      </div>

                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden p-0.5">
                        <motion.div
                          className="bg-gradient-to-r from-cyan-400 to-blue-500 h-full rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${syncProgress}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-mono text-cyan-400 font-black tabular-nums">{syncProgress}%</span>
                    </motion.div>
                  )}

                  {activeWatchScreen === 'ready' && (
                    <motion.div
                      key="watch-ready"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col justify-between text-center py-2"
                    >
                      <span className="text-[11px] font-black text-emerald-400 flex items-center justify-center gap-1">
                        <CheckCircle2 size={12} />
                        Telemetry Synced
                      </span>

                      <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 mx-auto flex items-center justify-center text-emerald-300 shadow-lg">
                        <FileText size={20} />
                      </div>

                      <p className="text-xs font-black text-white">Condition sensors verified</p>

                      <button
                        type="button"
                        onClick={() => {
                          if (onNavigate) onNavigate('records');
                          toast('Opening Clinical Records with synced watch telemetry', 'success');
                        }}
                        className="w-full py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-[10px] font-black text-white flex items-center justify-center gap-1 transition-all cursor-pointer shadow-md"
                      >
                        <span>View on App</span>
                      </button>
                    </motion.div>
                  )}
                </div>

                {/* Dot Switcher */}
                <div className="flex items-center justify-center gap-1.5 pb-1 z-10">
                  {(['main', 'conditions', 'overview', 'insights', 'storage', 'ecg', 'sleep'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setActiveWatchScreen(s)}
                      title={s}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        activeWatchScreen === s ? 'bg-cyan-400 w-3.5' : 'bg-slate-600 hover:bg-slate-400 w-1.5'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="absolute -bottom-8 w-44 h-12 bg-gradient-to-r from-slate-700 via-slate-800 to-slate-900 rounded-full border-t border-cyan-400/30 shadow-[0_15px_30px_rgba(0,0,0,0.8)] -z-10 flex items-center justify-center">
              <div className="w-36 h-8 rounded-full bg-cyan-500/10 border border-cyan-500/30 animate-pulse" />
            </div>
          </div>

          <p className="text-[10px] text-slate-400 font-medium text-center mt-10">
            Interactive Watch OS. Tap any module or dot to switch screens.
          </p>
        </div>

        {/* Center: App Condition Sensoring & Watch OS Modules */}
        <div className="lg:col-span-5 space-y-4">
          {/* App Details & Condition Sensoring Panel */}
          <div className="p-4 rounded-2xl bg-[#071329] border border-cyan-500/30 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Sparkles size={15} className="text-cyan-400" />
                  <span>App Details &amp; Condition Sensoring</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  {patientProfile.district} · Blood {patientProfile.bloodGroup} · Risk Tier {patientProfile.riskTier} ·{' '}
                  Allergies: {patientProfile.allergies}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadSyncedAppDetails()}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-cyan-300 cursor-pointer whitespace-nowrap"
              >
                Refresh App
              </button>
            </div>

            <div className="space-y-2">
              {conditionEvaluations.map((item) => (
                <div
                  key={item.condition}
                  onClick={() => setActiveWatchScreen('conditions')}
                  className={`p-3 rounded-xl border transition-colors cursor-pointer ${
                    item.status === 'WORSENING'
                      ? 'bg-rose-950/60 border-rose-500/60'
                      : item.status === 'WATCH'
                      ? 'bg-amber-950/40 border-amber-500/40'
                      : 'bg-black/40 border-slate-800 hover:border-cyan-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{item.condition}</span>
                    <span
                      className={`text-[10px] font-black uppercase tracking-wider ${
                        item.status === 'WORSENING'
                          ? 'text-rose-400'
                          : item.status === 'WATCH'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">{item.reason}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {item.monitoredSensors} · {item.thresholdRule}
                  </p>
                </div>
              ))}
            </div>

            {activeMeds.length > 0 && (
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-300">
                <span className="flex items-center gap-1.5 truncate">
                  <Pill size={13} className="text-cyan-400 shrink-0" />
                  <span className="truncate">
                    Active Rx: {activeMeds.map((m) => `${m.name} (${m.dosage})`).slice(0, 2).join(', ')}
                    {activeMeds.length > 2 ? ` +${activeMeds.length - 2}` : ''}
                  </span>
                </span>
                <span className="text-slate-400 shrink-0">{calories} kcal · {steps.toLocaleString()} steps</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Layers size={18} className="text-cyan-400" />
              <span>Watch OS Modules</span>
            </h3>
            <span className="text-xs font-bold text-cyan-400">Live Telemetry</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div
              onClick={() => setActiveWatchScreen('overview')}
              className={`p-3.5 rounded-2xl bg-[#071329] border transition-all cursor-pointer flex flex-col justify-between space-y-2 hover:border-cyan-400/80 ${
                activeWatchScreen === 'overview' ? 'border-cyan-400 shadow-md shadow-cyan-500/20' : 'border-blue-900/40'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-black">
                <span className="flex items-center gap-1 text-white">
                  <Heart size={12} className="text-purple-400 fill-purple-400" />
                  Health Overview
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between p-1.5 rounded-lg bg-black/40">
                  <span className="text-[10px] text-slate-300">Heart Rate</span>
                  <span className="text-[11px] font-black text-white tabular-nums">{heartRate} bpm</span>
                </div>
                <div className="flex items-center justify-between p-1.5 rounded-lg bg-black/40">
                  <span className="text-[10px] text-slate-300">Blood Oxygen</span>
                  <span className="text-[11px] font-black text-white tabular-nums">{spo2}%</span>
                </div>
                <div className="flex items-center justify-between p-1.5 rounded-lg bg-black/40">
                  <span className="text-[10px] text-slate-300">Body Temp</span>
                  <span className="text-[11px] font-black text-white tabular-nums">{temperature} °C</span>
                </div>
                <div className="flex items-center justify-between p-1.5 rounded-lg bg-black/40">
                  <span className="text-[10px] text-slate-300">BP · RR</span>
                  <span className="text-[11px] font-black text-white tabular-nums">{bloodPressure} · {respiratoryRate}</span>
                </div>
              </div>
            </div>

            <div
              onClick={() => setActiveWatchScreen('ecg')}
              className={`p-3.5 rounded-2xl bg-[#071329] border transition-all cursor-pointer flex flex-col justify-between space-y-2 hover:border-cyan-400/80 ${
                activeWatchScreen === 'ecg' ? 'border-cyan-400 shadow-md shadow-cyan-500/20' : 'border-blue-900/40'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-black">
                <span className="text-cyan-400 flex items-center gap-1">
                  <Activity size={12} />
                  Live ECG
                </span>
              </div>

              <div className="h-14 w-full bg-black/60 rounded-lg flex items-center justify-center px-1">
                <svg className="w-full h-full" viewBox="0 0 100 25" preserveAspectRatio="none">
                  <path d="M0,12 L30,12 L35,4 L40,20 L45,2 L50,22 L55,12 L100,12" fill="none" stroke="#00e5ff" strokeWidth="2" />
                </svg>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSaveEcgReport();
                }}
                className="w-full py-1 rounded-lg bg-blue-600/80 hover:bg-blue-600 text-[10px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download size={10} />
                <span>Save ECG</span>
              </button>
            </div>

            <div
              onClick={() => setActiveWatchScreen('storage')}
              className={`p-3.5 rounded-2xl bg-[#071329] border transition-all cursor-pointer flex flex-col justify-between space-y-2 hover:border-cyan-400/80 ${
                activeWatchScreen === 'storage' ? 'border-cyan-400 shadow-md shadow-cyan-500/20' : 'border-blue-900/40'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-black">
                <span className="flex items-center gap-1 text-white">
                  <Cpu size={12} className="text-cyan-400" />
                  Offline Cache
                </span>
              </div>

              <div className="text-center py-1 space-y-1">
                <p className="text-lg font-black text-cyan-300 font-mono tabular-nums">{storedDataMB} MB</p>
                <span className="text-[9px] text-slate-400">7-day encrypted watch buffer</span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveWatchScreen('sleep');
                }}
                className="w-full py-1 rounded-lg bg-indigo-600/80 hover:bg-indigo-600 text-[10px] font-bold text-white cursor-pointer"
              >
                Sleep Screen
              </button>
            </div>
          </div>
        </div>

        {/* Right: Private Alarm Escalation & Sync */}
        <div className="lg:col-span-3 space-y-5">
          <div className="p-5 rounded-3xl bg-gradient-to-br from-[#071633] via-[#051126] to-[#030914] border border-blue-500/30 shadow-xl space-y-3.5">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-cyan-400" />
              <h3 className="text-sm font-black text-white uppercase tracking-wider">
                Targeted Escalation
              </h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              When any registered condition sensor worsens, Doctorian privately rings{' '}
              <strong className="text-white">1 Random On-Duty Doctor</strong> ({onDutyDoctorCount} on shift) and your
              registered patient mentor (<strong className="text-white">{patientProfile.mentorName}</strong>) — never broadcasting to other users.
            </p>

            <div className="p-3 rounded-xl bg-black/40 border border-slate-800 space-y-1 text-xs">
              <p className="text-slate-400">
                Patient: <strong className="text-white">{patientProfile.patientName}</strong>
              </p>
              <p className="text-slate-400">
                Mentor: <strong className="text-white">{patientProfile.mentorName}</strong>
                {patientProfile.mentorPhone ? ` · ${patientProfile.mentorPhone}` : ''}
              </p>
              <p className="text-slate-400">
                Conditions:{' '}
                <strong className="text-cyan-300">
                  {patientProfile.conditions.length > 0 ? patientProfile.conditions.join(', ') : 'General Baseline'}
                </strong>
              </p>
            </div>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Edit Conditions &amp; Mentor
              </button>
            )}
          </div>

          <div className="p-5 rounded-3xl bg-gradient-to-br from-[#091b3b] via-[#06142c] to-[#020a17] border border-cyan-500/30 shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <Radio size={18} className="text-cyan-400 animate-pulse" />
              <h3 className="text-sm font-black text-white uppercase tracking-wider">
                Seamless App Sync
              </h3>
            </div>

            <p className="text-xs text-blue-200/90 leading-relaxed font-normal">
              Watch sensors continuously track heart rate, SpO2, temperature, blood pressure, and respiratory effort against your app record.
            </p>

            <button
              type="button"
              onClick={handleTriggerSync}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
            >
              <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
              <span>{connectionMode === 'near' ? 'Sync Telemetry to App' : 'Re-link & Sync Watch'}</span>
            </button>
          </div>
        </div>
      </div>

      <footer className="w-full rounded-2xl bg-[#061229] border border-blue-900/60 p-4 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-bold text-slate-300">
        <div className="flex flex-wrap items-center gap-4 text-[11px]">
          <span className="flex items-center gap-1.5 text-slate-300">
            <ShieldCheck size={14} className="text-cyan-400" />
            Private Doctor &amp; Mentor Routing
          </span>
          <span className="flex items-center gap-1.5 text-slate-300">
            <WifiOff size={14} className="text-emerald-400" />
            Offline Capable
          </span>
          <span className="flex items-center gap-1.5 text-slate-300">
            <Heart size={14} className="text-red-400 fill-red-400" />
            Condition-Aware Sensoring
          </span>
        </div>

        <p className="font-serif italic font-extrabold text-white text-xs sm:text-sm tracking-wide">
          Doctorian Smart Watch – <span className="text-cyan-300">Your Health, Always in Your Hands.</span>
        </p>
      </footer>
    </div>
  );
};

export default DoctorianSmartWatchOS;
