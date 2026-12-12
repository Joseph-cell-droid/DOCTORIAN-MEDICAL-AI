import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, User, Target, ChevronDown, MoreVertical, AlertTriangle, 
  Wifi, Battery, Heart, Activity, Thermometer, Wind, Bed, ShieldAlert, 
  Search, RefreshCw, X, Radio, Eye, Zap, Gauge, Stethoscope, CheckCircle2,
  BellRing, ShieldCheck, ArrowUpRight, Clock
} from 'lucide-react';
import { DoctorianLoader } from './DoctorianLoader';

export type PatientHealthStatus = 'STABLE' | 'IMPROVING' | 'ATTENTION' | 'WORSENING' | 'CRITICAL';

export interface PatientVitalsRecord {
  hr: number | null;
  nibpSystolic: number | null;
  nibpDiastolic: number | null;
  nibpMean: number | null;
  spo2: number | null;
  rr: number | null;
  bt: number | null;
  si: number | null;
}

export interface PatientVitalsDeltas {
  deltaHr?: number;
  deltaSpo2?: number;
  deltaTemp?: number;
  deltaSystolic?: number;
  deltaDiastolic?: number;
  deltaRr?: number;
}

export interface PatientTelemetryCard {
  id: string;
  secondaryId: string;
  name: string;
  bed: string;
  department: string;
  battery: number;
  timer: string;
  status: 'normal' | 'warning' | 'critical' | 'syncing';
  healthStatus: PatientHealthStatus;
  conditions: string[];
  deltas: PatientVitalsDeltas;
  conditionFindings?: string[];
  mentorName?: string;
  mentorPhone?: string;
  onDutyDoctorAlerted?: boolean;
  hipi: number | null;
  spi: number | null;
  vitals: PatientVitalsRecord;
  lastUpdatedAt: number;
}

interface PatientsDashboardViewProps {
  onSelectPatient?: (patientId: string) => void;
  vitals?: any;
  arduino?: any;
}

