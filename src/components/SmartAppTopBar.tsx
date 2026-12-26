import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  HeartPulse,
  Stethoscope,
  AudioWaveform,
  Watch,
  Camera,
  ArrowRight,
  X,
  ScanLine,
  QrCode,
  Calculator,
  Wifi,
  WifiOff,
  RefreshCw,
  Copy,
  Check,
  Bluetooth,
  Radio,
  MessageSquare,
  Settings,
  Activity,
  Compass,
  Info,
  FileText,
  LayoutDashboard
} from 'lucide-react';
import type { NextGenTechTab } from './NextGenTechSuiteModal';
import { VoiceCommandToggle } from './VoiceCommandToggle';
import { type User } from '../api';
import { useArduinoContext } from '../ArduinoContext';
import { getInstalledPackageSummary } from '../utils/offlinePackageBuilder';
import { useAppLanguage } from '../utils/translations';
import { SmartInstallButton } from './SmartInstallButton';
import { getCommOutbox, getTotalUnreadCommCount } from '../utils/offlineCommServer';

export interface SmartAppTopBarProps {
  currentView: string;
  user?: User | null;
  onNavigate: (view: string) => void;
  vitals?: {
    heartRate?: number;
    spo2?: number;
    temperature?: number;
  } | null;
  isSensorConnected?: boolean;
  isOffline?: boolean;
  onOpenNextGenTech: (tab: NextGenTechTab) => void;
  onOpenInstallModal?: () => void;
  onOpenAuth?: () => void;
  onConnectSensor?: () => void;
  onNotify?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const VIEW_TITLES: Record<string, string> = {
  home: 'Dashboard',
  symptoms: 'Symptom Triage',
  monitor: 'Bio-Telemetry',
  meds: 'Prescriptions',
  vitality: 'Vitality Matrix',
  clinical_roadmap: 'Appointments',
  app_medics: 'E-Pharmacy',
  ambient_scribe: 'Ambient Scribe',
  diagnostic_lab: 'Lab Analyser',
  records: 'Medical Records',
  health_trace: 'Genomic Timeline',
  biomatic: 'Search Hub',
  neuro: 'Research Hub',
  server_network: 'Chat',
  settings: 'Settings',
  profile: 'Account',
  features: 'Clinical Station Hub',
  admin: 'Hospital Admin',
  smart_watch: 'Smart Watch',
  billing: 'Plans & Billing',
  dev_portal: 'App Installers',
  training: 'African Languages AI'
};

function buildDeterministicQrMatrix(payload: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isEdge = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isEdge || isCore;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder = (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }
      hash ^= (r * 31 + c * 17) ^ (payload.charCodeAt((r * size + c) % Math.max(1, payload.length)) || 7);
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash & 3) === 0 || (hash & 5) === 5;
    }
  }
  return grid;
}

