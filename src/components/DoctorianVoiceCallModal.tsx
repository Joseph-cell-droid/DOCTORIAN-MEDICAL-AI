import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  Info,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Grid3X3,
  MessageSquare,
  PhoneOff,
  Headphones,
  Send,
  Radio,
  Languages,
  Copy,
  Check,
  FileText,
  Download,
  Video,
  X,
  WifiOff
} from 'lucide-react';
import { DoctorianLoader } from './DoctorianLoader';
import { speechEngine } from '../utils/speechEngine';
import { SUPPORTED_LANGUAGES, getAppLanguage, getLanguageFontProfile, normalizeLanguageCode } from '../utils/translations';
import { getSpeechLocaleForLanguage } from '../utils/voiceTranslator';
import {
  createCallRoomId,
  CrossLocationVoiceBroadcaster,
  generateAiVoiceCallReply,
  generatePostCallSoapSummary,
  getLocalPatientContext,
  playSoftCallTone,
  saveCallHistoryRecord,
  savePostCallSoapSummary,
  TelehealthWebRTCSession,
  CallTranscriptEntry,
  PostCallSoapSummary
} from '../utils/telehealthCallEngine';
import { UGANDAN_CLINICIAN_PERSONAS } from '../utils/ugandanMedicalLexicon';

interface DoctorianVoiceCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToVideo?: () => void;
  initialRoomId?: string;
  initialPeerName?: string;
  initialPeerSubtitle?: string;
  initialPeerAvatar?: string;
}

const QUICK_LANGUAGES = [
  'Auto-Detect',
  'English',
  'Luganda',
  'Swahili',
  'Acholi',
  'Runyankole',
  'Lusoga',
  'Iteso',
  'Lugbara',
  'Kinyarwanda',
  'Lingala',
  'French',
  'Arabic',
  'Spanish',
  'Hindi',
  'Mandarin'
];