export const PatientsDashboardView: React.FC<PatientsDashboardViewProps> = ({
  onSelectPatient,
  vitals,
  arduino
}) => {
  const [patients, setPatients] = useState<PatientTelemetryCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDepartment, setSelectedDepartment] = useState<string>('All Departments');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [wsLatencyMs, setWsLatencyMs] = useState<number | null>(null);

  // Assign Patient Form State
  const [newPatientId, setNewPatientId] = useState('');
  const [newPatientSecId, setNewPatientSecId] = useState('');
  const [newPatientName, setNewPatientName] = useState('');
  const [newBed, setNewBed] = useState('L105A');
  const [newDept, setNewDept] = useState('ICU Ward 2');
  const [newConditions, setNewConditions] = useState('Hypertension, Asthma');
  const [newMentorName, setNewMentorName] = useState('Registered Patient Mentor');

  const wsRef = useRef<WebSocket | null>(null);

  // Helper to map API summary to Card
  const mapApiPatientToCard = (p: any, idx: number): PatientTelemetryCard => {
    const hr = p.vitals?.heartRate ?? null;
    const sys = p.vitals?.systolicBP ?? null;
    const dia = p.vitals?.diastolicBP ?? null;
    const mean = sys && dia ? Math.round((sys + 2 * dia) / 3) : null;
    const spo2 = p.vitals?.spo2 ?? null;
    const rr = p.vitals?.respiratoryRate ?? null;
    const bt = p.vitals?.temperature ?? null;
    const si = hr && sys && sys > 0 ? Math.round((hr / sys) * 10) / 10 : null;

    const healthStatus: PatientHealthStatus = p.healthStatus || 'STABLE';
    const isWorsening = p.worseningReport?.isWorsening || healthStatus === 'WORSENING' || healthStatus === 'CRITICAL';
    const isAttention = healthStatus === 'ATTENTION';

    let cardStatus: 'normal' | 'warning' | 'critical' | 'syncing' = 'normal';
    if (healthStatus === 'CRITICAL') cardStatus = 'critical';
    else if (healthStatus === 'WORSENING' || isAttention) cardStatus = 'warning';

    const conditions = Array.isArray(p.registeredConditions)
      ? p.registeredConditions
      : typeof p.registeredConditions === 'string'
      ? p.registeredConditions.split(',').map((c: string) => c.trim()).filter(Boolean)
      : ['Hypertension'];

    return {
      id: p.patientId || `PT-${idx + 1}`,
      secondaryId: p.mrn || `MRN-${1000 + idx}`,
      name: p.patientName || `Patient ${idx + 1}`,
      bed: p.bed || `Bed L${101 + idx}`,
      department: p.district ? `District: ${p.district}` : 'ICU Ward 2',
      battery: p.battery_pct ?? (92 - (idx % 15)),
      timer: '00:01',
      status: cardStatus,
      healthStatus,
      conditions,
      deltas: p.deltas || {},
      conditionFindings: p.worseningReport?.conditionFindings || [],
      mentorName: p.mentorName || 'Registered Patient Mentor',
      mentorPhone: p.mentorPhone || '',
      onDutyDoctorAlerted: Boolean(p.worseningReport?.requiresEscalation || isWorsening),
      hipi: isWorsening ? 88 : isAttention ? 54 : 14,
      spi: isWorsening ? 72 : isAttention ? 42 : 8,
      vitals: {
        hr,
        nibpSystolic: sys,
        nibpDiastolic: dia,
        nibpMean: mean,
        spo2,
        rr,
        bt,
        si
      },
      lastUpdatedAt: p.lastUpdatedAt || Date.now()
    };
  };

  // 1. Initial Load & Periodic Sync from /api/device/vitals/patients
  const fetchPatientList = async () => {
    try {
      const res = await fetch('/api/device/vitals/patients');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.patients)) {
        const mapped = data.patients.map(mapApiPatientToCard);
        setPatients(mapped);
      }
    } catch (err) {
      console.warn('[PatientsDashboard] Could not fetch live patients:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPatientList();
    const interval = setInterval(fetchPatientList, 6000);
    return () => clearInterval(interval);
  }, []);

  // 2. Sub-second WebSocket stream from /api/device/vitals
  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimeout: any = null;

    const connectWs = () => {
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}/api/device/vitals`;
        ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!active) return;
          setWsConnected(true);
        };

        ws.onmessage = (event) => {
          if (!active) return;
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'vitals_update' && data.packet) {
              const p = data.packet;
              if (typeof data.server_time === 'number' && typeof p.timestamp === 'number') {
                const latency = Math.max(1, data.server_time - p.timestamp);
                setWsLatencyMs(latency);
              }

              setPatients((prev) => {
                const targetId = p.patient_id;
                const targetName = p.patient_name;
                const idx = prev.findIndex(item => item.id === targetId || item.name === targetName);

                const sys = p.vitals?.systolicBP ?? p.systolic_bp;
                const dia = p.vitals?.diastolicBP ?? p.diastolic_bp;
                const hr = p.vitals?.heartRate ?? p.heart_rate;
                const spo2 = p.vitals?.spo2 ?? p.spo2;
                const bt = p.vitals?.temperature ?? p.temperature;
                const rr = p.vitals?.respiratoryRate ?? p.respiratory_rate;
                const healthStatus: PatientHealthStatus = p.healthStatus || p.worseningReport?.healthStatus || 'STABLE';
                const isWorsening = p.worseningReport?.isWorsening || healthStatus === 'WORSENING' || healthStatus === 'CRITICAL';

                const cardStatus: 'normal' | 'warning' | 'critical' | 'syncing' =
                  healthStatus === 'CRITICAL' ? 'critical' : isWorsening ? 'warning' : 'normal';

                if (idx !== -1) {
                  const updated = [...prev];
                  const existing = updated[idx];
                  updated[idx] = {
                    ...existing,
                    status: cardStatus,
                    healthStatus,
                    battery: p.battery_pct ?? existing.battery,
                    deltas: p.deltas || p.worseningReport?.deltas || existing.deltas,
                    conditionFindings: p.worseningReport?.conditionFindings || existing.conditionFindings,
                    onDutyDoctorAlerted: Boolean(p.worseningReport?.requiresEscalation || isWorsening),
                    vitals: {
                      hr: hr ?? existing.vitals.hr,
                      nibpSystolic: sys ?? existing.vitals.nibpSystolic,
                      nibpDiastolic: dia ?? existing.vitals.nibpDiastolic,
                      nibpMean: sys && dia ? Math.round((sys + 2 * dia) / 3) : existing.vitals.nibpMean,
                      spo2: spo2 ?? existing.vitals.spo2,
                      rr: rr ?? existing.vitals.rr,
                      bt: bt ?? existing.vitals.bt,
                      si: hr && sys && sys > 0 ? Math.round((hr / sys) * 10) / 10 : existing.vitals.si
                    },
                    lastUpdatedAt: Date.now()
                  };
                  return updated;
                } else if (p.patient_name) {
                  // Prepend newly streaming watch patient
                  const newCard: PatientTelemetryCard = {
                    id: targetId || `WATCH-${Date.now()}`,
                    secondaryId: 'WATCH-TELEMETRY',
                    name: targetName,
                    bed: 'Wearable Node',
                    department: 'Live Watch Stream',
                    battery: p.battery_pct ?? 94,
                    timer: '00:00',
                    status: cardStatus,
                    healthStatus,
                    conditions: p.chronic_conditions || ['Monitored Vitals'],
                    deltas: p.deltas || {},
                    conditionFindings: p.worseningReport?.conditionFindings || [],
                    mentorName: 'Assigned Clinical Mentor',
                    onDutyDoctorAlerted: isWorsening,
                    hipi: isWorsening ? 85 : 12,
                    spi: isWorsening ? 68 : 8,
                    vitals: {
                      hr: hr ?? null,
                      nibpSystolic: sys ?? 120,
                      nibpDiastolic: dia ?? 80,
                      nibpMean: sys && dia ? Math.round((sys + 2 * dia) / 3) : 93,
                      spo2: spo2 ?? 98,
                      rr: rr ?? 16,
                      bt: bt ?? 36.6,
                      si: hr && sys ? Math.round((hr / sys) * 10) / 10 : 1.0
                    },
                    lastUpdatedAt: Date.now()
                  };
                  return [newCard, ...prev];
                }
                return prev;
              });
            } else if (data.type === 'vitals_snapshot' && Array.isArray(data.patients)) {
              setPatients(data.patients.map(mapApiPatientToCard));
            }
          } catch {
            // ignore non-json
          }
        };

        ws.onclose = () => {
          if (!active) return;
          setWsConnected(false);
          reconnectTimeout = setTimeout(connectWs, 3000);
        };

        ws.onerror = () => {
          if (!active) return;
          setWsConnected(false);
        };
      } catch {
        setWsConnected(false);
      }
    };

    connectWs();

    return () => {
      active = false;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (ws) ws.close();
    };
  }, []);

  // Filtered list
  const filteredPatients = useMemo(() => {
    return patients.filter((pt) => {
      const matchesDept = selectedDepartment === 'All Departments' || 
        pt.department.toLowerCase().includes(selectedDepartment.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || 
        (statusFilter === 'critical' && pt.healthStatus === 'CRITICAL') ||
        (statusFilter === 'worsening' && (pt.healthStatus === 'WORSENING' || pt.healthStatus === 'CRITICAL')) ||
        (statusFilter === 'attention' && pt.healthStatus === 'ATTENTION') ||
        (statusFilter === 'stable' && pt.healthStatus === 'STABLE');

      const matchesSearch = !searchQuery.trim() ||
        pt.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pt.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pt.secondaryId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pt.conditions.some(c => c.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesDept && matchesStatus && matchesSearch;
    });
  }, [patients, selectedDepartment, statusFilter, searchQuery]);

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    const generatedId = newPatientId.trim() || `PT-${Math.floor(10000000 + Math.random() * 90000000)}`;
    const generatedSecId = newPatientSecId.trim() || `MRN-${Math.floor(100000 + Math.random() * 900000)}`;
    const condList = newConditions.split(',').map(s => s.trim()).filter(Boolean);

    const newCard: PatientTelemetryCard = {
      id: generatedId,
      secondaryId: generatedSecId,
      name: newPatientName.trim() || `Patient ${generatedId.slice(-4)}`,
      bed: newBed,
      department: newDept,
      battery: 98,
      timer: "00:01",
      status: "normal",
      healthStatus: "STABLE",
      conditions: condList.length > 0 ? condList : ['Hypertension'],
      deltas: {},
      mentorName: newMentorName.trim() || 'Registered Patient Mentor',
      onDutyDoctorAlerted: false,
      hipi: 12,
      spi: 6,
      vitals: {
        hr: 76,
        nibpSystolic: 120,
        nibpDiastolic: 80,
        nibpMean: 93,
        spo2: 99,
        rr: 15,
        bt: 36.6,
        si: 0.63
      },
      lastUpdatedAt: Date.now()
    };

    setPatients([newCard, ...patients]);
    setIsAssignModalOpen(false);
    setNewPatientId('');
    setNewPatientSecId('');
    setNewPatientName('');

    // Persist to server if available
    try {
      await fetch('/api/device/vitals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: generatedId,
          patient_name: newCard.name,
          device_id: `WATCH-${generatedId.slice(-4)}`,
          chronic_conditions: newCard.conditions,
          heart_rate: newCard.vitals.hr,
          spo2: newCard.vitals.spo2,
          temperature: newCard.vitals.bt,
          systolic_bp: newCard.vitals.nibpSystolic,
          diastolic_bp: newCard.vitals.nibpDiastolic,
          respiratory_rate: newCard.vitals.rr,
          battery_pct: newCard.battery
        })
      });
    } catch {
      // Keep optimistic local update
    }
  };

  return (
    <div className="w-full bg-slate-900/95 rounded-3xl border border-slate-800 p-4 sm:p-6 lg:p-7 shadow-2xl text-slate-100 font-sans space-y-6">
      {/* Top Header Bar */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
            <Users size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Patients Clinical Dashboard
              </h2>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                wsConnected 
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' 
                  : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
                {wsConnected ? `Telemetry Live ${wsLatencyMs ? `(${wsLatencyMs}ms)` : ''}` : 'Connecting Stream'}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              Live multi-patient smartwatch status, condition-specific sensor deltas & private escalation
            </p>
          </div>
        </div>

        {/* Action Controls & Filters */}
        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Search bar */}
          <div className="relative shrink-0 flex-1 sm:flex-initial">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient, ID, or condition..."
              className="bg-slate-800/90 text-slate-200 border border-slate-700/80 pl-8 pr-3 py-2 rounded-xl text-xs font-medium placeholder-slate-400 focus:outline-none focus:border-blue-500 w-full sm:w-56"
            />
          </div>

          {/* Status Filter */}
          <div className="relative shrink-0">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="appearance-none bg-slate-800/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 px-3.5 py-2 pr-8 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all">Status: All Patients</option>
              <option value="critical">Critical Only</option>
              <option value="worsening">Worsening / Urgent</option>
              <option value="attention">Attention / Watch</option>
              <option value="stable">Stable</option>
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>

          {/* Department Filter */}
          <div className="relative shrink-0">
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="appearance-none bg-slate-800/90 hover:bg-slate-800 text-slate-200 border border-slate-700/80 px-3.5 py-2 pr-8 rounded-xl text-xs font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="All Departments">Dept: All</option>
              <option value="ICU Ward 2">ICU Ward 2</option>
              <option value="Cardiology">Cardiology</option>
              <option value="Neurology">Neurology</option>
              <option value="Emergency Care">Emergency Care</option>
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>

          {/* Assign Patient Button */}
          <button
            type="button"
            onClick={() => setIsAssignModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ml-auto sm:ml-0"
          >
            <Target size={14} />
            <span>Assign Patient</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center space-y-3">
          <DoctorianLoader size={24} label="Synchronizing Ward Telemetry" />
          <p className="text-xs text-slate-400 font-medium">Connecting to wearable transponder matrix...</p>
        </div>
      ) : filteredPatients.length === 0 ? (
        <div className="py-14 text-center space-y-3 bg-slate-950/40 rounded-2xl border border-slate-800/80 p-8">
          <Users size={32} className="mx-auto text-slate-600" />
          <h3 className="text-sm font-bold text-slate-300">No Patient Records Matched</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {searchQuery ? 'Adjust your search terms or filter settings.' : 'Assign a new patient to begin streaming live smartwatch telemetry.'}
          </p>
          <button
            type="button"
            onClick={() => setIsAssignModalOpen(true)}
            className="mt-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
          >
            Assign First Patient
          </button>
        </div>
      ) : (
        /* Multi-Patient Telemetry Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredPatients.map((card, cardIdx) => {
            const isCritical = card.healthStatus === 'CRITICAL';
            const isWorsening = card.healthStatus === 'WORSENING';
            const isAttention = card.healthStatus === 'ATTENTION';
            const isImproving = card.healthStatus === 'IMPROVING';

            const statusBg = isCritical
              ? 'bg-rose-950/40 border-rose-500/80 shadow-[0_0_24px_rgba(244,63,94,0.18)]'
              : isWorsening
              ? 'bg-amber-950/30 border-amber-500/70 shadow-[0_0_18px_rgba(245,158,11,0.14)]'
              : isAttention
              ? 'bg-slate-900 border-amber-500/40'
              : isImproving
              ? 'bg-slate-900 border-teal-500/40'
              : 'bg-slate-900 border-slate-800 hover:border-slate-700';

            const statusBadgeColor = isCritical
              ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
              : isWorsening
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              : isAttention
              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              : isImproving
              ? 'bg-teal-500/15 text-teal-300 border-teal-500/30'
              : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';

            return (
              <motion.div
                key={`pt-card-${card.id}-${cardIdx}`}
                layout
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={() => {
                  setSelectedCardId(card.id);
                  if (onSelectPatient) onSelectPatient(card.id);
                }}
                className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between space-y-3.5 ${statusBg}`}
              >
                {/* Header Row: ID, Name, Battery & Health Status Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">
                        <User size={13} />
                      </div>
                      <span className="text-sm font-black text-white tracking-wide">{card.name}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5 pl-8">
                      <span>{card.id}</span>
                      <span>·</span>
                      <span>{card.secondaryId}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border flex items-center gap-1 ${statusBadgeColor}`}>
                      {(isCritical || isWorsening) && <AlertTriangle size={11} />}
                      {card.healthStatus}
                    </span>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
                      <Battery size={11} className={card.battery < 20 ? 'text-rose-400' : 'text-slate-400'} />
                      <span>{card.battery}%</span>
                      <span>·</span>
                      <Wifi size={11} className="text-blue-400" />
                    </div>
                  </div>
                </div>

                {/* Registered Conditions & Live Deltas Bar */}
                <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="text-slate-400 uppercase tracking-wider">Registered Health Conditions</span>
                    <span className="text-slate-500 font-mono text-[9px]">Sensor Baseline</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {card.conditions.map((cond, cIdx) => (
                      <span key={cIdx} className="px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 text-[10px] font-medium border border-slate-700/60">
                        {cond}
                      </span>
                    ))}
                  </div>

                  {/* Physiological Change Deltas */}
                  {(card.deltas.deltaHr !== undefined || card.deltas.deltaSpo2 !== undefined || card.deltas.deltaTemp !== undefined) && (
                    <div className="pt-1.5 border-t border-slate-800/60 flex items-center gap-3 text-[10px] font-mono font-bold">
                      {card.deltas.deltaHr !== undefined && (
                        <span className={card.deltas.deltaHr > 0 ? 'text-amber-400' : 'text-slate-400'}>
                          ΔHR: {card.deltas.deltaHr > 0 ? `+${card.deltas.deltaHr}` : card.deltas.deltaHr} bpm
                        </span>
                      )}
                      {card.deltas.deltaSpo2 !== undefined && (
                        <span className={card.deltas.deltaSpo2 < 0 ? 'text-rose-400' : 'text-slate-400'}>
                          ΔSpO2: {card.deltas.deltaSpo2 > 0 ? `+${card.deltas.deltaSpo2}` : card.deltas.deltaSpo2}%
                        </span>
                      )}
                      {card.deltas.deltaTemp !== undefined && (
                        <span className={card.deltas.deltaTemp > 0 ? 'text-amber-400' : 'text-slate-400'}>
                          ΔBT: {card.deltas.deltaTemp > 0 ? `+${card.deltas.deltaTemp}` : card.deltas.deltaTemp}°C
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Vitals Telemetry Grid inside Card */}
                <div className="grid grid-cols-3 gap-2 bg-slate-950/60 p-3 rounded-xl border border-slate-800/70">
                  {/* Column 1: HR & RR */}
                  <div className="space-y-1.5">
                    <div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
                        <Heart size={11} className="text-indigo-400" /> HR
                      </div>
                      <div className="text-base font-black text-white tabular-nums flex items-baseline gap-1">
                        {card.vitals.hr ?? '--'} <span className="text-[9px] font-normal text-slate-400">bpm</span>
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-sky-400 uppercase tracking-wider">
                        <Wind size={11} className="text-sky-400" /> RR
                      </div>
                      <div className="text-sm font-black text-white tabular-nums flex items-baseline gap-1">
                        {card.vitals.rr ?? '--'} <span className="text-[9px] font-normal text-slate-400">brpm</span>
                      </div>
                    </div>
                  </div>

                  {/* Column 2: NIBP & BT */}
                  <div className="space-y-1.5">
                    <div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-rose-400 uppercase tracking-wider">
                        <Activity size={11} className="text-rose-400" /> NIBP
                      </div>
                      <div className="text-base font-black text-white tabular-nums leading-none">
                        {card.vitals.nibpSystolic && card.vitals.nibpDiastolic ? `${card.vitals.nibpSystolic}/${card.vitals.nibpDiastolic}` : '--/--'}
                      </div>
                      <div className="text-[9px] font-medium text-slate-400 mt-0.5 tabular-nums">
                        ({card.vitals.nibpMean ?? '--'}) mmHg
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                        <Thermometer size={11} className="text-amber-400" /> BT
                      </div>
                      <div className="text-sm font-black text-white tabular-nums flex items-baseline gap-1">
                        {card.vitals.bt ? card.vitals.bt.toFixed(1) : '--.-'} <span className="text-[9px] font-normal text-slate-400">°C</span>
                      </div>
                    </div>
                  </div>

                  {/* Column 3: SpO2 & SI */}
                  <div className="space-y-1.5">
                    <div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-teal-400 uppercase tracking-wider">
                        <Gauge size={11} className="text-teal-400" /> SpO2
                      </div>
                      <div className="text-base font-black text-white tabular-nums flex items-baseline gap-1">
                        {card.vitals.spo2 ?? '--'} <span className="text-[9px] font-normal text-slate-400">%</span>
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1 text-[10px] font-bold text-purple-400 uppercase tracking-wider">
                        <Zap size={11} className="text-purple-400" /> SI
                      </div>
                      <div className="text-sm font-black text-white tabular-nums">
                        {card.vitals.si ? card.vitals.si.toFixed(2) : '--.-'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Targeted Mentor & Doctor Escalation Notice */}
                {(isCritical || isWorsening || card.onDutyDoctorAlerted) && (
                  <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-[10px]">
                    <div className="flex items-center gap-1.5 text-rose-300 font-bold">
                      <BellRing size={12} className="text-rose-400 animate-bounce" />
                      <span>Private Escalation Active</span>
                    </div>
                    <span className="text-slate-300 font-medium">
                      On-Duty Doctor & {card.mentorName ? card.mentorName.split(' ')[0] : 'Mentor'} Notified
                    </span>
                  </div>
                )}

                {/* Footer Row: Bed Location & View Action */}
                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-800">
                  <div className="flex items-center gap-1.5 text-slate-300 font-bold text-xs">
                    <Bed size={14} className="text-blue-400" />
                    <span>{card.bed}</span>
                    <span className="text-[10px] text-slate-500 font-normal">| {card.department}</span>
                  </div>

                  <span className="text-[11px] font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1">
                    Select Patient <ArrowUpRight size={13} />
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Assign Patient Modal */}
      <AnimatePresence>
        {isAssignModalOpen && (
          <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 text-slate-100"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Target size={18} className="text-blue-400" />
                  <h3 className="text-base font-black text-white uppercase tracking-wide">Assign Patient to Telemetry</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreatePatient} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Patient Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Grace Namubiru"
                    value={newPatientName}
                    onChange={(e) => setNewPatientName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Patient Primary ID</label>
                    <input
                      type="text"
                      placeholder="e.g. PT-85903055"
                      value={newPatientId}
                      onChange={(e) => setNewPatientId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Secondary MRN</label>
                    <input
                      type="text"
                      placeholder="e.g. MRN-1464599"
                      value={newPatientSecId}
                      onChange={(e) => setNewPatientSecId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Registered Conditions (comma-separated)</label>
                  <input
                    type="text"
                    placeholder="e.g. Hypertension, Asthma, Type 2 Diabetes"
                    value={newConditions}
                    onChange={(e) => setNewConditions(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Department</label>
                    <select
                      value={newDept}
                      onChange={(e) => setNewDept(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="ICU Ward 2">ICU Ward 2</option>
                      <option value="Cardiology">Cardiology</option>
                      <option value="Neurology">Neurology</option>
                      <option value="Emergency Care">Emergency Care</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 font-bold mb-1">Bed Assignment</label>
                    <input
                      type="text"
                      placeholder="e.g. L210C"
                      value={newBed}
                      onChange={(e) => setNewBed(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Assigned Patient Mentor</label>
                  <input
                    type="text"
                    placeholder="e.g. Dr. Sarah K. (Mentor)"
                    value={newMentorName}
                    onChange={(e) => setNewMentorName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAssignModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold uppercase tracking-wider"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-wider shadow-lg"
                  >
                    Assign & Stream
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
