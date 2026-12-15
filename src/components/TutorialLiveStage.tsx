import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Heart,
  Activity,
  PhoneCall,
  Bot,
  Stethoscope,
  Video,
  Mic,
  Send,
  Pill,
  CheckCircle2,
  ShieldCheck,
  HardDrive,
  FileText,
  MapPin,
  ShoppingBag,
  AlertTriangle,
  Lock
} from 'lucide-react';

export type TutorialSceneId =
  | 'dashboard_vitals'
  | 'dashboard_advisory'
  | 'dashboard_sos'
  | 'ai_specialists'
  | 'ai_telehealth'
  | 'ai_soap'
  | 'triage_intake'
  | 'triage_queue'
  | 'triage_privacy'
  | 'pharmacy_catalog'
  | 'pharmacy_checkout'
  | 'monitor_waveforms'
  | 'monitor_alerts'
  | 'vault_files'
  | 'vault_security';

interface HandWaypoint {
  xPct: number;
  yPct: number;
  actionLabel: string;
  tapAtProgress: number; // 0..100 when hand performs click
}

const SCENE_WAYPOINTS: Record<TutorialSceneId, HandWaypoint[]> = {
  dashboard_vitals: [
    { xPct: 26, yPct: 46, actionLabel: 'Tap Heart Rate ring', tapAtProgress: 26 },
    { xPct: 72, yPct: 46, actionLabel: 'Inspect SpO2 level', tapAtProgress: 68 }
  ],
  dashboard_advisory: [
    { xPct: 68, yPct: 24, actionLabel: 'Switch Duty to Consults', tapAtProgress: 28 },
    { xPct: 84, yPct: 72, actionLabel: 'Tap Next advisory', tapAtProgress: 68 }
  ],
  dashboard_sos: [
    { xPct: 30, yPct: 42, actionLabel: 'Locate nearest hospital', tapAtProgress: 28 },
    { xPct: 76, yPct: 68, actionLabel: 'Trigger Emergency 112', tapAtProgress: 68 }
  ],
  ai_specialists: [
    { xPct: 50, yPct: 34, actionLabel: 'Select Pediatrics AI', tapAtProgress: 28 },
    { xPct: 78, yPct: 34, actionLabel: 'Switch to Cardio AI', tapAtProgress: 68 }
  ],
  ai_telehealth: [
    { xPct: 74, yPct: 26, actionLabel: 'Start HD Telehealth', tapAtProgress: 28 },
    { xPct: 52, yPct: 78, actionLabel: 'Enable voice dictation', tapAtProgress: 68 }
  ],
  ai_soap: [
    { xPct: 84, yPct: 78, actionLabel: 'Send clinical query', tapAtProgress: 25 },
    { xPct: 52, yPct: 52, actionLabel: 'Export SOAP note', tapAtProgress: 68 }
  ],
  triage_intake: [
    { xPct: 32, yPct: 36, actionLabel: 'Select High Fever', tapAtProgress: 26 },
    { xPct: 72, yPct: 72, actionLabel: 'Calculate NEWS2 Score', tapAtProgress: 68 }
  ],
  triage_queue: [
    { xPct: 54, yPct: 28, actionLabel: 'Filter Mulago Ward', tapAtProgress: 28 },
    { xPct: 74, yPct: 66, actionLabel: 'Escalate priority case', tapAtProgress: 68 }
  ],
  triage_privacy: [
    { xPct: 68, yPct: 30, actionLabel: 'Switch Clinical Role', tapAtProgress: 28 },
    { xPct: 52, yPct: 68, actionLabel: 'Unlock authorized chart', tapAtProgress: 68 }
  ],
  pharmacy_catalog: [
    { xPct: 52, yPct: 26, actionLabel: 'Filter Rx Medicines', tapAtProgress: 28 },
    { xPct: 76, yPct: 66, actionLabel: 'Add Coartem to Bag', tapAtProgress: 68 }
  ],
  pharmacy_checkout: [
    { xPct: 74, yPct: 48, actionLabel: 'Verify Dosage Schedule', tapAtProgress: 28 },
    { xPct: 68, yPct: 78, actionLabel: 'Confirm Dispatch Receipt', tapAtProgress: 68 }
  ],
  monitor_waveforms: [
    { xPct: 30, yPct: 26, actionLabel: 'Enable Live ECG Trace', tapAtProgress: 28 },
    { xPct: 74, yPct: 74, actionLabel: 'Capture Vitals Snapshot', tapAtProgress: 68 }
  ],
  monitor_alerts: [
    { xPct: 68, yPct: 32, actionLabel: 'Test SpO2 Alert Limit', tapAtProgress: 28 },
    { xPct: 50, yPct: 74, actionLabel: 'Save Alert to EHR', tapAtProgress: 68 }
  ],
  vault_files: [
    { xPct: 52, yPct: 26, actionLabel: 'Open Lab Results Tab', tapAtProgress: 28 },
    { xPct: 72, yPct: 66, actionLabel: 'Preview Encrypted Scan', tapAtProgress: 68 }
  ],
  vault_security: [
    { xPct: 34, yPct: 48, actionLabel: 'Verify Session Lock', tapAtProgress: 28 },
    { xPct: 72, yPct: 76, actionLabel: 'Export Encrypted JSON', tapAtProgress: 68 }
  ]
};

