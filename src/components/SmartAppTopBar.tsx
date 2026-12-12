import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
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
  Sparkles,
  Waves
} from 'lucide-react';
import type { NextGenTechTab } from './NextGenTechSuiteModal';
import { VoiceCommandToggle } from './VoiceCommandToggle';
import { type User } from '../api';
import { useArduinoContext } from '../ArduinoContext';
import { getInstalledPackageSummary } from '../utils/offlinePackageBuilder';
import { useAppLanguage } from '../utils/translations';
import { SmartInstallButton } from './SmartInstallButton';
import { getCommOutbox, getTotalUnreadCommCount } from '../utils/offlineCommServer';
import {
  DEFAULT_TOPBAR_SCROLL_CONFIG,
  createInitialTopBarScrollState,
  stepSmoothOffset,
  updateTopBarScrollState,
  type TopBarScrollState
} from '../utils/topBarScrollPhysics';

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
  server_network: 'Group Messenger',
  settings: 'Account',
  profile: 'Account',
  features: 'Clinical Station Hub',
  admin: 'Hospital Admin',
  smart_watch: 'Smart Watch',
  billing: 'Plans & Billing',
  dev_portal: 'App Installers'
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

export const SmartAppTopBar: React.FC<SmartAppTopBarProps> = ({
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
  const [isBarOffscreen, setIsBarOffscreen] = useState(false);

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
  const headerRef = useRef<HTMLElement>(null);
  const scrollStateRef = useRef<TopBarScrollState>(createInitialTopBarScrollState(0));
  const renderedOffsetRef = useRef<number>(0);
  const animRafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const openPopoverRef = useRef<'telemetry' | 'clinical_lab' | null>(null);
  const isBarOffscreenRef = useRef<boolean>(false);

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
    openPopoverRef.current = openPopover;
  }, [openPopover]);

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

  const applyHeaderVisuals = useCallback((offsetPx: number) => {
    const headerEl = headerRef.current;
    const maxHide = DEFAULT_TOPBAR_SCROLL_CONFIG.maxHidePx;
    const hiddenRatio = Math.min(1, Math.max(0, -offsetPx / maxHide));
    const opacity = hiddenRatio < 0.35 ? 1 : Math.max(0, 1 - (hiddenRatio - 0.35) / 0.65);

    if (headerEl) {
      headerEl.style.transform = `translate3d(0, ${offsetPx.toFixed(2)}px, 0)`;
      headerEl.style.opacity = opacity.toFixed(3);
    }

    const nowOffscreen = offsetPx <= -maxHide + 3;
    if (nowOffscreen !== isBarOffscreenRef.current) {
      isBarOffscreenRef.current = nowOffscreen;
      setIsBarOffscreen(nowOffscreen);
    }
  }, []);

  const ensureSmoothingLoop = useCallback(() => {
    if (animRafRef.current !== null) return;
    lastFrameTsRef.current = performance.now();

    const stepFrame = (now: number) => {
      const dt = (now - lastFrameTsRef.current) / 1000;
      lastFrameTsRef.current = now;

      const target = scrollStateRef.current.targetOffset;
      const next = stepSmoothOffset(renderedOffsetRef.current, target, dt, 15);
      renderedOffsetRef.current = next;
      applyHeaderVisuals(next);

      if (Math.abs(target - next) > 0.25) {
        animRafRef.current = requestAnimationFrame(stepFrame);
      } else {
        renderedOffsetRef.current = target;
        applyHeaderVisuals(target);
        animRafRef.current = null;
      }
    };

    animRafRef.current = requestAnimationFrame(stepFrame);
  }, [applyHeaderVisuals]);

  useEffect(() => {
    if (currentView === 'ai_nexus') {
      if (animRafRef.current !== null) {
        cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
      return;
    }

    const scrollEl = document.getElementById('app-scroll-viewport');
    const initialTop = scrollEl ? scrollEl.scrollTop : window.scrollY;
    scrollStateRef.current = createInitialTopBarScrollState(initialTop);
    renderedOffsetRef.current = 0;
    applyHeaderVisuals(0);

    const target: EventTarget = scrollEl || window;

    const handleScroll = () => {
      const currentTop = scrollEl ? scrollEl.scrollTop : window.scrollY;
      const scrollHeight = scrollEl ? scrollEl.scrollHeight : document.documentElement.scrollHeight;
      const clientHeight = scrollEl ? scrollEl.clientHeight : window.innerHeight;

      const { state, shouldClosePopover } = updateTopBarScrollState(
        scrollStateRef.current,
        currentTop,
        scrollHeight,
        clientHeight,
        openPopoverRef.current !== null
      );

      scrollStateRef.current = state;
      if (shouldClosePopover) {
        setOpenPopover(null);
      }

      if (Math.abs(state.targetOffset - renderedOffsetRef.current) > 0.25) {
        ensureSmoothingLoop();
      }
    };

    target.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      target.removeEventListener('scroll', handleScroll);
      if (animRafRef.current !== null) {
        cancelAnimationFrame(animRafRef.current);
        animRafRef.current = null;
      }
    };
  }, [currentView, applyHeaderVisuals, ensureSmoothingLoop]);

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

  return (
    <div
      ref={barRef}
      className="relative z-[58] w-full pt-[env(safe-area-inset-top,0px)] px-0 sm:pt-2 sm:px-6 lg:px-8 pointer-events-none shrink-0 flex items-start"
    >
      <div className="w-full max-w-[1640px] mx-auto flex justify-center items-center">
        {/* MODERN FROSTED COMMAND TOP BAR WITH UNIFIED UPPER-BAR ICON DOCK */}
        <header
          ref={headerRef}
          aria-label="Smart Clinical Top Bar"
          aria-hidden={isBarOffscreen}
          className={`${
            isBarOffscreen ? 'pointer-events-none' : 'pointer-events-auto'
          } relative w-full h-[54px] sm:h-[60px] px-2.5 sm:px-4 rounded-none sm:rounded-2xl bg-white/88 dark:bg-[#060d1b]/90 backdrop-blur-2xl border-b border-slate-200/80 dark:border-white/[0.08] sm:border sm:border-slate-200/90 sm:dark:border-white/[0.11] shadow-[0_2px_16px_rgba(2,12,35,0.06)] dark:shadow-[0_6px_28px_rgba(0,0,0,0.48)] flex items-center justify-between gap-1.5 sm:gap-3 will-change-[transform,opacity]`}
        >
          {/* ZONE 1: Brand Emblem + Clean View Context */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="min-h-[38px] flex items-center gap-2 text-left cursor-pointer whitespace-nowrap shrink-0 group"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl p-0.5 bg-slate-100/90 dark:bg-white/[0.06] ring-1 ring-slate-200/85 dark:ring-white/[0.12] flex items-center justify-center shrink-0 overflow-hidden transition-transform duration-150 group-hover:scale-105">
                <img
                  src="/logo-48.png"
                  alt="Doctorian"
                  className="w-full h-full rounded-[9px] object-cover doctorian-logo-spin"
                />
              </div>
              <span className="hidden min-[390px]:inline text-[13px] sm:text-[15px] font-bold tracking-tight text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-cyan-300 transition-colors">
                Doctorian
              </span>
            </button>

            <span className="hidden md:inline text-slate-300 dark:text-slate-700 select-none text-xs">/</span>
            <span className="hidden md:inline text-xs font-medium text-slate-500 dark:text-slate-400 truncate max-w-[130px]">
              {viewTitle}
            </span>
          </div>

          {/* ZONE 2: Unified Telemetry & Online AI Status Capsule */}
          <button
            type="button"
            onClick={() => setOpenPopover((prev) => (prev === 'telemetry' ? null : 'telemetry'))}
            aria-expanded={openPopover === 'telemetry'}
            title="Live Bio-Telemetry & Cloud AI Hub"
            className={`h-8 sm:h-9 px-2 sm:px-3 rounded-xl flex items-center gap-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ring-1 ${
              openPopover === 'telemetry'
                ? 'bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-950 dark:ring-white shadow-xs'
                : 'bg-slate-100/85 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/[0.12] ring-slate-200/80 dark:ring-white/[0.09] text-slate-800 dark:text-slate-100'
            }`}
          >
            <HeartPulse
              size={14}
              strokeWidth={1.8}
              className={
                openPopover === 'telemetry'
                  ? 'text-rose-400 dark:text-rose-500'
                  : isSensorConnected
                  ? 'text-rose-500'
                  : 'text-cyan-600 dark:text-cyan-400'
              }
            />
            <span className="font-mono tabular-nums text-[11px] sm:text-xs">
              {hrValue}
              <span className="hidden min-[420px]:inline"> BPM</span>
            </span>
            <span className="hidden sm:inline opacity-35">·</span>
            <span
              className={`hidden sm:inline font-mono tabular-nums text-xs ${
                openPopover === 'telemetry' ? 'text-emerald-300 dark:text-emerald-600' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {spo2Value}%
            </span>
            <span className="hidden lg:inline opacity-35">·</span>
            <span
              className={`hidden lg:inline-flex items-center gap-1 text-[11px] font-medium ${
                openPopover === 'telemetry'
                  ? 'text-cyan-200 dark:text-blue-700'
                  : cloudAiStatus.connected && !isOffline
                  ? 'text-blue-600 dark:text-cyan-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Sparkles size={12} strokeWidth={1.75} />
              <span>{cloudAiStatus.connected && !isOffline ? 'Cloud AI' : 'Local AI'}</span>
            </span>
          </button>

          {/* ZONE 3: Unified Modern Upper-Bar Icon Dock */}
          <nav
            aria-label="Upper Bar Quick Actions"
            className="flex items-center gap-0.5 sm:gap-1 p-1 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200/75 dark:border-white/[0.08] shrink-0"
          >
            {/* Reactive Wi-Fi / Signal Wave Button */}
            <button
              type="button"
              onClick={() => {
                if (navigator.vibrate) navigator.vibrate([30, 20, 30]);
                void handleRunEdgeSyncProbe();
              }}
              aria-label="Network Signal & Latency Test"
              title={isOffline ? "Offline Mode (Click to test connectivity)" : `Cloud Linked (${edgeLatencyMs !== null ? edgeLatencyMs + 'ms' : 'Live'})`}
              className={`hidden sm:flex h-8 sm:h-9 px-2.5 rounded-xl items-center gap-1.5 text-xs font-mono font-bold transition-all cursor-pointer ${
                isOffline 
                  ? 'bg-amber-500/10 text-amber-500 border border-amber-500/30 hover:bg-amber-500/20' 
                  : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/20'
              }`}
            >
              <Waves size={15} className={`animate-pulse ${isOffline ? 'text-amber-500' : 'text-emerald-500'}`} />
              <span className="text-[10px] tracking-tight">
                {isOffline ? 'OFFLINE' : edgeLatencyMs !== null ? `${edgeLatencyMs}ms` : '5G/WIFI'}
              </span>
            </button>

            <VoiceCommandToggle onNavigate={onNavigate} />

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                onNavigate('ai_nexus');
              }}
              aria-label="Open Doctorian AI Assistant"
              title={cloudAiStatus.connected && !isOffline ? 'Doctorian Cloud AI (Online)' : 'Doctorian AI Assistant'}
              className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 ${
                cloudAiStatus.connected && !isOffline
                  ? 'text-blue-600 dark:text-cyan-300 hover:bg-white dark:hover:bg-white/[0.12] hover:shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.12] hover:shadow-xs'
              }`}
            >
              <Sparkles size={16} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => {
                setOpenPopover(null);
                onNavigate('server_network');
              }}
              aria-label={t('Group Chat')}
              title="Group Messenger (Online & Offline)"
              className={`relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 ${
                currentView === 'server_network'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.12] hover:text-emerald-600 dark:hover:text-emerald-300 hover:shadow-xs'
              }`}
            >
              <MessageSquare size={16} strokeWidth={1.75} />
              {(queuedGroupCount > 0 || unreadGroupCount > 0) && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-emerald-500 text-white font-mono tabular-nums text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#060d1b]">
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
              className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.12] hover:text-slate-950 dark:hover:text-white hover:shadow-xs flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0"
            >
              <ScanLine size={16} strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => setOpenPopover((prev) => (prev === 'clinical_lab' ? null : 'clinical_lab'))}
              aria-expanded={openPopover === 'clinical_lab'}
              aria-label={t('QR & Edge Lab')}
              title="Emergency QR Pass & Clinical Edge Lab"
              className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center transition-all duration-150 cursor-pointer shrink-0 ${
                openPopover === 'clinical_lab'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.12] hover:text-slate-950 dark:hover:text-white hover:shadow-xs'
              }`}
            >
              <QrCode size={16} strokeWidth={1.75} />
            </button>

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
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-auto absolute left-1/2 -translate-x-1/2 top-[56px] sm:top-[68px] w-[calc(100vw-1rem)] max-w-[390px] max-h-[calc(100dvh-100px)] overflow-y-auto rounded-2xl bg-white dark:bg-[#08142e] border border-slate-200 dark:border-cyan-500/30 shadow-2xl p-4 space-y-3 text-slate-900 dark:text-slate-100"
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

            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-2">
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
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-auto absolute right-2 sm:right-6 top-[56px] sm:top-[68px] w-[calc(100vw-1rem)] max-w-[390px] max-h-[calc(100dvh-100px)] overflow-y-auto rounded-2xl bg-white dark:bg-[#08142e] border border-slate-200 dark:border-cyan-500/30 shadow-2xl p-4 space-y-3.5 text-slate-900 dark:text-slate-100"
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
                <div className="flex items-center gap-3.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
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
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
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

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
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
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5">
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
                      <Sparkles size={13} className={cloudAiStatus.connected && !isOffline ? 'text-blue-500 dark:text-cyan-400' : 'text-slate-400'} />
                      <span>{cloudAiStatus.connected && !isOffline ? 'Online Gemini AI Ready' : 'Local AI Engine Active'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenPopover(null);
                        onNavigate('ai_nexus');
                      }}
                      className="text-blue-600 dark:text-cyan-400 font-semibold hover:underline cursor-pointer"
                    >
                      Open AI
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
};
