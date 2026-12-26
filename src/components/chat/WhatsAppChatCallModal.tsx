import React, { useEffect, useRef, useState } from 'react';
import {
  Lock,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  ChevronDown
} from 'lucide-react';
import {
  TelehealthWebRTCSession,
  playSoftCallTone
} from '../../utils/telehealthCallEngine';
import { sendCallSignal } from '../../utils/neuralClient';

interface WhatsAppChatCallModalProps {
  isOpen: boolean;
  initialMode: 'voice' | 'video';
  roomId: string;
  peerId?: string;
  peerName: string;
  peerSubtitle?: string;
  peerAvatar?: string;
  isGroup?: boolean;
  myDisplayName?: string;
  isIncomingAccept?: boolean;
  onClose: () => void;
  onCallEndedSummary?: (summary: string) => void;
}

export const WhatsAppChatCallModal: React.FC<WhatsAppChatCallModalProps> = ({
  isOpen,
  initialMode,
  roomId,
  peerId,
  peerName,
  peerSubtitle,
  peerAvatar,
  isGroup,
  myDisplayName,
  isIncomingAccept,
  onClose,
  onCallEndedSummary
}) => {
  const [callMode, setCallMode] = useState<'voice' | 'video'>(initialMode);
  const [micOn, setMicOn] = useState(true);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(initialMode === 'video');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [callState, setCallState] = useState<'ringing' | 'connected' | 'ended'>(
    isIncomingAccept ? 'connected' : 'ringing'
  );
  const [seconds, setSeconds] = useState(0);
  const [remoteFrameUrl, setRemoteFrameUrl] = useState<string | null>(null);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [remoteMediaState, setRemoteMediaState] = useState<{
    micOn?: boolean;
    camOn?: boolean;
    peerName?: string;
  }>({});
  const [mediaWarning, setMediaWarning] = useState<string | null>(null);
  const [voicePulse, setVoicePulse] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const webrtcRef = useRef<TelehealthWebRTCSession | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setCallMode(initialMode);
    setCameraOn(initialMode === 'video');
  }, [initialMode]);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  // Timer counts every second once call opens
  useEffect(() => {
    if (!isOpen) return;
    playSoftCallTone(isIncomingAccept ? 'connect' : 'ring');
    const timer = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, isIncomingAccept]);

  // Attach/manage local mic & camera stream + real audio amplitude metering
  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const startMedia = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setMediaWarning('Browser camera/microphone API unavailable in this context.');
          return;
        }
        const wantVideo = callMode === 'video' && cameraOn;
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: wantVideo ? { facingMode } : false
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        // Stop previous stream cleanly before swapping
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((t) => t.stop());
        }
        localStreamRef.current = stream;

        stream.getAudioTracks().forEach((t) => {
          t.enabled = micOn;
        });

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = wantVideo ? stream : null;
        }

        webrtcRef.current?.setLocalStream(stream);
        setMediaWarning(null);

        // Live audio level halo from real mic input
        try {
          const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioCtx) {
            if (audioCtxRef.current) {
              void audioCtxRef.current.close().catch(() => {});
            }
            const ctx = new AudioCtx();
            audioCtxRef.current = ctx;
            const src = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 64;
            src.connect(analyser);
            const bins = new Uint8Array(analyser.frequencyBinCount);
            const sample = () => {
              if (!active) return;
              analyser.getByteFrequencyData(bins);
              const avg = bins.reduce((acc, v) => acc + v, 0) / Math.max(1, bins.length);
              setVoicePulse(micOn ? Math.min(1, avg / 95) : 0);
              analyserRafRef.current = requestAnimationFrame(sample);
            };
            analyserRafRef.current = requestAnimationFrame(sample);
          }
        } catch {
          // Ignore optional audio metering errors
        }
      } catch (err: any) {
        if (!active) return;
        setMediaWarning(
          err?.name === 'NotAllowedError'
            ? 'Allow microphone/camera permission to stream media.'
            : 'Audio/camera hardware busy — call relay stays active.'
        );
      }
    };

    void startMedia();

    return () => {
      active = false;
      if (analyserRafRef.current) cancelAnimationFrame(analyserRafRef.current);
    };
  }, [isOpen, callMode, cameraOn, facingMode]);

  // Toggle audio track mute state dynamically
  useEffect(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = micOn;
      });
    }
    webrtcRef.current?.sendMediaState({
      micOn,
      camOn: callMode === 'video' && cameraOn,
      peerName: myDisplayName
    });
  }, [micOn, cameraOn, callMode, myDisplayName]);

  // Toggle speaker output state
  useEffect(() => {
    if (remoteAudioRef.current) remoteAudioRef.current.muted = !speakerOn;
    if (remoteVideoRef.current) remoteVideoRef.current.muted = !speakerOn;
  }, [speakerOn]);

  // Start WebRTC Chat Call Session
  useEffect(() => {
    if (!isOpen) return;

    const session = new TelehealthWebRTCSession({
      roomId,
      mode: initialMode,
      onRemoteStream: (stream) => {
        setHasRemoteStream(true);
        setCallState('connected');
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = stream;
          remoteVideoRef.current.muted = !speakerOn;
          void remoteVideoRef.current.play().catch(() => {});
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = stream;
          remoteAudioRef.current.muted = !speakerOn;
          void remoteAudioRef.current.play().catch(() => {});
        }
      },
      onRemoteFrame: (dataUrl) => {
        setRemoteFrameUrl(dataUrl);
        setCallState('connected');
      },
      onRemoteMediaState: (st) => {
        setRemoteMediaState(st);
      },
      onStateChange: (nextState) => {
        if (nextState === 'connected') setCallState('connected');
        else if (nextState === 'ringing') setCallState('ringing');
      }
    });

    webrtcRef.current = session;
    if (localStreamRef.current) {
      session.setLocalStream(localStreamRef.current);
    }

    if (isIncomingAccept) {
      session.joinRoom(roomId, myDisplayName);
    } else {
      session.sendRoomInvite('all', myDisplayName || 'WhatsApp User', isGroup ? undefined : peerId);
    }

    return () => {
      session.close();
      webrtcRef.current = null;
    };
  }, [isOpen, roomId]);

  // Cleanup hardware tracks on modal close
  useEffect(() => {
    if (isOpen) return;
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, [isOpen]);

  const handleEndCall = () => {
    playSoftCallTone('end');
    sendCallSignal({
      type: 'call:hangup',
      roomId,
      mode: callMode,
      targetUserId: isGroup ? undefined : peerId,
      fromName: myDisplayName
    });
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    webrtcRef.current?.close();
    webrtcRef.current = null;
    const durationText = formatTimer(seconds);
    onCallEndedSummary?.(
      `${callMode === 'video' ? 'Video call' : 'Voice call'} (${durationText})`
    );
    onClose();
  };

  if (!isOpen) return null;

  const isVideoActive = callMode === 'video';
  const statusSubtitle =
    callState === 'connected'
      ? formatTimer(seconds)
      : isIncomingAccept
      ? 'Connecting...'
      : isGroup
      ? 'Calling group...'
      : 'Calling...';

  return (
    <div
      className="fixed inset-0 z-[170] h-screen h-[100dvh] w-screen bg-[#0b141a] text-white flex flex-col justify-between overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`WhatsApp ${isVideoActive ? 'Video' : 'Voice'} Call with ${peerName}`}
    >
      <audio ref={remoteAudioRef} autoPlay playsInline />

      {/* Video Backdrop when Video Call is Active */}
      {isVideoActive && (
        <div className="absolute inset-0 bg-[#0b141a]">
          {hasRemoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
          ) : remoteFrameUrl ? (
            <img
              src={remoteFrameUrl}
              alt={peerName}
              className="w-full h-full object-cover"
            />
          ) : cameraOn ? (
            /* When waiting for remote video, mirror clean camera feed behind soft dark overlay */
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover opacity-55"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/25 to-black/80 pointer-events-none" />
        </div>
      )}

      {/* Subtle WhatsApp Wallpaper Texture behind Voice Calls */}
      {!isVideoActive && (
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.07]"
          aria-hidden="true"
          style={{
            backgroundImage:
              'radial-gradient(#25d366 1px, transparent 1px), radial-gradient(#00a884 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            backgroundPosition: '0 0, 14px 14px'
          }}
        />
      )}

      {/* TOP BAR */}
      <header className="relative z-20 pt-[calc(env(safe-area-inset-top,0px)+14px)] px-4 sm:px-6 flex items-center justify-between">
        <button
          type="button"
          onClick={handleEndCall}
          aria-label="Minimize or leave call"
          className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md flex items-center justify-center text-white cursor-pointer transition-colors"
        >
          <ChevronDown size={22} />
        </button>

        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/35 backdrop-blur-md text-[11px] text-[#aebac1]">
          <Lock size={11} className="text-[#00a884]" />
          <span>End-to-end encrypted</span>
        </div>

        {isVideoActive ? (
          <button
            type="button"
            onClick={() =>
              setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))
            }
            aria-label="Switch camera"
            className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <RefreshCw size={18} />
          </button>
        ) : (
          <div className="w-10 h-10" aria-hidden="true" />
        )}
      </header>

      {/* CENTER STAGE */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
        {/* Caller Identity */}
        <div className="space-y-1.5 mb-8">
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            {remoteMediaState.peerName || peerName}
          </h2>
          <p className="text-sm font-medium text-[#aebac1] font-mono tabular-nums">
            {statusSubtitle}
          </p>
          {peerSubtitle && (
            <p className="text-xs text-[#8696a0]">{peerSubtitle}</p>
          )}
        </div>

        {/* Peer Avatar with WhatsApp Voice Ripple (hidden when remote video is playing) */}
        {(!isVideoActive || (!hasRemoteStream && !remoteFrameUrl)) && (
          <div className="relative flex items-center justify-center w-44 h-44">
            <span
              className="absolute inset-0 rounded-full bg-[#00a884]/20 transition-transform duration-150 pointer-events-none"
              style={{
                transform: `scale(${callState === 'ringing' ? 1.12 : 1 + voicePulse * 0.28})`
              }}
            />
            <span
              className="absolute inset-4 rounded-full border border-[#00a884]/45 transition-transform duration-150 pointer-events-none"
              style={{
                transform: `scale(${1 + voicePulse * 0.16})`
              }}
            />
            <div className="relative w-32 h-32 rounded-full bg-[#202c33] border-2 border-[#00a884]/60 shadow-2xl overflow-hidden flex items-center justify-center text-3xl font-bold text-[#00a884]">
              {isGroup ? (
                <Users size={48} className="text-[#00a884]" />
              ) : peerAvatar ? (
                <img
                  src={peerAvatar}
                  alt={peerName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                (peerName || 'C').slice(0, 2).toUpperCase()
              )}
            </div>
          </div>
        )}

        {/* Self-Preview Picture-in-Picture when Remote Stream is Active in Video Mode */}
        {isVideoActive && (hasRemoteStream || remoteFrameUrl) && cameraOn && (
          <div className="fixed bottom-28 right-4 sm:right-6 z-30 w-28 h-40 sm:w-32 sm:h-44 rounded-2xl overflow-hidden border-2 border-white/25 bg-[#111b21] shadow-2xl">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {mediaWarning && (
          <p className="mt-6 px-3.5 py-1.5 rounded-full bg-black/50 text-[11px] text-amber-300 border border-amber-400/30">
            {mediaWarning}
          </p>
        )}
      </main>

      {/* BOTTOM WHATSAPP CALL DOCK */}
      <footer className="relative z-20 w-full max-w-md mx-auto px-4 pb-[calc(env(safe-area-inset-bottom,0px)+20px)]">
        <div className="rounded-3xl bg-[#1f2c34]/95 backdrop-blur-xl border border-white/10 shadow-2xl px-4 py-3.5 flex items-center justify-around">
          {/* Speaker */}
          <button
            type="button"
            onClick={() => setSpeakerOn((v) => !v)}
            aria-label={speakerOn ? 'Mute speaker' : 'Enable speaker'}
            className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-90 ${
              speakerOn
                ? 'bg-white text-[#111b21]'
                : 'bg-[#2a3942] text-white hover:bg-[#374854]'
            }`}
          >
            {speakerOn ? <Volume2 size={21} /> : <VolumeX size={21} />}
          </button>

          {/* Toggle / Switch Video */}
          <button
            type="button"
            onClick={() => {
              if (!isVideoActive) {
                setCallMode('video');
                setCameraOn(true);
              } else {
                setCameraOn((v) => !v);
              }
            }}
            aria-label={isVideoActive && cameraOn ? 'Turn camera off' : 'Turn camera on'}
            className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-90 ${
              isVideoActive && !cameraOn
                ? 'bg-white text-[#111b21]'
                : isVideoActive
                ? 'bg-[#00a884] text-white'
                : 'bg-[#2a3942] text-white hover:bg-[#374854]'
            }`}
          >
            {isVideoActive && !cameraOn ? <VideoOff size={21} /> : <Video size={21} />}
          </button>

          {/* Mute Mic */}
          <button
            type="button"
            onClick={() => setMicOn((v) => !v)}
            aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
            className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-90 ${
              micOn
                ? 'bg-[#2a3942] text-white hover:bg-[#374854]'
                : 'bg-white text-[#111b21]'
            }`}
          >
            {micOn ? <Mic size={21} /> : <MicOff size={21} />}
          </button>

          {/* End Call */}
          <button
            type="button"
            onClick={handleEndCall}
            aria-label="End WhatsApp call"
            className="w-14 h-12 rounded-full bg-[#ef4444] hover:bg-[#dc2626] text-white flex items-center justify-center shadow-lg cursor-pointer transition-all active:scale-90"
          >
            <PhoneOff size={22} />
          </button>
        </div>
      </footer>
    </div>
  );
};

export default WhatsAppChatCallModal;