/**
 * Modern sculpted ergonomic human hand pointer SVG with fingertip tap ripple.
 * Tip of index finger aligns accurately at top-left (x ~ 22%, y ~ 8% of SVG viewBox).
 */
const ModernHumanHand: React.FC<{
  xPct: number;
  yPct: number;
  isTapping: boolean;
  hintLabel: string;
}> = ({ xPct, yPct, isTapping, hintLabel }) => {
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute z-30"
      animate={{
        left: `${xPct}%`,
        top: `${yPct}%`,
        scale: isTapping ? 0.88 : 1
      }}
      transition={{
        left: { type: 'spring', stiffness: 140, damping: 20 },
        top: { type: 'spring', stiffness: 140, damping: 20 },
        scale: { duration: 0.14 }
      }}
      style={{ transform: 'translate(-12px, -6px)' }}
    >
      {/* Concentric Cyan Tap Ripple directly under the fingertip */}
      <AnimatePresence>
        {isTapping && (
          <motion.div
            key="hand-ripple"
            initial={{ scale: 0.3, opacity: 0.95 }}
            animate={{ scale: 2.3, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="absolute left-2 top-0.5 w-7 h-7 -ml-3.5 -mt-3.5 rounded-full border-2 border-cyan-400 bg-cyan-400/25 shadow-[0_0_14px_rgba(6,182,212,0.8)]"
          />
        )}
      </AnimatePresence>

      {/* Subtle Pointer Dot under Fingertip for High Precision */}
      <div
        className={`w-2.5 h-2.5 rounded-full transition-transform duration-150 ${
          isTapping ? 'bg-cyan-400 scale-125 shadow-[0_0_12px_rgba(6,182,212,1)]' : 'bg-cyan-400/80'
        }`}
      />

      {/* Realistic Modern Sculpted Human Pointing Hand SVG */}
      <svg
        width="46"
        height="52"
        viewBox="0 0 64 72"
        fill="none"
        className="-mt-1.5 -ml-1 drop-shadow-[0_10px_14px_rgba(2,6,23,0.45)]"
      >
        <defs>
          <linearGradient id="hand-skin-grad" x1="18" y1="8" x2="52" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE4CC" />
            <stop offset="55%" stopColor="#F4C29F" />
            <stop offset="100%" stopColor="#E19F78" />
          </linearGradient>
          <linearGradient id="hand-cuff-grad" x1="20" y1="54" x2="48" y2="68" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
        </defs>

        {/* Thumb + Palm + Folded Fingers + Extended Index Finger */}
        <path
          d="M21 10.5C21 7.46 23.46 5 26.5 5C29.54 5 32 7.46 32 10.5V27.5C33.1 26.5 34.6 26 36.2 26C38.7 26 40.8 27.4 41.7 29.5C42.8 28.9 44.1 28.6 45.5 28.8C48.4 29.2 50.5 31.7 50.5 34.7V41.8C50.5 48.2 46.8 54 41.2 56.8L39.5 58.2H22.8L18.4 50.6C15.8 46.2 13.4 42.1 11.4 38.9C9.8 36.3 10.7 32.9 13.3 31.4C15.8 29.9 19 30.8 20.6 33.2L21 33.8V10.5Z"
          fill="url(#hand-skin-grad)"
          stroke="#0F172A"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Index Finger Knuckle & Fingernail Detail */}
        <path
          d="M24 10.5C24 9.12 25.12 8 26.5 8C27.88 8 29 9.12 29 10.5V14.2C29 14.9 28.4 15.5 27.7 15.5H25.3C24.6 15.5 24 14.9 24 14.2V10.5Z"
          fill="#FFF4EB"
          fillOpacity="0.82"
        />
        <line x1="23.5" y1="22" x2="29.5" y2="22" stroke="#C8825B" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.6" />
        <line x1="32" y1="28.5" x2="32" y2="36" stroke="#C8825B" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.55" />
        <line x1="41.5" y1="30.5" x2="41.5" y2="37.5" stroke="#C8825B" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.55" />

        {/* Modern Clinical Wristband Sleeve */}
        <rect
          x="21"
          y="57"
          width="21"
          height="9"
          rx="3"
          fill="url(#hand-cuff-grad)"
          stroke="#0F172A"
          strokeWidth="2"
        />
      </svg>

      {/* Floating Directive Callout Tag attached cleanly to hand */}
      {hintLabel && (
        <motion.div
          key={hintLabel}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-0.5 ml-6 px-2.5 py-1 rounded-lg bg-slate-900/95 dark:bg-cyan-500 text-white dark:text-slate-950 text-[11px] font-bold whitespace-nowrap shadow-lg border border-white/15"
        >
          {hintLabel}
        </motion.div>
      )}
    </motion.div>
  );
};

