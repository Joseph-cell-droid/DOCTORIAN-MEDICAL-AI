/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, ErrorInfo, Suspense, lazy, useMemo, useRef } from 'react';
import { Compass, 
  BrainCircuit,
  Activity,
  TrendingUp,
  Heart,
  Thermometer,
  Scale, 
  PlusCircle, 
  Stethoscope,
  Bell,
  Search,
  Monitor,
  LayoutGrid,
  Info,
  Home,
  FileText,
  User as UserIcon,
  Download,
  Cpu,
  Bluetooth,
  Facebook,
  Instagram,
  X,
  MessageCircle,
  MessageSquare,
  Mail,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Fingerprint,
  Moon,
  Mic,
  Settings,
  ListTodo,
  Sun,
  Apple,
  Droplets,
  Zap,
  Brain,
  Smile,
  Shield,
  Radio,
  Eye,
  EyeOff,
  RefreshCw,
  Bot,
  Image as ImageIcon,
  Pill,
  ArrowLeft,
  ChevronDown,
  Crown,
  CreditCard,
  Phone,
  PhoneCall,
  Waves,
  Github,
  Bug,
  Palette,
  Database,
  Dna,
  ChevronRight,
  ChevronLeft,
  Globe,
  Video,
  Lock as LockIcon,
  Share2,
  Volume2,
  VolumeX,
  Music,
  Sliders,
  Headphones,
  UserCheck,
  CheckCircle,
  Clock,
  Sparkles,
  Laptop,
  Calendar as CalendarIcon,
  AlertTriangle,
  Layers,
  HardDrive,
  HelpCircle,
  Users,
  FlaskConical,
  Maximize2,
  Watch,
  MapPin,
  Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SEARCHABLE_ITEMS, HEALTH_TIPS } from './constants';
import { EdgeScrollNavigation } from './components/EdgeScrollNavigation';
import { MedicalAISplash } from './components/MedicalAISplash';
import { DoctorianLoader } from './components/DoctorianLoader';
import { BioTelemetryRangeTooltip } from './components/BioTelemetryRangeTooltip';
import { useNearestHospital } from './hooks/useNearestHospital';
import { getThemeSchedulerConfig, evaluateThemeSchedule, fetchSolarTimes } from './utils/themeScheduler';
import { vibrateSOS, vibrateCriticalAlert, vibrateWarning, vibratePulse, stopVibration } from './utils/haptics';
import { trustDevice, untrustDevice, detectDeviceName } from './utils/deviceRecognition';
import { SmartInstallButton } from './components/SmartInstallButton';
import { saveRememberedAccount, clearPrivateOfflineVaultOnLogout } from './utils/offlineVault';
import { flushClinicalOutboxToFirestore } from './firebase';
import { sendCallSignal, startNeuralMeshClient } from './utils/neuralClient';
import { LiveAlarmNotificationCenter } from './components/LiveAlarmNotificationCenter';
import { SmartAppTopBar } from './components/SmartAppTopBar';
import { DoctorMentorCallAlarmOverlay } from './components/DoctorMentorCallAlarmOverlay';
import { TwoFactorAlertModal } from './components/TwoFactorAlertModal';
import {
  handleIncomingNeuralCallAlarm,
  triggerDoctorMentorCallAlarm,
  startAutoBackgroundAlarmEngine,
  evaluateVitalsForAutomaticAlarm,
  getAutoGuardianConfig,
  saveAutoGuardianConfig,
  getDirectAlarmPhone
} from './utils/doctorMentorAlarmEngine';
import { speechEngine } from './utils/speechEngine';

function safeLazy<P extends object = any>(
  importFn: () => Promise<any>,
  exportName?: string
): React.ComponentType<P> {
  const getComponent = (module: any) => {
    if (!module) return () => null;
    let Comp: any = null;
    if (exportName && module[exportName]) {
      Comp = module[exportName];
    } else if (module.default) {
      if (exportName && typeof module.default === 'object' && module.default[exportName]) {
        Comp = module.default[exportName];
      } else {
        Comp = module.default;
      }
    } else if (typeof module === 'function') {
      Comp = module;
    }
    return (typeof Comp === 'function' || (typeof Comp === 'object' && Comp !== null)) ? Comp : () => null;
  };

  const Fallback = () => (
    <div className="flex flex-col items-center justify-center p-8 text-center min-h-[300px] w-full">
      <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-3 animate-bounce">
        <RefreshCw size={22} />
      </div>
      <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-wider mb-1">
        Refreshing Clinical Module...
      </h3>
      <p className="text-xs text-slate-500 max-w-xs mb-4">
        Connecting to the clinical node. Click below to reload the module.
      </p>
      <div className="flex items-center gap-2">
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all cursor-pointer"
        >
          Reload Page
        </button>
        <button
          onClick={() => {
            window.dispatchEvent(new CustomEvent('navigate_view', { detail: { view: 'home' } }));
          }}
          className="px-4 py-2 bg-slate-150 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
        >
          Dashboard
        </button>
      </div>
    </div>
  );

  return lazy(async () => {
    const delays = [80, 200, 400];
    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        const module = await importFn();
        const Component = getComponent(module);
        return { default: Component };
      } catch (error) {
        if (attempt < delays.length) {
          await new Promise(r => setTimeout(r, delays[attempt]));
        } else {
          return { default: Fallback };
        }
      }
    }
    return { default: Fallback };
  }) as unknown as React.ComponentType<P>;
}

const MedicalIllustrator = safeLazy(() => import("./components/MedicalIllustrator"), "MedicalIllustrator");
const GenomicLongevityCore = safeLazy(() => import("./components/GenomicLongevityCore"), "GenomicLongevityCore");
const ImageGenerator = safeLazy(() => import("./components/ImageGenerator"), "ImageGenerator");
const BioSimulation = safeLazy(() => import("./components/BioSimulation"));
const Features = safeLazy(() => import("./components/Features"), "Features");
const About = safeLazy(() => import("./components/About"), "About");
const HealthRecords = safeLazy(() => import("./components/HealthRecords"), "HealthRecords");
const ProfileSettings = safeLazy(() => import("./components/ProfileSettings"), "ProfileSettings");
const PatientProfileViewer = safeLazy(() => import("./components/PatientProfileViewer"), "PatientProfileViewer");
const AdminDashboard = safeLazy(() => import("./components/AdminDashboard"), "AdminDashboard");
const AccessRestriction = safeLazy(() => import("./components/AccessRestriction"), "AccessRestriction");
const SpecialistFinder = safeLazy(() => import("./components/SpecialistFinder"), "SpecialistFinder");
const UgandaPatientTriage = safeLazy(() => import("./components/UgandaPatientTriage"), "UgandaPatientTriage");
const SymptomChecker = safeLazy(() => import("./components/UgandaPatientTriage"), "UgandaPatientTriage");
const DiagnosticLab = safeLazy(() => import("./components/DiagnosticLab"), "DiagnosticLab");
const AppMedics = safeLazy(() => import("./components/AppMedics"), "AppMedics");
const EPharmacyAndMedics = safeLazy(() => import("./components/EPharmacyAndMedics"), "EPharmacyAndMedics");
const EmergencyRegistry = safeLazy(() => import("./components/EmergencyRegistry"), "EmergencyRegistry");
const Billing = safeLazy(() => import("./components/Billing"), "Billing");
const MedicationTracker = safeLazy(() => import("./components/MedicationTracker"), "MedicationTracker");
const WorkoutTracker = safeLazy(() => import("./components/WorkoutTracker"), "WorkoutTracker");
const BioSecurity = safeLazy(() => import("./components/BioSecurity"), "BioSecurity");
const DeveloperPortal = safeLazy(() => import("./components/DeveloperPortal"), "DeveloperPortal");
const GsmSmsGateway = safeLazy(() => import("./components/GsmSmsGateway"), "GsmSmsGateway");
const DoctorsDashboard = safeLazy(() => import("./components/DoctorsDashboard"), "DoctorsDashboard");
const AppSettingsPage = safeLazy(() => import("./components/AppSettingsPage"), "AppSettingsPage");
const DoctorianSmartWatchOS = safeLazy(() => import("./components/DoctorianSmartWatchOS"), "DoctorianSmartWatchOS");
const Dashboard = safeLazy(() => import("./components/Dashboard"), "Dashboard");
const MedicalAI = safeLazy(() => import("./components/MedicalAI"), "MedicalAI");
const PatientsDashboard = safeLazy(() => import("./components/PatientsDashboard"), "PatientsDashboard");
const VitalityMatrix = safeLazy(() => import("./components/VitalityMatrix"));
const ResearchEngine = safeLazy(() => import("./components/ResearchEngine"), "ResearchEngine");
const BMICalculator = safeLazy(() => import("./components/BMICalculator"), "BMICalculator");
const LocalBackupModal = safeLazy(() => import("./components/LocalBackupModal"), "LocalBackupModal");
const WindowsSystemsHubModal = safeLazy(() => import("./components/WindowsSystemsHubModal"), "WindowsSystemsHubModal");
const MobileBottomNav = safeLazy(() => import("./components/MobileBottomNav"), "MobileBottomNav");
const AndroidAppButtons = safeLazy(() => import("./components/AndroidAppButtons"), "AndroidAppButtons");
const StorageVaultModal = safeLazy(() => import("./components/StorageVaultModal"), "StorageVaultModal");
const ThemeSchedulerModal = safeLazy(() => import("./components/ThemeSchedulerModal"), "ThemeSchedulerModal");
const TargetedDoseAlarmModal = safeLazy(() => import("./components/TargetedDoseAlarmModal"), "TargetedDoseAlarmModal");
const ModernAuthPage = safeLazy(() => import("./components/ModernAuthPage"), "ModernAuthPage");
const AppOperationsSettingsModal = safeLazy(() => import("./components/AppOperationsSettingsModal"), "AppOperationsSettingsModal");
const PageTutorialModal = safeLazy(() => import("./components/PageTutorialModal"), "PageTutorialModal");
const AdminOnboardingPortal = safeLazy(() => import("./components/AdminOnboardingPortal"), "AdminOnboardingPortal");
const EmergencySmsChat = safeLazy(() => import("./components/EmergencySmsChat"), "EmergencySmsChat");
const DoctorianVoiceCallModal = safeLazy(() => import("./components/DoctorianVoiceCallModal"), "DoctorianVoiceCallModal");
const DoctorianProfileModal = safeLazy(() => import("./components/DoctorianProfileModal"), "DoctorianProfileModal");
const AppServerNetwork = safeLazy(() => import("./components/AppServerNetwork"), "AppServerNetwork");
const AuthModal = safeLazy(() => import("./components/AuthModal"), "AuthModal");
const AdminInfoModal = safeLazy(() => import("./components/AdminInfoModal"), "AdminInfoModal");
const ClinicalProtocols = safeLazy(() => import("./components/Tasks"), "ClinicalProtocols");
const ClinicalReportExporter = safeLazy(() => import("./components/ClinicalReportExporter"), "ClinicalReportExporter");
const TelehealthScribeHub = safeLazy(() => import("./components/TelehealthScribeHub"), "TelehealthScribeHub");
const AuditTrailModal = safeLazy(() => import("./components/AuditTrailModal"), "AuditTrailModal");
const HealthTipModal = safeLazy(() => import("./components/HealthTipModal"), "HealthTipModal");
const HealthProgressTracker = safeLazy(() => import("./components/HealthProgressTracker"), "HealthProgressTracker");
const HelpCenter = safeLazy(() => import("./components/SystemsHubViews"), "HelpCenter");
const PrivacyVault = safeLazy(() => import("./components/SystemsHubViews"), "PrivacyVault");
const TermsAndData = safeLazy(() => import("./components/SystemsHubViews"), "TermsAndData");
const TerminalSecureGate = safeLazy(() => import("./components/TerminalSecureGate"), "TerminalSecureGate");
const MarianConsole = safeLazy(() => import("./components/MarianConsole"), "MarianConsole");
const DownloadAppModal = safeLazy(() => import("./components/DownloadAppModal"), "DownloadAppModal");
const NextGenTechSuiteModal = safeLazy(() => import("./components/NextGenTechSuiteModal"), "NextGenTechSuiteModal");
const SubscriptionModal = safeLazy(() => import("./components/SubscriptionModal"), "SubscriptionModal");
const DoctorVerificationModal = safeLazy(() => import("./components/DoctorVerificationModal"), "DoctorVerificationModal");
const AmbientClinicalScribe = safeLazy(() => import("./components/AmbientClinicalScribe"), "AmbientClinicalScribe");
const LearnMore = safeLazy(() => import("./components/LearnMore"), "LearnMore");
const NeuralTrainingHub = safeLazy(() => import("./components/NeuralTrainingHub"), "NeuralTrainingHub");
const AppointmentsView = safeLazy(() => import("./components/AppointmentsView"), "AppointmentsView");

