import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Activity,
  HardDrive,
  Video,
  ShieldCheck,
  Stethoscope,
  Pill,
  Zap,
  ArrowRight,
  Layers,
  HeartPulse,
  Monitor,
  Compass,
  Play,
  Pause,
  Volume2,
  VolumeX,
  FileText,
  RotateCcw
} from 'lucide-react';
import { speechEngine } from '../utils/speechEngine';
import { TutorialLiveStage, TutorialSceneId } from './TutorialLiveStage';

export interface PageTutorialStep {
  title: string;
  category: string;
  description: string;
  lugandaDescription?: string;
  swahiliDescription?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  actionLabel?: string;
  targetView?: string;
  onAction?: () => void;
  tips: string[];
  sceneId?: TutorialSceneId;
}

export interface PageTutorialData {
  pageId: string;
  pageTitle: string;
  subtitle: string;
  lugandaTitle?: string;
  swahiliTitle?: string;
  steps: PageTutorialStep[];
}

interface PageTutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentView: string;
  currentLanguage?: string;
  onNavigate?: (view: string) => void;
  onTriggerAction?: (actionKey: string) => void;
}

const STEP_DURATION_MS = 6500;
const PROGRESS_TICK_MS = 50;

export const PageTutorialModal: React.FC<PageTutorialModalProps> = ({
  isOpen,
  onClose,
  currentView,
  currentLanguage = 'English (US)',
  onNavigate,
  onTriggerAction
}) => {
  const [tutorialMode, setTutorialMode] = useState<'page' | 'tour'>('page');
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [tutorialLang, setTutorialLang] = useState<'en' | 'lg' | 'sw'>(
    currentLanguage.includes('Luganda') ? 'lg' : currentLanguage.includes('Swahili') ? 'sw' : 'en'
  );
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isNarrating, setIsNarrating] = useState(false);
  const [stepProgress, setStepProgress] = useState(0);
  const [awaitingContinuePrompt, setAwaitingContinuePrompt] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (currentLanguage.includes('Luganda')) setTutorialLang('lg');
    else if (currentLanguage.includes('Swahili')) setTutorialLang('sw');
    else setTutorialLang('en');
  }, [currentLanguage]);

  // Start playable tutorial smoothly whenever opened
  useEffect(() => {
    if (isOpen) {
      setActiveStepIndex(0);
      setStepProgress(0);
      setIsAutoPlaying(true);
      setAwaitingContinuePrompt(false);
    } else {
      speechEngine.stopSpeaking();
      setIsNarrating(false);
      setIsAutoPlaying(false);
      setStepProgress(0);
      setAwaitingContinuePrompt(false);
    }
  }, [isOpen, currentView, tutorialMode]);

  const getPageTutorialContent = (view: string): PageTutorialData => {
    switch (view) {
      case 'home':
      case 'dashboard':
        return {
          pageId: 'home',
          pageTitle: 'Clinical Command Guide',
          lugandaTitle: 'Okuyiga Enkozesa ya Doctorian',
          swahiliTitle: 'Mwongozo wa Dashibodi ya Doctorian',
          subtitle: 'Interactive walkthrough of live telemetry, preventive protocols, and urgent dispatch.',
          steps: [
            {
              title: 'Vitality Matrix & Live Bio-Telemetry',
              category: 'Bio-Telemetry',
              icon: HeartPulse,
              sceneId: 'dashboard_vitals',
              description:
                'Monitors heart rate, SpO2 oxygen saturation, blood pressure, and hydration status continuously with live anomaly thresholds.',
              lugandaDescription:
                'Ekyuma kino kikeba okukuba kw’omutima gwo, amaanyi g’omubiri, n’amazzi mu mubiri mu buli kaseera.',
              swahiliDescription:
                'Inafuatilia mapigo ya moyo, oksijeni ya damu, na kiwango cha maji kwa wakati halisi.',
              actionLabel: 'Open Bio-Monitor',
              targetView: 'monitor',
              tips: [
                'Connects to real Bluetooth/Arduino sensors or runs built-in clinical simulation',
                'Updates physiological stability indices in real-time tabular precision',
                'Automatically flags abnormal thresholds for rapid escalation'
              ]
            },
            {
              title: 'Preventive Care & Daily MoH Guidance',
              category: 'Clinical Guidance',
              icon: Activity,
              sceneId: 'dashboard_advisory',
              description:
                'Delivers rotating preventive guidance aligned with Uganda Ministry of Health clinical standards directly inside your workspace.',
              lugandaDescription:
                'Ewa amagezi ag’amangu agakwatagana n’ebiragiro bya Minisitule y’Obulamu eya Uganda ku kwerinda endwadde.',
              swahiliDescription:
                'Inatoa ushauri wa kuzuia magonjwa kwa kuzingatia miongozo ya Wizara ya Afya ya Uganda.',
              tips: [
                'Covers malaria prevention, blood pressure nutrition, and respiratory safety',
                'Step cleanly through advisories with Prev, Pause, and Next controls'
              ]
            },
            {
              title: 'Rapid Emergency SOS & VHT Dispatch',
              category: 'Emergency',
              icon: Zap,
              sceneId: 'dashboard_sos',
              description:
                'Direct bridge to national ambulance dispatch and Village Health Team (VHT) community responders whenever urgent intervention is required.',
              lugandaDescription:
                'Gino mikutu gy’amangu gye weyambisa okufuna ambyulensi oba abasawo ba VHT mu kitundu kyo singa wabaawo obuzibu.',
              swahiliDescription:
                'Mfumo wa dharura wa kuita gari la wagonjwa na wahudumu wa afya wa jamii mara moja.',
              actionLabel: 'Open Emergency Hub',
              targetView: 'emergency',
              tips: [
                'Pre-loaded national dispatch numbers with instant emergency countdown',
                'Includes live GPS hospital bearing and distance guidance'
              ]
            }
          ]
        };

      case 'ai_nexus':
        return {
          pageId: 'ai_nexus',
          pageTitle: 'MedBot & Telehealth Guide',
          lugandaTitle: 'Okuyiga MedBot AI & Okubuuza Abasawo',
          swahiliTitle: 'Mwongozo wa MedBot AI & Mashauriano',
          subtitle: 'Multi-specialist clinical reasoning, HD telehealth calls, and structured SOAP capture.',
          steps: [
            {
              title: 'Multi-Specialist Clinical Personas',
              category: 'Specialists',
              icon: Stethoscope,
              sceneId: 'ai_specialists',
              description:
                'Switch seamlessly between General Medicine, Pediatrics, Cardiology, Infectious Disease, and Maternal Care specialists.',
              lugandaDescription:
                'Wano osobola okwerondera omusawo gw’oyagala: Ow’abaana, ow’omutima, ow’embuto oba ow’omusujja.',
              swahiliDescription:
                'Badili wataalamu wa AI kulingana na mahitaji: Watoto, Moyo, Uzazi, au Magonjwa Ambukizi.',
              tips: [
                'Grounded in Uganda Clinical Guidelines and WHO primary care protocols',
                'Automatically falls back to offline reasoning engines when network drops'
              ]
            },
            {
              title: 'HD Video & Voice Telehealth Calls',
              category: 'Telehealth',
              icon: Video,
              sceneId: 'ai_telehealth',
              description:
                'Conduct live audio or video calls with real-time vitals overlays and automatic speech transcription.',
              lugandaDescription:
                'Kola olukiiko lw’eddoboozi oba lwa vidiyo n’omusawo. By’oyogera biwandiikibwa mu kaseera ako ako.',
              swahiliDescription:
                'Piga simu ya sauti au video na daktari huku vipimo vyako vikionyeshwa papo hapo.',
              actionLabel: 'Launch Telehealth Call',
              onAction: () => onTriggerAction?.('open_telehealth'),
              tips: [
                'Live microphone capture with adaptive low-bandwidth audio mode',
                'Hands-free voice dictation directly into your consultation canvas'
              ]
            },
            {
              title: 'Automated SOAP Notes & Referrals',
              category: 'Clinical Records',
              icon: Layers,
              sceneId: 'ai_soap',
              description:
                'Formats consultations automatically into Subjective, Objective, Assessment, and Plan clinical summaries.',
              lugandaDescription:
                'Buli lwe mwogera, ekyuma kiwandiika ebiwandiiko ebitongole eby’eddwaliro (SOAP) n’ebbaluwa y’eddagala.',
              swahiliDescription:
                'Mazungumzo yako hurekodiwa kiotomatiki katika muundo rasmi wa matibabu wa SOAP.',
              actionLabel: 'Open EHR Vault',
              targetView: 'records',
              tips: [
                'Export structured referral slips or save encrypted records offline'
              ]
            }
          ]
        };

      case 'symptoms':
        return {
          pageId: 'symptoms',
          pageTitle: 'Symptom Triage Guide',
          lugandaTitle: 'Okukebera Obubonero bw’Endwadde',
          swahiliTitle: 'Mwongozo wa Uchunguzi wa Dalili',
          subtitle: 'Interactive NEWS2 clinical scoring, regional hospital queues, and privacy protection.',
          steps: [
            {
              title: 'Interactive Symptom Triage Intake',
              category: 'Clinical Triage',
              icon: Stethoscope,
              sceneId: 'triage_intake',
              description:
                'Run a structured symptom and vitals check to classify urgency from Level 1 (Resuscitation) to Level 4 (Stable).',
              lugandaDescription:
                'Londa obubonero bw’owulira okumanya obulwadde obuyinza okuba nga bwe bukuluma n’obudde bw’olina okugendera mu ddwaliro.',
              swahiliDescription:
                'Chagua dalili unazohisi ili mfumo upime kiwango cha dharura kwa itifaki za kitabibu.',
              tips: [
                'Screens fever, dyspnea, chest pain, SpO2, heart rate, and danger signs',
                'Admits scored triage assessments directly into your active queue'
              ]
            },
            {
              title: 'Regional Hospital Queue Control',
              category: 'Referral Network',
              icon: Activity,
              sceneId: 'triage_queue',
              description:
                'Filter live capacity and admitted cases across Mulago, Mbarara, Gulu, Jinja, Kiruddu, and Entebbe wards.',
              lugandaDescription:
                'Kebera abalwadde n’ebitanda mu malwaliro amanene mu Uganda mu kaseera ako ako.',
              swahiliDescription:
                'Chuja wagonjwa na upatikanaji wa vitanda katika hospitali kuu za rufaa za Uganda.',
              tips: [
                'Update triage priority directly inside any patient summary',
                'Escalate complex cases to MedBot consultation or E-Pharmacy'
              ]
            },
            {
              title: 'Role-Based Privacy Protection',
              category: 'Data Security',
              icon: ShieldCheck,
              sceneId: 'triage_privacy',
              description:
                'Enforces Uganda Data Protection Act rules so unauthorized viewers can only inspect permitted personal records.',
              lugandaDescription:
                'Ekuuma ebiwandiiko by’abalwadde nga tewali muntu atakkirizibwa ayinza kubikebera.',
              swahiliDescription:
                'Inalinda rekodi za wagonjwa kwa kuzingatia Sheria ya Ulinzi wa Data ya Uganda.',
              tips: [
                'Clinicians unlock complete referral charts; patients inspect personal files only'
              ]
            }
          ]
        };

      case 'pharmacy':
        return {
          pageId: 'pharmacy',
          pageTitle: 'E-Pharmacy Dispensary Guide',
          lugandaTitle: 'Ettundiro ly’Eddagala n’Obukuumi bwalyo',
          swahiliTitle: 'Mwongozo wa Bohari ya Dawa',
          subtitle: 'NDA-verified medicine catalog, prescription checks, and rapid order dispatch.',
          steps: [
            {
              title: 'Verified Catalog & OTC/Rx Filtering',
              category: 'Catalog',
              icon: Pill,
              sceneId: 'pharmacy_catalog',
              description:
                'Browse National Drug Authority verified essential medicines with live unit pricing in UGX and clear OTC vs Rx filtering.',
              lugandaDescription:
                'Laba eddagala ekkakafu n’emiwendo gyalyo mu siringi za Uganda mu matundiro agakkirizibwa.',
              swahiliDescription:
                'Vinjari dawa zilizothibitishwa pamoja na bei na uchujaji wa dawa za kawaida au za cheti.',
              tips: [
                'Adjust quantities inline directly from the dispensary list',
                'Verify pediatric and adult dosing schedules before checkout'
              ]
            },
            {
              title: 'Secure Checkout & Instant Receipts',
              category: 'Dispensary Dispatch',
              icon: CheckCircle2,
              sceneId: 'pharmacy_checkout',
              description:
                'Submit hospital or home delivery orders with instant printable receipts and one-click prescription reordering.',
              lugandaDescription:
                'Tumya eddagala awaka oba ku ddwaliro era ofune lisiiti mu kaseera ako.',
              swahiliDescription:
                'Agiza dawa ziletwe nyumbani au hospitalini na upate risiti ya kuchapisha papo hapo.',
              tips: [
                'Queues safely offline and synchronizes automatically when signal returns'
              ]
            }
          ]
        };

      case 'monitor':
        return {
          pageId: 'monitor',
          pageTitle: 'Bio-Monitor & Sensor Guide',
          lugandaTitle: 'Ekyuma ekikeba Obulamu mu kaseera ako',
          swahiliTitle: 'Mwongozo wa Vipimo vya Mwili',
          subtitle: 'Continuous ECG, SpO2, blood pressure, and temperature waveforms with anomaly alerts.',
          steps: [
            {
              title: 'Continuous Physiological Waveforms',
              category: 'Sensors',
              icon: Monitor,
              sceneId: 'monitor_waveforms',
              description:
                'Streams real-time heart rate, SpO2 percentage, systolic/diastolic blood pressure, and core temperature.',
              lugandaDescription:
                'Kiraga okukuba kw’omutima, omukka gwa oxygen mu musaayi, puleesa, n’ebbujje ly’omubiri.',
              swahiliDescription:
                'Inaonyesha kasi ya mapigo ya moyo, oksijeni ya damu, shinikizo la damu, na joto la mwili.',
              tips: [
                'Normal resting pulse spans 60–100 BPM; healthy resting SpO2 >= 95%',
                'Supports physical Arduino USB/Bluetooth streams or offline simulation'
              ]
            },
            {
              title: 'Automated Anomaly Thresholds',
              category: 'Clinical Alerts',
              icon: Zap,
              sceneId: 'monitor_alerts',
              description:
                'Raises immediate visual and acoustic warnings for hypoxemia or acute tachycardia events.',
              lugandaDescription:
                'Ekyuma kikuweerawo obubonero singa omutima gukuba bubi oba nga omukka gwa oxygen gusse nnyo.',
              swahiliDescription:
                'Inatoa tahadhari ya haraka iwapo mapigo ya moyo au oksijeni itashuka chini ya viwango salama.',
              tips: [
                'Save vital snapshots directly into your encrypted EHR timeline'
              ]
            }
          ]
        };

      default:
        return {
          pageId: 'vault',
          pageTitle: 'Encrypted 1GB Vault Guide',
          lugandaTitle: 'Kakebe k’Obulamu aka 1GB ku Bwereere',
          swahiliTitle: 'Mwongozo wa Bohari ya GB 1',
          subtitle: 'Offline-resilient encrypted storage for lab reports, imaging, prescriptions, and telemetry.',
          steps: [
            {
              title: '1.00 GB Encrypted Health Storage',
              category: 'Storage Vault',
              icon: HardDrive,
              sceneId: 'vault_files',
              description:
                'Store laboratory results, DICOM imaging, immunization certificates, and consultation summaries securely.',
              lugandaDescription:
                'Buli mukozesa aweebwa 1GB y’obwereere okutereka ebiwandiiko by’eddwaliro, ebipimo, n’ebifaananyi bya X-ray.',
              swahiliDescription:
                'Hifadhi ripoti za maabara, picha za eksirei, na rekodi zako za afya kwa usalama.',
              tips: [
                'Available both online and during network outages via local indexed storage',
                'Organized cleanly across EHR Docs, Imaging, Lab Results, and Voice Notes'
              ]
            },
            {
              title: 'Account-Scoped Session Privacy',
              category: 'Security',
              icon: ShieldCheck,
              sceneId: 'vault_security',
              description:
                'Strict account session isolation ensures medical documents stay locked to verified credentials.',
              lugandaDescription:
                'Buli fayiro eteekebwamu esibibwa n’amakubo g’ebyokwerinda ag’amaanyi ennyo.',
              swahiliDescription:
                'Kila faili linalohifadhiwa hulindwa chini ya uthibitishaji wa akaunti yako.',
              tips: [
                'One-click JSON export makes hospital transfers effortless'
              ]
            }
          ]
        };
    }
  };

  const fullPlatformTour: PageTutorialData = {
    pageId: 'full_tour',
    pageTitle: 'Doctorian Platform Walkthrough',
    lugandaTitle: 'Okuyiga Enkozesa ya Doctorian Yonna',
    swahiliTitle: 'Mwongozo Kamili wa Jukwaa la Doctorian',
    subtitle: 'Interactive tour across every core clinical tool in your workspace.',
    steps: [
      {
        title: 'Clinical Cockpit & Dashboard',
        category: 'Clinical Hub',
        targetView: 'home',
        actionLabel: 'Open Dashboard',
        icon: Activity,
        sceneId: 'dashboard_vitals',
        description:
          'Monitor daily preventive advisories, active bio-telemetry summaries, and launch urgent workflows from one screen.',
        tips: [
          'Live East African Time shift awareness and duty status switching',
          'Instant launch controls for Search Hub, Triage, MedBot, and Languages'
        ]
      },
      {
        title: 'MedBot AI & Telehealth Studio',
        category: 'AI Consultation',
        targetView: 'ai_nexus',
        actionLabel: 'Open MedBot AI',
        icon: Stethoscope,
        sceneId: 'ai_specialists',
        description:
          'Consult multi-specialty AI physicians, launch live voice or video telehealth calls, and capture automated SOAP notes.',
        tips: [
          'Open-canvas chat workspace with voice dictation and attachment support',
          'Works offline with built-in local clinical knowledge engines'
        ]
      },
      {
        title: 'National Symptom Triage Queue',
        category: 'Symptom Triage',
        targetView: 'symptoms',
        actionLabel: 'Open Symptom Triage',
        icon: HeartPulse,
        sceneId: 'triage_intake',
        description:
          'Score patient urgency with NEWS2 physiological thresholds, filter regional hospitals, and coordinate referrals.',
        tips: [
          'Includes live intakes for Mulago, Mbarara, Gulu, Jinja, Kiruddu, and Entebbe'
        ]
      },
      {
        title: 'Live Patient & Waveform Monitor',
        category: 'Bio-Telemetry',
        targetView: 'monitor',
        actionLabel: 'Open Bio-Monitor',
        icon: Monitor,
        sceneId: 'monitor_waveforms',
        description:
          'Stream real-time ECG, SpO2 pulse oximetry, blood pressure, and temperature curves with instant anomaly alerts.',
        tips: [
          'Supports physical Bluetooth/USB sensor links alongside clinical simulation'
        ]
      },
      {
        title: 'Verified E-Pharmacy Dispensary',
        category: 'E-Pharmacy',
        targetView: 'pharmacy',
        actionLabel: 'Open E-Pharmacy',
        icon: Pill,
        sceneId: 'pharmacy_catalog',
        description:
          'Browse NDA-verified medicines with live stock counts, Rx checks, printable receipts, and rapid reordering.',
        tips: [
          'Filter seamlessly across All, Over-the-Counter, and Prescription medications'
        ]
      },
      {
        title: 'EHR Vault & Emergency Systems',
        category: 'Medical Records',
        targetView: 'records',
        actionLabel: 'Open Medical Records',
        icon: FileText,
        sceneId: 'vault_files',
        description:
          'Keep consultations, diagnostic imaging, and medication schedules encrypted offline-first with quick export.',
        tips: [
          'All critical protocols synchronize automatically whenever network returns'
        ]
      }
    ]
  };

  const activeGuide = tutorialMode === 'page' ? getPageTutorialContent(currentView) : fullPlatformTour;
  const totalSteps = activeGuide.steps.length;
  const safeIndex = Math.min(activeStepIndex, Math.max(0, totalSteps - 1));
  const currentStep = activeGuide.steps[safeIndex] || activeGuide.steps[0];
  const StepIcon = currentStep.icon;

  const handleCancel = useCallback(() => {
    speechEngine.stopSpeaking();
    setIsNarrating(false);
    setIsAutoPlaying(false);
    setAwaitingContinuePrompt(false);
    onClose();
  }, [onClose]);

  const handleContinue = useCallback(() => {
    setAwaitingContinuePrompt(false);
    setStepProgress(0);
    if (safeIndex < totalSteps - 1) {
      setActiveStepIndex((prev) => prev + 1);
    } else if (tutorialMode === 'page') {
      setTutorialMode('tour');
      setActiveStepIndex(0);
      setIsAutoPlaying(true);
    } else {
      handleCancel();
    }
  }, [safeIndex, totalSteps, tutorialMode, handleCancel]);

  const handlePrev = useCallback(() => {
    setAwaitingContinuePrompt(false);
    setStepProgress(0);
    setActiveStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  // Continuous smooth playback timer
  useEffect(() => {
    if (!isOpen || !isAutoPlaying || awaitingContinuePrompt) {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    const increment = (PROGRESS_TICK_MS / STEP_DURATION_MS) * 100;
    timerRef.current = window.setInterval(() => {
      setStepProgress((prev) => {
        if (prev + increment >= 100) {
          if (safeIndex < totalSteps - 1) {
            setActiveStepIndex((idx) => idx + 1);
            return 0;
          } else {
            // Reached end of current walkthrough — ask user cleanly to Continue or Cancel
            setIsAutoPlaying(false);
            setAwaitingContinuePrompt(true);
            return 100;
          }
        }
        return prev + increment;
      });
    }, PROGRESS_TICK_MS);

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isOpen, isAutoPlaying, awaitingContinuePrompt, safeIndex, totalSteps]);

  // Voice narration sync
  useEffect(() => {
    if (!isOpen || !isNarrating) {
      speechEngine.stopSpeaking();
      return;
    }
    const step = activeGuide.steps[safeIndex];
    if (step) {
      const desc =
        tutorialLang === 'lg' && step.lugandaDescription
          ? step.lugandaDescription
          : tutorialLang === 'sw' && step.swahiliDescription
          ? step.swahiliDescription
          : step.description;
      speechEngine.speak(`${step.title}. ${desc}`, {
        rate: 1.04,
        onEnd: () => {
          if (!isAutoPlaying) setIsNarrating(false);
        },
        onError: () => setIsNarrating(false)
      });
    }
    return () => {
      speechEngine.stopSpeaking();
    };
  }, [isOpen, safeIndex, isNarrating, isAutoPlaying, tutorialLang, activeGuide.steps]);

  // Keyboard shortcuts: Esc to cancel, Space to Play/Pause, Arrows to step
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCancel();
      } else if (e.key === 'ArrowRight') {
        handleContinue();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsAutoPlaying((p) => !p);
        setAwaitingContinuePrompt(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleCancel, handleContinue, handlePrev]);

  if (!isOpen) return null;

  const displayTitle =
    tutorialLang === 'lg' && activeGuide.lugandaTitle
      ? activeGuide.lugandaTitle
      : tutorialLang === 'sw' && activeGuide.swahiliTitle
      ? activeGuide.swahiliTitle
      : activeGuide.pageTitle;

  const displayDescription =
    tutorialLang === 'lg' && currentStep.lugandaDescription
      ? currentStep.lugandaDescription
      : tutorialLang === 'sw' && currentStep.swahiliDescription
      ? currentStep.swahiliDescription
      : currentStep.description;

  const secondsLeft = Math.max(0, Math.ceil(((100 - stepProgress) / 100) * (STEP_DURATION_MS / 1000)));

  return (
    <AnimatePresence>
      <motion.div
        key="spatial-tutorial-canvas"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
        className="fixed inset-0 z-[160] bg-slate-50/97 dark:bg-[#060f23]/97 backdrop-blur-2xl text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="doctorian-tutorial-title"
      >
        {/* Subtle Ambient Light Beam (No Cards) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[780px] h-[340px] rounded-full bg-gradient-to-b from-cyan-500/15 via-blue-600/10 to-transparent blur-3xl"
        />

        {/* TOP BAR: Playable Progress Timeline + Clean Single-Line Controls */}
        <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-4 sm:pt-6 pb-3 space-y-3 shrink-0 border-b border-slate-200/80 dark:border-slate-800/80">
          {/* Continuous Segmented Play Timeline */}
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
          >
            {activeGuide.steps.map((step, idx) => {
              const isCurrent = idx === safeIndex;
              const isDone = idx < safeIndex;
              return (
                <button
                  key={step.title}
                  type="button"
                  onClick={() => {
                    setActiveStepIndex(idx);
                    setStepProgress(0);
                    setAwaitingContinuePrompt(false);
                  }}
                  aria-label={`Jump to step ${idx + 1}: ${step.title}`}
                  className="py-1.5 cursor-pointer group focus:outline-none"
                >
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 to-cyan-400 rounded-full transition-all duration-75"
                      style={{
                        width: isDone ? '100%' : isCurrent ? `${stepProgress}%` : '0%'
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Header Metadata & Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left: Title & Unboxed Tabular Counter */}
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-blue-600 dark:text-cyan-400">
                  {tutorialMode === 'page' ? 'Page Walkthrough' : 'Platform Tour'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {String(safeIndex + 1).padStart(2, '0')} / {String(totalSteps).padStart(2, '0')}
                </span>
                {isAutoPlaying && !awaitingContinuePrompt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
                      Playing ({secondsLeft}s)
                    </span>
                  </>
                )}
              </div>
              <h2
                id="doctorian-tutorial-title"
                className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate"
              >
                {displayTitle}
              </h2>
            </div>

            {/* Right: Mode Switch, Audio, Play/Pause, Language, Cancel */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Segmented Mode Control */}
              <div className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg">
                <button
                  type="button"
                  onClick={() => setTutorialMode('page')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    tutorialMode === 'page'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Compass size={13} />
                  <span>This Page</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTutorialMode('tour')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    tutorialMode === 'tour'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Layers size={13} />
                  <span>Full Tour</span>
                </button>
              </div>

              {/* Language Switcher */}
              <div className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-900 rounded-lg">
                {(
                  [
                    { code: 'en', label: 'EN', title: 'English' },
                    { code: 'lg', label: 'LG', title: 'Luganda' },
                    { code: 'sw', label: 'SW', title: 'Kiswahili' }
                  ] as const
                ).map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    title={lang.title}
                    onClick={() => setTutorialLang(lang.code)}
                    className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tutorialLang === lang.code
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-cyan-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>

              {/* Voice Narration Toggle */}
              <button
                type="button"
                onClick={() => {
                  if (isNarrating) {
                    speechEngine.stopSpeaking();
                    setIsNarrating(false);
                  } else {
                    setIsNarrating(true);
                  }
                }}
                aria-label={isNarrating ? 'Mute voice narration' : 'Enable voice narration'}
                title={isNarrating ? 'Mute narration' : 'Listen with voice narration'}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isNarrating
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-500'
                }`}
              >
                {isNarrating ? <Volume2 size={14} /> : <VolumeX size={14} />}
                <span className="hidden sm:inline">{isNarrating ? 'Voice On' : 'Voice'}</span>
              </button>

              {/* Cancel X Button */}
              <button
                type="button"
                onClick={handleCancel}
                aria-label="Cancel tutorial"
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-400 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <X size={14} />
                <span>Cancel</span>
              </button>
            </div>
          </div>
        </header>

        {/* CENTER STAGE: Cardless Open Spatial Layout */}
        <main className="relative z-10 flex-1 overflow-y-auto w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-10 flex items-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${tutorialMode}-${safeIndex}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
            >
              {/* Left Stage: Interactive High-UI Live Preview Guided by Modern Human Hand */}
              <div className="lg:col-span-6 flex flex-col justify-center">
                <TutorialLiveStage
                  sceneId={currentStep.sceneId || 'dashboard_vitals'}
                  progress={stepProgress}
                  isPlaying={isAutoPlaying && !awaitingContinuePrompt}
                />
              </div>

              {/* Right Stage: Editorial Walkthrough Narrative */}
              <div className="lg:col-span-6 space-y-5 min-w-0">
                {/* Step Title Lockup */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-cyan-400">
                    <StepIcon size={14} className="shrink-0" />
                    <span className="font-mono tabular-nums">0{safeIndex + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentStep.category}</span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                    {currentStep.title}
                  </h3>
                </div>

                {/* Plain-Language Description */}
                <div className="space-y-2.5">
                  <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300 max-w-2xl">
                    {displayDescription}
                  </p>
                  {tutorialLang !== 'en' && displayDescription !== currentStep.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      English: {currentStep.description}
                    </p>
                  )}
                </div>

                {/* Hairline-Divided Key Highlights (Zero Nested Boxes) */}
                <div className="border-t border-slate-200/80 dark:border-slate-800/80 pt-5 space-y-3">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {tutorialLang === 'lg'
                      ? 'Ebikulu eby’okumanya'
                      : tutorialLang === 'sw'
                      ? 'Mambo muhimu ya kuzingatia'
                      : 'Key workflow highlights'}
                  </div>
                  <ul className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                    {currentStep.tips.map((tip, tIdx) => (
                      <li
                        key={tIdx}
                        className="py-2.5 flex items-start gap-3 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed"
                      >
                        <CheckCircle2
                          size={16}
                          className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                        />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Optional Direct Module Action Link */}
                {currentStep.actionLabel && (currentStep.onAction || currentStep.targetView) && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (currentStep.onAction) {
                          currentStep.onAction();
                        } else if (currentStep.targetView) {
                          onNavigate?.(currentStep.targetView);
                        }
                        handleCancel();
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-cyan-500/15 dark:hover:bg-cyan-500/25 border border-slate-900 dark:border-cyan-400/50 text-white dark:text-cyan-300 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <span>{currentStep.actionLabel}</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                )}

                {/* Explicit End-of-Sequence Prompt when Auto-Play finishes */}
                {awaitingContinuePrompt && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="border-t border-cyan-500/35 pt-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <p className="text-xs sm:text-sm font-semibold text-blue-700 dark:text-cyan-300">
                      {tutorialMode === 'page'
                        ? 'Page guide complete. Would you like to continue to the full platform tour or cancel?'
                        : 'Platform walkthrough complete. Replay or finish anytime.'}
                    </p>
                  </motion.div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </main>

        {/* BOTTOM CONTROL DOCK: Explicit Play / Pause / Continue / Cancel */}
        <footer className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 py-4 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Left: Previous & Play/Pause */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={handlePrev}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ChevronLeft size={15} />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (awaitingContinuePrompt) {
                  setAwaitingContinuePrompt(false);
                  setActiveStepIndex(0);
                  setStepProgress(0);
                  setIsAutoPlaying(true);
                } else {
                  setIsAutoPlaying((p) => !p);
                }
              }}
              className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isAutoPlaying && !awaitingContinuePrompt
                  ? 'border-cyan-500/50 bg-cyan-500/15 text-blue-700 dark:text-cyan-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
              }`}
            >
              {isAutoPlaying && !awaitingContinuePrompt ? (
                <>
                  <Pause size={14} />
                  <span>Pause</span>
                </>
              ) : awaitingContinuePrompt ? (
                <>
                  <RotateCcw size={14} />
                  <span>Replay</span>
                </>
              ) : (
                <>
                  <Play size={14} className="fill-current" />
                  <span>Play</span>
                </>
              )}
            </button>
          </div>

          {/* Right: Cancel vs Continue Choice */}
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={handleCancel}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel Tutorial
            </button>

            {safeIndex < totalSteps - 1 ? (
              <button
                type="button"
                onClick={handleContinue}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Continue</span>
                <ChevronRight size={16} />
              </button>
            ) : tutorialMode === 'page' ? (
              <button
                type="button"
                onClick={handleContinue}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-cyan-500/20 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Continue Full Tour</span>
                <ChevronRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCancel}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CheckCircle2 size={16} />
                <span>Done</span>
              </button>
            )}
          </div>
        </footer>
      </motion.div>
    </AnimatePresence>
  );
};

export default PageTutorialModal;
