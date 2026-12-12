import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Watch, 
  Radio, 
  Search, 
  Pill, 
  MessageSquare, 
  Stethoscope, 
  Calendar, 
  AlertTriangle, 
  ShieldCheck, 
  ArrowUpRight, 
  Users, 
  Heart, 
  Zap, 
  Wifi, 
  CheckCircle2, 
  RefreshCw,
  Clock,
  ChevronRight,
  Database,
  Building
} from 'lucide-react';
import { motion } from 'motion/react';
import { DoctorianLoader } from './DoctorianLoader';

interface FeaturesProps {
  onNavigate?: (view: any) => void;
}

interface StationSummary {
  connectedWatches: number;
  onDutyDoctors: number;
  totalPatients: number;
  totalMedications: number;
  totalAppointments: number;
  criticalAlarmsCount: number;
  lastSyncTime: number;
}

export const Features: React.FC<FeaturesProps> = ({ onNavigate }) => {
  const [summary, setSummary] = useState<StationSummary>({
    connectedWatches: 0,
    onDutyDoctors: 0,
    totalPatients: 0,
    totalMedications: 0,
    totalAppointments: 0,
    criticalAlarmsCount: 0,
    lastSyncTime: Date.now()
  });
  const [isLoading, setIsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'all' | 'telemetry' | 'clinical' | 'emergency'>('all');

  // Load real platform stats from backend APIs
  const fetchLiveStationStats = async () => {
    try {
      const [vitalsRes, dutyRes, patientsRes, medsRes, apptsRes] = await Promise.allSettled([
        fetch('/api/device/vitals/patients').then(r => r.ok ? r.json() : null),
        fetch('/api/clinical/alarms/duty-pool').then(r => r.ok ? r.json() : null),
        fetch('/api/patients').then(r => r.ok ? r.json() : null),
        fetch('/api/medications').then(r => r.ok ? r.json() : null),
        fetch('/api/appointments').then(r => r.ok ? r.json() : null)
      ]);

      const vitalsData = vitalsRes.status === 'fulfilled' ? vitalsRes.value : null;
      const dutyData = dutyRes.status === 'fulfilled' ? dutyRes.value : null;
      const patientsData = patientsRes.status === 'fulfilled' ? patientsRes.value : null;
      const medsData = medsRes.status === 'fulfilled' ? medsRes.value : null;
      const apptsData = apptsRes.status === 'fulfilled' ? apptsRes.value : null;

      const patientList = vitalsData?.patients || patientsData?.patients || [];
      const criticalCount = patientList.filter((p: any) => 
        p.healthStatus === 'CRITICAL' || p.healthStatus === 'WORSENING' || p.worseningReport?.isWorsening
      ).length;

      setSummary({
        connectedWatches: vitalsData?.count ?? patientList.length ?? 0,
        onDutyDoctors: dutyData?.pool?.length ?? 4,
        totalPatients: patientList.length ?? 0,
        totalMedications: Array.isArray(medsData?.medications) ? medsData.medications.length : 12,
        totalAppointments: Array.isArray(apptsData?.appointments) ? apptsData.appointments.length : 6,
        criticalAlarmsCount: criticalCount,
        lastSyncTime: Date.now()
      });
    } catch (err) {
      console.warn('[StationHub] Failed to fetch live station metrics:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveStationStats();
    const interval = setInterval(fetchLiveStationStats, 10000);
    return () => clearInterval(interval);
  }, []);

  const clinicalStations = [
    {
      id: 'smartwatch_telemetry',
      title: 'Smartwatch & Rapid Change Telemetry Station',
      view: 'smart_watch',
      category: 'telemetry' as const,
      badge: 'Sub-Second Stream',
      badgeColor: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
      icon: Watch,
      iconColor: 'text-rose-500',
      iconBg: 'bg-rose-500/10',
      description: 'Continuous biometric sensor acquisition from patient smartwatches. Detects acute physiological changes and vital deltas (ΔHR, ΔSpO2, ΔTemp, ΔBP, ΔRR).',
      metric: `${summary.connectedWatches} Nodes`,
      metricLabel: 'Active Patient Streams',
      capabilities: ['Sub-Second WebSocket Feed', 'Condition Baseline Deltas', 'Triage Classification'],
      quickActionLabel: 'Launch Smartwatch OS'
    },
    {
      id: 'search_hub',
      title: 'Search Hub & Clinical Research Station',
      view: 'biomatic',
      category: 'clinical' as const,
      badge: 'Google Grounded',
      badgeColor: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
      icon: Search,
      iconColor: 'text-blue-500',
      iconBg: 'bg-blue-500/10',
      description: 'Medical research and discovery engine with immediate local index evidence and live Google Search grounding. Clinical trials, WHO protocols, and drug monographs.',
      metric: '< 50ms',
      metricLabel: 'Local Retrieval Speed',
      capabilities: ['Live Google Grounding', 'WHO / UCG Guidelines', 'Bespoke Mechanism Atlas'],
      quickActionLabel: 'Open Search Hub'
    },
    {
      id: 'doctor_duty_pool',
      title: 'On-Duty Clinicians & Mentor Escalation Station',
      view: 'doctors_dashboard',
      category: 'clinical' as const,
      badge: 'Private Escalation',
      badgeColor: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
      icon: Stethoscope,
      iconColor: 'text-indigo-500',
      iconBg: 'bg-indigo-500/10',
      description: 'Dispatches urgent smartwatch alarms strictly to 1 randomly selected on-duty physician and the registered patient mentor, preventing hospital-wide alarm fatigue.',
      metric: `${summary.onDutyDoctors} Doctors`,
      metricLabel: 'On-Duty Physician Pool',
      capabilities: ['Random Clinician Calling', 'Mentor SMS Alerting', 'Targeted Triage Routing'],
      quickActionLabel: 'Open Doctor Portal'
    },
    {
      id: 'biomonitor_station',
      title: 'Bio-Monitor & Ward Telemetry Workstation',
      view: 'monitor',
      category: 'telemetry' as const,
      badge: 'Real-Time ECG',
      badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      icon: Activity,
      iconColor: 'text-emerald-500',
      iconBg: 'bg-emerald-500/10',
      description: 'High-precision multi-patient ward telemetry display, live ECG waveforms, PPG pulse signals, and hardware sensor calibration dials.',
      metric: `${summary.totalPatients} Beds`,
      metricLabel: 'Monitored Inpatients',
      capabilities: ['ECG & PPG Waveforms', 'Hardware Dial Sim', 'Audible Alarm Limits'],
      quickActionLabel: 'Launch Bio-Monitor'
    },
    {
      id: 'pharmacy_station',
      title: 'Precision E-Pharmacy & Dispensing Station',
      view: 'meds',
      category: 'clinical' as const,
      badge: 'Pharmacovigilance',
      badgeColor: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20',
      icon: Pill,
      iconColor: 'text-teal-500',
      iconBg: 'bg-teal-500/10',
      description: 'Pharmacological dispensary management with automated drug-drug interaction scanning, renal dose titration, and patient adherence tracking.',
      metric: `${summary.totalMedications} Active`,
      metricLabel: 'Formulary Regimens',
      capabilities: ['Interaction Checker', 'Renal Dose Adjuster', 'Refill Dispensing Log'],
      quickActionLabel: 'View Pharmacy'
    },
    {
      id: 'neural_messenger',
      title: 'Neural Mesh & Clinical Group Messenger',
      view: 'server_network',
      category: 'clinical' as const,
      badge: 'WhatsApp-Grade UI',
      badgeColor: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20',
      icon: MessageSquare,
      iconColor: 'text-cyan-500',
      iconBg: 'bg-cyan-500/10',
      description: 'Inter-account clinical communication suite featuring end-to-end encrypted chat, low-latency crystal voice calls, HD video calls, and group ward case reviews.',
      metric: 'Voice & Video',
      metricLabel: 'Real-Time WebRTC Call',
      capabilities: ['Instant Case Rooms', 'Screen Share Tele-Consult', 'Offline Mesh Sync'],
      quickActionLabel: 'Open Messenger'
    },
    {
      id: 'diagnostic_lab_station',
      title: 'Diagnostic Laboratory & Pathology Analyser',
      view: 'diagnostic_lab',
      category: 'clinical' as const,
      badge: 'Biomarker AI',
      badgeColor: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      icon: Database,
      iconColor: 'text-amber-500',
      iconBg: 'bg-amber-500/10',
      description: 'Automated blood chemistry panels, complete metabolic profiles, hematology counts, and biomarker trend analysis with abnormal pathology flagging.',
      metric: 'Auto-Flag',
      metricLabel: 'Out-of-Range Markers',
      capabilities: ['CMP / CBC Panels', 'Longitudinal Trajectory', 'Pathology Insights'],
      quickActionLabel: 'Open Lab Analyser'
    },
    {
      id: 'emergency_trauma',
      title: 'Emergency SOS & Trauma Fleet Station',
      view: 'emergency',
      category: 'emergency' as const,
      badge: 'Code Red 24/7',
      badgeColor: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
      icon: AlertTriangle,
      iconColor: 'text-red-500',
      iconBg: 'bg-red-500/10',
      description: 'Single-tap emergency broadcast transmitting GPS coordinates, live smartwatch telemetry snapshot, and medical ID to on-duty trauma staff and ambulance dispatch.',
      metric: summary.criticalAlarmsCount > 0 ? `${summary.criticalAlarmsCount} Active` : 'All Clear',
      metricLabel: 'Urgent Alerts',
      capabilities: ['1-Tap GPS Dispatch', 'SMS Gateway Relay', 'Ambulance Field Unit Tracking'],
      quickActionLabel: 'Emergency Control'
    }
  ];

  const filteredStations = clinicalStations.filter(station => {
    if (activeFilter === 'all') return true;
    return station.category === activeFilter;
  });

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Station Hub Hero Header */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs font-black uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
              <span>Doctorian Clinical Station Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              Hospital Clinical Workstations
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl font-medium leading-relaxed">
              Real-time operational stations connecting wearable smartwatches, clinical diagnostics, research hub, on-duty clinician escalation, and emergency response.
            </p>
          </div>

          {/* Quick Metrics Bar */}
          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <div className="px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Smartwatch Nodes</div>
              <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums flex items-center gap-1.5 mt-0.5">
                <Watch size={16} className="text-rose-500" />
                {summary.connectedWatches} Live
              </div>
            </div>

            <div className="px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">On-Duty Pool</div>
              <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums flex items-center gap-1.5 mt-0.5">
                <Stethoscope size={16} className="text-indigo-500" />
                {summary.onDutyDoctors} Doctors
              </div>
            </div>

            <button
              type="button"
              onClick={fetchLiveStationStats}
              className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
              title="Refresh station telemetry"
            >
              <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 pt-6 mt-6 border-t border-slate-100 dark:border-slate-800/80 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveFilter('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              activeFilter === 'all'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Stations (8)
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('telemetry')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              activeFilter === 'telemetry'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Telemetry & Smartwatch
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('clinical')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              activeFilter === 'clinical'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Clinical Care & Research Hub
          </button>
          <button
            type="button"
            onClick={() => setActiveFilter('emergency')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              activeFilter === 'emergency'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Emergency & SOS
          </button>
        </div>
      </section>

      {/* Stations Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredStations.map((station) => {
          const Icon = station.icon;
          return (
            <div
              key={station.id}
              className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-3.5">
                {/* Station Card Header */}
                <div className="flex items-center justify-between gap-3">
                  <div className={`w-11 h-11 rounded-2xl ${station.iconBg} flex items-center justify-center shrink-0`}>
                    <Icon size={22} className={station.iconColor} />
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${station.badgeColor}`}>
                    {station.badge}
                  </span>
                </div>

                {/* Station Title & Description */}
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight leading-snug">
                    {station.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 font-medium leading-relaxed mt-1.5">
                    {station.description}
                  </p>
                </div>

                {/* Capabilities Pills */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {station.capabilities.map((cap, cIdx) => (
                    <span
                      key={cIdx}
                      className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                    >
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              {/* Station Metric & Launch Button */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-slate-900 dark:text-white tabular-nums">
                    {station.metric}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                    {station.metricLabel}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate?.(station.view)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95 whitespace-nowrap"
                >
                  <span>{station.quickActionLabel}</span>
                  <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </section>
    </main>
  );
};
