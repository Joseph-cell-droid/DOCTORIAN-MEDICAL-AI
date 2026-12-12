import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Phone,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Video,
  X,
  Clock,
  Send,
  Copy,
  Check,
  MessageSquare,
  PhoneCall,
  BellRing,
  Sparkles,
  Languages,
  WifiOff,
  FileText,
  SlidersHorizontal,
  Plus,
  Trash2,
  Download,
  Lock,
  ChevronDown,
  UserPlus,
  MoreHorizontal
} from 'lucide-react';
import { api, type TelephonyContact } from '../api';
import { DoctorianLoader } from './DoctorianLoader';
import { triggerDoctorMentorCallAlarm } from '../utils/doctorMentorAlarmEngine';
import { UGANDAN_CLINICIAN_PERSONAS, ClinicianPersona } from '../utils/ugandanMedicalLexicon';
import {
  speechEngine,
  getVoiceCalibrationRules,
  addVoiceCalibrationRule,
  removeVoiceCalibrationRule,
  applyVoiceCalibration,
  type VoiceCalibrationRule
} from '../utils/speechEngine';
import { SUPPORTED_LANGUAGES, getAppLanguage, getLanguageFontProfile, normalizeLanguageCode } from '../utils/translations';
import {
  createCallRoomId,
  generateClinicalCallReply,
  generatePostCallSoapSummary,
  getCallHistoryRecords,
  getGreetingForLanguage,
  getLocalPatientContext,
  getSavedSoapSummaries,
  playSoftCallTone,
  saveCallHistoryRecord,
  savePostCallSoapSummary,
  TelehealthWebRTCSession,
  CallTranscriptEntry,
  PersistedCallRecord,
  PostCallSoapSummary
} from '../utils/telehealthCallEngine';

interface DoctorianVoiceCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToVideo?: () => void;
  initialRoomId?: string;
  initialPeerName?: string;
  initialPeerSubtitle?: string;
  initialPeerAvatar?: string;
}

const VOICE_BCP47_MAP: Record<string, { stt: string; tts: string }> = {
  English: { stt: 'en-US', tts: 'en-US' },
  Swahili: { stt: 'sw-KE', tts: 'sw-KE' },
  Luganda: { stt: 'en-UG', tts: 'en-UG' },
  Acholi: { stt: 'en-UG', tts: 'en-UG' },
  Runyankole: { stt: 'en-UG', tts: 'en-UG' },
  French: { stt: 'fr-FR', tts: 'fr-FR' },
  Spanish: { stt: 'es-ES', tts: 'es-ES' },
  Arabic: { stt: 'ar-SA', tts: 'ar-SA' }
};

