import React from 'react';
import { Orbit, FlaskConical, Cpu, Compass, Atom, Zap, type LucideIcon } from 'lucide-react';

export type AiModelId =
  | 'haxzyon'
  | 'carbonex'
  | 'hectopus'
  | 'ominex'
  | 'local-cpu'
  | 'nitragon';

export type AppAiTaskKey =
  | 'chat_general'
  | 'rx_pharmacology'
  | 'telemetry_labs'
  | 'primary_triage'
  | 'offline_ml'
  | 'acute_stat'
  | 'search_analyst';

export interface AiModelIdentity {
  id: AiModelId;
  name: string;
  shortLabel: string;
  modelType: string;
  assignedWork: string;
  targetApiModel: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite' | 'local-cpu';
  icon: LucideIcon;
  gradientClass: string;
  accentTextClass: string;
  glowShadow: string;
  ringClass: string;
}

export const AI_MODEL_REGISTRY: Record<AiModelId, AiModelIdentity> = {
  haxzyon: {
    id: 'haxzyon',
    name: 'Doctorian Haxzyon',
    shortLabel: 'Haxzyon',
    modelType: 'Flagship Multimodal',
    assignedWork: 'General Chat & Clinical Reasoning',
    targetApiModel: 'gemini-4-hydrogen',
    icon: Orbit,
    gradientClass: 'from-cyan-500 to-blue-600',
    accentTextClass: 'text-cyan-600 dark:text-cyan-300',
    glowShadow: 'shadow-[0_0_12px_rgba(6,182,212,0.42)]',
    ringClass: 'ring-cyan-400/50',
  },
  carbonex: {
    id: 'carbonex',
    name: 'Doctorian Carbonex',
    shortLabel: 'Carbonex',
    modelType: 'Precision Pharmacology',
    assignedWork: 'Prescriptions, Dosing & Drug Safety',
    targetApiModel: 'gemini-4-hydrogen',
    icon: FlaskConical,
    gradientClass: 'from-emerald-500 to-teal-600',
    accentTextClass: 'text-emerald-600 dark:text-emerald-300',
    glowShadow: 'shadow-[0_0_12px_rgba(16,185,129,0.42)]',
    ringClass: 'ring-emerald-400/50',
  },
  hectopus: {
    id: 'hectopus',
    name: 'Hectopus',
    shortLabel: 'Hectopus',
    modelType: 'Telemetry & Diagnostics',
    assignedWork: 'Bio-Telemetry, ECG & Lab Analysis',
    targetApiModel: 'gemini-4-hydrogen',
    icon: Cpu,
    gradientClass: 'from-indigo-500 to-violet-600',
    accentTextClass: 'text-indigo-600 dark:text-indigo-300',
    glowShadow: 'shadow-[0_0_12px_rgba(99,102,241,0.42)]',
    ringClass: 'ring-indigo-400/50',
  },
  ominex: {
    id: 'ominex',
    name: 'Ominex',
    shortLabel: 'Ominex',
    modelType: 'Autonomous Triage',
    assignedWork: 'Primary Triage & Uganda MoH Care',
    targetApiModel: 'gemini-3.5-flash-lite',
    icon: Compass,
    gradientClass: 'from-amber-500 to-orange-600',
    accentTextClass: 'text-amber-600 dark:text-amber-300',
    glowShadow: 'shadow-[0_0_12px_rgba(245,158,11,0.4)]',
    ringClass: 'ring-amber-400/50',
  },
  'local-cpu': {
    id: 'local-cpu',
    name: 'Electron',
    shortLabel: 'Electron',
    modelType: 'On-Device Neural ML',
    assignedWork: 'Offline Care & Self-Learning Memory',
    targetApiModel: 'local-cpu',
    icon: Atom,
    gradientClass: 'from-teal-500 to-cyan-600',
    accentTextClass: 'text-teal-600 dark:text-cyan-300',
    glowShadow: 'shadow-[0_0_12px_rgba(20,184,166,0.42)]',
    ringClass: 'ring-teal-400/50',
  },
  nitragon: {
    id: 'nitragon',
    name: 'Nitragon',
    shortLabel: 'Nitragon',
    modelType: 'High-Speed STAT',
    assignedWork: 'Emergency Triage & Search Synthesis',
    targetApiModel: 'gemini-3.5-flash-lite',
    icon: Zap,
    gradientClass: 'from-rose-500 to-fuchsia-600',
    accentTextClass: 'text-rose-600 dark:text-rose-300',
    glowShadow: 'shadow-[0_0_12px_rgba(244,63,94,0.42)]',
    ringClass: 'ring-rose-400/50',
  },
};

