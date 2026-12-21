import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, Plus, Menu, Search, Calendar, UserCheck, 
  Lightbulb, Activity, Check, CheckCheck,
  Pill, Thermometer, AlertTriangle, Heart, RefreshCw, X,
  ArrowLeft, History, PlusCircle, ChevronDown, ChevronUp, ChevronRight, ChevronLeft, Phone, Video,
  BrainCircuit, BookOpen, Volume2, VolumeX, Trash2, Mic, MicOff,
  Camera, Upload, AlertCircle, FileText, Bot, Sparkles, Stethoscope, Baby,
  User, ShieldCheck, Monitor, MessageSquare, Clock, Edit2, Play, Pause,
  PhoneOff, Layers, Settings, FileUp, Copy, ThumbsUp, ThumbsDown, MoreHorizontal,
  CheckCircle2, Shield, Download, ShieldAlert, Square, PanelLeft, SquarePen, Cpu,
  ArrowDown, Globe, Languages, Brain
} from 'lucide-react';
import { Doctorian3DRobot } from './Doctorian3DRobot';
import { api, detectIntelligentBrainStatus, IntelligentBrainStatus } from '../api';
import { cleanAiResponse, ensureModernEmojiInteractivity } from '../utils/cleanAiResponse';
import { ModernBotResponseSpace, ChatMessage } from './ModernBotResponseSpace';
import { DoctorianWelcomeCanvas } from './DoctorianWelcomeCanvas';
import { AiModelIcon, getAiModelIdentity, APP_AI_TASK_ROUTES, AI_MODEL_REGISTRY } from './AiModelIcon';
import { SmartActionCard } from './SmartActionCard';
import { IntelligentSOAPReferralModal } from './IntelligentSOAPReferralModal';
import { DownloadAppModal } from './DownloadAppModal';
import { AppOperationsSettingsModal } from './AppOperationsSettingsModal';
import { TelehealthScribeHub } from './TelehealthScribeHub';
import { computePredictiveTriage, VitalsInput } from '../services/predictiveTriageService';
import { useAppLanguage, getAppLanguage, normalizeLanguageCode, SUPPORTED_LANGUAGES } from '../utils/translations';
import {
  runLocalCpuInference,
  recordLocalCpuFeedback,
  registerLocalAiMessageMeta,
  getLocalCpuStats,
  trainElectronDeepModelWithTfjs,
  type LocalCpuEngineStats
} from '../services/localCpuModel';

export interface ChatbotAgent {
  id: 'primary' | 'emergency' | 'cardiology' | 'pediatric' | 'pharmacology' | 'lab' | 'maternal' | 'neurology' | 'preventive' | 'soap';
  name: string;
  shortName: string;
  role: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  color: string;
  activeBorder: string;
  activeGlow: string;
  badge: string;
  instruction: string;
}

export const CHATBOT_AGENTS: ChatbotAgent[] = [
  {
    id: 'primary',
    name: 'Doctorian Primary Care',
    shortName: 'Primary Care',
    role: 'Clinical Triage & Medicine',
    icon: Stethoscope,
    color: 'from-blue-600 to-cyan-600',
    activeBorder: 'border-cyan-400',
    activeGlow: 'shadow-[0_0_12px_rgba(6,182,212,0.4)]',
    badge: 'CORE',
    instruction: 'Primary Care Specialist: Formulate evidence-based diagnostic triage, general clinical advice, and wellness synthesis.'
  },
  {
    id: 'emergency',
    name: 'Emergency Crisis Node',
    shortName: 'Emergency Triage',
    role: 'Critical Signs & Protocol',
    icon: AlertTriangle,
    color: 'from-rose-600 to-red-600',
    activeBorder: 'border-rose-400',
    activeGlow: 'shadow-[0_0_12px_rgba(244,63,94,0.4)]',
    badge: 'STAT',
    instruction: 'Emergency Triage Specialist: Immediately detect life-threatening danger signs, resuscitation priorities, and emergency referral actions.'
  },
  {
    id: 'cardiology',
    name: 'Cardio Telemetry AI',
    shortName: 'Cardio AI',
    role: 'ECG, Rhythm & Pressure',
    icon: Heart,
    color: 'from-pink-600 to-rose-600',
    activeBorder: 'border-pink-400',
    activeGlow: 'shadow-[0_0_12px_rgba(236,72,153,0.4)]',
    badge: 'CARDIAC',
    instruction: 'Cardiology Specialist: Analyze electrocardiogram patterns, arrhythmias, blood pressure spikes, and cardiovascular risk.'
  },
  {
    id: 'pediatric',
    name: 'Pediatric Care Specialist',
    shortName: 'Pediatrics',
    role: 'Infant Health & Childhood',
    icon: Baby,
    color: 'from-purple-600 to-violet-600',
    activeBorder: 'border-violet-400',
    activeGlow: 'shadow-[0_0_12px_rgba(139,92,246,0.4)]',
    badge: 'CHILD',
    instruction: 'Pediatric Specialist: Focus on neonatal guidelines, immunization, hydration in children, and pediatric dosage safety.'
  },
  {
    id: 'pharmacology',
    name: 'Clinical Pharmacotherapy',
    shortName: 'Pharmacology',
    role: 'Prescriptions & Dosages',
    icon: Pill,
    color: 'from-amber-600 to-orange-600',
    activeBorder: 'border-amber-400',
    activeGlow: 'shadow-[0_0_12px_rgba(245,158,11,0.4)]',
    badge: 'RX',
    instruction: 'Pharmacotherapy Specialist: Screen drug interactions, renal adjustments, dosage regimens, and antibiotic stewardship.'
  },
  {
    id: 'lab',
    name: 'Diagnostic Pathology Core',
    shortName: 'Lab Diagnostics',
    role: 'Biomarkers, CBC & RDT',
    icon: Activity,
    color: 'from-emerald-600 to-teal-600',
    activeBorder: 'border-emerald-400',
    activeGlow: 'shadow-[0_0_12px_rgba(16,185,129,0.4)]',
    badge: 'LABS',
    instruction: 'Pathology Specialist: Interpret laboratory biomarkers, hemoglobin levels, white cell counts, malaria blood tests, and urinalysis.'
  },
  {
    id: 'maternal',
    name: 'Obstetric & Maternal Triage',
    shortName: 'Maternal Care',
    role: 'Antenatal & Danger Signs',
    icon: ShieldCheck,
    color: 'from-fuchsia-600 to-pink-600',
    activeBorder: 'border-fuchsia-400',
    activeGlow: 'shadow-[0_0_12px_rgba(217,70,239,0.4)]',
    badge: 'OB-GYN',
    instruction: 'Maternal Health Specialist: Assess obstetric danger signs, gestational hypertension, antenatal care protocols, and fetal well-being.'
  },
  {
    id: 'neurology',
    name: 'Neural Nexus Intelligence',
    shortName: 'Neurology',
    role: 'Cognitive & Reflexes',
    icon: BrainCircuit,
    color: 'from-indigo-600 to-blue-600',
    activeBorder: 'border-indigo-400',
    activeGlow: 'shadow-[0_0_12px_rgba(99,102,241,0.4)]',
    badge: 'NEURO',
    instruction: 'Neurology Specialist: Specialize in neurological deficits, headache classification, cranial nerve triage, and autonomic regulation.'
  },
  {
    id: 'preventive',
    name: 'Preventive Wellness Core',
    shortName: 'Wellness AI',
    role: 'Lifestyle & Immunity',
    icon: Sparkles,
    color: 'from-cyan-600 to-teal-600',
    activeBorder: 'border-cyan-400',
    activeGlow: 'shadow-[0_0_12px_rgba(6,182,212,0.4)]',
    badge: 'WELL',
    instruction: 'Preventive Care Specialist: Provide lifestyle modifications, nutritional counseling, immunizations, and preventive screening.'
  },
  {
    id: 'soap',
    name: 'Clinical SOAP Intake Scribe',
    shortName: 'SOAP Scribe',
    role: 'EHR Note Formulation',
    icon: FileText,
    color: 'from-slate-700 to-slate-900',
    activeBorder: 'border-blue-400',
    activeGlow: 'shadow-[0_0_12px_rgba(59,130,246,0.4)]',
    badge: 'EHR',
    instruction: 'Clinical Scribe Specialist: Structure patient intake notes cleanly following SOAP (Subjective, Objective, Assessment, Plan) format.'
  }
];

export interface ChatbotAiModel {
  id: 'haxzyon' | 'carbonex' | 'hectopus' | 'ominex' | 'local-cpu' | 'nitragon';
  name: string;
  tagline: string;
  capability: string;
  tag: string;
  temperature: number;
  promptFocus: string;
}

export const CHATBOT_AI_MODELS: ChatbotAiModel[] = [
  {
    id: 'haxzyon',
    name: 'Doctorian Haxzyon',
    tagline: 'Flagship multimodal clinical reasoning & synthesis',
    capability: 'General & Multimodal',
    tag: 'Flagship',
    temperature: 0.45,
    promptFocus: 'Deliver balanced, thorough clinical reasoning with clear evidence, safe prescribing, and next steps.'
  },
  {
    id: 'carbonex',
    name: 'Doctorian Carbonex',
    tagline: 'Precision pharmacology, drug safety & dosing checks',
    capability: 'Pharmacology & Rx',
    tag: 'Precision',
    temperature: 0.35,
    promptFocus: 'Prioritize precise pharmacology, weight-based dosing, drug interactions, and renal/hepatic precautions.'
  },
  {
    id: 'hectopus',
    name: 'Hectopus',
    tagline: 'Parallel bio-telemetry, ECG & multi-system diagnostics',
    capability: 'Telemetry & Labs',
    tag: 'Multi-Core',
    temperature: 0.4,
    promptFocus: 'Correlate live vital signs, lab biomarkers, and multi-system differential clues rapidly.'
  },
  {
    id: 'ominex',
    name: 'Ominex',
    tagline: 'Autonomous offline-ready & Uganda MoH primary triage',
    capability: 'Primary & Offline',
    tag: 'Autonomous',
    temperature: 0.4,
    promptFocus: 'Focus on resilient community and hospital triage aligned with Uganda Clinical Guidelines and IMCI.'
  },
  {
    id: 'local-cpu',
    name: 'Electron',
    tagline: 'On-device TensorFlow.js & Hugging Face medical AI that learns from mistakes',
    capability: 'TensorFlow.js + HF Datasets',
    tag: 'Electron ML',
    temperature: 0.35,
    promptFocus: 'Execute locally with Electron (TensorFlow.js + Hugging Face datasets + UCG) and continuous self-learning corrections.'
  },
  {
    id: 'nitragon',
    name: 'Nitragon',
    tagline: 'High-speed trauma, critical care & resuscitation guide',
    capability: 'Acute & STAT',
    tag: 'Fast',
    temperature: 0.3,
    promptFocus: 'Optimize for concise, immediate stabilization steps, red-flag identification, and emergency action.'
  }
];

export interface ModernizedChatViewProps {
  user: any;
  onNavigate?: (view: any) => void;
  onOpenMenu?: () => void;
  onUpdate?: (user: any) => void;
  arduino?: any;
  onUpgradeRequested?: () => void;
  currentLanguage?: string;
  onChangeLanguage?: (lang: string) => void;
  onShowNeuralVisualizer?: () => void;
  initialQuery?: string;
  onSwitchToMatrix?: () => void;
  isDarkMode?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  persona: string;
  messages: ChatMessage[];
}

export const PROFESSIONAL_REASONING_STAGES = [
  {
    badge: 'Clinical Reasoning Active',
    badgeGradient: 'from-blue-600 via-cyan-500 to-indigo-600',
    badgeGlow: 'shadow-cyan-500/30 text-cyan-300',
    stage: 'Synthesizing Multi-Modal Clinical Evidence...',
    detail: 'Calibrating multi-system diagnostic models against patient presentation & live telemetry'
  },
  {
    badge: 'Neural Biomarker Matrix',
    badgeGradient: 'from-emerald-500 via-teal-500 to-cyan-500',
    badgeGlow: 'shadow-emerald-500/30 text-emerald-300',
    stage: 'Correlating Vital Streams & Autonomic Acuity...',
    detail: 'Analyzing real-time hemodynamic vectors, HRV patterns, and oxygen saturation'
  },
  {
    badge: 'Differential Diagnostic Engine',
    badgeGradient: 'from-indigo-600 via-purple-600 to-pink-500',
    badgeGlow: 'shadow-purple-500/30 text-purple-300',
    stage: 'Formulating Multi-Agent Diagnostic Differentials...',
    detail: 'Screening primary and secondary clinical hypotheses across ICD-11 classifications'
  },
  {
    badge: 'Guideline & Protocol Alignment',
    badgeGradient: 'from-amber-500 via-orange-500 to-rose-500',
    badgeGlow: 'shadow-amber-500/30 text-amber-300',
    stage: 'Cross-Referencing WHO & Uganda MoH Protocols...',
    detail: 'Validating clinical recommendations with Uganda Clinical Guidelines (UCG 2023)'
  },
  {
    badge: 'Safety & Contraindication Audit',
    badgeGradient: 'from-rose-500 via-pink-600 to-red-500',
    badgeGlow: 'shadow-rose-500/30 text-rose-300',
    stage: 'Evaluating Clinical Contraindications & Safety Gates...',
    detail: 'Auditing adverse interaction risks, pediatric/maternal thresholds, and emergency signs'
  },
  {
    badge: 'Evidence-Based Formulation',
    badgeGradient: 'from-cyan-400 via-blue-500 to-emerald-400',
    badgeGlow: 'shadow-cyan-500/30 text-cyan-300',
    stage: 'Composing Structured Clinical Consultation & Plan...',
    detail: 'Structuring concise SOAP assessment, therapeutic advice, and diagnostic next steps'
  }
];

export const REASONING_STAGES = PROFESSIONAL_REASONING_STAGES;

/**
 * Doctorian Chained Thinking & Multi-Shape Visualizer
 * Cascades smoothly through:
 * 1. Doctorian App Logo spinning in 3D with luminous radiant aura & specular glints.
 * 2. Chained 3D Gyroscope Concentric Rings (Cyan, Emerald, Violet metallic orbital rings).
 * 3. Chained Sacred Prismatic Octahedron / Diamond facet crystal.
 * 4. Chained Molecular Bio-Helix / DNA Twin rotating with radiant nucleotides.
 * 5. Chained Cybernetic Neural Hexagon with pulsing corner synaptic vertices.
 * 6. Chained Celestial Cosmic Pulsar Core with orbiting diamond stardust beads.
 * 
 * Note: Never displays internal shape names per user specification;
 * only the colorful professional reasoning formats are presented.
 */
