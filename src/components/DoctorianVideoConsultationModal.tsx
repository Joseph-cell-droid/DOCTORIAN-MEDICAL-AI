import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  MessageSquare,
  PhoneOff,
  X,
  Phone,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Subtitles,
  ArrowLeftRight,
  Send,
  Pill,
  Activity,
  Shield,
  Users,
  Copy,
  Check,
  WifiOff,
  Clock,
  FileText,
  PhoneCall,
  CheckCircle2,
  Play,
  Pause,
  HeartPulse,
  Sparkles,
  Languages,
  BellRing,
  Radio
} from 'lucide-react';
import { api, type TelephonyContact, type SmsDispatchRecord } from '../api';
import { DoctorianLoader } from './DoctorianLoader';
import { triggerDoctorMentorCallAlarm } from '../utils/doctorMentorAlarmEngine';
import { UGANDAN_CLINICIAN_PERSONAS, ClinicianPersona } from '../utils/ugandanMedicalLexicon';
import { speechEngine } from '../utils/speechEngine';
import { SUPPORTED_LANGUAGES, getAppLanguage, getLanguageFontProfile, normalizeLanguageCode } from '../utils/translations';
import {
  createCallRoomId,
  generateClinicalCallReply,
  generatePostCallSoapSummary,
  getCallHistoryRecords,
  getGreetingForLanguage,
  getLocalPatientContext,
  playSoftCallTone,
  saveCallHistoryRecord,
  savePostCallSoapSummary,
  TelehealthWebRTCSession,
  CallTranscriptEntry,
  PersistedCallRecord,
  PostCallSoapSummary
} from '../utils/telehealthCallEngine';

interface DoctorianVideoConsultationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToVoice?: () => void;
  initialRoomId?: string;
}

const VIDEO_BCP47_MAP: Record<string, { stt: string; tts: string }> = {
  English: { stt: 'en-US', tts: 'en-US' },
  Swahili: { stt: 'sw-KE', tts: 'sw-KE' },
  Luganda: { stt: 'en-UG', tts: 'en-UG' },
  'Acholi-Luo': { stt: 'en-UG', tts: 'en-UG' },
  'Runyankole-Rukiga': { stt: 'en-UG', tts: 'en-UG' },
  French: { stt: 'fr-FR', tts: 'fr-FR' },
  Spanish: { stt: 'es-ES', tts: 'es-ES' },
  Arabic: { stt: 'ar-SA', tts: 'ar-SA' }
};

