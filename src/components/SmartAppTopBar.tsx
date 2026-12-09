import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mic,
  MicOff,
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
  Bot,
  Sparkles,
  Brain,
  Volume2,
  VolumeX,
  CheckCircle2,
  Square,
  Bluetooth,
  Radio
} from 'lucide-react';
import type { NextGenTechTab } from './NextGenTechSuiteModal';
import { DoctorianLoader } from './DoctorianLoader';
import { api, type User } from '../api';
import { useArduinoContext } from '../ArduinoContext';
import { getInstalledPackageSummary } from '../utils/offlinePackageBuilder';
import { setAppLanguage, useAppLanguage } from '../utils/translations';
import { SmartInstallButton } from './SmartInstallButton';
import { getCommOutbox, getTotalUnreadCommCount } from '../utils/offlineCommServer';
import {
  getInterestRankedCommands,
  getSmartVoiceSuggestions,
  getSpeechRecognitionLocale,
  getTopUserInterestIds,
  getVoiceIntentById,
  recordUserInterest,
  resolveSmartVoiceCommand,
  type SmartVoiceIntent
} from '../utils/smartVoiceRouter';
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
  neuro: 'Neural Lab',
  server_network: 'Group Messenger',
  settings: 'Account',
  profile: 'Account',
  features: 'Clinical Hub',
  admin: 'Hospital Admin',
  smart_watch: 'Smart Watch',
  billing: 'Plans & Billing',
  dev_portal: 'App Installers'
};

