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
  Globe,
  Clock,
  Send,
  ShieldAlert,
  UserCheck,
  Users,
  Stethoscope,
  WifiOff,
  Play,
  Copy,
  Check,
  MessageSquare,
  CheckCircle2,
  PhoneCall,
  Loader2,
  BellRing,
  Sparkles,
  Activity,
  Radio
} from 'lucide-react';
import { api, type TelephonyContact, type SmsDispatchRecord } from '../api';
import { triggerDoctorMentorCallAlarm } from '../utils/doctorMentorAlarmEngine';
import { UGANDAN_CLINICIAN_PERSONAS, ClinicianPersona } from '../utils/ugandanMedicalLexicon';
import { speechEngine } from '../utils/speechEngine';
import {
  createCallRoomId,
  generateClinicalCallReply,
  getCallHistoryRecords,
  getGreetingForLanguage,
  getLocalPatientContext,
  playSoftCallTone,
  saveCallHistoryRecord,
  TelehealthWebRTCSession,
  CallTranscriptEntry,
  PersistedCallRecord
} from '../utils/telehealthCallEngine';

interface DoctorianVoiceCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToVideo?: () => void;
}

type CallRecipientType = 'ai' | 'doctor' | 'family' | 'emergency';

export const DoctorianVoiceCallModal: React.FC<DoctorianVoiceCallModalProps> = ({
  isOpen,
  onClose,
  onSwitchToVideo
}) => {
  const [recipientType, setRecipientType] = useState<CallRecipientType>('ai');
  const [selectedClinician, setSelectedClinician] = useState<ClinicianPersona>(UGANDAN_CLINICIAN_PERSONAS[0]);
  const [selectedLanguage, setSelectedLanguage] = useState<'English' | 'Luganda' | 'Swahili' | 'Runyankole' | 'Acholi'>('English');
  const [selectedVoiceRate, setSelectedVoiceRate] = useState<'normal' | 'clear' | 'calm'>('normal');

  // Call Media Controls
  const [isMicOn, setIsMicOn] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [callSeconds, setCallSeconds] = useState(0);
  const [startedAt] = useState(() => new Date().toISOString());
  const [roomId, setRoomId] = useState(() => createCallRoomId());
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(() =>
    typeof window !== 'undefined' && (localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine)
  );

  // Live Audio Waveform & Speech state
  const [audioBars, setAudioBars] = useState<number[]>(Array(24).fill(22));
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
  const [voiceInputText, setVoiceInputText] = useState('');
  const [patientCtx] = useState(() => getLocalPatientContext());
  const [callHistory, setCallHistory] = useState<PersistedCallRecord[]>(() => getCallHistoryRecords());
  const [statusNotice, setStatusNotice] = useState<string>('Gemini Live Neural Voice Active — Speak or tap orb to consult.');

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

    // Animate audio frequency bars like Gemini Live
    const waveInterval = setInterval(() => {
      setAudioBars(Array.from({ length: 24 }, () => Math.floor(15 + Math.random() * 75)));
    }, 120);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      clearInterval(waveInterval);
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
        setStatusNotice(`Gemini Live connected in Room ${roomId}.`);
      },
      onStateChange: (st) => {
        if (st === 'ringing') setStatusNotice(`Establishing secure Gemini Live session (${roomId})...`);
        if (st === 'connected') setStatusNotice(`Gemini Live active (${roomId}).`);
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

      const userEntry: CallTranscriptEntry = {
        id: `pt-v-${Date.now()}`,
        speaker: 'Patient',
        speakerName: patientCtx.name,
        text: cleaned,
        time: formatTimer(callSeconds)
      };
      setActiveTranscript((prev) => [...prev, userEntry]);
      setIsThinking(true);
      setStatusNotice('Translating & synthesizing voice response...');

      const { reply, translation, offlineUsed } = await generateClinicalCallReply({
        query: cleaned,
        clinician: selectedClinician,
        language: selectedLanguage,
        patientName: patientCtx.name,
        vitals: patientCtx.vitals,
        forceOffline: isOfflineMode
      });

      setIsThinking(false);
      setStatusNotice(
        offlineUsed
          ? `Gemini Live (${selectedLanguage}) · Offline Engine`
          : `Gemini Live Voice Translated (${selectedLanguage})`
      );

      const docEntry: CallTranscriptEntry = {
        id: `doc-v-${Date.now()}`,
        speaker: 'Doctor',
        speakerName: recipientType === 'emergency' ? 'Emergency Dispatch 112' : selectedClinician.name,
        text: reply,
        translatedText: selectedLanguage !== 'English' ? translation : undefined,
        time: formatTimer(callSeconds + 1)
      };
      setActiveTranscript((prev) => [...prev, docEntry]);

      if (isSpeakerOn) {
        speechEngine.speak(reply, {
          rate: speakRate,
          onStart: () => setIsClinicianSpeaking(true),
          onEnd: () => setIsClinicianSpeaking(false),
          onError: () => setIsClinicianSpeaking(false)
        });
      }
    },
    [callSeconds, isOfflineMode, isSpeakerOn, patientCtx.name, patientCtx.vitals, recipientType, selectedClinician, selectedLanguage, speakRate]
  );

  const handleHangUp = () => {
    speechEngine.stopSpeaking();
    speechEngine.stopListening();
    playSoftCallTone('end');
    saveCallHistoryRecord({
      id: `call_${Date.now()}`,
      mode: 'voice',
      startedAt,
      durationSec: callSeconds,
      peerName: selectedClinician.name,
      peerSpecialty: selectedClinician.specialty,
      language: selectedLanguage,
      roomId,
      summary: `Gemini Live voice consultation (${selectedLanguage}) with ${selectedClinician.name}`,
      transcript: activeTranscript
    });
    setCallHistory(getCallHistoryRecords());
    onClose();
  };

  const triggerCallAndAutoSms = async () => {
    if (!selectedContact) return;
    setIsPlacingCallSms(true);
    try {
      const smsNote = customSmsText.trim() || `Doctorian Telehealth Voice consultation initiated with ${selectedContact.name}.`;
      await api.telephony.sendSms({
        recipientId: selectedContact.id,
        recipientName: selectedContact.name,
        recipientRole: selectedContact.role,
        recipientPhone: selectedContact.phone,
        message: smsNote
      });
      if (pairedNotifyId) {
        const paired = [...directory.doctors, ...directory.patients].find((p) => p.id === pairedNotifyId);
        if (paired) {
          await api.telephony.sendSms({
            recipientId: paired.id,
            recipientName: paired.name,
            recipientRole: paired.role,
            recipientPhone: paired.phone,
            message: `[CC Alert]: ${smsNote}`
          });
        }
      }
      setStatusNotice(`Called & Auto-SMS dispatched to ${selectedContact.name} (${selectedContact.phone}).`);
    } catch (err: any) {
      setStatusNotice(`Call initiated (SMS: ${err.message || 'Queued offline'})`);
    } finally {
      setIsPlacingCallSms(false);
    }
  };

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeTranscript.length]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[140] flex items-center justify-center p-2 sm:p-4 md:p-6">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleHangUp}
        className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        className="relative w-full max-w-5xl h-[92dvh] bg-[#070b14] border border-cyan-500/30 rounded-[2.5rem] shadow-[0_0_80px_rgba(6,182,212,0.25)] flex flex-col overflow-hidden text-white"
      >
        {/* Hidden Audio element for WebRTC peer audio stream */}
        <audio ref={remoteAudioRef} autoPlay playsInline />

        {/* GEMINI LIVE TOP HEADER BAR */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-gradient-to-r from-slate-900/90 via-indigo-950/80 to-slate-900/90 border-b border-cyan-500/20 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/30">
              <Sparkles size={20} className="text-white animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-white">
                  Doctorian Gemini Live Voice & Translation
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-[10px] font-black text-cyan-300 uppercase tracking-widest font-mono">
                  Neural v4.2
                </span>
              </div>
              <p className="text-[11px] text-cyan-200/80 font-medium">
                Real-time voice translation & clinical intelligence across all 12 Ugandan languages & global dialects
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-mono font-bold text-cyan-300">
              <Clock size={13} className="text-cyan-400" />
              <span>{formatTimer(callSeconds)}</span>
            </div>

            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900/90 border border-slate-800">
              {(['English', 'Luganda', 'Swahili', 'Acholi', 'Runyankole'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSelectedLanguage(lang)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    selectedLanguage === lang
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleHangUp}
              className="p-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-400 cursor-pointer transition-colors"
              title="End Gemini Live Call"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* MAIN GEMINI LIVE CONVERSATION CANVAS */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-6 overflow-hidden">
          
          {/* LEFT PANEL: Live Translated Transcript & Clinical Context */}
          <div className="lg:col-span-4 flex flex-col bg-slate-900/70 border border-slate-800/80 rounded-3xl p-4 overflow-hidden shadow-inner space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 border-b border-slate-800 pb-2.5">
              <span className="flex items-center gap-1.5">
                <MessageSquare size={14} className="text-cyan-400" />
                <span>Live Translated Transcript</span>
              </span>
              <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest bg-cyan-950/60 px-2 py-0.5 rounded-md border border-cyan-800/50">
                {selectedLanguage}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {activeTranscript.map((entry) => {
                const isDoc = entry.speaker === 'Doctor';
                return (
                  <div
                    key={entry.id}
                    className={`flex flex-col ${isDoc ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[90%] p-3 rounded-2xl text-xs space-y-1.5 ${
                        isDoc
                          ? 'bg-slate-800/90 border border-slate-700/80 text-slate-100 rounded-tl-xs'
                          : 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-tr-xs shadow-md'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold opacity-75">
                        <span>{entry.speakerName}</span>
                        <span>{entry.time}</span>
                      </div>
                      <p className="font-medium leading-relaxed">{entry.text}</p>
                      {entry.translatedText && (
                        <p className="text-[11px] italic text-cyan-200 border-t border-cyan-500/20 pt-1 mt-1">
                          🌐 {entry.translatedText}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
              {isThinking && (
                <div className="flex items-center gap-2 text-xs text-cyan-300 italic p-2 bg-slate-800/40 rounded-xl w-fit">
                  <Loader2 size={13} className="animate-spin text-cyan-400" />
                  <span>Gemini Live translating & synthesizing clinical guidance...</span>
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>

            <div className="pt-2 border-t border-slate-800">
              <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
                <input
                  type="text"
                  value={voiceInputText}
                  onChange={(e) => setVoiceInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && voiceInputText.trim()) {
                      void processVoiceQuery(voiceInputText);
                      setVoiceInputText('');
                    }
                  }}
                  placeholder={`Ask Gemini Live in ${selectedLanguage}...`}
                  className="flex-1 px-3 py-2 bg-transparent text-xs text-white focus:outline-none placeholder:text-slate-500"
                />
                <button
                  type="button"
                  disabled={isThinking || !voiceInputText.trim()}
                  onClick={() => {
                    if (voiceInputText.trim()) {
                      void processVoiceQuery(voiceInputText);
                      setVoiceInputText('');
                    }
                  }}
                  className="p-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white cursor-pointer"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* CENTER/RIGHT PANEL: Gemini Live Glowing AI Orb & Waveform Stage */}
          <div className="lg:col-span-8 flex flex-col items-center justify-between bg-gradient-to-b from-slate-900/90 via-slate-950 to-[#070b14] border border-cyan-500/25 rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-2xl">
            {/* Ambient Background Aura */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(6,182,212,0.12),transparent_70%)] pointer-events-none" />

            {/* Top Telemetry Header */}
            <div className="relative z-10 w-full flex items-center justify-between text-xs text-slate-300 font-mono">
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 border border-slate-800">
                <Radio size={12} className="text-emerald-400 animate-pulse" />
                <span>Live Telemetry Connected</span>
              </span>
              <span className="text-cyan-300 font-bold">
                Heart Rate: {patientCtx.vitals.hr} bpm · SpO2: {patientCtx.vitals.spo2}%
              </span>
            </div>

            {/* GEMINI LIVE GLOWING ORB STAGE */}
            <div className="relative z-10 flex flex-col items-center justify-center my-auto py-6">
              <div className="relative flex items-center justify-center">
                {/* Outer Glowing Pulse Rings */}
                <div className="absolute w-64 h-64 sm:w-80 sm:h-80 rounded-full border border-cyan-500/20 animate-ping [animation-duration:3s]" />
                <div className="absolute w-52 h-52 sm:w-64 sm:h-64 rounded-full border border-blue-500/30 animate-pulse [animation-duration:2s]" />
                <div className="absolute w-40 h-40 sm:w-48 sm:h-48 rounded-full bg-gradient-to-r from-cyan-500/10 to-indigo-500/10 blur-2xl" />

                {/* Central AI Voice Orb */}
                <motion.div
                  animate={{
                    scale: isClinicianSpeaking || isMicOn ? [1, 1.08, 1] : [1, 1.02, 1],
                    rotate: [0, 360]
                  }}
                  transition={{
                    scale: { repeat: Infinity, duration: 2.2, ease: 'easeInOut' },
                    rotate: { repeat: Infinity, duration: 20, ease: 'linear' }
                  }}
                  className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-gradient-to-br from-cyan-400 via-blue-600 to-indigo-600 p-1.5 shadow-[0_0_60px_rgba(6,182,212,0.5)] flex items-center justify-center relative cursor-pointer"
                  onClick={() => setIsMicOn((v) => !v)}
                >
                  <div className="w-full h-full rounded-full bg-slate-950 flex flex-col items-center justify-center relative overflow-hidden p-4 text-center">
                    <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/20 to-blue-500/20 animate-pulse" />
                    <Sparkles size={32} className="text-cyan-300 mb-1.5 relative z-10 animate-bounce" />
                    <span className="text-[11px] font-black tracking-wider text-cyan-200 uppercase z-10">
                      {isMicOn ? 'Listening...' : isClinicianSpeaking ? 'Speaking...' : 'Gemini Live'}
                    </span>
                  </div>
                </motion.div>
              </div>

              {/* Status Notice */}
              <p className="text-xs sm:text-sm text-cyan-200 font-bold mt-6 tracking-wide drop-shadow">
                {statusNotice}
              </p>
            </div>

            {/* REAL-TIME AUDIO FREQUENCY WAVEFORM */}
            <div className="relative z-10 w-full max-w-md space-y-4">
              <div className="flex items-end justify-center gap-1 h-14 w-full px-2 bg-slate-950/60 rounded-2xl border border-slate-800/80 p-2 shadow-inner" aria-hidden="true">
                {audioBars.map((val, idx) => (
                  <div
                    key={idx}
                    className={`w-1.5 rounded-full transition-all duration-75 ${
                      isClinicianSpeaking
                        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                        : isMicOn
                        ? 'bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)]'
                        : 'bg-slate-700'
                    }`}
                    style={{ height: `${Math.max(15, val)}%` }}
                  />
                ))}
              </div>

              {/* GEMINI LIVE CONTROLS */}
              <div className="grid grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => setIsMicOn((v) => !v)}
                  className={`min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer transition-all shadow-lg ${
                    isMicOn
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-cyan-950/50'
                      : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {isMicOn ? <Mic className="w-4 h-4 animate-pulse" /> : <MicOff className="w-4 h-4 text-rose-400" />}
                  <span>{isMicOn ? 'Active' : 'Mute'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isSpeakerOn) speechEngine.stopSpeaking();
                    setIsSpeakerOn((v) => !v);
                  }}
                  className={`min-h-[52px] rounded-2xl flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer transition-all shadow-lg ${
                    isSpeakerOn ? 'bg-slate-800 border border-cyan-500/30 text-cyan-300' : 'bg-slate-900 border border-slate-800 text-slate-500'
                  }`}
                >
                  {isSpeakerOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  <span>Speaker</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSwitchToVideo?.()}
                  disabled={!onSwitchToVideo}
                  className="min-h-[52px] rounded-2xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-200 flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer disabled:opacity-40"
                >
                  <Video className="w-4 h-4" />
                  <span>Video</span>
                </button>

                <button
                  type="button"
                  onClick={handleHangUp}
                  className="min-h-[52px] rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white flex flex-col items-center justify-center gap-1 text-xs font-black cursor-pointer shadow-lg shadow-rose-950/50"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>End Call</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default DoctorianVoiceCallModal;
