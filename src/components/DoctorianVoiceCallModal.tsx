import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  PhoneOff,
  Languages,
  Send,
  X,
  WifiOff
} from 'lucide-react';
import { DoctorianLoader } from './DoctorianLoader';
import { speechEngine } from '../utils/speechEngine';
import {
  SUPPORTED_LANGUAGES,
  getAppLanguage,
  getLanguageFontProfile,
  normalizeLanguageCode
} from '../utils/translations';
import { getSpeechLocaleForLanguage } from '../utils/voiceTranslator';
import {
  createCallRoomId,
  generateAiVoiceCallReply,
  generatePostCallSoapSummary,
  getLocalPatientContext,
  playSoftCallTone,
  saveCallHistoryRecord,
  savePostCallSoapSummary,
  TelehealthWebRTCSession,
  CallTranscriptEntry
} from '../utils/telehealthCallEngine';
import { UGANDAN_CLINICIAN_PERSONAS } from '../utils/ugandanMedicalLexicon';

interface DoctorianVoiceCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRoomId?: string;
  initialPeerName?: string;
  initialPeerSubtitle?: string;
  initialPeerAvatar?: string;
}

const VOICE_LANGUAGES = [
  'Auto-Detect',
  'English',
  'Luganda',
  'Swahili',
  'Acholi',
  'Runyankole',
  'Lusoga',
  'French',
  'Arabic',
  'Kinyarwanda'
];

