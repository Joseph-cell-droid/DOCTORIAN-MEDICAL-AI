import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Volume2,
  VolumeX,
  Subtitles,
  ArrowLeftRight,
  Send,
  Pill,
  Activity,
  Shield,
  Copy,
  Check,
  WifiOff,
  Clock,
  FileText,
  PhoneCall,
  CheckCircle2,
  Languages,
  BellRing,
  SwitchCamera,
  Phone,
  MoreHorizontal,
  X,
  Lock,
  ChevronDown,
  UserPlus
} from 'lucide-react';
import { api, type TelephonyContact, type SmsDispatchRecord } from '../api';
import { DoctorianLoader } from './DoctorianLoader';
import { triggerDoctorMentorCallAlarm } from '../utils/doctorMentorAlarmEngine';
import { UGANDAN_CLINICIAN_PERSONAS, ClinicianPersona } from '../utils/ugandanMedicalLexicon';
import { speechEngine } from '../utils/speechEngine';
import { SUPPORTED_LANGUAGES, getAppLanguage, getLanguageFontProfile, normalizeLanguageCode } from '../utils/translations';
import {
  getSpeechLocaleForLanguage,
  isWebSpeechRecognitionAvailable,
  startAudioClipRecorder,
  translateClinicalSpeechText,
  type RecorderSessionHandle
} from '../utils/voiceTranslator';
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
  initialPeerName?: string;
  initialPeerSubtitle?: string;
  initialPeerAvatar?: string;
}