export const APP_AI_TASK_ROUTES: Array<{
  task: AppAiTaskKey;
  label: string;
  modelId: AiModelId;
}> = [
  { task: 'chat_general', label: 'General Chat & Multimodal', modelId: 'haxzyon' },
  { task: 'rx_pharmacology', label: 'Prescriptions & Drug Safety', modelId: 'carbonex' },
  { task: 'telemetry_labs', label: 'Vitals, ECG & Lab Analysis', modelId: 'hectopus' },
  { task: 'primary_triage', label: 'Primary Triage & UCG', modelId: 'ominex' },
  { task: 'offline_ml', label: 'Offline & Self-Learning ML', modelId: 'local-cpu' },
  { task: 'search_analyst', label: 'Emergency & Search AI', modelId: 'nitragon' },
];

export function getModelForAiTask(task: AppAiTaskKey): AiModelIdentity {
  const match = APP_AI_TASK_ROUTES.find((r) => r.task === task);
  return AI_MODEL_REGISTRY[match ? match.modelId : 'haxzyon'];
}

export function resolveAiModelId(raw?: string | null): AiModelId {
  if (!raw) return 'haxzyon';
  const k = raw.toLowerCase().trim();
  if (k in AI_MODEL_REGISTRY) return k as AiModelId;
  if (k.includes('carbonex') || k === 'gemma-cloud') return 'carbonex';
  if (k.includes('hectopus') || k === 'huggingface') return 'hectopus';
  if (k.includes('ominex') || k === 'medlm-medium') return 'ominex';
  if (k.includes('nitragon') || k === 'medlm-large') return 'nitragon';
  if (k.includes('electron') || k.includes('local') || k.includes('cpu')) return 'local-cpu';
  if (k.includes('haxzyon') || k === 'gemma3-tfjs') return 'haxzyon';
  return 'haxzyon';
}

export function getAiModelIdentity(raw?: string | null): AiModelIdentity {
  return AI_MODEL_REGISTRY[resolveAiModelId(raw)];
}

export interface AiModelIconProps {
  modelId?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  connected?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'w-5 h-5 rounded-md', icon: 11, dot: 'w-1.5 h-1.5 -right-0.5 -bottom-0.5 ring-1' },
  sm: { box: 'w-6 h-6 rounded-lg', icon: 13, dot: 'w-2 h-2 -right-0.5 -bottom-0.5 ring-[1.5px]' },
  md: { box: 'w-8 h-8 rounded-xl', icon: 16, dot: 'w-2.5 h-2.5 -right-0.5 -bottom-0.5 ring-2' },
  lg: { box: 'w-11 h-11 rounded-2xl', icon: 21, dot: 'w-3 h-3 -right-0.5 -bottom-0.5 ring-2' },
} as const;

export const AiModelIcon: React.FC<AiModelIconProps> = ({
  modelId,
  size = 'sm',
  connected = false,
  className = '',
}) => {
  const model = getAiModelIdentity(modelId);
  const Icon = model.icon;
  const dims = SIZE_MAP[size];

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 bg-gradient-to-tr ${model.gradientClass} text-white ${
        connected ? `${model.glowShadow} ring-1 ${model.ringClass}` : 'shadow-xs'
      } ${dims.box} ${className}`}
      title={`${model.name} — ${model.modelType}`}
      aria-hidden="true"
    >
      <Icon size={dims.icon} strokeWidth={2.2} />
      {connected && (
        <span
          className={`absolute ${dims.dot} rounded-full bg-emerald-400 ring-white dark:ring-[#0a1532]`}
        />
      )}
    </span>
  );
};