export const DoctorianVoiceCallModal: React.FC<DoctorianVoiceCallModalProps> = ({
  isOpen,
  onClose,
  initialRoomId,
  initialPeerName,
  initialPeerSubtitle,
  initialPeerAvatar
}) => {
  const [selectedLanguage, setSelectedLanguage] = useState<string>(() => {
    const appLang = normalizeLanguageCode(getAppLanguage());
    if (appLang.startsWith('English')) return 'English';
    return appLang || 'English';
  });
  const [showLanguageTranscript, setShowLanguageTranscript] = useState(false);

  // Core Call State
  const [isMicOn, setIsMicOn] = useState(true);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [callSeconds, setCallSeconds] = useState(0);
  const [startedAt] = useState(() => new Date().toISOString());
  const [roomId] = useState(() => initialRoomId || createCallRoomId());
  const [isOfflineMode, setIsOfflineMode] = useState(() =>
    typeof window !== 'undefined' &&
    (localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine)
  );

  // Live FFT Waveform & Voice State
  const [audioBars, setAudioBars] = useState<number[]>(() => Array(21).fill(14));
  const [micAmplitude, setMicAmplitude] = useState(0);
  const [interimSpoken, setInterimSpoken] = useState('');
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [currentPromptLine, setCurrentPromptLine] = useState(
    'How can I help you today? Speak naturally.'
  );
  const [activeTranscript, setActiveTranscript] = useState<CallTranscriptEntry[]>([
    {
      id: 'voice-ai-init',
      speaker: 'Doctor',
      speakerName: initialPeerName || 'Doctorian AI',
      text: 'How can I help you today? Speak in your preferred language.',
      time: '00:00'
    }
  ]);
  const [typedInput, setTypedInput] = useState('');
  const [patientCtx] = useState(() => getLocalPatientContext());
  const [peerConnected, setPeerConnected] = useState(false);

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const webrtcRef = useRef<TelehealthWebRTCSession | null>(null);
  const rafRef = useRef<number | null>(null);
  const speakPhaseRef = useRef(0);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const transcriptRef = useRef<CallTranscriptEntry[]>(activeTranscript);

  useEffect(() => {
    transcriptRef.current = activeTranscript;
  }, [activeTranscript]);

  const formatTimer = (secs: number) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = secs % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    }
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
    return () => window.clearInterval(timer);
  }, [isOpen]);

  // Peer WebRTC Voice Link (silent unless peer joins roomId)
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
        setPeerConnected(true);
      },
      onStateChange: (st) => {
        if (st === 'connected') setPeerConnected(true);
        if (st === 'ended') setPeerConnected(false);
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
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = !isSpeakerOn;
    }
    if (!isSpeakerOn) {
      speechEngine.stopSpeaking();
      setIsAiSpeaking(false);
    }
  }, [isSpeakerOn]);

  useEffect(() => {
    if (isOpen) return;
    speechEngine.stopListening();
    speechEngine.stopSpeaking();
    speechEngine.stopMicrophoneAnalyser();
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, [isOpen]);

  const processVoiceQuery = useCallback(
    async (spokenText: string) => {
      const cleaned = spokenText.trim();
      if (!cleaned) return;

      setInterimSpoken('');
      const stamp = formatTimer(callSeconds);
      setActiveTranscript((prev) => [
        ...prev,
        {
          id: `pt-v-${Date.now()}`,
          speaker: 'Patient',
          speakerName: patientCtx.name,
          text: cleaned,
          time: stamp
        }
      ]);
      setIsThinking(true);
      setCurrentPromptLine(`“${cleaned}”`);

      const history = transcriptRef.current.map((t) => ({
        role: (t.speaker === 'Patient' ? 'user' : 'assistant') as 'user' | 'assistant',
        text: t.text
      }));

      const { reply } = await generateAiVoiceCallReply({
        query: cleaned,
        language: selectedLanguage,
        conversationHistory: history,
        patientName: patientCtx.name,
        vitals: patientCtx.vitals,
        forceOffline: isOfflineMode
      });

      setIsThinking(false);
      setCurrentPromptLine(reply);

      setActiveTranscript((prev) => [
        ...prev,
        {
          id: `ai-v-${Date.now()}`,
          speaker: 'Doctor',
          speakerName: initialPeerName || 'Doctorian AI',
          text: reply,
          time: formatTimer(callSeconds + 1)
        }
      ]);

      if (isSpeakerOn) {
        const bcp =
          getSpeechLocaleForLanguage(selectedLanguage) ||
          getLanguageFontProfile(selectedLanguage).bcp47 ||
          'en-US';
        speechEngine.speak(reply, {
          rate: 0.98,
          lang: bcp,
          onStart: () => setIsAiSpeaking(true),
          onEnd: () => setIsAiSpeaking(false),
          onError: () => setIsAiSpeaking(false)
        });
      }
    },
    [callSeconds, initialPeerName, isOfflineMode, isSpeakerOn, patientCtx.name, patientCtx.vitals, selectedLanguage]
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
            Array.from({ length: 21 }, (_, idx) => {
              const dist = Math.abs(idx - 10) / 10;
              const env = Math.pow(1 - dist, 1.3);
              return Math.max(10, Math.round(12 + env * 84 * (0.4 + 0.6 * Math.abs(Math.sin(p + idx * 0.45)))));
            })
          );
        }, 65);
        return () => window.clearInterval(timer);
      }

      setAudioBars(
        Array.from({ length: 21 }, (_, idx) => {
          const dist = Math.abs(idx - 10) / 10;
          return Math.max(10, Math.round(12 + (1 - dist) * 20));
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
            Array.from({ length: 21 }, (_, idx) => {
              const dist = Math.abs(idx - 10) / 10;
              const env = Math.pow(1 - dist, 1.3);
              return Math.max(10, Math.round(12 + env * 85 * (0.45 + 0.55 * Math.abs(Math.sin(p + idx * 0.45)))));
            })
          );
          return;
        }

        if (analyser) {
          speechEngine.getAnalyserData(freqBins);
          let sum = 0;
          const nextBars = Array.from({ length: 21 }, (_, idx) => {
            const dist = Math.abs(idx - 10) / 10;
            const env = 0.28 + 0.72 * (1 - dist);
            const raw = freqBins[Math.abs(idx - 10) % 14] || 0;
            sum += raw;
            return Math.max(10, Math.min(100, Math.round((raw / 255) * 95 * env + 12 * env)));
          });
          setAudioBars(nextBars);
          setMicAmplitude(Math.min(1, sum / (21 * 125)));
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    });

    const sttLang =
      selectedLanguage === 'Auto-Detect'
        ? navigator.language || 'en-US'
        : getSpeechLocaleForLanguage(selectedLanguage) ||
          getLanguageFontProfile(selectedLanguage).bcp47 ||
          'en-US';

    if (speechEngine.isSTTSupported()) {
      speechEngine.startListening(
        {
          onResult: (spoken, isFinal) => {
            if (isFinal && spoken.trim().length > 1) {
              void processVoiceQuery(spoken);
            } else if (spoken.trim().length > 0) {
              setInterimSpoken(spoken);
            }
          },
          onError: (err) => {
            if (err === 'not-allowed') {
              setIsMicOn(false);
              setCurrentPromptLine('Microphone access paused — tap Caption & Language to type.');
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
  }, [isOpen, isMicOn, isAiSpeaking, selectedLanguage, processVoiceQuery]);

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
        name: initialPeerName || 'Doctorian AI',
        specialty: `Voice Call (${selectedLanguage})`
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
      peerName: initialPeerName || 'Doctorian AI',
      peerSpecialty: initialPeerSubtitle || `Voice Assistant (${selectedLanguage})`,
      language: selectedLanguage,
      roomId,
      summary: `SOAP (${summaryNote.trajectory}, NEWS2 ${summaryNote.news2Score}) · ${initialPeerName || 'Doctorian AI'}`,
      transcript: activeTranscript
    });
    onClose();
  };

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeTranscript.length]);

  if (!isOpen) return null;

  const callerTitle = initialPeerName || 'Doctorian Voice';
  const callerSub = initialPeerSubtitle || `${selectedLanguage} · Encrypted Voice`;
  const stateLabel = peerConnected
    ? 'Live Voice Linked'
    : isAiSpeaking
    ? 'Speaking'
    : isThinking
    ? 'Responding'
    : !isMicOn
    ? 'Muted'
    : 'Listening';

  const displayCaption = isThinking
    ? 'Preparing voice response...'
    : interimSpoken
    ? `“${interimSpoken}”`
    : currentPromptLine;

  return (
    <div
      className="fixed inset-0 z-[150] h-screen h-[100dvh] w-screen bg-[#071124] text-white flex flex-col justify-between overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Doctorian Voice Call"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Subtle Radial Ambient Depth */}
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 50% 34%, rgba(14, 165, 233, 0.22) 0%, rgba(15, 23, 42, 0.92) 55%, #040914 100%)'
        }}
      />

      {/* Minimal Top Bar */}
      <header className="relative z-20 pt-[calc(env(safe-area-inset-top,0px)+14px)] px-5 sm:px-8 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={handleHangUp}
          aria-label="Leave voice call"
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition-colors"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.07] border border-white/10 text-xs font-medium">
          <span
            className={`w-2 h-2 rounded-full ${
              !isMicOn ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
            }`}
          />
          <span className="text-slate-200">{stateLabel}</span>
          <span className="text-slate-400">·</span>
          <span className="font-mono tabular-nums font-semibold text-white">{formatTimer(callSeconds)}</span>
          {isOfflineMode && <WifiOff size={12} className="text-amber-300 ml-0.5" />}
        </div>

        <div className="w-10 h-10" aria-hidden="true" />
      </header>

      {/* Clean Center Call Focus */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center gap-6 px-6 text-center max-w-md w-full mx-auto">
        {/* Caller Identity */}
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {callerTitle}
          </h1>
          <p className="text-xs sm:text-sm text-sky-200/80">{callerSub}</p>
        </div>

        {/* Breathing Circular Avatar / Logo */}
        <div className="relative flex items-center justify-center w-40 h-40 sm:w-44 sm:h-44">
          <div
            className="absolute inset-0 rounded-full transition-transform duration-150 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(14,165,233,0.08) 60%, transparent 75%)',
              transform: `scale(${isAiSpeaking ? 1.18 : 1 + micAmplitude * 0.25})`
            }}
          />
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0d1f3c] border-2 border-sky-400/50 shadow-[0_0_32px_rgba(14,165,233,0.28)] flex items-center justify-center overflow-hidden">
            {initialPeerAvatar ? (
              <img
                src={initialPeerAvatar}
                alt={callerTitle}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src="/logo.png"
                alt="Doctorian"
                className="w-20 h-20 object-contain"
              />
            )}
          </div>
        </div>

        {/* Smooth Live FFT Spectrum */}
        <div className="flex items-center justify-center gap-1 h-12 w-full max-w-[260px]" aria-hidden="true">
          {audioBars.map((val, idx) => (
            <div
              key={idx}
              className={`w-1 rounded-full transition-all duration-75 ${
                isMicOn
                  ? 'bg-gradient-to-t from-sky-500 to-cyan-300'
                  : 'bg-slate-600'
              }`}
              style={{ height: `${Math.max(12, val)}%` }}
            />
          ))}
        </div>

        {/* Clean Single-Surface Live Caption */}
        <div
          className="w-full max-w-sm rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3 text-xs sm:text-sm text-slate-100 leading-relaxed flex items-center justify-center gap-2.5 min-h-[56px]"
          dir={getLanguageFontProfile(selectedLanguage).dir}
        >
          {isThinking && <DoctorianLoader size={15} />}
          <p className="line-clamp-2">{displayCaption}</p>
        </div>
      </main>

      {/* Optional Compact Language & Live Transcript Popover */}
      <AnimatePresence>
        {showLanguageTranscript && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.16 }}
            className="relative z-30 w-full max-w-md mx-auto px-4 pb-3"
          >
            <div className="rounded-2xl bg-[#0c1b36]/96 backdrop-blur-xl border border-white/15 p-3.5 space-y-3 shadow-2xl max-h-[38dvh] flex flex-col">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <span className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
                  <Languages size={14} />
                  <span>Voice Language &amp; Text</span>
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    aria-label="Spoken language"
                    className="bg-[#12264a] border border-white/15 rounded-lg px-2 py-1 text-[11px] text-white focus:outline-none cursor-pointer"
                  >
                    {VOICE_LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                    {SUPPORTED_LANGUAGES.filter((s) => !VOICE_LANGUAGES.includes(s.code)).map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.nativeLabel}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowLanguageTranscript(false)}
                    aria-label="Close voice transcript"
                    className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-xs">
                {activeTranscript.map((entry) => (
                  <div
                    key={entry.id}
                    className={`px-3 py-2 rounded-xl ${
                      entry.speaker === 'Patient'
                        ? 'bg-sky-500/25 text-white ml-8'
                        : 'bg-white/10 text-slate-100 mr-8'
                    }`}
                  >
                    <span className="text-[10px] font-semibold text-sky-300 block mb-0.5">
                      {entry.speakerName}
                    </span>
                    <p>{entry.text}</p>
                  </div>
                ))}
                <div ref={transcriptEndRef} />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typedInput.trim() && !isThinking) {
                    void processVoiceQuery(typedInput);
                    setTypedInput('');
                  }
                }}
                className="flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  placeholder={`Type in ${selectedLanguage}...`}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isThinking || !typedInput.trim()}
                  className="w-9 h-9 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Send voice prompt"
                >
                  <Send size={14} />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clean Minimal 4-Icon Voice Call Control Bar */}
      <footer className="relative z-20 w-full max-w-sm mx-auto px-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] pt-2 shrink-0">
        <div className="rounded-3xl bg-[#0e1c36]/90 backdrop-blur-2xl border border-white/12 shadow-2xl px-4 py-3 flex items-center justify-around gap-2">
          {/* Speaker */}
          <button
            type="button"
            onClick={() => setIsSpeakerOn((v) => !v)}
            aria-label={isSpeakerOn ? 'Turn speaker off' : 'Turn speaker on'}
            className="flex flex-col items-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                isSpeakerOn
                  ? 'bg-white/14 text-white hover:bg-white/22'
                  : 'bg-white text-slate-950'
              }`}
            >
              {isSpeakerOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
            </span>
            <span className="text-[11px] font-medium text-slate-300">Speaker</span>
          </button>

          {/* Mute */}
          <button
            type="button"
            onClick={() => setIsMicOn((v) => !v)}
            aria-label={isMicOn ? 'Mute microphone' : 'Unmute microphone'}
            className="flex flex-col items-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                isMicOn
                  ? 'bg-white/14 text-white hover:bg-white/22'
                  : 'bg-white text-slate-950'
              }`}
            >
              {isMicOn ? <Mic size={20} /> : <MicOff size={20} />}
            </span>
            <span className="text-[11px] font-medium text-slate-300">
              {isMicOn ? 'Mute' : 'Muted'}
            </span>
          </button>

          {/* Language / Captions */}
          <button
            type="button"
            onClick={() => setShowLanguageTranscript((v) => !v)}
            aria-label="Language and captions"
            className="flex flex-col items-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                showLanguageTranscript
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-white/14 text-white hover:bg-white/22'
              }`}
            >
              <Languages size={20} />
            </span>
            <span className="text-[11px] font-medium text-slate-300">Language</span>
          </button>

          {/* End Call */}
          <button
            type="button"
            onClick={handleHangUp}
            aria-label="End voice call"
            className="flex flex-col items-center gap-1 cursor-pointer group"
          >
            <span className="w-12 h-12 rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white flex items-center justify-center shadow-[0_0_20px_rgba(239,68,68,0.45)] transition-all group-active:scale-90">
              <PhoneOff size={20} />
            </span>
            <span className="text-[11px] font-medium text-slate-300">End</span>
          </button>
        </div>
      </footer>
    </div>
  );
};

export default DoctorianVoiceCallModal;