export const DoctorianVoiceCallModal: React.FC<DoctorianVoiceCallModalProps> = ({
  isOpen,
  onClose,
  onSwitchToVideo,
  initialRoomId,
  initialPeerName,
  initialPeerSubtitle,
  initialPeerAvatar
}) => {
  const [selectedClinician, setSelectedClinician] = useState<ClinicianPersona>(UGANDAN_CLINICIAN_PERSONAS[0]);
  const [selectedLanguage, setSelectedLanguage] = useState<string>(() => {
    const appLang = normalizeLanguageCode(getAppLanguage());
    if (appLang === 'Acholi-Luo') return 'Acholi';
    if (appLang === 'Runyankole-Rukiga') return 'Runyankole';
    if (appLang.startsWith('English')) return 'English';
    return appLang;
  });
  const [selectedVoiceRate, setSelectedVoiceRate] = useState<'normal' | 'clear' | 'calm'>('normal');
  const [liveVoiceTranslate, setLiveVoiceTranslate] = useState<boolean>(true);
  const [activeSheet, setActiveSheet] = useState<'none' | 'transcript' | 'soap' | 'contacts' | 'accent'>('none');
  const [activeSoap, setActiveSoap] = useState<PostCallSoapSummary | null>(null);
  const [savedSoaps, setSavedSoaps] = useState<PostCallSoapSummary[]>(() => getSavedSoapSummaries());
  const [copiedSoap, setCopiedSoap] = useState(false);
  const [calibrationRules, setCalibrationRules] = useState<VoiceCalibrationRule[]>(() => getVoiceCalibrationRules());
  const [spokenAliasInput, setSpokenAliasInput] = useState('');
  const [clinicalTargetInput, setClinicalTargetInput] = useState('');
  const [testPhrasePreview, setTestPhrasePreview] = useState<string>('');

  // Call Media & WebRTC Controls
  const [isMicOn, setIsMicOn] = useState<boolean>(() => Boolean(initialRoomId));
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [showCaptions, setShowCaptions] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [startedAt] = useState(() => new Date().toISOString());
  const [roomId] = useState(() => initialRoomId || createCallRoomId());
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(() =>
    typeof window !== 'undefined' && (localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine)
  );

  // Genuine Live Audio FFT Spectrum & Speech Recognition State
  const [audioBars, setAudioBars] = useState<number[]>(Array(24).fill(14));
  const [micAmplitude, setMicAmplitude] = useState<number>(0);
  const [interimSpoken, setInterimSpoken] = useState<string>('');
  const [isClinicianSpeaking, setIsClinicianSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [activeTranscript, setActiveTranscript] = useState<CallTranscriptEntry[]>(() => {
    const g = getGreetingForLanguage(UGANDAN_CLINICIAN_PERSONAS[0], 'English');
    return [
      {
        id: 'voice-init-1',
        speaker: 'Doctor',
        speakerName: UGANDAN_CLINICIAN_PERSONAS[0].name,
        text: g.primary,
        translatedText: g.translation,
        time: '00:00'
      }
    ];
  });
  const [liveSubtitle, setLiveSubtitle] = useState<{ primary: string; translated?: string }>(() => {
    const g = getGreetingForLanguage(UGANDAN_CLINICIAN_PERSONAS[0], 'English');
    return { primary: g.primary, translated: g.translation };
  });
  const [voiceInputText, setVoiceInputText] = useState('');
  const [patientCtx] = useState(() => getLocalPatientContext());
  const [callHistory, setCallHistory] = useState<PersistedCallRecord[]>(() => getCallHistoryRecords());
  const [statusNotice, setStatusNotice] = useState<string>('Gemini Live Voice Studio ready. Tap Speak or orb to talk.');

  // Registered Doctors & Patients Telephony + Auto-SMS State
  const [directory, setDirectory] = useState<{
    doctors: TelephonyContact[];
    patients: TelephonyContact[];
    emergency: TelephonyContact[];
  }>({ doctors: [], patients: [], emergency: [] });
  const [directoryTab, setDirectoryTab] = useState<'doctor' | 'patient'>('doctor');
  const [selectedContact, setSelectedContact] = useState<TelephonyContact | null>(null);
  const [pairedNotifyId, setPairedNotifyId] = useState<string>('');
  const [customSmsText, setCustomSmsText] = useState<string>('');
  const [isPlacingCallSms, setIsPlacingCallSms] = useState<boolean>(false);

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const webrtcRef = useRef<TelehealthWebRTCSession | null>(null);
  const rafRef = useRef<number | null>(null);
  const speakPhaseRef = useRef<number>(0);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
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

    let cancelled = false;
    void api.telephony.getDirectory().then((dir) => {
      if (cancelled) return;
      setDirectory(dir);
      setSelectedContact((prev) => prev || dir.doctors[0] || dir.patients[0] || null);
    });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const session = new TelehealthWebRTCSession({
      roomId,
      mode: 'voice',
      onRemoteStream: (stream) => {
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = stream;
        }
        setStatusNotice(`Peer voice audio linked in Room ${roomId}.`);
      },
      onStateChange: (st) => {
        if (st === 'ringing') setStatusNotice(`Ringing peer in Room ${roomId}...`);
        if (st === 'connected') setStatusNotice(`Connected · Encrypted Voice Room ${roomId}.`);
      }
    });
    session.startListening();
    webrtcRef.current = session;
    return () => {
      session.close();
      webrtcRef.current = null;
    };
  }, [isOpen, roomId]);

  useEffect(() => {
    if (isOpen) return;
    speechEngine.stopListening();
    speechEngine.stopSpeaking();
    speechEngine.stopMicrophoneAnalyser();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, [isOpen]);

  const speakRate = selectedVoiceRate === 'clear' ? 0.88 : selectedVoiceRate === 'calm' ? 0.92 : 1.0;

  const processVoiceQuery = useCallback(
    async (spokenText: string) => {
      const cleaned = spokenText.trim();
      if (!cleaned) return;

      setInterimSpoken('');
      const userEntry: CallTranscriptEntry = {
        id: `pt-v-${Date.now()}`,
        speaker: 'Patient',
        speakerName: patientCtx.name,
        text: cleaned,
        time: formatTimer(callSeconds)
      };
      setActiveTranscript((prev) => [...prev, userEntry]);
      setIsThinking(true);
      setStatusNotice(
        liveVoiceTranslate && selectedLanguage !== 'English'
          ? `Translating speech & consulting in ${selectedLanguage}...`
          : `Consulting ${selectedClinician.name}...`
      );

      const { reply, translation, offlineUsed } = await generateClinicalCallReply({
        query: cleaned,
        clinician: selectedClinician,
        language: selectedLanguage,
        patientName: patientCtx.name,
        vitals: patientCtx.vitals,
        forceOffline: isOfflineMode
      });

      setIsThinking(false);
      const translatedLine = liveVoiceTranslate && selectedLanguage !== 'English' ? translation : undefined;
      setLiveSubtitle({ primary: reply, translated: translatedLine });
      setStatusNotice(
        offlineUsed
          ? `Gemini Live Voice (${selectedLanguage}) · Offline Clinical Engine`
          : `Gemini Live Voice (${selectedLanguage}) · Active`
      );

      const docEntry: CallTranscriptEntry = {
        id: `doc-v-${Date.now()}`,
        speaker: 'Doctor',
        speakerName: selectedClinician.name,
        text: reply,
        translatedText: translatedLine,
        time: formatTimer(callSeconds + 1)
      };
      setActiveTranscript((prev) => [...prev, docEntry]);

      if (isSpeakerOn) {
        const spokenOutput = translatedLine && liveVoiceTranslate ? translatedLine : reply;
        const bcp = VOICE_BCP47_MAP[selectedLanguage]?.tts || getLanguageFontProfile(selectedLanguage).bcp47;
        speechEngine.speak(spokenOutput, {
          rate: speakRate,
          lang: bcp,
          onStart: () => setIsClinicianSpeaking(true),
          onEnd: () => setIsClinicianSpeaking(false),
          onError: () => setIsClinicianSpeaking(false)
        });
      }
    },
    [
      callSeconds,
      isOfflineMode,
      isSpeakerOn,
      liveVoiceTranslate,
      patientCtx.name,
      patientCtx.vitals,
      selectedClinician,
      selectedLanguage,
      speakRate
    ]
  );

  // Genuine Web Audio FFT Spectrum + Continuous Speech-to-Text when Mic Active
  useEffect(() => {
    if (!isOpen) return;

    if (!isMicOn) {
      speechEngine.stopListening();
      speechEngine.stopMicrophoneAnalyser();
      setInterimSpoken('');
      setMicAmplitude(0);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);

      if (isClinicianSpeaking) {
        const timer = window.setInterval(() => {
          speakPhaseRef.current += 0.35;
          const p = speakPhaseRef.current;
          setAudioBars(
            Array.from({ length: 24 }, (_, idx) => {
              const envelope = Math.sin((idx / 23) * Math.PI);
              return Math.round(18 + envelope * 58 * (0.45 + 0.55 * Math.abs(Math.sin(p + idx * 0.45))));
            })
          );
        }, 65);
        return () => window.clearInterval(timer);
      }

      setAudioBars(Array(24).fill(14));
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
        if (now - lastDraw < 60) return; // ~16 fps smooth metering
        lastDraw = now;

        if (analyser) {
          speechEngine.getAnalyserData(freqBins);
          let sum = 0;
          const nextBars = Array.from({ length: 24 }, (_, i) => {
            const raw = freqBins[i % 16] || 0;
            sum += raw;
            return Math.max(14, Math.min(100, Math.round((raw / 255) * 95) + 12));
          });
          setAudioBars(nextBars);
          setMicAmplitude(Math.min(1, sum / (24 * 160)));
        } else {
          setAudioBars(Array(24).fill(22));
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    });

    const sttLang = VOICE_BCP47_MAP[selectedLanguage]?.stt || getLanguageFontProfile(selectedLanguage).bcp47 || 'en-US';
    if (speechEngine.isSTTSupported()) {
      speechEngine.startListening(
        {
          onResult: (spoken, isFinal) => {
            if (isFinal && spoken.trim().length > 1) {
              void processVoiceQuery(spoken);
            } else {
              setInterimSpoken(spoken);
            }
          },
          onError: (err) => {
            if (err === 'not-allowed') {
              setStatusNotice('Microphone permission blocked — use text input or allow mic access.');
              setIsMicOn(false);
            }
          }
        },
        { continuous: true, lang: sttLang }
      );
    } else {
      setStatusNotice('Live audio visualizer active (use text box if STT unavailable in this browser).');
    }

    return () => {
      cancelled = true;
      speechEngine.stopListening();
      speechEngine.stopMicrophoneAnalyser();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen, isMicOn, isClinicianSpeaking, selectedLanguage, processVoiceQuery]);

  const handleGenerateSoap = useCallback(() => {
    const generated = generatePostCallSoapSummary({
      roomId,
      mode: 'voice',
      durationSec: callSeconds,
      patientName: patientCtx.name,
      clinician: selectedClinician,
      language: selectedLanguage,
      vitals: patientCtx.vitals,
      transcript: activeTranscript
    });
    const updated = savePostCallSoapSummary(generated);
    setActiveSoap(generated);
    setSavedSoaps(updated);
    setActiveSheet('soap');
    setStatusNotice(`Post-call SOAP summary generated for Room ${roomId}.`);
    return generated;
  }, [activeTranscript, callSeconds, patientCtx.name, patientCtx.vitals, roomId, selectedClinician, selectedLanguage]);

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
      clinician: selectedClinician,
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
      peerName: selectedClinician.name,
      peerSpecialty: selectedClinician.specialty,
      language: selectedLanguage,
      roomId,
      summary: `SOAP (${summaryNote.trajectory}, NEWS2 ${summaryNote.news2Score}) · ${selectedClinician.name}`,
      transcript: activeTranscript
    });
    setCallHistory(getCallHistoryRecords());
    onClose();
  };

  const triggerCallAndAutoSms = async () => {
    if (!selectedContact) return;
    setIsPlacingCallSms(true);
    playSoftCallTone('ring');
    webrtcRef.current?.sendRoomInvite(selectedContact.role === 'patient' ? 'patient' : 'doctor', selectedContact.name);

    try {
      const smsNote = customSmsText.trim() || `Doctorian Gemini Live Voice consultation in Room ${roomId} with ${selectedContact.name}.`;
      await api.telephony.callAndSms({
        roomId,
        callMode: 'voice',
        calleeId: selectedContact.id,
        calleeName: selectedContact.name,
        calleeRole: selectedContact.role,
        calleePhone: selectedContact.phone,
        autoSendSms: true,
        customSmsMessage: smsNote,
        notifyPatientId: selectedContact.role !== 'patient' && pairedNotifyId ? pairedNotifyId : undefined,
        notifyDoctorId: selectedContact.role === 'patient' && pairedNotifyId ? pairedNotifyId : undefined
      });
      setStatusNotice(`Voice Call & Auto-SMS sent to ${selectedContact.name} (${selectedContact.phone}).`);
      setCustomSmsText('');
    } catch (err: any) {
      setStatusNotice(`Call queued (${err?.message || 'Offline SMS relay active'}).`);
    } finally {
      setIsPlacingCallSms(false);
    }
  };

  const handleTriggerEscalationAlarm = async () => {
    await triggerDoctorMentorCallAlarm({
      targetRole: 'both',
      doctorName: selectedClinician.name,
      doctorPhone: selectedContact?.role === 'doctor' ? selectedContact.phone : null,
      senderName: patientCtx.name,
      priority: 'stat_emergency',
      reason: `Urgent Gemini Live voice escalation requested from Room ${roomId}`,
      vitals: {
        heartRate: patientCtx.vitals.hr,
        spo2: patientCtx.vitals.spo2
      }
    });
    setStatusNotice(`Emergency Doctor & Mentor alarm dispatched for Room ${roomId}.`);
  };

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeTranscript.length]);

  if (!isOpen) return null;

  const currentContacts = directoryTab === 'doctor' ? directory.doctors : directory.patients;
  const activeCallName = initialPeerName || selectedClinician.name;
  const activeCallSubtitle = initialPeerSubtitle || selectedClinician.specialty;
  const activeCallInitials = activeCallName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'DR';
  const callTimerLabel =
    callSeconds < 3 && !isClinicianSpeaking && !isMicOn
      ? 'Calling…'
      : isThinking
      ? 'Connecting reply…'
      : formatTimer(callSeconds);

  return (
    <div
      className="fixed inset-0 z-[140] bg-[#0b141a] text-white flex flex-col justify-between overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp-style Voice Call"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Warm WhatsApp ambient radial backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 34%, rgba(0, 168, 132, 0.16), rgba(11, 20, 26, 0.4) 55%, rgba(11, 20, 26, 1) 90%)'
        }}
      />

      {/* WHATSAPP TOP HEADER BAR (Clean, Friendly, Uncluttered) */}
      <header className="relative z-10 flex items-center justify-between gap-3 px-4 sm:px-8 pt-[calc(env(safe-area-inset-top,0px)+14px)] pb-2 shrink-0">
        <button
          type="button"
          onClick={handleHangUp}
          className="min-h-[44px] min-w-[44px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-white cursor-pointer transition-colors"
          aria-label="Minimize or leave call"
          title="Leave call"
        >
          <ChevronDown size={22} />
        </button>

        <div className="flex flex-col items-center text-center min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] text-[#8696a0] font-medium">
            <Lock size={11} className="text-[#00a884] shrink-0" />
            <span>End-to-end encrypted</span>
            {isOfflineMode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <WifiOff size={11} />
                  <span>Offline</span>
                </span>
              </>
            )}
          </div>
          <span className="text-[11px] text-[#8696a0] font-mono tabular-nums mt-0.5">
            {roomId}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !showCaptions;
              setShowCaptions(next);
              if (next) setLiveVoiceTranslate(true);
            }}
            aria-label="Toggle live captions"
            title={`Live translation (${selectedLanguage})`}
            className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              showCaptions
                ? 'bg-[#00a884] text-white'
                : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/90'
            }`}
          >
            <Languages size={18} />
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet((s) => (s === 'contacts' ? 'none' : 'contacts'))}
            aria-label="Add or call participant"
            title="Call & SMS Contacts"
            className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              activeSheet === 'contacts'
                ? 'bg-[#00a884] text-white'
                : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/90'
            }`}
          >
            <UserPlus size={18} />
          </button>
        </div>
      </header>

      {/* FRIENDLY WHATSAPP CENTER CONTACT STAGE */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-6 sm:px-10 text-center max-w-2xl w-full mx-auto space-y-5">
        {/* Caller Name & Friendly Call Status */}
        <div className="space-y-1">
          <h2 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight truncate max-w-[90vw]">
            {activeCallName}
          </h2>
          <p className="text-sm text-[#8696a0] font-medium">
            {activeCallSubtitle}
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums text-[#25d366]">{callTimerLabel}</span>
          </p>
        </div>

        {/* Circular Avatar Portrait with Voice-Reactive WhatsApp Ripples */}
        <div className="relative flex items-center justify-center my-2">
          <div
            className="absolute w-52 h-52 sm:w-60 sm:h-60 rounded-full border border-[#00a884]/25 transition-transform duration-150 pointer-events-none"
            style={{
              transform: `scale(${isClinicianSpeaking ? 1.12 : 1 + micAmplitude * 0.25})`
            }}
          />
          <div
            className="absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full bg-[#00a884]/10 transition-transform duration-150 pointer-events-none"
            style={{
              transform: `scale(${isClinicianSpeaking ? 1.08 : 1 + micAmplitude * 0.18})`
            }}
          />

          <motion.button
            type="button"
            onClick={() => setIsMicOn((v) => !v)}
            animate={{
              scale: isClinicianSpeaking ? [1, 1.04, 1] : isMicOn ? 1 + micAmplitude * 0.08 : 1
            }}
            transition={isClinicianSpeaking ? { repeat: Infinity, duration: 1.5 } : { duration: 0.14 }}
            aria-label={isMicOn ? 'Tap to mute microphone' : 'Tap to speak'}
            className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-[#202c33] border-2 border-[#00a884]/60 shadow-2xl overflow-hidden flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#25d366]"
          >
            {initialPeerAvatar ? (
              <img
                src={initialPeerAvatar}
                alt={activeCallName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-3xl sm:text-4xl font-semibold text-[#25d366] tracking-tight">
                {activeCallInitials}
              </span>
            )}
          </motion.button>
        </div>

        {/* Live Soft Soundwave Equalizer */}
        <div className="flex items-center justify-center gap-1 h-8 w-full max-w-xs" aria-hidden="true">
          {audioBars.slice(0, 18).map((val, idx) => (
            <div
              key={idx}
              className={`w-1 rounded-full transition-all duration-75 ${
                isClinicianSpeaking
                  ? 'bg-[#25d366]'
                  : isMicOn
                  ? 'bg-[#00a884]'
                  : 'bg-[#2a3942]'
              }`}
              style={{ height: `${Math.max(18, val)}%` }}
            />
          ))}
        </div>

        {/* Optional Live Translation / Caption Bubble */}
        {(showCaptions || interimSpoken || isThinking) && (
          <div className="w-full max-w-lg rounded-2xl bg-[#1f2c34]/85 backdrop-blur-md border border-white/10 px-4 py-3 text-center space-y-1.5">
            {isThinking ? (
              <p className="text-xs text-[#25d366] flex items-center justify-center gap-2">
                <DoctorianLoader size={13} />
                <span>{statusNotice}</span>
              </p>
            ) : interimSpoken ? (
              <p className="text-sm text-white leading-snug">“{interimSpoken}”</p>
            ) : (
              <>
                <p className="text-xs sm:text-sm text-white leading-relaxed line-clamp-3">
                  {liveSubtitle.primary}
                </p>
                {liveSubtitle.translated && liveVoiceTranslate && (
                  <p className="text-xs text-[#25d366] leading-snug line-clamp-2">
                    {selectedLanguage}: {liveSubtitle.translated}
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* ON-DEMAND SLIDE-UP SHEET (Only visible when user taps a lower tool button) */}
      <AnimatePresence>
        {activeSheet !== 'none' && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.16 }}
            className="relative z-20 w-full max-w-2xl mx-auto px-4 sm:px-6 pb-2"
          >
            <div className="bg-slate-950/95 backdrop-blur-xl border border-slate-800 rounded-2xl p-4 space-y-3 max-h-[42dvh] overflow-y-auto shadow-2xl">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800 text-xs">
                <span className="font-bold text-cyan-300 uppercase tracking-wider">
                  {activeSheet === 'transcript' && `Dialogue & Composer (${activeTranscript.length})`}
                  {activeSheet === 'soap' && `Post-Call SOAP Note · Room ${roomId}`}
                  {activeSheet === 'contacts' && `Registered Call & Auto-SMS · Room ${roomId}`}
                  {activeSheet === 'accent' && `Regional Accent Calibration (${calibrationRules.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSheet('none')}
                  className="text-slate-400 hover:text-white cursor-pointer flex items-center gap-1"
                >
                  <X size={14} />
                  <span>Hide</span>
                </button>
              </div>

              {activeSheet === 'transcript' && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {UGANDAN_CLINICIAN_PERSONAS.map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => {
                          setSelectedClinician(doc);
                          const g = getGreetingForLanguage(doc, selectedLanguage);
                          setLiveSubtitle({ primary: g.primary, translated: g.translation });
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 cursor-pointer border ${
                          doc.id === selectedClinician.id
                            ? 'bg-cyan-500/20 border-cyan-500/50 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        {doc.name}
                      </button>
                    ))}
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-2 pr-1 text-xs">
                    {activeTranscript.map((entry) => (
                      <div key={entry.id} className={entry.speaker === 'Doctor' ? 'text-slate-200' : 'text-cyan-300 text-right'}>
                        <span className="font-semibold">{entry.speakerName}: </span>
                        <span>{entry.text}</span>
                      </div>
                    ))}
                    <div ref={transcriptEndRef} />
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (voiceInputText.trim() && !isThinking) {
                        void processVoiceQuery(voiceInputText);
                        setVoiceInputText('');
                      }
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={voiceInputText}
                      onChange={(e) => setVoiceInputText(e.target.value)}
                      placeholder={`Ask ${selectedClinician.name} in ${selectedLanguage}...`}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      type="submit"
                      disabled={isThinking || !voiceInputText.trim()}
                      className="min-h-[38px] px-3.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                    >
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              )}

              {activeSheet === 'soap' && activeSoap && (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between font-mono tabular-nums text-[11px] text-cyan-300">
                    <span>NEWS2 {activeSoap.news2Score}/20 · qSOFA {activeSoap.qsofaScore}/3 · {activeSoap.trajectory}</span>
                    <button
                      type="button"
                      onClick={() => handleGenerateSoap()}
                      className="text-emerald-300 hover:text-emerald-200 font-sans font-semibold cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>
                  <div className="space-y-1 text-slate-200 leading-relaxed">
                    <p><strong className="text-cyan-300">S:</strong> {activeSoap.subjective}</p>
                    <p><strong className="text-cyan-300">O:</strong> {activeSoap.objective}</p>
                    <p><strong className="text-cyan-300">A:</strong> {activeSoap.assessment}</p>
                    <p><strong className="text-cyan-300">P:</strong> {activeSoap.plan}</p>
                  </div>
                  <div className="pt-1 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-cyan-200 flex-1">{activeSoap.patientAdviceTranslated}</p>
                    <button
                      type="button"
                      onClick={() => {
                        const bcp = VOICE_BCP47_MAP[selectedLanguage]?.tts || getLanguageFontProfile(selectedLanguage).bcp47;
                        speechEngine.speak(activeSoap.patientAdviceTranslated, {
                          rate: speakRate,
                          lang: bcp,
                          onStart: () => setIsClinicianSpeaking(true),
                          onEnd: () => setIsClinicianSpeaking(false)
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Volume2 size={12} />
                      <span>Speak</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeSoap.fullText);
                        setCopiedSoap(true);
                        setTimeout(() => setCopiedSoap(false), 1800);
                      }}
                      className="min-h-[36px] rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedSoap ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                      <span>{copiedSoap ? 'Copied' : 'Copy SOAP'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([activeSoap.fullText], { type: 'text/plain;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `Doctorian_SOAP_${roomId}.txt`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="min-h-[36px] rounded-xl bg-blue-600 hover:bg-blue-500 font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Export .TXT</span>
                    </button>
                  </div>
                  {savedSoaps.length > 1 && (
                    <p className="text-[11px] text-slate-400">{savedSoaps.length} saved session SOAP records stored locally.</p>
                  )}
                </div>
              )}

              {activeSheet === 'contacts' && (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDirectoryTab('doctor');
                        setPairedNotifyId('');
                        if (directory.doctors[0]) setSelectedContact(directory.doctors[0]);
                      }}
                      className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                        directoryTab === 'doctor' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400'
                      }`}
                    >
                      Doctors ({directory.doctors.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDirectoryTab('patient');
                        setPairedNotifyId('');
                        if (directory.patients[0]) setSelectedContact(directory.patients[0]);
                      }}
                      className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                        directoryTab === 'patient' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400'
                      }`}
                    >
                      Patients ({directory.patients.length})
                    </button>
                    {copiedRoom && <span className="text-emerald-400 ml-auto">Room copied</span>}
                    {!copiedRoom && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(roomId);
                          setCopiedRoom(true);
                          setTimeout(() => setCopiedRoom(false), 1800);
                        }}
                        className="ml-auto text-cyan-300 font-mono cursor-pointer"
                      >
                        Copy {roomId}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {currentContacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedContact(c)}
                        className={`px-2.5 py-1.5 rounded-lg border shrink-0 text-left cursor-pointer ${
                          selectedContact?.id === c.id ? 'bg-cyan-500/20 border-cyan-400 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        {c.name} · {c.phone}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={customSmsText}
                      onChange={(e) => setCustomSmsText(e.target.value)}
                      placeholder="Optional custom SMS message..."
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
                    />
                    <button
                      type="button"
                      disabled={!selectedContact || isPlacingCallSms}
                      onClick={() => void triggerCallAndAutoSms()}
                      className="min-h-[38px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isPlacingCallSms ? <DoctorianLoader size={14} className="text-white" /> : <Phone size={14} />}
                      <span>Call &amp; SMS {selectedContact?.name.split(' ')[0] || ''}</span>
                    </button>
                  </div>
                  {callHistory.length > 0 && (
                    <p className="text-[11px] text-slate-400">{callHistory.length} previous call recordings logged.</p>
                  )}
                </div>
              )}

              {activeSheet === 'accent' && (
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        const sample = applyVoiceCalibration('Patient has omusujja and high presha');
                        setTestPhrasePreview(`"omusujja + presha" → "${sample.calibrated}"`);
                      }}
                      className="text-cyan-300 hover:text-cyan-200 font-semibold cursor-pointer"
                    >
                      Run Sample Calibration Check
                    </button>
                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                      {(['normal', 'clear', 'calm'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setSelectedVoiceRate(mode)}
                          className={`px-2 py-0.5 rounded capitalize cursor-pointer ${
                            selectedVoiceRate === mode ? 'bg-slate-800 text-cyan-300 font-semibold' : 'hover:text-white'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                  {testPhrasePreview && <p className="font-mono text-emerald-300">{testPhrasePreview}</p>}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={spokenAliasInput}
                      onChange={(e) => setSpokenAliasInput(e.target.value)}
                      placeholder="Spoken word"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                    />
                    <input
                      type="text"
                      value={clinicalTargetInput}
                      onChange={(e) => setClinicalTargetInput(e.target.value)}
                      placeholder="Clinical meaning"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!spokenAliasInput.trim() || !clinicalTargetInput.trim()) return;
                        setCalibrationRules(addVoiceCalibrationRule(spokenAliasInput, clinicalTargetInput, selectedLanguage));
                        setSpokenAliasInput('');
                        setClinicalTargetInput('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} />
                      <span>Add</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-300">
                    {calibrationRules.slice(0, 10).map((r) => (
                      <span key={r.id} className="inline-flex items-center gap-1">
                        <span className="font-mono text-cyan-300">{r.spoken}</span> → {r.clinical}
                        {!r.isDefault && (
                          <button
                            type="button"
                            onClick={() => setCalibrationRules(removeVoiceCalibrationRule(r.id))}
                            className="text-rose-400 cursor-pointer"
                            aria-label={`Remove ${r.spoken}`}
                          >
                            <Trash2 size={10} />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SIGNATURE WHATSAPP FLOATING BOTTOM CONTROL BAR */}
      <footer className="relative z-10 w-full max-w-md mx-auto px-4 pb-[calc(env(safe-area-inset-bottom,0px)+22px)] pt-2 flex flex-col items-center gap-3 shrink-0">
        {/* Sleek Floating Pill Dock */}
        <div className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-[2rem] bg-[#1f2c34]/95 backdrop-blur-xl border border-white/10 shadow-2xl">
          {/* 1. More / Call Tools */}
          <button
            type="button"
            onClick={() => setActiveSheet((s) => (s === 'none' ? 'transcript' : 'none'))}
            aria-label="More call tools, chat, and SOAP note"
            title="Chat, SOAP & Call Tools"
            className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center cursor-pointer transition-colors active:scale-95 ${
              activeSheet !== 'none'
                ? 'bg-white text-[#0b141a]'
                : 'bg-[#2a3942] hover:bg-[#374852] text-white'
            }`}
          >
            <MoreHorizontal size={21} />
          </button>

          {/* 2. Switch to Video Call */}
          <button
            type="button"
            onClick={() => onSwitchToVideo?.()}
            disabled={!onSwitchToVideo}
            aria-label="Switch to video call"
            title="Switch to Video Call"
            className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#2a3942] hover:bg-[#374852] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer transition-colors active:scale-95"
          >
            <Video size={20} />
          </button>

          {/* 3. Speaker Toggle */}
          <button
            type="button"
            onClick={() => {
              if (isSpeakerOn) speechEngine.stopSpeaking();
              setIsSpeakerOn((v) => !v);
            }}
            aria-label={isSpeakerOn ? 'Turn speaker off' : 'Turn speaker on'}
            title={isSpeakerOn ? 'Speaker On' : 'Speaker Muted'}
            className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center cursor-pointer transition-colors active:scale-95 ${
              isSpeakerOn
                ? 'bg-white text-[#0b141a]'
                : 'bg-[#2a3942] hover:bg-[#374852] text-white'
            }`}
          >
            {isSpeakerOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>

          {/* 4. Microphone Mute / Unmute */}
          <button
            type="button"
            onClick={() => setIsMicOn((v) => !v)}
            aria-label={isMicOn ? 'Mute microphone' : 'Unmute microphone'}
            title={isMicOn ? 'Mic Live (Tap to mute)' : 'Muted (Tap to speak)'}
            className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center cursor-pointer transition-colors active:scale-95 ${
              !isMicOn
                ? 'bg-white text-[#0b141a]'
                : 'bg-[#00a884] hover:bg-[#02b58e] text-white'
            }`}
          >
            {isMicOn ? <Mic size={20} /> : <MicOff size={20} />}
          </button>

          {/* 5. End Call */}
          <button
            type="button"
            onClick={handleHangUp}
            aria-label="End call"
            title="End Call"
            className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#ea4335] hover:bg-[#d93025] text-white flex items-center justify-center cursor-pointer shadow-lg transition-colors active:scale-95"
          >
            <PhoneOff size={20} />
          </button>
        </div>

        {/* Clean Tool Tabs Row (Only shown when drawer is open or quick switch needed) */}
        {activeSheet !== 'none' && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveSheet('transcript')}
              className={`px-3 py-1.5 rounded-full font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeSheet === 'transcript' ? 'bg-[#00a884] text-white' : 'text-slate-300 bg-[#1f2c34]'
              }`}
            >
              <MessageSquare size={12} />
              <span>Chat</span>
            </button>
            <button
              type="button"
              onClick={() => handleGenerateSoap()}
              className={`px-3 py-1.5 rounded-full font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeSheet === 'soap' ? 'bg-[#00a884] text-white' : 'text-slate-300 bg-[#1f2c34]'
              }`}
            >
              <FileText size={12} />
              <span>SOAP</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSheet('contacts')}
              className={`px-3 py-1.5 rounded-full font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeSheet === 'contacts' ? 'bg-[#00a884] text-white' : 'text-slate-300 bg-[#1f2c34]'
              }`}
            >
              <PhoneCall size={12} />
              <span>Call &amp; SMS</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSheet('accent')}
              className={`px-3 py-1.5 rounded-full font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeSheet === 'accent' ? 'bg-[#00a884] text-white' : 'text-slate-300 bg-[#1f2c34]'
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Accent</span>
            </button>
            <button
              type="button"
              onClick={handleTriggerEscalationAlarm}
              className="px-3 py-1.5 rounded-full font-medium flex items-center gap-1.5 cursor-pointer text-amber-300 bg-[#1f2c34]"
            >
              <BellRing size={12} />
              <span>Alert Team</span>
            </button>
          </div>
        )}
      </footer>
    </div>
  );
};

export default DoctorianVoiceCallModal;