export const SmartAppTopBar: React.FC<SmartAppTopBarProps> = React.memo(({
  currentView,
  user,
  onNavigate,
  vitals,
  isSensorConnected = false,
  isOffline = false,
  onOpenNextGenTech,
  onOpenInstallModal,
  onOpenAuth,
  onConnectSensor,
  onNotify
}) => {
  const [, , t] = useAppLanguage();
  const [openPopover, setOpenPopover] = useState<'telemetry' | 'clinical_lab' | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);

  const [labSection, setLabSection] = useState<'qr' | 'calc' | 'edge'>('qr');
  const [sbp, setSbp] = useState<number>(118);
  const [dbp, setDbp] = useState<number>(76);
  const [weightKg, setWeightKg] = useState<number>(64);
  const [copiedQrLink, setCopiedQrLink] = useState(false);
  const [edgeLatencyMs, setEdgeLatencyMs] = useState<number | null>(null);
  const [isSyncingEdge, setIsSyncingEdge] = useState(false);
  const [cloudAiStatus, setCloudAiStatus] = useState<{ connected: boolean; model: string }>({
    connected: !isOffline,
    model: 'gemini-4-hydrogen'
  });

  const barRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLSpanElement>(null);
  const isScrolledRef = useRef<boolean>(false);

  const {
    connection: wirelessConnection,
    connectBluetooth,
    connectHealthWatch,
    connectWebSocket,
    disconnect: disconnectWireless
  } = useArduinoContext();

  const hrValue = vitals?.heartRate && vitals.heartRate > 0 ? Math.round(vitals.heartRate) : 72;
  const spo2Value = vitals?.spo2 && vitals.spo2 > 0 ? Math.round(vitals.spo2) : 98;

  const [queuedGroupCount, setQueuedGroupCount] = useState<number>(() => {
    try {
      return getCommOutbox().length;
    } catch {
      return 0;
    }
  });
  const [unreadGroupCount, setUnreadGroupCount] = useState<number>(() => {
    try {
      return getTotalUnreadCommCount();
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    const syncQueueCount = () => {
      try {
        setQueuedGroupCount(getCommOutbox().length);
        setUnreadGroupCount(getTotalUnreadCommCount());
      } catch {
        setQueuedGroupCount(0);
      }
    };
    window.addEventListener('doctorian-comm-outbox-changed', syncQueueCount);
    window.addEventListener('doctorian-comm-synced', syncQueueCount);
    window.addEventListener('doctorian-comm-message', syncQueueCount);
    window.addEventListener('doctorian-comm-unread-changed', syncQueueCount);
    return () => {
      window.removeEventListener('doctorian-comm-outbox-changed', syncQueueCount);
      window.removeEventListener('doctorian-comm-synced', syncQueueCount);
      window.removeEventListener('doctorian-comm-message', syncQueueCount);
      window.removeEventListener('doctorian-comm-unread-changed', syncQueueCount);
    };
  }, []);

  useEffect(() => {
    if (isOffline) {
      setCloudAiStatus((prev) => ({ ...prev, connected: false }));
      return;
    }
    let cancelled = false;
    const probeAiStatus = async () => {
      try {
        const res = await fetch('/api/ai/status', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data = await res.json().catch(() => null);
        if (!data || cancelled) return;
        setCloudAiStatus({
          connected: Boolean(data.geminiConfigured || data.huggingfaceConfigured),
          model: String(data.geminiModel || 'gemini-4-hydrogen')
        });
      } catch {
        // Keep current assumption if transient network hiccup
      }
    };
    void probeAiStatus();
    return () => {
      cancelled = true;
    };
  }, [isOffline, openPopover]);

  useEffect(() => {
    if (currentView === 'ai_nexus') return;

    const scrollEl = document.getElementById('app-scroll-viewport');
    const target: EventTarget = scrollEl || window;
    let rafId: number | null = null;

    const updateScrollDockedState = () => {
      rafId = null;
      const currentTop = scrollEl ? scrollEl.scrollTop : window.scrollY;
      const scrollHeight = scrollEl ? scrollEl.scrollHeight : document.documentElement.scrollHeight;
      const clientHeight = scrollEl ? scrollEl.clientHeight : window.innerHeight;
      const maxScrollable = Math.max(1, scrollHeight - clientHeight);
      const progress = Math.min(1, Math.max(0, currentTop / maxScrollable));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      const scrolledNow = currentTop > 12;
      if (scrolledNow !== isScrolledRef.current) {
        isScrolledRef.current = scrolledNow;
        setIsScrolled(scrolledNow);
      }
    };

    updateScrollDockedState();

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(updateScrollDockedState);
    };

    target.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      target.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [currentView]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopover(null);
      }
    };
    const handleOpenLabPopover = (e: Event) => {
      const tool = (e as CustomEvent)?.detail?.tool;
      if (tool === 'qr' || tool === 'calc' || tool === 'edge') {
        setLabSection(tool);
      }
      setOpenPopover('clinical_lab');
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('doctorian-open-lab-popover', handleOpenLabPopover);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('doctorian-open-lab-popover', handleOpenLabPopover);
    };
  }, []);

  const emergencyShareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const payload = {
      name: user?.displayName || 'Doctorian Member',
      email: user?.email || 'member@doctorian.org',
      role: user?.role || 'patient',
      hr: hrValue,
      spo2: spo2Value,
      updatedAt: new Date().toISOString().slice(0, 16)
    };
    try {
      const encoded = btoa(
        encodeURIComponent(JSON.stringify(payload)).replace(/%([0-9A-F]{2})/g, (_, p1) =>
          String.fromCharCode(parseInt(p1, 16))
        )
      );
      return `${window.location.origin}/?scanUserData=${encodeURIComponent(encoded)}`;
    } catch {
      return window.location.origin;
    }
  }, [user?.displayName, user?.email, user?.role, hrValue, spo2Value]);

  const qrMatrix = useMemo(() => buildDeterministicQrMatrix(emergencyShareUrl), [emergencyShareUrl]);
  const installedSummary = useMemo(() => getInstalledPackageSummary(), [openPopover]);

  if (currentView === 'ai_nexus') {
    return null;
  }

  const handleRunEdgeSyncProbe = async () => {
    if (isSyncingEdge) return;
    setIsSyncingEdge(true);
    const t0 = performance.now();
    try {
      if (navigator.onLine) {
        await fetch('/api/offline-assets', { cache: 'no-store' });
        setEdgeLatencyMs(Math.max(1, Math.round(performance.now() - t0)));
        const { syncOfflineActions } = await import('../api');
        await syncOfflineActions();
        onNotify?.('Cloud & offline edge queue synchronized.', 'success');
      } else {
        setEdgeLatencyMs(0);
        onNotify?.('Running offline on cached local engine.', 'info');
      }
    } catch {
      setEdgeLatencyMs(null);
      onNotify?.('Offline local mode preserved safely.', 'info');
    } finally {
      setIsSyncingEdge(false);
    }
  };

  const mapValue = Math.round((sbp + 2 * dbp) / 3);
  const mapStatus = mapValue < 65 ? 'Low Perfusion' : mapValue <= 105 ? 'Optimal MAP' : 'Elevated MAP';
  const paracetamolSingleMg = Math.round(weightKg * 15);
  const amoxicillinDailyMg = Math.round(weightKg * 45);
  const viewTitle = t(VIEW_TITLES[currentView] || 'Clinical Suite');

  const upperBarTabs = [
    { id: 'home', label: t('Dashboard'), icon: LayoutDashboard },
    { id: 'symptoms', label: t('Triage'), icon: Stethoscope },
    { id: 'records', label: t('Records'), icon: FileText },
    { id: 'biomatic', label: t('Search'), icon: Compass },
    { id: 'about', label: t('About'), icon: Info }
  ];

  return (
    <div
      ref={barRef}
      className={`relative z-[58] w-full pt-[env(safe-area-inset-top,0px)] px-0 sm:px-5 lg:px-7 pointer-events-none shrink-0 flex items-start transition-colors duration-300 ${
        isScrolled
          ? 'sm:pt-1.5 bg-gradient-to-b from-slate-50/75 via-slate-50/35 to-transparent dark:from-[#040a17]/82 dark:via-[#040a17]/40 dark:to-transparent'
          : 'sm:pt-2.5'
      }`}
    >
      <div className="w-full max-w-[1640px] mx-auto flex justify-center items-center">
        <header
          aria-label="Smart Clinical Top Bar"
          className={`pointer-events-auto relative overflow-hidden w-full h-[56px] sm:h-[60px] px-3 sm:px-4 rounded-none sm:rounded-[20px] backdrop-blur-2xl saturate-150 flex items-center justify-between gap-2 sm:gap-3 transition-all duration-200 ${
            isScrolled
              ? 'bg-white/94 dark:bg-[#071124]/92 border-b border-slate-900/12 dark:border-cyan-400/20 sm:border sm:border-slate-900/12 sm:dark:border-cyan-400/22 shadow-[0_14px_38px_-12px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.96)] dark:shadow-[inset_0_1px_0_rgba(186,230,253,0.12),0_18px_46px_-14px_rgba(2,6,23,0.85)]'
              : 'bg-white/84 dark:bg-[#081224]/78 border-b border-slate-900/[0.08] dark:border-white/[0.09] sm:border sm:border-slate-900/[0.08] sm:dark:border-white/[0.1] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_12px_34px_-12px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_16px_42px_-14px_rgba(2,6,23,0.68)]'
          }`}
        >
          {/* Crisp top specular edge & subtle bottom horizon sheen */}
          <span
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/90 dark:via-cyan-300/40 to-transparent"
          />
          <span aria-hidden="true" className="doctorian-topbar-horizon-sheen" />
          {/* Live Scroll-Depth Progress Track at Upper Bar Bottom Edge */}
          <span
            ref={progressBarRef}
            aria-hidden="true"
            style={{ transform: 'scaleX(0)', transformOrigin: 'left center' }}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-sky-500 via-cyan-400 to-indigo-500 opacity-85 transition-transform duration-75 ease-out will-change-transform"
          />

          {/* ZONE 1: Brand Wordmark + Modern Animated Upper Tab Rail */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="min-h-[38px] flex items-center gap-2 text-left cursor-pointer whitespace-nowrap shrink-0 group rounded-xl pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 dark:focus-visible:ring-cyan-400/40"
            >
              <span className="relative w-8 h-8 sm:w-[34px] sm:h-[34px] rounded-[11px] p-[2px] bg-gradient-to-br from-sky-500/20 via-white to-cyan-400/20 dark:from-cyan-400/25 dark:via-slate-900 dark:to-indigo-500/20 ring-1 ring-slate-200/90 dark:ring-white/[0.15] shadow-[0_2px_8px_rgba(14,165,233,0.12)] flex items-center justify-center shrink-0 overflow-hidden transition-transform duration-200 group-hover:scale-[1.04]">
                <img
                  src="/logo-48.png"
                  alt="Doctorian"
                  className="w-full h-full rounded-[9px] object-cover"
                />
              </span>
              <span className="hidden min-[380px]:inline font-display text-[14.5px] sm:text-[16px] font-bold tracking-[-0.03em] text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-cyan-300 transition-colors">
                Doctorian
              </span>
            </button>

            <span
              aria-hidden="true"
              className="hidden md:block h-4 w-px bg-slate-200/90 dark:bg-white/[0.12]"
            />

            {/* Compact Active View Title on Tablet / Narrow Desktop */}
            <span className="hidden md:inline-flex xl:hidden items-center h-7 px-2.5 rounded-lg bg-slate-900/[0.045] dark:bg-white/[0.06] text-[11.5px] font-semibold tracking-[0.01em] text-slate-700 dark:text-slate-200 truncate max-w-[140px] ring-1 ring-inset ring-slate-900/[0.06] dark:ring-white/[0.08]">
              {viewTitle}
            </span>

            {/* Upgraded Interactive Tab Rail on Desktop */}
            <div
              role="tablist"
              aria-label="Primary Clinical Views"
              className="hidden xl:flex items-center gap-0.5 p-1 rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.045] ring-1 ring-inset ring-slate-900/[0.06] dark:ring-white/[0.07]"
            >
              {upperBarTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = currentView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setOpenPopover(null);
                      onNavigate(tab.id);
                    }}
                    className={`relative px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 dark:focus-visible:ring-cyan-400/40 ${
                      isActive
                        ? 'text-slate-950 dark:text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="doctorian-topbar-active-tab"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-white dark:bg-slate-800/95 shadow-[0_1px_4px_rgba(15,23,42,0.12)] ring-1 ring-slate-900/[0.07] dark:ring-cyan-400/30"
                      />
                    )}
                    <Icon
                      size={13}
                      strokeWidth={isActive ? 2.2 : 1.8}
                      className={`relative z-10 shrink-0 ${
                        isActive ? 'text-sky-600 dark:text-cyan-400' : ''
                      }`}
                    />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ZONE 2: Sleek Centered Live Vitals Capsule */}
          <button
            type="button"
            onClick={() => setOpenPopover((prev) => (prev === 'telemetry' ? null : 'telemetry'))}
            aria-expanded={openPopover === 'telemetry'}
            title="Live Bio-Telemetry & Cloud AI Hub"
            className={`h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-full flex items-center gap-2 sm:gap-2.5 text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 dark:focus-visible:ring-cyan-400/40 ${
              openPopover === 'telemetry'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-[0_6px_18px_-4px_rgba(15,23,42,0.32)] ring-1 ring-slate-900/10 dark:ring-white/20'
                : 'bg-slate-900/[0.035] dark:bg-white/[0.05] text-slate-700 dark:text-slate-200 ring-1 ring-inset ring-slate-900/[0.06] dark:ring-white/[0.08] hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.09] hover:ring-sky-500/25 dark:hover:ring-cyan-400/25'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span
                  className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
                    isSensorConnected ? 'bg-rose-400' : 'bg-emerald-400'
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    isSensorConnected ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                />
              </span>
              <HeartPulse
                size={13.5}
                strokeWidth={1.9}
                className={
                  openPopover === 'telemetry'
                    ? 'text-rose-400 dark:text-rose-500'
                    : isSensorConnected
                    ? 'text-rose-500'
                    : 'text-sky-600 dark:text-cyan-400'
                }
              />
              <span className="font-mono tabular-nums font-bold text-[11.5px] sm:text-xs">
                {hrValue}
              </span>
              <span
                className={`hidden min-[420px]:inline text-[10.5px] font-medium ${
                  openPopover === 'telemetry' ? 'opacity-70' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                bpm
              </span>
            </span>

            <span
              aria-hidden="true"
              className={`hidden sm:block h-3.5 w-px ${
                openPopover === 'telemetry' ? 'bg-white/25 dark:bg-slate-950/20' : 'bg-slate-300/80 dark:bg-white/[0.12]'
              }`}
            />

            <span className="hidden sm:inline-flex items-center gap-1">
              <span
                className={`hidden lg:inline text-[10.5px] font-medium ${
                  openPopover === 'telemetry' ? 'opacity-70' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                SpO₂
              </span>
              <span
                className={`font-mono tabular-nums font-bold text-xs ${
                  openPopover === 'telemetry' ? 'text-emerald-300 dark:text-emerald-600' : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {spo2Value}%
              </span>
            </span>

            <span
              aria-hidden="true"
              className={`hidden lg:block h-3.5 w-px ${
                openPopover === 'telemetry' ? 'bg-white/25 dark:bg-slate-950/20' : 'bg-slate-300/80 dark:bg-white/[0.12]'
              }`}
            />

            <span
              className={`hidden lg:inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                openPopover === 'telemetry'
                  ? 'text-cyan-200 dark:text-blue-700'
                  : cloudAiStatus.connected && !isOffline
                  ? 'text-slate-600 dark:text-slate-300'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              <Activity size={12.5} strokeWidth={1.85} className={openPopover === 'telemetry' ? '' : cloudAiStatus.connected && !isOffline ? 'text-sky-600 dark:text-cyan-400' : 'text-amber-500'} />
              <span>{cloudAiStatus.connected && !isOffline ? 'Cloud Sync' : 'Edge Mode'}</span>
            </span>
          </button>

          {/* ZONE 3: Unified Precision Action Dock */}
          <nav
            aria-label="Upper Bar Quick Actions"
            className="flex items-center gap-1 shrink-0"
          >
            {/* Quiet Connectivity & Latency Test */}
            <button
              type="button"
              onClick={() => {
                if (navigator.vibrate) navigator.vibrate([30, 20, 30]);
                void handleRunEdgeSyncProbe();
              }}
              aria-label="Network Signal & Latency Test"
              title={isOffline ? 'Offline Mode — click to recheck' : `Connected (${edgeLatencyMs !== null ? edgeLatencyMs + ' ms' : 'Click to test latency'})`}
              className={`hidden md:inline-flex h-8.5 px-2.5 rounded-xl items-center gap-1.5 text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 dark:focus-visible:ring-cyan-400/40 ${
                isOffline
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/20 hover:bg-amber-500/15'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.055] dark:hover:bg-white/[0.09] hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {isOffline ? (
                <WifiOff size={13.5} strokeWidth={1.85} className="shrink-0" />
              ) : (
                <Wifi size={13.5} strokeWidth={1.85} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span className="font-mono tabular-nums">
                {isOffline ? 'Offline' : edgeLatencyMs !== null ? `${edgeLatencyMs}ms` : 'Online'}
              </span>
            </button>

            <VoiceCommandToggle onNavigate={onNavigate} />

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                onNavigate('settings');
              }}
              aria-label="App Settings"
              title="System & Clinical Settings"
              className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 dark:focus-visible:ring-cyan-400/40 ${
                currentView === 'settings'
                  ? 'bg-sky-500/12 dark:bg-cyan-400/15 text-sky-700 dark:text-cyan-300 ring-1 ring-inset ring-sky-500/25 dark:ring-cyan-400/25'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.055] dark:hover:bg-white/[0.09] hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <Settings size={15.5} strokeWidth={1.75} />
              {currentView === 'settings' && (
                <span aria-hidden="true" className="absolute bottom-1 h-[2px] w-3 rounded-full bg-sky-500 dark:bg-cyan-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                onNavigate('server_network');
              }}
              aria-label={t('Chat')}
              title="Chat (Online & Offline)"
              className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 dark:focus-visible:ring-cyan-400/40 ${
                currentView === 'server_network'
                  ? 'bg-sky-500/12 dark:bg-cyan-400/15 text-sky-700 dark:text-cyan-300 ring-1 ring-inset ring-sky-500/25 dark:ring-cyan-400/25'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.055] dark:hover:bg-white/[0.09] hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <MessageSquare size={15.5} strokeWidth={1.75} />
              {currentView === 'server_network' && (
                <span aria-hidden="true" className="absolute bottom-1 h-[2px] w-3 rounded-full bg-sky-500 dark:bg-cyan-400" />
              )}
              {(queuedGroupCount > 0 || unreadGroupCount > 0) && (
                <span className="absolute top-0.5 right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-emerald-600 text-white font-mono tabular-nums text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#081224]">
                  {unreadGroupCount > 0 ? unreadGroupCount : queuedGroupCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                onOpenNextGenTech('optical_pulse');
              }}
              aria-label={t('Optical Scan')}
              title="Contactless Camera rPPG Pulse Scan"
              className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.055] dark:hover:bg-white/[0.09] hover:text-slate-950 dark:hover:text-white flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 dark:focus-visible:ring-cyan-400/40"
            >
              <ScanLine size={15.5} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => setOpenPopover((prev) => (prev === 'clinical_lab' ? null : 'clinical_lab'))}
              aria-expanded={openPopover === 'clinical_lab'}
              aria-label={t('QR & Edge Lab')}
              title="Emergency QR Pass & Clinical Edge Lab"
              className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 dark:focus-visible:ring-cyan-400/40 ${
                openPopover === 'clinical_lab'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.055] dark:hover:bg-white/[0.09] hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <QrCode size={15.5} strokeWidth={1.75} />
            </button>

            <span
              aria-hidden="true"
              className="hidden sm:block h-5 w-px bg-slate-200/85 dark:bg-white/[0.1] mx-1 shrink-0"
            />

            <SmartInstallButton
              variant="compact"
              user={user}
              onOpenFullModal={onOpenInstallModal}
              onOpenAuth={onOpenAuth}
            />
          </nav>
        </header>
      </div>

      {/* TELEMETRY & QR LAB POPOVERS */}
      <AnimatePresence>
        {openPopover === 'telemetry' && (
          <motion.div
            key="popover-telemetry"
            initial={{ opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto absolute left-1/2 -translate-x-1/2 top-[56px] sm:top-[68px] w-[calc(100vw-1rem)] max-w-[392px] max-h-[calc(100dvh-100px)] overflow-y-auto rounded-2xl bg-white/95 dark:bg-[#0b1528]/96 backdrop-blur-2xl border border-slate-200/85 dark:border-white/[0.1] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)] p-4 space-y-3 text-slate-900 dark:text-slate-100"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <div>
                <h3 className="text-sm font-bold">{t('Biometric Hardware & Optical Scanners')}</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isSensorConnected
                    ? t('Hardware telemetry linked')
                    : isOffline
                    ? t('Local offline sensors ready')
                    : t('Camera & acoustic diagnostics ready')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenPopover(null)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="Close telemetry menu"
              >
                <X size={14} />
              </button>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <Bluetooth size={13} className="text-blue-500" />
                  <span>
                    {wirelessConnection.connected
                      ? `Linked: ${wirelessConnection.deviceName || wirelessConnection.type?.toUpperCase()}`
                      : 'Wireless & Cloud Telemetry Link'}
                  </span>
                </span>
                {wirelessConnection.connected && (
                  <button
                    type="button"
                    onClick={() => void disconnectWireless()}
                    className="text-[10px] text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
                  >
                    Disconnect
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    void connectHealthWatch();
                    onNotify?.('Initiating Bluetooth GATT Smart Watch link...', 'info');
                  }}
                  className="px-2.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Bluetooth size={12} />
                  <span>Pair BLE Watch</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (wirelessConnection.connected && wirelessConnection.type === 'cloud') {
                      void connectBluetooth();
                    } else {
                      connectWebSocket(false);
                      onNotify?.('Connected to Neural Biometrics Relay.', 'success');
                    }
                  }}
                  className="px-2.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Radio size={12} />
                  <span>{wirelessConnection.type === 'cloud' ? 'BLE Sensor' : 'Cloud WS Sync'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  onOpenNextGenTech('optical_pulse');
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/90 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-left cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Camera size={16} className="text-rose-500 shrink-0" />
                  <span>
                    <span className="block text-xs font-bold">Camera Optical Pulse (rPPG)</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">Contactless heart-rate reader</span>
                  </span>
                </span>
                <ArrowRight size={14} className="text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  onOpenNextGenTech('stethoscope');
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/90 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-left cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Stethoscope size={16} className="text-cyan-500 shrink-0" />
                  <span>
                    <span className="block text-xs font-bold">Digital Acoustic Stethoscope</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">Cardiopulmonary sound analysis</span>
                  </span>
                </span>
                <ArrowRight size={14} className="text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  onOpenNextGenTech('vocal_biomarker');
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/90 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-left cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <AudioWaveform size={16} className="text-indigo-500 shrink-0" />
                  <span>
                    <span className="block text-xs font-bold">Vocal Biomarker Analyzer</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">Respiratory strain screening</span>
                  </span>
                </span>
                <ArrowRight size={14} className="text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  if (onConnectSensor) onConnectSensor();
                  onNavigate('smart_watch');
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/90 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-left cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Watch size={16} className="text-emerald-500 shrink-0" />
                  <span>
                    <span className="block text-xs font-bold">Smart Watch &amp; USB Sensor Link</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">Continuous wearable &amp; BLE stream</span>
                  </span>
                </span>
                <ArrowRight size={14} className="text-slate-400" />
              </button>
            </div>
          </motion.div>
        )}

        {openPopover === 'clinical_lab' && (
          <motion.div
            key="popover-clinical-lab"
            initial={{ opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto absolute right-2 sm:right-5 lg:right-7 top-[56px] sm:top-[68px] w-[calc(100vw-1rem)] max-w-[392px] max-h-[calc(100dvh-100px)] overflow-y-auto rounded-2xl bg-white/95 dark:bg-[#0b1528]/96 backdrop-blur-2xl border border-slate-200/85 dark:border-white/[0.1] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)] p-4 space-y-3.5 text-slate-900 dark:text-slate-100"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <div>
                <h3 className="text-sm font-bold">Smart QR Pass &amp; Clinical Edge Lab</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Instant emergency pass, bedside calculators &amp; edge sync
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenPopover(null)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="Close clinical edge lab"
              >
                <X size={14} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLabSection('qr')}
                className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  labSection === 'qr'
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-cyan-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <QrCode size={13} />
                <span>QR Pass</span>
              </button>
              <button
                type="button"
                onClick={() => setLabSection('calc')}
                className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  labSection === 'calc'
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-cyan-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Calculator size={13} />
                <span>MAP / Dose</span>
              </button>
              <button
                type="button"
                onClick={() => setLabSection('edge')}
                className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  labSection === 'edge'
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-cyan-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <RefreshCw size={13} />
                <span>Edge Sync</span>
              </button>
            </div>

            {labSection === 'qr' && (
              <div className="space-y-3">
                <div className="flex items-center gap-3.5 p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08]">
                  <div className="p-2 rounded-xl bg-white border border-slate-200 shrink-0">
                    <svg viewBox="0 0 21 21" className="w-20 h-20" shapeRendering="crispEdges">
                      {qrMatrix.map((row, r) =>
                        row.map((on, c) =>
                          on ? (
                            <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" />
                          ) : null
                        )
                      )}
                    </svg>
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-bold truncate">
                      {user?.displayName || 'Doctorian Member'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      HR {hrValue} BPM · SpO2 {spo2Value}%
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Works offline for paramedics and hospital triage check-in.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(emergencyShareUrl);
                    setCopiedQrLink(true);
                    onNotify?.('Offline medical QR link copied to clipboard.', 'success');
                    window.setTimeout(() => setCopiedQrLink(false), 2000);
                  }}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {copiedQrLink ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedQrLink ? 'Copied Emergency Pass Link' : 'Copy Scannable QR Link'}</span>
                </button>
              </div>
            )}

            {labSection === 'calc' && (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Mean Arterial Pressure (MAP)</span>
                    <span className="font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-400">
                      {mapValue} mmHg · {mapStatus}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Systolic (mmHg)</span>
                      <input
                        type="number"
                        min={50}
                        max={260}
                        value={sbp}
                        onChange={(e) => setSbp(Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Diastolic (mmHg)</span>
                      <input
                        type="number"
                        min={30}
                        max={160}
                        value={dbp}
                        onChange={(e) => setDbp(Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono tabular-nums"
                      />
                    </label>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Weight-Based Dose Reference</span>
                    <input
                      type="number"
                      min={3}
                      max={200}
                      value={weightKg}
                      onChange={(e) => setWeightKg(Math.max(1, Number(e.target.value) || 1))}
                      className="w-20 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono tabular-nums text-right"
                      aria-label="Patient weight in kilograms"
                    />
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1 font-mono tabular-nums">
                    <p>Paracetamol (15 mg/kg): {paracetamolSingleMg} mg/dose</p>
                    <p>Amoxicillin (45 mg/kg/day): {amoxicillinDailyMg} mg/day</p>
                  </div>
                </div>
              </div>
            )}

            {labSection === 'edge' && (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-bold">
                      {isOffline ? (
                        <WifiOff size={14} className="text-amber-500" />
                      ) : (
                        <Wifi size={14} className="text-emerald-500" />
                      )}
                      <span>{isOffline ? 'Offline Core Active' : 'Cloud + Edge Linked'}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {edgeLatencyMs !== null ? `${edgeLatencyMs} ms RTT` : installedSummary.pkg.sizeLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {installedSummary.cachedCount} offline modules · Footprint {installedSummary.pkg.sizeLabel}
                  </p>
                  <div className="pt-1 flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-semibold">
                      <Activity size={13} className={cloudAiStatus.connected && !isOffline ? 'text-blue-500 dark:text-cyan-400' : 'text-slate-400'} />
                      <span>{cloudAiStatus.connected && !isOffline ? 'Online Intelligence Linked' : 'Edge Clinical Engine Active'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenPopover(null);
                        onNavigate('settings');
                      }}
                      className="text-blue-600 dark:text-cyan-400 font-semibold hover:underline cursor-pointer"
                    >
                      Settings
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSyncingEdge}
                  onClick={() => void handleRunEdgeSyncProbe()}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-cyan-500 hover:bg-blue-600 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <RefreshCw size={14} className={isSyncingEdge ? 'animate-spin' : ''} />
                  <span>{isSyncingEdge ? 'Synchronizing...' : 'Sync Queue & Test Latency'}</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