export const DoctorianVideoConsultationModal: React.FC<DoctorianVideoConsultationModalProps> = ({
  isOpen,
  onClose,
  onSwitchToVoice,
  initialRoomId,
  initialPeerName,
  initialPeerSubtitle,
  initialPeerAvatar
}) => {
  const [selectedClinician, setSelectedClinician] = useState<ClinicianPersona>(UGANDAN_CLINICIAN_PERSONAS[0]);
  const [avatarError, setAvatarError] = useState(false);
  const [language, setLanguage] = useState<string>(() => normalizeLanguageCode(getAppLanguage()));
  const [videoQuality, setVideoQuality] = useState<'1080p HD' | '360p Saver'>('1080p HD');

  // Hardware & two-sided live broadcast state
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isMicOn, setIsMicOn] = useState<boolean>(() => Boolean(initialRoomId));
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [hasCameraStream, setHasCameraStream] = useState(false);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [remoteFallbackFrame, setRemoteFallbackFrame] = useState<string | null>(null);
  const [remotePeerName, setRemotePeerName] = useState<string | null>(null);
  const [remoteMediaState, setRemoteMediaState] = useState<{ micOn?: boolean; camOn?: boolean }>({});
  const [isPiPSwapped, setIsPiPSwapped] = useState(false);
  const [showCaptions, setShowCaptions] = useState(false);
  const [showChrome, setShowChrome] = useState(true);
  const [liveVoiceTranslate, setLiveVoiceTranslate] = useState<boolean>(true);
  const [interimSpoken, setInterimSpoken] = useState<string>('');
  const [isRecordingVoiceClip, setIsRecordingVoiceClip] = useState(false);
  const [isClipTranscribing, setIsClipTranscribing] = useState(false);

  // Slide-up bottom drawer (hidden by default so call screen stays plain & card-free)
  const [drawerTab, setDrawerTab] = useState<'dialogue' | 'invite' | 'vitals' | 'soap' | null>(null);
  const [activeSoap, setActiveSoap] = useState<PostCallSoapSummary | null>(null);
  const [copiedSoap, setCopiedSoap] = useState(false);

  // Call timing & WebRTC / Mesh state
  const [callSeconds, setCallSeconds] = useState(0);
  const [startedAt] = useState(() => new Date().toISOString());
  const [roomId, setRoomId] = useState(() => initialRoomId || createCallRoomId());
  const [joinRoomInput, setJoinRoomInput] = useState('');
  const [peerState, setPeerState] = useState<'ai_consult' | 'ringing' | 'connected' | 'ended'>(() =>
    initialRoomId ? 'ringing' : 'ai_consult'
  );
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(() =>
    typeof window !== 'undefined' && (localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine)
  );

  // Speech & consultation state
  const [isClinicianSpeaking, setIsClinicianSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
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

  const localMainVideoRef = useRef<HTMLVideoElement | null>(null);
  const localPipVideoRef = useRef<HTMLVideoElement | null>(null);
  const captureVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteMainVideoRef = useRef<HTMLVideoElement | null>(null);
  const remotePipVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const frameRelayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const webrtcRef = useRef<TelehealthWebRTCSession | null>(null);
  const bindVideoStreamsRef = useRef<() => void>(() => {});
  const pendingJoinRoomRef = useRef<string | null>(initialRoomId ? initialRoomId.trim().toUpperCase() : null);
  const transcriptBottomRef = useRef<HTMLDivElement | null>(null);
  const remoteFrameTimeoutRef = useRef<number | null>(null);
  const voiceClipRecorderRef = useRef<RecorderSessionHandle | null>(null);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Sync incoming roomId & avatar error state when modal opens
  useEffect(() => {
    setAvatarError(false);
  }, [initialPeerAvatar, isOpen]);

  useEffect(() => {
    if (isOpen && initialRoomId) {
      setRoomId(initialRoomId.trim().toUpperCase());
      setPeerState('ringing');
      setIsMicOn(true);
      setIsCameraOn(true);
    }
  }, [isOpen, initialRoomId]);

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

  // Call timer + directory bootstrap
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

  // Attach local, capture & remote MediaStreams cleanly whenever swap or streams change
  const bindVideoStreams = useCallback(() => {
    const activeLocal = isScreenSharing ? screenStreamRef.current : localStreamRef.current;
    if (captureVideoRef.current) {
      if (captureVideoRef.current.srcObject !== (activeLocal || null)) {
        captureVideoRef.current.srcObject = activeLocal || null;
      }
      if (activeLocal) void captureVideoRef.current.play().catch(() => {});
    }
    if (localMainVideoRef.current) {
      if (localMainVideoRef.current.srcObject !== (activeLocal || null)) {
        localMainVideoRef.current.srcObject = activeLocal || null;
      }
      if (activeLocal) void localMainVideoRef.current.play().catch(() => {});
    }
    if (localPipVideoRef.current) {
      if (localPipVideoRef.current.srcObject !== (activeLocal || null)) {
        localPipVideoRef.current.srcObject = activeLocal || null;
      }
      if (activeLocal) void localPipVideoRef.current.play().catch(() => {});
    }
    const activeRemote = remoteStreamRef.current;
    if (remoteMainVideoRef.current) {
      if (remoteMainVideoRef.current.srcObject !== (activeRemote || null)) {
        remoteMainVideoRef.current.srcObject = activeRemote || null;
      }
      if (activeRemote) {
        remoteMainVideoRef.current.muted = !isSpeakerOn;
        void remoteMainVideoRef.current.play().catch(() => {});
      }
    }
    if (remotePipVideoRef.current) {
      if (remotePipVideoRef.current.srcObject !== (activeRemote || null)) {
        remotePipVideoRef.current.srcObject = activeRemote || null;
      }
      if (activeRemote) {
        remotePipVideoRef.current.muted = !isSpeakerOn;
        void remotePipVideoRef.current.play().catch(() => {});
      }
    }
  }, [isScreenSharing, isSpeakerOn]);

  useEffect(() => {
    bindVideoStreamsRef.current = bindVideoStreams;
    bindVideoStreams();
  }, [bindVideoStreams, isPiPSwapped, hasCameraStream, hasRemoteStream, remoteFallbackFrame, isCameraOn]);

  // Bidirectional WebRTC + WebSocket Frame Relay Peer Session (never torn down by speaker/screen toggles)
  useEffect(() => {
    if (!isOpen) return;
    const session = new TelehealthWebRTCSession({
      roomId,
      mode: 'video',
      onRemoteStream: (stream) => {
        remoteStreamRef.current = stream;
        setHasRemoteStream(true);
        setRemoteFallbackFrame(null);
        setPeerState('connected');
        window.setTimeout(() => bindVideoStreamsRef.current(), 20);
      },
      onRemoteFrame: (dataUrl, fromName) => {
        setRemoteFallbackFrame(dataUrl);
        if (fromName) setRemotePeerName(fromName);
        setPeerState('connected');
        if (remoteFrameTimeoutRef.current) window.clearTimeout(remoteFrameTimeoutRef.current);
        remoteFrameTimeoutRef.current = window.setTimeout(() => {
          setRemoteFallbackFrame(null);
        }, 4500);
      },
      onRemoteMediaState: (st) => {
        if (st.peerName) setRemotePeerName(st.peerName);
        setRemoteMediaState({ micOn: st.micOn, camOn: st.camOn });
      },
      onStateChange: (st) => {
        if (st === 'ringing') setPeerState('ringing');
        if (st === 'connected') setPeerState('connected');
        if (st === 'ended') {
          remoteStreamRef.current = null;
          setHasRemoteStream(false);
          setRemoteFallbackFrame(null);
          setPeerState('ai_consult');
        }
      }
    });

    session.startListening();
    webrtcRef.current = session;

    const currentLocal = screenStreamRef.current || localStreamRef.current;
    if (currentLocal) {
      session.setLocalStream(currentLocal);
    }

    const targetJoin =
      (initialRoomId && initialRoomId.trim().toUpperCase() === roomId ? roomId : null) ||
      (pendingJoinRoomRef.current === roomId ? roomId : null);

    if (targetJoin) {
      pendingJoinRoomRef.current = null;
      session.joinRoom(targetJoin, patientCtx.name);
    }

    return () => {
      if (remoteFrameTimeoutRef.current) window.clearTimeout(remoteFrameTimeoutRef.current);
      session.close();
      webrtcRef.current = null;
    };
  }, [isOpen, roomId, initialRoomId, patientCtx.name]);

  // Real Camera + Mic Media Capture (with facingMode flip and graceful audio fallback)
  useEffect(() => {
    if (!isOpen || !isCameraOn || isScreenSharing) {
      if (!isCameraOn && !isScreenSharing) {
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((t) => t.stop());
          localStreamRef.current = null;
        }
        setHasCameraStream(false);
        webrtcRef.current?.sendMediaState({ micOn: isMicOn, camOn: false, peerName: patientCtx.name });
      }
      return;
    }

    let cancelled = false;
    const videoConstraint =
      videoQuality === '1080p HD'
        ? { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 }, facingMode }
        : { width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 20, max: 24 }, facingMode };

    const acquireMedia = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return;
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: true });
      } catch {
        // Retry video-only if microphone permission was denied or unavailable
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
        } catch {
          stream = null;
        }
      }

      if (cancelled) {
        stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (!stream) {
        setHasCameraStream(false);
        return;
      }

      stream.getAudioTracks().forEach((track) => {
        track.enabled = isMicOn;
      });

      localStreamRef.current = stream;
      setHasCameraStream(true);
      webrtcRef.current?.setLocalStream(stream);
      webrtcRef.current?.sendMediaState({ micOn: isMicOn, camOn: true, peerName: patientCtx.name });
      window.setTimeout(bindVideoStreams, 20);
    };

    void acquireMedia();

    return () => {
      cancelled = true;
    };
  }, [isOpen, isCameraOn, videoQuality, isScreenSharing, facingMode, bindVideoStreams, patientCtx.name]);

  // Propagate Mic mute/unmute directly onto WebRTC audio tracks & peer presence state
  useEffect(() => {
    if (!isOpen) return;
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = isMicOn;
    });
    webrtcRef.current?.sendMediaState({ micOn: isMicOn, camOn: isCameraOn || isScreenSharing, peerName: patientCtx.name });
  }, [isOpen, isMicOn, isCameraOn, isScreenSharing, patientCtx.name]);

  // Two-sided Live Video Relay (~8fps JPEG over WS/BroadcastChannel whenever P2P WebRTC stream isn't active yet)
  useEffect(() => {
    if (!isOpen || (!hasCameraStream && !isScreenSharing)) return;
    if (peerState === 'ai_consult' && !hasRemoteStream && !remoteFallbackFrame && !initialRoomId) return;

    const canvas = frameRelayCanvasRef.current || document.createElement('canvas');
    frameRelayCanvasRef.current = canvas;
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const intervalId = window.setInterval(() => {
      const session = webrtcRef.current;
      if (!session || session.isWebRTCConnected()) return;
      const vid = captureVideoRef.current || localPipVideoRef.current || localMainVideoRef.current;
      if (!vid || vid.readyState < 2 || vid.videoWidth === 0) return;
      try {
        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.56);
        if (dataUrl.length <= 60000) {
          session.sendFallbackFrame(dataUrl, patientCtx.name);
        }
      } catch {
        // Ignore transient frame draw errors
      }
    }, 125);

    return () => window.clearInterval(intervalId);
  }, [isOpen, hasCameraStream, isScreenSharing, peerState, hasRemoteStream, remoteFallbackFrame, initialRoomId, patientCtx.name]);

  // Cleanup all hardware streams when modal closes
  useEffect(() => {
    if (isOpen) return;
    speechEngine.stopListening();
    speechEngine.stopSpeaking();
    speechEngine.stopMicrophoneAnalyser();
    voiceClipRecorderRef.current?.cancel();
    voiceClipRecorderRef.current = null;
    setIsRecordingVoiceClip(false);
    setIsClipTranscribing(false);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    remoteStreamRef.current = null;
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
      setRemotePeerName(target.name);
      webrtcRef.current?.sendRoomInvite('all', patientCtx.name || target.name);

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
          setSmsStatusBanner(`Ringing ${target.name} · Invite SMS sent to ${sentTo}`);
          setTranscript((prev) => [
            ...prev,
            {
              id: `sys-vsms-${Date.now()}`,
              speaker: 'System',
              speakerName: 'Video Call Relay',
              text: `Video call ringing ${target.name} (${target.phone}). Auto-SMS dispatched to ${sentTo}.`,
              time: formatTimer(callSeconds)
            }
          ]);
        } else {
          setSmsStatusBanner(`Ringing ${target.name} in Room ${roomId}.`);
        }
        setCustomSmsNote('');
      } catch (err: any) {
        setSmsStatusBanner(err?.message || 'Ringing room peer locally.');
      } finally {
        setIsDispatchingSms(false);
      }
    },
    [selectedSmsContact, roomId, autoSmsEnabled, customSmsNote, pairedNotifyId, callSeconds, patientCtx.name]
  );

  // Process user speech/text query and speak clinical answer with dosage-safe translation
  const handleClinicianTurn = useCallback(
    async (userQuery: string) => {
      const cleaned = userQuery.trim();
      if (!cleaned) return;

      const stamp = formatTimer(callSeconds);
      const patientEntryId = `pt-${Date.now()}`;
      let translatedPatientText: string | undefined;
      if (liveVoiceTranslate && language !== 'English') {
        const res = await translateClinicalSpeechText(cleaned, language).catch(() => null);
        if (res && res.translatedText && res.translatedText !== cleaned) {
          translatedPatientText = res.translatedText;
        }
      }

      const patientEntry: CallTranscriptEntry = {
        id: patientEntryId,
        speaker: 'Patient',
        speakerName: patientCtx.name,
        text: cleaned,
        translatedText: translatedPatientText,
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

      let safeTranslation = translation;
      if (liveVoiceTranslate && language !== 'English') {
        const verified = await translateClinicalSpeechText(reply, language).catch(() => null);
        if (verified && verified.translatedText && verified.translatedText !== reply) {
          safeTranslation = verified.translatedText;
        }
      }

      setIsThinking(false);
      setInterimSpoken('');
      setLiveCaption(reply);
      setLiveCaptionTranslated(safeTranslation);

      const docEntry: CallTranscriptEntry = {
        id: `doc-${Date.now()}`,
        speaker: 'Doctor',
        speakerName: selectedClinician.name,
        text: reply,
        translatedText: language !== 'English' ? safeTranslation : undefined,
        time: formatTimer(callSeconds + 1)
      };
      setTranscript((prev) => [...prev, docEntry]);

      if (isSpeakerOn && !hasRemoteStream && !remoteFallbackFrame) {
        const bcp = getSpeechLocaleForLanguage(language);
        const spokenOutput = liveVoiceTranslate && language !== 'English' && safeTranslation ? safeTranslation : reply;
        speechEngine.speak(spokenOutput, {
          rate: 0.96,
          lang: bcp,
          onStart: () => setIsClinicianSpeaking(true),
          onEnd: () => setIsClinicianSpeaking(false),
          onError: () => setIsClinicianSpeaking(false)
        });
      }
    },
    [
      callSeconds,
      hasRemoteStream,
      isOfflineMode,
      isSpeakerOn,
      language,
      liveVoiceTranslate,
      patientCtx.name,
      patientCtx.vitals,
      remoteFallbackFrame,
      selectedClinician
    ]
  );

  // Push-to-transcribe clip capture (universal fallback when Web Speech API is unavailable)
  const handleToggleVoiceClipTranslate = useCallback(async () => {
    if (isRecordingVoiceClip && voiceClipRecorderRef.current) {
      setIsRecordingVoiceClip(false);
      setIsClipTranscribing(true);
      try {
        const result = await voiceClipRecorderRef.current.stopAndTranscribe(language);
        voiceClipRecorderRef.current = null;
        if (result.transcript) {
          if (liveVoiceTranslate && language !== 'English') {
            const tr = await translateClinicalSpeechText(result.transcript, language).catch(() => null);
            setLiveCaption(result.transcript);
            if (tr?.translatedText) setLiveCaptionTranslated(tr.translatedText);
            setShowCaptions(true);
          }
          await handleClinicianTurn(result.transcript);
        }
      } catch {
        setLiveCaption('Could not transcribe voice clip; please speak closer or type.');
      } finally {
        setIsClipTranscribing(false);
      }
      return;
    }

    try {
      const session = await startAudioClipRecorder();
      voiceClipRecorderRef.current = session;
      setIsRecordingVoiceClip(true);
      setShowCaptions(true);
      setInterimSpoken('Listening to voice clip...');
    } catch {
      setIsRecordingVoiceClip(false);
      setDrawerTab('dialogue');
    }
  }, [handleClinicianTurn, isRecordingVoiceClip, language, liveVoiceTranslate]);

  // Live speech captioning when in AI Studio mode & Mic is ON
  useEffect(() => {
    if (!isOpen || !isMicOn || hasRemoteStream || remoteFallbackFrame) {
      speechEngine.stopListening();
      setInterimSpoken('');
      return;
    }

    if (speechEngine.isSTTSupported() || isWebSpeechRecognitionAvailable()) {
      const sttLang = getSpeechLocaleForLanguage(language);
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
      speechEngine.stopListening();
    };
  }, [isOpen, isMicOn, language, hasRemoteStream, remoteFallbackFrame, handleClinicianTurn]);

  useEffect(() => {
    transcriptBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  const handleSelectClinician = (doc: ClinicianPersona) => {
    setSelectedClinician(doc);
    setRemotePeerName(null);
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
    if (isSpeakerOn && !hasRemoteStream && !remoteFallbackFrame) {
      const bcp = getSpeechLocaleForLanguage(language);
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
      reason: `Video Call STAT Escalation (${language}) from Room ${roomId}`,
      vitals: {
        heartRate: patientCtx.vitals.hr,
        spo2: patientCtx.vitals.spo2
      },
      autoEscalateSeconds: 0
    });
    setSmsStatusBanner(`STAT clinical alert dispatched for Room ${roomId}.`);
  };

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setIsScreenSharing(false);
      if (localStreamRef.current) {
        webrtcRef.current?.setLocalStream(localStreamRef.current);
      }
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = displayStream;
      setIsScreenSharing(true);
      webrtcRef.current?.setLocalStream(displayStream);
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setIsScreenSharing(false);
        if (localStreamRef.current) {
          webrtcRef.current?.setLocalStream(localStreamRef.current);
        }
      });
      window.setTimeout(bindVideoStreams, 20);
    } catch {
      setLiveCaption('Screen sharing cancelled; camera feed remains live.');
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
    setRxSentNotice('Prescription logged to consultation notes.');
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
    setTimeout(() => setRxSentNotice(null), 3500);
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
    setDrawerTab('soap');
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
      peerName: remotePeerName || initialPeerName || selectedClinician.name,
      peerSpecialty: initialPeerSubtitle || selectedClinician.specialty,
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

  const hasLiveRemoteFeed = hasRemoteStream || Boolean(remoteFallbackFrame);
  const activePeerDisplayName = remotePeerName || initialPeerName || selectedClinician.name;
  const activePeerSubtitle = initialPeerSubtitle || selectedClinician.specialty;
  const activePeerInitials =
    activePeerDisplayName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'DR';
  const callStatusLabel =
    peerState === 'connected'
      ? formatTimer(callSeconds)
      : peerState === 'ringing'
      ? 'Ringing…'
      : isOfflineMode
      ? `${formatTimer(callSeconds)} · Offline`
      : formatTimer(callSeconds);

  const localShowsVideo = hasCameraStream || isScreenSharing;
  const showSelfMain = !hasLiveRemoteFeed || isPiPSwapped;

  return (
    <div
      className="fixed inset-0 z-[250] h-screen h-[100dvh] w-screen bg-[#0b141a] text-white overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Doctorian Video Call"
    >
      {/* Hidden offscreen video feeding uninterrupted outbound frame relay during PiP swaps */}
      <video ref={captureVideoRef} autoPlay playsInline muted className="sr-only pointer-events-none" />

      {/* PRIMARY EDGE-TO-EDGE WHATSAPP VIDEO STAGE */}
      <div
        onClick={() => {
          if (drawerTab) setDrawerTab(null);
          else setShowChrome((v) => !v);
        }}
        className="absolute inset-0 w-full h-full bg-[#0b141a] cursor-pointer"
      >
        {showSelfMain ? (
          localShowsVideo ? (
            <video
              ref={localMainVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full ${
                isScreenSharing
                  ? 'object-contain bg-[#0b141a]'
                  : facingMode === 'user'
                  ? 'object-cover scale-x-[-1]'
                  : 'object-cover'
              }`}
            />
          ) : (
            <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#0b141a] px-6 text-center gap-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 40%, rgba(0, 168, 132, 0.16), rgba(11, 20, 26, 0.96) 66%)'
                }}
              />
              <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-[#202c33] border-2 border-[#00a884]/55 shadow-2xl overflow-hidden flex items-center justify-center">
                {initialPeerAvatar && !avatarError ? (
                  <img
                    src={initialPeerAvatar}
                    alt={activePeerDisplayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-3xl sm:text-4xl font-semibold text-[#25d366] tracking-tight">
                    {activePeerInitials}
                  </span>
                )}
              </div>
              <div className="relative space-y-1">
                <p className="text-lg sm:text-xl font-semibold text-white">{activePeerDisplayName}</p>
                <p className="text-xs sm:text-sm text-[#8696a0]">
                  {activePeerSubtitle} · {isCameraOn ? 'Calling…' : 'Camera is off'}
                </p>
              </div>
              {!isCameraOn && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsCameraOn(true);
                  }}
                  className="relative min-h-[44px] px-5 rounded-full bg-[#1f2c34] hover:bg-[#2a3942] border border-white/10 text-xs font-semibold text-white cursor-pointer transition-colors"
                >
                  Turn on camera
                </button>
              )}
            </div>
          )
        ) : hasRemoteStream ? (
          <video
            ref={remoteMainVideoRef}
            autoPlay
            playsInline
            muted={!isSpeakerOn}
            className="w-full h-full object-cover"
          />
        ) : remoteFallbackFrame ? (
          <img
            src={remoteFallbackFrame}
            alt={activePeerDisplayName}
            className="w-full h-full object-cover"
          />
        ) : null}

        {/* Subtle WhatsApp top & bottom scrim for readable floating header & pill dock */}
        <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#0b141a]/80 via-[#0b141a]/30 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0b141a]/85 via-[#0b141a]/35 to-transparent pointer-events-none" />
      </div>

      {/* FRIENDLY WHATSAPP FLOATING TOP BAR */}
      <AnimatePresence>
        {(showChrome || drawerTab !== null) && (
          <motion.header
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.16 }}
            className="absolute top-0 inset-x-0 z-20 pt-[calc(env(safe-area-inset-top,0px)+12px)] px-3 sm:px-6 pb-2 flex items-center justify-between gap-2 pointer-events-none"
          >
            <button
              type="button"
              onClick={handleHangUp}
              aria-label="Close video call"
              title="Leave video call"
              className="pointer-events-auto min-h-[44px] min-w-[44px] rounded-full bg-[#1f2c34]/75 hover:bg-[#2a3942] backdrop-blur-md border border-white/10 flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
            >
              <ChevronDown size={22} />
            </button>

            <div className="flex flex-col items-center justify-center text-center min-w-0 px-2">
              <h2 className="text-base sm:text-lg font-semibold text-white truncate max-w-[48vw] sm:max-w-[56vw] drop-shadow-md">
                {activePeerDisplayName}
              </h2>
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-white/85 drop-shadow-sm mt-0.5">
                {isOfflineMode ? (
                  <WifiOff size={11} className="text-amber-300 shrink-0" />
                ) : (
                  <Lock size={11} className="text-[#25d366] shrink-0" />
                )}
                <span className="truncate">
                  {isOfflineMode ? 'Offline' : 'End-to-end encrypted'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#25d366] shrink-0">{callStatusLabel}</span>
                {remoteMediaState.micOn === false && (
                  <span className="text-amber-200 shrink-0">· Muted</span>
                )}
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                aria-label="Flip front or rear camera"
                title="Flip camera"
                className="min-h-[44px] min-w-[44px] rounded-full bg-[#1f2c34]/75 hover:bg-[#2a3942] backdrop-blur-md border border-white/10 flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <SwitchCamera size={18} />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !showCaptions;
                  setShowCaptions(next);
                  if (next) setLiveVoiceTranslate(true);
                }}
                aria-label="Toggle live voice translation captions"
                title={`Captions (${language})`}
                className={`min-h-[44px] min-w-[44px] rounded-full backdrop-blur-md border border-white/10 flex items-center justify-center cursor-pointer transition-colors ${
                  showCaptions
                    ? 'bg-[#00a884] text-white'
                    : 'bg-[#1f2c34]/75 hover:bg-[#2a3942] text-white'
                }`}
              >
                <Languages size={18} />
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab((t) => (t === 'invite' ? null : 'invite'))}
                aria-label="Add or call participant"
                title="Invite or Call Peer"
                className={`hidden sm:flex min-h-[44px] min-w-[44px] rounded-full backdrop-blur-md border border-white/10 items-center justify-center cursor-pointer transition-colors ${
                  drawerTab === 'invite'
                    ? 'bg-[#00a884] text-white'
                    : 'bg-[#1f2c34]/75 hover:bg-[#2a3942] text-white'
                }`}
              >
                <UserPlus size={18} />
              </button>
            </div>
          </motion.header>
        )}
      </AnimatePresence>

      {/* WHATSAPP PICTURE-IN-PICTURE CORNER FEED ONCE REMOTE PEER CONNECTS (TAP TO SWAP) */}
      {hasLiveRemoteFeed && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsPiPSwapped((v) => !v);
          }}
          aria-label="Swap video feeds"
          title="Tap to swap camera views"
          className="absolute right-3.5 bottom-[calc(env(safe-area-inset-bottom,0px)+112px)] w-24 h-36 sm:w-32 sm:h-48 rounded-2xl overflow-hidden bg-[#1f2c34]/90 border border-white/25 shadow-2xl z-20 cursor-pointer active:scale-95 transition-transform"
        >
          {isPiPSwapped ? (
            hasRemoteStream ? (
              <video
                ref={remotePipVideoRef}
                autoPlay
                playsInline
                muted={!isSpeakerOn}
                className="w-full h-full object-cover"
              />
            ) : remoteFallbackFrame ? (
              <img src={remoteFallbackFrame} alt={activePeerDisplayName} className="w-full h-full object-cover" />
            ) : null
          ) : localShowsVideo ? (
            <video
              ref={localPipVideoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full ${
                isScreenSharing
                  ? 'object-contain bg-black'
                  : facingMode === 'user'
                  ? 'object-cover scale-x-[-1]'
                  : 'object-cover'
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-slate-300 text-[11px] gap-1.5 px-2">
              <VideoOff size={18} className="text-slate-500" />
              <span className="truncate max-w-full font-medium">You</span>
            </div>
          )}
          <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center text-white/90">
            <ArrowLeftRight size={11} />
          </span>
        </button>
      )}

      {/* SUBTLE TRANSLATED CAPTION TEXT ONLY WHEN CAPTIONS ENABLED */}
      <AnimatePresence>
        {showCaptions && (liveCaption || interimSpoken) && !drawerTab && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className={`absolute left-4 ${hasLiveRemoteFeed ? 'right-32' : 'right-4'} bottom-[calc(env(safe-area-inset-bottom,0px)+114px)] z-15 pointer-events-none flex justify-center`}
          >
            <div
              className="inline-block max-w-lg rounded-2xl bg-[#111b21]/85 backdrop-blur-md border border-white/10 px-3.5 py-2 text-center"
              dir={getLanguageFontProfile(language).dir}
            >
              <p className="text-xs sm:text-sm text-white leading-snug">
                {interimSpoken ? `You: ${interimSpoken}` : liveCaption}
              </p>
              {liveCaptionTranslated && language !== 'English' && !interimSpoken && (
                <p className="text-[11px] text-[#25d366] mt-1">{liveCaptionTranslated}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* WHATSAPP FLOATING PILL CALL DOCK */}
      <AnimatePresence>
        {(showChrome || drawerTab !== null) && (
          <motion.footer
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.16 }}
            className="absolute bottom-0 inset-x-0 z-25 pb-[calc(env(safe-area-inset-bottom,0px)+18px)] pt-3 px-4 flex items-center justify-center pointer-events-none"
          >
            <div className="pointer-events-auto flex items-center justify-center gap-3 sm:gap-4 rounded-[2rem] bg-[#1f2c34]/92 backdrop-blur-xl border border-white/10 shadow-2xl px-4 py-3">
              {/* 1. More / Chat / Invite / SOAP */}
              <button
                type="button"
                onClick={() =>
                  setDrawerTab((t) => (t ? null : hasLiveRemoteFeed ? 'dialogue' : 'invite'))
                }
                aria-label="Call options, chat and peer invite"
                title="Options, Chat & Call Peer"
                className={`w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-90 ${
                  drawerTab
                    ? 'bg-white text-[#0b141a]'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <MoreHorizontal size={21} />
              </button>

              {/* 2. Camera On/Off */}
              <button
                type="button"
                onClick={() => setIsCameraOn((v) => !v)}
                aria-label={isCameraOn ? 'Turn off camera' : 'Turn on camera'}
                title={isCameraOn ? 'Camera On' : 'Camera Off'}
                className={`w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-90 ${
                  isCameraOn
                    ? 'bg-white/10 hover:bg-white/20 text-white'
                    : 'bg-white text-[#0b141a]'
                }`}
              >
                {isCameraOn ? <Video size={21} /> : <VideoOff size={21} />}
              </button>

              {/* 3. Speakerphone Toggle */}
              <button
                type="button"
                onClick={() => {
                  if (isSpeakerOn) speechEngine.stopSpeaking();
                  setIsSpeakerOn((v) => !v);
                }}
                aria-label={isSpeakerOn ? 'Mute speaker' : 'Unmute speaker'}
                title={isSpeakerOn ? 'Speaker On' : 'Speaker Muted'}
                className={`w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-90 ${
                  isSpeakerOn
                    ? 'bg-white/10 hover:bg-white/20 text-white'
                    : 'bg-white text-[#0b141a]'
                }`}
              >
                {isSpeakerOn ? <Volume2 size={21} /> : <VolumeX size={21} />}
              </button>

              {/* 4. Microphone */}
              <button
                type="button"
                onClick={() => setIsMicOn((v) => !v)}
                aria-label={isMicOn ? 'Mute microphone' : 'Unmute microphone'}
                title={isMicOn ? 'Mute' : 'Unmute'}
                className={`w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-90 ${
                  isMicOn
                    ? 'bg-[#00a884] hover:bg-[#00b890] text-white shadow-lg shadow-emerald-950/50'
                    : 'bg-white text-[#0b141a]'
                }`}
              >
                {isMicOn ? <Mic size={21} /> : <MicOff size={21} />}
              </button>

              {/* 5. End Call */}
              <button
                type="button"
                onClick={handleHangUp}
                aria-label="End call"
                title="End Call"
                className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full bg-[#ea4335] hover:bg-[#dc3528] text-white flex items-center justify-center cursor-pointer shadow-lg shadow-rose-950/60 transition-all active:scale-90"
              >
                <PhoneOff size={21} />
              </button>
            </div>
          </motion.footer>
        )}
      </AnimatePresence>

      {/* ON-DEMAND SLIDE-UP SHEET (ONLY VISIBLE WHEN USER TAPS MORE OR ADD PEER) */}
      <AnimatePresence>
        {drawerTab !== null && (
          <motion.div
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+100px)] z-30 mx-auto max-w-lg px-3"
          >
            <div className="rounded-3xl bg-[#111b21]/95 backdrop-blur-2xl border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[62dvh]">
              {/* Sheet Header & Clean Tabs */}
              <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'invite', label: 'Call Peer' },
                      { id: 'dialogue', label: 'Chat' },
                      { id: 'vitals', label: 'Vitals' },
                      { id: 'soap', label: 'SOAP' }
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        if (tab.id === 'soap' && !activeSoap) handleGenerateVideoSoap();
                        else setDrawerTab(tab.id);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        drawerTab === tab.id ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                    aria-label="Flip front/rear camera"
                    title="Flip Camera"
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    <SwitchCamera size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeakerOn) speechEngine.stopSpeaking();
                      setIsSpeakerOn((v) => !v);
                    }}
                    aria-label={isSpeakerOn ? 'Mute speaker' : 'Unmute speaker'}
                    title={isSpeakerOn ? 'Speaker On' : 'Speaker Muted'}
                    className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                      isSpeakerOn ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-white text-slate-950'
                    }`}
                  >
                    {isSpeakerOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCaptions((v) => !v)}
                    aria-label="Toggle live captions"
                    title="Live Captions"
                    className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                      showCaptions ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    <Subtitles size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab(null)}
                    aria-label="Close panel"
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* TAB: LIVE CHAT & TRANSLATION */}
              {drawerTab === 'dialogue' && (
                <div className="flex-1 min-h-0 flex flex-col">
                  <div className="px-3 py-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <select
                      value={language}
                      onChange={(e) => {
                        const nextLang = e.target.value;
                        setLanguage(nextLang);
                        const g = getGreetingForLanguage(selectedClinician, nextLang);
                        setLiveCaption(g.primary);
                        setLiveCaptionTranslated(g.translation);
                      }}
                      aria-label="Translation language"
                      className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                    >
                      {SUPPORTED_LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.nativeLabel}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setLiveVoiceTranslate((v) => !v)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                          liveVoiceTranslate ? 'bg-cyan-500/20 text-cyan-200' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        <Languages size={12} />
                        <span>Translate {liveVoiceTranslate ? 'ON' : 'OFF'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleScreenShare}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                          isScreenSharing ? 'bg-emerald-500 text-white' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        <MonitorUp size={12} />
                        <span>Screen</span>
                      </button>
                      {onSwitchToVoice && (
                        <button
                          type="button"
                          onClick={onSwitchToVoice}
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white flex items-center gap-1 cursor-pointer"
                        >
                          <Phone size={12} />
                          <span>Audio</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="px-3 py-2 border-b border-white/10 flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {UGANDAN_CLINICIAN_PERSONAS.map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => handleSelectClinician(doc)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs shrink-0 cursor-pointer ${
                          doc.id === selectedClinician.id ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-white/10 text-slate-200'
                        }`}
                      >
                        <img
                          src={doc.avatar}
                          alt={doc.name}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        <span>{doc.name}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {transcript.map((item) => (
                      <div
                        key={item.id}
                        className={`p-2.5 rounded-2xl text-xs leading-relaxed ${
                          item.speaker === 'Patient'
                            ? 'bg-cyan-600/25 text-white ml-6'
                            : item.speaker === 'System'
                            ? 'bg-emerald-950/60 text-emerald-200'
                            : 'bg-white/10 text-slate-100 mr-6'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] text-white/60 mb-0.5">
                          <span className="font-semibold">{item.speakerName}</span>
                          <span className="font-mono tabular-nums">{item.time}</span>
                        </div>
                        <p>{item.text}</p>
                        {item.translatedText && <p className="text-[11px] text-cyan-200 mt-1">{item.translatedText}</p>}
                      </div>
                    ))}
                    <div ref={transcriptBottomRef} />
                  </div>

                  <form onSubmit={handleSendText} className="p-2.5 border-t border-white/10 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isClipTranscribing}
                      onClick={() => void handleToggleVoiceClipTranslate()}
                      title={isRecordingVoiceClip ? 'Stop & translate voice clip' : 'Record & translate voice clip'}
                      className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                        isRecordingVoiceClip
                          ? 'bg-rose-500 text-white'
                          : 'bg-white/10 hover:bg-white/20 text-cyan-300'
                      }`}
                    >
                      {isClipTranscribing ? (
                        <DoctorianLoader className="w-4 h-4 text-cyan-300" />
                      ) : isRecordingVoiceClip ? (
                        <MicOff size={15} />
                      ) : (
                        <Mic size={15} />
                      )}
                    </button>
                    <input
                      type="text"
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      placeholder={`Message ${activePeerDisplayName}...`}
                      className="flex-1 min-w-0 bg-white/10 rounded-full px-3.5 py-2 text-xs text-white placeholder:text-white/50 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!messageInput.trim() || isThinking}
                      className="w-9 h-9 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              )}

              {/* TAB: CALL PEER / RING DOCTOR / SHARE ROOM */}
              {drawerTab === 'invite' && (
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2 bg-white/5 rounded-2xl px-3 py-2.5">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-white/60">Video Room ID</p>
                      <p className="text-sm font-mono font-bold text-cyan-300">{roomId}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(roomId);
                          setCopiedRoom(true);
                          setTimeout(() => setCopiedRoom(false), 1800);
                        }}
                        className="px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 cursor-pointer"
                      >
                        {copiedRoom ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        <span>{copiedRoom ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          webrtcRef.current?.sendRoomInvite('all', patientCtx.name);
                          setPeerState('ringing');
                          setSmsStatusBanner(`Broadcast invite for Room ${roomId}.`);
                          setDrawerTab(null);
                        }}
                        className="px-2.5 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white font-semibold cursor-pointer"
                      >
                        Broadcast Ring
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinRoomInput}
                      onChange={(e) => setJoinRoomInput(e.target.value)}
                      placeholder="Join Room ID (e.g. DR-4812)"
                      className="flex-1 min-w-0 bg-white/10 rounded-full px-3.5 py-2 text-xs text-white placeholder:text-white/50 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!joinRoomInput.trim()) return;
                        const target = joinRoomInput.trim().toUpperCase();
                        pendingJoinRoomRef.current = target;
                        setPeerState('ringing');
                        if (target === roomId) {
                          pendingJoinRoomRef.current = null;
                          webrtcRef.current?.joinRoom(target, patientCtx.name);
                        } else {
                          setRoomId(target);
                        }
                        setDrawerTab(null);
                      }}
                      className="px-4 py-2 rounded-full bg-cyan-500 text-slate-950 font-bold cursor-pointer"
                    >
                      Join
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSmsGroup('doctor');
                          setPairedNotifyId('');
                          if (directory.doctors[0]) setSelectedSmsContact(directory.doctors[0]);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          smsGroup === 'doctor' ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-300'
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
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          smsGroup === 'patient' ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        Patients ({directory.patients.length})
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAutoSmsEnabled((v) => !v)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                        autoSmsEnabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      Auto-SMS {autoSmsEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {(smsGroup === 'doctor' ? directory.doctors : directory.patients).map((c) => {
                      const isSel = selectedSmsContact?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedSmsContact(c)}
                          className={`w-full px-3 py-2 rounded-2xl text-left cursor-pointer flex items-center justify-between gap-2 ${
                            isSel ? 'bg-cyan-500/20 border border-cyan-400/50' : 'bg-white/5 hover:bg-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">{c.name}</p>
                            <p className="text-[10px] text-white/60 truncate">{c.specialty || c.district || c.role}</p>
                          </div>
                          <span className="font-mono text-[10px] text-cyan-300 shrink-0">{c.phone}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={!selectedSmsContact || isDispatchingSms}
                    onClick={() => {
                      void handleVideoCallAndSms();
                      setDrawerTab(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isDispatchingSms ? <DoctorianLoader className="w-4 h-4 text-white" /> : <PhoneCall size={15} />}
                    <span>{selectedSmsContact ? `Ring ${selectedSmsContact.name}` : 'Select Contact'}</span>
                  </button>

                  {smsStatusBanner && (
                    <p className="text-[11px] text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 size={13} className="shrink-0" />
                      <span>{smsStatusBanner}</span>
                    </p>
                  )}

                  {smsDispatches.length > 0 && (
                    <p className="text-[10px] text-white/50">Last SMS: {smsDispatches[0].recipientName} ({smsDispatches[0].recipientPhone})</p>
                  )}
                </div>
              )}

              {/* TAB: LIVE VITALS & QUICK CLINICAL ACTIONS */}
              {drawerTab === 'vitals' && (
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-white">{patientCtx.name}</p>
                      <p className="text-[11px] text-white/60">
                        {patientCtx.district} · HR {patientCtx.vitals.hr} bpm · SpO2 {patientCtx.vitals.spo2}% · BP {patientCtx.vitals.bp} · {patientCtx.vitals.temp}°C
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDispatchEmergencyAlarm}
                      className="px-3 py-1.5 rounded-full bg-amber-500/20 text-amber-300 font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <BellRing size={13} />
                      <span>STAT Alert</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerTab('dialogue');
                        void handleClinicianTurn('Please review my current vital signs and advise next steps.');
                      }}
                      className="py-2.5 px-3 rounded-2xl bg-white/10 hover:bg-white/15 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Activity size={14} className="text-cyan-400" />
                      <span>Review Vitals</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDispatchPrescription}
                      className="py-2.5 px-3 rounded-2xl bg-cyan-500 text-slate-950 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Pill size={14} />
                      <span>Draft Rx</span>
                    </button>
                  </div>

                  {rxSentNotice && <p className="text-emerald-300 text-[11px]">{rxSentNotice}</p>}

                  {savedHistory.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1">
                      <p className="text-[10px] uppercase tracking-wider text-white/50 flex items-center gap-1">
                        <Clock size={11} />
                        <span>Recent Calls</span>
                      </p>
                      {savedHistory.slice(0, 3).map((rec) => (
                        <div key={rec.id} className="flex items-center justify-between text-[11px] text-white/75">
                          <span className="truncate">{rec.peerName}</span>
                          <span className="font-mono tabular-nums text-cyan-300">{formatTimer(rec.durationSec)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB: SOAP NOTE */}
              {drawerTab === 'soap' && activeSoap && (
                <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between font-mono tabular-nums text-[11px] text-cyan-300">
                    <span>NEWS2 {activeSoap.news2Score}/20 · qSOFA {activeSoap.qsofaScore}/3</span>
                    <span>{activeSoap.trajectory}</span>
                  </div>
                  <div className="space-y-1.5 text-white/90 leading-relaxed">
                    <p><strong className="text-cyan-300">S:</strong> {activeSoap.subjective}</p>
                    <p><strong className="text-cyan-300">O:</strong> {activeSoap.objective}</p>
                    <p><strong className="text-cyan-300">A:</strong> {activeSoap.assessment}</p>
                    <p><strong className="text-cyan-300">P:</strong> {activeSoap.plan}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeSoap.fullText);
                        setCopiedSoap(true);
                        setTimeout(() => setCopiedSoap(false), 1800);
                      }}
                      className="py-2 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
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
                        a.download = `Doctorian_Video_SOAP_${roomId}.txt`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="py-2 rounded-full bg-cyan-500 text-slate-950 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileText size={13} />
                      <span>Export .TXT</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DoctorianVideoConsultationModal;