interface TutorialLiveStageProps {
  sceneId: TutorialSceneId;
  progress: number; // 0..100
  isPlaying: boolean;
}

export const TutorialLiveStage: React.FC<TutorialLiveStageProps> = ({
  sceneId,
  progress,
  isPlaying
}) => {
  // Interactive stage state triggered automatically by the hand OR manually by the user clicking
  const [stageStep, setStageStep] = useState<0 | 1 | 2>(0);
  const [manualOverride, setManualOverride] = useState(false);

  // Reset stage whenever scene changes
  useEffect(() => {
    setStageStep(0);
    setManualOverride(false);
  }, [sceneId]);

  const waypoints = SCENE_WAYPOINTS[sceneId] || SCENE_WAYPOINTS.dashboard_vitals;
  const wp1 = waypoints[0];
  const wp2 = waypoints[1] || waypoints[0];

  // Auto-advance simulated UI actions as the hand taps waypoints
  useEffect(() => {
    if (manualOverride) return;
    if (progress >= wp2.tapAtProgress) {
      setStageStep(2);
    } else if (progress >= wp1.tapAtProgress) {
      setStageStep(1);
    } else {
      setStageStep(0);
    }
  }, [progress, wp1.tapAtProgress, wp2.tapAtProgress, manualOverride]);

  // Calculate active hand position & tapping window
  const isSecondPhase = progress >= wp1.tapAtProgress + 16;
  const activeWp = isSecondPhase ? wp2 : wp1;
  const isTapping =
    isPlaying &&
    ((Math.abs(progress - wp1.tapAtProgress) < 5) || (Math.abs(progress - wp2.tapAtProgress) < 5));

  const triggerManualStep = (next: 0 | 1 | 2) => {
    setManualOverride(true);
    setStageStep(next);
  };

  return (
    <div className="relative w-full rounded-2xl border border-slate-200/90 dark:border-cyan-400/30 bg-white dark:bg-[#09152c] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)] dark:shadow-[0_24px_60px_-10px_rgba(0,0,0,0.65)] overflow-hidden select-none min-h-[290px] sm:min-h-[330px] flex flex-col">
      {/* Mini App Chrome Header */}
      <div className="px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0c1b36] flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
        <span className="font-semibold text-slate-700 dark:text-cyan-300">
          Interactive Page Guide
        </span>
        <span className="font-mono tabular-nums text-[10px]">
          {manualOverride ? 'Interactive Mode' : isPlaying ? 'Live Playback' : 'Paused'}
        </span>
      </div>

      {/* Interactive Live UI Body */}
      <div className="relative flex-1 p-4 sm:p-5 flex flex-col justify-between gap-3">
        {/* 1. DASHBOARD VITALS */}
        {sceneId === 'dashboard_vitals' && (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Health Overview · Click any vital ring to inspect
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => triggerManualStep(1)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  stageStep === 1
                    ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/25'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Heart size={16} className="text-rose-500" />
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">Normal</span>
                </div>
                <div className="mt-2 font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                  {stageStep >= 1 ? '74 bpm' : '72 bpm'}
                </div>
                <div className="text-[11px] text-slate-500">Heart Rate</div>
              </button>

              <button
                type="button"
                onClick={() => triggerManualStep(2)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  stageStep === 2
                    ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/25'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Activity size={16} className="text-emerald-500" />
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">Optimal</span>
                </div>
                <div className="mt-2 font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                  {stageStep === 2 ? '99%' : '98%'}
                </div>
                <div className="text-[11px] text-slate-500">SpO2 Saturation</div>
              </button>
            </div>
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
              {stageStep === 0 && 'Tap a ring above to view live sensor waveforms and stability range.'}
              {stageStep === 1 && 'Heart Rate inspected: Steady sinus rhythm at 74 bpm (Target 60–100 bpm).'}
              {stageStep === 2 && 'SpO2 inspected: 99% blood oxygen saturation with continuous Bluetooth link.'}
            </div>
          </div>
        )}

        {/* 2. DASHBOARD ADVISORY & DUTY */}
        {sceneId === 'dashboard_advisory' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Duty Mode</span>
              <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                {(['On Duty', 'Consults', 'Rounds'] as const).map((label, idx) => {
                  const active = (stageStep === 0 && idx === 0) || (stageStep >= 1 && idx === 1);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => triggerManualStep(idx === 1 ? 1 : 0)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        active ? 'bg-blue-600 text-white' : 'text-slate-500'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2">
              <div className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400">
                MoH Preventive Clinical Advisory
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                {stageStep < 2
                  ? 'Optimal hydration (2.5L–3L daily) maintains cellular perfusion and renal clearance.'
                  : 'Routine 30-minute aerobic activity reduces resting systolic blood pressure.'}
              </p>
              <div className="flex justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => triggerManualStep(2)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    stageStep === 2
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Next Tip
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. DASHBOARD SOS */}
        {sceneId === 'dashboard_sos' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => triggerManualStep(1)}
              className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                stageStep === 1
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <MapPin size={16} className="text-blue-600 dark:text-cyan-400" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Mulago National Referral</div>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">2.4 km · 6 min ETA</div>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-blue-600 dark:text-cyan-300">Route</span>
            </button>

            <button
              type="button"
              onClick={() => triggerManualStep(2)}
              className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                stageStep === 2
                  ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/30'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
              }`}
            >
              <PhoneCall size={14} />
              <span>{stageStep === 2 ? 'Dispatching 112 Ambulance Alert...' : 'Emergency SOS Dispatch (112)'}</span>
            </button>
          </div>
        )}

        {/* 4. AI SPECIALISTS */}
        {sceneId === 'ai_specialists' && (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Select AI Specialist Persona
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Primary Care', step: 0 },
                { label: 'Pediatrics', step: 1 },
                { label: 'Cardio AI', step: 2 }
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => triggerManualStep(item.step as 0 | 1 | 2)}
                  className={`p-2.5 rounded-xl border text-center cursor-pointer transition-all ${
                    stageStep === item.step
                      ? 'border-cyan-500 bg-cyan-500/15 text-blue-700 dark:text-cyan-300 font-bold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Stethoscope size={15} className="mx-auto mb-1" />
                  <div className="text-[11px] truncate">{item.label}</div>
                </button>
              ))}
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
              {stageStep === 0 && 'Primary Care: Evidence-based clinical triage & differential diagnosis active.'}
              {stageStep === 1 && 'Pediatrics Specialist: Under-5 danger sign screening & pediatric weight dosing active.'}
              {stageStep === 2 && 'Cardiology AI: ECG rhythm interpretation & blood pressure risk engine active.'}
            </div>
          </div>
        )}

        {/* 5. AI TELEHEALTH */}
        {sceneId === 'ai_telehealth' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
              <div className="flex items-center gap-2">
                <Bot size={16} className="text-blue-600 dark:text-cyan-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">Clinician Voice & Video</span>
              </div>
              <button
                type="button"
                onClick={() => triggerManualStep(1)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  stageStep >= 1 ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                }`}
              >
                <Video size={12} />
                <span>{stageStep >= 1 ? 'Call Connected' : 'Start Call'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => triggerManualStep(2)}
              className={`w-full p-2.5 rounded-full border flex items-center justify-between px-4 cursor-pointer ${
                stageStep === 2
                  ? 'border-cyan-400 bg-cyan-500/10'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <span className="text-xs text-slate-500 dark:text-slate-300 truncate">
                {stageStep === 2 ? 'Listening: "Patient reports 2-day fever..."' : 'Tap microphone to dictate'}
              </span>
              <Mic size={15} className={stageStep === 2 ? 'text-rose-500' : 'text-cyan-500'} />
            </button>
          </div>
        )}

        {/* 6. AI SOAP & CHAT */}
        {sceneId === 'ai_soap' && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-1.5 min-h-[110px]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-blue-600 dark:text-cyan-400">SOAP Summary</span>
                {stageStep >= 2 && (
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Saved to Vault</span>
                )}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                {stageStep === 0 && 'Type a clinical question or attach lab values below to generate structured guidance.'}
                {stageStep >= 1 && 'S: 2-day high fever & headache. O: HR 92 bpm, Temp 38.4°C. A: Suspected Malaria. P: Rapid mRDT & Coartem.'}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-slate-300 dark:border-slate-700 px-3 py-1.5">
              <span className="text-xs text-slate-500 flex-1 truncate">Assess high fever for 2 days...</span>
              <button
                type="button"
                onClick={() => triggerManualStep(1)}
                className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center cursor-pointer"
              >
                <Send size={12} />
              </button>
            </div>
          </div>
        )}

        {/* 7. TRIAGE INTAKE */}
        {sceneId === 'triage_intake' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => triggerManualStep(1)}
                className={`p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                  stageStep >= 1
                    ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                High Fever (&gt;38.5°C)
              </button>
              <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 font-mono tabular-nums">
                SpO2: 93%
              </div>
            </div>
            <button
              type="button"
              onClick={() => triggerManualStep(2)}
              className="w-full py-2 px-3 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer flex items-center justify-between"
            >
              <span>Compute NEWS2 Urgency Score</span>
              <span className="font-mono tabular-nums">{stageStep === 2 ? 'Level 2 · Urgent' : 'Ready'}</span>
            </button>
          </div>
        )}

        {/* 8. TRIAGE QUEUE */}
        {sceneId === 'triage_queue' && (
          <div className="space-y-2.5">
            <div className="flex gap-1.5">
              {(['All Wards', 'Mulago', 'Mbarara'] as const).map((h, i) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => triggerManualStep(i === 1 ? 1 : 0)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    (stageStep >= 1 && i === 1) || (stageStep === 0 && i === 0)
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-500'
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Sarah Nakato · Ward 4B</div>
                <div className="text-[11px] text-slate-500 font-mono">NEWS2: {stageStep === 2 ? 'Priority Escalated' : 'Admitted'}</div>
              </div>
              <button
                type="button"
                onClick={() => triggerManualStep(2)}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
              >
                Review
              </button>
            </div>
          </div>
        )}

        {/* 9. TRIAGE PRIVACY */}
        {sceneId === 'triage_privacy' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Active Access Level</span>
              <button
                type="button"
                onClick={() => triggerManualStep(1)}
                className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-semibold cursor-pointer"
              >
                {stageStep >= 1 ? 'Verified Clinician' : 'Guest View'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => triggerManualStep(2)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-left cursor-pointer"
            >
              <Lock size={16} className={stageStep === 2 ? 'text-emerald-500' : 'text-amber-500'} />
              <div className="text-xs text-slate-700 dark:text-slate-200">
                {stageStep === 2 ? 'Authorized patient referral chart unlocked.' : 'Encrypted clinical record protected under PDPA.'}
              </div>
            </button>
          </div>
        )}

        {/* 10. PHARMACY CATALOG */}
        {sceneId === 'pharmacy_catalog' && (
          <div className="space-y-2.5">
            <div className="flex gap-1.5">
              {(['All', 'OTC', 'Rx Only'] as const).map((cat, idx) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => triggerManualStep(idx === 2 ? 1 : 0)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    (stageStep >= 1 && idx === 2) || (stageStep === 0 && idx === 0)
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-500'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pill size={16} className="text-emerald-500" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Coartem 20/120mg</div>
                  <div className="text-[11px] font-mono text-slate-500">UGX 12,500 · NDA Verified</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => triggerManualStep(2)}
                className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <ShoppingBag size={12} />
                <span>{stageStep === 2 ? 'Added (1)' : 'Add'}</span>
              </button>
            </div>
          </div>
        )}

        {/* 11. PHARMACY CHECKOUT */}
        {sceneId === 'pharmacy_checkout' && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Dosage & Interactions</span>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {stageStep >= 1 ? 'Safety Checked' : 'Pending'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => triggerManualStep(2)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 size={14} />
              <span>{stageStep === 2 ? 'Order Dispatched · Receipt Ready' : 'Confirm Dispensary Dispatch'}</span>
            </button>
          </div>
        )}

        {/* 12. MONITOR WAVEFORMS */}
        {sceneId === 'monitor_waveforms' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => triggerManualStep(1)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  stageStep >= 1 ? 'bg-cyan-500 text-slate-950' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {stageStep >= 1 ? 'ECG Trace Streaming' : 'Enable ECG Stream'}
              </button>
              <span className="font-mono tabular-nums text-xs font-bold text-emerald-500">74 BPM</span>
            </div>
            <svg viewBox="0 0 280 65" className="w-full h-16">
              <path
                d="M 5 35 L 55 35 L 68 25 L 78 44 L 88 10 L 98 56 L 108 35 L 175 35 L 188 24 L 198 44 L 208 12 L 218 56 L 228 35 L 275 35"
                fill="none"
                stroke="#06b6d4"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
            <button
              type="button"
              onClick={() => triggerManualStep(2)}
              className="w-full py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer"
            >
              {stageStep === 2 ? 'Snapshot Logged to EHR' : 'Capture Telemetry Snapshot'}
            </button>
          </div>
        )}

        {/* 13. MONITOR ALERTS */}
        {sceneId === 'monitor_alerts' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">SpO2 Alarm Threshold</span>
              <button
                type="button"
                onClick={() => triggerManualStep(1)}
                className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-bold cursor-pointer"
              >
                {stageStep >= 1 ? 'Alert < 90%' : 'Test Limit'}
              </button>
            </div>
            <div className="p-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-300">
              <AlertTriangle size={15} />
              <span>{stageStep === 2 ? 'Alert saved in EHR timeline.' : 'Visual & audio warning raises when threshold drops.'}</span>
            </div>
          </div>
        )}

        {/* 14. VAULT FILES */}
        {sceneId === 'vault_files' && (
          <div className="space-y-2.5">
            <div className="flex gap-1.5">
              {(['EHR Docs', 'Lab Results', 'Imaging'] as const).map((tab, i) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => triggerManualStep(i === 1 ? 1 : 0)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    (stageStep >= 1 && i === 1) || (stageStep === 0 && i === 0)
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-500'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText size={16} className="text-cyan-500" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">CBC & Malaria Panel</div>
                  <div className="text-[11px] font-mono text-slate-500">1.00 GB Encrypted Vault</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => triggerManualStep(2)}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-blue-600 dark:text-cyan-300 text-[11px] font-bold cursor-pointer"
              >
                {stageStep === 2 ? 'Opened' : 'Preview'}
              </button>
            </div>
          </div>
        )}

        {/* 15. VAULT SECURITY */}
        {sceneId === 'vault_security' && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
              <ShieldCheck size={18} className="text-emerald-500" />
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white">Account-Scoped Isolation</div>
                <div className="text-[11px] text-slate-500">
                  {stageStep >= 1 ? 'Session verified · AES-256 locked' : 'Checking credentials...'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => triggerManualStep(2)}
              className="w-full py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <HardDrive size={14} />
              <span>{stageStep === 2 ? 'Encrypted JSON Export Ready' : 'Export Records'}</span>
            </button>
          </div>
        )}

        {/* Animated Modern Human Hand Guiding User Across the Interactive UI */}
        <ModernHumanHand
          xPct={activeWp.xPct}
          yPct={activeWp.yPct}
          isTapping={isTapping}
          hintLabel={activeWp.actionLabel}
        />
      </div>
    </div>
  );
};