export const DoctorianVideoConsultationModal: React.FC<DoctorianVideoConsultationModalProps> = ({
  isOpen,
  onClose,
  onSwitchToVoice,
  initialRoomId
}) => {
  const [selectedClinician, setSelectedClinician] = useState<ClinicianPersona>(UGANDAN_CLINICIAN_PERSONAS[0]);
  const [language, setLanguage] = useState<string>(() => normalizeLanguageCode(getAppLanguage()));
  const [videoQuality, setVideoQuality] = useState<'1080p HD' | '360p Saver'>('1080p HD');

  // Interactive clinical video feed state
  const [videoChannel, setVideoChannel] = useState<'consultation' | 'cardiac_echo' | 'care_guide'>('consultation');
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(true);
  const [careGuideStep, setCareGuideStep] = useState<number>(0);
  const [supportsVideoStream, setSupportsVideoStream] = useState<boolean>(true);

  // Media hardware state
  const [isMicOn, setIsMicOn] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [hasCameraStream, setHasCameraStream] = useState(false);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [isPiPSwapped, setIsPiPSwapped] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [liveVoiceTranslate, setLiveVoiceTranslate] = useState<boolean>(true);
  const [interimSpoken, setInterimSpoken] = useState<string>('');

  // Side drawer tabs
  const [activeTab, setActiveTab] = useState<'dialogue' | 'sms' | 'vitals' | 'soap' | 'room'>('dialogue');
  const [activeSoap, setActiveSoap] = useState<PostCallSoapSummary | null>(null);
  const [copiedSoap, setCopiedSoap] = useState(false);

  // Call timing & WebRTC state
  const [callSeconds, setCallSeconds] = useState(0);
  const [startedAt] = useState(() => new Date().toISOString());
  const [roomId, setRoomId] = useState(() => initialRoomId || createCallRoomId());
  const [joinRoomInput, setJoinRoomInput] = useState('');
  const [peerState, setPeerState] = useState<'ai_consult' | 'ringing' | 'connected' | 'ended'>('ai_consult');
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(() =>
    typeof window !== 'undefined' && (localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine)
  );

  // Live audio levels (from WebAudio AnalyserNode when mic active)
  const [micSpectrum, setMicSpectrum] = useState<number[]>([18, 28, 42, 34, 52, 38, 26, 20]);
  const [isClinicianSpeaking, setIsClinicianSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);

  // Patient context & live transcript
  const [patientCtx] = useState(() => getLocalPatientContext());
  const [transcript, setTranscript] = useState<CallTranscriptEntry[]>(() => {
    const g = getGreetingForLanguage(UGANDAN_CLINICIAN_PERSONAS[0], normalizeLanguageCode(getAppLanguage()));
    return [
      {
        id: 'init-1',
        speaker: 'Doctor',
        speakerName: UGANDAN_CLINICIAN_PERSONAS[0].name,
        text: g.primary,
        translatedText: g.translation,
        time: '00:00'
      }
    ];
  });
  const [liveCaption, setLiveCaption] = useState<string>(
    () => getGreetingForLanguage(UGANDAN_CLINICIAN_PERSONAS[0], normalizeLanguageCode(getAppLanguage())).primary
  );
  const [liveCaptionTranslated, setLiveCaptionTranslated] = useState<string | undefined>(
    () => getGreetingForLanguage(UGANDAN_CLINICIAN_PERSONAS[0], normalizeLanguageCode(getAppLanguage())).translation
  );
  const [messageInput, setMessageInput] = useState('');
  const [savedHistory, setSavedHistory] = useState<PersistedCallRecord[]>(() => getCallHistoryRecords());
  const [rxSentNotice, setRxSentNotice] = useState<string | null>(null);

  // Registered Doctors & Patients Telephony + Auto-SMS State
  const [directory, setDirectory] = useState<{
    doctors: TelephonyContact[];
    patients: TelephonyContact[];
    emergency: TelephonyContact[];
  }>({ doctors: [], patients: [], emergency: [] });
  const [smsGroup, setSmsGroup] = useState<'doctor' | 'patient'>('doctor');
  const [selectedSmsContact, setSelectedSmsContact] = useState<TelephonyContact | null>(null);
  const [pairedNotifyId, setPairedNotifyId] = useState<string>('');
  const [autoSmsEnabled, setAutoSmsEnabled] = useState<boolean>(true);
  const [customSmsNote, setCustomSmsNote] = useState<string>('');
  const [smsDispatches, setSmsDispatches] = useState<SmsDispatchRecord[]>([]);
  const [isDispatchingSms, setIsDispatchingSms] = useState<boolean>(false);
  const [smsStatusBanner, setSmsStatusBanner] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const syntheticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const syntheticVideoRef = useRef<HTMLVideoElement | null>(null);
  const syntheticStreamRef = useRef<MediaStream | null>(null);
  const clinicianImgRef = useRef<HTMLImageElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const webrtcRef = useRef<TelehealthWebRTCSession | null>(null);
  const transcriptBottomRef = useRef<HTMLDivElement | null>(null);
  const micRafRef = useRef<number | null>(null);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Monitor online/offline status cleanly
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

  // Call duration timer, soft connect chime, and Registered Phone Directory sync
  useEffect(() => {
    if (!isOpen) return;
    playSoftCallTone('connect');
    const timer = window.setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);

    let cancelled = false;
    void api.telephony.getDirectory().then((dir) => {
      if (cancelled) return;
      setDirectory(dir);
      setSelectedSmsContact((prev) => prev || dir.doctors[0] || dir.patients[0] || null);
    });
    void api.telephony.getLogs().then((logs) => {
      if (cancelled) return;
      if (logs.sms.length > 0) setSmsDispatches(logs.sms);
    });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isOpen]);

  const handleVideoCallAndSms = useCallback(
    async (targetOverride?: TelephonyContact) => {
      const target = targetOverride || selectedSmsContact;
      if (!target) {
        setSmsStatusBanner('Select a registered doctor or patient first.');
        return;
      }
      setIsDispatchingSms(true);
      playSoftCallTone('ring');
      setPeerState('ringing');
      webrtcRef.current?.sendRoomInvite(target.role === 'patient' ? 'patient' : 'doctor', target.name);

      try {
        const res = await api.telephony.callAndSms({
          roomId,
          callMode: 'video',
          calleeId: target.id,
          calleeName: target.name,
          calleeRole: target.role,
          calleePhone: target.phone,
          autoSendSms: autoSmsEnabled,
          customSmsMessage: customSmsNote.trim() || undefined,
          notifyPatientId: target.role !== 'patient' && pairedNotifyId ? pairedNotifyId : undefined,
          notifyDoctorId: target.role === 'patient' && pairedNotifyId ? pairedNotifyId : undefined
        });

        if (res.smsDispatches?.length > 0) {
          setSmsDispatches((prev) => [...res.smsDispatches, ...prev].slice(0, 25));
          const sentTo = res.smsDispatches.map((s) => `${s.recipientName} (${s.recipientPhone})`).join(' & ');
          setSmsStatusBanner(`Video Invite & Auto-SMS sent to ${sentTo}`);
          setTranscript((prev) => [
            ...prev,
            {
              id: `sys-vsms-${Date.now()}`,
              speaker: 'System',
              speakerName: 'Telephony & Auto-SMS Gateway',
              text: `Video Consultation ringing ${target.name} (${target.phone}). Automatic SMS dispatched to ${sentTo} [${res.smsDispatches[0].providerMessageId}].`,
              time: formatTimer(callSeconds)
            }
          ]);
        } else {
          setSmsStatusBanner(`Video Room ${roomId} ringing ${target.name} (${target.phone}).`);
        }
        setCustomSmsNote('');
      } catch (err: any) {
        setSmsStatusBanner(err?.message || 'Failed to ring / dispatch SMS.');
      } finally {
        setIsDispatchingSms(false);
      }
    },
    [selectedSmsContact, roomId, autoSmsEnabled, customSmsNote, pairedNotifyId, callSeconds]
  );

  // WebRTC Peer Session Lifecycle
  useEffect(() => {
    if (!isOpen) return;
    const session = new TelehealthWebRTCSession({
      roomId,
      mode: 'video',
      onRemoteStream: (stream) => {
        setHasRemoteStream(true);
        setPeerState('connected');
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = stream;
        }
      },
      onStateChange: (st) => {
        if (st === 'ringing') setPeerState('ringing');
        if (st === 'connected') setPeerState('connected');
        if (st === 'ended') {
          setHasRemoteStream(false);
          setPeerState('ai_consult');
        }
      }
    });
    session.startListening();
    webrtcRef.current = session;
    return () => {
      session.close();
      webrtcRef.current = null;
    };
  }, [isOpen, roomId]);

  // Real Camera Media Capture
  useEffect(() => {
    if (!isOpen || !isCameraOn || isScreenSharing) {
      if (localStreamRef.current && !isCameraOn) {
        localStreamRef.current.getVideoTracks().forEach((t) => t.stop());
      }
      if (!isCameraOn && !isScreenSharing) {
        setHasCameraStream(false);
      }
      return;
    }

    let cancelled = false;
    const constraints = videoQuality === '1080p HD'
      ? { video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 }, facingMode: 'user' }, audio: false }
      : { video: { width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 }, facingMode: 'user' }, audio: false };

    navigator.mediaDevices
      ?.getUserMedia(constraints)
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        setHasCameraStream(true);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        webrtcRef.current?.setLocalStream(stream);
      })
      .catch(() => {
        if (!cancelled) setHasCameraStream(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isCameraOn, videoQuality, isScreenSharing]);

  // Cleanup all hardware streams when modal closes
  useEffect(() => {
    if (isOpen) return;
    speechEngine.stopListening();
    speechEngine.stopSpeaking();
    speechEngine.stopMicrophoneAnalyser();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
  }, [isOpen]);

  // Process user voice/text query and speak clinical answer
  const handleClinicianTurn = useCallback(
    async (userQuery: string) => {
      const cleaned = userQuery.trim();
      if (!cleaned) return;

      const stamp = formatTimer(callSeconds);
      const patientEntry: CallTranscriptEntry = {
        id: `pt-${Date.now()}`,
        speaker: 'Patient',
        speakerName: patientCtx.name,
        text: cleaned,
        time: stamp
      };
      setTranscript((prev) => [...prev, patientEntry]);
      setIsThinking(true);

      const { reply, translation } = await generateClinicalCallReply({
        query: cleaned,
        clinician: selectedClinician,
        language,
        patientName: patientCtx.name,
        vitals: patientCtx.vitals,
        forceOffline: isOfflineMode
      });

      setIsThinking(false);
      setInterimSpoken('');
      setLiveCaption(reply);
      setLiveCaptionTranslated(translation);

      const docEntry: CallTranscriptEntry = {
        id: `doc-${Date.now()}`,
        speaker: 'Doctor',
        speakerName: selectedClinician.name,
        text: reply,
        translatedText: language !== 'English' ? translation : undefined,
        time: formatTimer(callSeconds + 1)
      };
      setTranscript((prev) => [...prev, docEntry]);

      if (isSpeakerOn) {
        const bcp = (VIDEO_BCP47_MAP[language] || VIDEO_BCP47_MAP.English).tts;
        const spokenOutput = liveVoiceTranslate && language !== 'English' && translation ? translation : reply;
        speechEngine.speak(spokenOutput, {
          rate: 0.96,
          lang: bcp,
          onStart: () => setIsClinicianSpeaking(true),
          onEnd: () => setIsClinicianSpeaking(false),
          onError: () => setIsClinicianSpeaking(false)
        });
      }
    },
    [callSeconds, isOfflineMode, isSpeakerOn, language, liveVoiceTranslate, patientCtx.name, patientCtx.vitals, selectedClinician]
  );

  // Real Microphone Analyser & Speech-to-Text when Mic toggled ON
  useEffect(() => {
    if (!isOpen || !isMicOn) {
      speechEngine.stopListening();
      speechEngine.stopMicrophoneAnalyser();
      if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
      setInterimSpoken('');
      setMicSpectrum([14, 20, 26, 22, 30, 24, 18, 14]);
      return;
    }

    let cancelled = false;
    const dataArray = new Uint8Array(16);
    let lastSpectrumDraw = 0;

    void speechEngine.setupMicrophoneAnalyser().then((analyser) => {
      if (cancelled || !analyser) return;
      const tick = (now: number) => {
        if (cancelled) return;
        micRafRef.current = requestAnimationFrame(tick);
        if (now - lastSpectrumDraw < 65) return; // ~15 fps throttle avoids 60fps React tree churn
        lastSpectrumDraw = now;
        speechEngine.getAnalyserData(dataArray);
        const bars = Array.from({ length: 8 }, (_, idx) => {
          const val = dataArray[idx] || 0;
          return Math.max(14, Math.min(100, Math.round((val / 255) * 100) + 12));
        });
        setMicSpectrum(bars);
      };
      micRafRef.current = requestAnimationFrame(tick);
    });

    if (speechEngine.isSTTSupported()) {
      const sttLang = (VIDEO_BCP47_MAP[language] || VIDEO_BCP47_MAP.English).stt;
      speechEngine.startListening(
        {
          onResult: (spoken, isFinal) => {
            if (!isFinal) {
              setInterimSpoken(spoken);
              return;
            }
            setInterimSpoken('');
            if (spoken.trim().length > 2) {
              void handleClinicianTurn(spoken);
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
      if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
    };
  }, [isOpen, isMicOn, language, handleClinicianTurn]);

  useEffect(() => {
    transcriptBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  // Preload clinician portrait for live animated clinical video canvas
  useEffect(() => {
    if (!isOpen) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = selectedClinician.avatar;
    img.onload = () => {
      clinicianImgRef.current = img;
    };
    img.onerror = () => {
      clinicianImgRef.current = null;
    };
  }, [isOpen, selectedClinician.avatar]);

  // Auto-advance interactive care video guide steps smoothly while playing
  useEffect(() => {
    if (!isOpen || !isVideoPlaying || videoChannel !== 'care_guide') return;
    const id = window.setInterval(() => {
      setCareGuideStep((s) => (s + 1) % 4);
    }, 5500);
    return () => window.clearInterval(id);
  }, [isOpen, isVideoPlaying, videoChannel]);

  const videoRenderStateRef = useRef({
    isVideoPlaying,
    videoChannel,
    careGuideStep,
    clinicianName: selectedClinician.name,
    clinicianSpecialty: selectedClinician.specialty,
    isClinicianSpeaking,
    isMicOn,
    hr: patientCtx.vitals.hr || 76,
    videoQuality,
    language
  });

  useEffect(() => {
    videoRenderStateRef.current = {
      isVideoPlaying,
      videoChannel,
      careGuideStep,
      clinicianName: selectedClinician.name,
      clinicianSpecialty: selectedClinician.specialty,
      isClinicianSpeaking,
      isMicOn,
      hr: patientCtx.vitals.hr || 76,
      videoQuality,
      language
    };
  }, [
    isVideoPlaying,
    videoChannel,
    careGuideStep,
    selectedClinician.name,
    selectedClinician.specialty,
    isClinicianSpeaking,
    isMicOn,
    patientCtx.vitals.hr,
    videoQuality,
    language
  ]);

  // Live Interactive Clinical Video Engine (streams 960x540 animated video onto <video> via captureStream without flicker)
  useEffect(() => {
    if (!isOpen) {
      if (syntheticStreamRef.current) {
        syntheticStreamRef.current.getTracks().forEach((tr) => tr.stop());
        syntheticStreamRef.current = null;
      }
      return;
    }

    const canvas = syntheticCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const captureFn = (canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }).captureStream;
    if (typeof captureFn === 'function') {
      try {
        const stream = captureFn.call(canvas, 20);
        syntheticStreamRef.current = stream;
        setSupportsVideoStream(true);
        if (syntheticVideoRef.current) {
          syntheticVideoRef.current.srcObject = stream;
          void syntheticVideoRef.current.play().catch(() => {
            // muted autoplay fallback handled gracefully
          });
        }
      } catch {
        setSupportsVideoStream(false);
      }
    } else {
      setSupportsVideoStream(false);
    }

    let rafId = 0;
    let phase = 0;
    let lastDraw = 0;

    const careSteps = [
      {
        title: '1. Fever & Malaria Protocol',
        sub: 'mRDT Screening · 2.5L Oral Hydration · Coartem Course',
        badge: 'FEVER / MALARIA VIDEO GUIDE',
        accent: '#f59e0b'
      },
      {
        title: '2. Respiratory & Airway Support',
        sub: 'Upright Posture · Paced 4s Breath Cycle · SpO2 Monitoring',
        badge: 'AIRWAY & BREATHING VIDEO',
        accent: '#38bdf8'
      },
      {
        title: '3. BP & Pulse Sensor Calibration',
        sub: 'Heart-Level Cuff · Rest 5 Min · Optical / BLE Telemetry',
        badge: 'CARDIOVASCULAR CHECK VIDEO',
        accent: '#10b981'
      },
      {
        title: '4. Red-Flag Recovery & 999 Alert',
        sub: 'Lateral Recovery Position · Emergency Dispatch Ready',
        badge: 'EMERGENCY TRIAGE VIDEO',
        accent: '#f43f5e'
      }
    ];

    const renderFrame = (now: number) => {
      rafId = requestAnimationFrame(renderFrame);
      if (now - lastDraw < 48) return; // ~20 fps matches captureStream(20) without extra GPU churn
      lastDraw = now;

      const s = videoRenderStateRef.current;
      if (s.isVideoPlaying) phase += 0.065;

      const W = canvas.width;
      const H = canvas.height;
      const hr = Math.max(48, Math.min(165, s.hr || 76));
      const beatFreq = hr / 60;

      // Ambient dark clinical studio gradient backdrop
      const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.38, 40, W * 0.5, H * 0.5, W * 0.72);
      bgGrad.addColorStop(0, s.videoChannel === 'cardiac_echo' ? '#082032' : s.videoChannel === 'care_guide' ? '#0c1f3d' : '#0b1830');
      bgGrad.addColorStop(1, '#040812');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle diagnostic background grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy < H; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      if (s.videoChannel === 'consultation') {
        const cx = W * 0.5;
        const cy = H * 0.43;
        const img = clinicianImgRef.current;

        const speakBoost = s.isClinicianSpeaking ? 1 : s.isMicOn ? 0.55 : 0.2;
        for (let r = 0; r < 3; r++) {
          const radius = 128 + r * 24 + Math.sin(phase * 2.2 - r) * (8 + speakBoost * 16);
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.strokeStyle = s.isClinicianSpeaking
            ? `rgba(16, 185, 129, ${0.35 - r * 0.1})`
            : `rgba(56, 189, 248, ${0.22 - r * 0.06})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        const avatarR = 112;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, avatarR, 0, Math.PI * 2);
        ctx.clip();

        if (img && img.complete && img.naturalWidth > 0) {
          const scale = 1.04 + Math.sin(phase * 0.8) * 0.018;
          const aspect = img.naturalWidth / img.naturalHeight;
          const drawH = avatarR * 2.15 * scale;
          const drawW = drawH * aspect;
          ctx.drawImage(img, cx - drawW / 2, cy - avatarR * 1.05, drawW, drawH);
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(cx - avatarR, cy - avatarR, avatarR * 2, avatarR * 2);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 56px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            s.clinicianName
              .replace(/^Dr\.\s*/i, '')
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2),
            cx,
            cy
          );
        }
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cx, cy, avatarR + 2, 0, Math.PI * 2);
        ctx.strokeStyle = s.isClinicianSpeaking ? '#34d399' : '#38bdf8';
        ctx.lineWidth = 3;
        ctx.stroke();

        const barCount = 16;
        const startX = cx - (barCount * 10) / 2;
        for (let b = 0; b < barCount; b++) {
          const amp = s.isClinicianSpeaking
            ? 10 + Math.abs(Math.sin(phase * 3.5 + b * 0.7)) * 28
            : 4 + Math.abs(Math.sin(phase * 1.4 + b * 0.5)) * 7;
          ctx.fillStyle = s.isClinicianSpeaking ? '#34d399' : '#38bdf8';
          ctx.fillRect(startX + b * 10, cy + avatarR + 22 - amp / 2, 5, amp);
        }

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 18px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${s.clinicianName} · ${s.clinicianSpecialty}`, cx, H * 0.8);
      } else if (s.videoChannel === 'cardiac_echo') {
        const apexX = W * 0.5;
        const apexY = 92;
        const coneR = 325;
        const systolic = Math.pow(Math.max(0, Math.sin(phase * beatFreq * 2.2)), 2);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(apexX, apexY);
        ctx.arc(apexX, apexY, coneR, Math.PI * 0.28, Math.PI * 0.72);
        ctx.closePath();
        ctx.fillStyle = '#020b16';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.clip();

        for (let st = 1; st < 10; st++) {
          ctx.beginPath();
          ctx.arc(apexX, apexY, (coneR / 10) * st, Math.PI * 0.28, Math.PI * 0.72);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        const wallContract = systolic * 18;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(apexX - 34, apexY + 185, 36 - wallContract * 0.6, 68 - wallContract * 0.5, -0.18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(apexX + 34, apexY + 185, 34 - wallContract * 0.5, 64 - wallContract * 0.4, 0.18, 0, Math.PI * 2);
        ctx.stroke();

        const dopplerGrad = ctx.createRadialGradient(apexX, apexY + 205, 6, apexX, apexY + 205, 58);
        dopplerGrad.addColorStop(0, systolic > 0.3 ? 'rgba(244, 63, 94, 0.75)' : 'rgba(56, 189, 248, 0.65)');
        dopplerGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = dopplerGrad;
        ctx.beginPath();
        ctx.arc(apexX, apexY + 205, 58, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`TRANSTHORACIC 4-CH ECHO · EF ~62% · ${hr} BPM`, W * 0.5, H - 102);
      } else {
        const activeStep = careSteps[s.careGuideStep % careSteps.length];
        const cx = W * 0.5;
        const cy = H * 0.42;

        const pulseScale = 1 + Math.sin(phase * 1.4) * 0.18;
        ctx.beginPath();
        ctx.arc(cx, cy, 88 * pulseScale, 0, Math.PI * 2);
        ctx.fillStyle = `${activeStep.accent}22`;
        ctx.fill();
        ctx.strokeStyle = activeStep.accent;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, 52 + Math.cos(phase * 1.4) * 10, 0, Math.PI * 2);
        ctx.fillStyle = `${activeStep.accent}44`;
        ctx.fill();

        ctx.fillStyle = activeStep.accent;
        ctx.font = '800 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(activeStep.badge, cx, cy - 132);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 28px Inter, system-ui, sans-serif';
        ctx.fillText(activeStep.title, cx, cy + 148);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 16px Inter, system-ui, sans-serif';
        ctx.fillText(activeStep.sub, cx, cy + 180);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 18px monospace';
        ctx.fillText(
          s.careGuideStep === 1 ? (Math.sin(phase * 1.4) > 0 ? 'INHALE' : 'EXHALE') : `STEP ${s.careGuideStep + 1} / 4`,
          cx,
          cy + 6
        );
      }

      // Live Clinical ECG Trace Strip across lower video frame
      const ecgBaseY = H - 56;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fillRect(0, H - 84, W, 84);
      ctx.beginPath();
      for (let x = 24; x < W - 24; x += 4) {
        const norm = ((x * 0.025 + phase * beatFreq * 1.6) % (Math.PI * 2)) / (Math.PI * 2);
        let qrs = 0;
        if (norm > 0.18 && norm < 0.24) qrs = -4;
        else if (norm >= 0.24 && norm < 0.28) qrs = 6;
        else if (norm >= 0.28 && norm < 0.33) qrs = -26;
        else if (norm >= 0.33 && norm < 0.38) qrs = 10;
        else if (norm >= 0.46 && norm < 0.56) qrs = -6;
        const y = ecgBaseY + qrs;
        if (x === 24) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = s.isVideoPlaying ? '#ef4444' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(36, 34, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 13px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        `${s.isVideoPlaying ? 'PLAYING' : 'PAUSED'} · ${s.videoQuality} · ${s.language.toUpperCase()}`,
        50,
        39
      );
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isOpen]);

  const handleSelectClinician = (doc: ClinicianPersona) => {
    setSelectedClinician(doc);
    const g = getGreetingForLanguage(doc, language);
    setLiveCaption(g.primary);
    setLiveCaptionTranslated(g.translation);
    setTranscript((prev) => [
      ...prev,
      {
        id: `doc-switch-${Date.now()}`,
        speaker: 'Doctor',
        speakerName: doc.name,
        text: g.primary,
        translatedText: language !== 'English' ? g.translation : undefined,
        time: formatTimer(callSeconds)
      }
    ]);
    if (isSpeakerOn) {
      const bcp = (VIDEO_BCP47_MAP[language] || VIDEO_BCP47_MAP.English).tts;
      const spokenGreeting = liveVoiceTranslate && language !== 'English' && g.translation ? g.translation : g.primary;
      speechEngine.speak(spokenGreeting, {
        rate: 0.96,
        lang: bcp,
        onStart: () => setIsClinicianSpeaking(true),
        onEnd: () => setIsClinicianSpeaking(false)
      });
    }
  };

  const handleDispatchEmergencyAlarm = () => {
    void triggerDoctorMentorCallAlarm({
      targetRole: 'both',
      doctorName: selectedClinician.name,
      doctorPhone: selectedSmsContact?.role === 'doctor' ? selectedSmsContact.phone : '+256787674140',
      mentorName: 'Patient Mentor',
      mentorPhone: '+256700000112',
      senderName: patientCtx.name,
      priority: 'stat_emergency',
      reason: `Gemini Live Video STAT Escalation (${language}) from Room ${roomId}`,
      vitals: {
        heartRate: patientCtx.vitals.hr,
        spo2: patientCtx.vitals.spo2
      },
      autoEscalateSeconds: 0
    });
    setSmsStatusBanner(`STAT clinical alarm dispatched for Room ${roomId}.`);
  };

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setIsScreenSharing(false);
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = displayStream;
      setIsScreenSharing(true);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = displayStream;
      }
      webrtcRef.current?.setLocalStream(displayStream);
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setIsScreenSharing(false);
      });
    } catch {
      setLiveCaption('Screen sharing cancelled or unavailable on this browser; camera stream remains ready.');
    }
  };

  const handleSendText = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!messageInput.trim() || isThinking) return;
    const text = messageInput;
    setMessageInput('');
    void handleClinicianTurn(text);
  };

  const handleDispatchPrescription = () => {
    const rxNote = `Telehealth Rx (${selectedClinician.name}): Coartem 20/120mg & Paracetamol 500mg review prepared for ${patientCtx.name}.`;
    setRxSentNotice('Prescription logged to clinical dialogue and E-Pharmacy queue.');
    setTranscript((prev) => [
      ...prev,
      {
        id: `rx-${Date.now()}`,
        speaker: 'System',
        speakerName: 'Clinical Rx Relay',
        text: rxNote,
        time: formatTimer(callSeconds)
      }
    ]);
    setTimeout(() => setRxSentNotice(null), 4000);
  };

  const handleGenerateVideoSoap = useCallback(() => {
    const soap = generatePostCallSoapSummary({
      roomId,
      mode: 'video',
      durationSec: callSeconds,
      patientName: patientCtx.name,
      clinician: selectedClinician,
      language,
      vitals: patientCtx.vitals,
      transcript
    });
    savePostCallSoapSummary(soap);
    setActiveSoap(soap);
    setActiveTab('soap');
    return soap;
  }, [callSeconds, language, patientCtx.name, patientCtx.vitals, roomId, selectedClinician, transcript]);

  const handleHangUp = () => {
    playSoftCallTone('end');
    speechEngine.stopListening();
    speechEngine.stopSpeaking();
    speechEngine.stopMicrophoneAnalyser();

    const soap = generatePostCallSoapSummary({
      roomId,
      mode: 'video',
      durationSec: callSeconds,
      patientName: patientCtx.name,
      clinician: selectedClinician,
      language,
      vitals: patientCtx.vitals,
      transcript
    });
    savePostCallSoapSummary(soap);

    saveCallHistoryRecord({
      id: `call-${Date.now()}`,
      mode: 'video',
      peerName: selectedClinician.name,
      peerSpecialty: selectedClinician.specialty,
      language,
      durationSec: callSeconds,
      startedAt,
      roomId,
      summary: `SOAP (${soap.trajectory}, NEWS2 ${soap.news2Score}) · ${liveCaption}`,
      transcript: transcript.slice(-12)
    });
    setSavedHistory(getCallHistoryRecords());
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[250] flex items-center justify-center p-2 sm:p-4 bg-slate-950/88 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Doctorian Video Consultation Studio"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        transition={{ duration: 0.22 }}
        className={`w-full ${
          isFullscreen ? 'max-w-[98vw] h-[96vh]' : 'max-w-7xl h-[92vh] max-h-[880px]'
        } rounded-3xl bg-[#050914] border border-cyan-500/20 text-slate-100 shadow-[0_0_90px_rgba(37,99,235,0.18)] overflow-hidden flex flex-col`}
      >
        {/* TOP HEADER BAR — Gemini Live Spatial Video Studio */}
        <header className="px-4 sm:px-6 py-3 bg-[#080E1D]/95 backdrop-blur-xl border-b border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <img
                src={selectedClinician.avatar}
                alt={selectedClinician.name}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-cyan-400/50"
              />
              {isClinicianSpeaking && (
                <span className="absolute -inset-1 rounded-full border-2 border-cyan-400/70 animate-ping pointer-events-none" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white truncate">
                  {selectedClinician.name}
                </h2>
                <span className="text-xs font-mono tabular-nums text-emerald-400 font-semibold whitespace-nowrap">
                  {formatTimer(callSeconds)}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                {selectedClinician.specialty} · Gemini Live Video · Room {roomId}
                {isOfflineMode ? ' · Offline Engine' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={language}
              onChange={(e) => {
                const nextLang = e.target.value;
                setLanguage(nextLang);
                const g = getGreetingForLanguage(selectedClinician, nextLang);
                setLiveCaption(g.primary);
                setLiveCaptionTranslated(g.translation);
              }}
              aria-label="Select consultation language"
              className="bg-slate-900/90 border border-white/10 text-slate-200 text-xs font-medium rounded-xl px-2.5 sm:px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-500 max-w-[140px] sm:max-w-none"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setLiveVoiceTranslate((v) => !v)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                liveVoiceTranslate
                  ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
              }`}
              title="Speak and caption replies in the selected language"
            >
              <Languages className="w-3.5 h-3.5 text-cyan-300" />
              <span className="hidden lg:inline">Voice Translate</span>
            </button>

            <button
              type="button"
              onClick={handleDispatchEmergencyAlarm}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-xs font-semibold hidden sm:flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="Trigger Doctor Mentor urgent care alert"
            >
              <BellRing className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden xl:inline">Alert Team</span>
            </button>

            <button
              type="button"
              onClick={() => setVideoQuality((q) => (q === '1080p HD' ? '360p Saver' : '1080p HD'))}
              className="hidden md:inline-flex px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 text-xs font-mono font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              title="Switch video resolution for network bandwidth"
            >
              {videoQuality}
            </button>

            {onSwitchToVoice && (
              <button
                type="button"
                onClick={onSwitchToVoice}
                className="hidden md:flex px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-cyan-400" />
                <span>Voice Studio</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 cursor-pointer"
              aria-label="Toggle expanded view"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleHangUp}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 cursor-pointer"
              aria-label="Close video call"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* MAIN 2-ZONE WORKSPACE: Gemini Live Video Stage + Consultation Drawer */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-5 overflow-hidden">
          {/* LEFT 8 COLS: Primary HD Video Canvas + Live PiP + Spatial Captions */}
          <div
            className={`lg:col-span-8 flex flex-col min-h-[280px] sm:min-h-[380px] relative rounded-2xl bg-[#040812] border overflow-hidden transition-all ${
              isClinicianSpeaking || isThinking
                ? 'border-cyan-400/50 shadow-[0_0_45px_rgba(34,211,238,0.18)]'
                : 'border-white/10'
            }`}
          >
            {/* Primary Frame */}
            <div className="relative flex-1 w-full h-full overflow-hidden flex items-center justify-center">
              {/* Offscreen live renderer driving interactive <video> stream */}
              <canvas
                ref={syntheticCanvasRef}
                width={960}
                height={540}
                className={
                  !hasRemoteStream && !isPiPSwapped && !supportsVideoStream
                    ? 'w-full h-full object-cover'
                    : 'sr-only pointer-events-none'
                }
              />

              {hasRemoteStream && !isPiPSwapped ? (
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : isPiPSwapped ? (
                hasCameraStream || isScreenSharing ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full ${isScreenSharing ? 'object-contain bg-black' : 'object-cover scale-x-[-1]'}`}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 gap-2">
                    <div className="w-20 h-20 rounded-full bg-slate-800 flex items-center justify-center text-2xl font-bold text-white">
                      {patientCtx.name.slice(0, 2).toUpperCase()}
                    </div>
                    <p className="text-sm font-medium text-slate-300">{patientCtx.name} · Camera Off</p>
                  </div>
                )
              ) : (
                <video
                  ref={syntheticVideoRef}
                  autoPlay
                  playsInline
                  muted
                  loop
                  poster={selectedClinician.avatar}
                  className={`w-full h-full object-cover ${supportsVideoStream ? 'block' : 'hidden'}`}
                />
              )}

              {/* Contrast Scrim */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-slate-950/55 pointer-events-none" />

              {/* Top Left Call State & Offline Telemetry Text */}
              <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-3 pointer-events-none">
                <div className="bg-slate-950/75 backdrop-blur-md border border-white/10 rounded-xl px-3.5 py-2 flex items-center gap-3 text-xs text-slate-200 pointer-events-auto">
                  <span className="flex items-center gap-1.5 font-semibold text-emerald-400">
                    {isOfflineMode ? <WifiOff className="w-3.5 h-3.5 text-amber-400" /> : <Shield className="w-3.5 h-3.5" />}
                    <span>
                      {peerState === 'connected'
                        ? 'Direct WebRTC Peer Linked'
                        : peerState === 'ringing'
                        ? `Calling Room ${roomId}...`
                        : isOfflineMode
                        ? 'Offline Consultation Core'
                        : 'Encrypted Spatial Stream'}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    HR {patientCtx.vitals.hr} bpm · SpO2 {patientCtx.vitals.spo2}%
                  </span>
                </div>

                {/* Live Audio Waveform Meter */}
                <div className="hidden sm:flex items-center gap-1 bg-slate-950/75 backdrop-blur-md border border-white/10 rounded-xl px-3 py-2">
                  {micSpectrum.map((level, i) => (
                    <div
                      key={i}
                      className={`w-1 rounded-full transition-all duration-75 ${
                        isClinicianSpeaking
                          ? 'bg-emerald-400'
                          : isMicOn
                          ? 'bg-cyan-400'
                          : 'bg-slate-600'
                      }`}
                      style={{ height: `${Math.max(4, Math.round((isClinicianSpeaking ? 45 + (i % 3) * 16 : level) * 0.22))}px` }}
                    />
                  ))}
                  <span className="text-[11px] font-mono text-slate-300 ml-1.5">
                    {isClinicianSpeaking ? 'Speaking' : isMicOn ? 'Mic Live' : 'Mic Muted'}
                  </span>
                </div>
              </div>

              {/* Interim Live Speech Pill */}
              {interimSpoken && (
                <div className="absolute top-16 left-4 z-10 px-3 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 backdrop-blur-md flex items-center gap-2 text-xs text-cyan-100 pointer-events-none">
                  <Radio className="w-3.5 h-3.5 text-cyan-300 animate-pulse" />
                  <span className="truncate max-w-xs">{interimSpoken}</span>
                </div>
              )}

              {/* Closed Captions Overlay */}
              <AnimatePresence>
                {showCaptions && liveCaption && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    className="absolute bottom-4 left-4 right-36 sm:right-52 z-10 pointer-events-none"
                  >
                    <div
                      className="bg-slate-950/85 backdrop-blur-xl border border-cyan-400/20 rounded-2xl px-4 py-3 max-w-2xl shadow-xl"
                      dir={getLanguageFontProfile(language).dir}
                    >
                      <p className="text-xs font-semibold text-cyan-300 mb-0.5 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3" />
                        <span>
                          {selectedClinician.name} · {language}
                          {liveVoiceTranslate && language !== 'English' ? ' · Voice Translate' : ''}
                          {isThinking ? ' · Preparing response...' : ''}
                        </span>
                      </p>
                      <p className="text-sm text-white leading-snug">{liveCaption}</p>
                      {liveCaptionTranslated && language !== 'English' && (
                        <p className="text-xs text-cyan-200 mt-1 border-t border-white/10 pt-1">{liveCaptionTranslated}</p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Swappable Self-View Picture-in-Picture */}
              <button
                type="button"
                onClick={() => setIsPiPSwapped((v) => !v)}
                className="absolute bottom-4 right-4 w-28 h-20 sm:w-44 sm:h-28 rounded-2xl bg-slate-900 border border-white/20 hover:border-cyan-400 overflow-hidden shadow-xl z-20 cursor-pointer group transition-transform active:scale-95"
                title="Swap main video and self camera"
              >
                {isPiPSwapped ? (
                  <img
                    src={selectedClinician.avatar}
                    alt={selectedClinician.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : hasCameraStream || isScreenSharing ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full ${isScreenSharing ? 'object-contain bg-black' : 'object-cover scale-x-[-1]'}`}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-slate-300 text-xs gap-1">
                    <VideoOff className="w-4 h-4 text-slate-500" />
                    <span className="font-medium truncate px-2">{patientCtx.name}</span>
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-slate-950/80 flex items-center justify-between text-[10px] text-slate-200">
                  <span className="truncate">{isPiPSwapped ? selectedClinician.name.split(' ')[1] : 'You'}</span>
                  <ArrowLeftRight className="w-3 h-3 text-cyan-400 shrink-0" />
                </div>
              </button>
            </div>

            {/* Interactive Clinical Video Feed Controls (Play/Pause + Relevant Video Channels) */}
            {!hasRemoteStream && !isPiPSwapped && (
              <div className="px-3 py-2 bg-[#08101E] border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsVideoPlaying((p) => !p)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    aria-label={isVideoPlaying ? 'Pause clinical video' : 'Play clinical video'}
                  >
                    {isVideoPlaying ? <Pause className="w-3.5 h-3.5 text-amber-400" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
                    <span>{isVideoPlaying ? 'Pause' : 'Play'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVideoChannel('consultation')}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      videoChannel === 'consultation'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Clinic Feed</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVideoChannel('cardiac_echo')}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      videoChannel === 'cardiac_echo'
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    <HeartPulse className="w-3.5 h-3.5" />
                    <span>Cardiac Echo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVideoChannel('care_guide')}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      videoChannel === 'care_guide'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Care Guide Video</span>
                  </button>
                </div>

                {videoChannel === 'care_guide' && (
                  <div className="flex items-center gap-1">
                    {[0, 1, 2, 3].map((stepIdx) => (
                      <button
                        key={stepIdx}
                        type="button"
                        onClick={() => setCareGuideStep(stepIdx)}
                        className={`min-h-[30px] px-2 rounded-md text-[11px] font-mono font-bold cursor-pointer ${
                          careGuideStep === stepIdx
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                        }`}
                      >
                        {stepIdx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT 4 COLS: Smart Clinical Consultation Panel */}
          <aside className="lg:col-span-4 flex flex-col min-h-0 rounded-2xl bg-[#0C1425] border border-slate-800 overflow-hidden">
            {/* Segmented Tab Control */}
            <div className="p-2 bg-[#08101E] border-b border-slate-800 grid grid-cols-5 gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('dialogue')}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'dialogue' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Dialogue
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sms')}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'sms' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                SMS
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('vitals')}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'vitals' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Vitals
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!activeSoap) handleGenerateVideoSoap();
                  else setActiveTab('soap');
                }}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'soap' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                SOAP
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('room')}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'room' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Log
              </button>
            </div>

            {/* Tab 1: Clinician Switcher + Live Transcript & Input */}
            {activeTab === 'dialogue' && (
              <div className="flex-1 min-h-0 flex flex-col">
                {/* Horizontal Clinician Switcher */}
                <div className="px-3 py-2.5 border-b border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
                  {UGANDAN_CLINICIAN_PERSONAS.map((doc) => {
                    const active = doc.id === selectedClinician.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => handleSelectClinician(doc)}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium shrink-0 cursor-pointer transition-colors border ${
                          active
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <img
                          src={doc.avatar}
                          alt={doc.name}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-lg object-cover"
                        />
                        <span className="whitespace-nowrap">{doc.name.replace('Dr. ', 'Dr. ')}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Transcript Stream */}
                <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                  {transcript.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3 rounded-2xl text-xs leading-relaxed ${
                        item.speaker === 'Patient'
                          ? 'bg-blue-600/20 border border-blue-500/30 text-slate-100 ml-4'
                          : item.speaker === 'System'
                          ? 'bg-emerald-950/50 border border-emerald-700/40 text-emerald-200'
                          : 'bg-slate-900 border border-slate-800 text-slate-200 mr-4'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span className="font-semibold text-slate-300">{item.speakerName}</span>
                        <span className="font-mono tabular-nums">{item.time}</span>
                      </div>
                      <p>{item.text}</p>
                      {item.translatedText && (
                        <p className="text-[11px] text-cyan-300 mt-1">{item.translatedText}</p>
                      )}
                    </div>
                  ))}
                  <div ref={transcriptBottomRef} />
                </div>

                {/* Ask by Text or Speech */}
                <form onSubmit={handleSendText} className="p-3 border-t border-slate-800 flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder={`Speak or message ${selectedClinician.name}...`}
                    className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={!messageInput.trim() || isThinking}
                    className="min-h-[40px] px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </div>
            )}

            {/* Tab: Registered Doctors & Patients Video Ring + Automatic SMS */}
            {activeTab === 'sms' && (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Registered Numbers</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setAutoSmsEnabled((v) => !v)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase cursor-pointer border ${
                      autoSmsEnabled
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    Auto-SMS: {autoSmsEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setSmsGroup('doctor');
                      setPairedNotifyId('');
                      if (directory.doctors[0]) setSelectedSmsContact(directory.doctors[0]);
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                      smsGroup === 'doctor' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Doctors ({directory.doctors.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSmsGroup('patient');
                      setPairedNotifyId('');
                      if (directory.patients[0]) setSelectedSmsContact(directory.patients[0]);
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                      smsGroup === 'patient' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Patients ({directory.patients.length})
                  </button>
                </div>

                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {(smsGroup === 'doctor' ? directory.doctors : directory.patients).map((c) => {
                    const isSel = selectedSmsContact?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedSmsContact(c)}
                        className={`w-full px-2.5 py-2 rounded-xl border text-left cursor-pointer flex items-center justify-between gap-2 ${
                          isSel
                            ? 'bg-blue-600/20 border-cyan-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{c.name}</p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {c.specialty || c.district || c.mrn || c.role}
                          </p>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-cyan-300 shrink-0">{c.phone}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <select
                    value={pairedNotifyId}
                    onChange={(e) => setPairedNotifyId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-[11px] text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="">
                      {smsGroup === 'doctor'
                        ? 'Optional: Also Auto-SMS a registered patient...'
                        : 'Optional: Also Auto-SMS supervising doctor...'}
                    </option>
                    {(smsGroup === 'doctor' ? directory.patients : directory.doctors).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.phone})
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={customSmsNote}
                    onChange={(e) => setCustomSmsNote(e.target.value)}
                    placeholder="Custom SMS video invite or triage note..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                  />

                  <button
                    type="button"
                    disabled={!selectedSmsContact || isDispatchingSms}
                    onClick={() => void handleVideoCallAndSms()}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isDispatchingSms ? <DoctorianLoader className="w-4 h-4 text-white" /> : <PhoneCall className="w-4 h-4" />}
                    <span>
                      {selectedSmsContact ? `Video Call & Auto-SMS ${selectedSmsContact.name.split(' ')[0]}` : 'Call & Auto-SMS'}
                    </span>
                  </button>

                  {smsStatusBanner && (
                    <p className="text-[11px] text-emerald-300 bg-emerald-950/40 border border-emerald-700/40 rounded-xl px-2.5 py-1.5">
                      {smsStatusBanner}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 pt-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Dispatched SMS Log ({smsDispatches.length})
                  </p>
                  {smsDispatches.slice(0, 6).map((s) => (
                    <div key={s.id} className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-[11px] space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white truncate flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          {s.recipientName}
                        </span>
                        <span className="font-mono text-cyan-300 shrink-0">{s.recipientPhone}</span>
                      </div>
                      <p className="text-slate-300 line-clamp-2">{s.messageBody}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 2: Live Patient Vitals & Quick Clinical Prescription */}
            {activeTab === 'vitals' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Patient Session Profile
                  </h3>
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-white">{patientCtx.name}</p>
                      <p className="text-xs text-slate-400">
                        {patientCtx.district} · ID {patientCtx.id}
                      </p>
                    </div>
                    <Activity className="w-5 h-5 text-cyan-400" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                    <p className="text-xs text-slate-400">Heart Rate</p>
                    <p className="text-lg font-mono font-bold tabular-nums text-white mt-0.5">
                      {patientCtx.vitals.hr} bpm
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                    <p className="text-xs text-slate-400">Blood Oxygen</p>
                    <p className="text-lg font-mono font-bold tabular-nums text-cyan-400 mt-0.5">
                      {patientCtx.vitals.spo2}%
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                    <p className="text-xs text-slate-400">Blood Pressure</p>
                    <p className="text-lg font-mono font-bold tabular-nums text-white mt-0.5">
                      {patientCtx.vitals.bp}
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                    <p className="text-xs text-slate-400">Temperature</p>
                    <p className="text-lg font-mono font-bold tabular-nums text-white mt-0.5">
                      {patientCtx.vitals.temp}°C
                    </p>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    One-Tap Clinical Actions
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleClinicianTurn('Please review my current vital signs and advise next steps.')}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 text-left flex items-center justify-between cursor-pointer"
                  >
                    <span>Ask Clinician to Review Live Vitals</span>
                    <Activity className="w-4 h-4 text-cyan-400" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDispatchPrescription}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white text-left flex items-center justify-between cursor-pointer"
                  >
                    <span>Generate & Log Telehealth Prescription</span>
                    <Pill className="w-4 h-4" />
                  </button>
                  {rxSentNotice && (
                    <p className="text-xs text-emerald-400 font-medium pt-1">{rxSentNotice}</p>
                  )}
                </div>
              </div>
            )}

            {/* Tab: Post-Call SOAP Note & Multilingual Summary */}
            {activeTab === 'soap' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                      Video Consultation SOAP
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Auto-structured with live vitals &amp; {language} instructions
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleGenerateVideoSoap()}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Regenerate
                  </button>
                </div>

                {activeSoap ? (
                  <div className="space-y-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between font-mono tabular-nums text-[11px]">
                      <span className="text-cyan-300">NEWS2 {activeSoap.news2Score}/20</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-200">qSOFA {activeSoap.qsofaScore}/3</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-emerald-300">{activeSoap.trajectory}</span>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2 leading-relaxed">
                      <p><span className="font-bold text-cyan-300">S:</span> {activeSoap.subjective}</p>
                      <p><span className="font-bold text-cyan-300">O:</span> <span className="font-mono">{activeSoap.objective}</span></p>
                      <p><span className="font-bold text-cyan-300">A:</span> {activeSoap.assessment}</p>
                      <p><span className="font-bold text-cyan-300">P:</span> {activeSoap.plan}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/30 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-cyan-300">
                          Patient Summary ({activeSoap.language})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const bcp = (VIDEO_BCP47_MAP[language] || VIDEO_BCP47_MAP.English).tts;
                            speechEngine.speak(activeSoap.patientAdviceTranslated, {
                              rate: 0.96,
                              lang: bcp,
                              onStart: () => setIsClinicianSpeaking(true),
                              onEnd: () => setIsClinicianSpeaking(false)
                            });
                          }}
                          className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Speak Advice</span>
                        </button>
                      </div>
                      <p className="text-xs text-slate-100 leading-relaxed">{activeSoap.patientAdviceTranslated}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(activeSoap.fullText);
                          setCopiedSoap(true);
                          setTimeout(() => setCopiedSoap(false), 1800);
                        }}
                        className="min-h-[38px] rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedSoap ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedSoap ? 'Copied SOAP' : 'Copy SOAP'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([activeSoap.fullText], { type: 'text/plain;charset=utf-8' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `Doctorian_Video_SOAP_${roomId}.txt`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="min-h-[38px] rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Export .TXT</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Generating structured consultation SOAP record...</p>
                )}
              </div>
            )}

            {/* Tab 3: Live WebRTC Peer Room Invite & Call History */}
            {activeTab === 'room' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-cyan-400" />
                      <span>Direct WebRTC Peer Room</span>
                    </span>
                    <span className="text-xs font-mono font-bold text-cyan-300">{roomId}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(roomId);
                        setCopiedRoom(true);
                        setTimeout(() => setCopiedRoom(false), 2000);
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedRoom ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedRoom ? 'Copied ID' : 'Copy ID'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('sms');
                        const doc = directory.doctors[0];
                        if (doc) void handleVideoCallAndSms(doc);
                        else webrtcRef.current?.sendRoomInvite('doctor', patientCtx.name);
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Ring &amp; Auto-SMS Doctor
                    </button>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={joinRoomInput}
                      onChange={(e) => setJoinRoomInput(e.target.value)}
                      placeholder="Enter peer Room ID (e.g. DR-4812)"
                      className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!joinRoomInput.trim()) return;
                        const target = joinRoomInput.trim().toUpperCase();
                        setRoomId(target);
                        webrtcRef.current?.joinRoom(target, patientCtx.name);
                      }}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                    >
                      Join
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Saved Call History</span>
                  </h3>
                  {savedHistory.length === 0 ? (
                    <p className="text-xs text-slate-500">Completed video & voice consultations are stored here automatically.</p>
                  ) : (
                    savedHistory.slice(0, 5).map((rec) => (
                      <div key={rec.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
                        <div className="flex items-center justify-between font-semibold text-white">
                          <span className="truncate">{rec.peerName}</span>
                          <span className="font-mono tabular-nums text-cyan-400">{formatTimer(rec.durationSec)}</span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {rec.mode.toUpperCase()} · {rec.language} · {new Date(rec.startedAt).toLocaleDateString()}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* BOTTOM CONTROL DOCK — Accessible >=44px Touch Targets */}
        <footer className="px-4 sm:px-6 py-3.5 bg-[#0C1425] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCaptions((v) => !v)}
              className={`min-h-[44px] px-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                showCaptions ? 'bg-blue-600/25 text-cyan-300 border border-blue-500/40' : 'bg-slate-900 text-slate-400 border border-slate-800'
              }`}
            >
              <Subtitles className="w-4 h-4" />
              <span className="hidden sm:inline">Captions</span>
            </button>

            <button
              type="button"
              onClick={() => handleGenerateVideoSoap()}
              className="min-h-[44px] px-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline">SOAP Note</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsMicOn((v) => !v)}
              className={`min-h-[44px] min-w-[44px] px-3.5 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                isMicOn ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              aria-label={isMicOn ? 'Mute microphone' : 'Unmute microphone'}
            >
              {isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4 text-rose-400" />}
              <span className="hidden sm:inline">{isMicOn ? 'Mic On' : 'Mic Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCameraOn((v) => !v)}
              className={`min-h-[44px] min-w-[44px] px-3.5 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                isCameraOn ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-rose-600/20 border border-rose-500/40 text-rose-300'
              }`}
              aria-label={isCameraOn ? 'Turn off camera' : 'Turn on camera'}
            >
              {isCameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
              <span className="hidden sm:inline">{isCameraOn ? 'Camera' : 'Cam Off'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleScreenShare}
              className={`min-h-[44px] min-w-[44px] px-3.5 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                isScreenSharing ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              aria-label="Share screen"
            >
              <MonitorUp className="w-4 h-4" />
              <span className="hidden md:inline">{isScreenSharing ? 'Sharing' : 'Share'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isSpeakerOn) speechEngine.stopSpeaking();
                setIsSpeakerOn((v) => !v);
              }}
              className={`min-h-[44px] min-w-[44px] px-3.5 rounded-2xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                isSpeakerOn ? 'bg-slate-800 text-cyan-300 hover:bg-slate-700' : 'bg-slate-900 text-slate-500 border border-slate-800'
              }`}
              aria-label={isSpeakerOn ? 'Mute speaker audio' : 'Enable speaker audio'}
            >
              {isSpeakerOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleHangUp}
              className="min-h-[44px] px-5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-lg shadow-rose-950/50"
            >
              <PhoneOff className="w-4 h-4" />
              <span>End Call</span>
            </button>
          </div>

          <div className="hidden xl:flex items-center gap-2 text-xs text-slate-400">
            <MessageSquare className="w-4 h-4 text-slate-500" />
            <span>{transcript.length} messages recorded</span>
          </div>
        </footer>
      </motion.div>
    </div>
  );
};

export default DoctorianVideoConsultationModal;