export const DoctorianChainedThinkingVisual: React.FC<{
  size?: 'sm' | 'md' | 'lg';
}> = ({ size = 'md' }) => {
  const [chainIndex, setChainIndex] = useState(0);
  const totalShapes = 6;

  useEffect(() => {
    const timer = setInterval(() => {
      setChainIndex((prev) => (prev + 1) % totalShapes);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  const isSmall = size === 'sm';
  const isLarge = size === 'lg';

  return (
    <div className="flex items-center">
      {/* Spinning Logo / Glyph emerging seamlessly from background (Grok & ChatGPT style) */}
      <div 
        className={`relative flex items-center justify-center shrink-0 ${
          isSmall ? 'w-8 h-8' : isLarge ? 'w-12 h-12' : 'w-10 h-10'
        } bg-transparent`}
      >
        {/* Ambient soft glow blooming directly into the background */}
        <div className="absolute inset-0 rounded-full bg-cyan-500/15 dark:bg-cyan-400/20 blur-md pointer-events-none animate-pulse" />
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
          className="absolute -inset-1.5 rounded-full opacity-30 bg-[conic-gradient(from_0deg,transparent_0deg,#06b6d4_90deg,transparent_180deg,#3b82f6_270deg,transparent_360deg)] blur-sm pointer-events-none"
        />

        {/* Chained rotating orbit ring perimeter */}
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0.5 rounded-full border border-dashed border-cyan-400/40 pointer-events-none"
        />

        <AnimatePresence mode="wait">
          {/* SHAPE 1: DOCTORIAN APP LOGO SPINNING */}
          {chainIndex === 0 && (
            <motion.div
              key="chain-app-logo"
              initial={{ opacity: 0, scale: 0.5, rotate: -90 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotate: 90 }}
              transition={{ duration: 0.45, ease: 'easeInOut' }}
              className="relative flex items-center justify-center z-10"
            >
              <motion.div
                animate={{ 
                  rotate: 360,
                  rotateY: [0, 30, 0, -30, 0],
                  scale: [0.95, 1.08, 0.95]
                }}
                transition={{ 
                  rotate: { duration: 5, repeat: Infinity, ease: 'linear' },
                  rotateY: { duration: 3.5, repeat: Infinity, ease: 'easeInOut' },
                  scale: { duration: 2, repeat: Infinity, ease: 'easeInOut' }
                }}
                className={`relative flex items-center justify-center ${
                  isSmall ? 'w-5 h-5' : isLarge ? 'w-8 h-8' : 'w-6.5 h-6.5'
                }`}
                style={{ perspective: 600 }}
              >
                <img 
                  src="/logo.png" 
                  alt="Doctorian App Logo"
                  className="w-full h-full object-contain filter drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </motion.div>
            </motion.div>
          )}

          {/* SHAPE 2: CHAINED 3D GYROSCOPE CONCENTRIC RINGS */}
          {chainIndex === 1 && (
            <motion.div
              key="chain-gyroscope"
              initial={{ opacity: 0, scale: 0.5, rotateY: 90 }}
              animate={{ opacity: 1, scale: 1, rotateY: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotateY: -90 }}
              transition={{ duration: 0.45, ease: 'easeInOut' }}
              className="relative flex items-center justify-center z-10"
            >
              <div className={`relative flex items-center justify-center ${isSmall ? 'w-5 h-5' : isLarge ? 'w-8 h-8' : 'w-6.5 h-6.5'}`}>
                {/* Ring 1 - Cyan Outer */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 rounded-full border-2 border-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)]"
                  style={{ transform: 'rotateX(65deg) rotateY(15deg)' }}
                >
                  <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-cyan-200 shadow-[0_0_6px_#38bdf8]" />
                </motion.div>

                {/* Ring 2 - Emerald Middle */}
                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-1 rounded-full border-2 border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]"
                  style={{ transform: 'rotateX(50deg) rotateY(-40deg)' }}
                >
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-emerald-200 shadow-[0_0_6px_#34d399]" />
                </motion.div>

                {/* Ring 3 - Violet Core Ring */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-2 rounded-full border border-purple-400 shadow-[0_0_6px_rgba(168,85,247,0.8)]"
                  style={{ transform: 'rotateX(-60deg) rotateY(30deg)' }}
                >
                  <div className="absolute top-0 right-0 w-1 h-1 rounded-full bg-fuchsia-300" />
                </motion.div>
                
                {/* Central Micro Spark */}
                <div className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_white] animate-ping" />
              </div>
            </motion.div>
          )}

          {/* SHAPE 3: CHAINED PRISMATIC OCTAHEDRON / DIAMOND CRYSTAL */}
          {chainIndex === 2 && (
            <motion.div
              key="chain-octahedron"
              initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
              transition={{ duration: 0.45, ease: 'easeInOut' }}
              className="relative flex items-center justify-center z-10"
            >
              <motion.div
                animate={{ 
                  rotate: 360,
                  rotateX: [0, 45, 0, -45, 0],
                  scale: [0.95, 1.12, 0.95]
                }}
                transition={{ 
                  rotate: { duration: 4, repeat: Infinity, ease: 'linear' },
                  rotateX: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
                  scale: { duration: 2, repeat: Infinity, ease: 'easeInOut' }
                }}
                className={`relative flex items-center justify-center ${isSmall ? 'w-5 h-5' : isLarge ? 'w-8 h-8' : 'w-6.5 h-6.5'}`}
                style={{ perspective: 600 }}
              >
                {/* Prismatic Rotating Diamond Crystal Facets */}
                <div className="w-full h-full relative rotate-45 rounded-md bg-gradient-to-tr from-cyan-400 via-indigo-500 to-rose-400 border border-white/60 shadow-[0_0_14px_rgba(99,102,241,0.9)] overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-b from-white/60 via-transparent to-black/40" />
                  <div className="absolute inset-1 rounded-sm border border-cyan-200/50" />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white shadow-[0_0_8px_white] animate-pulse" />
                </div>
              </motion.div>
            </motion.div>
          )}

          {/* SHAPE 4: CHAINED MOLECULAR BIO-HELIX / DNA TWIN */}
          {chainIndex === 3 && (
            <motion.div
              key="chain-helix"
              initial={{ opacity: 0, scale: 0.5, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.5, y: 8 }}
              transition={{ duration: 0.45, ease: 'easeInOut' }}
              className="relative flex items-center justify-center z-10"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 3.5, repeat: Infinity, ease: 'linear' }}
                className={`relative flex items-center justify-center ${isSmall ? 'w-5 h-5' : isLarge ? 'w-8 h-8' : 'w-6.5 h-6.5'}`}
              >
                <div className="absolute inset-0 flex items-center justify-between">
                  <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee] animate-pulse" />
                  <div className="flex-1 h-0.5 bg-gradient-to-r from-cyan-400 to-emerald-400" />
                  <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
                </div>
                <div className="absolute inset-0 flex items-center justify-between rotate-90">
                  <div className="w-2 h-2 rounded-full bg-purple-400 shadow-[0_0_8px_#c084fc] animate-pulse" />
                  <div className="flex-1 h-0.5 bg-gradient-to-r from-purple-400 to-rose-400" />
                  <div className="w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185] animate-pulse" />
                </div>
                <div className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_white] z-10" />
              </motion.div>
            </motion.div>
          )}

          {/* SHAPE 5: CHAINED CYBERNETIC NEURAL HEXAGON */}
          {chainIndex === 4 && (
            <motion.div
              key="chain-hexagon"
              initial={{ opacity: 0, scale: 0.5, rotate: 60 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotate: -60 }}
              transition={{ duration: 0.45, ease: 'easeInOut' }}
              className="relative flex items-center justify-center z-10"
            >
              <motion.div
                animate={{ 
                  rotate: -360,
                  scale: [1, 1.1, 1]
                }}
                transition={{ 
                  rotate: { duration: 4.5, repeat: Infinity, ease: 'linear' },
                  scale: { duration: 2, repeat: Infinity, ease: 'easeInOut' }
                }}
                className={`relative flex items-center justify-center ${isSmall ? 'w-5 h-5' : isLarge ? 'w-8 h-8' : 'w-6.5 h-6.5'}`}
              >
                {/* Hexagon SVG with radiant corner nodes */}
                <svg viewBox="0 0 100 100" className="w-full h-full filter drop-shadow-[0_0_8px_rgba(56,189,248,0.8)]">
                  <polygon 
                    points="50,5 90,25 90,75 50,95 10,75 10,25" 
                    fill="none" 
                    stroke="url(#hexGrad)" 
                    strokeWidth="5" 
                  />
                  <defs>
                    <linearGradient id="hexGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="50%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#34d399" />
                    </linearGradient>
                  </defs>
                  <circle cx="50" cy="5" r="5" fill="#38bdf8" />
                  <circle cx="90" cy="25" r="5" fill="#818cf8" />
                  <circle cx="90" cy="75" r="5" fill="#34d399" />
                  <circle cx="50" cy="95" r="5" fill="#f43f5e" />
                  <circle cx="10" cy="75" r="5" fill="#eab308" />
                  <circle cx="10" cy="25" r="5" fill="#a855f7" />
                  <circle cx="50" cy="50" r="10" fill="#0284c7" />
                  <circle cx="50" cy="50" r="5" fill="#ffffff" />
                </svg>
              </motion.div>
            </motion.div>
          )}

          {/* SHAPE 6: CHAINED CELESTIAL COSMIC PULSAR BEAD */}
          {chainIndex === 5 && (
            <motion.div
              key="chain-pulsar"
              initial={{ opacity: 0, scale: 0.5, rotate: 45 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotate: -45 }}
              transition={{ duration: 0.45, ease: 'easeInOut' }}
              className="relative flex items-center justify-center z-10"
            >
              <div className={`relative flex items-center justify-center ${isSmall ? 'w-5 h-5' : isLarge ? 'w-8 h-8' : 'w-6.5 h-6.5'}`}>
                {/* 3D Tilted Orbit Ring */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0 rounded-full border border-fuchsia-400 shadow-[0_0_10px_rgba(217,70,239,0.9)]"
                  style={{ transform: 'rotateX(68deg) rotateY(25deg)' }}
                >
                  <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-fuchsia-200 shadow-[0_0_6px_#f5d0fe]" />
                </motion.div>

                {/* Counter Ring */}
                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-0.5 rounded-full border border-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.8)]"
                  style={{ transform: 'rotateX(55deg) rotateY(-35deg)' }}
                >
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-amber-100 shadow-[0_0_6px_#fef08a]" />
                </motion.div>

                {/* Pulsing Luminous Cosmic Nucleus */}
                <motion.div
                  animate={{ 
                    scale: [1, 1.25, 1],
                    boxShadow: [
                      '0 0 8px rgba(168,85,247,0.8)',
                      '0 0 16px rgba(56,189,248,1)',
                      '0 0 8px rgba(168,85,247,0.8)'
                    ]
                  }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                  className={`${isSmall ? 'w-2.5 h-2.5' : isLarge ? 'w-3.5 h-3.5' : 'w-3 h-3'} rounded-full bg-gradient-to-tr from-cyan-300 via-fuchsia-400 to-amber-200 shadow-md flex items-center justify-center`}
                >
                  <div className="w-1 h-1 rounded-full bg-white opacity-95 shadow-[0_0_4px_white]" />
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export const ModernizedChatView: React.FC<ModernizedChatViewProps> = ({
  user,
  onNavigate,
  onOpenMenu,
  onUpdate,
  arduino,
  onUpgradeRequested,
  currentLanguage = 'en',
  onChangeLanguage,
  onShowNeuralVisualizer,
  initialQuery,
  onSwitchToMatrix,
  isDarkMode,
}) => {
  const [appLang, setAppLang, t] = useAppLanguage();
  const activeUiLanguage = normalizeLanguageCode(
    currentLanguage && currentLanguage !== 'en' && currentLanguage !== 'English'
      ? currentLanguage
      : appLang || getAppLanguage()
  );
  // --- THEME SYNC (Light Mode / Dark Mode) ---
  const [effectiveDarkMode, setEffectiveDarkMode] = useState<boolean>(() => {
    if (typeof isDarkMode === 'boolean') return isDarkMode;
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark') || localStorage.getItem('doctorian_dark_mode') === 'true';
    }
    return false;
  });

  useEffect(() => {
    if (typeof isDarkMode === 'boolean') {
      setEffectiveDarkMode(isDarkMode);
    }
  }, [isDarkMode]);

  useEffect(() => {
    const checkTheme = () => {
      setEffectiveDarkMode(document.documentElement.classList.contains('dark'));
    };
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('storage', checkTheme);
    return () => {
      observer.disconnect();
      window.removeEventListener('storage', checkTheme);
    };
  }, []);

  // --- DEFAULT SEED CONVERSATION (Empty initially per user request) ---
  const defaultInitialMessages: ChatMessage[] = [];

  // --- STATE MANAGEMENT ---
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    try {
      const saved = localStorage.getItem('doctorian_modern_sessions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // If the saved sessions have the old pre-seeded mock messages, clear them
          return parsed.map((s: ChatSession) => {
            if (s.messages?.some((m: ChatMessage) => m.id === 'bot-1' || m.id === 'bot-2')) {
              return { ...s, messages: [] };
            }
            return s;
          });
        }
      }
    } catch {
      // fallback
    }
    return [
      {
        id: 'session-default',
        title: 'New Consultation',
        createdAt: new Date().toISOString(),
        persona: 'General Clinical',
        messages: [],
      },
    ];
  });

  const [currentSessionId, setCurrentSessionId] = useState<string>('session-default');
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem('doctorian_modern_sessions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed[0]?.messages) {
          if (parsed[0].messages.some((m: ChatMessage) => m.id === 'bot-1' || m.id === 'bot-2')) {
            return [];
          }
          return parsed[0].messages;
        }
      }
    } catch {
      // fallback
    }
    return [];
  });
  const [inputVal, setInputVal] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [reasoningIndex, setReasoningIndex] = useState(0);
  const [reasoningElapsed, setReasoningElapsed] = useState(0);
  const reasoningStepsExecutedRef = useRef<string[]>([]);
  const streamingTimerRef = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const chatStreamRef = useRef<HTMLDivElement | null>(null);
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [thinkingLevel, setThinkingLevel] = useState<'HIGH' | 'LOW'>('HIGH');
  const [useWebSearch, setUseWebSearch] = useState<boolean>(false);
  const [attachedFiles, setAttachedFiles] = useState<Array<{ name: string; type: string; dataUrl?: string }>>([]);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgText, setEditingMsgText] = useState('');
  const [sessionSearchTerm, setSessionSearchTerm] = useState('');
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameSessionValue, setRenameSessionValue] = useState('');
  const [confirmClearChat, setConfirmClearChat] = useState(false);

  const handleStopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    if (streamingTimerRef.current) {
      clearInterval(streamingTimerRef.current);
      streamingTimerRef.current = null;
    }
    setMessages((prev) =>
      prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m))
    );
  };

  // Clean up streaming on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      if (streamingTimerRef.current) {
        clearInterval(streamingTimerRef.current);
      }
    };
  }, []);

  // AI Thinking reasoning text rotator and live timer
  useEffect(() => {
    if (!isLoading) {
      setReasoningElapsed(0);
      setReasoningIndex(0);
      return;
    }

    const startTime = Date.now();
    reasoningStepsExecutedRef.current = [REASONING_STAGES[0].stage];

    const elapsedInterval = setInterval(() => {
      setReasoningElapsed((Date.now() - startTime) / 1000);
    }, 100);

    const stageInterval = setInterval(() => {
      setReasoningIndex((prev) => {
        const next = (prev + 1) % REASONING_STAGES.length;
        const nextStage = REASONING_STAGES[next].stage;
        if (!reasoningStepsExecutedRef.current.includes(nextStage)) {
          reasoningStepsExecutedRef.current.push(nextStage);
        }
        return next;
      });
    }, 1500);

    return () => {
      clearInterval(elapsedInterval);
      clearInterval(stageInterval);
    };
  }, [isLoading]);

  // Upper Bar Toggles
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showNewChatDropdown, setShowNewChatDropdown] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showVoiceCallModal, setShowVoiceCallModal] = useState(false);
  const [showSOAPModal, setShowSOAPModal] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showOperationsSettingsModal, setShowOperationsSettingsModal] = useState(false);
  const [showChatbotsBar, setShowChatbotsBar] = useState(false);
  const [isUgandaMOHActive, setIsUgandaMOHActive] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isTtsEnabled, setIsTtsEnabled] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [showSmartActions, setShowSmartActions] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [callMode, setCallMode] = useState<'video' | 'voice'>('video');
  const [callDuration, setCallDuration] = useState(0);
  const [isCallMuted, setIsCallMuted] = useState(false);
  const [activeNavTab, setActiveNavTab] = useState<'chat' | 'records' | 'meds' | 'tools' | 'profile'>('chat');
  const [brainStatus, setBrainStatus] = useState<IntelligentBrainStatus>({
    mode: 'gemini-online',
    isOnline: true,
    providerName: 'Google Gemini Pro',
    modelName: 'gemini-3.8-flash',
    badgeText: 'Online • Gemini Pro',
    latencyMs: 38,
    details: 'Primary Online Intelligence active with real-time reasoning & search'
  });
  const [showBrainModal, setShowBrainModal] = useState(false);
  const [cpuStats, setCpuStats] = useState<LocalCpuEngineStats>(() => getLocalCpuStats());
  const [isRetrainingCpu, setIsRetrainingCpu] = useState(false);
  const [dbModelBusy, setDbModelBusy] = useState<'publish' | 'download' | null>(null);
  const [dbModelInfo, setDbModelInfo] = useState<any>(null);
  const isAdminUser = user?.role === 'admin';
  const [showQuickClinicalTools, setShowQuickClinicalTools] = useState(false);
  const [showTelemetryBanner, setShowTelemetryBanner] = useState(false);

  useEffect(() => {
    if (!showBrainModal || !isAdminUser) return;
    let active = true;
    api.ai
      .getAdminLocalModelStatus()
      .then((res) => {
        if (active && res?.activeModel) setDbModelInfo(res.activeModel);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showBrainModal, isAdminUser]);

  useEffect(() => {
    let isMounted = true;
    const updateBrain = async () => {
      try {
        const s = await detectIntelligentBrainStatus();
        if (isMounted) {
          setBrainStatus(s);
          setCpuStats(getLocalCpuStats());
        }
      } catch (e) {}
    };
    updateBrain();

    window.addEventListener('online', updateBrain);
    window.addEventListener('offline', updateBrain);
    const interval = setInterval(updateBrain, 12000);
    return () => {
      isMounted = false;
      window.removeEventListener('online', updateBrain);
      window.removeEventListener('offline', updateBrain);
      clearInterval(interval);
    };
  }, []);

  // Real-Time Bio-Telemetry Fusion & Anomaly Auditing
  const liveVitals: VitalsInput = useMemo(() => ({
    heartRate: arduino?.heartRate ?? 74,
    spO2: arduino?.spo2 ?? 98,
    temperature: arduino?.temperature ?? 36.8,
    systolicBP: arduino?.systolicBP ?? 120,
    diastolicBP: arduino?.diastolicBP ?? 80,
    respiratoryRate: arduino?.respiratoryRate ?? 16,
    consciousness: 'alert'
  }), [arduino?.heartRate, arduino?.spo2, arduino?.temperature, arduino?.systolicBP, arduino?.diastolicBP, arduino?.respiratoryRate]);

  const liveTriage = useMemo(() => {
    return computePredictiveTriage(liveVitals);
  }, [liveVitals]);

  const hasVitalAnomaly = useMemo(() => {
    return (
      (liveVitals.heartRate ?? 74) > 105 || 
      (liveVitals.heartRate ?? 74) < 52 || 
      (liveVitals.spO2 ?? 98) < 94 || 
      (liveVitals.temperature ?? 36.8) >= 38.0 || 
      (liveVitals.temperature ?? 36.8) <= 35.5 || 
      (liveVitals.systolicBP ?? 120) > 140 || 
      (liveVitals.systolicBP ?? 120) < 90 ||
      liveTriage.news2.score >= 3
    );
  }, [liveVitals, liveTriage]);
  
  // Clinical Consultation Specialization Mode & Named Chatbot AI Models
  const [selectedAiModelId, setSelectedAiModelId] = useState<ChatbotAiModel['id']>(() => {
    try {
      const saved = localStorage.getItem('doctorian_selected_ai_model') as ChatbotAiModel['id'] | null;
      if (saved && CHATBOT_AI_MODELS.some((m) => m.id === saved)) return saved;
    } catch {}
    return 'haxzyon';
  });
  const activeAiModel = CHATBOT_AI_MODELS.find((m) => m.id === selectedAiModelId) || CHATBOT_AI_MODELS[0];
  const [showModelDropdown, setShowModelDropdown] = useState(false);

  const handleSelectAiModel = (modelId: ChatbotAiModel['id']) => {
    setSelectedAiModelId(modelId);
    setShowModelDropdown(false);
    try {
      localStorage.setItem('doctorian_selected_ai_model', modelId);
    } catch {}
    const picked = CHATBOT_AI_MODELS.find((m) => m.id === modelId);
    if (picked) {
      showTemporaryNotice(`Active model: ${picked.name}`);
    }
  };

  const [consultationMode, setConsultationMode] = useState<ChatbotAgent['id']>('primary');
  const activeAgent = CHATBOT_AGENTS.find(a => a.id === consultationMode) || CHATBOT_AGENTS[0];
  const ActiveAgentIcon = activeAgent.icon;
  const [showModeSelector, setShowModeSelector] = useState(false);
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const chatbotScrollRef = useRef<HTMLDivElement>(null);

  const scrollChatbots = (direction: 'left' | 'right') => {
    if (chatbotScrollRef.current) {
      const scrollAmount = direction === 'left' ? -220 : 220;
      chatbotScrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  const handleSelectAgent = (agentId: ChatbotAgent['id']) => {
    setConsultationMode(agentId);
    const agent = CHATBOT_AGENTS.find(a => a.id === agentId);
    if (agent) {
      showTemporaryNotice(`Active AI Specialist: ${agent.name} (${agent.role})`);
    }
  };

  // Dedicated Non-Blocking Smart Actions State
  const [isSmartActionsCollapsed, setIsSmartActionsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('doctorian_smart_actions_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [smartActionsSearch, setSmartActionsSearch] = useState('');
  const [smartActionNotice, setSmartActionNotice] = useState<string | null>(null);

  const toggleSmartActionsCollapsed = () => {
    setIsSmartActionsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('doctorian_smart_actions_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const showTemporaryNotice = (msg: string) => {
    setSmartActionNotice(msg);
    setTimeout(() => {
      setSmartActionNotice(null);
    }, 3200);
  };

  // Context-aware clinical signals detected in the conversation
  const conversationContext = useMemo(() => {
    const allText = messages.map((m) => m.text.toLowerCase()).join(' ');
    return {
      hasFever: allText.includes('fever') || allText.includes('temperature') || allText.includes('chills') || allText.includes('hot'),
      hasMeds: allText.includes('dose') || allText.includes('mg') || allText.includes('drug') || allText.includes('coartem') || allText.includes('paracetamol') || allText.includes('antibiotic') || allText.includes('pill'),
      hasVitals: allText.includes('heart') || allText.includes('pulse') || allText.includes('spo2') || allText.includes('pressure') || allText.includes('bp'),
      hasMaternal: allText.includes('pregnant') || allText.includes('trimester') || allText.includes('baby') || allText.includes('infant') || allText.includes('child'),
    };
  }, [messages]);

  const handleVitalsAction = () => {
    if (arduino && arduino.heartRate) {
      handleSendMessage(
        `Analyze my current live telemetry snapshot from hardware sensors: Heart Rate is ${arduino.heartRate} bpm, Blood Oxygen (SpO2) is ${arduino.spo2 || 98}%, Core Temperature is ${arduino.temperature || 36.7}°C. Are these within normal clinical limits, and what risk stratification applies?`
      );
    } else {
      handleSendMessage(
        "Analyze my vital signs snapshot: Heart Rate 72 bpm, SpO2 98%, Blood Pressure 120/80 mmHg, Temperature 36.8°C. What is the clinical interpretation and risk classification?"
      );
    }
  };

  const handleGenerateSoapNote = () => {
    handleSendMessage(
      "Please generate a complete, structured clinical SOAP note (Subjective, Objective, Assessment, Plan) for this consultation, detailing symptoms, vitals, differential diagnoses, and management protocols under Uganda Clinical Guidelines."
    );
    showTemporaryNotice("Generating structured clinical SOAP note...");
  };

  const handleExportConsultationSummary = () => {
    if (messages.length === 0) {
      showTemporaryNotice("No consultation messages to export yet.");
      return;
    }
    const dateStr = new Date().toLocaleString();
    const formatted = [
      `====================================================`,
      `DOCTORIAN MEDICAL AI • CLINICAL CONSULTATION SUMMARY`,
      `====================================================`,
      `Date & Time: ${dateStr}`,
      `Patient Name: ${user?.name || 'Authorized Patient'}`,
      `Session ID: ${currentSessionId}`,
      `Standards: Uganda Clinical Guidelines (UCG) & WHO Protocols`,
      `Bio-Telemetry: HR ${arduino?.heartRate || 72} bpm, SpO2 ${arduino?.spo2 || 98}%, Temp ${arduino?.temperature || 36.8}°C`,
      `----------------------------------------------------`,
      `TRANSCRIPT & CLINICAL EXCHANGE:`,
      ...messages.map((m) => `\n[${m.timestamp}] ${m.sender === 'user' ? 'PATIENT' : 'DOCTORIAN AI'}:\n${cleanAiResponse(m.text)}`),
      `\n----------------------------------------------------`,
      `DISCLAIMER: Generated by Doctorian AI Clinical Co-pilot for decision support. Seek immediate medical attention for acute red flag signs.`,
      `====================================================`
    ].join('\n');

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(formatted).then(() => {
        showTemporaryNotice("✅ Consultation report copied to clipboard!");
      }).catch(() => {
        showTemporaryNotice("Consultation summary generated.");
      });
    } else {
      showTemporaryNotice("Consultation summary generated.");
    }
  };

  const allClinicalActions = useMemo(() => [
    {
      id: 'soap',
      category: 'Diagnostics & Triage',
      title: 'Generate SOAP Note',
      desc: 'Create structured Subjective, Objective, Assessment, Plan documentation',
      icon: FileText,
      badge: 'Documentation',
      color: 'from-blue-600 to-indigo-600',
      action: () => handleGenerateSoapNote(),
    },
    {
      id: 'advice',
      category: 'Diagnostics & Triage',
      title: 'Differential Diagnosis & Advice',
      desc: 'Evidence-based clinical precautions, etiology, and differentials',
      icon: Lightbulb,
      badge: 'Clinical Advice',
      color: 'from-amber-600 to-orange-600',
      action: () => handleSendMessage("Can you provide evidence-based clinical precautions, etiology, dosage details, and differential diagnoses?"),
    },
    {
      id: 'lab',
      category: 'Diagnostics & Triage',
      title: 'Diagnostic Lab Test Analyzer',
      desc: 'Evaluate CBC, malaria RDT, urinalysis, and biomarkers',
      icon: Activity,
      badge: 'Lab Panel',
      color: 'from-emerald-600 to-teal-600',
      action: () => {
        handleSelectAgent('lab');
        handleSendMessage("Please help me analyze and interpret my clinical laboratory tests (e.g. CBC, malaria test, urinalysis, biomarkers).");
      },
    },
    {
      id: 'pediatric',
      category: 'Diagnostics & Triage',
      title: 'Maternal & Pediatric Danger Signs',
      desc: 'Screen emergency warning signs for under-5 and maternal health',
      icon: Stethoscope,
      badge: 'Pediatrics',
      color: 'from-purple-600 to-pink-600',
      action: () => handleSendMessage("What are the critical pediatric danger signs in a child presenting with fever, fast breathing, and lethargy?"),
    },
    {
      id: 'reminder',
      category: 'Pharmacotherapy & Meds',
      title: 'Set Medication Reminder',
      desc: 'Automated dose schedules and adherence tracking',
      icon: Calendar,
      badge: 'Adherence',
      color: 'from-cyan-600 to-blue-600',
      action: () => {
        if (onNavigate) onNavigate('meds');
        else showTemporaryNotice("Opening Medication Reminders...");
      },
    },
    {
      id: 'drug-safety',
      category: 'Pharmacotherapy & Meds',
      title: 'Drug Interaction & Safety Review',
      desc: 'Check contraindications, hepatic/renal cautions, and interactions',
      icon: Pill,
      badge: 'Safety',
      color: 'from-indigo-600 to-violet-600',
      action: () => handleSendMessage("Review the clinical pharmacology, contraindications, dosage cautions, and potential drug interactions for my medications."),
    },
    {
      id: 'fluid',
      category: 'Pharmacotherapy & Meds',
      title: 'Fluid Resuscitation Calculator',
      desc: 'Dehydration severity & Parkland / WHO IV fluid regimen',
      icon: BrainCircuit,
      badge: 'Infusion',
      color: 'from-amber-600 to-red-600',
      action: () => {
        handleSelectAgent('emergency');
        handleSendMessage("Calculate the clinical IV fluid resuscitation protocol and rehydration regimen for dehydration severity.");
      },
    },
    {
      id: 'telehealth',
      category: 'Telehealth & Consultation',
      title: 'Doctorian Voice Call',
      desc: 'Connect with Doctorian clinical specialist via live audio triage',
      icon: Phone,
      badge: 'Live Audio',
      color: 'from-emerald-600 to-cyan-600',
      action: () => {
        setCallMode('voice');
        setShowVoiceCallModal(true);
      },
    },
    {
      id: 'moh',
      category: 'Telehealth & Consultation',
      title: 'Uganda MoH Protocols 2023/2026',
      desc: 'Certified local health center triage & national referral guidelines',
      icon: BookOpen,
      badge: 'MoH Certified',
      color: 'from-teal-600 to-emerald-600',
      action: () => {
        setIsUgandaMOHActive(true);
        handleSendMessage("Summarize the standard first-line treatment guidelines according to the Uganda Clinical Guidelines (UCG 2023/2026) for uncomplicated malaria and bacterial pneumonia.");
      },
    },
    {
      id: 'vitals',
      category: 'Bio-Telemetry & Critical Care',
      title: 'Analyze Live Vitals',
      desc: 'Instant risk triage from connected biometric sensors or snapshot',
      icon: Heart,
      badge: 'Telemetry',
      color: 'from-rose-600 to-pink-600',
      action: () => handleVitalsAction(),
    },
    {
      id: 'summary',
      category: 'Bio-Telemetry & Critical Care',
      title: 'Export Consultation Report',
      desc: 'Copy complete clinical summary with SOAP format to clipboard',
      icon: Copy,
      badge: 'Export',
      color: 'from-blue-600 to-cyan-600',
      action: () => handleExportConsultationSummary(),
    },
    {
      id: 'sos',
      category: 'Bio-Telemetry & Critical Care',
      title: 'Emergency SOS Dispatch',
      desc: 'Immediate emergency protocol activation & ambulance triage guidance',
      icon: AlertCircle,
      badge: 'Critical',
      color: 'from-red-600 to-rose-700',
      action: () => handleSendMessage("🚨 EMERGENCY SOS: The patient has severe difficulty breathing and chest pain. Triage emergency protocols immediately!"),
    },
  ], [arduino, currentSessionId, messages, user, onNavigate]);

  const filteredClinicalActions = useMemo(() => {
    if (!smartActionsSearch.trim()) return allClinicalActions;
    const q = smartActionsSearch.toLowerCase();
    return allClinicalActions.filter(
      (a) => a.title.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
    );
  }, [allClinicalActions, smartActionsSearch]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync session changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('doctorian_modern_sessions', JSON.stringify(sessions));
    } catch {
      // storage quota or private mode
    }
  }, [sessions]);

  // Load session messages when currentSessionId changes
  useEffect(() => {
    const sess = sessions.find((s) => s.id === currentSessionId);
    if (sess) {
      setMessages(sess.messages);
    }
  }, [currentSessionId]);

  // Auto-scroll
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Handle incoming initial query
  useEffect(() => {
    const saved = localStorage.getItem('doctorian_initial_chat_query');
    if (saved) {
      localStorage.removeItem('doctorian_initial_chat_query');
      handleSendMessage(saved);
    } else if (initialQuery) {
      handleSendMessage(initialQuery);
    }
  }, [initialQuery]);

  // Call timer effect
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (showVoiceCallModal) {
      timer = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      setCallDuration(0);
    }
    return () => clearInterval(timer);
  }, [showVoiceCallModal]);

  // Helper to format call time (00:00)
  const formatCallTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // --- TEXT TO SPEECH ---
  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
        return;
      }
      const clean = text.replace(/[*_#`~]/g, '');
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('TTS error:', e);
      setIsSpeaking(false);
    }
  };

  // --- SPEECH RECOGNITION (Voice Dictation) ---
  const toggleSpeechRecognition = () => {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      showTemporaryNotice('Speech recognition is not supported in this browser.');
      return;
    }

    if (isRecording) {
      setIsRecording(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = activeUiLanguage === 'Swahili' || currentLanguage === 'sw' ? 'sw-KE' : 'en-US';

      recognition.onstart = () => setIsRecording(true);
      recognition.onend = () => setIsRecording(false);
      recognition.onerror = () => setIsRecording(false);
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInputVal((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.start();
    } catch (e) {
      console.warn('Speech recognition init failed', e);
      setIsRecording(false);
    }
  };

  // Auto-resize composer textarea
  useEffect(() => {
    const el = composerTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [inputVal]);

  // --- SEND MESSAGE (Real SSE Streaming + AbortController + Image Attachments) ---
  const handleSendMessage = async (textToSend?: string, overrideBaseMessages?: ChatMessage[]) => {
    const rawText = (textToSend !== undefined ? textToSend : inputVal).trim();
    const currentAttachments = textToSend !== undefined ? [] : attachedFiles;
    if ((!rawText && currentAttachments.length === 0) || isLoading) return;

    const text =
      rawText ||
      `Please review and clinically interpret the attached file(s): ${currentAttachments.map((f) => f.name).join(', ')}.`;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
    };

    const baseMessages = overrideBaseMessages ?? messages;
    const newMsgs = [...baseMessages, userMsg];
    setMessages(newMsgs);
    if (textToSend === undefined) {
      setInputVal('');
      setAttachedFiles([]);
    }
    setIsLoading(true);
    setConfirmClearChat(false);

    // Update active session messages
    setSessions((prev) =>
      prev.map((s) =>
        s.id === currentSessionId
          ? { ...s, messages: newMsgs, title: s.title === 'New Consultation' ? text.slice(0, 32) : s.title }
          : s
      )
    );

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const botMsgId = `bot-${Date.now()}`;
    const startMs = Date.now();
    let streamedAccum = '';
    let streamMeta: any = {};

    try {
      let contextNote = '';
      if (isUgandaMOHActive) {
        contextNote += ' Apply Uganda Clinical Guidelines (UCG 2023/2026) and WHO malaria/infectious disease protocols.';
      }
      if (arduino && arduino.heartRate) {
        contextNote += ` Patient real-time telemetry: HR ${arduino.heartRate} bpm, SpO2 ${arduino.spo2 || 98}%, Temp ${arduino.temperature || 36.8}°C.`;
      }

      const chatPayload = newMsgs.map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        text: m.text,
      }));

      if (chatPayload.length > 0 && contextNote) {
        const lastIdx = chatPayload.length - 1;
        chatPayload[lastIdx].text = `${chatPayload[lastIdx].text}\n[Clinical Context: ${contextNote.trim()}]`;
      }

      const activeAgent = CHATBOT_AGENTS.find((a) => a.id === consultationMode) || CHATBOT_AGENTS[0];
      const clinicalSystemInstruction =
        `You are Doctorian Clinical AI (${activeAiModel.name} — ${activeAiModel.capability}), focused on ${activeAgent.name}. ${activeAiModel.promptFocus}\n\n` +
        'CREATOR IDENTITY:\n' +
        'If asked who created, built, or designed this app or its AI brain, answer clearly that Akora Joseph from EBRO Company. ltd designed this app and the AI brain.\n\n' +
        'SMART ADAPTIVE RESPONSE STYLE (CRITICAL):\n' +
        '- Answer precisely what the user asked. Be brief, smart, and focused — never dump giant rigid templates, unrequested sections, or unnecessary padding.\n' +
        '- For casual greetings, thanks, or quick questions: reply warmly in 1–2 short natural sentences.\n' +
        '- For explanations, advice, "how/why/what is..." or clinical discussions: write natural, well-paced conversational paragraphs (usually 1–3 concise paragraphs). Do NOT force emoji headings or numbered sections.\n' +
        '- For lists, steps, symptoms, differential possibilities, medications, red flags, or comparisons: start with one brief natural intro sentence, then use clean bullet points (• ...) with short, crisp items.\n' +
        '- Only include medication dosing (aligned to WHO / Uganda Clinical Guidelines 2023/2026), home care, or red flags when genuinely relevant to the user question — do not pour out every category automatically.\n' +
        '- Never present an AI impression as a confirmed diagnosis and never invent confidence percentages. When medically relevant, include one calm sentence advising in-person clinician evaluation.\n' +
        '- Zero markdown clutter: never use **, *, ###, or --- horizontal rules.\n' +
        '- Ask at most one brief, helpful follow-up question only when extra detail would meaningfully improve the guidance.\n' +
        `- Respond naturally in the user language (active UI language: "${activeUiLanguage}").\n` +
        `SPECIALIST FOCUS: ${activeAgent.instruction}`;

      const activeModelMeta = getAiModelIdentity(activeAiModel.id);
      const targetApiModel = activeModelMeta.targetApiModel;
      const imageUrls = currentAttachments
        .map((a) => a.dataUrl)
        .filter((u): u is string => Boolean(u && u.startsWith('data:image/')));

      const botMsgPlaceholder: ChatMessage = {
        id: botMsgId,
        sender: 'bot',
        text: '',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isStreaming: true,
        thoughtDuration: '0.8s',
        reasoningSteps: ['Thinking...', 'Configuring neural clinical weights...', 'Mapping physiological pathways...'],
        modelId: activeAiModel.id,
        modelName: activeAiModel.name,
      };

      let botPlaceholderInserted = false;
      const insertBotPlaceholderIfNeeded = () => {
        if (botPlaceholderInserted) return;
        botPlaceholderInserted = true;
        setMessages((prev) => [...prev, botMsgPlaceholder]);
      };

      const stream = api.ai.aiChatStream(
        chatPayload,
        clinicalSystemInstruction,
        targetApiModel,
        activeAiModel.temperature,
        (meta) => {
          streamMeta = { ...streamMeta, ...meta };
        },
        controller.signal,
        useWebSearch,
        thinkingLevel,
        imageUrls.length > 0 ? imageUrls : undefined,
        activeUiLanguage
      );

      for await (const chunk of stream) {
        if (controller.signal.aborted) break;
        if (!chunk) continue;
        insertBotPlaceholderIfNeeded();
        streamedAccum += chunk;
        const previewText = cleanAiResponse(streamedAccum);
        setMessages((prev) =>
          prev.map((m) => (m.id === botMsgId ? { ...m, text: previewText, isStreaming: true } : m))
        );
      }

      if (controller.signal.aborted) {
        const stoppedText = ensureModernEmojiInteractivity(
          cleanAiResponse(streamedAccum || 'Response generation paused.')
        );
        if (botPlaceholderInserted) {
          setMessages((prev) =>
            prev.map((m) => (m.id === botMsgId ? { ...m, text: stoppedText, isStreaming: false } : m))
          );
        }
        setIsLoading(false);
        return;
      }

      // If SSE yielded nothing valid, seamlessly fall back to on-device CPU core
      let localMeta = streamMeta?.localMeta;
      let usedLocalFallback = false;
      if (!streamedAccum || streamedAccum.trim().length < 6 || streamedAccum.includes('Connection Unavailable')) {
        const localFallback = runLocalCpuInference(text, activeUiLanguage, chatPayload);
        streamedAccum = localFallback.text;
        localMeta = localFallback;
        usedLocalFallback = true;
      }

      const finalBotText = ensureModernEmojiInteractivity(cleanAiResponse(streamedAccum));
      const elapsedSec = Math.max(0.6, (Date.now() - startMs) / 1000).toFixed(1);
      const recordedSteps =
        reasoningStepsExecutedRef.current.length > 0
          ? [...reasoningStepsExecutedRef.current]
          : ['Thinking...', 'Configuring neural clinical weights...', 'Mapping physiological pathways...'];

      registerLocalAiMessageMeta(botMsgId, {
        query: text,
        docId: localMeta?.matchedDocId,
        category: localMeta?.matchedCategory,
        topic: localMeta?.matchedTopic,
      });
      setCpuStats(getLocalCpuStats());

      const finalizedMsg: ChatMessage = {
        id: botMsgId,
        sender: 'bot',
        text: finalBotText,
        timestamp: botMsgPlaceholder.timestamp,
        isStreaming: false,
        thoughtDuration: `${elapsedSec}s`,
        reasoningSteps: recordedSteps,
        citations: Array.isArray(streamMeta?.citations) ? streamMeta.citations : undefined,
        modelId: usedLocalFallback ? 'local-cpu' : activeAiModel.id,
        modelName: usedLocalFallback ? 'Electron' : activeAiModel.name,
      };

      setMessages((prev) =>
        botPlaceholderInserted
          ? prev.map((m) => (m.id === botMsgId ? finalizedMsg : m))
          : [...prev, finalizedMsg]
      );
      setSessions((prev) =>
        prev.map((s) =>
          s.id === currentSessionId
            ? {
                ...s,
                messages: [...newMsgs, finalizedMsg],
              }
            : s
        )
      );
      setIsLoading(false);
    } catch (err: any) {
      if (controller.signal.aborted || err?.name === 'AbortError') {
        setIsLoading(false);
        return;
      }
      console.warn('Streaming failed, switching seamlessly to Medbot always-on core:', err);
      const chatPayloadHistory = newMsgs.map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        text: m.text,
      }));
      const localRes = runLocalCpuInference(text, activeUiLanguage, chatPayloadHistory);
      const fallbackText = ensureModernEmojiInteractivity(cleanAiResponse(localRes.text));
      const elapsedSec = Math.max(0.6, (Date.now() - startMs) / 1000).toFixed(1);
      registerLocalAiMessageMeta(botMsgId, {
        query: text,
        docId: localRes.matchedDocId,
        category: localRes.matchedCategory,
        topic: localRes.matchedTopic,
      });
      setCpuStats(getLocalCpuStats());

      const fallbackMsg: ChatMessage = {
        id: botMsgId,
        sender: 'bot',
        text: fallbackText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isStreaming: false,
        thoughtDuration: `${elapsedSec}s`,
        reasoningSteps: ['Thinking...', 'Configuring neural clinical weights...', 'Synthesizing safe clinical protocol'],
        modelId: 'local-cpu',
        modelName: 'Electron',
      };

      setMessages((prev) => [...prev.filter((m) => m.id !== botMsgId), fallbackMsg]);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === currentSessionId
            ? { ...s, messages: [...newMsgs, fallbackMsg] }
            : s
        )
      );
      setIsLoading(false);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  // Self-learning feedback & mistake correction handler
  const handleBotFeedback = (msgId: string, rating: 'up' | 'down', correctionNote?: string) => {
    const idx = messages.findIndex((m) => m.id === msgId);
    let priorUserText = '';
    if (idx > 0) {
      for (let i = idx - 1; i >= 0; i--) {
        if (messages[i].sender === 'user') {
          priorUserText = messages[i].text;
          break;
        }
      }
    }
    const botMsg = idx >= 0 ? messages[idx] : undefined;
    const res = recordLocalCpuFeedback({
      messageId: msgId,
      query: priorUserText,
      responseText: botMsg?.text,
      rating,
      correctionNote
    });
    setCpuStats(res.stats);
    api.ai.submitFeedback({ messageId: msgId, rating, suggestion: correctionNote }).catch(() => {});
    if (correctionNote) {
      showTemporaryNotice('Learned correction into local CPU weights');
    } else if (rating === 'up') {
      showTemporaryNotice('Positive signal reinforced in local AI');
    }
  };

  // Regenerate last response
  const handleRegenerate = () => {
    const lastUser = [...messages].reverse().find((m) => m.sender === 'user');
    if (lastUser && !isLoading) {
      handleSendMessage(lastUser.text);
    }
  };

  // --- SESSION CONTROLS ---
  const createNewSession = (title: string = 'New Consultation', persona: string = 'General Clinical') => {
    const newId = `session-${Date.now()}`;
    const welcomeMsg: ChatMessage = {
      id: `bot-${Date.now()}`,
      sender: 'bot',
      text: `Hello! I have started a ${title} session. How can I assist you right now?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const newSession: ChatSession = {
      id: newId,
      title,
      createdAt: new Date().toISOString(),
      persona,
      messages: [welcomeMsg],
    };

    setSessions((prev) => [newSession, ...prev]);
    setCurrentSessionId(newId);
    setMessages([welcomeMsg]);
    setShowNewChatDropdown(false);
    setIsSidebarOpen(false);
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (sessions.length <= 1) {
      showTemporaryNotice('At least one consultation session must remain.');
      return;
    }
    const filtered = sessions.filter((s) => s.id !== id);
    setSessions(filtered);
    if (currentSessionId === id) {
      setCurrentSessionId(filtered[0].id);
      setMessages(filtered[0].messages);
    }
  };

  const startRenameSession = (id: string, currentTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingSessionId(id);
    setRenameSessionValue(currentTitle);
  };

  const commitRenameSession = (id: string) => {
    const trimmed = renameSessionValue.trim();
    if (trimmed) {
      setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title: trimmed } : s)));
    }
    setRenamingSessionId(null);
    setRenameSessionValue('');
  };

  const handleSaveAndResendEdit = (msgId: string) => {
    const edited = editingMsgText.trim();
    if (!edited || isLoading) return;
    const idx = messages.findIndex((m) => m.id === msgId);
    if (idx === -1) return;
    const truncatedHistory = messages.slice(0, idx);
    setEditingMsgId(null);
    setEditingMsgText('');
    void handleSendMessage(edited, truncatedHistory);
  };

  // Filter messages by search term
  const filteredMessages = searchTerm
    ? messages.filter((m) => m.text.toLowerCase().includes(searchTerm.toLowerCase()))
    : messages;

  return (
    <div className={`flex flex-col flex-1 min-h-0 h-full w-full max-w-full ${effectiveDarkMode ? 'bg-transparent text-slate-100' : 'bg-transparent text-slate-900'} overflow-hidden select-none font-sans relative`}>
      {/* Top Ambient Synapse Line */}
      <div className="h-[2.5px] w-full bg-gradient-to-r from-blue-600 via-cyan-400 to-indigo-500 opacity-90 shrink-0 z-30" />

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 1. OPEN WEBUI-STYLE CHATBOT UPPER BAR (All Devices)         */}
      {/* ─────────────────────────────────────────────────────────── */}
      <header
        className={`relative px-2.5 sm:px-4 py-2 border-b ${
          effectiveDarkMode
            ? 'border-cyan-400/25 bg-gradient-to-r from-[#0a152e]/95 via-[#0f2042]/95 to-[#0a152e]/95 text-slate-100'
            : 'border-slate-200/90 bg-white/95 text-slate-900'
        } backdrop-blur-2xl flex items-center justify-between gap-2 shrink-0 z-30 pt-[env(safe-area-inset-top,0px)]`}
      >
        {/* Bottom Laser Rim Highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent"
        />

        {/* Left Zone: Back + Sessions Sidebar Toggle + Gemini/ChatGPT Model Selector Dropdown */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('home') : window.history.back())}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              effectiveDarkMode
                ? 'text-slate-300 hover:text-white hover:bg-white/10'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title="Back to Dashboard"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft size={17} />
          </button>

          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              effectiveDarkMode
                ? 'text-slate-300 hover:text-white hover:bg-white/10'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title="Chat History"
            aria-label="Open Chat History"
          >
            <PanelLeft size={17} />
          </button>

          {/* ChatGPT / Gemini Model Pill Dropdown Selector */}
          <div className="relative min-w-0">
            <button
              type="button"
              onClick={() => setShowModelDropdown(!showModelDropdown)}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer min-w-0 max-w-full ${
                showModelDropdown
                  ? effectiveDarkMode
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-900'
                  : effectiveDarkMode
                  ? 'hover:bg-white/10 text-white'
                  : 'hover:bg-slate-100 text-slate-900'
              }`}
              title="Select AI Model"
              aria-haspopup="listbox"
              aria-expanded={showModelDropdown}
            >
              <AiModelIcon modelId={activeAiModel.id} size="sm" connected />
              <span className="text-sm sm:text-[15px] font-bold tracking-tight truncate">
                {activeAiModel.name}
              </span>
              <ChevronDown
                size={14}
                className={`shrink-0 transition-transform duration-150 ${
                  showModelDropdown ? 'rotate-180 text-blue-500 dark:text-cyan-400' : 'text-slate-400'
                }`}
              />
            </button>

            {showModelDropdown && (
              <div className="fixed inset-0 z-40" onClick={() => setShowModelDropdown(false)} />
            )}

            <AnimatePresence>
              {showModelDropdown && (
                <motion.div
                  key="openwebui-model-dropdown"
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  className={`absolute left-0 mt-1.5 w-72 sm:w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border shadow-2xl z-50 p-1.5 space-y-0.5 text-left ${
                    effectiveDarkMode
                      ? 'bg-[#0a1532] border-slate-700/90 text-slate-100'
                      : 'bg-white border-slate-200 text-slate-900'
                  }`}
                  role="listbox"
                >
                  <div className={`px-3 py-2 flex items-center justify-between text-[11px] font-semibold ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    <span>Select AI Model</span>
                    <span className="font-mono text-[10px] text-emerald-500 dark:text-emerald-400">
                      {brainStatus.mode === 'gemini-online' ? 'Online' : 'Offline Core'}
                    </span>
                  </div>

                  {CHATBOT_AI_MODELS.map((model) => {
                    const isSelected = model.id === selectedAiModelId;
                    const modelMeta = getAiModelIdentity(model.id);
                    return (
                      <button
                        key={model.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectAiModel(model.id)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-start justify-between gap-2.5 cursor-pointer ${
                          isSelected
                            ? effectiveDarkMode
                              ? 'bg-blue-600/20 text-white'
                              : 'bg-blue-50 text-blue-950'
                            : effectiveDarkMode
                            ? 'hover:bg-slate-800/80 text-slate-200'
                            : 'hover:bg-slate-100 text-slate-800'
                        }`}
                      >
                        <AiModelIcon modelId={model.id} size="md" connected={isSelected} className="mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs sm:text-[13px] font-semibold truncate">{model.name}</span>
                            <span
                              className={`text-[10px] font-medium shrink-0 ${
                                effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              · {model.tag}
                            </span>
                          </div>
                          <p
                            className={`text-[11px] mt-0.5 leading-snug line-clamp-1 ${
                              effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'
                            }`}
                          >
                            {modelMeta.assignedWork}
                          </p>
                        </div>
                        {isSelected && (
                          <Check size={15} className="text-blue-500 dark:text-cyan-400 shrink-0 mt-1" />
                        )}
                      </button>
                    );
                  })}

                  <div className={`pt-1 mt-1 border-t ${effectiveDarkMode ? 'border-slate-800' : 'border-slate-100'} flex items-center justify-between px-2 py-1`}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowModelDropdown(false);
                        setShowChatbotsBar(!showChatbotsBar);
                      }}
                      className="text-[11px] font-medium text-blue-600 dark:text-cyan-400 hover:underline py-1 cursor-pointer flex items-center gap-1"
                    >
                      <Stethoscope size={12} />
                      <span>Specialist: {activeAgent.shortName}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowModelDropdown(false);
                        setShowBrainModal(true);
                      }}
                      className={`text-[11px] font-medium py-1 cursor-pointer ${effectiveDarkMode ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                    >
                      Engine Info
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right Zone: Minimal Open WebUI Actions (New Chat, Voice Call, More Tools) */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* New Chat Compose Button */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowNewChatDropdown(!showNewChatDropdown)}
              className={`w-9 h-9 sm:w-auto sm:px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                effectiveDarkMode
                  ? 'text-slate-200 hover:text-white hover:bg-slate-800/80'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="New Consultation"
              aria-label="New Consultation"
            >
              <SquarePen size={16} />
              <span className="hidden sm:inline">New Chat</span>
            </button>

            {showNewChatDropdown && (
              <div className="fixed inset-0 z-40" onClick={() => setShowNewChatDropdown(false)} />
            )}
            <AnimatePresence>
              {showNewChatDropdown && (
                <motion.div
                  key="new-chat-dropdown-modal"
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className={`absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] ${effectiveDarkMode ? 'bg-[#0a1532] border-slate-700/80 text-white' : 'bg-white border-slate-200 shadow-xl text-slate-900'} border rounded-2xl shadow-2xl z-50 p-2 space-y-1 text-left`}
                >
                  <div className={`px-3 py-2 border-b ${effectiveDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'}`}>
                    <span className="text-[9px] font-black uppercase tracking-widest">Start Clinical Template</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => createNewSession('Clinical Intake Formulator', 'SOAP Note')}
                    className={`w-full text-left p-2 ${effectiveDarkMode ? 'hover:bg-blue-950/60 text-blue-300' : 'hover:bg-blue-50 text-blue-700'} rounded-xl transition-all flex items-start gap-2.5`}
                  >
                    <div className="w-7 h-7 bg-blue-900/40 rounded-lg flex items-center justify-center text-blue-400 shrink-0">
                      <FileText size={14} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase leading-none">Intake Formulator</p>
                      <p className={`text-[8px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'} font-medium mt-1`}>EHR SOAP patient intake note generator</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => createNewSession('Primary Care Consultation', 'General Clinical')}
                    className={`w-full text-left p-2 ${effectiveDarkMode ? 'hover:bg-blue-950/60 text-slate-200' : 'hover:bg-blue-50 text-slate-800'} rounded-xl transition-all flex items-start gap-2.5`}
                  >
                    <div className="w-7 h-7 bg-indigo-900/40 rounded-lg flex items-center justify-center text-indigo-400 shrink-0">
                      <Bot size={14} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase leading-none">Clinical Consultation</p>
                      <p className={`text-[8px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'} font-medium mt-1`}>General health & symptom triage</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      createNewSession('Lab Assessment', 'Lab Diagnostics');
                      handleSelectAgent('lab');
                      handleSendMessage("Please help interpret my clinical laboratory tests (Hb, WBC, Platelets, Malaria tests) according to clinical guidelines.");
                    }}
                    className={`w-full text-left p-2 ${effectiveDarkMode ? 'hover:bg-emerald-950/60 text-emerald-300' : 'hover:bg-emerald-50 text-emerald-700'} rounded-xl transition-all flex items-start gap-2.5`}
                  >
                    <div className="w-7 h-7 bg-emerald-900/40 rounded-lg flex items-center justify-center text-emerald-400 shrink-0">
                      <Activity size={14} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase leading-none">Lab Interpreter</p>
                      <p className={`text-[8px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'} font-medium mt-1`}>Hb, WBC, Platelets, Malaria tests</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      createNewSession('Obstetric Assessment', 'Maternal Triage');
                      handleSelectAgent('maternal');
                      handleSendMessage("Please perform a clinical maternal triage and pre-eclampsia risk assessment.");
                    }}
                    className={`w-full text-left p-2 ${effectiveDarkMode ? 'hover:bg-rose-950/60 text-rose-300' : 'hover:bg-rose-50 text-rose-700'} rounded-xl transition-all flex items-start gap-2.5`}
                  >
                    <div className="w-7 h-7 bg-rose-900/40 rounded-lg flex items-center justify-center text-rose-400 shrink-0">
                      <AlertCircle size={14} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase leading-none">Obstetric Risk</p>
                      <p className={`text-[8px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'} font-medium mt-1`}>Maternal triage & pre-eclampsia checking</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      createNewSession('Fluid Infusion Resus', 'Emergency Care');
                      handleSelectAgent('emergency');
                      handleSendMessage("Please compute the emergency IV fluid resuscitation protocol and dehydration regimen.");
                    }}
                    className={`w-full text-left p-2 ${effectiveDarkMode ? 'hover:bg-amber-950/60 text-amber-300' : 'hover:bg-amber-50 text-amber-700'} rounded-xl transition-all flex items-start gap-2.5`}
                  >
                    <div className="w-7 h-7 bg-amber-900/40 rounded-lg flex items-center justify-center text-amber-400 shrink-0">
                      <Sparkles size={14} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase leading-none">Fluid Infusion</p>
                      <p className={`text-[8px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'} font-medium mt-1`}>Dehydration severity & mass resuscitation</p>
                    </div>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Inline Language Selector */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
              className={`w-9 h-9 sm:w-auto sm:px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                effectiveDarkMode
                  ? 'text-slate-200 hover:text-white hover:bg-slate-800/80'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title={`Chat Language (${activeUiLanguage})`}
            >
              <Globe size={15} className="text-cyan-500 shrink-0" />
              <span className="hidden md:inline max-w-[84px] truncate">{activeUiLanguage.split(' ')[0]}</span>
            </button>

            {showLanguageDropdown && (
              <div className="fixed inset-0 z-40" onClick={() => setShowLanguageDropdown(false)} />
            )}

            <AnimatePresence>
              {showLanguageDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  className={`absolute right-0 mt-2 w-56 max-h-72 overflow-y-auto rounded-2xl border shadow-2xl z-50 p-1.5 space-y-0.5 ${
                    effectiveDarkMode ? 'bg-[#0a1532] border-slate-700/80 text-white' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                >
                  <div className={`px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    Consultation Language
                  </div>
                  {SUPPORTED_LANGUAGES.map((lang) => {
                    const active = activeUiLanguage === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => {
                          setAppLang(lang.code);
                          onChangeLanguage?.(lang.code);
                          setShowLanguageDropdown(false);
                          showTemporaryNotice(`Consultation language set to ${lang.nativeLabel}`);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white'
                            : effectiveDarkMode
                            ? 'hover:bg-slate-800 text-slate-200'
                            : 'hover:bg-slate-100 text-slate-800'
                        }`}
                      >
                        <span className="truncate">{lang.nativeLabel}</span>
                        {active && <Check size={13} className="shrink-0" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Direct Voice Call Button */}
          <button
            type="button"
            onClick={() => {
              setCallMode('voice');
              setShowVoiceCallModal(true);
            }}
            className="w-9 h-9 sm:w-auto sm:px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer text-xs shrink-0 transition-colors"
            title="Start Doctorian Voice Call"
            aria-label="Start Voice Call"
          >
            <Phone size={15} />
            <span className="hidden md:inline">Call</span>
          </button>

          {/* Consolidated More Actions Menu */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                showMoreMenu
                  ? 'bg-blue-600 text-white'
                  : effectiveDarkMode
                  ? 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="More Consultation Options"
              aria-label="More Options"
            >
              <MoreHorizontal size={17} />
            </button>

            {showMoreMenu && (
              <div className="fixed inset-0 z-40" onClick={() => setShowMoreMenu(false)} />
            )}

            <AnimatePresence>
              {showMoreMenu && (
                <motion.div
                  key="more-menu-dropdown"
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className={`absolute right-0 mt-2 w-60 max-w-[calc(100vw-1.5rem)] ${
                    effectiveDarkMode ? 'bg-[#0a1532] border-slate-700/80 text-white' : 'bg-white border-slate-200 shadow-xl text-slate-900'
                  } border rounded-2xl shadow-2xl z-50 p-2 space-y-1 text-left`}
                >
                  <div className={`px-2.5 py-1.5 border-b ${effectiveDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'}`}>
                    <span className="text-[9px] font-black uppercase tracking-widest">Consultation Tools</span>
                  </div>

                  {/* Switch Specialists Tray */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowChatbotsBar(!showChatbotsBar);
                      setShowMoreMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 ${effectiveDarkMode ? 'hover:bg-blue-950/60 text-slate-200' : 'hover:bg-blue-50 text-slate-800'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <Bot size={14} className="text-blue-400" />
                    <span>{showChatbotsBar ? 'Hide Specialists Strip' : 'Switch AI Specialist'}</span>
                  </button>

                  {/* Search in Messages */}
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(!searchOpen);
                      setShowMoreMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 ${effectiveDarkMode ? 'hover:bg-blue-950/60 text-slate-200' : 'hover:bg-blue-50 text-slate-800'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <Search size={14} className="text-cyan-400" />
                    <span>Search Chat</span>
                  </button>

                  {/* Toggle Live Bio-Telemetry */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowTelemetryBanner(!showTelemetryBanner);
                      setShowMoreMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 ${effectiveDarkMode ? 'hover:bg-blue-950/60 text-slate-200' : 'hover:bg-blue-50 text-slate-800'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <Activity size={14} className="text-emerald-400" />
                    <span>{showTelemetryBanner ? 'Hide Bio-Telemetry' : 'Show Bio-Telemetry'}</span>
                  </button>

                  {/* Toggle Clinical Actions */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuickClinicalTools(!showQuickClinicalTools);
                      setShowMoreMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 ${effectiveDarkMode ? 'hover:bg-blue-950/60 text-slate-200' : 'hover:bg-blue-50 text-slate-800'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <Sparkles size={14} className="text-amber-400" />
                    <span>{showQuickClinicalTools ? 'Hide Clinical Actions' : 'Clinical Actions & Tools'}</span>
                  </button>

                  {/* EHR SOAP & Referral Slip */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowSOAPModal(true);
                      setShowMoreMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 ${effectiveDarkMode ? 'hover:bg-emerald-950/60 text-emerald-300' : 'hover:bg-emerald-50 text-emerald-700'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <FileText size={14} className="text-emerald-400" />
                    <span>EHR SOAP & MOH Referral</span>
                  </button>

                  {/* Download Desktop / Mobile App Packages */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowDownloadModal(true);
                      setShowMoreMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 ${effectiveDarkMode ? 'hover:bg-blue-950/60 text-cyan-300' : 'hover:bg-blue-50 text-blue-700'} rounded-xl transition-all flex items-center justify-between text-xs font-semibold cursor-pointer`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Download size={14} className="text-cyan-400" />
                      <span>Download Native App</span>
                    </span>
                    <span className="text-[9px] font-mono opacity-80">.exe/.apk</span>
                  </button>

                  {/* Neural Matrix View (if available) */}
                  {onSwitchToMatrix && (
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchToMatrix();
                        setShowMoreMenu(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 ${effectiveDarkMode ? 'hover:bg-blue-950/60 text-slate-200' : 'hover:bg-blue-50 text-slate-800'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                    >
                      <Monitor size={14} className="text-blue-400" />
                      <span>Matrix Console</span>
                    </button>
                  )}

                  {/* Executive Settings */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowOperationsSettingsModal(true);
                      setShowMoreMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 ${effectiveDarkMode ? 'hover:bg-cyan-950/60 text-cyan-300' : 'hover:bg-cyan-50 text-cyan-800'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <Settings size={14} className="text-cyan-400" />
                    <span>Executive Settings</span>
                  </button>

                  {/* Clear Chat */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setConfirmClearChat(true);
                    }}
                    className={`w-full text-left px-2.5 py-2 ${effectiveDarkMode ? 'hover:bg-rose-950/40 text-rose-300' : 'hover:bg-rose-50 text-rose-700'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <Trash2 size={14} className="text-rose-400" />
                    <span>Clear Conversation</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Profile Avatar (Hidden on ultra-narrow mobile header to keep bar breathable) */}
          <button
            type="button"
            onClick={() => onNavigate?.('profile')}
            className="hidden sm:flex w-8.5 h-8.5 rounded-full border-2 border-cyan-400/60 overflow-hidden bg-slate-800 items-center justify-center cursor-pointer hover:scale-105 transition-transform shrink-0 shadow-sm"
            title="User Profile"
          >
            <img
              src={user?.avatarUrl || user?.photoURL || '/portraits/akora_joseph.jpg'}
              alt={user?.displayName || 'Akora Joseph'}
              className="w-full h-full object-cover"
            />
          </button>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* CHATBOT BUTTONS UNDER THE FIRST UPPER BAR (Cleanly flows in flex column) */}
      {/* ─────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showChatbotsBar && (
          <motion.div
            key="chatbots-under-first-upper-bar"
            initial={{ height: 0, opacity: 0, y: -4 }}
            animate={{ height: 'auto', opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className={`overflow-hidden border-b ${
              effectiveDarkMode ? 'border-slate-800/80 bg-[#060c20]/98' : 'border-slate-200/90 bg-white/98'
            } backdrop-blur-md z-20 shadow-sm shrink-0`}
          >
            <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2">
              {/* Left Indicator & Scroll Arrow */}
              <div className="flex items-center gap-1 shrink-0">
                <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-600/10 border border-blue-500/20 text-cyan-400">
                  <Bot size={13} className="text-cyan-400 animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-wider hidden sm:inline">Specialists</span>
                </div>
                <button
                  type="button"
                  onClick={() => scrollChatbots('left')}
                  className={`p-1 rounded-lg ${effectiveDarkMode ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'} transition-colors cursor-pointer hidden md:flex`}
                  title="Scroll Chatbot Icons Left"
                >
                  <ChevronLeft size={14} />
                </button>
              </div>

              {/* Scrollable Track - Android & Mobile Touch-Friendly */}
              <div
                ref={chatbotScrollRef}
                className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar scroll-smooth py-0.5 px-0.5 touch-pan-x flex-1 min-w-0"
                style={{ WebkitOverflowScrolling: 'touch' }}
              >
                {CHATBOT_AGENTS.map((agent) => {
                  const isActive = consultationMode === agent.id;
                  const AgentIcon = agent.icon;
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => {
                        handleSelectAgent(agent.id);
                      }}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all shrink-0 cursor-pointer select-none active:scale-95 ${
                        isActive
                          ? `${effectiveDarkMode ? 'bg-[#0b1739] text-white' : 'bg-blue-50 text-blue-950'} ${agent.activeBorder} ${agent.activeGlow} border-2`
                          : `${effectiveDarkMode ? 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700' : 'bg-slate-100/90 border-slate-200 text-slate-700 hover:text-slate-900 hover:border-slate-300'}`
                      }`}
                      title={`${agent.name} - ${agent.role}`}
                    >
                      <div className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-gradient-to-tr ${agent.color} flex items-center justify-center text-white shrink-0 shadow-xs relative`}>
                        <AgentIcon size={13} />
                        {isActive && (
                          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-cyan-400 border border-slate-950 animate-ping" />
                        )}
                      </div>
                      <div className="text-left min-w-0">
                        <div className="flex items-center gap-1">
                          <span className={`text-[11px] font-bold leading-none whitespace-nowrap ${isActive ? (effectiveDarkMode ? 'text-white' : 'text-slate-900') : ''}`}>
                            {agent.shortName}
                          </span>
                          <span className={`text-[7.5px] font-mono px-1 py-0.2 rounded font-bold uppercase ${
                            isActive 
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30' 
                              : 'bg-slate-800/40 text-slate-400'
                          }`}>
                            {agent.badge}
                          </span>
                        </div>
                        <p className="text-[8.5px] text-slate-400 dark:text-slate-500 truncate max-w-[100px] hidden lg:block leading-tight mt-0.5">
                          {agent.role}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Scroll Arrow & Dismiss Button */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollChatbots('right')}
                  className={`p-1 rounded-lg ${effectiveDarkMode ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'} transition-colors cursor-pointer hidden md:flex`}
                  title="Scroll Chatbot Icons Right"
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowChatbotsBar(false)}
                  className={`p-1 rounded-lg ${effectiveDarkMode ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'} transition-colors cursor-pointer`}
                  title="Close Specialists Bar"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Expandable Search Input Row */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className={`px-4 py-2 border-b flex items-center gap-2 shrink-0 z-20 ${
              effectiveDarkMode ? 'bg-[#0a1532] border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <Search size={15} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search chat messages..."
              className={`w-full bg-transparent text-xs focus:outline-hidden ${
                effectiveDarkMode ? 'text-white placeholder-slate-400' : 'text-slate-900 placeholder-slate-400'
              }`}
              autoFocus
            />
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchTerm('');
              }}
              className="text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 cursor-pointer"
            >
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-Blocking Inline Clear Consultation Confirmation */}
      <AnimatePresence>
        {confirmClearChat && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className={`px-4 py-2.5 border-b flex items-center justify-between gap-3 shrink-0 z-20 ${
              effectiveDarkMode ? 'bg-rose-950/40 border-rose-500/30 text-rose-200' : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <span className="text-xs font-semibold">
              Clear all messages in this consultation?
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setSessions((prev) =>
                    prev.map((s) => (s.id === currentSessionId ? { ...s, messages: [] } : s))
                  );
                  setConfirmClearChat(false);
                  showTemporaryNotice('Consultation cleared.');
                }}
                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearChat(false)}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                  effectiveDarkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 2. OPEN-CANVAS CHAT STREAM                                  */}
      {/* ─────────────────────────────────────────────────────────── */}
      <div
        ref={chatStreamRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
          setShowScrollToBottom(distFromBottom > 240);
        }}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 sm:px-6 py-4 sm:py-6 custom-scrollbar flex flex-col relative"
      >
        {filteredMessages.length === 0 ? (
          <DoctorianWelcomeCanvas
            onSelectPrompt={(p) => handleSendMessage(p)}
            arduino={arduino}
            isUgandaMOHActive={isUgandaMOHActive}
            userName={user?.displayName || 'Akora Joseph'}
            activeModelName={activeAiModel.name}
            activeModelId={activeAiModel.id}
          />
        ) : (
          <div className="w-full max-w-3xl lg:max-w-4xl mx-auto space-y-6 min-w-0">
          {filteredMessages.map((msg) => (
            <div
              key={msg.id}
              className={`w-full min-w-0 flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'user' ? (
                /* User Message with Attachments & Inline Edit/Resend */
                <div className="flex items-start gap-2.5 max-w-[90%] sm:max-w-lg min-w-0 group">
                  {editingMsgId === msg.id ? (
                    <div className={`w-full min-w-[260px] p-3 rounded-2xl border space-y-2 ${
                      effectiveDarkMode ? 'bg-slate-900 border-cyan-500/40 text-white' : 'bg-white border-blue-400 text-slate-900 shadow-md'
                    }`}>
                      <textarea
                        value={editingMsgText}
                        onChange={(e) => setEditingMsgText(e.target.value)}
                        rows={3}
                        className="w-full bg-transparent text-xs sm:text-sm focus:outline-none resize-y"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMsgId(null);
                            setEditingMsgText('');
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveAndResendEdit(msg.id)}
                          className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Save &amp; Resend
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsgId(msg.id);
                          setEditingMsgText(msg.text);
                        }}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 mt-2 p-1.5 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-cyan-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-all cursor-pointer shrink-0"
                        title="Edit and resend"
                      >
                        <Edit2 size={13} />
                      </button>
                      <div className="bg-blue-600 text-white px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl rounded-tr-xs shadow-sm min-w-0 overflow-hidden space-y-2">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {msg.attachments.map((att, idx) =>
                              att.dataUrl ? (
                                <img
                                  key={idx}
                                  src={att.dataUrl}
                                  alt={att.name}
                                  className="max-h-36 rounded-xl border border-white/20 object-cover"
                                />
                              ) : (
                                <span
                                  key={idx}
                                  className="px-2 py-1 rounded-lg bg-blue-700/80 text-[11px] font-medium flex items-center gap-1"
                                >
                                  <FileText size={12} /> {att.name}
                                </span>
                              )
                            )}
                          </div>
                        )}
                        <p className="text-xs sm:text-sm font-medium leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                          {msg.text}
                        </p>
                        <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-blue-100/80 font-mono">
                          <span>{msg.timestamp}</span>
                          <CheckCheck size={12} className="text-cyan-200 stroke-[2.2]" />
                        </div>
                      </div>
                    </>
                  )}
                  <div className="hidden xs:flex w-7 h-7 rounded-full border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-800 items-center justify-center mt-0.5 shrink-0">
                    <img
                      src={user?.avatarUrl || user?.photoURL || '/portraits/akora_joseph.jpg'}
                      alt={user?.displayName || 'Akora Joseph'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              ) : (
                /* Bot Message: Full-Width Open-Canvas Clinical Response Space */
                <div className="w-full min-w-0 max-w-full">
                  <ModernBotResponseSpace
                    msg={msg}
                    onSendPrompt={(p) => handleSendMessage(p)}
                    onSpeak={(t) => speakText(t)}
                    isSpeaking={isSpeaking}
                    onRegenerate={handleRegenerate}
                    onFeedback={handleBotFeedback}
                  />
                </div>
              )}
            </div>
          ))}
          </div>
        )}

        {/* Open-Canvas Clinical Reasoning Progress */}
        {isLoading && (
          <div className="flex items-start gap-3 w-full max-w-3xl lg:max-w-4xl mx-auto py-3 text-slate-800 dark:text-slate-200 min-w-0">
            <DoctorianChainedThinkingVisual size="sm" />

            <div className="flex-1 min-w-0 space-y-1 pt-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <AiModelIcon modelId={activeAiModel.id} size="xs" connected />
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {activeAiModel.name}
                </span>
                <span className="text-slate-300 dark:text-slate-700 text-xs">·</span>
                <span className="text-xs font-semibold text-blue-600 dark:text-cyan-400">
                  {thinkingLevel === 'HIGH' ? 'Deep Clinical Reasoning' : 'Fast Thinking'}
                </span>
                <span className="text-slate-400 dark:text-slate-500 font-mono text-[11px] tabular-nums">
                  ({reasoningElapsed.toFixed(1)}s)
                </span>
                <span className="text-slate-300 dark:text-slate-700 text-xs">·</span>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                  {PROFESSIONAL_REASONING_STAGES[reasoningIndex]?.stage || 'Clinical Reasoning'}
                </span>

                <div className="ml-auto flex items-center">
                  <button
                    type="button"
                    onClick={handleStopGeneration}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
                    title="Stop generating"
                  >
                    <Square size={8} className="fill-current" /> Stop
                  </button>
                </div>
              </div>

              <motion.p
                key={`desc-${reasoningIndex}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed"
              >
                {PROFESSIONAL_REASONING_STAGES[reasoningIndex]?.detail}
              </motion.p>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />

        {/* Scroll-to-Latest Button */}
        <AnimatePresence>
          {showScrollToBottom && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.9, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 8 }}
              onClick={scrollToBottom}
              aria-label="Scroll to latest message"
              className="sticky bottom-3 self-center ml-auto mr-2 w-9 h-9 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-lg flex items-center justify-center text-slate-700 dark:text-cyan-300 hover:scale-105 transition-transform cursor-pointer z-20"
            >
              <ArrowDown size={16} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 3. PINNED BOTTOM TEXT BAR & QUICK CLINICAL ACTIONS DOCK     */}
      {/* ─────────────────────────────────────────────────────────── */}
      <div
        className={`shrink-0 w-full px-3 sm:px-6 pt-2 pb-[max(env(safe-area-inset-bottom,8px),10px)] border-t ${
          effectiveDarkMode
            ? 'border-slate-800/80 bg-[#040d22]/98'
            : 'border-slate-200/80 bg-white/95'
        } backdrop-blur-xl z-30`}
      >
        <div className="max-w-3xl lg:max-w-4xl mx-auto space-y-2 min-w-0">
          
          {/* Temporary feedback notice toast */}
          <AnimatePresence>
            {smartActionNotice && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                className={`px-3.5 py-1 rounded-xl ${effectiveDarkMode ? 'bg-cyan-950/90 border-cyan-400/50 text-cyan-200' : 'bg-blue-50 border-blue-300 text-blue-800'} border text-xs font-semibold shadow-sm text-center backdrop-blur-md flex items-center justify-center gap-2`}
              >
                <Sparkles size={13} className={`${effectiveDarkMode ? 'text-cyan-400' : 'text-blue-600'}`} />
                <span>{smartActionNotice}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Slim On-Demand Quick Action & AI Mode Strip */}
          <div className="w-full flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTelemetryBanner(!showTelemetryBanner)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                  showTelemetryBanner
                    ? 'bg-blue-600 text-white border-blue-400'
                    : hasVitalAnomaly
                    ? 'bg-rose-500/15 border-rose-500/50 text-rose-600 dark:text-rose-300'
                    : effectiveDarkMode
                    ? 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:border-blue-400'
                }`}
              >
                <Activity size={12} className={hasVitalAnomaly ? 'text-rose-500 dark:text-rose-400' : 'text-blue-600 dark:text-cyan-400'} />
                <span>
                  {hasVitalAnomaly
                    ? `Alert · NEWS2 ${liveTriage.news2.score}`
                    : `Vitals (${liveVitals.heartRate} bpm)`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setThinkingLevel((prev) => (prev === 'HIGH' ? 'LOW' : 'HIGH'))}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                  thinkingLevel === 'HIGH'
                    ? 'bg-indigo-600 text-white border-indigo-400'
                    : effectiveDarkMode
                    ? 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:border-blue-400'
                }`}
                title="Toggle deep clinical reasoning"
              >
                <Brain size={12} />
                <span>{thinkingLevel === 'HIGH' ? 'Deep Think' : 'Fast Think'}</span>
              </button>

              <button
                type="button"
                onClick={() => setUseWebSearch((prev) => !prev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                  useWebSearch
                    ? 'bg-cyan-600 text-white border-cyan-400'
                    : effectiveDarkMode
                    ? 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:border-blue-400'
                }`}
                title="Ground answers with live medical web search"
              >
                <Globe size={12} />
                <span>Web Grounding</span>
              </button>

              <button
                type="button"
                onClick={() => setShowQuickClinicalTools(!showQuickClinicalTools)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                  showQuickClinicalTools
                    ? 'bg-blue-600 text-white border-blue-400'
                    : effectiveDarkMode
                    ? 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:border-blue-400'
                }`}
              >
                <Sparkles size={12} className="text-amber-500 dark:text-amber-400" />
                <span>Clinical Tools</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setInputVal((prev) =>
                  `${prev ? `${prev} ` : ''}Current vitals: HR=${liveVitals.heartRate} bpm, SpO2=${liveVitals.spO2}%, Temp=${liveVitals.temperature}°C, BP=${liveVitals.systolicBP}/${liveVitals.diastolicBP} mmHg.`
                );
                showTemporaryNotice("Vitals added to message.");
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                effectiveDarkMode
                  ? 'bg-slate-900/70 border-slate-800 text-cyan-300 hover:text-white'
                  : 'bg-slate-100 border-slate-200 text-blue-700 hover:bg-slate-200'
              }`}
              title="Insert current vitals into text bar"
            >
              + Attach Vitals
            </button>
          </div>

          {/* COLLAPSIBLE DRAWER 1: REAL-TIME BIO-SENSOR STREAM & ANOMALY ALERTS */}
          <AnimatePresence>
            {showTelemetryBanner && (
              <motion.div
                initial={{ opacity: 0, height: 0, y: -6 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="w-full overflow-hidden"
              >
                {hasVitalAnomaly ? (
                  /* High Acuity Anomaly Alert Ribbon */
                  <div className="p-2 sm:p-2.5 rounded-2xl bg-gradient-to-r from-rose-950/90 via-red-950/80 to-amber-950/80 border border-rose-500/60 shadow-lg shadow-rose-950/50 flex flex-wrap items-center justify-between gap-2 backdrop-blur-md">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-xl bg-rose-600/30 border border-rose-500/50 flex items-center justify-center text-rose-300 shrink-0">
                        <ShieldAlert size={15} className="animate-pulse" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black uppercase tracking-wider text-rose-300">
                            Vitals Anomaly Alert
                          </span>
                          <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-rose-900/60 text-white font-bold">
                            NEWS2: {liveTriage.news2.score} ({liveTriage.news2.riskLevel})
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-200 truncate font-medium">
                          {liveTriage.keyRisks[0] || 'Atypical physiological vitals detected.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setInputVal(`[CLINICAL TELEMETRY ANOMALY]: Heart Rate: ${liveVitals.heartRate} bpm, SpO2: ${liveVitals.spO2}%, Temp: ${liveVitals.temperature}°C, BP: ${liveVitals.systolicBP}/${liveVitals.diastolicBP} mmHg. NEWS2 Early Warning Score is ${liveTriage.news2.score} (${liveTriage.news2.riskLevel} Risk). Please evaluate differential diagnosis and stabilization actions.`);
                          showTemporaryNotice("Bio-Telemetry injected into consultation input.");
                        }}
                        className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-[10px] uppercase tracking-wider flex items-center gap-1 shadow-md shadow-rose-900/40 cursor-pointer transition-all active:scale-95"
                      >
                        <Activity size={12} />
                        <span>Inject Vitals</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowTelemetryBanner(false)}
                        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                        title="Close Bio-Telemetry Drawer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Normal Fused Bio-Telemetry Stream Ribbon */
                  <div className="px-3 py-2 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-md flex items-center justify-between gap-2 text-xs backdrop-blur-md">
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                      <div className="flex items-center gap-1 text-[10px] font-mono text-cyan-300 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        <span className="font-bold">LIVE TELEMETRY</span>
                      </div>
                      <span className="text-slate-600">|</span>
                      <span className="text-[10px] font-mono text-slate-300 shrink-0">
                        HR: <strong className="text-white">{liveVitals.heartRate}</strong> bpm
                      </span>
                      <span className="text-[10px] font-mono text-slate-300 shrink-0">
                        SpO2: <strong className="text-cyan-300">{liveVitals.spO2}%</strong>
                      </span>
                      <span className="text-[10px] font-mono text-slate-300 shrink-0">
                        Temp: <strong className="text-white">{liveVitals.temperature}°C</strong>
                      </span>
                      <span className="text-[10px] font-mono text-emerald-400 shrink-0 font-bold">
                        Trajectory: {liveTriage.compositeTrajectory}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowTelemetryBanner(false)}
                        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                        title="Close Bio-Telemetry Drawer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* COLLAPSIBLE DRAWER 2: SMART CLINICAL ACTIONS CARD */}
          <AnimatePresence>
            {showQuickClinicalTools && (
              <motion.div
                initial={{ opacity: 0, height: 0, y: -6 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="w-full overflow-hidden relative"
              >
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowQuickClinicalTools(false)}
                    className="absolute top-2 right-2 z-20 p-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-700 transition-colors"
                    title="Close Clinical Actions"
                  >
                    <X size={13} />
                  </button>
                  <SmartActionCard
                    arduino={arduino}
                    messages={messages}
                    onSendMessage={(msg) => handleSendMessage(msg)}
                    onNavigate={onNavigate}
                    onOpenVoiceCall={() => {
                      setCallMode('voice');
                      setShowVoiceCallModal(true);
                    }}
                    onOpenToolHub={(tab) => {
                      if (tab === 'lab') handleSelectAgent('lab');
                      else if (tab === 'obstetric') handleSelectAgent('maternal');
                      else if (tab === 'fluid') handleSelectAgent('emergency');
                      setShowChatbotsBar(true);
                    }}
                    onOpenSOAPReferral={() => setShowSOAPModal(true)}
                    onExportSummary={handleExportConsultationSummary}
                    onShowNotice={showTemporaryNotice}
                    isUgandaMOHActive={isUgandaMOHActive}
                    onToggleUgandaMOH={() => setIsUgandaMOHActive(!isUgandaMOHActive)}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* MODERN SLEEK CAPSULE INPUT BAR (ChatGPT / Gemini Open Web Standard) */}
          <div className="w-full relative">
            {/* Plus Action Popup Menu */}
            {showPlusMenu && (
              <div className="fixed inset-0 z-30" onClick={() => setShowPlusMenu(false)} />
            )}
            <AnimatePresence>
              {showPlusMenu && (
                <motion.div
                  key="plus-action-menu-modal"
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className={`absolute left-0 bottom-full mb-2 w-72 max-w-[calc(100vw-1.5rem)] ${
                    effectiveDarkMode ? 'bg-[#09142f] border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-800 shadow-2xl'
                  } border rounded-2xl shadow-2xl z-40 p-2 space-y-1 text-left backdrop-blur-xl`}
                >
                  <div className={`px-2.5 py-1.5 border-b ${effectiveDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'} text-[10px] font-bold uppercase tracking-wider`}>
                    Attach & Diagnostics
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPlusMenu(false);
                      fileInputRef.current?.click();
                    }}
                    className={`w-full text-left p-2 ${effectiveDarkMode ? 'hover:bg-slate-800/80 text-slate-200' : 'hover:bg-slate-100 text-slate-800'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <Camera size={15} className="text-blue-500 shrink-0" />
                    <span>Upload Lab Report / Medical Photo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowPlusMenu(false);
                      toggleSpeechRecognition();
                    }}
                    className={`w-full text-left p-2 ${effectiveDarkMode ? 'hover:bg-slate-800/80 text-slate-200' : 'hover:bg-slate-100 text-slate-800'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <Mic size={15} className="text-emerald-500 shrink-0" />
                    <span>Voice Dictation Mode</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowPlusMenu(false);
                      if (arduino) {
                        setInputVal(`Vitals snapshot: HR=${arduino.heartRate || 74} bpm, SpO2=${arduino.spo2 || 98}%, Temp=${arduino.temperature || 36.6}°C`);
                      } else {
                        setInputVal("Vitals snapshot: HR=72 bpm, SpO2=99%, Temp=36.8°C");
                      }
                    }}
                    className={`w-full text-left p-2 ${effectiveDarkMode ? 'hover:bg-slate-800/80 text-slate-200' : 'hover:bg-slate-100 text-slate-800'} rounded-xl transition-all flex items-center gap-2.5 text-xs font-semibold cursor-pointer`}
                  >
                    <Activity size={15} className="text-cyan-500 shrink-0" />
                    <span>Attach Current Bio-Telemetry</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowPlusMenu(false);
                      handleSendMessage("🚨 EMERGENCY SOS: The patient has severe difficulty breathing and chest pain. Triage emergency protocols immediately!");
                    }}
                    className="w-full text-left p-2 hover:bg-rose-950/60 rounded-xl transition-all flex items-center gap-2.5 text-rose-500 text-xs font-semibold cursor-pointer"
                  >
                    <AlertCircle size={15} className="text-rose-500 shrink-0" />
                    <span>Emergency SOS Dispatch</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/*,.pdf,.txt,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.type.startsWith('image/')) {
                  const reader = new FileReader();
                  reader.onload = () => {
                    const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
                    setAttachedFiles((prev) => [...prev.slice(-3), { name: file.name, type: file.type, dataUrl }]);
                  };
                  reader.readAsDataURL(file);
                } else {
                  setAttachedFiles((prev) => [...prev.slice(-3), { name: file.name, type: file.type }]);
                }
                e.target.value = '';
              }}
            />

            {/* Attached Image / File Previews */}
            {attachedFiles.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {attachedFiles.map((att, idx) => (
                  <div
                    key={`${att.name}-${idx}`}
                    className={`flex items-center gap-2 p-1.5 pr-2 rounded-xl border text-xs ${
                      effectiveDarkMode ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  >
                    {att.dataUrl ? (
                      <img src={att.dataUrl} alt={att.name} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-blue-500/15 text-blue-500 flex items-center justify-center shrink-0">
                        <FileText size={16} />
                      </div>
                    )}
                    <span className="max-w-[140px] truncate font-medium">{att.name}</span>
                    <button
                      type="button"
                      onClick={() => setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-0.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-500 cursor-pointer"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* ChatGPT & Gemini Style Modern Floating Capsule Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className={`flex items-end gap-2 rounded-2xl sm:rounded-3xl border transition-all p-1.5 sm:p-2 ${
                effectiveDarkMode
                  ? 'bg-gradient-to-b from-[#132344]/95 to-[#0b162c]/98 border-cyan-400/35 focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-400/25 shadow-[0_16px_40px_rgba(0,0,0,0.65),0_0_24px_-4px_rgba(6,182,212,0.22)]'
                  : 'bg-white/95 border-slate-200/90 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 shadow-[0_12px_32px_rgba(15,23,42,0.1)]'
              } backdrop-blur-2xl`}
            >
              {/* Plus Attachment Button */}
              <button
                type="button"
                onClick={() => setShowPlusMenu(!showPlusMenu)}
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                  showPlusMenu
                    ? 'bg-blue-600 text-white'
                    : effectiveDarkMode
                    ? 'bg-slate-800/80 text-cyan-300 hover:text-white hover:bg-slate-700/80 border border-cyan-400/25'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
                }`}
                title="Attach document, photo, or clinical telemetry"
              >
                <Plus size={16} className={`transition-transform duration-200 ${showPlusMenu ? 'rotate-45' : ''}`} />
              </button>

              {/* Auto-Expanding Multi-line Textarea */}
              <textarea
                ref={composerTextareaRef}
                rows={1}
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={t('Message MedBot clinical AI... (Shift+Enter for new line)')}
                className={`flex-1 min-w-0 w-full bg-transparent text-sm sm:text-[15px] font-medium px-2 py-1.5 focus:outline-hidden resize-none max-h-[140px] leading-snug ${
                  effectiveDarkMode ? 'text-white placeholder-slate-400' : 'text-slate-900 placeholder-slate-400'
                }`}
              />

              {/* Dictation Mic Button */}
              <button
                type="button"
                onClick={toggleSpeechRecognition}
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  isRecording
                    ? 'text-rose-500 bg-rose-500/20 animate-pulse'
                    : effectiveDarkMode
                    ? 'text-slate-300 hover:text-white hover:bg-white/10'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
                title={isRecording ? 'Listening... click to stop' : 'Click for speech dictation'}
              >
                {isRecording ? <MicOff size={16} /> : <Mic size={16} />}
              </button>

              {/* Stop or Modern Send Button */}
              {isLoading ? (
                <button
                  type="button"
                  onClick={handleStopGeneration}
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-500/30 transition-all cursor-pointer"
                  title="Stop generation"
                >
                  <Square size={13} className="fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!inputVal.trim() && attachedFiles.length === 0}
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                    inputVal.trim() || attachedFiles.length > 0
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-500 hover:brightness-110 text-white shadow-md shadow-cyan-500/30'
                      : effectiveDarkMode
                      ? 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                  title="Send Message"
                >
                  <Send size={15} className="translate-x-0.5" />
                </button>
              )}
            </form>
          </div>

          {/* Clean Medical Disclaimer */}
          <p className={`text-[10px] sm:text-[11px] text-center ${effectiveDarkMode ? 'text-slate-500' : 'text-slate-400'} font-medium`}>
            Doctorian MedBot clinical assistant · Verify essential medical decisions with a physician.
          </p>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 6. SLIDE-OVER SESSIONS HISTORY DRAWER (Old One Feature) */}
      {/* ─────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            key="sidebar-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50"
          />
        )}
        {isSidebarOpen && (
          <motion.div
            key="sidebar-drawer-panel"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className={`fixed inset-y-0 left-0 w-80 max-w-[85vw] ${effectiveDarkMode ? 'bg-[#070e24] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'} border-r z-50 flex flex-col shadow-2xl`}
          >
              {/* Drawer Header */}
              <div className={`p-4 border-b ${effectiveDarkMode ? 'border-slate-800 text-white' : 'border-slate-200 text-slate-900'} flex items-center justify-between`}>
                <div className="flex items-center gap-2">
                  <History size={18} className="text-blue-500" />
                  <h3 className={`text-sm font-black uppercase tracking-wider ${effectiveDarkMode ? 'text-white' : 'text-slate-900'}`}>Consultation Sessions</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(false)}
                  className={`p-1.5 rounded-lg ${effectiveDarkMode ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Action: + New Session & Search Sessions */}
              <div className={`p-3 border-b space-y-2 ${effectiveDarkMode ? 'border-slate-800/80' : 'border-slate-200'}`}>
                <button
                  type="button"
                  onClick={() => createNewSession('New Consultation', 'General Clinical')}
                  className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-500 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
                >
                  <Plus size={16} />
                  <span>Start New Session</span>
                </button>
                <div className="relative flex items-center">
                  <Search size={13} className="absolute left-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={sessionSearchTerm}
                    onChange={(e) => setSessionSearchTerm(e.target.value)}
                    placeholder="Filter sessions..."
                    className={`w-full pl-8 pr-7 py-1.5 rounded-xl border text-xs focus:outline-none ${
                      effectiveDarkMode
                        ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-400'
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                    }`}
                  />
                  {sessionSearchTerm && (
                    <button
                      type="button"
                      onClick={() => setSessionSearchTerm('')}
                      className="absolute right-2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Sessions List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                {sessions
                  .filter((sess) =>
                    !sessionSearchTerm.trim() ||
                    sess.title.toLowerCase().includes(sessionSearchTerm.toLowerCase()) ||
                    sess.persona.toLowerCase().includes(sessionSearchTerm.toLowerCase())
                  )
                  .map((sess) => {
                    const isActive = currentSessionId === sess.id;
                    const isRenaming = renamingSessionId === sess.id;
                    return (
                      <div
                        key={sess.id}
                        onClick={() => {
                          if (isRenaming) return;
                          setCurrentSessionId(sess.id);
                          setMessages(sess.messages);
                          setIsSidebarOpen(false);
                        }}
                        className={`p-3 rounded-xl border transition-all cursor-pointer group ${
                          isActive
                            ? 'bg-blue-600/20 border-blue-500 text-blue-600 dark:text-white'
                            : effectiveDarkMode
                            ? 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-700'
                            : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300'
                        }`}
                      >
                        {isRenaming ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              commitRenameSession(sess.id);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              value={renameSessionValue}
                              onChange={(e) => setRenameSessionValue(e.target.value)}
                              autoFocus
                              className={`flex-1 min-w-0 px-2 py-1 rounded-lg border text-xs focus:outline-none ${
                                effectiveDarkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                              }`}
                            />
                            <button
                              type="submit"
                              className="p-1.5 rounded-lg bg-blue-600 text-white cursor-pointer"
                              title="Save"
                            >
                              <Check size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingSessionId(null)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                            >
                              <X size={12} />
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className={`text-xs font-bold truncate ${effectiveDarkMode ? 'text-white' : 'text-slate-900'}`}>
                                {sess.title}
                              </p>
                              <div className={`flex items-center gap-2 mt-1.5 text-[9px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'} font-mono`}>
                                <span>{new Date(sess.createdAt).toLocaleDateString()}</span>
                                <span className={`px-1.5 py-0.5 rounded-md ${effectiveDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'}`}>
                                  {sess.persona}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={(e) => startRenameSession(sess.id, sess.title, e)}
                                className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                                title="Rename"
                              >
                                <Edit2 size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => deleteSession(sess.id, e)}
                                className="p-1 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>

              {/* Drawer Footer */}
              <div className={`p-3 border-t text-[10px] text-slate-400 flex items-center justify-between ${effectiveDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                <span>{sessions.length} sessions stored</span>
                <span className="text-cyan-500 dark:text-cyan-400 font-bold">Secure Local Vault</span>
              </div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 7. VOICE & VIDEO CONSULTATION SUITE MODAL (Old One Feature) */}
      {/* ─────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showVoiceCallModal && (
          <TelehealthScribeHub
            key="chatview-telehealth-hub"
            isOpen={showVoiceCallModal}
            onClose={() => setShowVoiceCallModal(false)}
            initialMode={callMode}
            doctorName="Dr. Gloria Jayakullo"
            patientName={user?.displayName || 'Joseph A. (Patient)'}
          />
        )}
      </AnimatePresence>



      {/* ─────────────────────────────────────────────────────────── */}
      {/* 9. ALL SMART ACTIONS MODAL (Searchable, Categorized, Non-Blocking) */}
      {/* ─────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showSmartActions && (
          <motion.div
            key="smart-actions-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowSmartActions(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ type: 'spring', damping: 26, stiffness: 300 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl bg-[#071330] border-2 border-cyan-500/50 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.95),0_0_40px_rgba(6,182,212,0.3)] overflow-hidden flex flex-col max-h-[85vh] text-left"
              >
                {/* Header */}
                <div className="p-4 sm:p-5 border-b border-cyan-900/40 flex items-center justify-between bg-gradient-to-r from-[#091a42] to-[#0b2052]">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/30 border border-cyan-300/40">
                      <Sparkles size={18} className="text-cyan-100" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm sm:text-base font-black text-white tracking-wide uppercase">
                          Smart Clinical Actions & Tools
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-400/20 text-cyan-300 border border-cyan-400/30">
                          {filteredClinicalActions.length} Actions
                        </span>
                      </div>
                      <p className="text-[11px] text-cyan-300/80">Certified WHO & Uganda MoH Decision Support Suite</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSmartActions(false)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Close"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Instant Search Bar */}
                <div className="p-3 sm:p-3.5 border-b border-slate-800/80 bg-[#050e24]">
                  <div className="relative flex items-center">
                    <Search size={16} className="absolute left-3.5 text-cyan-400" />
                    <input
                      type="text"
                      value={smartActionsSearch}
                      onChange={(e) => setSmartActionsSearch(e.target.value)}
                      placeholder="Search clinical action (e.g. malaria, dose, vitals, soap, reminder, call)..."
                      className="w-full pl-10 pr-9 py-2 bg-[#09173b] border border-cyan-500/30 focus:border-cyan-400 rounded-xl text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-hidden transition-all shadow-inner"
                      autoFocus
                    />
                    {smartActionsSearch && (
                      <button
                        type="button"
                        onClick={() => setSmartActionsSearch('')}
                        className="absolute right-3 text-slate-400 hover:text-white"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Categorized Actions Grid */}
                <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4 custom-scrollbar">
                  {['Diagnostics & Triage', 'Pharmacotherapy & Meds', 'Telehealth & Consultation', 'Bio-Telemetry & Critical Care'].map((category) => {
                    const categoryActions = filteredClinicalActions.filter((a) => a.category === category);
                    if (categoryActions.length === 0) return null;

                    return (
                      <div key={category} className="space-y-2">
                        <div className="flex items-center gap-2 px-1">
                          <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400 font-mono">
                            {category}
                          </span>
                          <div className="h-px bg-cyan-900/40 flex-1" />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {categoryActions.map((action) => {
                            const Icon = action.icon;
                            return (
                              <button
                                key={action.id}
                                type="button"
                                onClick={() => {
                                  setShowSmartActions(false);
                                  action.action();
                                }}
                                className="p-3 rounded-2xl bg-gradient-to-br from-[#0c1f4c]/70 to-[#071330]/90 hover:from-[#112d70] hover:to-[#0a1c45] border border-cyan-500/25 hover:border-cyan-400/60 transition-all text-left group cursor-pointer flex items-start gap-3 shadow-md active:scale-98"
                              >
                                <div className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${action.color} flex items-center justify-center text-white shrink-0 shadow-md group-hover:scale-105 transition-transform`}>
                                  <Icon size={17} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <h4 className="text-xs font-bold text-white group-hover:text-cyan-200 transition-colors truncate">
                                      {action.title}
                                    </h4>
                                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded-md bg-cyan-950/80 border border-cyan-500/30 text-cyan-300 shrink-0">
                                      {action.badge}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-300/80 mt-0.5 leading-snug line-clamp-2">
                                    {action.desc}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {filteredClinicalActions.length === 0 && (
                    <div className="text-center py-8 text-slate-400">
                      <p className="text-sm">No clinical actions match "{smartActionsSearch}"</p>
                      <button
                        type="button"
                        onClick={() => setSmartActionsSearch('')}
                        className="mt-2 text-xs text-cyan-400 font-bold hover:underline"
                      >
                        Reset search filter
                      </button>
                    </div>
                  )}
                </div>

                {/* Footer Advice */}
                <div className="p-3 bg-[#040c1e] border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5 text-cyan-300/90 font-medium">
                    <ShieldCheck size={14} className="text-cyan-400" />
                    <span>Evidence-based decision support co-pilot</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSmartActions(false)}
                    className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 9.5 AUTONOMOUS AI ARCHITECTURE & INTELLIGENCE ROUTING MODAL   */}
      {/* ─────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showBrainModal && (
          <div 
            className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowBrainModal(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              className={`relative w-full max-w-xl rounded-3xl ${
                effectiveDarkMode ? 'bg-[#08122c] border-slate-700/80 text-slate-100 shadow-[0_20px_70px_rgba(0,0,0,0.8)]' : 'bg-white border-slate-200 text-slate-900 shadow-2xl'
              } border p-5 sm:p-7 overflow-hidden`}
            >
              {/* Close Button */}
              <button
                type="button"
                onClick={() => setShowBrainModal(false)}
                className={`absolute top-4 right-4 p-2 rounded-full ${
                  effectiveDarkMode ? 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                } transition-all cursor-pointer`}
              >
                <X size={16} />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <AiModelIcon modelId={activeAiModel.id} size="lg" connected />
                <div className="min-w-0">
                  <h3 className={`text-base sm:text-lg font-black tracking-tight truncate ${effectiveDarkMode ? 'text-white' : 'text-slate-900'}`}>
                    {activeAiModel.name} · Neural Core
                  </h3>
                  <p className={`text-xs font-medium truncate ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    {getAiModelIdentity(activeAiModel.id).modelType} — Multi-Model Clinical Routing
                  </p>
                </div>
              </div>

              {/* Current Active Engine Status Card */}
              <div className={`p-4 rounded-2xl mb-4 border ${
                effectiveDarkMode
                  ? 'bg-slate-900/70 border-slate-700/80 text-slate-100'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}>
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <span className={`text-[11px] font-semibold uppercase tracking-wider ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    Active Inference Engine
                  </span>
                  <span className={`text-xs font-semibold ${effectiveDarkMode ? 'text-cyan-300' : 'text-blue-700'}`}>
                    {activeAiModel.id === 'local-cpu' ? 'Electron Active' : brainStatus.badgeText}
                  </span>
                </div>
                <p className={`text-xs font-medium leading-relaxed ${effectiveDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {brainStatus.details}
                </p>
                <div className={`mt-3 pt-2.5 border-t grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums ${effectiveDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                  <div>
                    <div className={`text-[10px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>HF + Datasets</div>
                    <div className="font-bold">{cpuStats.corpusDocuments} nodes</div>
                  </div>
                  <div>
                    <div className={`text-[10px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>TF.js Epochs</div>
                    <div className="font-bold">{cpuStats.epochsTrained}</div>
                  </div>
                  <div>
                    <div className={`text-[10px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Self-Learned</div>
                    <div className="font-bold">{cpuStats.learnedEpisodes} lessons</div>
                  </div>
                  <div>
                    <div className={`text-[10px] ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Mistakes Fixed</div>
                    <div className="font-bold">{cpuStats.mistakeCorrections}</div>
                  </div>
                </div>
              </div>

              {/* Dedicated AI Work Routing */}
              <div className="mb-4">
                <div className={`text-[11px] font-semibold uppercase tracking-wider mb-2 ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  Model Assignment by AI Work
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {APP_AI_TASK_ROUTES.map((route) => {
                    const m = AI_MODEL_REGISTRY[route.modelId];
                    const isActive = activeAiModel.id === route.modelId;
                    return (
                      <div
                        key={route.task}
                        className={`px-2.5 py-2 rounded-xl border flex items-center gap-2.5 min-w-0 ${
                          isActive
                            ? effectiveDarkMode
                              ? 'bg-blue-600/15 border-cyan-500/40'
                              : 'bg-blue-50 border-blue-200'
                            : effectiveDarkMode
                            ? 'bg-slate-900/50 border-slate-800'
                            : 'bg-white border-slate-200/80'
                        }`}
                      >
                        <AiModelIcon modelId={route.modelId} size="xs" connected={isActive} />
                        <div className="min-w-0 flex-1">
                          <div className={`text-[11px] font-semibold truncate ${effectiveDarkMode ? 'text-slate-100' : 'text-slate-900'}`}>
                            {route.label}
                          </div>
                          <div className={`text-[10px] truncate ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                            {m.shortLabel} · {m.modelType}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Priority Architecture Breakdown */}
              <div className="space-y-2.5 mb-5 text-xs">
                {/* 1st Priority: Cloud Gemini */}
                <div className={`p-3 rounded-xl border flex items-start gap-3 ${effectiveDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50/80 border-slate-200'}`}>
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0 font-bold text-xs">
                    1st
                  </div>
                  <div className="min-w-0">
                    <h4 className={`font-bold text-xs ${effectiveDarkMode ? 'text-white' : 'text-slate-900'}`}>Cloud Clinical AI (Online Priority)</h4>
                    <p className={`text-[11px] mt-0.5 leading-snug ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                      Multimodal clinical synthesis when connected, automatically distilling verified answers into local CPU memory.
                    </p>
                  </div>
                </div>

                {/* 2nd Priority: Local Ollama / LM Studio */}
                <div className={`p-3 rounded-xl border flex items-start gap-3 ${effectiveDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50/80 border-slate-200'}`}>
                  <div className="w-7 h-7 rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0 font-bold text-xs">
                    2nd
                  </div>
                  <div className="min-w-0">
                    <h4 className={`font-bold text-xs ${effectiveDarkMode ? 'text-white' : 'text-slate-900'}`}>Local Edge Node (Ollama / LM Studio)</h4>
                    <p className={`text-[11px] mt-0.5 leading-snug ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                      Automatically connects to a local workstation LLM when available on the device network.
                    </p>
                  </div>
                </div>

                {/* 3rd Priority: Electron Local Medical AI */}
                <div className={`p-3 rounded-xl border flex items-start gap-3 ${effectiveDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50/80 border-slate-200'}`}>
                  <div className="w-7 h-7 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0 font-bold text-xs">
                    ML
                  </div>
                  <div className="min-w-0">
                    <h4 className={`font-bold text-xs ${effectiveDarkMode ? 'text-white' : 'text-slate-900'}`}>Electron Local Medical AI ({cpuStats.huggingfaceDatasetsCount || 0} HF + Clinical Nodes)</h4>
                    <p className={`text-[11px] mt-0.5 leading-snug ${effectiveDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                      Trained with TensorFlow.js over Hugging Face medical datasets, UCG 2023, WHO medicines, nature/ecology, 20+ languages, and your corrections.
                    </p>
                  </div>
                </div>
              </div>

              {/* Admin-Only Database Model Archive & Download */}
              {isAdminUser && (
                <div className={`mb-4 p-3.5 rounded-2xl border ${
                  effectiveDarkMode
                    ? 'bg-emerald-950/25 border-emerald-500/30 text-slate-100'
                    : 'bg-emerald-50 border-emerald-200 text-slate-900'
                }`}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                      effectiveDarkMode ? 'text-emerald-300' : 'text-emerald-800'
                    }`}>
                      <ShieldCheck size={14} />
                      <span>Admin Electron Database Vault</span>
                    </span>
                    {dbModelInfo && (
                      <span className={`text-[10px] font-mono tabular-nums ${
                        effectiveDarkMode ? 'text-emerald-300/90' : 'text-emerald-700'
                      }`}>
                        {dbModelInfo.model_name || 'Electron'} v{dbModelInfo.version} • {dbModelInfo.dataset_count} datasets
                      </span>
                    )}
                  </div>
                  <p className={`text-[11px] mb-2.5 leading-snug ${
                    effectiveDarkMode ? 'text-slate-300' : 'text-slate-600'
                  }`}>
                    Save Electron&apos;s trained TensorFlow.js weights and all Hugging Face, clinical, nature, and greeting datasets to the backend database or download the verified bundle.
                  </p>
                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                    <button
                      type="button"
                      disabled={dbModelBusy !== null}
                      onClick={async () => {
                        try {
                          setDbModelBusy('publish');
                          const published = await api.ai.publishAdminLocalModel();
                          if (published?.model) setDbModelInfo(published.model);
                          showTemporaryNotice(`Synced Electron v${published.model?.version || ''} (${published.model?.dataset_count || cpuStats.corpusDocuments} datasets) to database`);
                        } catch (err: any) {
                          showTemporaryNotice(err.message || 'Admin permission required');
                        } finally {
                          setDbModelBusy(null);
                        }
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                        effectiveDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-white hover:bg-slate-100 text-slate-900 border border-slate-300'
                      }`}
                    >
                      <Layers size={13} />
                      <span>{dbModelBusy === 'publish' ? 'Saving to DB...' : 'Sync Electron to DB'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={dbModelBusy !== null}
                      onClick={async () => {
                        try {
                          setDbModelBusy('download');
                          const res = await api.ai.downloadAdminLocalModel(dbModelInfo?.id);
                          showTemporaryNotice(`Downloaded ${res.filename} (${Math.round(res.sizeBytes / 1024)} KB)`);
                        } catch (err: any) {
                          showTemporaryNotice(err.message || 'Admin authorization required to download Electron');
                        } finally {
                          setDbModelBusy(null);
                        }
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download size={13} />
                      <span>{dbModelBusy === 'download' ? 'Downloading...' : 'Download Electron (.json)'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className={`flex items-center gap-2 pt-3 border-t flex-wrap sm:flex-nowrap ${effectiveDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                <button
                  type="button"
                  disabled={isRetrainingCpu}
                  onClick={async () => {
                    setIsRetrainingCpu(true);
                    try {
                      const res = await trainElectronDeepModelWithTfjs(5);
                      setCpuStats(res.stats);
                      showTemporaryNotice(`Electron TensorFlow.js updated (${res.stats.epochsTrained} epochs · ${Math.round(res.stats.lastAccuracy * 100)}% acc)`);
                    } finally {
                      setIsRetrainingCpu(false);
                    }
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Cpu size={14} />
                  <span>{isRetrainingCpu ? 'Training Electron (TF.js)...' : 'Train Electron (TF.js)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowBrainModal(false);
                    setShowDownloadModal(true);
                  }}
                  className={`py-2.5 px-3.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    effectiveDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                  }`}
                >
                  <Download size={13} />
                  <span>Install App</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const s = await detectIntelligentBrainStatus();
                    setBrainStatus(s);
                    setCpuStats(getLocalCpuStats());
                  }}
                  className={`py-2.5 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    effectiveDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900'
                  }`}
                  title="Refresh connectivity probe"
                >
                  <RefreshCw size={13} />
                  <span>Test Link</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 10. INTELLIGENT EHR SOAP & REFERRAL MODAL                   */}
      {/* ─────────────────────────────────────────────────────────── */}
      <IntelligentSOAPReferralModal
        isOpen={showSOAPModal}
        onClose={() => setShowSOAPModal(false)}
        messages={messages}
        vitals={liveVitals}
        user={user}
        activeAgentName={activeAgent.name}
        onSendToChat={(text) => handleSendMessage(text)}
      />

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 11. HEAVY MULTI-DEVICE DOWNLOAD & INTELLIGENCE SUITE MODAL   */}
      {/* ─────────────────────────────────────────────────────────── */}
      <DownloadAppModal
        isOpen={showDownloadModal}
        onClose={() => setShowDownloadModal(false)}
        onInstalled={() => {
          showTemporaryNotice("Doctorian package successfully launched!");
        }}
      />

      {/* ─────────────────────────────────────────────────────────── */}
      {/* 12. EXECUTIVE OPERATIONS SETTINGS & FEATURE BUTTONS MODAL    */}
      {/* ─────────────────────────────────────────────────────────── */}
      <AppOperationsSettingsModal
        isOpen={showOperationsSettingsModal}
        onClose={() => setShowOperationsSettingsModal(false)}
        isDarkMode={effectiveDarkMode}
      />
    </div>
  );
};