export const DoctorianVoiceCallModal: React.FC<DoctorianVoiceCallModalProps> = ({
  isOpen,
  onClose,
  onSwitchToVideo,
  initialRoomId
}) => {
  const [selectedLanguage, setSelectedLanguage] = useState<string>(() => {
    const appLang = normalizeLanguageCode(getAppLanguage());
    if (appLang.startsWith('English')) return 'English';
    return appLang || 'English';
  });
  const [customLanguageInput, setCustomLanguageInput] = useState('');
  const [activeSheet, setActiveSheet] = useState<'none' | 'chat' | 'keypad' | 'info' | 'soap'>('none');
  const [activeSoap, setActiveSoap] = useState<PostCallSoapSummary | null>(null);
  const [copiedSoap, setCopiedSoap] = useState(false);

  // Call Media & Broadcast Controls
  const [isMicOn, setIsMicOn] = useState<boolean>(true);
  const [isSpeakerOn, setIsSpeakerOn] = useState<boolean>(true);
  const [isBroadcastingLive, setIsBroadcastingLive] = useState<boolean>(true);
  const [broadcastChannel, setBroadcastChannel] = useState<string>('global_voice_broadcast');
  const [lastRemoteBroadcaster, setLastRemoteBroadcaster] = useState<string | null>(null);
  const [dtmfDigits, setDtmfDigits] = useState<string>('');
  const [callSeconds, setCallSeconds] = useState(0);
  const [startedAt] = useState(() => new Date().toISOString());
  const [roomId, setRoomId] = useState(() => initialRoomId || createCallRoomId());
  const [joinRoomInput, setJoinRoomInput] = useState('');
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(() =>
    typeof window !== 'undefined' && (localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine)
  );

  // Live FFT Waveform & AI Voice State
  const [audioBars, setAudioBars] = useState<number[]>(() => Array(29).fill(18));
  const [micAmplitude, setMicAmplitude] = useState<number>(0);
  const [interimSpoken, setInterimSpoken] = useState<string>('');
  const [isAiSpeaking, setIsAiSpeaking] = useState<boolean>(false);
  const [isThinking, setIsThinking] = useState<boolean>(false);
  const [currentPromptLine, setCurrentPromptLine] = useState<string>('How can I help you today?');
  const [activeTranscript, setActiveTranscript] = useState<CallTranscriptEntry[]>([
    {
      id: 'voice-ai-init',
      speaker: 'Doctor',
      speakerName: 'Doctorian AI',
      text: 'How can I help you today? You can speak to me in any language.',
      time: '00:00'
    }
  ]);
  const [voiceInputText, setVoiceInputText] = useState('');
  const [patientCtx] = useState(() => getLocalPatientContext());
  const [statusNotice, setStatusNotice] = useState<string>('Voice Call in Progress');

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const webrtcRef = useRef<TelehealthWebRTCSession | null>(null);
  const broadcasterRef = useRef<CrossLocationVoiceBroadcaster | null>(null);
  const rafRef = useRef<number | null>(null);
  const speakPhaseRef = useRef<number>(0);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const transcriptRef = useRef<CallTranscriptEntry[]>(activeTranscript);

  useEffect(() => {
    transcriptRef.current = activeTranscript;
  }, [activeTranscript]);

  // Format HH:MM:SS cleanly as shown in the Voice Call design
  const formatHms = (secs: number) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = secs % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  useEffect(() => {
    const syncNet = () => {
      setIsOfflineMode(localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine);
    };
    window.addEventListener('online', syncNet);
    window.addEventListener('offline', syncNet);
    window.addEventListener('offline_forced_changed', syncNet);
    return () => {
      window.removeEventListener('online', syncNet);
      window.removeEventListener('offline', syncNet);
      window.removeEventListener('offline_forced_changed', syncNet);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    playSoftCallTone('connect');
    const timer = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  // WebRTC Peer Audio + Cross-Location WebSocket Voice Broadcast Relay
  useEffect(() => {
    if (!isOpen) return;
    const session = new TelehealthWebRTCSession({
      roomId,
      mode: 'voice',
      onRemoteStream: (stream) => {
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = stream;
          remoteAudioRef.current.muted = !isSpeakerOn;
          void remoteAudioRef.current.play().catch(() => {});
        }
        setStatusNotice(`Voice Linked · Room ${roomId}`);
      },
      onStateChange: (st) => {
        if (st === 'connected') setStatusNotice(`Live Voice Broadcast · Room ${roomId}`);
      }
    });
    session.startListening();
    webrtcRef.current = session;

    const broadcaster = new CrossLocationVoiceBroadcaster({
      roomId,
      channelName: broadcastChannel,
      onPeerVoiceChunk: ({ fromName }) => {
        setLastRemoteBroadcaster(fromName);
      }
    });
    broadcaster.startListeningForBroadcasts(isSpeakerOn);
    broadcasterRef.current = broadcaster;

    if (isBroadcastingLive && isMicOn) {
      void broadcaster.startBroadcast({
        fromName: patientCtx.name,
        targetRole: 'all',
        channelName: broadcastChannel
      });
    }

    return () => {
      broadcaster.dispose();
      broadcasterRef.current = null;
      session.close();
      webrtcRef.current = null;
    };
  }, [isOpen, roomId]);

  useEffect(() => {
    broadcasterRef.current?.setSpeakerEnabled(isSpeakerOn);
    if (remoteAudioRef.current) remoteAudioRef.current.muted = !isSpeakerOn;
  }, [isSpeakerOn]);

  useEffect(() => {
    broadcasterRef.current?.setMuted(!isMicOn);
  }, [isMicOn]);

  useEffect(() => {
    if (!isOpen || !broadcasterRef.current) return;
    broadcasterRef.current.updateChannel(broadcastChannel);
    if (isBroadcastingLive && isMicOn) {
      void broadcasterRef.current.startBroadcast({
        fromName: patientCtx.name,
        targetRole: 'all',
        channelName: broadcastChannel
      });
    } else {
      broadcasterRef.current.stopBroadcast();
    }
  }, [isOpen, isBroadcastingLive, isMicOn, broadcastChannel, patientCtx.name]);

  useEffect(() => {
    if (isOpen) return;
    speechEngine.stopListening();
    speechEngine.stopSpeaking();
    speechEngine.stopMicrophoneAnalyser();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, [isOpen]);

  // Process spoken/typed query strictly with Doctorian AI (in any chosen language)
  const processAiVoiceQuery = useCallback(
    async (spokenText: string) => {
      const cleaned = spokenText.trim();
      if (!cleaned) return;

      setInterimSpoken('');
      const stamp = formatHms(callSeconds);
      const userEntry: CallTranscriptEntry = {
        id: `pt-v-${Date.now()}`,
        speaker: 'Patient',
        speakerName: patientCtx.name,
        text: cleaned,
        time: stamp
      };
      setActiveTranscript((prev) => [...prev, userEntry]);
      setIsThinking(true);
      setCurrentPromptLine(`“${cleaned}”`);

      const history = transcriptRef.current.map((t) => ({
        role: (t.speaker === 'Patient' ? 'user' : 'assistant') as 'user' | 'assistant',
        text: t.text
      }));

      const { reply, offlineUsed } = await generateAiVoiceCallReply({
        query: cleaned,
        language: selectedLanguage,
        conversationHistory: history,
        patientName: patientCtx.name,
        vitals: patientCtx.vitals,
        forceOffline: isOfflineMode
      });

      setIsThinking(false);
      setCurrentPromptLine(reply);
      setStatusNotice(
        offlineUsed
          ? `Voice Call in Progress · Offline AI (${selectedLanguage})`
          : `Voice Call in Progress`
      );

      const aiEntry: CallTranscriptEntry = {
        id: `ai-v-${Date.now()}`,
        speaker: 'Doctor',
        speakerName: 'Doctorian AI',
        text: reply,
        time: formatHms(callSeconds + 1)
      };
      setActiveTranscript((prev) => [...prev, aiEntry]);

      if (isSpeakerOn) {
        const bcp = getSpeechLocaleForLanguage(selectedLanguage) || getLanguageFontProfile(selectedLanguage).bcp47 || 'en-US';
        speechEngine.speak(reply, {
          rate: 0.98,
          lang: bcp,
          onStart: () => setIsAiSpeaking(true),
          onEnd: () => setIsAiSpeaking(false),
          onError: () => setIsAiSpeaking(false)
        });
      }
    },
    [callSeconds, isOfflineMode, isSpeakerOn, patientCtx.name, patientCtx.vitals, selectedLanguage]
  );

  // Genuine Web Audio FFT Spectrum + Continuous Multilingual STT
  useEffect(() => {
    if (!isOpen) return;

    if (!isMicOn) {
      speechEngine.stopListening();
      speechEngine.stopMicrophoneAnalyser();
      setInterimSpoken('');
      setMicAmplitude(0);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);

      if (isAiSpeaking) {
        const timer = window.setInterval(() => {
          speakPhaseRef.current += 0.36;
          const p = speakPhaseRef.current;
          setAudioBars(
            Array.from({ length: 29 }, (_, idx) => {
              const distFromCenter = Math.abs(idx - 14) / 14;
              const envelope = Math.pow(1 - distFromCenter, 1.35);
              return Math.max(8, Math.round(10 + envelope * 82 * (0.4 + 0.6 * Math.abs(Math.sin(p + idx * 0.42)))));
            })
          );
        }, 65);
        return () => window.clearInterval(timer);
      }

      setAudioBars(
        Array.from({ length: 29 }, (_, idx) => {
          const distFromCenter = Math.abs(idx - 14) / 14;
          return Math.max(8, Math.round(12 + (1 - distFromCenter) * 28));
        })
      );
      return;
    }

    let cancelled = false;
    const freqBins = new Uint8Array(32);
    let lastDraw = 0;

    void speechEngine.setupMicrophoneAnalyser().then((analyser) => {
      if (cancelled) return;
      const tick = (now: number) => {
        if (cancelled) return;
        rafRef.current = requestAnimationFrame(tick);
        if (now - lastDraw < 65) return;
        lastDraw = now;

        if (isAiSpeaking) {
          speakPhaseRef.current += 0.36;
          const p = speakPhaseRef.current;
          setAudioBars(
            Array.from({ length: 29 }, (_, idx) => {
              const distFromCenter = Math.abs(idx - 14) / 14;
              const envelope = Math.pow(1 - distFromCenter, 1.3);
              return Math.max(10, Math.round(12 + envelope * 85 * (0.45 + 0.55 * Math.abs(Math.sin(p + idx * 0.45)))));
            })
          );
          return;
        }

        if (analyser) {
          speechEngine.getAnalyserData(freqBins);
          let sum = 0;
          const nextBars = Array.from({ length: 29 }, (_, idx) => {
            const distFromCenter = Math.abs(idx - 14) / 14;
            const envelope = 0.25 + 0.75 * (1 - distFromCenter);
            const raw = freqBins[Math.abs(idx - 14) % 16] || 0;
            sum += raw;
            return Math.max(10, Math.min(100, Math.round((raw / 255) * 95 * envelope + 12 * envelope)));
          });
          setAudioBars(nextBars);
          setMicAmplitude(Math.min(1, sum / (29 * 130)));
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    });

    const sttLang =
      selectedLanguage === 'Auto-Detect'
        ? (navigator.language || 'en-US')
        : getSpeechLocaleForLanguage(selectedLanguage) || getLanguageFontProfile(selectedLanguage).bcp47 || 'en-US';

    if (speechEngine.isSTTSupported()) {
      speechEngine.startListening(
        {
          onResult: (spoken, isFinal) => {
            if (isFinal && spoken.trim().length > 1) {
              void processAiVoiceQuery(spoken);
            } else if (spoken.trim().length > 0) {
              setInterimSpoken(spoken);
            }
          },
          onError: (err) => {
            if (err === 'not-allowed') {
              setIsMicOn(false);
              setCurrentPromptLine('Tap Chat or allow microphone to speak');
            }
          }
        },
        { continuous: true, lang: sttLang }
      );
    }

    return () => {
      cancelled = true;
      speechEngine.stopListening();
      speechEngine.stopMicrophoneAnalyser();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen, isMicOn, isAiSpeaking, selectedLanguage, processAiVoiceQuery]);

  const handlePlayDtmfTone = (key: string) => {
    setDtmfDigits((prev) => (prev + key).slice(-14));
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const map: Record<string, [number, number]> = {
        '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
        '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
        '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
        '*': [941, 1209], '0': [941, 1336], '#': [941, 1477]
      };
      const [f1, f2] = map[key] || [941, 1336];
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.frequency.value = f1;
      osc2.frequency.value = f2;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.15);
      osc2.stop(ctx.currentTime + 0.15);
      setTimeout(() => void ctx.close().catch(() => {}), 250);
    } catch {}
  };

  const handleGenerateSoap = useCallback(() => {
    const generated = generatePostCallSoapSummary({
      roomId,
      mode: 'voice',
      durationSec: callSeconds,
      patientName: patientCtx.name,
      clinician: {
        ...UGANDAN_CLINICIAN_PERSONAS[0],
        name: 'Doctorian AI',
        specialty: `Multilingual AI Voice (${selectedLanguage})`
      },
      language: selectedLanguage,
      vitals: patientCtx.vitals,
      transcript: activeTranscript
    });
    savePostCallSoapSummary(generated);
    setActiveSoap(generated);
    setActiveSheet('soap');
    return generated;
  }, [activeTranscript, callSeconds, patientCtx.name, patientCtx.vitals, roomId, selectedLanguage]);

  const handleHangUp = () => {
    speechEngine.stopSpeaking();
    speechEngine.stopListening();
    speechEngine.stopMicrophoneAnalyser();
    playSoftCallTone('end');

    const summaryNote = generatePostCallSoapSummary({
      roomId,
      mode: 'voice',
      durationSec: callSeconds,
      patientName: patientCtx.name,
      clinician: {
        ...UGANDAN_CLINICIAN_PERSONAS[0],
        name: 'Doctorian AI',
        specialty: `Multilingual AI Voice (${selectedLanguage})`
      },
      language: selectedLanguage,
      vitals: patientCtx.vitals,
      transcript: activeTranscript
    });
    savePostCallSoapSummary(summaryNote);
    saveCallHistoryRecord({
      id: `call_${Date.now()}`,
      mode: 'voice',
      startedAt,
      durationSec: callSeconds,
      peerName: 'Doctorian AI',
      peerSpecialty: `AI Voice Companion (${selectedLanguage})`,
      language: selectedLanguage,
      roomId,
      summary: `SOAP (${summaryNote.trajectory}, NEWS2 ${summaryNote.news2Score}) · Doctorian AI`,
      transcript: activeTranscript
    });
    onClose();
  };

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeTranscript.length]);

  if (!isOpen) return null;

  const statusHeadline = isAiSpeaking
    ? 'Speaking...'
    : isThinking
    ? 'Thinking...'
    : isMicOn
    ? 'Listening...'
    : 'Mic Muted';

  const displayPromptText = isThinking
    ? 'Preparing your response...'
    : interimSpoken
    ? `“${interimSpoken}”`
    : currentPromptLine;

  return (
    <div
      className="fixed inset-0 z-[150] h-screen h-[100dvh] w-screen text-white flex flex-col justify-between overflow-hidden select-none"
      style={{
        background: 'radial-gradient(circle at 50% 38%, #0a2a75 0%, #051644 45%, #02081f 100%)'
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Doctorian AI Voice Call"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* FUTURISTIC ROYAL-BLUE WAVE RIBBONS & DOTTED MATRICES (Matching Uploaded Photo) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {/* Diagonal flowing luminous blue ribbons */}
        <svg viewBox="0 0 430 932" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-75">
          <defs>
            <linearGradient id="dvcWave1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.05" />
              <stop offset="50%" stopColor="#2563eb" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id="dvcWave2" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#1d4ed8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0.1" />
            </linearGradient>
          </defs>
          <path d="M-40 600 Q 120 490 250 670 T 480 560 L 480 950 L -40 950 Z" fill="url(#dvcWave1)" />
          <path d="M-40 650 Q 150 790 290 610 T 480 680 L 480 950 L -40 950 Z" fill="url(#dvcWave2)" />
          <path d="M-40 610 Q 110 510 245 680 T 470 570" fill="none" stroke="#38bdf8" strokeOpacity="0.32" strokeWidth="2" />
          <path d="M-40 680 Q 160 810 310 630 T 470 700" fill="none" stroke="#60a5fa" strokeOpacity="0.25" strokeWidth="1.5" />
        </svg>

        {/* Subtle glowing dot matrices at top-right & bottom-left */}
        <div
          className="absolute top-28 right-0 w-24 h-44 opacity-35"
          style={{
            backgroundImage: 'radial-gradient(#38bdf8 1.4px, transparent 1.4px)',
            backgroundSize: '10px 10px'
          }}
        />
        <div
          className="absolute bottom-24 left-0 w-24 h-36 opacity-30"
          style={{
            backgroundImage: 'radial-gradient(#38bdf8 1.4px, transparent 1.4px)',
            backgroundSize: '10px 10px'
          }}
        />
      </div>

      {/* TOP BAR: Back < · Centered Heart ECG "Doctorian / Your Health Companion" · Info i */}
      <header className="relative z-20 pt-[calc(env(safe-area-inset-top,0px)+14px)] px-4 sm:px-8 pb-2 flex items-start justify-between shrink-0">
        <button
          type="button"
          onClick={handleHangUp}
          aria-label="Leave AI voice call"
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#0a1d4d]/75 hover:bg-[#112c6e] backdrop-blur-md border border-cyan-300/25 flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
        >
          <ChevronLeft size={21} />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 p-1.5 shadow-[0_0_20px_rgba(37,99,235,0.65)] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 32 32" className="w-full h-full text-white" fill="none">
                <path
                  d="M16 28s-10-6.2-10-14.2C6 9.5 9.2 6.5 12.8 6.5c2 0 3.2 1.1 3.2 1.1s1.2-1.1 3.2-1.1C22.8 6.5 26 9.5 26 13.8 26 21.8 16 28 16 28Z"
                  fill="currentColor"
                  fillOpacity="0.28"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path
                  d="M7.5 16h4.2l1.8-4 2.6 8 2.1-5.2 1.4 1.2h4.9"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="text-left">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white leading-none">Doctorian</h1>
              <p className="text-[11px] sm:text-xs text-cyan-200/90 italic mt-0.5 leading-none">Your Health Companion</p>
            </div>
          </div>
          {/* Thin cyan luminous divider underline */}
          <div className="w-40 sm:w-48 h-[1.5px] mt-2.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent opacity-80" />
        </div>

        <button
          type="button"
          onClick={() => setActiveSheet((s) => (s === 'info' ? 'none' : 'info'))}
          aria-label="Call info, languages and live broadcast"
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full backdrop-blur-md border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
            activeSheet === 'info'
              ? 'bg-cyan-500 text-slate-950 border-cyan-300'
              : 'bg-[#0a1d4d]/75 hover:bg-[#112c6e] text-white border-cyan-300/25'
          }`}
        >
          <Info size={18} />
        </button>
      </header>

      {/* MAIN CENTERSTAGE: Green Status Pill + HH:MM:SS + 3D Multi-Axis Spinning App Logo + Equalizer + AI Prompt + Listening Pill */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-evenly px-4 sm:px-8 text-center max-w-xl w-full mx-auto py-1">
        {/* Call Status Pill & Large HH:MM:SS Timer */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#071947]/80 border border-cyan-400/30 shadow-[0_0_20px_rgba(37,99,235,0.3)] backdrop-blur-md">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22c55e] shadow-[0_0_10px_#22c55e]" />
            <span className="text-xs sm:text-sm font-medium text-white tracking-wide">{statusNotice}</span>
            {isOfflineMode && <WifiOff size={12} className="text-amber-300 ml-1" />}
          </div>
          <p className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-white tracking-wider drop-shadow-md">
            {formatHms(callSeconds)}
          </p>
        </div>

        {/* CENTER ORBITAL RINGS WITH REAL DOCTORIAN APP LOGO SPINNING & TURNING ON ALL 3D SIDES */}
        <div
          className="relative flex items-center justify-center w-44 h-44 sm:w-52 sm:h-52 my-1"
          style={{ perspective: 950 }}
        >
          {/* Outer diffused cobalt glow */}
          <div
            className="absolute inset-0 rounded-full pointer-events-none transition-transform duration-150"
            style={{
              background: 'radial-gradient(circle, rgba(56,189,248,0.35) 0%, rgba(37,99,235,0.18) 45%, transparent 72%)',
              transform: `scale(${isAiSpeaking ? 1.16 : 1 + micAmplitude * 0.22})`
            }}
          />

          {/* Orbiting outer light ring */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 11, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-1 rounded-full border border-cyan-400/30 pointer-events-none"
          >
            <span className="absolute top-1/2 -left-1 -translate-y-1/2 w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_10px_#67e8f9]" />
            <span className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 rounded-full bg-blue-300 shadow-[0_0_10px_#93c5fd]" />
          </motion.div>

          {/* Dashed inner orbital ring */}
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 15, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-4 rounded-full border border-dashed border-cyan-300/35 pointer-events-none"
          />

          {/* Glowing Cyan Medallion containing the 3D Spinning & All-Sides-Turning Real App Logo */}
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-[#061844]/90 border-2 border-cyan-300/85 shadow-[0_0_40px_rgba(34,211,238,0.55),inset_0_0_24px_rgba(59,130,246,0.4)] flex items-center justify-center overflow-hidden">
            <motion.div
              animate={{
                rotateX: [0, 360],
                rotateY: [0, 360],
                rotateZ: [0, 360]
              }}
              transition={{
                duration: isAiSpeaking ? 5.5 : 8.5,
                repeat: Infinity,
                ease: 'linear'
              }}
              style={{ transformStyle: 'preserve-3d' }}
              className="w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center"
            >
              <img
                src="/logo.png"
                alt="Doctorian App Logo"
                className="w-full h-full object-contain drop-shadow-[0_0_16px_rgba(56,189,248,0.6)]"
              />
            </motion.div>
          </div>
        </div>

        {/* DOCTORIAN AI LABEL + STATUS + LIVE WAVEFORM + PROMPT CAPSULE + LISTENING PILL */}
        <div className="w-full flex flex-col items-center gap-2.5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
              Doctorian AI
            </h2>
            <p className="text-xs sm:text-sm text-cyan-200 font-medium mt-0.5">
              {statusHeadline}
              <span className="text-cyan-300/80"> · {selectedLanguage}</span>
            </p>
          </div>

          {/* Symmetric Royal-Blue / Cyan Voice Waveform Bars */}
          <div className="flex items-center justify-center gap-[3px] sm:gap-1 h-12 sm:h-14 w-full max-w-xs" aria-hidden="true">
            {audioBars.map((val, idx) => (
              <div
                key={idx}
                className="w-[3px] sm:w-1 rounded-full transition-all duration-75 bg-gradient-to-t from-blue-600 via-cyan-400 to-sky-200 shadow-[0_0_6px_rgba(56,189,248,0.45)]"
                style={{ height: `${Math.max(10, val)}%` }}
              />
            ))}
          </div>

          {/* Live AI Speech / Question Capsule */}
          <div
            className="w-full max-w-sm rounded-2xl bg-[#091f56]/75 backdrop-blur-md border border-cyan-400/25 px-4 py-2.5 flex items-center justify-center gap-2.5 shadow-lg"
            dir={getLanguageFontProfile(selectedLanguage).dir}
          >
            <div className="flex items-center gap-[2px] h-4 shrink-0" aria-hidden="true">
              {[45, 85, 60, 100, 50].map((h, i) => (
                <span
                  key={i}
                  className="w-[2.5px] rounded-full bg-cyan-300"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
            <p className="text-xs sm:text-sm text-white font-medium line-clamp-2 text-center">
              {displayPromptText}
            </p>
          </div>

          {/* Interactive Headphones "Listening..." Pill with Side Arcs */}
          <div className="flex items-center justify-center gap-2.5 pt-0.5">
            <span className="text-cyan-400/75 text-lg font-light select-none" aria-hidden="true">((</span>
            <button
              type="button"
              onClick={() => setIsMicOn((v) => !v)}
              className={`px-5 py-2 rounded-full border backdrop-blur-md flex items-center gap-2 text-xs sm:text-sm font-medium cursor-pointer transition-all active:scale-95 ${
                isMicOn
                  ? 'bg-[#0b2666]/85 border-cyan-400/50 text-white shadow-[0_0_24px_rgba(56,189,248,0.3)]'
                  : 'bg-slate-900/80 border-rose-400/50 text-rose-200'
              }`}
            >
              {isThinking ? (
                <DoctorianLoader size={15} />
              ) : (
                <Headphones size={15} className={isMicOn ? 'text-cyan-300' : 'text-rose-300'} />
              )}
              <span>{isMicOn ? 'Listening...' : 'Mic Muted'}</span>
            </button>
            <span className="text-cyan-400/75 text-lg font-light select-none" aria-hidden="true">))</span>
          </div>

          {lastRemoteBroadcaster && (
            <p className="text-[11px] text-emerald-300 flex items-center gap-1.5">
              <Radio size={12} className="animate-pulse" />
              <span>Receiving live voice broadcast from {lastRemoteBroadcaster}</span>
            </p>
          )}
        </div>
      </main>

      {/* SLIDE-UP SHEET FOR CHAT / KEYPAD / ANY-LANGUAGE / VOICE BROADCAST / SOAP */}
      <AnimatePresence>
        {activeSheet !== 'none' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.16 }}
            className="relative z-30 w-full max-w-md mx-auto px-3.5 pb-2"
          >
            <div className="rounded-3xl bg-[#061439]/95 backdrop-blur-2xl border border-cyan-400/25 p-4 space-y-3 max-h-[44dvh] overflow-y-auto shadow-2xl">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-cyan-400/20 text-xs">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'chat', label: 'AI Chat & Lang' },
                      { id: 'keypad', label: 'Keypad & Broadcast' },
                      { id: 'info', label: 'Call Info' },
                      { id: 'soap', label: 'SOAP' }
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        if (tab.id === 'soap') handleGenerateSoap();
                        else setActiveSheet(tab.id);
                      }}
                      className={`px-2.5 py-1 rounded-full font-semibold whitespace-nowrap cursor-pointer ${
                        activeSheet === tab.id ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSheet('none')}
                  aria-label="Close panel"
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
                >
                  <X size={14} />
                </button>
              </div>

              {/* TAB: MULTILINGUAL AI CHAT & ANY-LANGUAGE SELECTOR */}
              {activeSheet === 'chat' && (
                <div className="space-y-2.5 text-xs">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-cyan-200">
                      <span className="flex items-center gap-1 font-semibold">
                        <Languages size={13} />
                        Speak or chat in ANY language:
                      </span>
                      <span className="font-mono text-emerald-300">{selectedLanguage}</span>
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                      {QUICK_LANGUAGES.map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setSelectedLanguage(lang)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 cursor-pointer ${
                            selectedLanguage === lang
                              ? 'bg-cyan-400 text-slate-950 font-bold'
                              : 'bg-white/10 text-slate-200 hover:bg-white/20'
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={customLanguageInput}
                        onChange={(e) => setCustomLanguageInput(e.target.value)}
                        placeholder="Type any language (e.g. Runyoro, Somali, French, Zulu)..."
                        className="flex-1 min-w-0 bg-white/10 border border-cyan-400/25 rounded-full px-3 py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!customLanguageInput.trim()) return;
                          setSelectedLanguage(customLanguageInput.trim());
                          setCustomLanguageInput('');
                        }}
                        className="px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-semibold cursor-pointer"
                      >
                        Set
                      </button>
                    </div>
                  </div>

                  <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                    {activeTranscript.map((entry) => (
                      <div
                        key={entry.id}
                        className={`p-2 rounded-2xl ${
                          entry.speaker === 'Patient'
                            ? 'bg-blue-600/30 text-white ml-6'
                            : 'bg-white/10 text-cyan-50 mr-6'
                        }`}
                      >
                        <span className="font-semibold text-[10px] text-cyan-300 block">{entry.speakerName}</span>
                        <p>{entry.text}</p>
                      </div>
                    ))}
                    <div ref={transcriptEndRef} />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (voiceInputText.trim() && !isThinking) {
                        void processAiVoiceQuery(voiceInputText);
                        setVoiceInputText('');
                      }
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={voiceInputText}
                      onChange={(e) => setVoiceInputText(e.target.value)}
                      placeholder={`Ask Doctorian AI in ${selectedLanguage}...`}
                      className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-white/10 border border-cyan-400/25 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isThinking || !voiceInputText.trim()}
                      className="w-9 h-9 rounded-full bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              )}

              {/* TAB: KEYPAD + CROSS-LOCATION LIVE VOICE BROADCAST */}
              {activeSheet === 'keypad' && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between bg-white/5 rounded-2xl px-3 py-2 border border-cyan-400/20">
                    <div>
                      <p className="font-semibold text-white flex items-center gap-1.5">
                        <Radio size={13} className={isBroadcastingLive ? 'text-emerald-400 animate-pulse' : 'text-slate-400'} />
                        Live Network Voice Broadcast
                      </p>
                      <p className="text-[10px] text-cyan-200/80">
                        Streams real voice across locations · Channel: {broadcastChannel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsBroadcastingLive((v) => !v)}
                      className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                        isBroadcastingLive ? 'bg-emerald-500 text-white' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {isBroadcastingLive ? 'LIVE ON' : 'OFF'}
                    </button>
                  </div>

                  {dtmfDigits && (
                    <div className="text-center font-mono text-base font-bold text-cyan-300 tracking-widest bg-white/5 rounded-xl py-1">
                      {dtmfDigits}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handlePlayDtmfTone(k)}
                        className="py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-mono font-bold text-sm cursor-pointer active:scale-95 transition-transform"
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB: CALL INFO & ROOM LINKING */}
              {activeSheet === 'info' && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between bg-white/5 rounded-2xl px-3 py-2">
                    <div>
                      <p className="text-[10px] text-cyan-200/70 uppercase">Broadcast / Voice Room</p>
                      <p className="font-mono font-bold text-sm text-cyan-300">{roomId}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(roomId);
                        setCopiedRoom(true);
                        setTimeout(() => setCopiedRoom(false), 1800);
                      }}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 cursor-pointer"
                    >
                      {copiedRoom ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      <span>{copiedRoom ? 'Copied' : 'Copy ID'}</span>
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinRoomInput}
                      onChange={(e) => setJoinRoomInput(e.target.value)}
                      placeholder="Join another voice broadcast Room ID..."
                      className="flex-1 min-w-0 bg-white/10 rounded-full px-3.5 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!joinRoomInput.trim()) return;
                        const nextRoom = joinRoomInput.trim().toUpperCase();
                        setRoomId(nextRoom);
                        setBroadcastChannel(`voice_room_${nextRoom}`);
                        setJoinRoomInput('');
                        setStatusNotice(`Broadcasting Live · Room ${nextRoom}`);
                      }}
                      className="px-4 py-2 rounded-full bg-cyan-400 text-slate-950 font-bold cursor-pointer"
                    >
                      Link
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-cyan-200 font-semibold block">All Supported Languages</label>
                    <select
                      value={selectedLanguage}
                      onChange={(e) => setSelectedLanguage(e.target.value)}
                      className="w-full bg-[#091c4d] border border-cyan-400/30 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      {QUICK_LANGUAGES.map((l) => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                      {SUPPORTED_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>{l.nativeLabel}</option>
                      ))}
                    </select>
                  </div>

                  {onSwitchToVideo && (
                    <button
                      type="button"
                      onClick={onSwitchToVideo}
                      className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Video size={14} />
                      <span>Connect Online Doctor Video Assessment</span>
                    </button>
                  )}
                </div>
              )}

              {/* TAB: SOAP NOTE */}
              {activeSheet === 'soap' && activeSoap && (
                <div className="space-y-2.5 text-xs">
                  <p className="font-mono text-[11px] text-cyan-300">
                    NEWS2 {activeSoap.news2Score}/20 · qSOFA {activeSoap.qsofaScore}/3 · {activeSoap.trajectory}
                  </p>
                  <div className="space-y-1 text-slate-100 leading-relaxed">
                    <p><strong className="text-cyan-300">S:</strong> {activeSoap.subjective}</p>
                    <p><strong className="text-cyan-300">O:</strong> {activeSoap.objective}</p>
                    <p><strong className="text-cyan-300">A:</strong> {activeSoap.assessment}</p>
                    <p><strong className="text-cyan-300">P:</strong> {activeSoap.plan}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeSoap.fullText);
                        setCopiedSoap(true);
                        setTimeout(() => setCopiedSoap(false), 1800);
                      }}
                      className="py-2 rounded-full bg-white/10 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedSoap ? <Check size={13} className="text-emerald-400" /> : <FileText size={13} />}
                      <span>{copiedSoap ? 'Copied' : 'Copy SOAP'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([activeSoap.fullText], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `Doctorian_AI_Voice_SOAP_${roomId}.txt`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="py-2 rounded-full bg-cyan-400 text-slate-950 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Export .TXT</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* BOTTOM 5-BUTTON DOCK: Speaker · Mute · Keypad · Chat · End Call */}
      <footer className="relative z-20 w-full max-w-md mx-auto px-3 sm:px-5 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] pt-1 shrink-0">
        <div className="rounded-[28px] bg-[#07163e]/85 backdrop-blur-2xl border border-cyan-400/25 shadow-2xl px-3 sm:px-4 py-2.5 grid grid-cols-5 gap-1">
          {/* 1. Speaker */}
          <button
            type="button"
            onClick={() => {
              if (isSpeakerOn) speechEngine.stopSpeaking();
              setIsSpeakerOn((v) => !v);
            }}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                isSpeakerOn
                  ? 'bg-[#17367d]/85 border border-cyan-400/35 text-white'
                  : 'bg-white text-slate-950'
              }`}
            >
              {isSpeakerOn ? <Volume2 size={19} /> : <VolumeX size={19} />}
            </span>
            <span className="text-[11px] font-medium text-white/90">Speaker</span>
          </button>

          {/* 2. Mute */}
          <button
            type="button"
            onClick={() => setIsMicOn((v) => !v)}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                isMicOn
                  ? 'bg-[#17367d]/85 border border-cyan-400/35 text-white'
                  : 'bg-white text-slate-950'
              }`}
            >
              {isMicOn ? <Mic size={19} /> : <MicOff size={19} />}
            </span>
            <span className="text-[11px] font-medium text-white/90">Mute</span>
          </button>

          {/* 3. Keypad */}
          <button
            type="button"
            onClick={() => setActiveSheet((s) => (s === 'keypad' ? 'none' : 'keypad'))}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                activeSheet === 'keypad'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-[#17367d]/85 border border-cyan-400/35 text-white'
              }`}
            >
              <Grid3X3 size={19} />
            </span>
            <span className="text-[11px] font-medium text-white/90">Keypad</span>
          </button>

          {/* 4. Chat */}
          <button
            type="button"
            onClick={() => setActiveSheet((s) => (s === 'chat' ? 'none' : 'chat'))}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                activeSheet === 'chat'
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-[#17367d]/85 border border-cyan-400/35 text-white'
              }`}
            >
              <MessageSquare size={19} />
            </span>
            <span className="text-[11px] font-medium text-white/90">Chat</span>
          </button>

          {/* 5. End Call */}
          <button
            type="button"
            onClick={handleHangUp}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white flex items-center justify-center shadow-[0_0_20px_rgba(239,68,68,0.5)] transition-all group-active:scale-90">
              <PhoneOff size={19} />
            </span>
            <span className="text-[11px] font-medium text-white/90">End Call</span>
          </button>
        </div>
      </footer>
    </div>
  );
};

export default DoctorianVoiceCallModal;
