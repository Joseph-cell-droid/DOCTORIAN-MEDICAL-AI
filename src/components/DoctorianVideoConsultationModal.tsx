import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  MessageSquare,
  MoreHorizontal,
  PhoneOff,
  Maximize2,
  Minimize2,
  Wifi,
  WifiOff,
  SwitchCamera,
  Languages,
  Subtitles,
  Activity,
  FileText,
  Copy,
  Check,
  Send,
  BellRing,
  Pill,
  PhoneCall,
  CheckCircle2,
  Clock,
  Phone,
  Stethoscope,
  Volume2,
  VolumeX,
  ArrowLeftRight
} from 'lucide-react';
import { api, type TelephonyContact, type SmsDispatchRecord } from '../api';
import { DoctorianLoader } from './DoctorianLoader';
import { triggerDoctorMentorCallAlarm } from '../utils/doctorMentorAlarmEngine';
import { getLiveOnlineUserIds } from '../utils/neuralClient';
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
  CrossLocationVoiceBroadcaster,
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

interface ServerOnlineDoctor {
  id: string;
  displayName: string;
  role: string;
  specialty?: string | null;
  facility?: string | null;
  phone?: string | null;
  onDuty: boolean;
  isOnline: boolean;
}

const DEFAULT_DOCTOR_VIDEO_PORTRAIT = '/african_doctor_videocall.png';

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
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Server-matched online doctors pool for live patient assessment
  const [serverDoctors, setServerDoctors] = useState<ServerOnlineDoctor[]>([]);
  const [matchedOnlineDoc, setMatchedOnlineDoc] = useState<ServerOnlineDoctor | null>(null);
  const [livePresenceIds, setLivePresenceIds] = useState<string[]>(() => getLiveOnlineUserIds());
  const autoInvitedRef = useRef<string | null>(null);

  // Hardware & two-sided live broadcast state
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isMicOn, setIsMicOn] = useState<boolean>(true);
  const [isCameraOn, setIsCameraOn] = useState<boolean>(true);
  const [isSpeakerOn, setIsSpeakerOn] = useState<boolean>(true);
  const [isScreenSharing, setIsScreenSharing] = useState<boolean>(false);
  const [hasCameraStream, setHasCameraStream] = useState<boolean>(false);
  const [hasRemoteStream, setHasRemoteStream] = useState<boolean>(false);
  const [remoteFallbackFrame, setRemoteFallbackFrame] = useState<string | null>(null);
  const [remotePeerName, setRemotePeerName] = useState<string | null>(null);
  const [remoteMediaState, setRemoteMediaState] = useState<{ micOn?: boolean; camOn?: boolean }>({});
  const [isPiPSwapped, setIsPiPSwapped] = useState<boolean>(false);
  const [showCaptions, setShowCaptions] = useState<boolean>(false);
  const [liveVoiceTranslate, setLiveVoiceTranslate] = useState<boolean>(true);
  const [interimSpoken, setInterimSpoken] = useState<string>('');
  const [isRecordingVoiceClip, setIsRecordingVoiceClip] = useState<boolean>(false);
  const [isClipTranscribing, setIsClipTranscribing] = useState<boolean>(false);

  // Slide-up bottom drawer: 'chat' or 'more' (online doctors, vitals, invite, SOAP)
  const [drawerTab, setDrawerTab] = useState<'chat' | 'doctors' | 'vitals' | 'soap' | null>(null);
  const [activeSoap, setActiveSoap] = useState<PostCallSoapSummary | null>(null);
  const [copiedSoap, setCopiedSoap] = useState(false);

  // Call timing & WebRTC / Mesh state
  const [callSeconds, setCallSeconds] = useState(0);
  const [startedAt] = useState(() => new Date().toISOString());
  const [roomId, setRoomId] = useState(() => initialRoomId || createCallRoomId());
  const [joinRoomInput, setJoinRoomInput] = useState('');
  const [peerState, setPeerState] = useState<'matching' | 'ringing' | 'connected' | 'ended'>(() =>
    initialRoomId ? 'ringing' : 'matching'
  );
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [isOfflineMode, setIsOfflineMode] = useState(() =>
    typeof window !== 'undefined' && (localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine)
  );

  // Assessment transcript & quick text/voice dialogue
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

  // Directory + Telephony SMS fallback
  const [directory, setDirectory] = useState<{
    doctors: TelephonyContact[];
    patients: TelephonyContact[];
    emergency: TelephonyContact[];
  }>({ doctors: [], patients: [], emergency: [] });
  const [selectedSmsContact, setSelectedSmsContact] = useState<TelephonyContact | null>(null);
  const [autoSmsEnabled, setAutoSmsEnabled] = useState<boolean>(true);
  const [smsDispatches, setSmsDispatches] = useState<SmsDispatchRecord[]>([]);
  const [isDispatchingSms, setIsDispatchingSms] = useState<boolean>(false);
  const [smsStatusBanner, setSmsStatusBanner] = useState<string | null>(null);

  const rootContainerRef = useRef<HTMLDivElement | null>(null);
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
  const voiceRelayRef = useRef<CrossLocationVoiceBroadcaster | null>(null);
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

  useEffect(() => {
    const syncNet = () => {
      setIsOfflineMode(localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine);
    };
    const syncPresence = (ev: Event) => {
      const detail = (ev as CustomEvent).detail;
      if (Array.isArray(detail)) setLivePresenceIds(detail);
    };
    window.addEventListener('online', syncNet);
    window.addEventListener('offline', syncNet);
    window.addEventListener('offline_forced_changed', syncNet);
    window.addEventListener('doctorian-presence-update', syncPresence);
    return () => {
      window.removeEventListener('online', syncNet);
      window.removeEventListener('offline', syncNet);
      window.removeEventListener('offline_forced_changed', syncNet);
      window.removeEventListener('doctorian-presence-update', syncPresence);
    };
  }, []);

  // Poll server for online on-duty doctors whenever video call opens or presence changes
  const refreshServerDoctors = useCallback(async () => {
    try {
      const res = await api.alerts.listOnDutyDoctors();
      const onlineSet = new Set(getLiveOnlineUserIds());
      const enriched = (res.doctors || []).map((d) => ({
        ...d,
        isOnline: Boolean(d.isOnline || onlineSet.has(d.id))
      }));
      // Sort live online doctors first, then on-duty doctors
      enriched.sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        if (a.onDuty !== b.onDuty) return a.onDuty ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      });
      setServerDoctors(enriched);
      const firstOnline = enriched.find((d) => d.isOnline) || enriched.find((d) => d.onDuty) || enriched[0] || null;
      if (firstOnline && !matchedOnlineDoc) {
        setMatchedOnlineDoc(firstOnline);
      }
      return enriched;
    } catch {
      return [];
    }
  }, [matchedOnlineDoc]);

  useEffect(() => {
    if (!isOpen) return;
    playSoftCallTone('connect');
    const timer = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);

    let cancelled = false;
    void refreshServerDoctors();
    const docRefreshTimer = window.setInterval(() => {
      if (!cancelled) void refreshServerDoctors();
    }, 10000);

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
      window.clearInterval(docRefreshTimer);
    };
  }, [isOpen, refreshServerDoctors, livePresenceIds]);

  const bindVideoStreams = useCallback(() => {
    const activeLocal = isScreenSharing ? screenStreamRef.current : localStreamRef.current;
    if (captureVideoRef.current && captureVideoRef.current.srcObject !== (activeLocal || null)) {
      captureVideoRef.current.srcObject = activeLocal || null;
      if (activeLocal) void captureVideoRef.current.play().catch(() => {});
    }
    if (localMainVideoRef.current && localMainVideoRef.current.srcObject !== (activeLocal || null)) {
      localMainVideoRef.current.srcObject = activeLocal || null;
      if (activeLocal) void localMainVideoRef.current.play().catch(() => {});
    }
    if (localPipVideoRef.current && localPipVideoRef.current.srcObject !== (activeLocal || null)) {
      localPipVideoRef.current.srcObject = activeLocal || null;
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

  // Bidirectional WebRTC + WS Frame Relay + Cross-Location Audio Fallback Session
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
          setPeerState('matching');
        }
      }
    });

    session.startListening();
    webrtcRef.current = session;

    const audioRelay = new CrossLocationVoiceBroadcaster({
      roomId,
      channelName: `video_room_${roomId}`,
      onPeerVoiceChunk: ({ fromName }) => {
        if (fromName) setRemotePeerName((prev) => prev || fromName);
      }
    });
    audioRelay.startListeningForBroadcasts(isSpeakerOn);
    voiceRelayRef.current = audioRelay;

    const currentLocal = screenStreamRef.current || localStreamRef.current;
    if (currentLocal) session.setLocalStream(currentLocal);

    const targetJoin =
      (initialRoomId && initialRoomId.trim().toUpperCase() === roomId ? roomId : null) ||
      (pendingJoinRoomRef.current === roomId ? roomId : null);

    if (targetJoin) {
      pendingJoinRoomRef.current = null;
      session.joinRoom(targetJoin, patientCtx.name);
      if (isMicOn) {
        void audioRelay.startBroadcast({
          fromName: patientCtx.name,
          targetRole: 'all',
          channelName: `video_room_${targetJoin}`
        });
      }
    }

    return () => {
      if (remoteFrameTimeoutRef.current) window.clearTimeout(remoteFrameTimeoutRef.current);
      audioRelay.dispose();
      voiceRelayRef.current = null;
      session.close();
      webrtcRef.current = null;
    };
  }, [isOpen, roomId, initialRoomId, patientCtx.name]);

  // Auto-invite available online doctors via server once room & server doctors load
  useEffect(() => {
    if (!isOpen || initialRoomId || !webrtcRef.current) return;
    if (autoInvitedRef.current === roomId) return;
    if (serverDoctors.length === 0) return;

    let userRole = 'patient';
    try {
      const u = JSON.parse(localStorage.getItem('medical_user') || '{}');
      userRole = String(u?.role || 'patient').toLowerCase();
    } catch {}

    if (userRole === 'doctor' || userRole === 'nurse') return;

    const onlineDoc = serverDoctors.find((d) => d.isOnline) || serverDoctors.find((d) => d.onDuty);
    autoInvitedRef.current = roomId;

    if (onlineDoc) {
      setMatchedOnlineDoc(onlineDoc);
      setPeerState('ringing');
      webrtcRef.current.sendRoomInvite('doctor', patientCtx.name, onlineDoc.isOnline ? onlineDoc.id : undefined);
      setSmsStatusBanner(
        onlineDoc.isOnline
          ? `Connected to server queue · Ringing ${onlineDoc.displayName} (Online) in Room ${roomId}`
          : `Ringing on-duty doctor pool (${onlineDoc.displayName}) in Room ${roomId}`
      );
      if (isMicOn) {
        void voiceRelayRef.current?.startBroadcast({
          fromName: patientCtx.name,
          targetRole: 'doctor',
          targetUserId: onlineDoc.isOnline ? onlineDoc.id : undefined,
          channelName: `video_room_${roomId}`
        });
      }
    }
  }, [isOpen, initialRoomId, roomId, serverDoctors, patientCtx.name, isMicOn]);

  // Keep voice relay speaker/mute synced cleanly
  useEffect(() => {
    voiceRelayRef.current?.setSpeakerEnabled(isSpeakerOn);
  }, [isSpeakerOn]);

  useEffect(() => {
    voiceRelayRef.current?.setMuted(!isMicOn);
  }, [isMicOn]);

  // Camera + Microphone acquisition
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

  useEffect(() => {
    if (!isOpen) return;
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = isMicOn;
    });
    webrtcRef.current?.sendMediaState({ micOn: isMicOn, camOn: isCameraOn || isScreenSharing, peerName: patientCtx.name });
  }, [isOpen, isMicOn, isCameraOn, isScreenSharing, patientCtx.name]);

  // Fallback WS Video Frame Relay (~8fps JPEG whenever P2P WebRTC stream isn't established yet)
  useEffect(() => {
    if (!isOpen || (!hasCameraStream && !isScreenSharing)) return;
    if (peerState === 'matching' && !hasRemoteStream && !remoteFallbackFrame && !initialRoomId) return;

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
      } catch {}
    }, 125);

    return () => window.clearInterval(intervalId);
  }, [isOpen, hasCameraStream, isScreenSharing, peerState, hasRemoteStream, remoteFallbackFrame, initialRoomId, patientCtx.name]);

  // Cleanup hardware on close
  useEffect(() => {
    if (isOpen) return;
    autoInvitedRef.current = null;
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

  // Direct ring & connect an online doctor from the server list
  const handleConnectOnlineDoctor = useCallback(
    async (doc: ServerOnlineDoctor) => {
      setMatchedOnlineDoc(doc);
      setRemotePeerName(doc.displayName);
      setPeerState('ringing');
      playSoftCallTone('ring');
      webrtcRef.current?.sendRoomInvite('doctor', patientCtx.name, doc.id);
      if (isMicOn) {
        void voiceRelayRef.current?.startBroadcast({
          fromName: patientCtx.name,
          targetRole: 'doctor',
          targetUserId: doc.id,
          channelName: `video_room_${roomId}`
        });
      }

      if (doc.phone) {
        setIsDispatchingSms(true);
        const normalizedRole: 'doctor' | 'nurse' | 'admin' | 'emergency' | 'patient' =
          doc.role === 'nurse' || doc.role === 'admin' || doc.role === 'emergency' || doc.role === 'patient'
            ? doc.role
            : 'doctor';
        try {
          const res = await api.telephony.callAndSms({
            roomId,
            callMode: 'video',
            calleeId: doc.id,
            calleeName: doc.displayName,
            calleeRole: normalizedRole,
            calleePhone: doc.phone,
            autoSendSms: autoSmsEnabled
          });
          setSmsDispatches((prev) => [...(res.smsDispatches || []), ...prev].slice(0, 20));
          setSmsStatusBanner(
            doc.isOnline
              ? `Live ring sent to ${doc.displayName} (Online) · Room ${roomId}`
              : `Notification dispatched to ${doc.displayName} (${doc.phone}) · Room ${roomId}`
          );
        } catch {
          setSmsStatusBanner(`Live room invite sent to ${doc.displayName} in Room ${roomId}.`);
        } finally {
          setIsDispatchingSms(false);
        }
      } else {
        setSmsStatusBanner(`Live WebRTC invite sent to ${doc.displayName} in Room ${roomId}.`);
      }
      setDrawerTab(null);
    },
    [roomId, patientCtx.name, isMicOn, autoSmsEnabled]
  );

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
      webrtcRef.current?.sendRoomInvite('all', patientCtx.name || target.name, target.id);

      try {
        const res = await api.telephony.callAndSms({
          roomId,
          callMode: 'video',
          calleeId: target.id,
          calleeName: target.name,
          calleeRole: target.role,
          calleePhone: target.phone,
          autoSendSms: autoSmsEnabled
        });
        if (res.smsDispatches?.length > 0) {
          setSmsDispatches((prev) => [...res.smsDispatches, ...prev].slice(0, 25));
          const sentTo = res.smsDispatches.map((s) => `${s.recipientName} (${s.recipientPhone})`).join(' & ');
          setSmsStatusBanner(`Ringing ${target.name} · Invite SMS sent to ${sentTo}`);
        } else {
          setSmsStatusBanner(`Ringing ${target.name} in Room ${roomId}.`);
        }
      } catch (err: any) {
        setSmsStatusBanner(err?.message || 'Ringing room peer locally.');
      } finally {
        setIsDispatchingSms(false);
      }
    },
    [selectedSmsContact, roomId, autoSmsEnabled, patientCtx.name]
  );

  // Patient assessment chat & clinical copilot turn while waiting or assisting consultation
  const handleClinicianTurn = useCallback(
    async (userQuery: string) => {
      const cleaned = userQuery.trim();
      if (!cleaned) return;

      const stamp = formatTimer(callSeconds);
      let translatedPatientText: string | undefined;
      if (liveVoiceTranslate && language !== 'English') {
        const res = await translateClinicalSpeechText(cleaned, language).catch(() => null);
        if (res?.translatedText && res.translatedText !== cleaned) translatedPatientText = res.translatedText;
      }

      setTranscript((prev) => [
        ...prev,
        {
          id: `pt-${Date.now()}`,
          speaker: 'Patient',
          speakerName: patientCtx.name,
          text: cleaned,
          translatedText: translatedPatientText,
          time: stamp
        }
      ]);
      setIsThinking(true);

      const activeDocName = matchedOnlineDoc?.displayName || selectedClinician.name;
      const { reply, translation } = await generateClinicalCallReply({
        query: cleaned,
        clinician: {
          ...selectedClinician,
          name: activeDocName,
          specialty: matchedOnlineDoc?.specialty || selectedClinician.specialty,
          institution: matchedOnlineDoc?.facility || selectedClinician.institution
        },
        language,
        patientName: patientCtx.name,
        vitals: patientCtx.vitals,
        forceOffline: isOfflineMode
      });

      let safeTranslation = translation;
      if (liveVoiceTranslate && language !== 'English') {
        const verified = await translateClinicalSpeechText(reply, language).catch(() => null);
        if (verified?.translatedText && verified.translatedText !== reply) safeTranslation = verified.translatedText;
      }

      setIsThinking(false);
      setInterimSpoken('');
      setLiveCaption(reply);
      setLiveCaptionTranslated(safeTranslation);

      setTranscript((prev) => [
        ...prev,
        {
          id: `doc-${Date.now()}`,
          speaker: 'Doctor',
          speakerName: activeDocName,
          text: reply,
          translatedText: language !== 'English' ? safeTranslation : undefined,
          time: formatTimer(callSeconds + 1)
        }
      ]);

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
    [callSeconds, hasRemoteStream, isOfflineMode, isSpeakerOn, language, liveVoiceTranslate, matchedOnlineDoc, patientCtx.name, patientCtx.vitals, remoteFallbackFrame, selectedClinician]
  );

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
        setLiveCaption('Could not transcribe clip; please speak closer or type.');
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
      setDrawerTab('chat');
    }
  }, [handleClinicianTurn, isRecordingVoiceClip, language, liveVoiceTranslate]);

  useEffect(() => {
    transcriptBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setIsScreenSharing(false);
      if (localStreamRef.current) webrtcRef.current?.setLocalStream(localStreamRef.current);
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = displayStream;
      setIsScreenSharing(true);
      webrtcRef.current?.setLocalStream(displayStream);
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setIsScreenSharing(false);
        if (localStreamRef.current) webrtcRef.current?.setLocalStream(localStreamRef.current);
      });
      window.setTimeout(bindVideoStreams, 20);
    } catch {
      setSmsStatusBanner('Screen sharing cancelled; camera feed remains live.');
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void rootContainerRef.current?.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      void document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleDispatchEmergencyAlarm = () => {
    void triggerDoctorMentorCallAlarm({
      targetRole: 'both',
      doctorName: matchedOnlineDoc?.displayName || selectedClinician.name,
      doctorPhone: matchedOnlineDoc?.phone || (selectedSmsContact?.role === 'doctor' ? selectedSmsContact.phone : '+256787674140'),
      mentorName: 'Patient Mentor',
      mentorPhone: '+256700000112',
      senderName: patientCtx.name,
      priority: 'stat_emergency',
      reason: `Video Assessment STAT Escalation (${language}) from Room ${roomId}`,
      vitals: { heartRate: patientCtx.vitals.hr, spo2: patientCtx.vitals.spo2 },
      autoEscalateSeconds: 0
    });
    setSmsStatusBanner(`STAT clinical alert dispatched for Room ${roomId}.`);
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
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }

    const activeName = remotePeerName || initialPeerName || matchedOnlineDoc?.displayName || selectedClinician.name;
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
      peerName: activeName,
      peerSpecialty: initialPeerSubtitle || matchedOnlineDoc?.specialty || selectedClinician.specialty,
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
  const onlineDoctorCount = serverDoctors.filter((d) => d.isOnline).length;
  const activePeerDisplayName =
    remotePeerName ||
    initialPeerName ||
    matchedOnlineDoc?.displayName ||
    selectedClinician.name;
  const activePeerSubtitle =
    initialPeerSubtitle ||
    matchedOnlineDoc?.specialty ||
    selectedClinician.specialty;
  const doctorAvatarSrc = (!avatarError && initialPeerAvatar) || DEFAULT_DOCTOR_VIDEO_PORTRAIT;
  const localShowsVideo = hasCameraStream || isScreenSharing;

  return (
    <div
      ref={rootContainerRef}
      className="fixed inset-0 z-[250] h-screen h-[100dvh] w-screen bg-[#02081a] text-white overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Doctorian Video Consultation"
    >
      <video ref={captureVideoRef} autoPlay playsInline muted className="sr-only pointer-events-none" />

      {/* MAIN FULL-BLEED DOCTOR VIDEO ASSESSMENT STAGE */}
      <div
        onClick={() => {
          if (drawerTab) setDrawerTab(null);
        }}
        className="absolute inset-0 w-full h-full bg-[#06122c]"
      >
        {isPiPSwapped && localShowsVideo ? (
          <video
            ref={localMainVideoRef}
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
        ) : hasRemoteStream ? (
          <video
            ref={remoteMainVideoRef}
            autoPlay
            playsInline
            muted={!isSpeakerOn}
            className="w-full h-full object-cover"
          />
        ) : remoteFallbackFrame ? (
          <img src={remoteFallbackFrame} alt={activePeerDisplayName} className="w-full h-full object-cover" />
        ) : (
          /* High-resolution Online Doctor Video Stage backdrop until doctor video stream connects */
          <div className="relative w-full h-full overflow-hidden">
            <img
              src={doctorAvatarSrc}
              alt={activePeerDisplayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/55 via-transparent to-slate-950/80 pointer-events-none" />
          </div>
        )}
      </div>

      {/* PHOTO-FAITHFUL TRANSLUCENT TOP BAR (Back Arrow · Doctorian Branding · Timer Pill · Status/Fullscreen) */}
      <header className="absolute top-0 inset-x-0 z-30 pt-[calc(env(safe-area-inset-top,0px)+12px)] px-3 sm:px-5 pb-3 flex items-center justify-between gap-2 bg-gradient-to-b from-[#04102b]/85 via-[#06183f]/55 to-transparent">
        {/* Left: Circular Back Arrow + Doctorian Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleHangUp}
            aria-label="Leave video consultation"
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer shrink-0 transition-colors"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 p-1.5 shadow-lg shadow-blue-500/30 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 32 32" className="w-full h-full text-white" fill="none">
                <path
                  d="M16 28s-10-6.2-10-14.2C6 9.5 9.2 6.5 12.8 6.5c2 0 3.2 1.1 3.2 1.1s1.2-1.1 3.2-1.1C22.8 6.5 26 9.5 26 13.8 26 21.8 16 28 16 28Z"
                  fill="currentColor"
                  fillOpacity="0.25"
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
            <div className="min-w-0 hidden sm:block">
              <p className="text-sm font-bold leading-tight text-white truncate">Doctorian</p>
              <p className="text-[11px] text-cyan-200/90 italic leading-tight truncate">Your Health Companion</p>
            </div>
          </div>
        </div>

        {/* Center: Translucent Pill with Green Status Dot + Timer */}
        <div className="flex flex-col items-center justify-center min-w-0">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-950/65 backdrop-blur-xl border border-white/20 shadow-lg">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                peerState === 'connected'
                  ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                  : 'bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]'
              }`}
            />
            <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-white">
              {formatTimer(callSeconds)}
            </span>
            <span className="hidden md:inline text-[11px] text-cyan-200 font-medium truncate max-w-[170px]">
              · {hasLiveRemoteFeed ? activePeerDisplayName : onlineDoctorCount > 0 ? `${onlineDoctorCount} Doctor Online` : `Room ${roomId}`}
            </span>
          </div>
        </div>

        {/* Right: Network / Online Doctor Chip + Flip Cam + Fullscreen */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerTab((t) => (t === 'doctors' ? null : 'doctors'))}
            title="Select Online Doctor from Server"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-[11px] font-semibold text-white cursor-pointer"
          >
            {isOfflineMode ? <WifiOff size={13} className="text-amber-300" /> : <Wifi size={13} className="text-emerald-300" />}
            <span>{onlineDoctorCount > 0 ? `${onlineDoctorCount} Online` : 'Match'}</span>
          </button>

          <button
            type="button"
            onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
            aria-label="Flip front or rear camera"
            title="Flip camera"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            <SwitchCamera size={16} />
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label="Toggle fullscreen"
            title="Fullscreen"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer"
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </header>

      {/* ACTIVE ONLINE DOCTOR / ROOM STATUS BADGE AT TOP-LEFT BELOW HEADER */}
      <div className="absolute top-[74px] sm:top-[82px] left-3 sm:left-5 z-20 pointer-events-none flex flex-wrap items-center gap-2 max-w-[78vw]">
        <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/15 text-xs shadow-lg">
          <span className={`w-2 h-2 rounded-full ${hasLiveRemoteFeed || matchedOnlineDoc?.isOnline ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
          <div className="min-w-0">
            <p className="font-semibold text-white truncate max-w-[180px] sm:max-w-[260px]">
              {activePeerDisplayName}
            </p>
            <p className="text-[10px] text-cyan-200 truncate">
              {hasLiveRemoteFeed
                ? `Live Assessment · Room ${roomId}`
                : matchedOnlineDoc?.isOnline
                ? `Online via Server · Ringing Room ${roomId}`
                : `${activePeerSubtitle} · Room ${roomId}`}
            </p>
          </div>
          {remoteMediaState.micOn === false && (
            <span className="text-[10px] text-amber-300 font-semibold ml-1">Muted</span>
          )}
        </div>
      </div>

      {/* LOCAL PATIENT PIP PREVIEW WINDOW (TAP TO SWAP) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsPiPSwapped((v) => !v);
        }}
        aria-label="Swap local and doctor video view"
        title="Tap to swap camera views"
        className="absolute right-3.5 sm:right-5 bottom-[calc(env(safe-area-inset-bottom,0px)+110px)] w-24 h-36 sm:w-32 sm:h-48 rounded-2xl overflow-hidden bg-slate-900/90 border-2 border-white/25 shadow-2xl z-20 cursor-pointer active:scale-95 transition-transform"
      >
        {isPiPSwapped ? (
          hasRemoteStream ? (
            <video ref={remotePipVideoRef} autoPlay playsInline muted={!isSpeakerOn} className="w-full h-full object-cover" />
          ) : remoteFallbackFrame ? (
            <img src={remoteFallbackFrame} alt={activePeerDisplayName} className="w-full h-full object-cover" />
          ) : (
            <img src={doctorAvatarSrc} alt={activePeerDisplayName} className="w-full h-full object-cover" />
          )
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
            <VideoOff size={18} className="text-slate-400" />
            <span className="truncate max-w-full font-medium">{patientCtx.name}</span>
          </div>
        )}
        <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center text-white">
          <ArrowLeftRight size={11} />
        </span>
      </button>

      {/* CAPTIONS WHEN ENABLED */}
      <AnimatePresence>
        {showCaptions && (liveCaption || interimSpoken) && !drawerTab && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute left-3.5 right-32 sm:right-40 bottom-[calc(env(safe-area-inset-bottom,0px)+112px)] z-15 pointer-events-none flex justify-start"
          >
            <div
              className="inline-block max-w-lg rounded-2xl bg-slate-950/85 backdrop-blur-md border border-white/15 px-3.5 py-2"
              dir={getLanguageFontProfile(language).dir}
            >
              <p className="text-xs sm:text-sm text-white leading-snug">
                {interimSpoken ? `You: ${interimSpoken}` : liveCaption}
              </p>
              {liveCaptionTranslated && language !== 'English' && !interimSpoken && (
                <p className="text-[11px] text-emerald-300 mt-1">{liveCaptionTranslated}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PHOTO-FAITHFUL BOTTOM 6-BUTTON GLASS DOCK: Camera · Mute · Share · Chat · More · End Call */}
      <footer className="absolute bottom-0 inset-x-0 z-30 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] pt-2 px-2.5 sm:px-6 flex flex-col items-center justify-end pointer-events-none">
        {smsStatusBanner && !drawerTab && (
          <div className="mb-2 px-3 py-1 rounded-full bg-slate-950/75 backdrop-blur-md border border-emerald-400/30 text-[11px] text-emerald-200 max-w-[92vw] truncate">
            {smsStatusBanner}
          </div>
        )}

        <div className="pointer-events-auto w-full max-w-[440px] rounded-3xl bg-slate-900/70 backdrop-blur-2xl border border-white/15 shadow-2xl px-2.5 sm:px-4 py-2.5 grid grid-cols-6 gap-1 sm:gap-2">
          {/* 1. Camera */}
          <button
            type="button"
            onClick={() => setIsCameraOn((v) => !v)}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                isCameraOn
                  ? 'bg-white/15 hover:bg-white/25 text-white'
                  : 'bg-white text-slate-950'
              }`}
            >
              {isCameraOn ? <Video size={19} /> : <VideoOff size={19} />}
            </span>
            <span className="text-[10px] font-medium text-white/90">Camera</span>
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
                  ? 'bg-white/15 hover:bg-white/25 text-white'
                  : 'bg-white text-slate-950'
              }`}
            >
              {isMicOn ? <Mic size={19} /> : <MicOff size={19} />}
            </span>
            <span className="text-[10px] font-medium text-white/90">Mute</span>
          </button>

          {/* 3. Share Screen */}
          <button
            type="button"
            onClick={() => void handleToggleScreenShare()}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                isScreenSharing
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <MonitorUp size={19} />
            </span>
            <span className="text-[10px] font-medium text-white/90">Share</span>
          </button>

          {/* 4. Chat */}
          <button
            type="button"
            onClick={() => setDrawerTab((t) => (t === 'chat' ? null : 'chat'))}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                drawerTab === 'chat'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <MessageSquare size={19} />
            </span>
            <span className="text-[10px] font-medium text-white/90">Chat</span>
          </button>

          {/* 5. More (Online Doctors, Vitals Assessment, Room Join, SOAP) */}
          <button
            type="button"
            onClick={() => setDrawerTab((t) => (t && t !== 'chat' ? null : 'doctors'))}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all group-active:scale-90 ${
                drawerTab && drawerTab !== 'chat'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <MoreHorizontal size={19} />
            </span>
            <span className="text-[10px] font-medium text-white/90">More</span>
          </button>

          {/* 6. End Call */}
          <button
            type="button"
            onClick={handleHangUp}
            className="flex flex-col items-center justify-center gap-1 cursor-pointer group"
          >
            <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white flex items-center justify-center shadow-lg shadow-rose-950/60 transition-all group-active:scale-90">
              <PhoneOff size={19} />
            </span>
            <span className="text-[10px] font-medium text-white/90">End Call</span>
          </button>
        </div>
      </footer>

      {/* SLIDE-UP ASSESSMENT & SERVER DOCTOR MATCHING DRAWER */}
      <AnimatePresence>
        {drawerTab !== null && (
          <motion.div
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+106px)] z-35 mx-auto max-w-lg px-3"
          >
            <div className="rounded-3xl bg-slate-950/95 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[60dvh]">
              {/* Tabs Header */}
              <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'doctors', label: `Online Doctors (${onlineDoctorCount})` },
                      { id: 'chat', label: 'Assessment Chat' },
                      { id: 'vitals', label: 'Patient Vitals' },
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
                        drawerTab === tab.id ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeakerOn) speechEngine.stopSpeaking();
                      setIsSpeakerOn((v) => !v);
                    }}
                    title={isSpeakerOn ? 'Speaker On' : 'Speaker Muted'}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                  >
                    {isSpeakerOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCaptions((v) => !v)}
                    title="Live Captions"
                    className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                      showCaptions ? 'bg-cyan-500 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    <Subtitles size={14} />
                  </button>
                  {onSwitchToVoice && (
                    <button
                      type="button"
                      onClick={onSwitchToVoice}
                      title="Switch to Doctorian AI Voice Call"
                      className="px-2.5 h-8 rounded-full bg-blue-600/30 hover:bg-blue-600/50 text-cyan-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Phone size={12} />
                      <span>AI Voice</span>
                    </button>
                  )}
                </div>
              </div>

              {/* TAB: LIVE ONLINE DOCTORS ON APP SERVER */}
              {drawerTab === 'doctors' && (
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
                          void refreshServerDoctors();
                          webrtcRef.current?.sendRoomInvite('doctor', patientCtx.name);
                          setPeerState('ringing');
                          setSmsStatusBanner(`Broadcasting live video assessment invite to online doctors (Room ${roomId}).`);
                        }}
                        className="px-3 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white font-semibold cursor-pointer"
                      >
                        Auto-Connect Online Doctor
                      </button>
                    </div>
                  </div>

                  {/* Server Online Doctors List */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-white/70">
                      <span className="font-semibold flex items-center gap-1.5">
                        <Stethoscope size={13} className="text-cyan-400" />
                        Server Clinicians Available for Patient Assessment
                      </span>
                      <button
                        type="button"
                        onClick={() => void refreshServerDoctors()}
                        className="text-cyan-300 hover:text-cyan-200 font-semibold cursor-pointer"
                      >
                        Refresh
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {serverDoctors.length === 0 ? (
                        <p className="text-white/60 py-2">
                          Loading registered clinicians from server… You can share Room ID {roomId} or ring below.
                        </p>
                      ) : (
                        serverDoctors.map((doc) => (
                          <div
                            key={doc.id}
                            className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
                              matchedOnlineDoc?.id === doc.id
                                ? 'bg-cyan-500/15 border-cyan-400/45'
                                : 'bg-white/5 border-white/10'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${
                                    doc.isOnline ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-slate-500'
                                  }`}
                                />
                                <p className="font-semibold text-white truncate">{doc.displayName}</p>
                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                                  doc.isOnline ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-400'
                                }`}>
                                  {doc.isOnline ? 'Online' : doc.onDuty ? 'On Duty' : 'Offline'}
                                </span>
                              </div>
                              <p className="text-[10px] text-white/60 truncate mt-0.5">
                                {doc.specialty || doc.role} · {doc.facility || 'Doctorian Network'}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isDispatchingSms}
                              onClick={() => void handleConnectOnlineDoctor(doc)}
                              className="px-3 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white font-semibold shrink-0 cursor-pointer"
                            >
                              Connect
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Manual Join Room ID for doctors/patients joining another node */}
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

                  {/* Direct Telephone SMS Ring Option */}
                  {directory.doctors.length > 0 && (
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                      <select
                        value={selectedSmsContact?.id || ''}
                        onChange={(e) => {
                          const found = directory.doctors.find((d) => d.id === e.target.value);
                          if (found) setSelectedSmsContact(found);
                        }}
                        className="flex-1 min-w-0 bg-slate-900 border border-white/15 rounded-full px-3 py-1.5 text-xs text-white"
                      >
                        {directory.doctors.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.phone})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setAutoSmsEnabled((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-full text-[10px] font-bold cursor-pointer ${
                          autoSmsEnabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        SMS {autoSmsEnabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        disabled={!selectedSmsContact || isDispatchingSms}
                        onClick={() => void handleVideoCallAndSms()}
                        className="px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <PhoneCall size={12} />
                        <span>Ring</span>
                      </button>
                    </div>
                  )}

                  {smsDispatches.length > 0 && (
                    <p className="text-[10px] text-white/50 flex items-center gap-1">
                      <CheckCircle2 size={11} className="text-emerald-400" />
                      Last alert: {smsDispatches[0].recipientName} ({smsDispatches[0].recipientPhone})
                    </p>
                  )}
                </div>
              )}

              {/* TAB: LIVE ASSESSMENT CHAT */}
              {drawerTab === 'chat' && (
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
                      className="bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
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
                        onClick={() => setVideoQuality((q) => (q === '1080p HD' ? '360p Saver' : '1080p HD'))}
                        className="px-2 py-1 rounded-lg bg-white/10 text-[11px] text-slate-200 cursor-pointer"
                      >
                        {videoQuality}
                      </button>
                    </div>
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

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!messageInput.trim() || isThinking) return;
                      const txt = messageInput;
                      setMessageInput('');
                      void handleClinicianTurn(txt);
                    }}
                    className="p-2.5 border-t border-white/10 flex items-center gap-2"
                  >
                    <button
                      type="button"
                      disabled={isClipTranscribing}
                      onClick={() => void handleToggleVoiceClipTranslate()}
                      title="Record & translate voice note"
                      className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
                        isRecordingVoiceClip ? 'bg-rose-500 text-white' : 'bg-white/10 hover:bg-white/20 text-cyan-300'
                      }`}
                    >
                      {isClipTranscribing ? <DoctorianLoader className="w-4 h-4 text-cyan-300" /> : <Mic size={15} />}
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

              {/* TAB: PATIENT VITALS ASSESSMENT */}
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
                        setDrawerTab('chat');
                        void handleClinicianTurn('Please review my current vital signs for my assessment.');
                      }}
                      className="py-2.5 px-3 rounded-2xl bg-white/10 hover:bg-white/15 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Activity size={14} className="text-cyan-400" />
                      <span>Share Vitals Assessment</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRxSentNotice('Assessment Rx logged to clinical record.');
                        setTimeout(() => setRxSentNotice(null), 3000);
                      }}
                      className="py-2.5 px-3 rounded-2xl bg-cyan-500 text-slate-950 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Pill size={14} />
                      <span>Log Rx Draft</span>
                    </button>
                  </div>
                  {rxSentNotice && <p className="text-emerald-300 text-[11px]">{rxSentNotice}</p>}
                  {savedHistory.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1">
                      <p className="text-[10px] uppercase tracking-wider text-white/50 flex items-center gap-1">
                        <Clock size={11} />
                        <span>Recent Consultations</span>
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