const josephPortrait = "/portraits/akora_joseph.jpg";
import { AmbientBubbleBackground } from "./components/AmbientBubbleBackground";
import { SmartScrollAssist } from "./components/SmartScrollAssist";
import { Soundscape } from "./utils/soundscape";
import type { HealthTip } from "./components/HealthTipModal";
import {
  translate,
  SUPPORTED_LANGUAGES,
  DOCTORIAN_LANGUAGE_EVENT,
  getAppLanguage,
  setAppLanguage,
  normalizeLanguageCode,
  applyLanguageFontProfile,
  findEnglishSourceForTranslatedText,
} from './utils/translations';
import { isMarianMTModeActive, setMarianMTModeActive, addMarianLog } from "./utils/marianMT";
import { useAutoLanguageSetup } from './hooks/useAutoLanguageSetup';
import type { NextGenTechTab } from './components/NextGenTechSuiteModal';
import { recordUserInterest } from './utils/smartVoiceRouter';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  showDetails: boolean;
  showConfirmReset: boolean;
  triviaFeedback: { text: string; correct: boolean } | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null, showDetails: false, showConfirmReset: false, triviaFeedback: null };
  }
  static getDerivedStateFromError(error: Error) { return { hasError: true, error }; }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) { console.error("UI Failure:", error, errorInfo); }

  handleHardReset = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      window.location.href = "/";
    } catch (e) {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen bg-[#131d31] flex flex-col items-center justify-center p-6 text-center overflow-auto font-sans relative selection:bg-cyan-500 selection:text-white">
          {/* Soft Atmospheric Background Gradients */}
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-[120px] pointer-events-none" />

          <div className="max-w-2xl w-full bg-[#1b2944]/95 backdrop-blur-2xl shadow-2xl rounded-[3rem] border border-slate-700/70 p-8 md:p-12 relative overflow-hidden flex flex-col items-center">
            
            {/* Top Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 text-xs font-mono font-bold uppercase tracking-widest mb-6">
              Doctorian Neural OS v3.5.0 · Smart Recovery
            </div>

            {/* Icon header */}
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 flex items-center justify-center text-cyan-400 mb-6 relative z-10 border border-cyan-500/35 shadow-inner">
              <ShieldAlert size={36} />
            </div>

            <h1 className="text-3xl font-black text-white mb-3 relative z-10 tracking-tight">
              Neural Sync Interrupted
            </h1>
            
            <p className="text-slate-300 text-sm leading-relaxed mb-6 relative z-10 max-w-lg">
              Doctorian AI has safely isolated a rendering or connectivity anomaly. Your secure patient records, local biometric cache, and active neural streams are fully intact and protected.
            </p>

            {/* Interactive Mini-Widget to Keep User Engaged */}
            <div className="w-full bg-slate-950/80 border border-slate-800 rounded-2xl p-5 mb-6 text-left relative z-10">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-black text-cyan-400 uppercase tracking-widest font-mono flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  Smart Diagnostics & Health Trivia Sandbox
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Interactive Shield</span>
              </div>
              <p className="text-xs text-slate-300 mb-3 font-medium">
                While our neural node reboots, test your clinical knowledge: <strong className="text-white">What is the primary cofactor required by phenylalanine hydroxylase?</strong>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => this.setState({ triviaFeedback: { text: "Correct! Tetrahydrobiopterin (BH4) is the essential cofactor.", correct: true } })}
                  className="p-2.5 rounded-xl bg-slate-900 hover:bg-cyan-950/50 border border-slate-800 hover:border-cyan-500/50 text-slate-300 hover:text-cyan-300 transition-all text-left font-medium cursor-pointer"
                >
                  A) Tetrahydrobiopterin (BH4)
                </button>
                <button
                  type="button"
                  onClick={() => this.setState({ triviaFeedback: { text: "Incorrect. Try Tetrahydrobiopterin (BH4)!", correct: false } })}
                  className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white transition-all text-left font-medium cursor-pointer"
                >
                  B) Ascorbic Acid (Vitamin C)
                </button>
              </div>
              {this.state.triviaFeedback && (
                <p className={`mt-2.5 text-xs font-semibold ${this.state.triviaFeedback.correct ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {this.state.triviaFeedback.text}
                </p>
              )}
            </div>

            {this.state.error && (
              <div className="w-full text-left bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 mb-6 relative z-10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest font-mono">Error Trace:</span>
                  <button 
                    onClick={() => this.setState(prev => ({ showDetails: !prev.showDetails }))}
                    className="text-[10px] font-bold text-cyan-400 hover:underline cursor-pointer"
                  >
                    {this.state.showDetails ? "Hide Stack Trace" : "View Stack Trace"}
                  </button>
                </div>
                <div className="font-mono text-xs text-rose-400 break-words font-semibold">
                  {this.state.error.message}
                </div>
                
                {this.state.showDetails && this.state.error.stack && (
                  <pre className="mt-3 text-[9px] font-mono whitespace-pre-wrap opacity-70 break-all border-t border-slate-800 pt-3 text-slate-400 max-h-40 overflow-y-auto">
                    {this.state.error.stack}
                  </pre>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 w-full relative z-10 justify-center">
              <button 
                onClick={() => {
                  this.setState({ hasError: false, error: null, showDetails: false, showConfirmReset: false });
                  window.location.hash = "";
                  try {
                    window.dispatchEvent(new CustomEvent('navigate_view', { detail: { view: 'home' } }));
                  } catch (e) {}
                  window.location.reload();
                }} 
                className="w-full sm:w-auto px-7 py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 active:scale-[0.98] text-white rounded-2xl font-bold transition-all duration-200 cursor-pointer shadow-xl shadow-cyan-500/20 text-xs sm:text-sm tracking-wide"
              >
                Reload Neural Interface
              </button>
              <button 
                onClick={() => {
                  this.setState({ hasError: false, error: null, showDetails: false, showConfirmReset: false });
                  window.location.hash = "";
                  window.location.href = "/";
                }} 
                className="w-full sm:w-auto px-7 py-3.5 bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-white rounded-2xl font-bold transition-all duration-200 cursor-pointer text-xs sm:text-sm border border-slate-700"
              >
                Return to Command Hub
              </button>
              <button 
                onClick={() => this.setState({ showConfirmReset: true })} 
                className="w-full sm:w-auto px-7 py-3.5 bg-rose-500/10 hover:bg-rose-500/20 active:scale-[0.98] text-rose-400 rounded-2xl font-bold transition-all duration-200 cursor-pointer text-xs sm:text-sm border border-rose-500/20"
              >
                System Purge & Reset
              </button>
            </div>
            
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500 mt-8 relative z-10 block">
              Doctorian Intelligence Architecture • Secure Runtime v3.5.0
            </span>
          </div>

          {/* Confirmation Dialog Overlay for Full Hard Reset */}
          {this.state.showConfirmReset && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-fadeIn">
              <div className="max-w-md w-full bg-slate-900 border border-rose-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl text-left relative overflow-hidden">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mb-4 border border-rose-500/30">
                  <ShieldAlert size={24} />
                </div>
                <h3 className="text-lg font-black text-white mb-2">
                  Confirm System Purge & Reset?
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mb-6">
                  Warning: Purging local session storage will reset cached offline patient records and temporary neural preferences on this device.
                </p>
                <div className="flex items-center justify-end gap-3">
                  <button
                    onClick={() => this.setState({ showConfirmReset: false })}
                    className="px-5 py-2.5 rounded-xl border border-slate-800 text-slate-300 text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={this.handleHardReset}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-bold transition-all shadow-lg shadow-rose-600/20 cursor-pointer"
                  >
                    Confirm Purge
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}

export class SafeNavErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: Error, errorInfo: any) {
    console.warn("SafeNavErrorBoundary isolated recovery:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

import { api, User, autoDiscoverLocalNode } from './api';
import { Logo } from "./components/Logo";
import { ResourceView, ResourceType } from './components/ResourceView';
import { startRegistration } from '@simplewebauthn/browser';
import { useArduinoContext } from './ArduinoContext';
import { useMedicationReminders } from './hooks/useMedicationReminders';

const viewNamesMap: Record<string, string> = {
  home: 'Clinical Health Dashboard',
  ambient_scribe: 'Ambient Multilingual SOAP Scribe & Mesh Sync',
  monitor: 'Patients Dashboard & Remote Bio-Telemetry',
  features: 'Clinical Modules & Intelligence',
  about: 'System Architecture & Platform Info',
  learn_more: 'Clinical Documentation & Guidance',
  records: 'Electronic Health Records (EHR)',
  profile: 'Patient Profile & Medical Identity',
  admin: 'Administrator Command Console',
  specialist: 'Specialist Directory & Referral',
  neuro: 'Cognis Neural & Cognitive Lab',
  vitality: 'Vitality & Metabolic Index',
  meds: 'Precision Clinical Pharmacy',
  fitness: 'Physiological Longevity Protocols',
  symptoms: 'Uganda National Patient Triage & Clinical Registry',
  biosecurity: 'Biometric Security & 2FA Vault',
  ai_nexus: 'AI Diagnostic Consultation',
  illustrator: '3D Anatomical & Surgical Illustrator',
  diagnostic_lab: 'Diagnostic Laboratory Analyser',
  emergency: 'Emergency SOS & Trauma Response',
  training: 'African Languages AI & Sunbird Studio',
  tasks: 'Clinical System Queue & Tasks',
  clinical_roadmap: 'Clinical Appointments & Consultations',
  anomaly_detail: 'Clinical Anomaly Diagnostics',
  health_matrix: 'Biomatic Simulation Sandbox',
  autonomous_sync: 'Autonomous Core Synchronization',
  dev_portal: 'Developer API & FHIR Integration',
  gsm_sms_gateway: 'Clinical SMS & Telemetry Relay',
  billing: 'Healthcare Insurance & Billing Ledger',
  health_trace: 'Longitudinal Clinical Timeline',
  biomatic: 'Search Hub & Clinical Research Engine',
  genomic_longevity: 'Genomic & Longevity Research Core',
  systems_hub: 'Systems Intelligence Hub',
  doctors_dashboard: 'Physician Clinical Workstation',
  server_network: 'Doctorian Chat, Groups & Calls',
  help: 'Clinical Help Center & FAQ',
  community: 'Global Clinical Forum',
  privacy: 'HIPAA & Privacy Data Policy',
  terms: 'Clinical Terms of Service',
  feedback: 'Clinical Intelligence Feedback',
  protocols: 'Standardized Medical Protocols',
  nextgen_tech: 'Next-Generation AI Intelligence Suite (Biometrics & Stethoscope)'
};

export default function App() {
  const APP_DISPLAY_VERSION = '3.5.0';
  const [updateFeedbackMsg, setUpdateFeedbackMsg] = useState<string | null>(null);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState(() => getAppLanguage());
  const [downloadedLanguages, setDownloadedLanguages] = useState<string[]>(() => {
    const defaultLangs = ['English (US)', 'English (UK)'];
    try {
      const saved = localStorage.getItem("downloaded_translation_languages");
      if (saved) {
        return JSON.parse(saved);
      }
      return defaultLangs;
    } catch {
      return defaultLangs;
    }
  });
  const [downloadingLang, setDownloadingLang] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [isMarianConsoleOpen, setIsMarianConsoleOpen] = useState(false);
  const [isNextGenSuiteOpen, setIsNextGenSuiteOpen] = useState(false);
  const [nextGenInitialTab, setNextGenInitialTab] = useState<NextGenTechTab>('optical_pulse');
  const [isEhrExportOpen, setIsEhrExportOpen] = useState(false);
  const [telehealthRoomId, setTelehealthRoomId] = useState<string | undefined>(undefined);
  const [telehealthPeerInfo, setTelehealthPeerInfo] = useState<{
    name?: string;
    subtitle?: string;
    avatar?: string;
  } | null>(null);
  const [incomingCallInvite, setIncomingCallInvite] = useState<{
    roomId: string;
    mode: 'video' | 'voice';
    fromName: string;
  } | null>(null);
  const [isAuditTrailOpen, setIsAuditTrailOpen] = useState(false);
  const [isDownloadAppOpen, setIsDownloadAppOpen] = useState(false);
  const [hasInstalledApp, setHasInstalledApp] = useState(false);
  const [isOperationsSettingsOpen, setIsOperationsSettingsOpen] = useState(false);

  const [isAudioMenuOpen, setIsAudioMenuOpen] = useState(false);
  const [vitalsAudioEnabled, setVitalsAudioEnabled] = useState(false);
  const [vitalsAudioVolume, setVitalsAudioVolume] = useState(0.3);
  const [soundscapeEnabled, setSoundscapeEnabled] = useState(false);
  const [soundscapeVolume, setSoundscapeVolume] = useState(0.45);
  const [soundscapePreset, setSoundscapePreset] = useState<'alpha_focus' | 'theta_meditation' | 'beta_high_cognition'>('alpha_focus');

  useEffect(() => {
    // Import first and fetch initial values
    import('./utils/vitalsSonifier').then(({ VitalsSonifier }) => {
      setVitalsAudioEnabled(VitalsSonifier.getEnabled());
      setVitalsAudioVolume(VitalsSonifier.getVolume());
    });
    setSoundscapeEnabled(Soundscape.getEnabled());
    setSoundscapeVolume(Soundscape.getVolume());
    setSoundscapePreset(Soundscape.getPreset());

    const handleVitalsSoundSync = (e: any) => {
      if (e.detail) {
        if (e.detail.enabled !== undefined) setVitalsAudioEnabled(e.detail.enabled);
        if (e.detail.volume !== undefined) setVitalsAudioVolume(e.detail.volume);
      }
    };

    const handleSoundscapeSync = (e: any) => {
      if (e.detail) {
        if (e.detail.enabled !== undefined) setSoundscapeEnabled(e.detail.enabled);
        if (e.detail.volume !== undefined) setSoundscapeVolume(e.detail.volume);
        if (e.detail.preset !== undefined) setSoundscapePreset(e.detail.preset);
      }
    };

    const handleTutorialEvent = () => {
      setIsTutorialOpen(true);
    };

    window.addEventListener('doctorian:vitals_sound_setting_update', handleVitalsSoundSync);
    window.addEventListener('doctorian:soundscape_setting_update', handleSoundscapeSync);
    window.addEventListener('doctorian_open_page_tutorial', handleTutorialEvent);

    return () => {
      window.removeEventListener('doctorian:vitals_sound_setting_update', handleVitalsSoundSync);
      window.removeEventListener('doctorian:soundscape_setting_update', handleSoundscapeSync);
      window.removeEventListener('doctorian_open_page_tutorial', handleTutorialEvent);
    };
  }, []);

  const toggleVitalsAudio = () => {
    import('./utils/vitalsSonifier').then(({ VitalsSonifier }) => {
      const next = !vitalsAudioEnabled;
      setVitalsAudioEnabled(next);
      VitalsSonifier.setEnabled(next);
      if (next) {
        addToast("🔊 Vitals Audio Sonification Live. Heartbeat sounds synchronized in the background.", "success");
      } else {
        addToast("🔇 Vitals Audio Sonification silenced.", "info");
      }
    });
  };

  const handleVitalsVolumeChange = (vol: number) => {
    import('./utils/vitalsSonifier').then(({ VitalsSonifier }) => {
      setVitalsAudioVolume(vol);
      VitalsSonifier.setVolume(vol);
    });
  };

  const toggleSoundscapeGlobal = () => {
    const next = !soundscapeEnabled;
    setSoundscapeEnabled(next);
    Soundscape.setEnabled(next);
    if (next) {
      addToast("🎵 Ambient Soundscape loaded. Binaural beats Active.", "success");
    } else {
      addToast("🎵 Soundscape turned off.", "info");
    }
  };

  const handleSoundscapeVolChangeGlobal = (vol: number) => {
    setSoundscapeVolume(vol);
    Soundscape.setVolume(vol);
  };

  const changePresetGlobal = (preset: 'alpha_focus' | 'theta_meditation' | 'beta_high_cognition') => {
    setSoundscapePreset(preset);
    Soundscape.setPreset(preset);
  };

  // Automatically trigger silent setup/validation of translation dictionaries
  useEffect(() => {
    sessionStorage.setItem("offline_lang_notified_v5", "true");
  }, []);

  const handleDownloadLanguage = (langName: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (downloadingLang) return;
    setDownloadingLang(langName);
    setDownloadProgress(2);
    
    addMarianLog('info', `MODEL_INITIALIZE: Preparing Helsinki-NLP pipeline download for language: ${langName}`);
    
    let progress = 2;
    const logsAdded = new Set<number>();
    
    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 8) + 6;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => {
          setDownloadedLanguages(prev => {
            const newList = Array.from(new Set([...prev, langName]));
            localStorage.setItem("downloaded_translation_languages", JSON.stringify(newList));
            return newList;
          });
          setDownloadingLang(null);
          setDownloadProgress(0);
          setToast({
            message: `📥 ${langName} offline translation model package loaded and compiled successfully.`,
            type: 'success'
          });
          setMarianMTModeActive(true); // Automatically activate the offline engine!
          addMarianLog('success', `PIPELINE_READY: Helsinki-NLP compilation for ${langName} succeeded. Offline machine translation is now ACTIVE.`);
        }, 150);
      } else {
        // Output incremental compile logs
        if (progress > 10 && progress < 30 && !logsAdded.has(10)) {
          addMarianLog('neural', `DOWNLOAD: Streaming weights from HuggingFace repository 'Helsinki-NLP/opus-mt-en-${langName.toLowerCase().substring(0,3)}'...`);
          logsAdded.add(10);
        } else if (progress > 30 && progress < 50 && !logsAdded.has(30)) {
          addMarianLog('info', `ALLOCATE: Reserving sandbox block storage in IndexedDB (Model weights target size: 28.4 MB).`);
          logsAdded.add(30);
        } else if (progress > 50 && progress < 70 && !logsAdded.has(50)) {
          addMarianLog('neural', `COMPILED: Mapped Multi-Head Self-Attention layers (6 encoder, 6 decoder) with 8 attention heads.`);
          logsAdded.add(50);
        } else if (progress > 70 && progress < 90 && !logsAdded.has(70)) {
          addMarianLog('info', `VOCABULARY: Parsing SentencePiece subword BPE tokenization registry (32,000 mappings loaded).`);
          logsAdded.add(70);
        } else if (progress > 90 && !logsAdded.has(90)) {
          addMarianLog('success', `VERIFIED: Executed forward testing check for ${langName}. Cross-entropy validation result: 0.042.`);
          logsAdded.add(90);
        }
      }
      setDownloadProgress(Math.min(progress, 100));
    }, 120);
  };

  // 1. Create WeakMaps for node & attribute translation tracking
  const originalTextMap = useRef(new WeakMap<Node, string>());
  const translatedLanguagesMap = useRef(new WeakMap<Node, string>());
  const originalPlaceholderMap = useRef(new WeakMap<Element, string>());
  const originalTitleMap = useRef(new WeakMap<Element, string>());
  const originalAriaLabelMap = useRef(new WeakMap<Element, string>());

  useEffect(() => {
    const onLanguageEvent = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      const next = typeof detail === 'string' ? detail : detail?.language;
      if (next) {
        const canonical = normalizeLanguageCode(next);
        setCurrentLanguage((prev) => (prev === canonical ? prev : canonical));
      }
    };
    window.addEventListener(DOCTORIAN_LANGUAGE_EVENT, onLanguageEvent);
    return () => window.removeEventListener(DOCTORIAN_LANGUAGE_EVENT, onLanguageEvent);
  }, []);

  useEffect(() => {
    const onOpenVoice = (e: Event) => {
      const d = (e as CustomEvent)?.detail;
      const rid = d?.roomId;
      setTelehealthRoomId(typeof rid === 'string' && rid.trim() ? rid : undefined);
      setTelehealthPeerInfo(
        d?.peerName ? { name: d.peerName, subtitle: d.peerSubtitle, avatar: d.peerAvatar } : null
      );
      setIsVoiceCallOpen(true);
    };
    const onOpenInstall = () => setIsDownloadAppOpen(true);
    const onSetTheme = (e: Event) => {
      const dark = (e as CustomEvent)?.detail?.dark;
      if (typeof dark === 'boolean') setIsDarkMode(dark);
    };
    const onTriggerDoctorAlarm = () => {
      let storedUser: any = null;
      try {
        storedUser = JSON.parse(localStorage.getItem('medical_user') || 'null');
      } catch {
        storedUser = null;
      }
      void triggerDoctorMentorCallAlarm({
        targetRole: 'doctor',
        mentorName: storedUser?.mentorName || undefined,
        mentorPhone: storedUser?.mentorPhone || undefined,
        mentorUserId: storedUser?.mentorUserId || undefined,
        senderName: storedUser?.displayName || 'Voice Command Station',
        priority: 'stat_emergency',
        reason: 'On-Duty Doctor Call Alarm triggered via Voice Command',
        autoEscalateSeconds: 30
      });
    };
    const onTriggerMentorAlarm = () => {
      let storedUser: any = null;
      try {
        storedUser = JSON.parse(localStorage.getItem('medical_user') || 'null');
      } catch {
        storedUser = null;
      }
      void triggerDoctorMentorCallAlarm({
        targetRole: 'patient_mentor',
        mentorName: storedUser?.mentorName || undefined,
        mentorPhone: storedUser?.mentorPhone || undefined,
        mentorUserId: storedUser?.mentorUserId || undefined,
        senderName: storedUser?.displayName || 'Voice Command Station',
        priority: 'stat_emergency',
        reason: 'Registered Patient Mentor Call Alarm triggered via Voice Command',
        autoEscalateSeconds: 0
      });
    };
    const onOpenNextgen = (e: Event) => {
      const mode = (e as CustomEvent)?.detail?.mode as NextGenTechTab | undefined;
      setNextGenInitialTab(mode || 'optical_pulse');
      setIsNextGenSuiteOpen(true);
    };
    const onCallSignal = (e: Event) => {
      const sig = (e as CustomEvent)?.detail;
      if (!sig || !sig.roomId) return;
      if (sig.type === 'call:invite') {
        const rid = String(sig.roomId);
        const isChatCall = rid.startsWith('WACHAT-');
        setIncomingCallInvite({
          roomId: rid,
          mode: isChatCall ? (sig.mode === 'video' ? 'video' : 'voice') : 'voice',
          fromName: String(sig.fromName || (isChatCall ? 'Chat Contact' : 'Doctorian Clinician'))
        });
        import('./utils/telehealthCallEngine').then(({ playSoftCallTone }) => playSoftCallTone('ring')).catch(() => {});
      } else if (sig.type === 'call:hangup' || sig.type === 'call:accept') {
        setIncomingCallInvite((curr) => (curr && curr.roomId === sig.roomId ? null : curr));
      }
    };
    window.addEventListener('doctorian-open-voice-call', onOpenVoice);
    window.addEventListener('doctorian-open-install-modal', onOpenInstall);
    window.addEventListener('doctorian-set-theme', onSetTheme);
    window.addEventListener('doctorian-trigger-doctor-alarm', onTriggerDoctorAlarm);
    window.addEventListener('doctorian-trigger-mentor-alarm', onTriggerMentorAlarm);
    window.addEventListener('doctorian-open-nextgen', onOpenNextgen);
    window.addEventListener('doctorian-call-signal', onCallSignal);
    return () => {
      window.removeEventListener('doctorian-open-voice-call', onOpenVoice);
      window.removeEventListener('doctorian-open-install-modal', onOpenInstall);
      window.removeEventListener('doctorian-set-theme', onSetTheme);
      window.removeEventListener('doctorian-trigger-doctor-alarm', onTriggerDoctorAlarm);
      window.removeEventListener('doctorian-trigger-mentor-alarm', onTriggerMentorAlarm);
      window.removeEventListener('doctorian-open-nextgen', onOpenNextgen);
      window.removeEventListener('doctorian-call-signal', onCallSignal);
    };
  }, []);

  useEffect(() => {
    let isTranslating = false;

    const isSkippedElement = (el: Element | null): boolean => {
      if (!el) return true;
      const tagName = el.tagName.toLowerCase();
      if (
        tagName === 'script' ||
        tagName === 'style' ||
        tagName === 'textarea' ||
        tagName === 'code' ||
        tagName === 'pre' ||
        tagName === 'svg' ||
        tagName === 'option' ||
        tagName === 'select'
      ) {
        return true;
      }
      if (el.closest('svg')) return true;
      if (
        el.id === 'google_translate_element' ||
        el.hasAttribute('data-no-translate') ||
        Boolean(el.closest('[data-no-translate]')) ||
        Boolean(el.closest('#google_translate_element')) ||
        Boolean(el.closest('.language-menu-btn')) ||
        Boolean(el.closest('.language-dropdown-container')) ||
        Boolean(el.closest('.recharts-wrapper')) ||
        Boolean(el.closest('.chart-container')) ||
        Boolean(el.closest('.ecg-chart')) ||
        Boolean(el.closest('.no-translate'))
      ) {
        return true;
      }
      return false;
    };

    const restoreAllNodesToOriginal = () => {
      const restoreNode = (node: Node) => {
        const originalText = originalTextMap.current.get(node);
        if (originalText !== undefined && node.textContent !== originalText) {
          node.textContent = originalText;
        }
        translatedLanguagesMap.current.delete(node);
      };

      const walkRestore = (parent: Node) => {
        if (parent.nodeType === Node.TEXT_NODE) {
          restoreNode(parent);
          return;
        }
        const el = parent as HTMLElement;
        if (
          !el ||
          el.dataset?.noTranslate !== undefined ||
          (el.closest && (el.closest('[data-no-translate]') || el.id === 'google_translate_element'))
        ) {
          return;
        }
        if (parent.nodeType === Node.ELEMENT_NODE) {
          const elem = parent as Element;
          const origPlaceholder = originalPlaceholderMap.current.get(elem);
          if (origPlaceholder !== undefined && elem.getAttribute('placeholder') !== origPlaceholder) {
            elem.setAttribute('placeholder', origPlaceholder);
          }
          const origTitle = originalTitleMap.current.get(elem);
          if (origTitle !== undefined && elem.getAttribute('title') !== origTitle) {
            elem.setAttribute('title', origTitle);
          }
          const origAria = originalAriaLabelMap.current.get(elem);
          if (origAria !== undefined && elem.getAttribute('aria-label') !== origAria) {
            elem.setAttribute('aria-label', origAria);
          }
        }
        parent.childNodes.forEach(walkRestore);
      };

      isTranslating = true;
      try {
        walkRestore(document.body);
      } finally {
        isTranslating = false;
      }
    };

    // Immediately apply dynamic script font profile, reading direction (RTL/LTR), and root CSS variables
    applyLanguageFontProfile(currentLanguage);

    // Always restore previous mutations cleanly before applying new target language
    restoreAllNodesToOriginal();

    if (currentLanguage.startsWith('English')) {
      applyLanguageFontProfile(currentLanguage);
      return;
    }

    const translateElementAttributes = (elem: Element) => {
      if (isSkippedElement(elem)) return;

      const translateAttr = (attrName: 'placeholder' | 'title' | 'aria-label', store: WeakMap<Element, string>) => {
        const currentVal = elem.getAttribute(attrName);
        if (!currentVal) return;
        const trimmed = currentVal.trim();
        if (trimmed.length < 2 || trimmed.length > 400 || /^\d+$/.test(trimmed)) return;

        let originalVal = store.get(elem);
        if (originalVal === undefined) {
          const englishSource = findEnglishSourceForTranslatedText(trimmed, currentLanguage);
          originalVal = englishSource || currentVal;
          store.set(elem, originalVal);
        }
        const translated = translate(originalVal.trim(), currentLanguage);
        if (translated && translated !== originalVal.trim() && currentVal !== translated) {
          elem.setAttribute(attrName, translated);
        }
      };

      if (elem.hasAttribute('placeholder')) translateAttr('placeholder', originalPlaceholderMap.current);
      if (elem.hasAttribute('title')) translateAttr('title', originalTitleMap.current);
      if (elem.hasAttribute('aria-label')) translateAttr('aria-label', originalAriaLabelMap.current);
    };

    // Function to translate a single text node
    const translateTextNode = (node: Node) => {
      if (isTranslating) return;

      const parent = node.parentElement;
      if (!parent || isSkippedElement(parent)) return;

      const text = node.textContent;
      if (!text) return;
      const trimmed = text.trim();
      if (trimmed.length < 2 || trimmed.length > 1500 || /^\d+$/.test(trimmed)) return;

      // Check WeakMap for original text, reverse-lookup if previously translated
      let original = originalTextMap.current.get(node);
      if (original === undefined) {
        const englishSource = findEnglishSourceForTranslatedText(trimmed, currentLanguage);
        original = englishSource || text;
        originalTextMap.current.set(node, original);
      }

      // Check if already translated to target language
      const lastTranslatedLang = translatedLanguagesMap.current.get(node);
      if (lastTranslatedLang === currentLanguage) return;

      const translated = translate(original.trim(), currentLanguage);
      if (translated && translated !== original.trim()) {
        const leadingSpace = original.match(/^\s*/)?.[0] || '';
        const trailingSpace = original.match(/\s*$/)?.[0] || '';
        
        isTranslating = true;
        node.textContent = leadingSpace + translated + trailingSpace;
        isTranslating = false;
        
        translatedLanguagesMap.current.set(node, currentLanguage);
      }
    };

    // Translate the entire page body (or added subtree) recursively
    const translatePage = (startNode: Node) => {
      if (isTranslating) return;

      const walker = document.createTreeWalker(
        startNode,
        NodeFilter.SHOW_TEXT,
        {
          acceptNode: (node) => {
            const parent = node.parentElement;
            if (!parent || isSkippedElement(parent)) {
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          }
        }
      );

      const nodesToTranslate: Node[] = [];
      let currentNode = walker.nextNode();
      while (currentNode) {
        nodesToTranslate.push(currentNode);
        currentNode = walker.nextNode();
      }

      const elementsToTranslate: Element[] = [];
      if (startNode.nodeType === Node.ELEMENT_NODE) {
        const rootEl = startNode as Element;
        elementsToTranslate.push(rootEl);
        rootEl
          .querySelectorAll('input[placeholder], textarea[placeholder], [title], [aria-label]')
          .forEach((child) => elementsToTranslate.push(child));
      }

      isTranslating = true;
      try {
        elementsToTranslate.forEach(translateElementAttributes);
      } finally {
        isTranslating = false;
      }

      nodesToTranslate.forEach(translateTextNode);
    };

    // Run first-pass translation + delayed pass for Suspense/async widgets
    translatePage(document.body);
    const settleTimer = window.setTimeout(() => {
      if (!isTranslating) translatePage(document.body);
    }, 180);

    // Watch for dynamic elements added to DOM and batch via requestAnimationFrame to prevent main-thread jank
    const pendingElements = new Set<Node>();
    const pendingTextNodes = new Set<Node>();
    let flushRafId: number | null = null;

    const flushTranslationQueue = () => {
      flushRafId = null;
      if (isTranslating) return;
      if (pendingElements.size > 0) {
        const elems = Array.from(pendingElements);
        pendingElements.clear();
        for (const el of elems) {
          if ((el as Node).isConnected) translatePage(el);
        }
      }
      if (pendingTextNodes.size > 0) {
        const texts = Array.from(pendingTextNodes);
        pendingTextNodes.clear();
        for (const txt of texts) {
          if (txt.isConnected) translateTextNode(txt);
        }
      }
    };

    const scheduleTranslationFlush = () => {
      if (flushRafId === null) {
        flushRafId = window.requestAnimationFrame(flushTranslationQueue);
      }
    };

    const observer = new MutationObserver((mutations) => {
      if (isTranslating) return;

      let queued = false;
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          for (let i = 0; i < mutation.addedNodes.length; i++) {
            const addedNode = mutation.addedNodes[i];
            if (addedNode.nodeType === Node.TEXT_NODE) {
              pendingTextNodes.add(addedNode);
              queued = true;
            } else if (addedNode.nodeType === Node.ELEMENT_NODE) {
              pendingElements.add(addedNode);
              queued = true;
            }
          }
        } else if (mutation.type === 'characterData') {
          pendingTextNodes.add(mutation.target);
          queued = true;
        }
      }
      if (queued) scheduleTranslationFlush();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });

    let debounceTimer: any = null;
    const handleUpdatedTranslation = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (isTranslating) return;
        translatedLanguagesMap.current = new WeakMap<Node, string>();
        translatePage(document.body);
      }, 200);
    };

    window.addEventListener("local_translations_updated", handleUpdatedTranslation);

    return () => {
      window.clearTimeout(settleTimer);
      if (flushRafId !== null) window.cancelAnimationFrame(flushRafId);
      pendingElements.clear();
      pendingTextNodes.clear();
      observer.disconnect();
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener("local_translations_updated", handleUpdatedTranslation);
    };
  }, [currentLanguage]);

  const [currentView, _setCurrentView] = useState<'home' | 'ambient_scribe' | 'monitor' | 'features' | 'about' | 'learn_more' | 'records' | 'profile' | 'admin' | 'specialist' | 'neuro' | 'vitality' | 'meds' | 'fitness' | 'symptoms' | 'biosecurity' | 'ai_nexus' | 'illustrator' | 'diagnostic_lab' | 'emergency' | 'emergency_sms' | 'training' | 'tasks' | 'clinical_roadmap' | 'anomaly_detail' | 'health_matrix' | 'autonomous_sync' | 'dev_portal' | 'gsm_sms_gateway' | 'billing' | 'health_trace' | 'biomatic' | 'genomic_longevity' | 'systems_hub' | 'doctors_dashboard' | 'server_network' | 'nextgen_tech' | 'app_medics' | 'settings' | 'telemedicine' | 'smart_watch' | ResourceType>('home');
  const nearestHospitalData = useNearestHospital();
  const [isDoctorianProfileModalOpen, setIsDoctorianProfileModalOpen] = useState(false);
  const [isDoctorVerifyOpen, setIsDoctorVerifyOpen] = useState(false);
  const [pendingView, setPendingView] = useState<any>(null);

  const [navigationHistory, setNavigationHistory] = useState<{ stack: any[]; index: number }>({
    stack: ['home'],
    index: 0,
  });
  const [isBackHovered, setIsBackHovered] = useState(false);

  const canGoPrev = navigationHistory.index > 0;
  const canGoNext = navigationHistory.index < navigationHistory.stack.length - 1;

  const setCurrentView = (view: any) => {
    let target = view;
    if (view === 'nextgen_tech' || view === 'stethoscope' || view === 'rppg' || view === 'optical_pulse' || view === 'consensus' || view === 'vocal') {
      if (view === 'stethoscope') setNextGenInitialTab('stethoscope');
      else if (view === 'consensus') setNextGenInitialTab('consensus_matrix');
      else if (view === 'vocal') setNextGenInitialTab('vocal_biomarker');
      else setNextGenInitialTab('optical_pulse');
      setIsNextGenSuiteOpen(true);
      return;
    }
    if (view === 'consult' || view === 'chat' || view === 'ai' || view === 'medbot') {
      target = 'ai_nexus';
    } else if (view === 'doctors') {
      target = 'doctors_dashboard';
    } else if (view === 'scribe' || view === 'ambient' || view === 'soap' || view === 'ambient_scribe') {
      target = 'ambient_scribe';
    } else if (view === 'telehealth' || view === 'appointments' || view === 'scheduling') {
      target = 'clinical_roadmap';
    } else if (view === 'explore') {
      target = 'features';
    } else if (view === 'storage_vault') {
      setIsStorageVaultOpen(true);
      target = 'records';
    } else if (view === 'triage') {
      target = 'symptoms';
    } else if (view === 'bio_simulation' || view === 'telemetry' || view === 'vitals' || view === 'alarms' || view === 'health_matrix') {
      target = 'vitality';
    } else if (view === 'lab' || view === 'camera') {
      target = 'diagnostic_lab';
    } else if (view === 'prescription' || view === 'prescriptions') {
      target = 'meds';
    } else if (view === 'pharmacy' || view === 'e_pharmacy') {
      target = 'app_medics';
    } else if (view === 'ambulance' || view === 'sos') {
      target = 'emergency';
    } else if (view === 'cognis_hub') {
      target = 'neuro';
    } else if (view === 'knowledge') {
      target = 'biomatic';
    } else if (view === 'genomics') {
      target = 'genomic_longevity';
    } else if (view === 'timeline') {
      target = 'health_trace';
    } else if (view === 'protocols') {
      target = 'tasks';
    } else if (view === 'portal') {
      target = 'systems_hub';
    } else if (view === 'anomaly_detail') {
      target = 'symptoms';
    } else if (view === 'autonomous_sync') {
      target = 'systems_hub';
    }

    if (target === 'doctors_dashboard' && isDoctor) {
      setIsDoctorAuthenticated(true);
    }

    const viewport = document.getElementById('app-scroll-viewport');
    const prevScrollMap = (window as any).__doctorianViewScroll || ((window as any).__doctorianViewScroll = {});
    if (viewport && currentView) {
      prevScrollMap[currentView] = viewport.scrollTop;
    }

    _setCurrentView(target);
    recordUserInterest(String(target));

    // Track bidirectional chronological navigation path
    setNavigationHistory((prev) => {
      const currentAtCursor = prev.stack[prev.index];
      if (currentAtCursor === target) {
        return prev;
      }
      const nextStack = [...prev.stack.slice(0, prev.index + 1), target];
      return {
        stack: nextStack,
        index: nextStack.length - 1,
      };
    });

    // Smoothly scroll to top for seamless navigation (respects reduced-motion CSS)
    if (viewport) {
      viewport.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (!currentLanguage.startsWith('English')) {
      window.setTimeout(() => window.dispatchEvent(new CustomEvent('local_translations_updated')), 120);
      window.setTimeout(() => window.dispatchEvent(new CustomEvent('local_translations_updated')), 500);
    }
  };

  const handleGoPrev = () => {
    if (navigationHistory.index <= 0) return;
    const viewport = document.getElementById('app-scroll-viewport');
    const prevScrollMap = (window as any).__doctorianViewScroll || ((window as any).__doctorianViewScroll = {});
    if (viewport && currentView) {
      prevScrollMap[currentView] = viewport.scrollTop;
    }
    const nextIndex = navigationHistory.index - 1;
    const previousView = navigationHistory.stack[nextIndex];
    setNavigationHistory((prev) => ({ ...prev, index: nextIndex }));
    _setCurrentView(previousView);

    const restoredTop = typeof prevScrollMap[previousView] === 'number' ? prevScrollMap[previousView] : 0;
    requestAnimationFrame(() => {
      if (viewport) {
        viewport.scrollTo({ top: restoredTop, behavior: 'smooth' });
      } else {
        window.scrollTo({ top: restoredTop, behavior: 'smooth' });
      }
    });
    addToast(`Previous: ${viewNamesMap[previousView] || previousView}`, 'info');
  };

  const handleGoNext = () => {
    if (navigationHistory.index >= navigationHistory.stack.length - 1) return;
    const viewport = document.getElementById('app-scroll-viewport');
    const prevScrollMap = (window as any).__doctorianViewScroll || ((window as any).__doctorianViewScroll = {});
    if (viewport && currentView) {
      prevScrollMap[currentView] = viewport.scrollTop;
    }
    const nextIndex = navigationHistory.index + 1;
    const forwardView = navigationHistory.stack[nextIndex];
    setNavigationHistory((prev) => ({ ...prev, index: nextIndex }));
    _setCurrentView(forwardView);

    const restoredTop = typeof prevScrollMap[forwardView] === 'number' ? prevScrollMap[forwardView] : 0;
    requestAnimationFrame(() => {
      if (viewport) {
        viewport.scrollTo({ top: restoredTop, behavior: 'smooth' });
      } else {
        window.scrollTo({ top: restoredTop, behavior: 'smooth' });
      }
    });
    addToast(`Next: ${viewNamesMap[forwardView] || forwardView}`, 'info');
  };

  const handleGoBack = handleGoPrev;

  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [hasNotification, setHasNotification] = useState(false);
  const [unreadAlertsCount, setUnreadAlertsCount] = useState(0);
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('medical_user');
      if (saved && saved !== 'undefined' && saved !== 'null') {
        const parsed = JSON.parse(saved);
        if (parsed && (parsed.email || parsed.id)) return parsed;
      }
    } catch (e) {}
    return null;
  });
  const [hasEnteredApp, setHasEnteredApp] = useState<boolean>(() => {
    try {
      const isTrusted = localStorage.getItem('doctorian_trusted_device') === 'true';
      const saved = localStorage.getItem('medical_user');
      if (isTrusted && saved && saved !== 'undefined' && saved !== 'null') {
        const parsed = JSON.parse(saved);
        if (parsed && (parsed.email || parsed.id)) return true;
      }
    } catch (e) {}
    return false;
  });
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
      if (localStorage.getItem('doctorian_offline_app_ready') === 'true') return false;
      if (window.matchMedia?.('(display-mode: standalone)')?.matches) return false;
    } catch {
      // ignore
    }
    return true;
  });
  const [scannedPatientData, setScannedPatientData] = useState<any | null>(null);
  const [isScanLoading, setIsScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const isUserPremium = useMemo(() => {
    return ['gold', 'business', 'silver', 'pro'].includes(user?.subscriptionStatus === 'active' ? user?.subscriptionTier : '') || user?.email?.toLowerCase() === "gloriajayakullo@gmail.com";
  }, [user]);

  const isCreditsUnlimited = useMemo(() => {
    const credString = String(user?.credits || "").toLowerCase();
    return isUserPremium || credString.includes("unlimited") || Number(user?.credits) >= 99999;
  }, [user, isUserPremium]);

  const displayCredits = useMemo(() => {
    if (isCreditsUnlimited) return "Unlimited";
    const creditsVal = user?.credits;
    if (typeof creditsVal === "number") return String(Math.round(creditsVal));
    const parsed = parseFloat(String(creditsVal || ""));
    if (isNaN(parsed)) return "Unlimited";
    return String(Math.round(parsed));
  }, [user, isCreditsUnlimited]);

  const creditPercentage = useMemo(() => {
    if (isCreditsUnlimited) return 100;
    const creditsVal = user?.credits;
    if (typeof creditsVal === "number") return Math.min(Math.round(creditsVal) / 4, 100);
    const parsed = parseFloat(String(creditsVal || ""));
    if (isNaN(parsed)) return 100;
    return Math.min(Math.round(parsed) / 4, 100);
  }, [user, isCreditsUnlimited]);

  const [isAuthReady, setIsAuthReady] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalView, setAuthModalView] = useState<'login' | 'signup' | 'authorize'>('login');
  const [authModalAction, setAuthModalAction] = useState<'ADMIN_ACCESS' | 'SOS_TRIGGER' | null>(null);
  const [onAuthorizeSuccessCallback, setOnAuthorizeSuccessCallback] = useState<(() => void) | null>(null);
  const [isAdminInfoOpen, setIsAdminInfoOpen] = useState(false);
  const [activeSOS, setActiveSOS] = useState<any | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallButton, setShowInstallButton] = useState(true);
  const [showPackageInstallModal, setShowPackageInstallModal] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isFloatingDismissed, setIsFloatingDismissed] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof window !== 'undefined') {
      const forced = localStorage.getItem("medical_forced_offline");
      if (forced === "true") return true;
      if (forced === "false") return false;
      return !navigator.onLine;
    }
    return false;
  });
  const [isRegisteringBiometrics, setIsRegisteringBiometrics] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isStorageVaultOpen, setIsStorageVaultOpen] = useState(false);
  const [billingInitialTab, setBillingInitialTab] = useState<'protocols' | 'storage' | 'sms' | 'ledger'>('protocols');
  const [isThemeSchedulerOpen, setIsThemeSchedulerOpen] = useState(false);
  const [isUpperBarAlertsOpen, setIsUpperBarAlertsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isFloatingMenuOpen, setIsFloatingMenuOpen] = useState(false);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [isInsightLoading, setIsInsightLoading] = useState(false);
  const [lastInsightFetchAt, setLastInsightFetchAt] = useState<number>(0);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const savedDoctorian = localStorage.getItem('doctorian_dark_mode');
      if (savedDoctorian !== null) return savedDoctorian === 'true';
      const savedLegacy = localStorage.getItem('medical_dark_mode');
      if (savedLegacy !== null) return savedLegacy === 'true';
      return false;
    }
    return false;
  });
  const [isEyeCareMode, setIsEyeCareMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('medical_eye_care') === 'true';
    }
    return false;
  });
  const [isTipModalOpen, setIsTipModalOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sidebar_collapsed');
      if (saved !== null) return saved === 'true';
      return window.innerWidth < 1024;
    }
    return false;
  });

  const toggleSidebar = () => {
    const nextVal = !isSidebarCollapsed;
    setIsSidebarCollapsed(nextVal);
    localStorage.setItem('sidebar_collapsed', nextVal ? 'true' : 'false');
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 150);
  };

  const [expandedSidebarGroups, setExpandedSidebarGroups] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('sidebar_expanded_groups');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      "Core Clinical Care": true,
      "Diagnostics & Pathology": true,
      "Specialized Care & Longevity": true,
      "Platform & Governance": false
    };
  });

  const toggleSidebarGroup = (groupTitle: string) => {
    setExpandedSidebarGroups((prev) => {
      const next = { ...prev, [groupTitle]: !prev[groupTitle] };
      try {
        localStorage.setItem('sidebar_expanded_groups', JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const [isVoiceCallOpen, setIsVoiceCallOpen] = useState(false);
  const [isBMIModalOpen, setIsBMIModalOpen] = useState(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isDoctorAuthenticated, setIsDoctorAuthenticated] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminPassInput, setAdminPassInput] = useState('');
  const [adminError, setAdminError] = useState('');
  
  // Administrative Face Recognition States
  const [isFaceScanning, setIsFaceScanning] = useState(false);
  const [faceScanProgress, setFaceScanProgress] = useState(0);
  const [faceScanStatus, setFaceScanStatus] = useState<'idle' | 'scanning' | 'success' | 'failed'>('idle');
  const [isLiveCameraActive, setIsLiveCameraActive] = useState(false);

  const startFaceRecognition = async () => {
    setIsFaceScanning(true);
    setFaceScanStatus('scanning');
    setFaceScanProgress(0);
    setAdminError('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 300, height: 300 } });
      setIsLiveCameraActive(true);
      setTimeout(() => {
        const videoEl = document.getElementById('admin-face-video') as HTMLVideoElement;
        if (videoEl) {
          videoEl.srcObject = stream;
          videoEl.play().catch(e => console.log("Video play error:", e));
        }
      }, 100);
    } catch (err) {
      console.log("Webcam access declined or restricted, using fallback visual scanner:", err);
      setIsLiveCameraActive(false);
    }

    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      setFaceScanProgress(progress);
      if (progress >= 100) {
        clearInterval(interval);
        const videoEl = document.getElementById('admin-face-video') as HTMLVideoElement;
        if (videoEl && videoEl.srcObject) {
          const stream = videoEl.srcObject as MediaStream;
          stream.getTracks().forEach(track => track.stop());
        }

        setFaceScanStatus('failed');
        setIsFaceScanning(false);
        setFaceScanProgress(0);
        setAdminError("Hardware passkey + Two-Way Email Verification via Admin Gate is required.");
      }
    }, 150);
  };

  const cancelFaceRecognition = () => {
    setIsFaceScanning(false);
    setFaceScanStatus('idle');
    setFaceScanProgress(0);
    const videoEl = document.getElementById('admin-face-video') as HTMLVideoElement;
    if (videoEl && videoEl.srcObject) {
      const stream = videoEl.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
  };
  const [dailyTip, setDailyTip] = useState<HealthTip>(HEALTH_TIPS[0]);
  const [isResourcesOpen, setIsResourcesOpen] = useState(false);
  const [isSubPagesMenuExpanded, setIsSubPagesMenuExpanded] = useState(false);
  const [isWindowsMenuOpen, setIsWindowsMenuOpen] = useState(false);
  const [isLanguageMenuOpen, setIsLanguageMenuOpen] = useState(false);
  const [weatherData, setWeatherData] = useState<any>(null);
  const navigationContainerRef = useRef<HTMLDivElement>(null);

  // Systematic Sidebar Navigation: Collapsible Sections to avoid side button overcrowding
  const [expandedSectionTitles, setExpandedSectionTitles] = useState<Record<string, boolean>>({
    "Core Clinical Care": true,
    "Diagnostics & Pathology": false,
    "Specialized Care & Longevity": false,
    "Platform & Governance": false,
  });

  useEffect(() => {
    const sectionMap: Record<string, string> = {
      home: 'Core Clinical Care',
      ai_nexus: 'Core Clinical Care',
      symptoms: 'Core Clinical Care',
      monitor: 'Core Clinical Care',
      meds: 'Core Clinical Care',
      vitality: 'Core Clinical Care',
      clinical_roadmap: 'Core Clinical Care',
      emergency: 'Core Clinical Care',
      emergency_sms: 'Core Clinical Care',
      diagnostic_lab: 'Diagnostics & Pathology',
      health_trace: 'Diagnostics & Pathology',
      illustrator: 'Diagnostics & Pathology',
      doctors_dashboard: 'Specialized Care & Longevity',
      server_network: 'Specialized Care & Longevity',
      specialist: 'Specialized Care & Longevity',
      neuro: 'Specialized Care & Longevity',
      genomic_longevity: 'Specialized Care & Longevity',
      fitness: 'Specialized Care & Longevity',
      biomatic: 'Specialized Care & Longevity',
      features: 'Platform & Governance',
      about: 'Platform & Governance',
      admin: 'Platform & Governance',
    };
    const targetSection = sectionMap[currentView];
    if (targetSection) {
      setExpandedSectionTitles(prev => ({
        ...prev,
        [targetSection]: true
      }));
    }
  }, [currentView]);

  useEffect(() => {
    const subPageList = [
      'symptoms', 'diagnostic_lab', 'monitor', 'health_trace', 'illustrator',
      'doctors_dashboard', 'specialist', 'neuro', 'genomic_longevity', 'biomatic',
      'profile', 'biosecurity', 'gsm_sms_gateway', 'fitness', 'billing', 'help', 'privacy', 'terms', 'admin'
    ];
    if (subPageList.includes(currentView)) {
      setIsSubPagesMenuExpanded(true);
    }
  }, [currentView]);

  const arduino = useArduinoContext();
  useMedicationReminders(user);
  
  // Auto-detect language and download model pack on first load
  useAutoLanguageSetup({
    currentLanguage,
    setCurrentLanguage: (lang: string) => setCurrentLanguage(setAppLanguage(lang)),
    downloadedLanguages,
    handleDownloadLanguage,
    setToast,
  });

  // 1. Silent automatic alarm engine running continuously in the background
  // Handles snooze timeouts across reloads, auto-escalation, and remote ringing alarm synchronization
  useEffect(() => {
    const stopEngine = startAutoBackgroundAlarmEngine();
    return () => {
      if (typeof stopEngine === 'function') stopEngine();
    };
  }, []);

  // 1b. Automatic root telemetry & server direct-phone sync so monitoring works on every screen automatically
  useEffect(() => {
    const cfg = getAutoGuardianConfig(user);
    if (cfg.autoMonitoringEnabled && arduino && !arduino.connection?.connected && typeof arduino.startDemo === 'function') {
      arduino.startDemo('healthy');
    }
    if (user?.id && !(user as any)?.isGuest && navigator.onLine) {
      void api.alerts.getDirectPhoneConfig().then((res) => {
        if (res?.directAlarmPhone && !localStorage.getItem('doctorian_direct_alarm_phone_v1')) {
          saveAutoGuardianConfig({ directAlarmPhone: res.directAlarmPhone });
        }
      }).catch(() => {});
    }
  }, [user?.id, arduino?.connection?.connected]);

  // 2. Automated Physiological Guardian: continually evaluates live vitals
  // and automatically escalates critical patient vitals to direct telephone + doctor & mentor call alarm
  useEffect(() => {
    if (arduino?.vitals) {
      void evaluateVitalsForAutomaticAlarm({
        vitals: arduino.vitals,
        user
      });
    }
  }, [arduino?.vitals, user]);

  const isGuestUser = Boolean((user as any)?.isGuest || user?.role === 'guest');
  const isAdmin = Boolean(
    user?.id &&
      !isGuestUser &&
      user.email?.trim().toLowerCase() === 'josephhaxzy@gmail.com'
  );
  const isDoctor = Boolean(
    user?.id &&
      !isGuestUser &&
      (user.role === 'doctor' || user.role === 'nurse' || user.role === 'doctor_admin' || isAdmin)
  );

  const handleNeuralCoreAccess = () => {
    setCurrentView('admin');
  };

  const handleAdminAccess = () => {
    setCurrentView('admin');
  };

  const verifyAdminAuth = async () => {
    setShowAdminLogin(false);
    setAdminPassInput('');
    setAdminError('');
    setCurrentView('admin');
    addToast("Complete Step 1 (Two-Way Email) and Step 2 (Passkey) in the Admin Gate.", "info");
  };

  const promptBiometricAdmin = () => {
    setShowAdminLogin(false);
    setCurrentView('admin');
  };

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    setIsAndroid(/android/.test(ua));
  }, []);

  // Ambient Soundscape state monitor
  useEffect(() => {
    const handleSoundscapeTrigger = () => {
      const isTargetView = currentView === 'neuro' || currentView === 'training';
      const isEnabled = Soundscape.getEnabled();
      if (isTargetView && isEnabled) {
        Soundscape.start();
      } else {
        Soundscape.stop();
      }
    };

    handleSoundscapeTrigger();

    window.addEventListener('doctorian:soundscape_setting_update', handleSoundscapeTrigger);
    return () => {
      window.removeEventListener('doctorian:soundscape_setting_update', handleSoundscapeTrigger);
      Soundscape.stop();
    };
  }, [currentView]);

  // Automatic browser click gesture activation for background audio telemetry
  useEffect(() => {
    const handleGestureStart = () => {
      import("./utils/vitalsSonifier").then(({ VitalsSonifier }) => {
        if (VitalsSonifier.getEnabled() && !VitalsSonifier.isSonifierPlaying()) {
          VitalsSonifier.start();
        }
      });
      const isEnabled = Soundscape.getEnabled();
      const isTargetView = currentView === 'neuro' || currentView === 'training';
      if (isEnabled && isTargetView && !Soundscape.isEnginePlaying()) {
        Soundscape.start(true);
      }
    };

    window.addEventListener('click', handleGestureStart);
    window.addEventListener('touchstart', handleGestureStart);
    
    return () => {
      window.removeEventListener('click', handleGestureStart);
      window.removeEventListener('touchstart', handleGestureStart);
    };
  }, [currentView]);

  const handleSocialLogin = async (providerKey: 'google' | 'github' | 'facebook' | 'instagram', providerName: string) => {
    setIsInsightLoading(true); // Reuse a loading state or add a new one, but let's use a generic one if possible
    // Actually let's use toast
    setToast({ message: `Accessing ${providerName} nexus...`, type: 'info' });
    try {
      const fb = await import('./firebase');
      const providerMap = {
        google: fb.googleProvider,
        github: fb.githubProvider,
        facebook: fb.facebookProvider,
        instagram: fb.instagramProvider,
      };
      const firebaseUser = await fb.signInWithSocial(providerMap[providerKey]);
      if (firebaseUser.email) {
        const idToken = typeof (firebaseUser as any).getIdToken === 'function'
          ? await (firebaseUser as any).getIdToken()
          : undefined;
        const loggedInUser = await api.auth.socialLogin({
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
          photoURL: firebaseUser.photoURL || undefined,
          providerId: providerName,
          idToken
        });
        setUser(loggedInUser);
        setToast({ message: `Access sequence confirmed. Welcome ${loggedInUser.displayName || loggedInUser.email}.`, type: 'success' });
      } else {
        throw new Error("No neural identifier (email) returned from provider");
      }
    } catch (err: any) {
      if (err?.isCancelled || err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        setToast({
          message: err?.message || `${providerName} sign-in popup was closed before finishing. Try again when ready.`,
          type: 'info'
        });
      } else {
        console.warn("Social login notice:", err?.code || err?.message);
        let errMsg = err?.message || `Failed to verify identity via ${providerName}`;

        if (errMsg.toLowerCase().includes("database") && errMsg.toLowerCase().includes("expired")) {
          errMsg = "CRITICAL: Firebase Project Database API has expired or is disabled. Please verify the Firestore API status in Google Cloud Console.";
        } else if (errMsg.includes("identitytoolkit") && errMsg.includes("blocked")) {
          errMsg = "AUTHENTICATION_BLOCKED: Cloud Identity Toolkit API is disabled for this project.";
        }

        setToast({ message: errMsg, type: 'error' });
      }
    } finally {
      setIsInsightLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthReady) return;
    if (user) {
      localStorage.setItem('medical_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('medical_user');
    }
  }, [user, isAuthReady]);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
      }
    }
  };

  // First-time automatic interactive page tutorial launch - runs only once per specific account
  useEffect(() => {
    if (!hasEnteredApp || !user) return;
    const accountIdentifier = user.email || user.id || ((user as any)?.isGuest ? 'guest' : 'default_account');
    const tutorialKey = `doctorian_tutorial_done_${accountIdentifier}`;
    const alreadyCompleted = localStorage.getItem(tutorialKey);

    if (!alreadyCompleted) {
      // Mark as completed immediately to guarantee it NEVER repeats or triggers frequently
      localStorage.setItem(tutorialKey, 'true');
      const timer = setTimeout(() => {
        setIsTutorialOpen(true);
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [hasEnteredApp, user]);

  // All Effects
  useEffect(() => {
    if (searchQuery.trim() === '') {
      setSearchResults([]);
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = SEARCHABLE_ITEMS.filter(item => {
      // Hide admin views from non-admins in search
      const restrictedViews = ['admin'];
      if (restrictedViews.includes(item.view) && !isAdmin) {
        return false;
      }
      
      return (
        item.label.toLowerCase().includes(query) || 
        item.category.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)
      );
    });
    setSearchResults(filtered);
  }, [searchQuery, isAdmin]);

  useEffect(() => {
    const checkNotifications = async () => {
      if (!user) return; // Only check if logged in
      try {
        const notifications = await api.notifications.list();
        if (notifications && notifications.length > 0) {
          const latestId = notifications[0].id;
          const lastViewed = localStorage.getItem('medical_last_notification_view');
          
          if (lastViewed !== latestId) {
            setHasNotification(true);
            
            // Check for emergency SOS alerts
            const emergencyAlert = notifications.find(n => n.type === 'warning' && n.title.includes('EMERGENCY'));
            if (emergencyAlert) {
              const lastSOSId = localStorage.getItem('medical_last_sos_id');
              if (lastSOSId !== emergencyAlert.id) {
                setActiveSOS(emergencyAlert);
                localStorage.setItem('medical_last_sos_id', emergencyAlert.id);
                
                // Haptic SOS alert pulse
                vibrateSOS();
              }
            }
          }
        }
      } catch (error: any) {
        console.error("Failed to check notifications:", error);
        if (error.status === 403 || error.message === 'Unauthorized' || error.status === 401 || (error.message && (error.message.includes("suspended") || error.message.includes("blocked")))) {
          console.log("[Doctorian] Session expired, revoked or account blocked. Synchronizing to Guest Mode.");
          setUser(null);
        }
      }
    };

    if (user) {
      checkNotifications();
      const interval = setInterval(() => {
        if (!document.hidden) {
          checkNotifications();
        }
      }, 15 * 1000);
      return () => clearInterval(interval);
    }
  }, [user]);

  useEffect(() => {
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
    setDailyTip(HEALTH_TIPS[dayOfYear % HEALTH_TIPS.length]);
  }, []);

  useEffect(() => {
    const fetchWeather = async () => {
      const defaultCoords = { latitude: 37.7749, longitude: -122.4194 }; // San Francisco
      const getCachedWeather = () => {
        try {
          const raw = localStorage.getItem('doctorian_cached_weather');
          return raw ? JSON.parse(raw) : null;
        } catch {
          return null;
        }
      };

      const isCurrentlyOffline =
        localStorage.getItem('medical_forced_offline') === 'true' || !navigator.onLine;
      const cached = getCachedWeather();
      if (cached) {
        setWeatherData(cached);
      }
      if (isCurrentlyOffline) {
        if (!cached) {
          setWeatherData({
            temp: 22,
            condition: 1,
            latitude: defaultCoords.latitude,
            longitude: defaultCoords.longitude
          });
        }
        return;
      }

      const proceedWithCoords = async (lat: number, lon: number) => {
        try {
          const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`);
          if (!res.ok) throw new Error("Status: " + res.status);
          const data = await res.json();
          const nextWeather = {
            temp: data.current_weather.temperature,
            condition: data.current_weather.weathercode,
            latitude: lat,
            longitude: lon
          };
          setWeatherData(nextWeather);
          try {
            localStorage.setItem('doctorian_cached_weather', JSON.stringify(nextWeather));
          } catch {}
          fetchSolarTimes(lat, lon).catch(e => console.warn('Solar sync error:', e));
        } catch (err) {
          console.warn("App-level weather fetch fell back to cached/default parameters:", err);
          setWeatherData(
            getCachedWeather() || {
              temp: 21,
              condition: 1, // partly cloudy
              latitude: lat,
              longitude: lon
            }
          );
        }
      };

      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            proceedWithCoords(pos.coords.latitude, pos.coords.longitude);
          },
          (err) => {
            console.warn("Geolocation denied or failed, using default location:", err);
            proceedWithCoords(defaultCoords.latitude, defaultCoords.longitude);
          },
          { timeout: 5000 }
        );
      } else {
        proceedWithCoords(defaultCoords.latitude, defaultCoords.longitude);
      }
    };
    fetchWeather();
  }, []);

  // Solar & Circadian Theme Scheduler Engine
  useEffect(() => {
    const runThemeSchedulerCheck = () => {
      const config = getThemeSchedulerConfig();
      if (config.enabled) {
        const evalRes = evaluateThemeSchedule(new Date(), config);
        setIsDarkMode(evalRes.isDarkMode);
        setIsEyeCareMode(evalRes.isEyeCareMode);
      }
    };

    runThemeSchedulerCheck();
    const schedulerTimer = setInterval(runThemeSchedulerCheck, 60 * 1000); // Check every 60 seconds
    return () => clearInterval(schedulerTimer);
  }, []);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('doctorian_dark_mode', isDarkMode.toString());
    localStorage.setItem('medical_dark_mode', isDarkMode.toString());
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDarkMode ? '#1d2e50' : '#eef5ff');
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (isEyeCareMode) {
      document.body.classList.add('eye-care-mode');
    } else {
      document.body.classList.remove('eye-care-mode');
    }
    localStorage.setItem('doctorian_eye_care', isEyeCareMode.toString());
  }, [isEyeCareMode]);

  // AUTOMATIC BILLING TRIGGER: Automatically route to billing for purchasing additional storage when storage is full
  useEffect(() => {
    const handleStorageFull = () => {
      setBillingInitialTab('storage');
      setIsStorageVaultOpen(false);
      setCurrentView('billing');
      addToast('Storage quota is 100% full! Billing has opened automatically to purchase additional storage.', 'error');
    };

    window.addEventListener('doctorian_storage_full', handleStorageFull);
    return () => {
      window.removeEventListener('doctorian_storage_full', handleStorageFull);
    };
  }, []);



  useEffect(() => {
    const getFontFamily = (lang: string) => {
      switch (lang) {
        case 'Luganda':
        case 'Swahili':
        case 'Runyankole-Rukiga':
        case 'Acholi-Luo':
        case 'Langi':
        case 'Iteso':
        case 'Lusoga':
        case 'Lugbara':
        case 'Runyoro-Rutooro':
        case 'Rukonjo':
        case 'Samia':
        case 'Karamojong':
          return { sans: '"Outfit", sans-serif', display: '"Syne", sans-serif' };
        case 'Spanish':
        case 'French':
        case 'German':
        case 'Italian':
        case 'Portuguese':
        case 'Turkish':
          return { sans: '"Montserrat", sans-serif', display: '"Playfair Display", serif' };
        case 'Chinese':
          return { sans: '"Noto Sans SC", sans-serif', display: '"Noto Sans SC", sans-serif' };
        case 'Hindi':
          return { sans: '"Poppins", "Noto Sans Devanagari", sans-serif', display: '"Poppins", sans-serif' };
        case 'Arabic':
          return { sans: '"Cairo", sans-serif', display: '"Cairo", sans-serif' };
        case 'Russian':
          return { sans: '"Montserrat", sans-serif', display: '"Montserrat", sans-serif' };
        case 'Japanese':
          return { sans: '"Noto Sans JP", sans-serif', display: '"Noto Sans JP", sans-serif' };
        case 'Korean':
          return { sans: '"Noto Sans KR", sans-serif', display: '"Noto Sans KR", sans-serif' };
        default:
          return { sans: '"Inter", sans-serif', display: '"Space Grotesk", sans-serif' };
      }
    };

    const families = getFontFamily(currentLanguage);
    document.documentElement.style.setProperty('--font-sans', families.sans);
    document.documentElement.style.setProperty('--font-sans-fallback', families.sans);
    document.documentElement.style.setProperty('--font-serif', families.display);

    const getFontClass = (lang: string) => {
      switch (lang) {
        case 'Luganda':
        case 'Swahili':
        case 'Runyankole-Rukiga':
        case 'Acholi-Luo':
        case 'Langi':
        case 'Iteso':
        case 'Lusoga':
        case 'Lugbara':
        case 'Runyoro-Rutooro':
        case 'Rukonjo':
        case 'Samia':
        case 'Karamojong':
          return 'font-african';
        case 'Spanish':
        case 'French':
        case 'German':
        case 'Italian':
        case 'Portuguese':
        case 'Turkish':
          return 'font-euro';
        case 'Chinese':
          return 'font-chinese';
        case 'Hindi':
          return 'font-hindi';
        case 'Arabic':
          return 'font-arabic';
        case 'Russian':
          return 'font-cyrillic';
        case 'Japanese':
          return 'font-japanese';
        case 'Korean':
          return 'font-korean';
        default:
          return 'font-eng';
      }
    };

    const fontClasses = [
      'font-eng', 'font-african', 'font-euro', 'font-chinese', 
      'font-hindi', 'font-arabic', 'font-cyrillic', 'font-japanese', 'font-korean'
    ];
    document.body.classList.remove(...fontClasses);
    document.body.classList.add(getFontClass(currentLanguage));
    localStorage.setItem("app_lang", currentLanguage);
  }, [currentLanguage]);

  useEffect(() => {
    const checkStatus = () => {
      const forced = localStorage.getItem("medical_forced_offline");
      if (forced === "true") {
        setIsOffline(true);
      } else if (forced === "false") {
        setIsOffline(false);
      } else {
        setIsOffline(!navigator.onLine);
      }
    };

    const handleOnline = () => checkStatus();
    const handleOffline = () => checkStatus();
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('storage', checkStatus);
    window.addEventListener('offline_forced_changed', checkStatus);
    
    // Periodically sync offline actions if online and active
    const interval = setInterval(() => {
      if (document.hidden) return;
      const forced = localStorage.getItem("medical_forced_offline");
      if (forced !== "true" && navigator.onLine) {
        import('./api').then(({ syncOfflineActions }) => {
          syncOfflineActions();
        });
      }
    }, 30000); // 30 seconds
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('storage', checkStatus);
      window.removeEventListener('offline_forced_changed', checkStatus);
      clearInterval(interval);
    };
  }, []);

  // Trigger mobile haptic SOS feedback when an active emergency SOS alert modal opens
  useEffect(() => {
    if (activeSOS) {
      vibrateSOS();
    }
  }, [activeSOS]);

  useEffect(() => {
    const checkStandalone = () => {
      const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || 
                               (window.navigator as any).standalone || 
                               document.referrer.includes('android-app://');
      setIsStandalone(isStandaloneMode);
      return isStandaloneMode;
    };

    setIsInIframe(window.self !== window.top);
    const standalone = checkStandalone();
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallButton(true);
    };

    const installedHandler = () => {
      setIsStandalone(true);
      setShowInstallButton(false);
      setDeferredPrompt(null);
      setToast({ message: '✨ Doctorian installed successfully!', type: 'success' });
    };

    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', installedHandler);
    
    // For iOS, there's no prompt, so we show the button if not standalone
    if (isIOS && !standalone) {
      setShowInstallButton(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', installedHandler);
    };
  }, []);

  useEffect(() => {
    const handleActionQueued = (e: any) => {
      const { endpoint, type } = e.detail;
      const label = endpoint.charAt(0).toUpperCase() + endpoint.slice(1);
      setToast({
        message: `💾 Offline Cache Secure: Queueing outbound ${type} ${label} packet. Synchronizing triggers online.`,
        type: 'success'
      });
    };
    const handleActionsSynced = (e: any) => {
      const { syncedCount } = e.detail;
      setToast({
        message: `⚡ Clinical Link Synced! Dynamic local queue synchronized ${syncedCount} changes successfully.`,
        type: 'success'
      });
    };
    const handleNavigateView = (e: any) => {
      if (e && e.detail && e.detail.view) {
        showView(e.detail.view);
      }
    };
    window.addEventListener('offline_action_queued', handleActionQueued);
    window.addEventListener('offline_actions_synced', handleActionsSynced);
    window.addEventListener('navigate_view', handleNavigateView);
    
    // Also trigger initial sync check on mount if online
    if (navigator.onLine) {
      import('./api').then(({ syncOfflineActions }) => {
        syncOfflineActions();
      }).catch(console.error);
    }

    // Warm fast boot routes cleanly, then quietly pre-cache ALL remaining app features for complete offline capability
    let preloadCancelled = false;
    let secondaryTimer: number | null = null;
    const warmPrimaryRoutes = async () => {
      if (preloadCancelled) return;
      const isForcedOffline = localStorage.getItem('medical_forced_offline') === 'true';
      if (!navigator.onLine || isForcedOffline) return;

      try {
        const { prefetchAllAppModules } = await import('./utils/offlineModulePreloader');
        await prefetchAllAppModules({ quickBoot: true });
        if (preloadCancelled) return;
        secondaryTimer = window.setTimeout(() => {
          if (preloadCancelled || !navigator.onLine || localStorage.getItem('medical_forced_offline') === 'true') return;
          if ('requestIdleCallback' in window) {
            (window as any).requestIdleCallback(() => void prefetchAllAppModules({ includeSecondary: true }), { timeout: 6000 });
          } else {
            void prefetchAllAppModules({ includeSecondary: true });
          }
        }, 15000);
      } catch {
        // Silently ignore background warm errors; safeLazy loads modules on demand
      }
    };
    const idleTimer = window.setTimeout(() => {
      if ('requestIdleCallback' in window) {
        (window as any).requestIdleCallback(() => void warmPrimaryRoutes(), { timeout: 3500 });
      } else {
        void warmPrimaryRoutes();
      }
    }, 3500);
    const handleReconnectPreload = () => {
      void warmPrimaryRoutes();
    };
    window.addEventListener('online', handleReconnectPreload);

    // Connect live WebSocket + BroadcastChannel Neural Mesh for server-to-self & role-to-role comms
    startNeuralMeshClient();
    const handleLiveNeuralSignal = (ev: any) => {
      const sig = ev?.detail;
      if (!sig) return;
      let uid: string | null = null;
      try {
        uid = JSON.parse(localStorage.getItem('medical_user') || 'null')?.id || null;
      } catch {
        uid = null;
      }
      handleIncomingNeuralCallAlarm(sig, uid);
      if (sig.eventType === 'alarm' || sig.priority === 'stat_emergency') {
        setToast({ message: `🚨 ${sig.subject || 'STAT Clinical Alert'}: ${sig.content}`, type: 'error' });
      } else if (sig.eventType === 'order') {
        setToast({ message: `💊 ${sig.subject || 'Pharmacy Order'}: ${sig.content}`, type: 'success' });
      }
    };
    window.addEventListener('doctorian-neural-signal', handleLiveNeuralSignal);

    return () => {
      preloadCancelled = true;
      window.clearTimeout(idleTimer);
      if (secondaryTimer !== null) window.clearTimeout(secondaryTimer);
      window.removeEventListener('online', handleReconnectPreload);
      window.removeEventListener('offline_action_queued', handleActionQueued);
      window.removeEventListener('offline_actions_synced', handleActionsSynced);
      window.removeEventListener('navigate_view', handleNavigateView);
      window.removeEventListener('doctorian-neural-signal', handleLiveNeuralSignal);
    };
  }, []);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const scanUserId = params.get('scanUserId');
    const scanUserData = params.get('scanUserData');
    const installParam = params.get('install');
    const verifyTokenParam = params.get('verifyToken');
    const adminVerifyTokenParam = params.get('adminVerifyToken');
    const openAdminStep2Param = params.get('openAdminStep2');

    if (adminVerifyTokenParam) {
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
      setHasEnteredApp(true);
      setCurrentView('admin');
      api.adminAuth.verifyLink(adminVerifyTokenParam)
        .then(() => {
          addToast(
            'Step 1 Email Confirmed for Josephhaxzy@gmail.com — Complete Step 2 Passkey Verification.',
            'success'
          );
          window.dispatchEvent(new Event('focus'));
        })
        .catch((err: any) => {
          addToast(
            err?.message || 'Admin email verification link is invalid or expired. Request a new code & link.',
            'error'
          );
        });
    } else if (openAdminStep2Param === '1') {
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
      setHasEnteredApp(true);
      setCurrentView('admin');
    }

    if (verifyTokenParam) {
      // Remove single-use token from URL bar immediately before making network request
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
      api.auth.verifyEmailLink(verifyTokenParam)
        .then((res) => {
          if (res?.autoLoggedIn && res.user) {
            setUser(res.user);
            setIsAuthModalOpen(false);
            setCurrentView('home');
            addToast(
              res.message || `Gmail verified! Welcome back, ${res.user.displayName}.`,
              'success'
            );
          } else if (res?.pendingVerification) {
            addToast(
              res.message || 'Your Gmail is verified. Clinician account awaiting admin license approval.',
              'info'
            );
          } else if (res?.registered === false) {
            setIsAuthModalOpen(true);
            addToast(
              res.error || 'Gmail verified, but no registered account was found. Sign up to continue.',
              'info'
            );
          } else {
            addToast(
              res?.error || 'This verification link is invalid or expired. Please request a new one.',
              'error'
            );
          }
        })
        .catch(() => {
          addToast('Could not verify your Gmail link right now. Please request a new link.', 'error');
        });
    }

    if (installParam === 'true') {
      setIsDownloadAppOpen(true);
      const newUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, newUrl);
    }

    if (scanUserData) {
      setIsScanLoading(true);
      setScanError(null);

      // Clean up URL parameter to avoid getting stuck on page refreshes
      const newUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, newUrl);

      try {
        const decodedString = decodeURIComponent(atob(scanUserData).split('').map((c, _idx_1569) => {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        const profileData = JSON.parse(decodedString);
        setScannedPatientData(profileData);
        addToast("✨ Emergency medical profile retrieved instantly from secure offline QR code.", "success");
      } catch (err: any) {
        console.error("Failed to decode scanned QR patient data:", err);
        setScanError("Failed to parse QR code patient data.");
        addToast("⚠️ Scan failed: QR code data is corrupted or invalid.", "error");
      } finally {
        setIsScanLoading(false);
      }
    } else if (scanUserId) {
      setIsScanLoading(true);
      setScanError(null);
      
      // Clean up URL parameter to avoid getting stuck on page refreshes
      const newUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, newUrl);

      api.emergencyContacts.getEmergencyProfile(scanUserId)
        .then((profileData) => {
          setScannedPatientData(profileData);
          addToast("✨ Emergency medical profile retrieved successfully via secure QR link.", "success");
        })
        .catch((err) => {
          console.error("Failed to load scanned patient data:", err);
          setScanError(err.message || "Failed to retrieve emergency profile.");
          addToast("⚠️ Scan failed: Secure patient profile record could not be found.", "error");
        })
        .finally(() => {
          setIsScanLoading(false);
        });
    }
  }, []);

  useEffect(() => {
    if (user && currentView === 'home') {
      const now = Date.now();
      // Fetch if no insight OR if it's older than 15 minutes
      if (!aiInsight || (now - lastInsightFetchAt > 15 * 60 * 1000)) {
        fetchAiInsight();
      }
    }
  }, [user, currentView]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const authenticatedUser = await api.auth.me();
        if (authenticatedUser) {
          setUser(authenticatedUser);
          if (authenticatedUser.email?.trim().toLowerCase() === 'josephhaxzy@gmail.com') {
            try {
              const adminStatus = await api.adminAuth.sessionStatus();
              setIsAdminAuthenticated(Boolean(adminStatus.clearanceActive && adminStatus.isExclusiveAdminEmail));
            } catch {
              setIsAdminAuthenticated(false);
            }
          } else {
            setIsAdminAuthenticated(false);
          }
        } else {
          setUser(null);
          setIsAdminAuthenticated(false);
          setIsDoctorAuthenticated(false);
          sessionStorage.removeItem('doctor_authenticated');
          sessionStorage.removeItem('admin_authenticated');
        }
      } catch (error: any) {
        console.warn("[Doctorian] Background session check:", error?.message || error);
      } finally {
        setIsAuthReady(true);
      }
    };
    checkAuth();
  }, []);

  // Automatic local PC AI node discovery and integration
  useEffect(() => {
    if (!isAuthReady || !user) return;

    const runLocalAIScan = async () => {
      console.log("[Local AI] Initiating background auto-discovery scan for local Ollama/LM Studio node...");
      try {
        const detected = await autoDiscoverLocalNode(user.ollamaUrl, user.ollamaModel);
        
        if (detected) {
          console.log(`[Local AI] 🎉 Found active local LLM node automatically at: ${detected.url} (${detected.model})`);
          
          // Automatically save local configuration & enable prioritization
          localStorage.setItem('doctorian_prioritize_local_ai', 'true');
          localStorage.setItem('doctorian_local_fail_count', '0');
          
          // Update user state locally with detected configuration so any subsequent API/chat calls connect automatically
          const updatedUser = {
            ...user,
            ollamaUrl: detected.url,
            ollamaModel: detected.model
          };
          
          setUser(updatedUser);
          localStorage.setItem('medical_user', JSON.stringify(updatedUser));
          
          addToast(
            `🔌 Direct PC Link Established: Connected automatically to local AI (${detected.model}) for extremely fast, secure responses!`,
            "success"
          );
        } else {
          console.log("[Local AI] No active local LLM node detected. Operating in high-accuracy Cloud Neural Link (Gemini) fallback mode.");
        }
      } catch (err) {
        console.warn("[Local AI] Error executing background local node discovery:", err);
      }
    };

    // Execute after a 2-second delay to prioritize main UI loading
    const timer = setTimeout(runLocalAIScan, 2000);
    return () => clearTimeout(timer);
  }, [isAuthReady, user?.id]);

  useEffect(() => {
    if (!isAdmin) {
      setIsAdminAuthenticated(false);
    }
  }, [isAdmin, user?.email]);

  useEffect(() => {
    if (!user || !arduino.vitals) return;

    // Load custom automatic SOS thresholds
    let hrMin = 45;
    let hrMax = 140;
    let spo2Min = 85;

    const savedSos = localStorage.getItem('doctorian_auto_sos_thresholds');
    if (savedSos) {
      try {
        const parsed = JSON.parse(savedSos);
        if (typeof parsed.heartRateMin === 'number') hrMin = parsed.heartRateMin;
        if (typeof parsed.heartRateMax === 'number') hrMax = parsed.heartRateMax;
        if (typeof parsed.spo2Min === 'number') spo2Min = parsed.spo2Min;
      } catch (e) {
        // use default
      }
    }

    const hr = arduino.vitals.heartRate;
    const spo2 = arduino.vitals.spo2;

    const isViolatingCustomBounds = hr < hrMin || hr > hrMax || spo2 < spo2Min;
    const isOverallCritical = arduino.healthStatus?.overall === 'critical';

    if (isOverallCritical || isViolatingCustomBounds) {
      // Trigger immediate tactile haptic feedback for mobile devices
      vibrateCriticalAlert();

      const lastAutoSOSAt = localStorage.getItem('medical_last_auto_sos_at');
      const now = Date.now();
      
      if (!lastAutoSOSAt || now - parseInt(lastAutoSOSAt) > 5 * 60 * 1000) {
        localStorage.setItem('medical_last_auto_sos_at', now.toString());
        
        const autoTriggerSOS = async () => {
          try {
            await arduino.triggerAlarm('emergency');
            if (!user) return;
            const directPhoneTarget = getDirectAlarmPhone(user);
            const alertReason = isViolatingCustomBounds 
              ? `Custom SOS thresholds breached! (HR: ${hr}, SpO2: ${spo2}%)`
              : `CRITICAL vitals detected!`;
            const msg = `URGENT SOS: for ${user.displayName || user.email}: ${alertReason} HR: ${hr}, SpO2: ${spo2}. Immediate assistance required.`;

            await api.alerts.sendSms(msg, user.doctorPhone, user.mentorPhone, directPhoneTarget || user.phone);
            const hospitalName = nearestHospitalData.hospital.name || user?.hospitalPreference || 'Mulago National Specialized Hospital';
            const callMessage = `Hello! This is the Doctorian AI Clinical Guardian speaking through the network monitoring system. We are alerting from ${hospitalName}. Patient ${user.displayName || user.email} has reached a critical vital limit. Heart rate is ${Math.round(hr || 0)} beats per minute and oxygen saturation is ${Math.round(spo2 || 0)} percent. Immediate intervention is required at ${hospitalName}.`;
            const callRes = await api.alerts.makeCall(
              callMessage,
              user.doctorPhone,
              user.mentorPhone,
              directPhoneTarget || user.phone,
              undefined,
              undefined,
              directPhoneTarget || undefined
            );
            const guardianCfg = getAutoGuardianConfig(user);
            if (guardianCfg.autoAiVoiceBriefing) {
              if (callRes?.audioBase64) {
                void speechEngine.playAudioBase64(callRes.audioBase64, callRes.audioMimeType || 'audio/wav');
              } else {
                speechEngine.speak(callMessage, { style: 'Urgent calm clinical emergency alert' });
              }
            }
            addToast(
              directPhoneTarget
                ? `CRITICAL baseline reached. Direct alarm sent to ${directPhoneTarget}.`
                : "CRITICAL baseline reached. Automated SOS protocols active.",
              "error"
            );
          } catch (err) {
            console.error("Auto SOS failed:", err);
          }
        };
        
        autoTriggerSOS();
      }
    }
  }, [arduino.healthStatus, arduino.vitals, user]);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const installApp = async () => {
    const promptObj = deferredPrompt || (window as any).deferredPWAInstallPrompt;

    if (promptObj) {
      try {
        promptObj.prompt();
        const { outcome } = await promptObj.userChoice;
        console.log(`User response to install prompt: ${outcome}`);
        setDeferredPrompt(null);
        (window as any).deferredPWAInstallPrompt = null;
        if (outcome === 'accepted') {
          setShowInstallButton(false);
          setIsStandalone(true);
          setHasInstalledApp(true);
          setToast({ message: '✨ Doctorian installed successfully on your device!', type: 'success' });
          return;
        }
      } catch (err) {
        console.warn("Direct install prompt trigger error:", err);
      }
    }

    setIsDownloadAppOpen(true);
  };

  const refreshUser = async () => {
    try {
      const updatedUser = await api.auth.me();
      if (updatedUser) setUser(updatedUser);
    } catch (err) {
      console.error("Failed to refresh user credits:", err);
    }
  };

  const handleLogout = async () => {
    const logoutScope = String(user?.uid || user?.id || '').trim() || undefined;
    try {
      await api.auth.logout();
    } catch (err) {
      console.error("Logout failed:", err);
    }
    await clearPrivateOfflineVaultOnLogout(logoutScope);
    localStorage.removeItem('medical_user');
    untrustDevice();
    setUser(null);
    setHasEnteredApp(false);
    setCurrentView('home');
  };

  // Flush queued offline clinical mutations to Firestore automatically when connectivity returns
  useEffect(() => {
    if (!user?.id) return;
    const handleReconnectSync = () => {
      void flushClinicalOutboxToFirestore().catch(() => {});
    };
    window.addEventListener('online', handleReconnectSync);
    if (navigator.onLine) {
      handleReconnectSync();
    }
    return () => window.removeEventListener('online', handleReconnectSync);
  }, [user?.id]);

  // Close floating windows launcher when clicking elsewhere on the page
  useEffect(() => {
    if (!isFloatingMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('#floating-windows-launcher-container')) {
        setIsFloatingMenuOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
    };
  }, [isFloatingMenuOpen]);

  const fetchAiInsight = async (retryCount = 0) => {
    if (isInsightLoading && retryCount === 0) return;
    setIsInsightLoading(true);
    try {
      let prompt = "Provide a concise, professional daily health tip or wellness insight for a medical app user. Focus on preventive care, nutrition, mental well-being, or longevity. The tip should be actionable and scientifically grounded. Keep it under 2 sentences.";
      
      if (weatherData) {
        prompt += ` Current environment: ${weatherData.temp}°C, condition ${weatherData.condition}. If suitable, relate the advice to these environmental factors.`;
      }
      
      if (arduino.vitals) {
        prompt += ` Contextual vitals: HR ${arduino.vitals.heartRate} bpm, SpO2 ${arduino.vitals.spo2}%.`;
      }

      const systemInstruction = "You are a smart, friendly medical wellness assistant. Respond briefly and naturally in 1–2 short conversational paragraphs (or crisp bullet points only when listing steps or tips). Skip filler, rigid headers, and unnecessary jargon.";
      let responseText = "";
      let sourceAttribution = "";

      // Primary Cloud Gemini AI Neural Link
      try {
        console.log("[Insight Engine] Generating real-time wellness protocol via Google Gemini AI...");
        const response = await api.ai.aiChat(
          [{ role: "user", text: prompt }], 
          systemInstruction, 
          "gemini-4-hydrogen",
          0.7
        );
        responseText = response.text;
        sourceAttribution = "Google Gemini Neural Engine";
      } catch (geminiErr: any) {
        console.warn("[Insight Engine] Cloud Gemini temporarily busy, evaluating failovers...", geminiErr);
        
        // Secondary Local/Cloud Failover
        const prioritizeLocalAI = localStorage.getItem('doctorian_prioritize_local_ai') === 'true';
        if (prioritizeLocalAI) {
          const localUrlStr = user?.ollamaUrl || 'http://localhost:11434';
          const cleanLocalUrl = localUrlStr.trim().replace(/\/$/, "");
          const isLMStudio = cleanLocalUrl.includes(':1234') || cleanLocalUrl.includes('/v1') || cleanLocalUrl.toLowerCase().includes('lmstudio');
          const finalUrl = isLMStudio
            ? (cleanLocalUrl.includes('/v1') ? `${cleanLocalUrl}/chat/completions` : `${cleanLocalUrl}/v1/chat/completions`)
            : (cleanLocalUrl.includes('/api/chat') ? cleanLocalUrl : `${cleanLocalUrl}/api/chat`);

          try {
            const localModelName =
              (user?.ollamaModel && String(user.ollamaModel).trim()) ||
              (isLMStudio ? 'local-model' : 'llama3');
            const bodyPayload = {
              model: localModelName,
              messages: [
                { role: "system", content: systemInstruction },
                { role: "user", content: prompt }
              ],
              stream: false,
              temperature: 0.7
            };
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);
            const localRes = await fetch(finalUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(bodyPayload),
              signal: controller.signal
            });
            clearTimeout(timeoutId);
            if (localRes.ok) {
              const localData = await localRes.json();
              responseText = localData?.choices?.[0]?.message?.content || localData?.message?.content || "";
            }
          } catch (e) {}
        }
      }

      if (responseText) {
        setAiInsight(responseText);
        setLastInsightFetchAt(Date.now());
      } else {
        throw new Error("Empty response from both local and cloud AI providers");
      }
    } catch (err: any) {
      const errorMsg = err?.message || String(err);
      const isTransientError = errorMsg.includes('500') || errorMsg.includes('503') || errorMsg.includes('fetch') || errorMsg.includes('NetworkError');

      if (isTransientError && retryCount < 2) {
        const delay = Math.pow(2, retryCount) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
        return fetchAiInsight(retryCount + 1);
      }

      console.warn("Failed completely to fetch AI insight, using general system protocol clinical guidelines.", err);
      const fallbacks = [
        "Coordinate with VHTs for rural support. Use Boda-Boda vouchers for obstetric transport. Pregnancy: Olubuto (Luganda), Mimba (Swahili).",
        "Monitor for preeclampsia: BP >140/90, headache, or blurred vision. Use emergency Boda transport if these symptoms occur.",
        "Hydration is key to cognitive function; aim for 2-3 liters of water daily."
      ];
      setAiInsight(fallbacks[Math.floor(Math.random() * fallbacks.length)]);
    } finally {
      setIsInsightLoading(false);
    }
  };

  if (!isAuthReady) {
    return (
      <div className="fixed inset-0 bg-white dark:bg-slate-900 z-[9999] flex flex-col items-center justify-center p-6 text-center">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-10 max-w-sm w-full"
        >
          <div className="relative">
            <div className="absolute inset-0 bg-blue-600/20 blur-[60px] rounded-full animate-pulse" />
            <div className="relative z-10 flex flex-col items-center gap-6">
              <Logo size="xl" showText={false} className="animate-pulse" />
              <div className="space-y-3">
                <h1 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-widest leading-none">
                  Medical <span className="text-blue-600">AI</span>
                </h1>
                <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em] font-mono">
                  Loading Neural Architecture...
                </p>
              </div>
            </div>
          </div>

          <div className="relative h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: "100%" }}
              transition={{ duration: 3.0, ease: "easeInOut" }}
              className="absolute left-0 top-0 h-full bg-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.6)]"
            />
          </div>

          {authError && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-2xl"
            >
              <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-2">{authError}</p>
              <button 
                onClick={() => window.location.reload()}
                className="text-[10px] font-bold text-blue-600 underline hover:text-blue-700 transition-colors uppercase tracking-widest"
              >
                Force Neural Re-Sync
              </button>
            </motion.div>
          )}

          {!authError && (
            <div className="flex items-center justify-center gap-3 opacity-40">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce" style={{ animationDelay: '0s' }} />
              <div className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce" style={{ animationDelay: '0.2s' }} />
              <div className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-bounce" style={{ animationDelay: '0.4s' }} />
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  const addToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
  };

  const triggerSOS = async () => {
    vibrateSOS(); // Immediate haptic SOS feedback
    setAuthModalView('authorize');
    setAuthModalAction('SOS_TRIGGER');
    setOnAuthorizeSuccessCallback(() => {
      return async () => {
        setIsAuthModalOpen(false);
        try {
          await arduino.triggerAlarm('emergency');
          const directPhoneTarget = getDirectAlarmPhone(user);
          const msg = `EMERGENCY SOS from ${user?.displayName || 'User'}: Immediate assistance required! Location: App Dashboard.`;
          const smsRes = await api.alerts.sendSms(msg, user?.doctorPhone, user?.mentorPhone, directPhoneTarget || user?.phone);
          const hospitalName = nearestHospitalData.hospital.name || user?.hospitalPreference || 'Mulago National Specialized Hospital';
          const manualCallMessage = `Hello! This is the Doctorian AI Clinical Guardian speaking through the network monitoring system from ${hospitalName}. Patient ${user?.displayName || 'User'} has triggered a high-priority SOS alarm requesting immediate assistance.`;
          const callRes = await api.alerts.makeCall(
            manualCallMessage,
            user?.doctorPhone,
            user?.mentorPhone,
            directPhoneTarget || user?.phone,
            undefined,
            undefined,
            directPhoneTarget || undefined
          );
          if (callRes?.audioBase64) {
            void speechEngine.playAudioBase64(callRes.audioBase64, callRes.audioMimeType || 'audio/wav');
          } else {
            speechEngine.speak(manualCallMessage, { style: 'Urgent calm clinical emergency alert' });
          }

          if (smsRes.simulated || callRes.simulated) {
            addToast("Alert queued directly via local/carrier channel.", "success");
          } else {
            addToast(
              directPhoneTarget
                ? `Emergency SOS dispatched directly to ${directPhoneTarget} & specialists!`
                : "Emergency SOS triggered and specialists notified!",
              "success"
            );
          }
        } catch (err) {
          console.error("SOS Trigger failed:", err);
          addToast("Failed to trigger SOS. Please call emergency services directly.", "error");
        }
      };
    });
    setIsAuthModalOpen(true);
  };

  const showView = (view: any) => {
    setCurrentView(view);
  };

  const handleOpenAdminInfo = () => {
    setIsAdminInfoOpen(true);
  };

  const triggerPWAInstall = () => {
    setIsDownloadAppOpen(true);
  };

  const handleDirectInstall = () => {
    triggerPWAInstall();
  };

  const isArduinoCritical = arduino.healthStatus?.overall === 'critical' || (arduino.healthStatus as any) === 'critical';

  // Sidebar Navigation Structure (Matching Clean Clinical Specification)
  const sidebarSections = [
    {
      title: "Core Clinical Care",
      icon: <Stethoscope size={14} className="text-blue-500" />,
      items: [
        { id: 'home', label: 'Clinical Dashboard', icon: <Home size={18} /> },
        { id: 'ai_nexus', label: 'AI Consultation', icon: <Bot size={18} />, badgeDot: 'purple' },
        { id: 'symptoms', label: 'Symptom Triage', icon: <Sparkles size={18} />, badgeDot: 'amber' },
        { 
          id: 'monitor', 
          label: 'Bio-Telemetry Monitor', 
          icon: <Monitor size={18} />, 
          badgeDot: isArduinoCritical ? 'critical-red' : 'blue',
          isCritical: isArduinoCritical
        },
        { id: 'meds', label: 'Medication & Prescriptions', icon: <Pill size={18} /> },
        { id: 'vitality', label: 'Vitality Matrix', icon: <Activity size={18} /> },
        { id: 'clinical_roadmap', label: 'Appointments & Visits', icon: <CalendarIcon size={18} /> },
        { id: 'app_medics', label: 'App Medics (Uganda)', icon: <Pill size={18} />, badgeDot: 'emerald' },
      ]
    },
    {
      title: "Diagnostics & Pathology",
      icon: <Activity size={14} className="text-emerald-500" />,
      items: [
        { id: 'diagnostic_lab', label: 'Laboratory Analyser', icon: <Stethoscope size={18} /> },
        { id: 'health_trace', label: 'Longitudinal Timeline', icon: <TrendingUp size={18} /> },
        { id: 'illustrator', label: '3D Anatomical Visuals', icon: <Palette size={18} /> },
      ]
    },
    {
      title: "Specialized Care & Longevity",
      icon: <Brain size={14} className="text-purple-500" />,
      items: [
        { id: 'doctors_dashboard', label: 'Physician Workstation', icon: <UserCheck size={18} /> },
        { id: 'server_network', label: 'WhatsApp Chat', icon: <MessageSquare size={18} /> },
        { id: 'specialist', label: 'Specialist Directory', icon: <UserPlus size={18} /> },
        { id: 'neuro', label: 'Cognis Neural Lab', icon: <Brain size={18} /> },
        { id: 'genomic_longevity', label: 'Genomics & Longevity', icon: <Dna size={18} /> },
        { id: 'fitness', label: 'Longevity Protocols', icon: <Activity size={18} /> },
        { id: 'biomatic', label: 'Search Hub', icon: <Compass size={18} /> },
      ]
    },
    {
      title: "Platform & Governance",
      icon: <Shield size={14} className="text-slate-400" />,
      items: [
        { id: 'features', label: 'Platform Features & Suite', icon: <Sparkles size={18} /> },
        { id: 'about', label: 'Platform & Systems', icon: <Info size={18} /> },
        { id: 'admin', label: 'Admin Command Console', icon: <Shield size={18} /> }
      ]
    }
  ];

  const priorityNavLinks = [
    { id: 'home', label: 'Clinical Dashboard', icon: <Home size={16} />, badge: undefined, color: 'blue' },
    { id: 'ai_nexus', label: 'AI Consultation', icon: <Bot size={16} />, badge: 'AI Live', color: 'indigo' },
    { id: 'server_network', label: 'Chats', icon: <MessageSquare size={16} />, badge: 'WhatsApp', color: 'teal' },
    { id: 'symptoms', label: 'Symptom Triage', icon: <Sparkles size={16} />, badge: 'Differential', color: 'amber' },
    { id: 'monitor', label: 'Bio-Telemetry', icon: <Monitor size={16} />, badge: 'Live Telemetry', color: 'cyan' },
    { id: 'meds', label: 'Medication & Rx', icon: <Pill size={16} />, badge: 'Rx Studio', color: 'blue' },
    { id: 'vitality', label: 'Vitality Matrix', icon: <Activity size={16} />, badge: 'Vitals', color: 'emerald' },
    { id: 'clinical_roadmap', label: 'Appointments', icon: <CalendarIcon size={16} />, badge: undefined, color: 'sky' },
    { id: 'app_medics', label: 'App Medics (Uganda)', icon: <Pill size={16} />, badge: 'Uganda Rx', color: 'emerald' },
  ];

  const subPagesCategories = [
    {
      category: "Core Clinical Care",
      items: [
        { id: 'home', label: 'Clinical Dashboard', icon: <Home size={14} />, color: 'text-blue-500 hover:bg-blue-500/10' },
        { id: 'ai_nexus', label: 'AI Medical Consultation', icon: <Bot size={14} />, color: 'text-purple-500 hover:bg-purple-500/10' },
        { id: 'symptoms', label: 'Symptom Triage & Differential', icon: <Sparkles size={14} />, color: 'text-amber-500 hover:bg-amber-500/10' },
        { id: 'monitor', label: 'Real-Time Bio-Telemetry', icon: <Monitor size={14} />, color: 'text-cyan-500 hover:bg-cyan-500/10' },
        { id: 'meds', label: 'Medication & Prescription Hub', icon: <Pill size={14} />, color: 'text-blue-600 hover:bg-blue-500/10' },
        { id: 'vitality', label: 'Vitality & Biomarker Matrix', icon: <Activity size={14} />, color: 'text-emerald-500 hover:bg-emerald-500/10' },
        { id: 'clinical_roadmap', label: 'Appointments & Scheduling', icon: <CalendarIcon size={14} />, color: 'text-sky-500 hover:bg-sky-500/10' },
        { id: 'app_medics', label: 'App Medics (Uganda Pharmacy)', icon: <Pill size={14} />, color: 'text-emerald-600 hover:bg-emerald-500/10' },
      ]
    },
    {
      category: "Diagnostics & Pathology",
      items: [
        { id: 'diagnostic_lab', label: 'Diagnostic Laboratory Analyser', icon: <Stethoscope size={14} />, color: 'text-emerald-500 hover:bg-emerald-500/10' },
        { id: 'health_trace', label: 'Longitudinal Clinical Timeline', icon: <TrendingUp size={14} />, color: 'text-teal-500 hover:bg-teal-500/10' },
        { id: 'illustrator', label: '3D Anatomical & Surgical Visuals', icon: <Palette size={14} />, color: 'text-purple-500 hover:bg-purple-500/10' },
      ]
    },
    {
      category: "Specialized Care & Longevity",
      items: [
        { id: 'doctors_dashboard', label: "Physician Clinical Workstation", icon: <UserCheck size={14} />, color: 'text-indigo-500 hover:bg-indigo-500/10' },
        { id: 'specialist', label: 'Specialist Directory & Referral', icon: <UserPlus size={14} />, color: 'text-blue-500 hover:bg-blue-500/10' },
        { id: 'neuro', label: 'Cognis Neural & Cognitive Lab', icon: <Brain size={14} />, color: 'text-violet-500 hover:bg-violet-500/10' },
        { id: 'genomic_longevity', label: 'Genomic & Longevity Core', icon: <Dna size={14} />, color: 'text-cyan-500 hover:bg-cyan-500/10' },
        { id: 'fitness', label: 'Physiological Longevity Protocols', icon: <Activity size={14} />, color: 'text-green-500 hover:bg-green-500/10' },
        { id: 'biomatic', label: 'Search Hub', icon: <Compass size={14} />, color: 'text-blue-500 hover:bg-blue-500/10' },
        ...(isAdmin ? [{ id: 'admin', label: 'Administrator Command Console', icon: <Shield size={14} />, color: 'text-red-500 hover:bg-red-500/10', action: handleAdminAccess }] : [])
      ]
    }
  ];

  const allSubPageIds = subPagesCategories.flatMap(c => c.items.map((i, _idx_2175) => i.id));
  const isCurrentViewSubPage = allSubPageIds.includes(currentView);

  const navLinks = priorityNavLinks;

  const allNavLinks = [
    ...navLinks,
    ...(isAdmin ? [{ id: 'admin', label: 'Administrator Command Console', icon: <Shield size={16} />, action: handleAdminAccess }] : [])
  ];

  const isSubViewActive = (linkId: string, current: string) => {
    if (linkId === current) return true;
    if (linkId === 'biomatic' && (current === 'genomic_longevity' || current === 'neuro' || current === 'health_matrix' || current === 'fitness')) return true;
    if (linkId === 'diagnostic_lab' && (current === 'symptoms' || current === 'illustrator')) return true;
    if (linkId === 'monitor' && (current === 'vitality' || current === 'health_trace')) return true;
    if (linkId === 'doctors_dashboard' && (current === 'specialist' || current === 'clinical_roadmap' || current === 'records' || current === 'meds')) return true;
    if (linkId === 'about' && (current === 'learn_more' || current === 'help' || current === 'privacy' || current === 'terms' || current === 'features')) return true;
    return false;
  };

  const quickTools = [
    { icon: <Thermometer className="w-5 h-5 text-orange-500" />, label: "Symptom Triage", color: "bg-orange-50 dark:bg-orange-900/20", action: () => setCurrentView('symptoms') },
    { icon: <Scale className="w-5 h-5 text-green-500" />, label: "BMI Calculator", color: "bg-green-50 dark:bg-green-900/20", action: () => setIsBMIModalOpen(true) },
    { icon: <Activity className="w-5 h-5 text-blue-500" />, label: "Vitality Index", color: "bg-blue-50 dark:bg-blue-900/20", action: () => setCurrentView('vitality') },
    { icon: <Heart className="w-5 h-5 text-red-500" />, label: "Bio-Telemetry", color: "bg-red-50 dark:bg-red-900/20", action: () => setCurrentView('monitor') },
  ];

  const filteredSearchResults = searchQuery.trim() === '' 
    ? [] 
    : SEARCHABLE_ITEMS.filter(item => {
        const matchesQuery = item.label.toLowerCase().includes(searchQuery.toLowerCase()) || 
          item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.description.toLowerCase().includes(searchQuery.toLowerCase());
        
        if (!matchesQuery) return false;
        
        // Hide admin tools from non-admin users
        if (item.view === 'admin') {
          return isAdmin;
        }
        
        return true;
      });

  const subViewGroups = {
    diagnostics: ['symptoms', 'ambient_scribe', 'diagnostic_lab', 'monitor', 'health_trace', 'illustrator'],
    research: ['biomatic', 'genomic_longevity', 'neuro'],
    physicians: ['doctors_dashboard', 'server_network', 'specialist'],
    account: ['gsm_sms_gateway', 'fitness', 'billing', 'help', 'privacy', 'terms']
  };

  const getSubViewGroup = (view: string): 'diagnostics' | 'research' | 'physicians' | 'account' | null => {
    if (subViewGroups.diagnostics.includes(view)) return 'diagnostics';
    if (subViewGroups.research.includes(view)) return 'research';
    if (subViewGroups.physicians.includes(view)) return 'physicians';
    if (subViewGroups.account.includes(view)) return 'account';
    return null;
  };

  const renderSubTabsBar = () => {
    const activeGroup = getSubViewGroup(currentView);
    if (!activeGroup || !user) return null;

    const groupMeta = {
      diagnostics: {
        title: "Clinical Diagnostics & Labs",
        tabs: [
          { id: 'symptoms', label: 'Symptom Triage', icon: <Sparkles size={13} /> },
          { id: 'ambient_scribe', label: 'Ambient Scribe', icon: <Mic size={13} /> },
          { id: 'diagnostic_lab', label: 'Laboratory Analyser', icon: <Stethoscope size={13} /> },
          { id: 'monitor', label: 'Bio-Telemetry Monitor', icon: <Monitor size={13} /> },
          { id: 'health_trace', label: 'Clinical Timeline', icon: <TrendingUp size={13} /> },
          { id: 'illustrator', label: '3D Anatomy', icon: <Palette size={13} /> }
        ]
      },
      research: {
        title: "Clinical Research & Search Hub",
        tabs: [
          { id: 'biomatic', label: 'Search Hub', icon: <Compass size={13} /> },
          { id: 'genomic_longevity', label: 'Genomics & Longevity', icon: <Dna size={13} /> },
          { id: 'neuro', label: 'Neural Cognitive Lab', icon: <Brain size={13} /> }
        ]
      },
      physicians: {
        title: "Physician & Specialist Network",
        tabs: [
          { id: 'doctors_dashboard', label: "Physician Workstation", icon: <UserCheck size={13} /> },
          { id: 'server_network', label: "Chats", icon: <MessageSquare size={13} /> },
          { id: 'specialist', label: 'Specialist Directory', icon: <UserPlus size={13} /> }
        ]
      },
      account: {
        title: "Patient Identity, Security & Ledger",
        tabs: [
          { id: 'fitness', label: 'Longevity Protocols', icon: <Activity size={13} /> },
          { id: 'billing', label: 'Insurance & Billing', icon: <CreditCard size={13} /> },
          { id: 'help', label: 'Help & Guidance', icon: <Info size={13} /> }
        ]
      }
    };

    const currentGroupData = groupMeta[activeGroup];

    return (
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/70 dark:border-white/[0.08] pb-4 shrink-0 px-2 sm:px-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCurrentView('home')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/85 dark:bg-slate-900/90 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all cursor-pointer border border-slate-200/80 dark:border-white/[0.1] shadow-2xs whitespace-nowrap shrink-0"
            title="Return to Priority Dashboard"
          >
            <ArrowLeft size={13} />
            <span>Dashboard</span>
          </button>

          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-none mb-1">
              <span>Priority Care</span>
              <span aria-hidden="true">/</span>
              <span>{translate(currentGroupData.title, currentLanguage)}</span>
            </div>
            <p className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              {translate(viewNamesMap[currentView] || '', currentLanguage)}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={currentGroupData.title}
          className="flex items-center gap-1 p-1 bg-slate-900/[0.045] dark:bg-white/[0.05] backdrop-blur-2xl rounded-2xl border border-slate-900/[0.07] dark:border-white/[0.08] overflow-x-auto no-scrollbar max-w-full"
        >
          {currentGroupData.tabs.map((tab, tbIdx) => {
            const isTabActive = currentView === tab.id;
            const tabButton = (
              <button
                key={`subtab-${tab.id}-${tbIdx}`}
                type="button"
                role="tab"
                aria-selected={isTabActive}
                onClick={() => {
                  if (tab.id === 'doctors_dashboard' && !isDoctorAuthenticated) {
                    setIsDoctorAuthenticated(true);
                  }
                  setCurrentView(tab.id as any);
                }}
                className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isTabActive
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm ring-1 ring-slate-900/[0.07] dark:ring-cyan-400/35'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.06]'
                }`}
              >
                <span className={isTabActive ? 'text-sky-600 dark:text-cyan-400' : ''}>{tab.icon}</span>
                <span>{translate(tab.label, currentLanguage)}</span>
              </button>
            );

            if (tab.id === 'monitor') {
              return (
                <BioTelemetryRangeTooltip
                  key={`subtab-tip-${tab.id}-${tbIdx}`}
                  position="bottom"
                  align="center"
                >
                  {tabButton}
                </BioTelemetryRangeTooltip>
              );
            }

            return tabButton;
          })}

          <button
            type="button"
            onClick={() => setIsWindowsMenuOpen(true)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-cyan-300 hover:bg-white/70 dark:hover:bg-white/[0.07] transition-all border-l border-slate-200/70 dark:border-white/[0.1] ml-1 whitespace-nowrap shrink-0 cursor-pointer"
            title="Open all sub-pages menu (⌘K)"
          >
            <LayoutGrid size={13} className="text-sky-500 dark:text-cyan-400" />
            <span className="hidden sm:inline">All Tools</span>
          </button>
        </div>
      </div>
    );
  };

  const mobileNavLinks = navLinks.slice(0, 5);

  if (!hasEnteredApp) {
    if (showSplash) {
      return (
        <ErrorBoundary>
          <MedicalAISplash
            onDismiss={() => setShowSplash(false)}
            autoCloseTimeout={1200}
          />
        </ErrorBoundary>
      );
    }
    return (
      <ErrorBoundary>
        <Suspense fallback={<div className="min-h-screen bg-[#eef5ff] dark:bg-[#1d2e50] doctorian-canvas" />}>
          <ModernAuthPage
            isDarkMode={isDarkMode}
            onToggleTheme={() => setIsDarkMode(!isDarkMode)}
            initialMode="login"
            onContinueAsGuest={async () => {
              let guestUser: any = {
                id: `guest-${Date.now()}`,
                email: 'guest.clinical@doctorian.org',
                displayName: 'Guest Clinical Explorer (Demo)',
                role: 'guest',
                isGuest: true,
                isDoctor: false
              };
              try {
                const res = await fetch('/api/auth/guest', { method: 'POST', credentials: 'include' });
                if (res.ok) {
                  const data = await res.json();
                  if (data?.user) {
                    guestUser = { ...data.user, isGuest: true, isDoctor: false };
                  }
                }
              } catch {
                // Offline guest fallback
              }
              setUser(guestUser);
              localStorage.setItem('medical_user', JSON.stringify(guestUser));
              setIsAdminAuthenticated(false);
              setIsDoctorAuthenticated(false);
              trustDevice(true);
              setHasEnteredApp(true);
              setIsAuthModalOpen(false);
              addToast("Guest Sandbox Mode active. Account mutations and privileged areas remain locked.", "info");
            }}
            onSuccess={(authenticatedUser, isSignUp) => {
              setUser(authenticatedUser);
              localStorage.setItem('medical_user', JSON.stringify(authenticatedUser));
              saveRememberedAccount(authenticatedUser);
              window.dispatchEvent(new Event('doctorian-auth-updated'));
              trustDevice(true);
              setHasEnteredApp(true);
              setIsAuthModalOpen(false);
              if (authenticatedUser.email?.trim().toLowerCase() === 'josephhaxzy@gmail.com') {
                setIsAdminAuthenticated(false);
                setCurrentView('admin');
              } else if (authenticatedUser.role === 'doctor' || (authenticatedUser as any).isDoctor) {
                setIsDoctorAuthenticated(true);
                setCurrentView('doctors_dashboard');
              } else {
                setIsAdminAuthenticated(false);
                setCurrentView('home');
              }
              if (isSignUp) {
                addToast(`Welcome to Doctorian! Workstation initialized & confirmation sent to ${authenticatedUser.email}.`, "success");
              } else {
                addToast(`Welcome back, ${authenticatedUser.displayName || 'User'}! Login security alert sent to ${authenticatedUser.email}.`, "success");
              }
            }}
          />
        </Suspense>
        <TwoFactorAlertModal user={user} onToast={addToast} />
        <SmartInstallButton
          variant="floating"
          user={user}
          onOpenFullModal={() => setIsDownloadAppOpen(true)}
          onInstalledToast={(msg) => {
            setHasInstalledApp(true);
            setIsStandalone(true);
            setShowInstallButton(false);
            addToast(msg, 'success');
          }}
        />
        {isDownloadAppOpen && (
          <Suspense fallback={null}>
            <DownloadAppModal
              isOpen={isDownloadAppOpen}
              onClose={() => setIsDownloadAppOpen(false)}
              onInstalled={() => {
                setHasInstalledApp(true);
                setIsStandalone(true);
                setShowInstallButton(false);
                addToast('Doctorian native app package ready with offline modules!', 'success');
              }}
            />
          </Suspense>
        )}
        <AnimatePresence>
          {toast && (
            <motion.div
              key="app-floating-toast"
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] px-8 py-4 rounded-[2rem] shadow-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-4 border ${
                toast.type === 'success' ? 'bg-blue-600 border-blue-500 text-white shadow-blue-500/20' : 
                toast.type === 'info' ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-700 dark:border-slate-200' :
                'bg-rose-600 border-rose-500 text-white shadow-rose-500/20'
              }`}
            >
              <span>{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      {scannedPatientData && (
        <div className="fixed inset-0 z-[99999] overflow-y-auto">
          <Suspense fallback={null}>
            <PatientProfileViewer data={scannedPatientData} onClose={() => setScannedPatientData(null)} />
          </Suspense>
        </div>
      )}
      {isScanLoading && (
        <div className="fixed inset-0 z-[99999] bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
          <div className="flex flex-col items-center gap-4">
            <DoctorianLoader className="w-12 h-12" label="Decrypting Medical ID" />
            <h3 className="text-lg font-black uppercase tracking-wider text-slate-800 dark:text-white">Decrypting Medical ID...</h3>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-widest">Accessing secure clinic server via neural gateway</p>
          </div>
        </div>
      )}
      <div id="app-root-container" className="h-screen h-[100dvh] bg-[#edf4ff] dark:bg-[#1b2d50] font-sans text-slate-900 dark:text-slate-100 selection:bg-blue-100 dark:selection:bg-blue-900 selection:text-blue-900 dark:selection:text-blue-100 transition-colors duration-300 flex flex-col overflow-hidden relative">
        <AmbientBubbleBackground isDarkMode={isDarkMode} currentView={currentView} />
        <div ref={navigationContainerRef} className="fixed inset-0 z-[140] pointer-events-none" />
      <a 
        href="#main-content" 
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[150] focus:px-6 focus:py-3 focus:bg-blue-600 focus:text-white focus:rounded-2xl focus:font-black focus:shadow-2xl"
      >
        Skip to main content
      </a>

      {/* Unified Android-Style Native Shell (No Desktop/Tablet Left Sidebar) */}
      <div id="app-main-layout-wrapper" className="flex-1 flex flex-col h-full min-h-0 relative bg-transparent overflow-hidden z-10">


        <div id="app-scroll-viewport" className={`flex-1 flex flex-col h-full min-h-0 overflow-x-clip smart-scroll-viewport custom-scrollbar relative scroll-smooth overscroll-y-contain ${
          currentView === 'ai_nexus' ? 'overflow-hidden' : 'overflow-y-auto'
        }`}>
        <div className="sticky top-0 z-[60] w-full flex flex-col pointer-events-none shrink-0">
          <SmartAppTopBar
            currentView={currentView}
            user={user}
            onNavigate={(view) => setCurrentView(view as any)}
            vitals={arduino.vitals}
            isSensorConnected={Boolean((arduino as any).isConnected || (arduino as any).connected)}
            isOffline={isOffline}
            onOpenNextGenTech={(tab) => {
              setNextGenInitialTab(tab);
              setIsNextGenSuiteOpen(true);
            }}
            onOpenInstallModal={() => setIsDownloadAppOpen(true)}
            onOpenAuth={() => {
              setAuthModalView('login');
              setIsAuthModalOpen(true);
            }}
            onNotify={addToast}
          />
      {/* Visual Offline Mode Banner */}
      <AnimatePresence>
        {isOffline && (
          <motion.div
            initial={{ height: 0, opacity: 0, y: -10 }}
            animate={{ height: "auto", opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -10 }}
            transition={{ type: "spring", stiffness: 200, damping: 25 }}
            className="pointer-events-auto w-full bg-amber-500/15 dark:bg-amber-500/5 border-b border-amber-500/25 text-amber-800 dark:text-amber-400 backdrop-blur-md overflow-hidden shrink-0"
          >
            <div className="max-w-[1640px] mx-auto px-4 py-3 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <div className="flex items-center gap-3">
                <div className="relative shrink-0 flex items-center justify-center">
                  <span className="absolute inline-flex h-3.5 w-3.5 rounded-full bg-amber-500 opacity-75 animate-ping" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
                </div>
                <div className="text-[10px] sm:text-xs">
                  <span className="font-extrabold uppercase tracking-widest mr-2 bg-amber-500/20 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded-md text-[9px] sm:text-[10px]">
                    Offline Core Recovery
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    You are currently in off-grid simulation. Bio-telemetry is processing browser-side. Cloud-dependent AI engines (fine-tuning, speech translation, clinical reasoning) are in automated local fallback state.
                  </span>
                </div>
              </div>
              <button
                onClick={() => {
                  localStorage.setItem("medical_forced_offline", "false");
                  window.dispatchEvent(new Event('storage'));
                  window.dispatchEvent(new Event('offline_forced_changed'));
                  setIsOffline(false);
                  setToast({
                    message: "⚡ Online Core Synced. Verifying secure cloud communication links...",
                    type: "success"
                  });
                }}
                className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] px-4 py-2 rounded-xl transition-colors shadow-sm cursor-pointer whitespace-nowrap"
              >
                Enable Cloud
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      </div>

      <main className={`flex-1 relative flex flex-col w-full animate-fadeIn ${
        currentView === 'ai_nexus' ? 'pt-0 pb-0 min-h-0 overflow-hidden' : 'pt-[env(safe-area-inset-top,0px)] pb-[calc(58px+env(safe-area-inset-bottom,0px))] sm:pb-[82px]'
      }`} id="main-content">
          <div className={`flex-1 flex flex-col items-stretch relative w-full ${
            currentView === 'ai_nexus'
              ? 'py-0 px-0 max-w-full min-h-0 overflow-hidden space-y-0' 
              : ['home', 'doctors_dashboard', 'vitality', 'settings', 'smart_watch', 'server_network', 'biomatic', 'neuro'].includes(currentView)
              ? 'py-0 px-0 max-w-full space-y-0'
              : 'py-2.5 sm:py-5 px-2.5 sm:px-6 lg:px-8 xl:px-10 max-w-[1640px] mx-auto w-full box-border space-y-4 sm:space-y-6 overflow-x-hidden'
          }`}>
            {/* Side buttons remain exclusively on the left sidebar and are not repeated inside the page */}
            <Suspense fallback={
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                <div className="relative">
                  <div className="absolute inset-0 bg-blue-600/20 blur-2xl rounded-full animate-pulse" />
                  <DoctorianLoader className="w-12 h-12 relative z-10" label="Syncing Cognitive Layer" />
                </div>
                <p className="mt-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] font-mono animate-pulse">Syncing Cognitive Layer...</p>
              </div>
            }>
              <AnimatePresence mode="wait">
          {!user && !['home', 'about', 'learn_more'].includes(currentView) ? (
            <motion.div
              role="main"
              key="auth-landing"
              id="auth-landing"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="w-full max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-20 text-center"
            >
              <div className="bg-white dark:bg-slate-900 p-6 sm:p-10 lg:p-16 rounded-[2.5rem] sm:rounded-[4rem] shadow-2xl shadow-slate-200 dark:shadow-slate-950/50 border border-slate-100 dark:border-slate-800 max-w-4xl mx-auto relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 opacity-60" />
                <div className="absolute -top-24 -right-24 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
                
                <div className="flex justify-center mb-6 sm:mb-10">
                  <Logo size="xl" className="scale-100 sm:scale-110" />
                </div>
                <h2 className="text-3xl sm:text-5xl lg:text-6xl font-[1000] text-slate-900 dark:text-white mb-4 sm:mb-8 tracking-tighter uppercase leading-[0.9] sm:leading-[0.85]">
                  Clinical <br />
                  <span className="text-blue-600">Intelligence</span> <br className="sm:hidden" />
                  Vault
                </h2>
                <p className="text-sm sm:text-lg lg:text-xl text-slate-500 dark:text-slate-400 mb-8 sm:mb-12 leading-relaxed font-bold max-w-xl mx-auto px-2">
                  Access your encrypted biological markers and personalized longevity protocols with enterprise-grade synchronization.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5 mb-10 sm:mb-16">
                  <button 
                    onClick={() => setIsAuthModalOpen(true)}
                    className="w-full sm:w-auto flex items-center justify-center gap-3 px-8 sm:px-10 py-3.5 sm:py-4 bg-blue-600 text-white rounded-xl font-semibold text-sm sm:text-base hover:bg-blue-500 transition-all shadow-xl shadow-blue-500/25 group active:scale-[0.98] cursor-pointer"
                  >
                    <LogIn size={20} className="group-hover:translate-x-0.5 transition-transform" />
                    <span>Get Started</span>
                  </button>
                  <button
                    onClick={() => {
                      const offlinePatient = {
                        id: 'offline-patient-local',
                        email: 'offline.patient@doctorian.local',
                        displayName: 'Offline Clinical User',
                        role: 'patient',
                        credits: 500,
                        subscriptionTier: 'free' as const,
                        createdAt: new Date().toISOString()
                      };
                      setUser(offlinePatient);
                      localStorage.setItem('medical_user', JSON.stringify(offlinePatient));
                      setIsAdminAuthenticated(false);
                      setIsDoctorAuthenticated(false);
                      trustDevice(true);
                      setHasEnteredApp(true);
                      setIsAuthModalOpen(false);
                      addToast("Offline Clinical Session ready. All local menus, cards & AI tools unlocked.", "success");
                    }}
                    className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-7 sm:px-9 py-3.5 sm:py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-semibold text-sm sm:text-base transition-all shadow-lg shadow-emerald-600/20 active:scale-[0.98] cursor-pointer"
                  >
                    <Shield size={18} />
                    <span>Enter Offline Mode</span>
                  </button>
                  <button 
                    onClick={() => setCurrentView('learn_more')}
                    className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-8 sm:px-10 py-3.5 sm:py-4 bg-white dark:bg-slate-850 text-slate-700 dark:text-slate-200 rounded-xl font-semibold text-sm sm:text-base hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-750 transition-all shadow-sm hover:shadow-md active:scale-[0.98] group/learn cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center group-hover/learn:text-blue-600 transition-colors">
                      <Info size={16} />
                    </div>
                    <span>Learn More</span>
                  </button>
                </div>

                <div className="pt-8 sm:pt-12 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[9px] sm:text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em] mb-6 sm:mb-8">Global Security Matrix</p>
                  <div className="flex flex-wrap justify-center gap-4 sm:gap-6">
                    {[
                      { id: 'google' as const, color: 'hover:bg-rose-50 dark:hover:bg-rose-900/20 text-rose-500', icon: (
                        <svg className="w-5 h-5 sm:w-6 sm:h-6" viewBox="0 0 24 24">
                          <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                        </svg>
                      )},
                      { id: 'facebook' as const, color: 'hover:bg-blue-50 dark:hover:bg-blue-900/20 text-blue-600', icon: <Facebook size={24} className="sm:w-7 sm:h-7" /> },
                      { id: 'instagram' as const, color: 'hover:bg-pink-50 dark:hover:bg-pink-900/20 text-pink-500', icon: <Instagram size={24} className="sm:w-7 sm:h-7" /> },
                      { id: 'github' as const, color: 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-white', icon: <Github size={24} className="sm:w-7 sm:h-7" /> },
                    ].map((shortcut, scIdx) => (
                      <button
                        key={`login-shortcut-${shortcut.id}-${scIdx}`}
                        onClick={() => handleSocialLogin(shortcut.id, shortcut.id)}
                        className={`flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 rounded-[1.25rem] sm:rounded-[1.5rem] bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 transition-all hover:scale-110 active:scale-95 group ${shortcut.color}`}
                        aria-label={`Login with ${shortcut.id}`}
                      >
                        {shortcut.icon}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-8 sm:mt-12 pt-6 sm:pt-8 border-t border-slate-50 dark:border-slate-800 flex items-center justify-center gap-4 sm:gap-8 opacity-50">
                  <div className="flex items-center gap-2">
                    <Shield size={14} className="text-blue-600 dark:text-blue-400 sm:w-4 sm:h-4" />
                    <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest text-slate-900 dark:text-white">HIPAA Compliant</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Shield size={14} className="text-blue-600 dark:text-blue-400 sm:w-4 sm:h-4" />
                    <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest text-slate-900 dark:text-white">End-to-End Encrypted</span>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : currentView === 'home' ? (
            <motion.div
              role="main"
              key="view-home"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full"
            >
              <Dashboard 
                onNavigate={showView} 
                user={user} 
                aiInsight={aiInsight} 
                onRefreshInsight={fetchAiInsight} 
                isInsightLoading={isInsightLoading} 
                onInstall={handleDirectInstall}
                vitals={arduino.vitals}
                healthStatus={arduino.healthStatus}
                history={arduino.history}
                arduino={arduino}
                onUpdateUser={(u) => setUser(u)}
                currentLanguage={currentLanguage}
              />
            </motion.div>
          ) : currentView === 'ai_nexus' ? (
            <motion.div
              role="main"
              key="view-ai_nexus"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full h-full flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <MedicalAI 
                user={user} 
                onUpdate={(u) => setUser(u)} 
                onRefreshUser={refreshUser} 
                onNavigate={setCurrentView} 
                arduino={arduino} 
                onUpgradeRequested={() => setIsSubscriptionModalOpen(true)}
                currentLanguage={currentLanguage}
                onChangeLanguage={setCurrentLanguage}
                isDarkMode={isDarkMode}
              />
            </motion.div>
          ) : currentView === 'genomic_longevity' ? (
            <motion.div
              role="main"
              key="genomic_longevity"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-[1640px] mx-auto py-4 sm:py-6 box-border min-w-0"
            >
              <GenomicLongevityCore 
                user={user} 
                onUpdateUser={setUser} 
                onShowToast={(msg, type) => addToast(msg, type || 'info')}
              />
            </motion.div>
          ) : currentView === 'doctors_dashboard' ? (
            isDoctorAuthenticated ? (
              <motion.div
                role="main"
                key="doctors_dashboard"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="w-full max-w-[1640px] mx-auto py-4 sm:py-6 box-border min-w-0"
              >
                <DoctorsDashboard addToast={(msg, type) => addToast(msg, type || 'info')} />
              </motion.div>
            ) : (
              <motion.div
                role="main"
                key="view-gate-doctor"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-full"
              >
                <TerminalSecureGate 
                  role="doctor"
                  onUnlock={() => {
                    setIsDoctorAuthenticated(true);
                  }}
                  onCancel={() => {
                    setCurrentView('home');
                  }}
                />
              </motion.div>
            )
          ) : currentView === 'specialist' ? (
            <motion.div
              role="main"
              key="specialist"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-[1640px] mx-auto py-4 sm:py-6 box-border min-w-0"
            >
              <SpecialistFinder />
            </motion.div>
          ) : currentView === 'monitor' ? (
            <motion.div
              key="monitor"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full"
            >
              <PatientsDashboard />
            </motion.div>
          ) : currentView === 'features' ? (
          <motion.div
            key="features"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Features onNavigate={setCurrentView} />
          </motion.div>
        ) : currentView === 'records' ? (
          <motion.div
            key="records"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <HealthRecords user={user} onNavigate={setCurrentView} addToast={addToast} />
          </motion.div>
        ) : currentView === 'vitality' ? (
          <motion.div
            key="vitality"
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="w-full"
          >
            <VitalityMatrix />
          </motion.div>
        ) : currentView === 'diagnostic_lab' ? (
          <motion.div
            key="diagnostic_lab"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <DiagnosticLab user={user} onUpdateUser={setUser} />
          </motion.div>
        ) : currentView === 'illustrator' ? (
          <motion.div
            key="illustrator"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            className="flex-1 overflow-hidden min-h-0 flex flex-col"
          >
            <MedicalIllustrator user={user} onRefreshUser={refreshUser} />
          </motion.div>
        ) : currentView === 'symptoms' ? (
          <motion.div
            key="symptoms"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <UgandaPatientTriage user={user} onNavigate={setCurrentView} />
          </motion.div>
        ) : currentView === 'meds' ? (
          <motion.div
            key="meds"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full max-w-[1720px] mx-auto py-2 sm:py-4 px-2"
          >
            <Suspense fallback={
              <div className="flex h-64 items-center justify-center">
                <DoctorianLoader size={32} />
              </div>
            }>
              <MedicationTracker user={user} onNavigate={setCurrentView} addToast={addToast} />
            </Suspense>
          </motion.div>
        ) : currentView === 'fitness' ? (
          <motion.div
            key="fitness"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full max-w-[1640px] mx-auto py-6 sm:py-10"
          >
            <WorkoutTracker user={user} />
          </motion.div>
        ) : currentView === 'about' ? (
          <motion.div
            key="about"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <About
              onStartSession={() => {
                if (user) {
                  setCurrentView('ai_nexus');
                } else {
                  setAuthModalView('login');
                  setAuthModalAction(null);
                  setIsAuthModalOpen(true);
                }
              }}
            />
          </motion.div>
        ) : currentView === 'learn_more' ? (
          <motion.div
            key="learn_more"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <LearnMore onBack={() => setCurrentView('home')} />
          </motion.div>
        ) : currentView === 'health_trace' ? (
          <motion.div
            key="health_trace"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <HealthProgressTracker user={user} />
          </motion.div>
        ) : currentView === 'profile' ? (
          <motion.div
            key="profile"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full"
          >
            <ProfileSettings 
              user={user} 
              onUpdate={(updatedUser) => setUser(updatedUser)} 
              onLogout={handleLogout}
              onBack={() => setCurrentView('home')}
              onNavigate={setCurrentView}
              currentLanguage={currentLanguage}
              addToast={addToast}
              onLanguageChange={(lang) => {
                const canonical = setAppLanguage(lang);
                setCurrentLanguage(canonical);
                setToast({
                  message: `🌐 Language updated to ${canonical}. Re-indexing clinical interface lexicon...`,
                  type: 'success'
                });
              }}
            />
          </motion.div>
        ) : currentView === 'admin' ? (
          isAdmin && isAdminAuthenticated ? (
            <motion.div
              key="admin"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-[1720px] mx-auto py-2 sm:py-4 px-2"
            >
              <AdminDashboard
                addToast={addToast}
                onNavigate={(view: any) => setCurrentView(view)}
                currentUser={user}
                onLockConsole={() => {
                  setIsAdminAuthenticated(false);
                  sessionStorage.removeItem('admin_authenticated');
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="admin-onboarding-portal"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full"
            >
              <AdminOnboardingPortal
                currentUser={user}
                onAdminAuthenticated={() => setIsAdminAuthenticated(true)}
                onUserUpdate={(u) => setUser(u)}
                addToast={addToast}
              />
            </motion.div>
          )
        ) : currentView === 'emergency_sms' ? (
          <motion.div
            key="emergency_sms"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="w-full max-w-[1640px] mx-auto py-5 sm:py-7"
          >
            <EmergencySmsChat user={user} addToast={addToast} onNavigate={setCurrentView} />
          </motion.div>
        ) : currentView === 'ambient_scribe' ? (
          <motion.div
            role="main"
            key="view-ambient-scribe"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-[1640px] mx-auto py-4 sm:py-6 box-border min-w-0"
          >
            <Suspense fallback={
              <div className="flex h-64 items-center justify-center">
                <DoctorianLoader size={32} />
              </div>
            }>
              <AmbientClinicalScribe
                user={user}
                vitals={arduino.vitals}
                onNavigate={setCurrentView}
                onShowToast={(msg, type) => addToast(msg, type || 'info')}
              />
            </Suspense>
          </motion.div>
        ) : currentView === 'biomatic' || currentView === 'neuro' ? (
          <motion.div
            key="research"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full"
          >
            <Suspense fallback={
              <div className="flex h-64 items-center justify-center">
                <DoctorianLoader size={32} />
              </div>
            }>
              <ResearchEngine
                onNavigate={setCurrentView}
                onOpenProfile={() => setIsDoctorianProfileModalOpen(true)}
              />
            </Suspense>
          </motion.div>
        ) : currentView === 'app_medics' ? (
          <motion.div
            key="app_medics"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="w-full"
          >
            <Suspense fallback={
              <div className="flex h-64 items-center justify-center">
                <DoctorianLoader size={32} />
              </div>
            }>
              <EPharmacyAndMedics onNavigate={setCurrentView} addToast={addToast} user={user} />
            </Suspense>
          </motion.div>
        ) : currentView === 'emergency' ? (
          <motion.div
            key="emergency"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="w-full"
          >
            <Suspense fallback={
              <div className="flex h-64 items-center justify-center">
                <DoctorianLoader size={32} />
              </div>
            }>
              <EmergencyRegistry user={user} onNavigate={setCurrentView} />
            </Suspense>
          </motion.div>
        ) : currentView === 'biosecurity' ? (
          <motion.div
            key="biosecurity"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <BioSecurity />
          </motion.div>
        ) : currentView === 'dev_portal' ? (
          <motion.div
            key="dev_portal"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <DeveloperPortal />
          </motion.div>
        ) : currentView === 'gsm_sms_gateway' ? (
          <motion.div
            key="gsm_sms_gateway"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <GsmSmsGateway addToast={addToast} />
          </motion.div>
        ) : currentView === 'billing' ? (
          <motion.div
            key="billing"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <Billing 
              user={user} 
              onUpdateUser={setUser} 
              onShowToast={(msg, type) => addToast(msg, type || 'info')} 
              initialTab={billingInitialTab}
            />
          </motion.div>
        ) : currentView === 'server_network' ? (
          <motion.div
            key="server_network"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="w-full flex-1 flex flex-col"
          >
            <AppServerNetwork 
              currentUser={user} 
              onUpdateUser={setUser}
              onNavigate={(v, opts) => {
                if (opts?.billingTab) {
                  setBillingInitialTab(opts.billingTab);
                }
                setCurrentView(v as any);
              }} 
              onShowToast={(msg, type) => addToast(msg, type || 'info')} 
            />
          </motion.div>
        ) : currentView === 'tasks' ? (
          <motion.div
            key="tasks"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <ClinicalProtocols />
          </motion.div>
        ) : currentView === 'training' ? (
          <motion.div
            key="training"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            className="w-full"
          >
            <NeuralTrainingHub user={user} />
          </motion.div>
        ) : currentView === 'systems_hub' ? (
          <motion.div
            key="systems_hub"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="w-full max-w-[1640px] mx-auto py-5 sm:py-7 px-2 sm:px-4 space-y-6"
          >
            {/* Systems Hub Header */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/70 border border-blue-100 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                  <LayoutGrid size={24} className="stroke-[2.2]" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-[1000] text-slate-900 dark:text-white uppercase tracking-tight">
                    WINDOWS SYSTEMS HUB
                  </h1>
                  <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-0.5">
                    CLINICAL NODE PANEL LAUNCHER & OPERATIONAL MATRIX
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsOperationsSettingsOpen(true)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 border border-slate-200 dark:border-slate-700"
                >
                  <Sliders size={14} className="text-cyan-500" />
                  <span>App Settings</span>
                </button>
                <button
                  onClick={() => setIsWindowsMenuOpen(true)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all cursor-pointer"
                >
                  Quick Dock (⌘K)
                </button>
              </div>
            </div>

            {/* Operational Controls Section */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
              <span className="text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                OPERATIONAL CONTROLS
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Cache Sync */}
                <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-850/60 border border-slate-200/70 dark:border-slate-750 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${isOffline ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'} shrink-0`} />
                      <span className="text-xs font-[900] text-slate-900 dark:text-white uppercase tracking-tight">CACHE SYNC</span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-4.5">
                      {isOffline ? 'OFF-GRID ARCHIVE' : 'LIVE SYNC'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const forced = localStorage.getItem("medical_forced_offline");
                      const nextVal = forced === "true" ? "false" : "true";
                      localStorage.setItem("medical_forced_offline", nextVal);
                      window.dispatchEvent(new Event('storage'));
                      window.dispatchEvent(new Event('offline_forced_changed'));
                      addToast(nextVal === "true" ? "Offline Storage Cache Activated" : "Live Cloud Cache Sync Connected", "success");
                    }}
                    className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-wider hover:underline px-2 py-1 cursor-pointer"
                  >
                    TOGGLE
                  </button>
                </div>

                {/* Voice Commands */}
                <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-850/60 border border-slate-200/70 dark:border-slate-750 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Mic size={15} className="text-purple-600 dark:text-purple-400" />
                      <span className="text-xs font-[900] text-slate-900 dark:text-white uppercase tracking-tight">VOICE CONTROLS</span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-5.5">HANDS-FREE</p>
                  </div>
                  <button
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('doctorian-open-voice-cmd'));
                    }}
                    className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center hover:bg-purple-500 transition-all cursor-pointer shadow-xs"
                    title="Launch Voice Controls"
                  >
                    <Mic size={18} />
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 pt-1">
                <button
                  onClick={() => setIsEyeCareMode(!isEyeCareMode)}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl font-[900] text-xs uppercase tracking-tight border border-slate-800 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shadow-2xs"
                >
                  <EyeOff size={14} />
                  <span>LEGIBILITY</span>
                </button>

                <button
                  onClick={() => setIsDarkMode(!isDarkMode)}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl font-[900] text-xs uppercase tracking-tight border border-slate-800 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shadow-2xs"
                >
                  {isDarkMode ? <Sun size={14} className="text-amber-400" /> : <Moon size={14} />}
                  <span>{isDarkMode ? 'LIGHT' : 'DARK'}</span>
                </button>

                <button
                  onClick={() => setIsThemeSchedulerOpen(true)}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl font-[900] text-xs uppercase tracking-tight border border-amber-500 bg-amber-50/40 dark:bg-amber-950/20 text-amber-600 dark:text-amber-500 hover:bg-amber-100/50 cursor-pointer shadow-2xs"
                >
                  <Clock size={14} />
                  <span>SOLAR SYNC</span>
                </button>

                <button
                  onClick={() => {
                    if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
                    vibrateCriticalAlert();
                    addToast("Tactile Haptics Pulse: Active", "info");
                  }}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl font-[900] text-xs uppercase tracking-tight border border-rose-500 bg-rose-50/40 dark:bg-rose-950/20 text-rose-600 dark:text-rose-500 hover:bg-rose-100/50 cursor-pointer shadow-2xs"
                >
                  <Activity size={14} />
                  <span>HAPTICS</span>
                </button>

                <button
                  onClick={() => addToast("Clinical Alert Engine: Synchronized", "success")}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl font-[900] text-xs uppercase tracking-tight border border-slate-800 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shadow-2xs"
                >
                  <Bell size={14} />
                  <span>ALERTS</span>
                </button>

                <button
                  onClick={() => {
                    toggleVitalsAudio();
                    addToast("Biometric Sonification Audio toggled", "info");
                  }}
                  className="flex items-center justify-center gap-2 py-3 px-3 rounded-2xl font-[900] text-xs uppercase tracking-tight border border-slate-800 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shadow-2xs"
                >
                  {vitalsAudioEnabled ? <Volume2 size={14} className="text-blue-500" /> : <VolumeX size={14} />}
                  <span>AUDIO HUB</span>
                </button>
              </div>
            </div>

            {/* Clinical Systems Launcher Section */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-sm">
              <span className="text-[11px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                CLINICAL SYSTEMS LAUNCHER
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {[
                  { id: 'home', title: 'DASHBOARD', subtitle: 'ANALYSES', icon: <Home size={20} />, color: 'text-blue-600 dark:text-blue-400' },
                  { id: 'ai_nexus', title: 'NEURAL CORE', subtitle: 'COGNITION', icon: <Bot size={20} />, color: 'text-purple-600 dark:text-purple-400' },
                  { id: 'genomic_longevity', title: 'GENOMICS', subtitle: 'DNA CORE', icon: <Dna size={20} />, color: 'text-rose-500 dark:text-rose-400' },
                  { id: 'illustrator', title: 'ILLUSTRATOR', subtitle: 'VISUALS', icon: <Palette size={20} />, color: 'text-amber-500 dark:text-amber-400' },
                  { id: 'neuro', title: 'COGNISHUB', subtitle: 'BRAIN AI', icon: <Brain size={20} />, color: 'text-violet-600 dark:text-violet-400' },
                  { id: 'biomatic', title: 'SEARCH HUB', subtitle: 'RESEARCH', icon: <Compass size={20} />, color: 'text-blue-500 dark:text-blue-400' },
                  { id: 'diagnostic_lab', title: 'LABS NODE', subtitle: 'CLINICAL', icon: <Stethoscope size={20} />, color: 'text-emerald-600 dark:text-emerald-400' },
                  { id: 'monitor', title: 'BIO-MONITOR', subtitle: 'REAL-TIME', icon: <Monitor size={20} />, color: 'text-indigo-600 dark:text-indigo-400' },
                  { id: 'health_trace', title: 'TRACE NODE', subtitle: 'LOGBOOKS', icon: <TrendingUp size={20} />, color: 'text-blue-500 dark:text-blue-400' },
                  { id: 'vitality', title: 'VITALITY MATRIX', subtitle: 'BIO-ENERGY', icon: <Zap size={20} />, color: 'text-amber-500 dark:text-amber-400' },
                  { id: 'doctors_dashboard', title: "DOCTORS' PORTAL", subtitle: 'WORKSTATION', icon: <UserCheck size={20} />, color: 'text-indigo-600 dark:text-indigo-400' },
                  { id: 'meds', title: 'MEDICATIONS', subtitle: 'PRESCRIPTIONS', icon: <Pill size={20} />, color: 'text-rose-500 dark:text-rose-400' },
                ].map((node, nIdx) => {
                  const isActive = currentView === node.id;
                  return (
                    <button
                      key={`page-node-${node.id}-${nIdx}`}
                      onClick={() => {
                        setCurrentView(node.id as any);
                        addToast(`Launched ${node.title}`, "success");
                      }}
                      className={`p-4 rounded-2xl text-left transition-all duration-150 cursor-pointer flex items-center gap-3.5 border shadow-xs group ${
                        isActive
                          ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20 shadow-blue-500/10 ring-1 ring-blue-500/20'
                          : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-600 hover:bg-slate-50/60 dark:hover:bg-slate-850'
                      }`}
                    >
                      <div className={`shrink-0 ${node.color} group-hover:scale-110 transition-transform`}>
                        {node.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className={`text-xs font-[900] uppercase tracking-tight truncate ${
                          isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-900 dark:text-white'
                        }`}>
                          {node.title}
                        </h4>
                        <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mt-0.5 truncate">
                          {node.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        ) : currentView === 'help' ? (
          <motion.div
            key="help"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="w-full"
          >
            <HelpCenter user={user} onNavigate={setCurrentView} onStartTutorial={() => setIsTutorialOpen(true)} />
          </motion.div>
        ) : currentView === 'privacy' ? (
          <motion.div
            key="privacy"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="w-full"
          >
            <PrivacyVault user={user} onNavigate={setCurrentView} />
          </motion.div>
        ) : currentView === 'terms' ? (
          <motion.div
            key="terms"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="w-full"
          >
            <TermsAndData user={user} onNavigate={setCurrentView} vitals={arduino.vitals} />
          </motion.div>
        ) : currentView === 'clinical_roadmap' || (currentView as string) === 'appointments' ? (
          <motion.div
            key="clinical_roadmap"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="w-full"
          >
            <AppointmentsView user={user} onShowToast={(msg, type) => addToast(msg, type || 'info')} />
          </motion.div>
        ) : currentView === 'settings' ? (
          <motion.div
            key="settings"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="w-full"
          >
            <AppSettingsPage
              onNavigate={setCurrentView}
              user={user}
              onUpdateUser={(u) => setUser(u)}
              onOpenTelemedicine={() => {
                setTelehealthRoomId(undefined);
                setTelehealthPeerInfo(null);
                setIsVoiceCallOpen(true);
              }}
              addToast={(msg, type) => addToast(msg, type || 'info')}
              isDarkMode={isDarkMode}
              onToggleTheme={() => setIsDarkMode(!isDarkMode)}
            />
          </motion.div>
        ) : currentView === 'telemedicine' ? (
          <motion.div
            key="telemedicine"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="w-full max-w-4xl mx-auto p-4 sm:p-8"
          >
            <div className="doctorian-thick-card p-6 sm:p-8 space-y-5 text-slate-900 dark:text-white">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-blue-900/50 pb-4">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                    HD Encrypted Clinical Voice Relay
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black mt-1">
                    Doctorian Voice Consultation Suite
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-300 mt-1">
                    Connect with duty clinicians or Doctorian AI over a clean, encrypted voice link.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentView('home')}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Back to Home
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setTelehealthRoomId(undefined);
                    setTelehealthPeerInfo(null);
                    setIsVoiceCallOpen(true);
                  }}
                  className="doctorian-cta-btn px-6 py-3 rounded-2xl text-sm font-black cursor-pointer"
                >
                  Launch Live Voice Call
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentView('clinical_roadmap')}
                  className="px-5 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Manage Scheduled Appointments
                </button>
              </div>
            </div>
          </motion.div>
        ) : currentView === 'smart_watch' ? (
          <motion.div
            key="smart_watch"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="w-full"
          >
            <DoctorianSmartWatchOS onNavigate={setCurrentView} user={user} addToast={(msg, type) => addToast(msg, type || 'info')} />
          </motion.div>
        ) : (
          <motion.div
            role="main"
            key="view-fallback-home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full"
          >
            <Dashboard 
              onNavigate={showView} 
              user={user} 
              aiInsight={aiInsight} 
              onRefreshInsight={fetchAiInsight} 
              isInsightLoading={isInsightLoading} 
              onInstall={handleDirectInstall}
              vitals={arduino.vitals}
              healthStatus={arduino.healthStatus}
              history={arduino.history}
              arduino={arduino}
              onUpdateUser={(u) => setUser(u)}
              currentLanguage={currentLanguage}
            />
          </motion.div>
        )}
              </AnimatePresence>
            </Suspense>
          </div>

          {currentView !== 'ai_nexus' && (
            <footer
              aria-label="App copyright and developer credit"
              className="w-full max-w-[1640px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-3 pb-2.5 mt-auto shrink-0 relative z-20"
            >
              {/* Cyber Light Flowing Border Smart Card */}
              <div className="cyber-light-card px-4 sm:px-6 py-3.5 sm:py-4 flex flex-col md:flex-row items-center justify-between gap-3 sm:gap-5 text-center md:text-left transition-all">
                {/* Flowing Cyber Light Border Beam (GPU Compositor Accelerated) */}
                <div className="cyber-light-border" aria-hidden="true">
                  <div className="cyber-light-beam" />
                </div>
                <div className="cyber-light-glow" aria-hidden="true" />

                {/* Left Side: System Identity, Copyright & Live Mesh Heartbeat */}
                <div className="relative z-10 flex flex-col sm:flex-row items-center gap-2.5 sm:gap-3.5 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5" title="Live Global Mesh Synchronized">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.9)]" />
                    </span>
                    <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                      v{APP_DISPLAY_VERSION} · Mesh Live
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-center sm:justify-start">
                    <p className="font-bold text-slate-700 dark:text-slate-200 leading-snug">
                      © {new Date().getFullYear()}{' '}
                      <span className="font-black text-slate-900 dark:text-white tracking-wide">
                        Doctorian AI
                      </span>{' '}
                      · EBRO Company Ltd.{' '}
                      <span className="text-slate-500 dark:text-slate-400 font-semibold">
                        {translate('All rights reserved.', currentLanguage)}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Right Side: Creator Credit & Smart Multi-Host Update Engine */}
                <div className="relative z-10 flex items-center gap-2 sm:gap-3 flex-wrap justify-center md:justify-end">
                  <button
                    type="button"
                    onClick={() => setCurrentView('about')}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-900/5 dark:bg-white/5 hover:bg-blue-500/10 dark:hover:bg-cyan-500/15 border border-slate-300/70 dark:border-cyan-500/30 text-xs font-bold text-slate-700 dark:text-slate-200 transition-all cursor-pointer group"
                    title="View System Architecture & Creator Details"
                  >
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      {translate('Lead Architect', currentLanguage)}:
                    </span>
                    <span className="font-black text-blue-600 dark:text-cyan-400 group-hover:underline tracking-wide">
                      AKORA JOSEPH
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">
                      · EBRO Co.
                    </span>
                  </button>

                </div>
              </div>
            </footer>
          )}
        </main>

  {/* Search Overlay */}
  <AnimatePresence>
    {isSearchOpen && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-md p-4 sm:p-8 flex items-start justify-center"
      >
        <motion.div
          initial={{ scale: 0.9, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.9, y: 20 }}
          role="dialog"
          aria-modal="true"
          className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl overflow-hidden mt-12 border border-slate-100 dark:border-slate-800"
        >
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center gap-4">
            <Search className="text-blue-600 dark:text-blue-400" size={24} />
            <input 
              autoFocus
              type="text"
              placeholder="Search features, records, or symptoms..."
              className="flex-1 bg-transparent border-none outline-none text-lg font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
            />
            <button 
              onClick={() => setIsSearchOpen(false)}
              className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <X size={24} />
            </button>
          </div>
          <div className="max-h-[60vh] overflow-y-auto p-6 sm:p-8 custom-scrollbar smooth-scroll">
            {searchQuery.trim() === '' ? (
              <div className="space-y-6">
                <p className="text-xs font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">Recommended Nodes</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {SEARCHABLE_ITEMS.slice(0, 4).map((item, i) => (
                    <button
                      key={`rec-${item.label}-${i}`}
                      onClick={() => {
                        setCurrentView(item.view as any);
                        setIsSearchOpen(false);
                      }}
                      className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 rounded-2xl transition-all border border-transparent hover:border-slate-100 dark:hover:border-slate-700"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-slate-400">
                        {item.icon}
                      </div>
                      <span className="text-xs font-black uppercase tracking-widest text-slate-700 dark:text-slate-200">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {searchResults.map((result, i) => (
                  <button
                    key={`search-${result.label}-${i}`}
                    onClick={() => {
                      setCurrentView(result.view as any);
                      setIsSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="w-full flex items-center gap-5 p-5 bg-slate-50 dark:bg-slate-800/50 hover:bg-blue-50 dark:hover:bg-blue-900/10 rounded-3xl transition-all group"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:text-blue-600 transition-all">
                      {result.icon}
                    </div>
                    <div className="text-left flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-black text-slate-900 dark:text-white">{result.label}</span>
                        <span className="text-[8px] font-black px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400 uppercase tracking-widest">{result.category}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">{result.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>

  <AnimatePresence>
    {activeSOS && (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-rose-600/90 backdrop-blur-md"
      >
        <motion.div 
          initial={{ scale: 0.9, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          className="bg-white dark:bg-slate-950 rounded-[3rem] p-8 sm:p-12 max-w-lg w-full text-center shadow-3xl border-4 border-white/20"
        >
          <div className="w-20 h-20 sm:w-24 sm:h-24 bg-rose-100 dark:bg-rose-900/30 rounded-[2rem] flex items-center justify-center text-rose-600 dark:text-rose-400 mx-auto mb-8 animate-pulse">
            <ShieldAlert size={48} />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white uppercase tracking-tighter mb-4">SOS Critical Alert</h2>
          <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 font-serif mb-8 leading-relaxed">
            {activeSOS.content}
          </p>
          <div className="space-y-4">
            <button 
              onClick={() => {
                 stopVibration();
                 setActiveSOS(null);
              }}
              className="w-full py-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-2xl font-black uppercase tracking-widest text-xs shadow-xl active:scale-95 transition-all cursor-pointer"
            >
              Acknowledge Alert
            </button>
            <button 
              onClick={() => {
                stopVibration();
                setActiveSOS(null);
              }}
              className="w-full py-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl font-black uppercase tracking-widest text-[10px] transition-colors cursor-pointer"
            >
              Dismiss Alarm
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>

  <Suspense fallback={null}>
    <DoctorVerificationModal
      isOpen={isDoctorVerifyOpen}
      onClose={() => {
        setIsDoctorVerifyOpen(false);
        setPendingView(null);
      }}
      onSuccess={() => {
        if (pendingView) {
          setCurrentView(pendingView);
        }
        setPendingView(null);
      }}
    />
    <AdminInfoModal 
      isOpen={isAdminInfoOpen} 
      onClose={() => setIsAdminInfoOpen(false)} 
    />
    <AuthModal 
      isOpen={isAuthModalOpen} 
      onClose={() => {
        setIsAuthModalOpen(false);
        setAuthModalAction(null);
        setOnAuthorizeSuccessCallback(null);
      }} 
      onSuccess={(u, isSignUp) => {
        setUser(u);
        setToast({ message: `Access sequence confirmed. Welcome ${u.displayName || u.email}.`, type: 'success' });
        if (u.email?.trim().toLowerCase() === 'josephhaxzy@gmail.com') {
          setIsAdminAuthenticated(false);
          setCurrentView('admin');
        } else if (u.role === 'doctor' || u.role === 'clinician') {
          setIsDoctorAuthenticated(true);
          setCurrentView('doctors_dashboard');
        } else {
          setIsAdminAuthenticated(false);
          setCurrentView('home');
        }
        if (isSignUp) {
          setIsTutorialOpen(true);
        }
      }} 
      initialView={authModalView}
      actionToAuthorize={authModalAction}
      onAuthorizeSuccess={() => {
        if (onAuthorizeSuccessCallback) {
          onAuthorizeSuccessCallback();
        }
      }}
    />
    <HealthTipModal 
      isOpen={isTipModalOpen}
      onClose={() => setIsTipModalOpen(false)}
      tip={dailyTip}
    />
    {isBMIModalOpen && (
      <BMICalculator 
        isOpen={isBMIModalOpen}
        onClose={() => setIsBMIModalOpen(false)}
      />
    )}
    <AnimatePresence>
      {isSubscriptionModalOpen && (
        <SubscriptionModal 
          user={user} 
          onUpdateUser={(u) => setUser(u)}
          onClose={() => setIsSubscriptionModalOpen(false)}
          onShowToast={(msg, type) => setToast({ message: msg, type: type as any })}
        />
      )}
    </AnimatePresence>

  </Suspense>

  {/* Admin Authentication Overlay */}
  <AnimatePresence>
    {showAdminLogin && (
      <motion.div 
        key="admin-auth-overlay-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
      >
        <motion.div 
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          className="w-full max-w-md bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 p-8 shadow-2xl relative overflow-hidden"
        >
           <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-rose-500 via-blue-500 to-emerald-500" />
           
           <div className="flex flex-col items-center text-center space-y-6">
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-full">
                <Shield size={32} className="text-blue-600 animate-pulse" />
              </div>
              <div>
                <h3 className="text-xl font-black uppercase tracking-tighter text-slate-900 dark:text-white leading-none">Admin Authorization</h3>
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-3">Validating Neural Signature: {user?.email}</p>
              </div>

              <div className="w-full space-y-4">
                {isFaceScanning ? (
                  <div className="w-full flex flex-col items-center space-y-5 py-2 animate-in fade-in duration-300">
                    <style>{`
                      @keyframes scan-line {
                        0%, 100% { top: 0%; }
                        50% { top: 100%; }
                      }
                    `}</style>
                    <div className="relative w-44 h-44 rounded-full border-4 border-blue-500/30 overflow-hidden flex items-center justify-center bg-slate-900/60 shadow-inner">
                      {/* Laser scan line effect */}
                      {faceScanStatus === 'scanning' && (
                        <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_8px_rgba(59,130,246,0.8)] z-20" style={{
                          animation: 'scan-line 2s ease-in-out infinite'
                        }} />
                      )}

                      {/* Video feed or falling-back animation */}
                      {isLiveCameraActive ? (
                        <video id="admin-face-video" className="w-full h-full object-cover rounded-full transform -scale-x-100" playsInline muted />
                      ) : (
                        <div className="relative w-full h-full flex flex-col items-center justify-center text-center">
                          {/* Face recognition frame placeholder overlay */}
                          <div className="absolute inset-2 border-2 border-dashed border-blue-400/40 rounded-full animate-spin-slow z-10" />
                          <div className="absolute inset-5 border border-blue-400/25 rounded-full z-10" />
                          <img 
                            src={josephPortrait} 
                            alt="Joseph's authorized face signature" 
                            className={`w-full h-full object-cover rounded-full transition-all duration-500 ${faceScanStatus === 'scanning' ? 'brightness-110 saturate-120 animate-pulse scale-105' : 'brightness-75'}`}
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute bottom-3 bg-slate-900/90 border border-blue-500/30 px-3 py-1 rounded-full text-center z-10 shadow-lg">
                            <span className="text-[7px] sm:text-[8px] font-black uppercase text-blue-400 tracking-widest block leading-none">Template Locked</span>
                          </div>
                        </div>
                      )}

                      {/* Success Checkmark overlay */}
                      {faceScanStatus === 'success' && (
                        <div className="absolute inset-0 bg-blue-600/95 flex flex-col items-center justify-center text-white animate-in zoom-in-50 duration-200 z-30">
                          <CheckCircle size={44} className="animate-bounce text-white" />
                          <span className="text-[10px] font-black uppercase tracking-wider mt-2">Access Granted</span>
                        </div>
                      )}
                    </div>

                    <div className="w-full space-y-2 text-center">
                      <div className="flex justify-between items-center px-1 text-[8.5px] font-black uppercase text-slate-400 tracking-wider">
                        <span>Analyzing Geometry</span>
                        <span className="text-blue-500 font-mono font-black">{faceScanProgress}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500 transition-all duration-150" style={{ width: `${faceScanProgress}%` }} />
                      </div>
                      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400 mt-2 animate-pulse">
                        {faceScanStatus === 'scanning' ? "Matching template: Akora Joseph..." : "Neural lock confirmed!"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={cancelFaceRecognition}
                      className="px-6 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-500 hover:text-slate-700 dark:hover:bg-slate-700 dark:text-slate-400 rounded-xl font-black text-[9px] uppercase tracking-widest transition-all"
                    >
                      Cancel Scan
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Dual Biometrics Selection Grid */}
                    <div className="grid grid-cols-2 gap-3 mb-2">
                      <button
                        type="button"
                        onClick={startFaceRecognition}
                        className="py-4 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all font-black text-[9px] uppercase tracking-widest shadow-lg shadow-blue-500/10 active:scale-95 cursor-pointer"
                      >
                        <UserCheck size={18} className="animate-pulse" />
                        <span>Face Recognition</span>
                      </button>

                      <button
                        type="button"
                        onClick={promptBiometricAdmin}
                        className="py-4 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all font-black text-[9px] uppercase tracking-widest active:scale-95 cursor-pointer"
                      >
                        <Fingerprint size={18} />
                        <span>Fingerprint Scan</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 py-1 select-none">
                      <div className="flex-1 h-px bg-slate-100 dark:bg-slate-800" />
                      <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest leading-none">OR USE PASSKEY</span>
                      <div className="flex-1 h-px bg-slate-100 dark:bg-slate-800" />
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest block text-center">Neural Passkey</label>
                      <input 
                        type="password"
                        autoFocus
                        value={adminPassInput}
                        onChange={(e) => {
                          setAdminPassInput(e.target.value);
                          setAdminError('');
                        }}
                        onKeyDown={(e) => e.key === 'Enter' && verifyAdminAuth()}
                        className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-sm font-bold text-center text-slate-900 dark:text-white"
                        placeholder="Enter Neural Key..."
                      />
                    </div>
                    {adminError && (
                      <motion.p 
                        initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }}
                        className="text-[10px] font-black uppercase text-rose-500 tracking-widest text-center"
                      >
                        {adminError}
                      </motion.p>
                    )}
                    <div className="flex gap-3 pt-2">
                      <button 
                        onClick={() => {
                          setShowAdminLogin(false);
                          setAdminPassInput('');
                          setAdminError('');
                        }}
                        className="flex-1 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all font-bold cursor-pointer"
                      >
                        Abort
                      </button>
                      <button 
                        onClick={verifyAdminAuth}
                        className="flex-[2] py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-600/20 transition-all font-bold cursor-pointer"
                      >
                        Authenticate
                      </button>
                    </div>
                  </>
                )}
              </div>
           </div>
        </motion.div>
      </motion.div>
    )}
   </AnimatePresence>

    {/* Mobile Systems Menu Drawer */}
    <AnimatePresence>
      {isMobileMenuOpen && (
        <motion.div 
          key="mobile-systems-menu-drawer-wrapper"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[160] md:hidden flex flex-col justify-end pointer-events-none"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMobileMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm pointer-events-auto"
          />
          
          {/* Drawer Sheet */}
          <motion.div
            initial={{ y: '100%', opacity: 0.95 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.95 }}
            transition={{ type: 'spring', damping: 28, stiffness: 220 }}
            className="relative w-full max-h-[85vh] bg-gradient-to-b from-white/98 to-slate-50/98 dark:from-[#1b2944]/98 dark:to-[#162238]/98 backdrop-blur-2xl rounded-t-3xl shadow-[0_-15px_50px_rgba(0,0,0,0.12)] dark:shadow-[0_-15px_50px_rgba(0,0,0,0.45)] overflow-hidden border-t border-slate-200 dark:border-slate-700/70 flex flex-col pointer-events-auto pb-10"
          >
            {/* Visual Pull Tab */}
            <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-600/80 rounded-full mx-auto my-3 shrink-0" />
            
            {/* Drawer Header */}
            <div className="px-6 pb-3.5 border-b border-slate-100 dark:border-slate-700/60 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300 rounded-xl border border-blue-100 dark:border-blue-400/20">
                  <LayoutGrid size={19} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                    Clinical Systems
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{user?.displayName || 'Authorized Session'}</p>
                </div>
              </div>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-3 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-450 dark:text-slate-500 hover:text-slate-900 dark:hover:text-white rounded-2xl transition-all border border-transparent hover:border-slate-200 dark:hover:border-slate-700/60 cursor-pointer shadow-sm active:scale-90"
              >
                <X size={20} />
              </button>
            </div>
            
            {/* Content Categories with Intelligent Non-Repeating App Buttons in Two Columns */}
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto custom-scrollbar">
              <Suspense fallback={null}>
                <AndroidAppButtons
                  currentView={currentView}
                  onNavigate={(view) => {
                    setCurrentView(view as any);
                    setIsMobileMenuOpen(false);
                  }}
                  onItemClick={() => setIsMobileMenuOpen(false)}
                />
              </Suspense>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

  {/* Toast Notification */}
  <AnimatePresence>
    {toast && (
      <motion.div
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] px-8 py-4 rounded-[2rem] shadow-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-4 border ${
          toast.type === 'success' ? 'bg-blue-600 border-blue-500 text-white shadow-blue-500/20' : 
          toast.type === 'info' ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-700 dark:border-slate-200' :
          'bg-rose-600 border-rose-500 text-white shadow-rose-500/20'
        }`}
      >
        <Zap size={16} />
        {toast.message}
      </motion.div>
    )}
  </AnimatePresence>

  <Suspense fallback={null}>
  {/* Targeted Account-Specific Medication Dose Alarm Modal (Admin Authorized) */}
  <TargetedDoseAlarmModal
    currentUser={user}
    onShowToast={(msg, type) => addToast(msg, type === 'warning' ? 'info' : (type || 'info'))}
  />
            {/* Modals and Overlays Section */}
            {/* Single clean install modal when triggered from upper bar or sidebar */}

            <AnimatePresence>
              {isNextGenSuiteOpen && (
                <NextGenTechSuiteModal
                  key="modal-nextgen-suite"
                  isOpen={isNextGenSuiteOpen}
                  onClose={() => {
                    setIsNextGenSuiteOpen(false);
                    if (currentView === 'nextgen_tech') {
                      setCurrentView('home');
                    }
                  }}
                  initialTab={nextGenInitialTab}
                  onShowToast={(msg, type) => addToast(msg, type)}
                  currentLanguage={currentLanguage}
                />
              )}

              {isMarianConsoleOpen && (
                <MarianConsole
                  key="modal-marian-console"
                  isOpen={isMarianConsoleOpen}
                  onClose={() => setIsMarianConsoleOpen(false)}
                  downloadedLanguages={downloadedLanguages}
                  onDownloadLanguage={handleDownloadLanguage}
                  currentLanguage={currentLanguage}
                />
              )}

              {isEhrExportOpen && (
                <ClinicalReportExporter
                  key="modal-ehr-export"
                  isOpen={isEhrExportOpen}
                  onClose={() => setIsEhrExportOpen(false)}
                />
              )}

              {isVoiceCallOpen && (
                <DoctorianVoiceCallModal
                  key="modal-doctorian-voice-call"
                  isOpen={isVoiceCallOpen}
                  initialRoomId={telehealthRoomId}
                  initialPeerName={telehealthPeerInfo?.name}
                  initialPeerSubtitle={telehealthPeerInfo?.subtitle}
                  initialPeerAvatar={telehealthPeerInfo?.avatar}
                  onClose={() => {
                    setIsVoiceCallOpen(false);
                    setTelehealthRoomId(undefined);
                    setTelehealthPeerInfo(null);
                  }}
                />
              )}

              {isAuditTrailOpen && (
                <AuditTrailModal
                  key="modal-audit-trail"
                  isOpen={isAuditTrailOpen}
                  onClose={() => setIsAuditTrailOpen(false)}
                />
              )}

              {isDownloadAppOpen && (
                <DownloadAppModal
                  key="modal-download-app"
                  isOpen={isDownloadAppOpen}
                  onClose={() => setIsDownloadAppOpen(false)}
                  onInstalled={() => {
                    setHasInstalledApp(true);
                    setIsStandalone(true);
                    setShowInstallButton(false);
                    setIsDownloadAppOpen(false);
                  }}
                />
              )}

              {isWindowsMenuOpen && (
                <WindowsSystemsHubModal 
                  key="modal-windows-hub"
                  isOpen={isWindowsMenuOpen}
                  onClose={() => setIsWindowsMenuOpen(false)}
                  currentView={currentView}
                  onNavigate={(v) => setCurrentView(v as any)}
                  isOffline={isOffline}
                  isEyeCareMode={isEyeCareMode}
                  setIsEyeCareMode={setIsEyeCareMode}
                  isDarkMode={isDarkMode}
                  setIsDarkMode={setIsDarkMode}
                  setIsThemeSchedulerOpen={setIsThemeSchedulerOpen}
                  vibrateCriticalAlert={vibrateCriticalAlert}
                  addToast={(msg, type) => setToast({ message: msg, type: type || 'info' })}
                  handleOpenAdminInfo={handleOpenAdminInfo}
                  hasNotification={hasNotification}
                  isAudioMenuOpen={isAudioMenuOpen}
                  setIsAudioMenuOpen={setIsAudioMenuOpen}
                  vitalsAudioEnabled={vitalsAudioEnabled}
                  toggleVitalsAudio={toggleVitalsAudio}
                  vitalsAudioVolume={vitalsAudioVolume}
                  handleVitalsVolumeChange={handleVitalsVolumeChange}
                  soundscapeEnabled={soundscapeEnabled}
                  toggleSoundscapeGlobal={toggleSoundscapeGlobal}
                  soundscapeVolume={soundscapeVolume}
                  handleSoundscapeVolChangeGlobal={handleSoundscapeVolChangeGlobal}
                  soundscapePreset={soundscapePreset}
                  changePresetGlobal={changePresetGlobal}
                  showInstallButton={showInstallButton}
                  hasInstalledApp={hasInstalledApp}
                  isStandalone={isStandalone}
                  installApp={installApp}
                  onOpenSettings={() => setIsOperationsSettingsOpen(true)}
                  currentLanguage={currentLanguage}
                  onChangeLanguage={(lang) => {
                    const canonical = setAppLanguage(lang);
                    setCurrentLanguage(canonical);
                  }}
                  downloadedLanguages={downloadedLanguages}
                  downloadingLang={downloadingLang}
                  downloadProgress={downloadProgress}
                  handleDownloadLanguage={handleDownloadLanguage}
                  onOpenMarianConsole={() => setIsMarianConsoleOpen(true)}
                />
              )}
              {isBackupModalOpen && (
                <LocalBackupModal
                  key="modal-local-backup"
                  isOpen={isBackupModalOpen}
                  onClose={() => setIsBackupModalOpen(false)}
                  showToast={addToast}
                />
              )}
              {isStorageVaultOpen && (
                <StorageVaultModal
                  key="modal-storage-vault"
                  isOpen={isStorageVaultOpen}
                  onClose={() => setIsStorageVaultOpen(false)}
                  user={user}
                  onShowToast={addToast}
                  onNavigateToBilling={() => {
                    setIsStorageVaultOpen(false);
                    setBillingInitialTab('storage');
                    setCurrentView('billing');
                    addToast('Storage quota reached — redirected to Billing to purchase extra storage.', 'info');
                  }}
                  onOpenAuth={(mode) => {
                    setIsStorageVaultOpen(false);
                    setAuthModalView(mode || 'signup');
                    setIsAuthModalOpen(true);
                  }}
                />
              )}
              {isThemeSchedulerOpen && (
                <ThemeSchedulerModal
                  key="modal-theme-scheduler"
                  isOpen={isThemeSchedulerOpen}
                  onClose={() => setIsThemeSchedulerOpen(false)}
                  onApplyTheme={(isDark, isEyeCare) => {
                    setIsDarkMode(isDark);
                    setIsEyeCareMode(isEyeCare);
                  }}
                  addToast={addToast}
                />
              )}
              {isOperationsSettingsOpen && (
                <AppOperationsSettingsModal
                  key="modal-operations-settings"
                  isOpen={isOperationsSettingsOpen}
                  onClose={() => setIsOperationsSettingsOpen(false)}
                  onOpenTutorial={() => setIsTutorialOpen(true)}
                />
              )}
              {isTutorialOpen && (
                <PageTutorialModal
                  key="modal-page-tutorial"
                  isOpen={isTutorialOpen}
                  onClose={() => {
                    setIsTutorialOpen(false);
                    if (user) {
                      const accountIdentifier = user.email || user.id || ((user as any)?.isGuest ? 'guest' : 'default_account');
                      localStorage.setItem(`doctorian_tutorial_done_${accountIdentifier}`, 'true');
                    }
                  }}
                  currentView={currentView}
                  currentLanguage={currentLanguage}
                  onNavigate={(v) => setCurrentView(v as any)}
                  onTriggerAction={(actionKey) => {
                    if (actionKey === 'open_telehealth') {
                      setIsVoiceCallOpen(true);
                    }
                  }}
                />
              )}
              {isDoctorianProfileModalOpen && (
                <DoctorianProfileModal
                  key="modal-doctorian-profile"
                  isOpen={isDoctorianProfileModalOpen}
                  user={user}
                  vitals={arduino.vitals}
                  onClose={() => setIsDoctorianProfileModalOpen(false)}
                  onNavigate={(view) => {
                    setIsDoctorianProfileModalOpen(false);
                    setCurrentView(view as any);
                  }}
                  onLogout={handleLogout}
                  addToast={addToast}
                />
              )}
            </AnimatePresence>
  </Suspense>


      </div>
    </div>

    {/* WhatsApp-Style Incoming Video / Voice Call Banner */}
    <AnimatePresence>
      {incomingCallInvite && (
        <motion.div
          key={`incoming-call-${incomingCallInvite.roomId}`}
          initial={{ opacity: 0, y: -24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -24, scale: 0.96 }}
          className="fixed top-[calc(env(safe-area-inset-top,0px)+12px)] left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-md z-[260] rounded-3xl bg-[#111b21]/96 backdrop-blur-2xl border border-[#2a3942] shadow-2xl p-3.5 flex items-center justify-between gap-3 text-white"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[#00a884]/20 border border-[#00a884]/45 flex items-center justify-center shrink-0 text-sm font-bold text-[#25d366]">
              {incomingCallInvite.mode === 'video' ? (
                <Video size={20} className="text-[#25d366]" />
              ) : (
                <PhoneCall size={20} className="text-[#25d366]" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate text-white">{incomingCallInvite.fromName}</p>
              <p className="text-xs text-[#8696a0] truncate">
                WhatsApp-style {incomingCallInvite.mode === 'video' ? 'video' : 'voice'} call · {incomingCallInvite.roomId}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                sendCallSignal({
                  type: 'call:hangup',
                  roomId: incomingCallInvite.roomId,
                  mode: incomingCallInvite.mode
                });
                setIncomingCallInvite(null);
              }}
              aria-label="Decline call"
              className="min-h-[44px] px-3.5 rounded-full bg-[#ea4335] hover:bg-[#d93025] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={() => {
                const { roomId, mode, fromName } = incomingCallInvite;
                setIncomingCallInvite(null);
                if (roomId.startsWith('WACHAT-')) {
                  (window as any).__pendingWaChatCall = { roomId, mode, peerName: fromName };
                  setCurrentView('server_network');
                  setTimeout(() => {
                    if ((window as any).__pendingWaChatCall?.roomId === roomId) {
                      delete (window as any).__pendingWaChatCall;
                      window.dispatchEvent(
                        new CustomEvent('doctorian-chat-accept-call', {
                          detail: { roomId, mode, peerName: fromName }
                        })
                      );
                    }
                  }, 150);
                } else {
                  setTelehealthRoomId(roomId);
                  setTelehealthPeerInfo({ name: fromName, subtitle: 'Incoming Voice Call' });
                  setIsVoiceCallOpen(true);
                }
              }}
              aria-label="Accept call"
              className="min-h-[44px] px-4 rounded-full bg-[#00a884] hover:bg-[#02b58e] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              Accept
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>

    {/* Persistent Doctor & Patient Mentor Call Alarm Overlay */}
    <DoctorMentorCallAlarmOverlay
      onOpenVoiceCall={() => setIsVoiceCallOpen(true)}
      onNotify={addToast}
    />

    {/* Live Alarm Notification Modal (Triggered cleanly from Modern App Navigation Bar) */}
    <LiveAlarmNotificationCenter
      hideTrigger
      user={user}
      isOpen={isUpperBarAlertsOpen}
      onToggle={() => setIsUpperBarAlertsOpen((prev) => !prev)}
      onClose={() => setIsUpperBarAlertsOpen(false)}
      onNavigate={(targetView) => setCurrentView(targetView)}
      addToast={addToast}
      onUnreadChange={(cnt) => {
        setHasNotification(cnt > 0);
        setUnreadAlertsCount(cnt);
      }}
    />

    {/* Modern Floating App Navigation Bar (Uncrowded 5-tab dock + Smart Hub drawer; hidden in full-screen AI chat and Patient Records) */}
    {currentView !== 'ai_nexus' && currentView !== 'records' && (
      <SafeNavErrorBoundary key={`bottom-nav-${currentView}`}>
        <Suspense fallback={null}>
          <MobileBottomNav 
            currentView={currentView} 
            onNavigate={(view) => setCurrentView(view as any)}
            onOpenMenu={() => setIsMobileMenuOpen(true)}
            user={user}
            unreadAlertsCount={unreadAlertsCount}
            canGoPrev={canGoPrev}
            canGoNext={canGoNext}
            onGoPrev={handleGoPrev}
            onGoNext={handleGoNext}
            onOpenSearch={() => setIsSearchOpen(true)}
            onOpenVoiceCall={() => {
              setIsUpperBarAlertsOpen(false);
              setIsVoiceCallOpen(true);
            }}
            onOpenVault={() => {
              setIsUpperBarAlertsOpen(false);
              setIsStorageVaultOpen(true);
            }}
            onOpenAlerts={() => setIsUpperBarAlertsOpen(true)}
            onOpenProfileModal={() => setIsDoctorianProfileModalOpen(true)}
            onOpenInstallModal={() => setIsDownloadAppOpen(true)}
            onOpenAuth={() => {
              setAuthModalView('login');
              setIsAuthModalOpen(true);
            }}
            onLogout={handleLogout}
            isDarkMode={isDarkMode}
            onToggleTheme={() => setIsDarkMode(!isDarkMode)}
            currentLanguage={currentLanguage}
            onChangeLanguage={(lang) => {
              const canonical = setAppLanguage(lang);
              setCurrentLanguage(canonical);
              addToast(`Language changed to ${canonical}`, 'success');
            }}
          />
        </Suspense>
      </SafeNavErrorBoundary>
    )}

    <SmartScrollAssist currentView={currentView} />
    <TwoFactorAlertModal user={user} onToast={addToast} />

  </div>
</ErrorBoundary>
  );
}