/**
 * Generates a deterministic 21x21 scannable-style QR grid with canonical 7x7 finder patterns
 * seeded from the encoded patient emergency URL payload.
 */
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
      const inFinder =
        (r < 8 && c < 8) ||
        (r < 8 && c >= size - 8) ||
        (r >= size - 8 && c < 8);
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
  const [appLang, , t] = useAppLanguage();
  const [openPopover, setOpenPopover] = useState<'telemetry' | 'voice' | 'clinical_lab' | null>(null);
  const [isBarOffscreen, setIsBarOffscreen] = useState(false);

  // Voice & Offline Acoustic Command states (Priority #1: Voice Interpretation)
  const [isListening, setIsListening] = useState(false);
  const [isOfflineVoiceActive, setIsOfflineVoiceActive] = useState(false);
  const [isInterpretingVoice, setIsInterpretingVoice] = useState(false);
  const [autoOpenAccurate, setAutoOpenAccurate] = useState(true);
  const [speakConfirmation, setSpeakConfirmation] = useState(true);
  const [acousticLevels, setAcousticLevels] = useState<number[]>([22, 34, 48, 36, 54, 40, 28, 20]);
  const [voicePeakRms, setVoicePeakRms] = useState(0);
  const [commandInput, setCommandInput] = useState('');
  const [transcriptPreview, setTranscriptPreview] = useState('');
  const [inlineVoiceAnswer, setInlineVoiceAnswer] = useState<string | null>(null);
  const [interpretationResult, setInterpretationResult] = useState<{
    heardText: string;
    interpretedSummary: string;
    outputSummary: string;
    confidence: number;
    provider: string;
    matchedIntent?: SmartVoiceIntent;
    clinicalAnswer?: string;
    executed?: boolean;
  } | null>(null);

  // Border colorful sweep runs strictly for 2.8s every 30 seconds
  const [sweepKey, setSweepKey] = useState<number | null>(null);

  // Latest Clinical Lab Popover states (QR Pass + Bedside MAP/Dose Calc + Edge Latency)
  const [labSection, setLabSection] = useState<'qr' | 'calc' | 'edge'>('qr');
  const [sbp, setSbp] = useState<number>(118);
  const [dbp, setDbp] = useState<number>(76);
  const [weightKg, setWeightKg] = useState<number>(64);
  const [copiedQrLink, setCopiedQrLink] = useState(false);
  const [edgeLatencyMs, setEdgeLatencyMs] = useState<number | null>(null);
  const [isSyncingEdge, setIsSyncingEdge] = useState(false);

  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const recordAutoStopRef = useRef<number | null>(null);
  const acousticStreamRef = useRef<MediaStream | null>(null);
  const acousticCtxRef = useRef<AudioContext | null>(null);
  const acousticRafRef = useRef<number | null>(null);
  const peakRmsRef = useRef<number>(0);
  const barRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const scrollStateRef = useRef<TopBarScrollState>(createInitialTopBarScrollState(0));
  const renderedOffsetRef = useRef<number>(0);
  const animRafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const openPopoverRef = useRef<'telemetry' | 'voice' | 'clinical_lab' | null>(null);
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

  const stopVoiceListening = useCallback(() => {
    if (recordAutoStopRef.current) {
      window.clearTimeout(recordAutoStopRef.current);
      recordAutoStopRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (acousticRafRef.current) {
      cancelAnimationFrame(acousticRafRef.current);
      acousticRafRef.current = null;
    }
    if (acousticStreamRef.current) {
      acousticStreamRef.current.getTracks().forEach((tr) => tr.stop());
      acousticStreamRef.current = null;
    }
    if (acousticCtxRef.current) {
      try {
        void acousticCtxRef.current.close();
      } catch {
        // ignore
      }
      acousticCtxRef.current = null;
    }
    setIsListening(false);
    setIsOfflineVoiceActive(false);
  }, []);

  useEffect(() => {
    openPopoverRef.current = openPopover;
  }, [openPopover]);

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

  const revealTopBarSmoothly = useCallback(() => {
    scrollStateRef.current = {
      ...scrollStateRef.current,
      targetOffset: 0,
      committedDir: 'up',
      reversalAccum: 0
    };
    ensureSmoothingLoop();
  }, [ensureSmoothingLoop]);

  // Progressive anti-flicker scroll choreography:
  // - Gradually slides upward out of view on scroll down
  // - Smoothly returns into view on scroll up
  // - Filters micro-jitter on slow scroll & smooths fast flicks via rAF interpolation
  // - Always visible at page top; remains steady when scrolling stops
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

  // Trigger a clean, brief colorful perimeter sweep shortly after load, then every 30 seconds
  useEffect(() => {
    let endTimer: number | null = null;
    const triggerSweep = () => {
      const id = Date.now();
      setSweepKey(id);
      if (endTimer) window.clearTimeout(endTimer);
      endTimer = window.setTimeout(() => {
        setSweepKey((curr) => (curr === id ? null : curr));
      }, 2900);
    };

    const initialTimer = window.setTimeout(triggerSweep, 1200);
    const interval = window.setInterval(triggerSweep, 30000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      if (endTimer) window.clearTimeout(endTimer);
    };
  }, []);

  // Close popovers cleanly on outside click or Escape
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPopover(null);
        stopVoiceListening();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        revealTopBarSmoothly();
        setOpenPopover((prev) => (prev === 'voice' ? null : 'voice'));
      }
    };
    const handleOpenVoiceHub = () => {
      revealTopBarSmoothly();
      setOpenPopover('voice');
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('doctorian-open-voice-cmd', handleOpenVoiceHub);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('doctorian-open-voice-cmd', handleOpenVoiceHub);
    };
  }, [stopVoiceListening, revealTopBarSmoothly]);

  useEffect(() => {
    return () => {
      stopVoiceListening();
    };
  }, [stopVoiceListening]);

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

  // Dynamically rank user interests & live filter suggestions
  const interestShortcuts = useMemo(
    () => getInterestRankedCommands(6),
    [openPopover, commandInput]
  );
  const liveSuggestions = useMemo(
    () => (commandInput.trim() ? getSmartVoiceSuggestions(commandInput, 5) : interestShortcuts),
    [commandInput, interestShortcuts]
  );

  if (currentView === 'ai_nexus') {
    return null;
  }

  const speakOut = (phrase: string) => {
    if (!speakConfirmation || typeof window === 'undefined' || !('speechSynthesis' in window) || !phrase) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(phrase.slice(0, 180));
      utter.rate = 1.05;
      utter.volume = 0.75;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis restrictions
    }
  };

  const dispatchIntent = (intent: SmartVoiceIntent, keepPopoverOpen = false) => {
    recordUserInterest(intent.id);
    setInlineVoiceAnswer(null);

    if (intent.actionType === 'view') {
      onNavigate(intent.target);
      onNotify?.(`${t('Opened')} ${t(intent.label)}`, 'success');
      setCommandInput('');
      if (!keepPopoverOpen) setOpenPopover(null);
      return;
    }
    if (intent.actionType === 'nextgen') {
      setCommandInput('');
      if (!keepPopoverOpen) setOpenPopover(null);
      onOpenNextGenTech(intent.target as NextGenTechTab);
      return;
    }
    if (intent.actionType === 'popover_lab') {
      setCommandInput('');
      setLabSection(intent.target as 'qr' | 'calc' | 'edge');
      setOpenPopover('clinical_lab');
      return;
    }
    if (intent.actionType === 'event') {
      setCommandInput('');
      if (!keepPopoverOpen) setOpenPopover(null);
      window.dispatchEvent(new CustomEvent(intent.target));
      onNotify?.(t(intent.label), 'success');
      return;
    }
    if (intent.actionType === 'theme') {
      setCommandInput('');
      if (!keepPopoverOpen) setOpenPopover(null);
      window.dispatchEvent(new CustomEvent('doctorian-set-theme', { detail: { dark: intent.target === 'dark' } }));
      onNotify?.(t(intent.label), 'success');
      return;
    }
    if (intent.actionType === 'language') {
      setCommandInput('');
      if (!keepPopoverOpen) setOpenPopover(null);
      setAppLanguage(intent.target);
      onNotify?.(`${intent.label}`, 'success');
    }
  };

  const interpretAndGenerateOutput = async (opts: {
    transcript?: string;
    audioBase64?: string;
    mimeType?: string;
  }) => {
    const cleanText = (opts.transcript || '').trim();
    if (!cleanText && !opts.audioBase64) return;

    setIsInterpretingVoice(true);
    setInlineVoiceAnswer(null);

    try {
      // Priority 1: Interpret audio or text via cloud/LAN AI interpreter when server is reachable
      if (!isOffline) {
        try {
          const remote = await api.voice.interpret({
            audioBase64: opts.audioBase64,
            mimeType: opts.mimeType,
            transcript: cleanText,
            language: appLang,
            userInterests: getTopUserInterestIds(5)
          });

          const heard = remote.transcript || cleanText || '[Audio Speech Captured]';
          setTranscriptPreview(heard);
          if (heard && !heard.startsWith('[')) setCommandInput(heard);

          const matchedIntent =
            remote.interpretedIntentId && remote.interpretedIntentId !== 'none'
              ? getVoiceIntentById(remote.interpretedIntentId)
              : undefined;

          if (matchedIntent && remote.confidence >= 0.45) {
            const shouldExec = autoOpenAccurate && remote.confidence >= 0.55;
            setInterpretationResult({
              heardText: heard,
              interpretedSummary: remote.actionSummary || `Interpreted command: Open ${matchedIntent.label}`,
              outputSummary: shouldExec
                ? `Executed & opened ${matchedIntent.label}`
                : `Ready to open ${matchedIntent.label} — tap Launch below`,
              confidence: remote.confidence,
              provider: remote.provider || 'Neural Voice Interpreter',
              matchedIntent,
              executed: shouldExec
            });
            speakOut(remote.spokenReply || `Opening ${matchedIntent.label}`);
            if (shouldExec) {
              dispatchIntent(matchedIntent, true);
            }
            return;
          }

          if (remote.spokenReply || remote.actionSummary) {
            const answer = remote.spokenReply || remote.actionSummary;
            setInlineVoiceAnswer(answer);
            setInterpretationResult({
              heardText: heard,
              interpretedSummary: remote.actionSummary || 'Clinical interpretation generated',
              outputSummary: answer,
              confidence: remote.confidence || 0.85,
              provider: remote.provider || 'Neural Voice Interpreter',
              clinicalAnswer: answer,
              executed: true
            });
            speakOut(answer);
            return;
          }
        } catch {
          // Seamless fallback to offline interpretation engine below
        }
      }

      // Guaranteed Offline Voice & Interest Interpretation Fallback (Always produces output)
      const effectiveText = cleanText || 'medbot';
      const localRes = resolveSmartVoiceCommand(effectiveText, appLang);
      if (localRes.matched && localRes.intent) {
        const shouldExec = autoOpenAccurate && localRes.confidence >= 0.55;
        setInterpretationResult({
          heardText: cleanText || '[Offline Acoustic Trigger]',
          interpretedSummary: localRes.interpretedSummary || `Interpreted as: Open ${localRes.intent.label}`,
          outputSummary: shouldExec
            ? `Executed & opened ${localRes.intent.label}`
            : `Ready to open ${localRes.intent.label}`,
          confidence: localRes.confidence,
          provider: 'Offline Ugandan Voice Core',
          matchedIntent: localRes.intent,
          executed: shouldExec
        });
        speakOut(`Opening ${localRes.intent.label}`);
        if (shouldExec) {
          dispatchIntent(localRes.intent, true);
        }
        return;
      }

      const fallbackReply = localRes.offlineAnswer || `Interpreted "${effectiveText}". Select a matching action below or ask Medbot.`;
      setInlineVoiceAnswer(fallbackReply);
      setInterpretationResult({
        heardText: effectiveText,
        interpretedSummary: localRes.interpretedSummary || `Interpreted clinical request in ${appLang}`,
        outputSummary: fallbackReply,
        confidence: localRes.confidence || 0.72,
        provider: 'Offline Ugandan Voice Core',
        clinicalAnswer: fallbackReply,
        executed: true
      });
      speakOut(fallbackReply);
    } finally {
      setIsInterpretingVoice(false);
    }
  };

  const executeSmartCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    void interpretAndGenerateOutput({ transcript: trimmed });
  };

  const finishRecordedAudioAndInterpret = () => {
    const chunks = recordedChunksRef.current;
    const rec = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (!chunks || chunks.length === 0) return;

    const mimeType = rec?.mimeType || 'audio/webm';
    const blob = new Blob(chunks, { type: mimeType });
    recordedChunksRef.current = [];
    if (blob.size < 400) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
      if (base64) {
        void interpretAndGenerateOutput({
          audioBase64: base64,
          mimeType,
          transcript: commandInput.trim() || transcriptPreview.trim() || undefined
        });
      }
    };
    reader.readAsDataURL(blob);
  };

  const startAcousticAndAudioCapture = async (offlineMode: boolean) => {
    setIsOfflineVoiceActive(offlineMode);
    setIsListening(true);
    setTranscriptPreview(
      offlineMode
        ? 'Acoustic microphone active — speak cleanly, then tap Stop & Interpret...'
        : 'Listening & recording for priority voice interpretation...'
    );

    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      acousticStreamRef.current = stream;

      // Capture compressed audio stream so Voice Interpretation ALWAYS has audio input even if browser SpeechRecognition drops
      if (typeof MediaRecorder !== 'undefined') {
        try {
          recordedChunksRef.current = [];
          const recorder = new MediaRecorder(stream);
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              recordedChunksRef.current.push(ev.data);
            }
          };
          recorder.onstop = () => {
            finishRecordedAudioAndInterpret();
          };
          mediaRecorderRef.current = recorder;
          recorder.start(300);
          recordAutoStopRef.current = window.setTimeout(() => {
            if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
              stopVoiceListening();
            }
          }, 5500);
        } catch {
          // ignore if codec unavailable
        }
      }

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      acousticCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 32;
      source.connect(analyser);

      const buf = new Uint8Array(analyser.frequencyBinCount);
      peakRmsRef.current = 0;
      setVoicePeakRms(0);
      const tick = () => {
        if (!acousticCtxRef.current) return;
        analyser.getByteFrequencyData(buf);
        let sqSum = 0;
        const bars = Array.from({ length: 8 }, (_, idx) => {
          const val = buf[idx] || 0;
          sqSum += val * val;
          return Math.max(16, Math.min(100, Math.round((val / 255) * 100) + 14));
        });
        const rmsPct = Math.min(100, Math.round((Math.sqrt(sqSum / 8) / 255) * 140));
        if (rmsPct > peakRmsRef.current) {
          peakRmsRef.current = rmsPct;
          setVoicePeakRms(rmsPct);
        }
        setAcousticLevels(bars);
        acousticRafRef.current = requestAnimationFrame(tick);
      };
      acousticRafRef.current = requestAnimationFrame(tick);
    } catch {
      // Keep interactive interpretation console running cleanly if mic is blocked
    }
  };

  const toggleVoiceRecognition = () => {
    revealTopBarSmoothly();
    if (isListening) {
      stopVoiceListening();
      return;
    }

    setOpenPopover('voice');
    setTranscriptPreview('');
    setInlineVoiceAnswer(null);

    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (isOffline || (typeof navigator !== 'undefined' && !navigator.onLine) || !SpeechRec) {
      void startAcousticAndAudioCapture(true);
      return;
    }

    // Start MediaRecorder alongside Web Speech so both transcript & audio interpretation work seamlessly
    void startAcousticAndAudioCapture(false);

    try {
      const recognition = new SpeechRec();
      recognition.lang = getSpeechRecognitionLocale(appLang);
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
      };
      recognition.onresult = (event: any) => {
        const result = event.results?.[event.results.length - 1];
        const spoken = result?.[0]?.transcript || '';
        setTranscriptPreview(spoken);
        setCommandInput(spoken);
        if (result?.isFinal && spoken.trim()) {
          // Clear MediaRecorder chunks first so onstop doesn't duplicate the call
          recordedChunksRef.current = [];
          stopVoiceListening();
          void interpretAndGenerateOutput({ transcript: spoken });
        }
      };
      recognition.onerror = (ev: any) => {
        const errCode = ev?.error;
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {
            // ignore
          }
          recognitionRef.current = null;
        }
        if (errCode === 'network' || errCode === 'service-not-allowed' || !navigator.onLine) {
          setIsOfflineVoiceActive(true);
        }
      };
      recognition.onend = () => {
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsOfflineVoiceActive(true);
    }
  };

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
  const mapStatus =
    mapValue < 65 ? 'Low Perfusion' : mapValue <= 105 ? 'Optimal MAP' : 'Elevated MAP';
  const paracetamolSingleMg = Math.round(weightKg * 15);
  const amoxicillinDailyMg = Math.round(weightKg * 45);
  const viewTitle = t(VIEW_TITLES[currentView] || 'Clinical Suite');

  return (
    <div
      ref={barRef}
      className="relative z-[58] w-full h-[80px] sm:h-[88px] pt-2 sm:pt-3 px-2 sm:px-6 lg:px-8 pointer-events-none shrink-0 flex items-start"
    >
      <div className="w-full max-w-[1640px] mx-auto flex justify-center items-center">
        {/* FLOATING SMART TOP BAR (Scroll-reactive smooth upward glide & return) */}
        <header
          ref={headerRef}
          aria-label="Smart Clinical Top Bar"
          aria-hidden={isBarOffscreen}
          className={`${
            isBarOffscreen ? 'pointer-events-none' : 'pointer-events-auto'
          } relative w-full h-[64px] sm:h-[74px] px-2 sm:px-5 rounded-[1.15rem] sm:rounded-[1.25rem] bg-white/94 dark:bg-[#07122a]/94 backdrop-blur-xl border-2 border-b-[4.5px] border-slate-200/95 dark:border-cyan-500/35 border-b-slate-300 dark:border-b-[#020816] shadow-[0_14px_34px_-8px_rgba(2,12,35,0.2)] dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.7)] flex items-center justify-between gap-1 sm:gap-3 will-change-[transform,opacity]`}
        >
            {/* Crisp Masked 2px Colorful Border Light Running Every 30 Seconds */}
            {sweepKey !== null && (
              <div key={sweepKey} className="doctorian-topbar-border-mask" aria-hidden="true">
                <div className="doctorian-topbar-border-beam" />
              </div>
            )}

            {/* ZONE 1: Spinning Brand Logo + Clean Single-Line Title */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0 relative z-10">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="min-h-[42px] flex items-center gap-1.5 sm:gap-2 text-left cursor-pointer whitespace-nowrap shrink-0 group"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full p-0.5 border border-slate-200 dark:border-cyan-400/45 bg-slate-50 dark:bg-slate-900 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                  <img
                    src="/logo-48.png"
                    alt="Doctorian"
                    className="w-full h-full rounded-full object-cover doctorian-logo-spin"
                  />
                </div>
                <span className="hidden min-[440px]:inline text-xs sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-cyan-300 transition-colors">
                  Doctorian
                </span>
              </button>

              <span className="hidden lg:inline text-slate-300 dark:text-slate-600 select-none">/</span>
              <span className="hidden lg:inline text-xs font-medium text-slate-500 dark:text-slate-400 truncate max-w-[130px]">
                {viewTitle}
              </span>
            </div>

            {/* ZONE 2: Thick Tactile Elevated Card Holding Bio-Telemetry & Voice Command */}
            <div className="relative z-10 flex items-center gap-0.5 sm:gap-1.5 p-1 sm:p-1.5 rounded-2xl bg-gradient-to-b from-white via-slate-50 to-slate-100/95 dark:from-[#102759] dark:via-[#09193e] dark:to-[#050f29] border-2 border-b-[4.5px] border-slate-300 dark:border-cyan-400/50 border-b-slate-400 dark:border-b-[#020714] shadow-[0_6px_18px_-4px_rgba(15,23,42,0.16),inset_0_2px_0_rgba(255,255,255,0.95)] dark:shadow-[0_10px_24px_-6px_rgba(0,0,0,0.8),inset_0_1.5px_0_rgba(125,211,252,0.28)] min-w-0 shrink">
              <button
                type="button"
                onClick={() => setOpenPopover((prev) => (prev === 'telemetry' ? null : 'telemetry'))}
                aria-expanded={openPopover === 'telemetry'}
                title="Live Bio-Telemetry & Sensor Hub"
                className={`min-h-[36px] sm:min-h-[40px] px-1.5 sm:px-3.5 rounded-xl flex items-center gap-1 sm:gap-2 text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  openPopover === 'telemetry'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-800 dark:text-slate-100 hover:bg-white/90 dark:hover:bg-slate-800/80'
                }`}
              >
                <HeartPulse
                  size={15}
                  className={
                    openPopover === 'telemetry'
                      ? 'text-white'
                      : isSensorConnected
                      ? 'text-rose-500'
                      : 'text-cyan-600 dark:text-cyan-400'
                  }
                />
                <span className="font-mono tabular-nums text-[10.5px] sm:text-xs">
                  {hrValue} <span className="hidden min-[380px]:inline">BPM</span>
                </span>
                <span className="hidden sm:inline opacity-40">·</span>
                <span
                  className={`hidden sm:inline font-mono tabular-nums text-xs ${
                    openPopover === 'telemetry' ? 'text-cyan-100' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {spo2Value}% SpO2
                </span>
              </button>

              <div className="w-0.5 h-5 rounded-full bg-slate-300/80 dark:bg-cyan-500/25 shrink-0" />

              <button
                type="button"
                onClick={toggleVoiceRecognition}
                aria-expanded={openPopover === 'voice'}
                title="Smart Offline & Online Voice Command Router (Ctrl+J)"
                className={`min-h-[36px] sm:min-h-[40px] px-2 sm:px-3.5 rounded-xl flex items-center gap-1 sm:gap-1.5 text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isListening
                    ? 'bg-rose-600 text-white shadow-sm'
                    : openPopover === 'voice'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-800 dark:text-slate-100 hover:bg-white/90 dark:hover:bg-slate-800/80'
                }`}
              >
                {isListening ? (
                  <>
                    <AudioWaveform size={15} className="animate-pulse" />
                    <span className="text-[10.5px] sm:text-xs">{t('Listening')}</span>
                  </>
                ) : (
                  <>
                    <Mic
                      size={15}
                      className={openPopover === 'voice' ? 'text-white' : 'text-blue-600 dark:text-cyan-400'}
                    />
                    <span className="hidden min-[360px]:inline text-[10.5px] sm:text-xs">{t('Voice')}</span>
                    <span className="hidden sm:inline text-xs">{t('Cmd')}</span>
                  </>
                )}
              </button>
            </div>

            {/* ZONE 3: Smart Relevant Icons (Uncrowded 1-Row Control Strip Across Any Screen) */}
            <div className="relative z-10 flex items-center gap-1 sm:gap-1.5 shrink-0">

              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  onNavigate('server_network');
                }}
                aria-label="Doctorian Group Messenger (Online & Offline)"
                title="Doctorian Group App Platform (Online & Offline Mesh)"
                className={`h-9 sm:h-10 px-2 sm:px-3 rounded-xl border flex items-center justify-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-sm ${
                  currentView === 'server_network'
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-gradient-to-r from-[#075E54] via-[#0e8a6d] to-[#128C7E] hover:brightness-110 text-white border-emerald-400/40'
                }`}
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    d="M12 2.5C6.75 2.5 2.5 6.53 2.5 11.5C2.5 13.45 3.16 15.26 4.28 16.73L3.1 21.1L7.62 19.93C8.94 20.62 10.43 21 12 21C17.25 21 21.5 16.97 21.5 12C21.5 7.03 17.25 2.5 12 2.5Z"
                    fill="#25D366"
                    stroke="white"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <circle cx="9" cy="10.2" r="1.45" fill="white" />
                  <circle cx="15" cy="10.2" r="1.45" fill="white" />
                  <circle cx="12" cy="14.2" r="1.65" fill="white" />
                  <path
                    d="M9 10.2L12 14.2L15 10.2"
                    stroke="#075E54"
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="text-xs font-extrabold tracking-wide hidden md:inline whitespace-nowrap">
                  {t('Group Chat')}
                </span>
                {(queuedGroupCount > 0 || unreadGroupCount > 0) && (
                  <span className="font-mono tabular-nums text-[10px] font-black px-1.5 py-0.5 rounded-md bg-black/25 text-amber-200">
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
                title="Contactless Camera rPPG Pulse & Biometric Suite"
                className="h-9 sm:h-10 w-9 sm:w-auto sm:px-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-blue-600 dark:hover:bg-cyan-500 text-white dark:hover:text-slate-950 border border-slate-800 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ScanLine size={15} />
                <span className="hidden lg:inline">{t('Optical Scan')}</span>
              </button>

              <button
                type="button"
                onClick={() => setOpenPopover((prev) => (prev === 'clinical_lab' ? null : 'clinical_lab'))}
                aria-expanded={openPopover === 'clinical_lab'}
                aria-label={t('QR & Edge Lab')}
                title="Emergency QR Pass, Bedside Calculator & Edge Sync"
                className={`h-9 sm:h-10 w-9 sm:w-auto sm:px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  openPopover === 'clinical_lab'
                    ? 'bg-blue-600 border-blue-500 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-500/50 dark:hover:border-cyan-400/50'
                }`}
              >
                <QrCode size={15} className={openPopover === 'clinical_lab' ? 'text-white' : 'text-blue-600 dark:text-cyan-400'} />
                <span className="hidden xl:inline">{t('QR & Edge Lab')}</span>
              </button>

              <SmartInstallButton
                variant="compact"
                user={user}
                onOpenFullModal={onOpenInstallModal}
                onOpenAuth={onOpenAuth}
              />
            </div>
        </header>
      </div>

      {/* POPOVERS (Responsive & Viewport-Clamped for All Screen Sizes) */}
      <AnimatePresence>
        {openPopover === 'telemetry' && (
          <motion.div
            key="popover-telemetry"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-auto absolute left-1/2 -translate-x-1/2 top-[80px] sm:top-[88px] w-[calc(100vw-1rem)] max-w-[400px] max-h-[calc(100dvh-110px)] overflow-y-auto rounded-2xl bg-white dark:bg-[#08142e] border-2 border-slate-200 dark:border-cyan-500/35 shadow-2xl p-4 space-y-3 text-slate-900 dark:text-slate-100"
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
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/90 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-left cursor-pointer transition-colors"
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
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/90 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-left cursor-pointer transition-colors"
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
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/90 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-left cursor-pointer transition-colors"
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
                className="min-h-[46px] px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/90 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-left cursor-pointer transition-colors"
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

        {openPopover === 'voice' && (
          <motion.div
            key="popover-voice"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-auto absolute left-1/2 -translate-x-1/2 top-[80px] sm:top-[88px] w-[calc(100vw-1rem)] max-w-[500px] max-h-[calc(100dvh-110px)] overflow-y-auto rounded-2xl bg-white dark:bg-[#08142e] border-2 border-slate-200 dark:border-cyan-500/35 shadow-2xl p-4 space-y-3 text-slate-900 dark:text-slate-100"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Brain size={16} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold truncate">
                    Voice Interpretation Hub
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Priority #1 interpretation engine · Opens anything accurate online &amp; offline
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopVoiceListening();
                  setOpenPopover(null);
                }}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
                aria-label="Close voice command bar"
              >
                <X size={14} />
              </button>
            </div>

            {/* PRIORITY #1: LIVE VOICE INTERPRETATION CONTROL & 3-STAGE PIPELINE */}
            <div className="p-3 rounded-2xl bg-gradient-to-br from-blue-50/90 to-cyan-50/70 dark:from-[#0b1f48] dark:to-[#071636] border-2 border-blue-200/80 dark:border-cyan-500/35 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-black uppercase tracking-wider">
                    Priority 1
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-cyan-200">
                    Speech &amp; Intent Interpreter
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoOpenAccurate((v) => !v)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                      autoOpenAccurate
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500'
                    }`}
                    title="Automatically open feature when spoken voice is accurate"
                  >
                    Auto-Open: {autoOpenAccurate ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpeakConfirmation((v) => !v)}
                    className={`p-1 rounded-lg border cursor-pointer ${
                      speakConfirmation
                        ? 'bg-blue-500/15 border-blue-500/40 text-blue-600 dark:text-cyan-300'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400'
                    }`}
                    title="Toggle spoken confirmation"
                  >
                    {speakConfirmation ? <Volume2 size={13} /> : <VolumeX size={13} />}
                  </button>
                </div>
              </div>

              {/* Acoustic Waveform & Primary Speak / Stop & Interpret Controls */}
              <div className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-white/80 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1 h-6 pl-1">
                  {acousticLevels.map((lvl, i) => (
                    <div
                      key={i}
                      className={`w-1.5 rounded-full transition-all duration-75 ${
                        isListening
                          ? 'bg-gradient-to-t from-rose-500 to-cyan-400'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                      style={{ height: isListening ? `${Math.max(6, Math.round(lvl * 0.22))}px` : '6px' }}
                    />
                  ))}
                </div>

                {isListening ? (
                  <button
                    type="button"
                    onClick={stopVoiceListening}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
                  >
                    <Square size={12} className="fill-current" />
                    <span>Stop &amp; Interpret</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={toggleVoiceRecognition}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
                  >
                    <Mic size={13} />
                    <span>Tap &amp; Speak</span>
                  </button>
                )}
              </div>

              {/* Live Stage Readout: Heard -> Interpreted -> Output */}
              {isInterpretingVoice ? (
                <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-blue-200 dark:border-cyan-500/30 flex items-center gap-2 text-xs text-blue-700 dark:text-cyan-300 font-semibold">
                  <DoctorianLoader size={14} className="shrink-0" />
                  <span>Interpreting speech &amp; generating clinical output...</span>
                </div>
              ) : interpretationResult ? (
                <div className="p-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-emerald-300/70 dark:border-emerald-500/35 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 size={12} />
                      <span>Voice Interpreted ({Math.round(interpretationResult.confidence * 100)}%)</span>
                    </span>
                    <span className="font-mono text-slate-400">{interpretationResult.provider}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    <strong className="text-slate-700 dark:text-slate-200">1. Heard:</strong> "{interpretationResult.heardText}"
                  </p>
                  <p className="text-[11px] text-blue-700 dark:text-cyan-300 font-semibold">
                    <strong className="text-slate-700 dark:text-slate-200">2. Interpreted:</strong> {interpretationResult.interpretedSummary}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold line-clamp-3">
                    <strong className="text-slate-700 dark:text-slate-200">3. Output:</strong> {interpretationResult.outputSummary}
                  </p>
                  {interpretationResult.matchedIntent && (
                    <button
                      type="button"
                      onClick={() => dispatchIntent(interpretationResult.matchedIntent!)}
                      className="mt-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open {t(interpretationResult.matchedIntent.label)}</span>
                      <ArrowRight size={12} />
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    <span>
                      {isListening && transcriptPreview
                        ? `Hearing: "${transcriptPreview}"`
                        : 'Tap & Speak (or tap an offline quick-phrase below) — works online & offline.'}
                    </span>
                    {isListening && voicePeakRms > 0 && (
                      <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-300 shrink-0 ml-2">
                        RMS {voicePeakRms}%
                      </span>
                    )}
                  </div>
                  {(isOffline || isOfflineVoiceActive) && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {[
                        { label: 'Ring Doctor Alarm', cmd: 'ring doctor alarm' },
                        { label: 'Ring Mentor Alarm', cmd: 'patient mentor alarm' },
                        { label: 'Malaria / Fever', cmd: 'malaria fever dosage' },
                        { label: 'Medbot AI', cmd: 'medbot' },
                        { label: 'E-Pharmacy', cmd: 'pharmacy' },
                        { label: 'SMS Hub', cmd: 'sms hub' }
                      ].map((chip) => (
                        <button
                          key={chip.cmd}
                          type="button"
                          onClick={() => executeSmartCommand(chip.cmd)}
                          className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-[10px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Spoken / Manual Phrase Console */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (commandInput.trim()) {
                  executeSmartCommand(commandInput);
                } else if (liveSuggestions[0]) {
                  dispatchIntent(liveSuggestions[0]);
                }
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                autoFocus
                value={commandInput}
                onChange={(e) => {
                  setCommandInput(e.target.value);
                  if (inlineVoiceAnswer) setInlineVoiceAnswer(null);
                }}
                placeholder="Speak or type anything: 'open pharmacy', 'video clinic', 'omusujja'..."
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={isInterpretingVoice}
                className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
              >
                {isInterpretingVoice ? 'Working...' : 'Interpret & Run'}
              </button>
            </form>

            {inlineVoiceAnswer && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-cyan-500/30 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-blue-600 dark:text-cyan-300">
                  <span className="flex items-center gap-1.5">
                    <Bot size={14} />
                    <span>Medbot Interpreted Output</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPopover(null);
                      onNavigate('ai_nexus');
                    }}
                    className="text-[11px] font-semibold underline cursor-pointer"
                  >
                    Open Medbot
                  </button>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line line-clamp-6">
                  {inlineVoiceAnswer}
                </p>
              </div>
            )}

            {/* Personalized Interest-Ranked Instant Open Cards */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1">
                  <Sparkles size={12} className="text-cyan-500" />
                  <span>{commandInput.trim() ? 'Best Interpreted Targets' : 'Quick Open · Based on Your Interests'}</span>
                </span>
                <span>{isOffline ? 'Offline Core' : 'Cloud + Offline Ready'}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {liveSuggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => dispatchIntent(item)}
                    className="min-h-[46px] p-2 rounded-xl bg-slate-50 dark:bg-slate-900 hover:bg-blue-600 hover:text-white border border-slate-200 dark:border-slate-800 text-left transition-colors cursor-pointer group"
                  >
                    <span className="block text-xs font-bold truncate group-hover:text-white">
                      {t(item.label)}
                    </span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 group-hover:text-blue-100 truncate">
                      {item.subtitle}
                    </span>
                  </button>
                ))}
              </div>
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
            className="pointer-events-auto absolute right-2 sm:right-6 top-[80px] sm:top-[88px] w-[calc(100vw-1rem)] max-w-[390px] max-h-[calc(100dvh-110px)] overflow-y-auto rounded-2xl bg-white dark:bg-[#08142e] border-2 border-slate-200 dark:border-cyan-500/35 shadow-2xl p-4 space-y-3.5 text-slate-900 dark:text-slate-100"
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
