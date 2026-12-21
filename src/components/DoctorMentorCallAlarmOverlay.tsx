import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  BellRing,
  PhoneCall,
  Video,
  Volume2,
  VolumeX,
  ArrowUpRight,
  Clock,
  X,
  MessageSquare,
  Stethoscope,
  Users,
  HeartPulse,
  WifiOff,
  CheckCircle2
} from 'lucide-react';
import {
  getActiveCallAlarm,
  subscribeToCallAlarm,
  toggleActiveCallAlarmMute,
  updateActiveCallAlarmStatus,
  launchNativePhoneDial,
  launchNativeSms,
  type ActiveCallAlarmState
} from '../utils/doctorMentorAlarmEngine';
import { speechEngine } from '../utils/speechEngine';

interface DoctorMentorCallAlarmOverlayProps {
  onOpenVoiceCall: () => void;
  onOpenVideoCall: () => void;
  onNotify?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const DoctorMentorCallAlarmOverlay: React.FC<DoctorMentorCallAlarmOverlayProps> = ({
  onOpenVoiceCall,
  onOpenVideoCall,
  onNotify
}) => {
  const [alarm, setAlarm] = useState<ActiveCallAlarmState | null>(() => getActiveCallAlarm());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setAlarm(getActiveCallAlarm());
    const unsub = subscribeToCallAlarm((next) => {
      setAlarm(next);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!alarm) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [alarm?.id]);

  // Automatic Doctor -> Patient Mentor escalation countdown
  useEffect(() => {
    if (!alarm || alarm.status !== 'ringing' || alarm.autoEscalateSeconds <= 0) return;
    const elapsedSec = Math.floor((nowMs - alarm.startedAtMs) / 1000);
    if (elapsedSec >= alarm.autoEscalateSeconds) {
      void updateActiveCallAlarmStatus('escalated').then(() => {
        onNotify?.(
          `Call alarm auto-escalated to Patient Mentor (${alarm.mentorName}) & Doctor dual-ring.`,
          'info'
        );
      });
    }
  }, [alarm, nowMs, onNotify]);

  const elapsedSeconds = useMemo(() => {
    if (!alarm) return 0;
    return Math.max(0, Math.floor((nowMs - alarm.startedAtMs) / 1000));
  }, [alarm, nowMs]);

  const escalateRemaining = useMemo(() => {
    if (!alarm || alarm.status !== 'ringing' || alarm.autoEscalateSeconds <= 0) return 0;
    return Math.max(0, alarm.autoEscalateSeconds - elapsedSeconds);
  }, [alarm, elapsedSeconds]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const targetPhone =
    alarm?.directPhone ||
    (alarm?.targetRole === 'patient_mentor'
      ? alarm.mentorPhone || alarm.doctorPhone
      : alarm?.doctorPhone || alarm?.mentorPhone);

  const isSnoozed = alarm?.status === 'snoozed';

  return (
    <AnimatePresence>
      {alarm && (
        <motion.div
          key={alarm.id}
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-4 right-3 sm:right-6 z-[260] w-[calc(100vw-1.5rem)] max-w-[430px] pointer-events-auto"
          role="alertdialog"
          aria-live="assertive"
          aria-label="Doctor and Patient Mentor Call Alarm"
        >
          <div
            className={`rounded-3xl border-2 shadow-2xl overflow-hidden backdrop-blur-xl ${
              isSnoozed
                ? 'bg-slate-900/95 border-amber-500/50 text-slate-100'
                : alarm.status === 'escalated' || alarm.targetRole === 'both'
                ? 'bg-[#1a0710]/96 border-rose-500 text-white shadow-rose-950/70'
                : 'bg-[#071429]/96 border-cyan-400/70 text-white shadow-slate-950/70'
            }`}
          >
            {/* Header Bar */}
            <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-white/10 bg-black/25">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isSnoozed
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-rose-600 text-white animate-pulse'
                  }`}
                >
                  <BellRing className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider truncate">
                      {alarm.status === 'escalated'
                        ? 'Escalated · Doctor + Mentor'
                        : isSnoozed
                        ? 'Alarm Snoozed'
                        : alarm.targetRole === 'patient_mentor'
                        ? 'Patient Mentor Call Alarm'
                        : alarm.targetRole === 'doctor'
                        ? 'Attending Doctor Call Alarm'
                        : 'Dual Doctor & Mentor Alarm'}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono tabular-nums text-slate-300 truncate">
                    Room {alarm.roomId} · {alarm.direction === 'incoming' ? `From ${alarm.senderName}` : 'Private Assigned Alert'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-1 rounded-lg bg-black/40 border border-white/15 font-mono text-[11px] font-bold tabular-nums text-cyan-300">
                  {formatTimer(elapsedSeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => toggleActiveCallAlarmMute()}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  aria-label={alarm.muted ? 'Unmute call alarm' : 'Mute call alarm'}
                  title={alarm.muted ? 'Unmute alarm ringtone' : 'Mute alarm ringtone'}
                >
                  {alarm.muted ? <VolumeX className="w-4 h-4 text-amber-300" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Clinical Body */}
            <div className="p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-100 leading-snug bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                {alarm.reason}
              </p>

              {/* Direct Telephone + Doctor & Mentor Contact Strip */}
              {alarm.directPhone && (
                <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 block">
                      Direct App Telephone Target
                    </span>
                    <span className="font-mono font-bold text-white truncate block">{alarm.directPhone}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchNativePhoneDial(alarm.directPhone)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <PhoneCall className="w-3 h-3" />
                    <span>Dial Now</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-xl bg-white/5 border border-white/10 min-w-0">
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-cyan-300">
                    <Stethoscope className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {alarm.selectionMode === 'random_on_duty_doctor' ? 'On-Duty Doctor (Random)' : 'Assigned Doctor'}
                    </span>
                  </span>
                  <p className="font-bold truncate mt-0.5">{alarm.doctorName}</p>
                  <p className="font-mono text-[10px] text-slate-300 truncate">
                    {alarm.doctorPhone || 'Private WS Ring'}
                  </p>
                </div>

                <div className="p-2 rounded-xl bg-white/5 border border-white/10 min-w-0">
                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-300">
                    <Users className="w-3 h-3 shrink-0" />
                    <span className="truncate">Registered Mentor</span>
                  </span>
                  <p className="font-bold truncate mt-0.5">{alarm.mentorName}</p>
                  <p className="font-mono text-[10px] text-slate-300 truncate">
                    {alarm.mentorPhone || 'Private WS Ring'}
                  </p>
                </div>
              </div>

              {/* Live Vitals + Auto-Escalation / Offline Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                {alarm.vitals ? (
                  <span className="flex items-center gap-1.5 font-mono tabular-nums">
                    <HeartPulse className="w-3.5 h-3.5 text-rose-400" />
                    <span>
                      HR {alarm.vitals.heartRate ?? '--'} · SpO2 {alarm.vitals.spo2 ?? '--'}%
                      {alarm.vitals.temperature ? ` · ${Number(alarm.vitals.temperature).toFixed(1)}°C` : ''}
                    </span>
                  </span>
                ) : (
                  <span className="font-mono text-[10px] text-slate-400">
                    {alarm.voiceProvider || 'Doctorian Neural Bus'}
                  </span>
                )}

                {alarm.offline ? (
                  <span className="flex items-center gap-1 text-amber-300 font-semibold">
                    <WifiOff className="w-3 h-3" />
                    <span>Offline Fallback</span>
                  </span>
                ) : escalateRemaining > 0 && !isSnoozed ? (
                  <span className="flex items-center gap-1 font-mono tabular-nums text-amber-300 font-semibold">
                    <Clock className="w-3 h-3" />
                    <span>Mentor Escalation in {escalateRemaining}s</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-emerald-300 font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{isSnoozed ? 'Snoozed 2m' : 'All Channels Live'}</span>
                  </span>
                )}
              </div>

              {/* Primary Answer / Video / Escalate Controls */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    void updateActiveCallAlarmStatus('answered');
                    onOpenVoiceCall();
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-950/50"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Answer Voice</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void updateActiveCallAlarmStatus('answered');
                    onOpenVideoCall();
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-blue-950/50"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Video Consult</span>
                </button>
              </div>

              {/* Secondary Direct Carrier Dial, Mentor Escalate, Snooze & Dismiss */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                {alarm.status !== 'escalated' && (
                  <button
                    type="button"
                    onClick={() => {
                      void updateActiveCallAlarmStatus('escalated');
                      onNotify?.(`Escalated ring + SMS to Patient Mentor (${alarm.mentorName}).`, 'info');
                    }}
                    className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-400/40 text-rose-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>Escalate Mentor</span>
                  </button>
                )}

                {targetPhone && (
                  <>
                    <button
                      type="button"
                      onClick={() => launchNativePhoneDial(targetPhone)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      title={`Dial ${targetPhone} directly`}
                    >
                      <PhoneCall className="w-3 h-3 text-emerald-300" />
                      <span>Tel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        launchNativeSms(
                          targetPhone,
                          `DOCTORIAN CALL ALARM (${alarm.roomId}): ${alarm.reason}`
                        )
                      }
                      className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      title={`Send offline native SMS to ${targetPhone}`}
                    >
                      <MessageSquare className="w-3 h-3 text-cyan-300" />
                      <span>SMS</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const vSummary = alarm.vitals
                      ? ` Heart rate ${Math.round(Number(alarm.vitals.heartRate || 0))}, oxygen ${Math.round(Number(alarm.vitals.spo2 || 0))} percent.`
                      : '';
                    speechEngine.speak(`Doctorian Clinical Alert. ${alarm.reason}.${vSummary}`, {
                      style: 'Urgent clear medical assistant'
                    });
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/35 text-cyan-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  title="Have AI speak this alarm over the network"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>AI Talk</span>
                </button>

                {!isSnoozed && (
                  <button
                    type="button"
                    onClick={() => void updateActiveCallAlarmStatus('snoozed', 2)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 text-amber-200 text-[11px] font-semibold cursor-pointer"
                  >
                    Snooze 2m
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    speechEngine.stopSpeaking();
                    void updateActiveCallAlarmStatus('dismissed');
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  aria-label="Dismiss call alarm"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Dismiss</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default DoctorMentorCallAlarmOverlay;
