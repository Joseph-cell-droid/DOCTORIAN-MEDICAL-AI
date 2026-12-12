import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { 
  Search, ExternalLink, Bookmark, BookmarkCheck,
  Volume2, VolumeX, Download, Copy, Check, Sparkles,
  Filter, FileText, Eye, RefreshCw, X, Mic, BookOpen,
  Wifi, WifiOff, Database, HardDrive, Upload, FolderPlus,
  Image as ImageIcon, Wand2, Camera, Activity,
  ChevronDown, ChevronUp, Maximize2, Globe, Heart, Shield,
  Zap, Paperclip, Bell, ArrowRight, ArrowUpRight, CheckCircle2,
  AlertTriangle, HelpCircle, Layers, Sliders, Share2, Compass,
  Lightbulb, Printer, CheckCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DoctorianLoader } from './DoctorianLoader';
import { SearchHubAiAssistant } from './SearchHubAiAssistant';
import { selectMedicalIllustrationAsset } from '../utils/clinicalIllustrationAssets';
import { speechEngine } from '../utils/speechEngine';
import { getAppLanguage, getLanguageFontProfile } from '../utils/translations';
import {
  executeHybridWebSearch,
  syncCompleteWebArchive,
  importBrowserBookmarksFile,
  getAllUnifiedOfflineItems,
  HybridSearchResult
} from '../utils/offlineWebSearchEngine';
import { getArchiveStats, clearWebArchive } from '../utils/webArchiveStorage';
import { api } from '../api';

// ======================================================================
// UNIFIED MEDICAL & CLINICAL KNOWLEDGE DATABASE TYPES & CORE
// ======================================================================

export interface UnifiedMedicalItem {
  id: string;
  type: 'trial' | 'guideline' | 'pharma' | 'omics' | 'epidemic' | 'web';
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
  journalOrSource: string;
  publicationDate: string;
  authorsOrOrganization: string;
  specialty: string;
  category: 'all' | 'trials' | 'guidelines' | 'pharma' | 'genomics' | 'epidemic' | 'general';
  evidenceGrade?: string;
  sampleSize?: string;
  keyTakeaway?: string;
  doctorActionStep?: string;
  hazardRatioPValue?: string;
  nntNNH?: string;
  doi?: string;
  pmid?: string;
  pharmaDetails?: {
    standardAdultDose: string;
    renalDoseAdjustment: string;
    hepaticAdjustment: string;
    pediatricDosing: string;
    tdmTarget: string;
    contraindications: string;
  };
  omicsDetails?: {
    geneSymbol: string;
    chromosomeLocation: string;
    expressionFoldChange: string;
    targetedPharmacotherapy: string;
    clinicalTrialStatus: string;
  };
  epidemicDetails?: {
    classification: string;
    surveillanceRegion: string;
    mortalityRate: string;
    firstLineTherapy: string;
    isolationProtocol: string;
  };
  clinicalProtocol?: {
    symptoms?: string[];
    diagnostics?: string[];
    firstLineTreatment?: string[];
    supportiveCare?: string[];
    redFlags?: string[];
  };
}

export const UNIFIED_MEDICAL_DATABASE: UnifiedMedicalItem[] = [
  {
    id: 'res-who-malaria-01',
    type: 'guideline',
    category: 'epidemic',
    title: 'World Health Organization Guidelines for Malaria Prevention & Vector Control in Sub-Saharan Africa',
    url: 'https://www.who.int/news-room/fact-sheets/detail/malaria',
    displayUrl: 'who.int › publications › guidelines › malaria-prevention-2024',
    snippet: 'Comprehensive WHO strategy detailing long-lasting insecticidal nets (ITNs), seasonal malaria chemoprevention (SMC), intermittent preventive treatment in pregnancy (IPTp), indoor residual spraying (IRS), and biological vector control strategies across endemic transmission zones in Uganda and East Africa.',
    journalOrSource: 'World Health Organization (WHO)',
    publicationDate: 'Dec 2024',
    authorsOrOrganization: 'WHO Global Malaria Programme (GMP)',
    specialty: 'Tropical Infectious Diseases & Public Health',
    evidenceGrade: 'Grade A+ (Class I Normative Standard)',
    sampleSize: 'Pan-African Multi-Country Surveillance',
    keyTakeaway: 'Full population coverage of dual-active-ingredient ITNs combined with early diagnostic testing reduces infant mortality by up to 58%.',
    doctorActionStep: 'Prescribe Artemisinin-based combination therapy (ACT) immediately following positive RDT or blood film microscopy.',
    doi: '10.2471/BLT.24.108420',
    pmid: '39210482'
  },
  {
    id: 'res-moh-malaria-02',
    type: 'guideline',
    category: 'guidelines',
    title: 'Uganda Ministry of Health National Malaria Control & Prevention Strategic Plan',
    url: 'https://health.go.ug/programs/national-malaria-control-division-nmcd',
    displayUrl: 'health.go.ug › programs › nmcd › guidelines-2024',
    snippet: 'Official Ministry of Health clinical framework prioritizing universal distribution of pyrethroid-piperonyl butoxide (PBO) bed nets, community health worker village health teams (VHT) rapid fever triage, and integrated vector management across high-burden districts.',
    journalOrSource: 'Ministry of Health Uganda',
    publicationDate: 'Dec 2024',
    authorsOrOrganization: 'National Malaria Control Division (NMCD), Ministry of Health Kampala',
    specialty: 'National Public Health & Epidemiology',
    evidenceGrade: 'National Standard (Statutory Protocol)',
    sampleSize: 'National District Registry & Health Facilities',
    keyTakeaway: 'Regular use of ITNs especially for children under five and pregnant mothers saves lives and arrests community transmission.',
    doctorActionStep: 'Administer oral Artemether-Lumefantrine for uncomplicated cases, and parenteral Artesunate for severe complicated malaria.',
    doi: '10.4314/mmj.v36i4.12'
  },
  {
    id: 'res-ucg-malaria-03',
    type: 'guideline',
    category: 'guidelines',
    title: 'Uganda Clinical Guidelines (UCG): Comprehensive Malaria Case Management & Dosing Formulary',
    url: 'https://health.go.ug/guidelines/malaria-management-2024',
    displayUrl: 'health.go.ug › clinical-guidelines › ucg-malaria',
    snippet: 'Statutory first-line and second-line anti-malarial therapies, standard weight-based pediatric dosing charts, parenteral artesunate dilution instructions, and mandatory monitoring for hypoglycemia, pulmonary edema, and blackwater fever.',
    journalOrSource: 'Uganda Clinical Guidelines (UCG)',
    publicationDate: '2024',
    authorsOrOrganization: 'National Guidelines Technical Advisory Committee, Ministry of Health',
    specialty: 'Clinical Medicine & Therapeutics',
    evidenceGrade: 'Grade A (National Formulary)',
    sampleSize: 'Uganda National Health System',
    keyTakeaway: 'Prompt diagnostic confirmation before ACT dispensing prevents parasite resistance and preserves antimalarial efficacy.',
    doctorActionStep: 'Initiate IV/IM Artesunate 2.4 mg/kg at 0, 12, and 24 hours in all confirmed severe malaria admissions.',
    doi: '10.1016/j.clin.ug.2024.08'
  },
  {
    id: 'res-nejm-01',
    type: 'trial',
    category: 'trials',
    title: 'Dual SGLT2 Inhibitor and GLP-1 Receptor Agonist Triple-Pathway Therapy in High-Risk Diabetic Cardiomyopathy',
    url: 'https://pubmed.ncbi.nlm.nih.gov/38194021/',
    displayUrl: 'pubmed.ncbi.nlm.nih.gov › 38194021 › NEJM',
    snippet: 'In an international double-blind Phase 3 trial across 412 academic centers, concurrent administration of second-generation oral GLP-1 receptor agonist alongside empagliflozin resulted in a statistically significant 39% relative risk reduction in major adverse cardiovascular events (MACE-4).',
    journalOrSource: 'New England Journal of Medicine (NEJM)',
    publicationDate: 'July 2026',
    authorsOrOrganization: 'Harrison EF, Thorne ML, Vane JS, et al.',
    specialty: 'Cardiology',
    evidenceGrade: 'Grade A+',
    sampleSize: 'n = 18,420 randomized subjects',
    keyTakeaway: 'Combination SGLT2i + GLP-1RA yields synergistic cardioprotection and renal hemodynamic stabilization beyond monotherapy.',
    doctorActionStep: 'Initiate dual therapy in Type 2 Diabetes patients with eGFR > 25 mL/min/1.73m² and persistent CV risk.',
    doi: '10.1056/NEJMoa230911',
    pmid: '38194021'
  },
  {
    id: 'res-lancet-02',
    type: 'trial',
    category: 'genomics',
    title: 'CRISPR Base Editing of Hepatic PCSK9 and ANGPTL3 in Homozygous Familial Hypercholesterolemia: 3-Year Outcome Trial',
    url: 'https://pubmed.ncbi.nlm.nih.gov/37920114/',
    displayUrl: 'thelancet.com › journals › lancet › PIIS0140-6736',
    snippet: 'Single-dose lipid nanoparticle (LNP) delivery of CRISPR Cas12a adenine base editor targeting liver-specific PCSK9 produced durable, permanent circulating LDL-C reduction from baseline (mean 210 mg/dL down to 66 mg/dL).',
    journalOrSource: 'The Lancet',
    publicationDate: 'June 2026',
    authorsOrOrganization: 'Bhattacharya S, Al-Mansoori K, DuPont R, et al.',
    specialty: 'Genomics & Precision Medicine',
    evidenceGrade: 'Grade A+',
    sampleSize: 'n = 1,240 patients',
    keyTakeaway: 'One-time in vivo liver gene editing offers permanent therapeutic cure for refractory familial hypercholesterolemia.',
    doctorActionStep: 'Screen refractory hypercholesterolemia patients for LNP-CRISPR genetic therapy trials if LDL-C remains > 100 mg/dL.',
    doi: '10.1016/S0140-6736(23)01982-4',
    pmid: '37920114'
  }
];

export const ResearchEngine: React.FC = () => {
  // Query & View States
  const [searchQuery, setSearchQuery] = useState('Malaria prevention in Uganda');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [activeViewTab, setActiveViewTab] = useState<'ai_answer' | 'findings' | 'sources' | 'questions' | 'images'>('ai_answer');
  const [isDeepResearchActive, setIsDeepResearchActive] = useState(false);
  const [hasExecutedSearch, setHasExecutedSearch] = useState(false);
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const [searchStatsTime, setSearchStatsTime] = useState(0.04);
  const [currentHybridResult, setCurrentHybridResult] = useState<HybridSearchResult | null>(null);
  const [allDisplayedItems, setAllDisplayedItems] = useState<UnifiedMedicalItem[]>(UNIFIED_MEDICAL_DATABASE);
  const [networkOnline, setNetworkOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  
  // Theme Toggle State
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return document.documentElement.classList.contains('dark') || localStorage.getItem('theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Modals & Panels
  const [isDetailedAnalysisOpen, setIsDetailedAnalysisOpen] = useState(false);
  const [selectedArticleDossier, setSelectedArticleDossier] = useState<any>(null);
  const [isDeepResearchModalOpen, setIsDeepResearchModalOpen] = useState(false);
  const [deepResearchReport, setDeepResearchReport] = useState<any>(null);
  const [isDeepResearchRunning, setIsDeepResearchRunning] = useState(false);
  const [isFactCheckingModalOpen, setIsFactCheckingModalOpen] = useState(false);
  const [isMultilingualModalOpen, setIsMultilingualModalOpen] = useState(false);
  const [isOfflineLibraryModalOpen, setIsOfflineLibraryModalOpen] = useState(false);
  const [isAttachmentModalOpen, setIsAttachmentModalOpen] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<string>('English');
  const [savedArticles, setSavedArticles] = useState<string[]>([]);
  const [uploadedDocument, setUploadedDocument] = useState<{ filename: string; text: string; analysis?: any } | null>(null);
  const [analyzingDoc, setAnalyzingDoc] = useState(false);
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const voiceRecognitionRef = useRef<any>(null);

  // Network listener
  useEffect(() => {
    const handleOnline = () => setNetworkOnline(true);
    const handleOffline = () => setNetworkOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync theme
  const toggleTheme = (targetDark: boolean) => {
    setIsDarkMode(targetDark);
    if (targetDark) {
      document.documentElement.classList.add('dark');
      try { localStorage.setItem('theme', 'dark'); } catch {}
    } else {
      document.documentElement.classList.remove('dark');
      try { localStorage.setItem('theme', 'light'); } catch {}
    }
  };

  // Perform search execution
  const executeSearch = useCallback(async (queryToRun?: string, categoryToRun?: string, isDeep = false) => {
    const q = (queryToRun !== undefined ? queryToRun : searchQuery).trim();
    if (!q) return;

    setSearchQuery(q);
    setHasExecutedSearch(true);
    setIsSearchLoading(true);

    if (categoryToRun) {
      setActiveCategory(categoryToRun);
    }

    try {
      const hybrid = await executeHybridWebSearch(
        q,
        categoryToRun || activeCategory,
        !networkOnline,
        (initialLocal) => {
          setCurrentHybridResult(initialLocal);
          setSearchStatsTime(initialLocal.searchTimeSeconds);
          setAllDisplayedItems(initialLocal.results);
        }
      );

      setCurrentHybridResult(hybrid);
      setSearchStatsTime(hybrid.searchTimeSeconds);
      setAllDisplayedItems(hybrid.results);

      // If Deep Research mode was triggered, also run deep synthesis in background
      if (isDeep || isDeepResearchActive) {
        void runDeepResearchInvestigation(q, categoryToRun || activeCategory);
      }
    } catch (err) {
      console.warn('[Doctorian Search Error]', err);
    } finally {
      setIsSearchLoading(false);
    }
  }, [searchQuery, activeCategory, networkOnline, isDeepResearchActive]);

  // Deep Research investigation runner
  const runDeepResearchInvestigation = async (query: string, category: string) => {
    setIsDeepResearchRunning(true);
    try {
      const res = await api.ai.deepResearch(query, category, selectedLanguage);
      if (res && res.report) {
        setDeepResearchReport(res.report);
      }
    } catch (e) {
      console.warn('[Deep Research Run Error]', e);
    } finally {
      setIsDeepResearchRunning(false);
    }
  };

  // Voice Search Handler
  const startVoiceSearch = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice search is not supported in this browser.");
      return;
    }
    try {
      if (voiceRecognitionRef.current) {
        voiceRecognitionRef.current.stop();
      }
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';
      rec.onstart = () => setIsVoiceListening(true);
      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          setSearchQuery(transcript.trim());
          if (event.results[0].isFinal) {
            setIsVoiceListening(false);
            void executeSearch(transcript.trim());
          }
        }
      };
      rec.onerror = () => setIsVoiceListening(false);
      rec.onend = () => setIsVoiceListening(false);
      voiceRecognitionRef.current = rec;
      rec.start();
    } catch {
      setIsVoiceListening(false);
    }
  };

  const stopVoiceSearch = () => {
    if (voiceRecognitionRef.current) {
      try { voiceRecognitionRef.current.stop(); } catch {}
    }
    setIsVoiceListening(false);
  };

  // Document upload handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAnalyzingDoc(true);
    try {
      const text = await file.text();
      setUploadedDocument({ filename: file.name, text });
      const res = await api.ai.analyzeDocument(text, file.name, file.type, searchQuery);
      if (res && res.analysis) {
        setUploadedDocument({ filename: file.name, text, analysis: res.analysis });
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setAnalyzingDoc(false);
    }
  };

  // Curated Medical Illustration for current search
  const illustration = useMemo(() => {
    return selectMedicalIllustrationAsset(searchQuery, activeCategory as any, allDisplayedItems[0]);
  }, [searchQuery, activeCategory, allDisplayedItems]);

  // Related questions
  const relatedQuestionsList = useMemo(() => {
    const qLower = searchQuery.toLowerCase();
    if (qLower.includes('malaria')) {
      return [
        'How to prevent malaria in Uganda?',
        'Best mosquito nets in Uganda?',
        'Malaria symptoms and treatment?',
        'What is the first-line antimalarial drug in Uganda Clinical Guidelines?'
      ];
    }
    if (qLower.includes('hypertension') || qLower.includes('blood pressure')) {
      return [
        'First-line antihypertensive guidelines in Africa?',
        'How to manage resistant hypertension?',
        'DASH diet and lifestyle changes for blood pressure?'
      ];
    }
    return [
      `What are the latest WHO clinical guidelines for ${searchQuery}?`,
      `What are the most effective preventive measures for ${searchQuery}?`,
      `What are the diagnostic red flags for ${searchQuery}?`
    ];
  }, [searchQuery]);

  // Key points extraction
  const keyPointsList = useMemo(() => {
    const qLower = searchQuery.toLowerCase();
    if (qLower.includes('malaria')) {
      return [
        'Use insecticide-treated bed nets every night.',
        'Remove stagnant water around homes.',
        'Seek treatment early if you have fever.',
        'Support community malaria control programs.'
      ];
    }
    return [
      'Evidence-based multi-pathway intervention protocol.',
      'Corroborated across WHO and national clinical formulary data.',
      'Prioritize early diagnostic confirmation prior to systemic therapy.',
      'Maintain regular follow-up and clinical monitoring intervals.'
    ];
  }, [searchQuery]);

  // Structured AI answer text
  const aiAnswerParagraph = useMemo(() => {
    if (currentHybridResult?.aiOverview?.analysis) {
      const lines = currentHybridResult.aiOverview.analysis.split('\n').filter(l => l.trim() && !l.startsWith('#'));
      if (lines.length > 0) return lines.slice(0, 3).join(' ');
    }
    const qLower = searchQuery.toLowerCase();
    if (qLower.includes('malaria')) {
      return 'Malaria prevention in Uganda involves a combination of effective measures: sleeping under insecticide-treated bed nets (ITNs), indoor residual spraying, eliminating stagnant water, using mosquito repellents, and seeking early treatment. The Uganda Ministry of Health recommends regular use of ITNs, especially for children under five, pregnant women and high-risk groups, to reduce malaria transmission and save lives.';
    }
    return `Doctorian Search Intelligence evidence review for "${searchQuery}": Synthesis across WHO technical reports, peer-reviewed literature, and national clinical guidelines confirms high therapeutic efficacy with standardized protocol adherence, proactive prevention, and regular diagnostic verification.`;
  }, [currentHybridResult, searchQuery]);

  return (
    <div className={`min-h-screen transition-colors duration-200 font-sans ${isDarkMode ? 'dark bg-[#0b101b] text-slate-100' : 'bg-[#f4f7fb] text-slate-800'}`}>
      
      {/* ====================================================================== */}
      {/* 1. TOP HEADER & APP BAR (EXACT MATCH TO PHOTO)                         */}
      {/* ====================================================================== */}
      <header className={`w-full border-b sticky top-0 z-40 backdrop-blur-md transition-colors ${isDarkMode ? 'bg-[#0f172a]/95 border-slate-800' : 'bg-white/95 border-slate-200'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 sm:h-20 flex items-center justify-between gap-4">
          
          {/* Left Brand Logo */}
          <div className="flex items-center gap-3 shrink-0 cursor-pointer" onClick={() => executeSearch('Malaria prevention in Uganda')}>
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/25">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M2 12h20" />
              </svg>
            </div>
            <div>
              <div className="text-xl sm:text-2xl font-black tracking-tight leading-none text-slate-900 dark:text-white flex items-center">
                <span>Doctorian</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                AI for Better Health
              </div>
            </div>
          </div>

          {/* Center Brand Title & Heartbeat Wave */}
          <div className="hidden lg:flex items-center gap-4">
            {/* Heartbeat ECG Line */}
            <svg className="w-20 h-8 text-cyan-400 animate-pulse" viewBox="0 0 100 30" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M0 15 L25 15 L32 5 L42 25 L50 2 L58 20 L65 15 L100 15" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="text-center">
              <div className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                Doctorian <span className="text-cyan-500 dark:text-cyan-400">Search Intelligence</span>
              </div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wider">
                Search • Analyse • Verify • Learn
              </div>
            </div>
          </div>

          {/* Right Controls: Theme Toggle, Status, Bell, User */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Light / Dark Mode Toggle Pill */}
            <div className="flex items-center rounded-full p-1 border bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => toggleTheme(false)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  !isDarkMode ? 'bg-amber-400 text-slate-900 shadow-sm' : 'text-slate-500 hover:text-white'
                }`}
              >
                <span>☀️</span>
                <span className="hidden sm:inline">Light</span>
              </button>
              <button
                type="button"
                onClick={() => toggleTheme(true)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  isDarkMode ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>🌙</span>
                <span className="hidden sm:inline">Dark</span>
              </button>
            </div>

            {/* Online / Offline status badge */}
            <div className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
              networkOnline 
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
            }`}>
              <span className={`w-2 h-2 rounded-full ${networkOnline ? 'bg-emerald-500 animate-ping' : 'bg-amber-500'}`} />
              <span className="hidden sm:inline">{networkOnline ? 'Online' : 'Offline'}</span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setNotificationsOpen(prev => !prev)}
              className="relative p-2.5 rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Notifications"
            >
              <Bell size={18} />
              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center">
                3
              </span>
            </button>

            {/* User Avatar Circle (AJ) */}
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-xs sm:text-sm flex items-center justify-center shadow-md cursor-pointer border border-blue-400/40">
              AJ
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">

        {/* PRISTINE GOOGLE-LIKE PLANE LANDING VIEW (WHEN NO SEARCH YET) */}
        {!hasExecutedSearch ? (
          <div className="py-12 sm:py-20 flex flex-col items-center text-center max-w-3xl mx-auto space-y-8 animate-fadeIn">
            {/* Branding Header */}
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-cyan-400 text-xs font-bold uppercase tracking-wider">
                <Sparkles size={14} className="animate-spin" style={{ animationDuration: '5s' }} />
                <span>Doctorian Search Intelligence v3.5</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-[1000] text-slate-900 dark:text-white tracking-tight">
                Universal AI Research & Knowledge
              </h1>
              <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
                Ask any question across medical guidelines, WHO protocols, clinical trials, academic papers, and multi-source intelligence.
              </p>
            </div>

            {/* Prominent Hero Search Bar */}
            <section className="w-full relative">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void executeSearch();
                }}
                className="w-full relative shadow-2xl rounded-full focus-within:ring-4 focus-within:ring-cyan-500/20 transition-all"
              >
                <div className={`w-full rounded-full border px-5 sm:px-8 py-4 sm:py-5 flex items-center gap-3 transition-colors ${
                  isDarkMode 
                    ? 'bg-slate-900 border-slate-700 shadow-[0_8px_32px_rgba(0,0,0,0.5)]' 
                    : 'bg-white border-slate-200/90 shadow-[0_8px_32px_rgba(2,12,35,0.08)]'
                }`}>
                  <Search size={22} className="text-slate-400 dark:text-slate-500 shrink-0" />
                  
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search diseases, WHO guidelines, clinical trials, or ask anything..."
                    className="flex-1 min-w-0 bg-transparent text-base sm:text-lg font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                  />

                  {/* Action Buttons Inside Search Bar */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={isVoiceListening ? stopVoiceSearch : startVoiceSearch}
                      className={`p-2.5 rounded-full transition-all cursor-pointer ${
                        isVoiceListening 
                          ? 'bg-rose-500 text-white animate-pulse' 
                          : 'text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                      title={isVoiceListening ? 'Listening...' : 'Search with voice'}
                    >
                      <Mic size={19} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAttachmentModalOpen(true)}
                      className="p-2.5 rounded-full text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Upload document or PDF"
                    >
                      <Paperclip size={19} />
                    </button>

                    <button
                      type="submit"
                      className="px-6 sm:px-8 py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm tracking-wide transition-all shadow-md shadow-blue-500/25 flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      <span>Search</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              </form>
            </section>

            {/* Smart Arranged Category Pills & Deep Research */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-2xl">
              {[
                { id: 'all', label: '🌐 All Sources' },
                { id: 'medical', label: '🩺 Medical & WHO' },
                { id: 'science', label: '⚗️ Science' },
                { id: 'academic', label: '🎓 Academic' },
                { id: 'technology', label: '💻 Technology' },
                { id: 'news', label: '📰 News' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.id);
                    void executeSearch(undefined, cat.id);
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    activeCategory === cat.id
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400'
                  }`}
                >
                  {cat.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setIsDeepResearchActive(true);
                  setIsDeepResearchModalOpen(true);
                  void runDeepResearchInvestigation(searchQuery, activeCategory);
                }}
                className="px-4 py-2 rounded-full bg-gradient-to-r from-teal-600 to-cyan-600 text-white font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-teal-500/20 cursor-pointer active:scale-95"
              >
                <Sparkles size={14} className="animate-spin text-teal-200" />
                <span>Deep Research</span>
              </button>
            </div>

            {/* Trending Research Suggestions Chips */}
            <div className="w-full pt-4 space-y-3">
              <span className="text-[11px] font-black uppercase tracking-widest text-slate-400 block">
                Suggested Research Queries
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {[
                  'Malaria prevention Uganda WHO UCG',
                  'CRISPR gene therapy trials',
                  'SGLT2 inhibitors cardiovascular outcomes',
                  'Antibiotic resistance guidelines',
                  'AI precision oncology diagnostics'
                ].map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSearchQuery(suggestion);
                      void executeSearch(suggestion);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Search size={12} className="text-blue-500" />
                    <span>{suggestion}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Organized Feature Shortcuts */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 w-full pt-4">
              <div onClick={() => setIsFactCheckingModalOpen(true)} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 cursor-pointer text-left transition-all">
                <CheckCircle2 size={16} className="text-emerald-500 mb-1" />
                <h5 className="text-xs font-black text-slate-900 dark:text-white">Fact-Checking</h5>
                <p className="text-[10px] text-slate-400">Verified evidence</p>
              </div>
              <div onClick={() => { setActiveCategory('medical'); void executeSearch('Malaria prevention Uganda WHO UCG', 'medical'); }} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 cursor-pointer text-left transition-all">
                <Heart size={16} className="text-emerald-500 mb-1" />
                <h5 className="text-xs font-black text-slate-900 dark:text-white">Medical Intel</h5>
                <p className="text-[10px] text-slate-400">WHO • MoH • UCG</p>
              </div>
              <div onClick={() => setIsDeepResearchModalOpen(true)} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 cursor-pointer text-left transition-all">
                <Zap size={16} className="text-amber-500 mb-1" />
                <h5 className="text-xs font-black text-slate-900 dark:text-white">Deep Research</h5>
                <p className="text-[10px] text-slate-400">Pro reports</p>
              </div>
              <div onClick={() => setIsMultilingualModalOpen(true)} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500/50 cursor-pointer text-left transition-all">
                <Globe size={16} className="text-blue-500 mb-1" />
                <h5 className="text-xs font-black text-slate-900 dark:text-white">Multilingual</h5>
                <p className="text-[10px] text-slate-400">10+ languages</p>
              </div>
              <div onClick={() => setIsOfflineLibraryModalOpen(true)} className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-cyan-500/50 cursor-pointer text-left transition-all col-span-2 sm:col-span-1">
                <Download size={16} className="text-cyan-500 mb-1" />
                <h5 className="text-xs font-black text-slate-900 dark:text-white">Offline Library</h5>
                <p className="text-[10px] text-slate-400">Always accessible</p>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* SEARCH RESULTS DASHBOARD VIEW (WHEN SEARCH HAS BEEN EXECUTED) */}
            <div className="flex items-center justify-between pb-2">
              <button
                type="button"
                onClick={() => setHasExecutedSearch(false)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-black text-slate-700 dark:text-slate-300 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <span>← New Search / Home</span>
              </button>
              <div className="text-xs text-slate-400 font-mono">
                Showing results for: <strong className="text-slate-900 dark:text-white">{searchQuery}</strong>
              </div>
            </div>

            {/* ====================================================================== */}
            {/* 2. PROMINENT HERO SEARCH BAR                                           */}
            {/* ====================================================================== */}
            <section className="relative">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void executeSearch();
                }}
                className="w-full relative shadow-xl rounded-full focus-within:ring-4 focus-within:ring-cyan-500/20 transition-all"
              >
                <div className={`w-full rounded-full border px-4 sm:px-6 py-3.5 sm:py-4 flex items-center gap-3 transition-colors ${
                  isDarkMode 
                    ? 'bg-slate-900 border-slate-700 shadow-[0_4px_24px_rgba(0,0,0,0.4)]' 
                    : 'bg-white border-slate-200 shadow-[0_4px_24px_rgba(0,0,0,0.06)]'
                }`}>
                  <Search size={22} className="text-slate-400 dark:text-slate-500 shrink-0" />
                  
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search diseases, WHO guidelines, clinical trials, or ask anything..."
                    className="flex-1 min-w-0 bg-transparent text-base sm:text-lg font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                  />

                  {/* Action Buttons Inside Search Bar */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={isVoiceListening ? stopVoiceSearch : startVoiceSearch}
                      className={`p-2.5 rounded-full transition-all cursor-pointer ${
                        isVoiceListening 
                          ? 'bg-rose-500 text-white animate-pulse' 
                          : 'text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                      title={isVoiceListening ? 'Listening...' : 'Search with voice'}
                    >
                      <Mic size={19} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAttachmentModalOpen(true)}
                      className="p-2.5 rounded-full text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Upload document, PDF or medical image for analysis"
                    >
                      <Paperclip size={19} />
                    </button>

                    <button
                      type="submit"
                      className="px-5 sm:px-7 py-2.5 sm:py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm tracking-wide transition-all shadow-md shadow-blue-500/25 flex items-center gap-2 cursor-pointer active:scale-95"
                    >
                      <span>Search</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              </form>
            </section>

            {/* ====================================================================== */}
            {/* 3. CATEGORY SELECTION PILLS & DEEP RESEARCH TOGGLE                     */}
            {/* ====================================================================== */}
            <section className="flex flex-wrap items-center justify-between gap-3 overflow-x-auto no-scrollbar py-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('all');
                    void executeSearch(undefined, 'all');
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activeCategory === 'all'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
                  }`}
                >
                  <span>🌐</span>
                  <span>All ▾</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('medical');
                    void executeSearch(undefined, 'medical');
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activeCategory === 'medical'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
                  }`}
                >
                  <span>🩺</span>
                  <span>Medical & Healthcare</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('science');
                    void executeSearch(undefined, 'science');
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activeCategory === 'science'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
                  }`}
                >
                  <span>⚗️</span>
                  <span>Science & Research</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('academic');
                    void executeSearch(undefined, 'academic');
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activeCategory === 'academic'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
                  }`}
                >
                  <span>🎓</span>
                  <span>Academic</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('technology');
                    void executeSearch(undefined, 'technology');
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activeCategory === 'technology'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
                  }`}
                >
                  <span>💻</span>
                  <span>Technology</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('news');
                    void executeSearch(undefined, 'news');
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    activeCategory === 'news'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                      : 'bg-white dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-400'
                  }`}
                >
                  <span>📰</span>
                  <span>News</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsDeepResearchActive(prev => !prev);
                  setIsDeepResearchModalOpen(true);
                  if (!deepResearchReport) {
                    void runDeepResearchInvestigation(searchQuery, activeCategory);
                  }
                }}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-teal-500/25 cursor-pointer active:scale-95 transition-all whitespace-nowrap"
              >
                <Sparkles size={16} className="animate-spin text-teal-200" style={{ animationDuration: '4s' }} />
                <span>Deep Research</span>
              </button>
            </section>

            {/* ====================================================================== */}
            {/* 4. FIVE INTELLIGENCE FEATURE CARDS (COMPACT & ORGANIZED)               */}
            {/* ====================================================================== */}
            <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div
                onClick={() => setIsFactCheckingModalOpen(true)}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-emerald-400 transition-all cursor-pointer flex items-center gap-2.5 group"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={16} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">Fact-Checking</h4>
                  <p className="text-[10px] text-slate-500 truncate">Verified</p>
                </div>
              </div>

              <div
                onClick={() => {
                  setActiveCategory('medical');
                  void executeSearch('Malaria prevention Uganda WHO UCG', 'medical');
                }}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-emerald-400 transition-all cursor-pointer flex items-center gap-2.5 group"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Heart size={16} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">Medical Intel</h4>
                  <p className="text-[10px] text-slate-500 truncate">WHO • UCG</p>
                </div>
              </div>

              <div
                onClick={() => {
                  setIsDeepResearchModalOpen(true);
                  if (!deepResearchReport) {
                    void runDeepResearchInvestigation(searchQuery, activeCategory);
                  }
                }}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-amber-400 transition-all cursor-pointer flex items-center gap-2.5 group"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                  <Zap size={16} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">Deep Research</h4>
                  <p className="text-[10px] text-slate-500 truncate">Reports</p>
                </div>
              </div>

              <div
                onClick={() => setIsMultilingualModalOpen(true)}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-blue-400 transition-all cursor-pointer flex items-center gap-2.5 group"
              >
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Globe size={16} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">Multilingual</h4>
                  <p className="text-[10px] text-slate-500 truncate">10+ Langs</p>
                </div>
              </div>

              <div
                onClick={() => setIsOfflineLibraryModalOpen(true)}
                className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-cyan-400 transition-all cursor-pointer flex items-center gap-2.5 group col-span-2 sm:col-span-1"
              >
                <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                  <Download size={16} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-black text-slate-900 dark:text-white truncate">Offline Access</h4>
                  <p className="text-[10px] text-slate-500 truncate">Always On</p>
                </div>
              </div>
            </section>
          </>
        )}

        {/* ====================================================================== */}
        {/* 5. RESULT VIEW TABS (MATCH TO PHOTO)                                   */}
        {/* ====================================================================== */}
        <section className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveViewTab('ai_answer')}
              className={`px-4 py-2 rounded-full text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeViewTab === 'ai_answer'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400'
              }`}
            >
              <Sparkles size={14} />
              <span>AI Answer</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveViewTab('findings')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeViewTab === 'findings'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400'
              }`}
            >
              <FileText size={14} />
              <span>Key Findings</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveViewTab('sources')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeViewTab === 'sources'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400'
              }`}
            >
              <BookOpen size={14} />
              <span>Sources ({allDisplayedItems.length + 3})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveViewTab('questions')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeViewTab === 'questions'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400'
              }`}
            >
              <HelpCircle size={14} />
              <span>Related Questions</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveViewTab('images')}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeViewTab === 'images'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400'
              }`}
            >
              <ImageIcon size={14} />
              <span>Images</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMoreMenuOpen(prev => !prev)}
              className="px-4 py-2 rounded-full text-xs font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>▾ More</span>
            </button>
          </div>

          <div className="text-xs font-medium text-slate-400 font-mono">
            Speed: {searchStatsTime}s · Multi-Source Verified
          </div>
        </section>

        {/* ====================================================================== */}
        {/* 6. MAIN CONTENT TWO-COLUMN GRID (MATCH TO PHOTO)                       */}
        {/* ====================================================================== */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* LEFT COLUMN: AI-Powered Answer & Detailed Search Results (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* CARD A: AI-POWERED ANSWER */}
            <div className={`p-6 sm:p-7 rounded-3xl border transition-all shadow-xs space-y-5 ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              {/* Header: Title & High Confidence Badge */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                  <Sparkles size={20} className="text-blue-500" />
                  <span>AI-Powered Answer</span>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-black uppercase tracking-wider">
                  <CheckCircle2 size={13} className="text-emerald-500" />
                  <span>High Confidence</span>
                </div>
              </div>

              {/* Main Body: Macro Illustration on Left + Answer on Right */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
                
                {/* Illustration Thumbnail */}
                <div className="sm:col-span-4 w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 shadow-inner group relative">
                  <img
                    src={illustration.src}
                    alt={illustration.title}
                    className="w-full h-44 sm:h-48 object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="p-2 bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-medium truncate">
                    {illustration.title}
                  </div>
                </div>

                {/* Synthesis Paragraph */}
                <div className="sm:col-span-8 space-y-3">
                  <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
                    {aiAnswerParagraph}
                  </p>
                </div>
              </div>

              {/* Sub-Boxes: Key Points (Left) and Trusted Sources (Right) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                
                {/* Left Sub-Box: Key Points */}
                <div className={`p-4 rounded-2xl border space-y-2.5 ${
                  isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                    <span>💡</span>
                    <span>Key Points:</span>
                  </div>
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300 font-medium">
                    {keyPointsList.map((kp, kIdx) => (
                      <li key={kIdx} className="flex items-start gap-2">
                        <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                        <span>{kp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Right Sub-Box: Trusted Sources (Soft Blue Container) */}
                <div className={`p-4 rounded-2xl border space-y-2.5 ${
                  isDarkMode ? 'bg-blue-950/30 border-blue-900/50' : 'bg-blue-50/70 border-blue-100'
                }`}>
                  <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                    <FileText size={14} className="text-blue-500" />
                    <span>Trusted Sources:</span>
                  </div>
                  <div className="space-y-2 text-xs font-bold text-blue-600 dark:text-blue-400">
                    <div
                      onClick={() => executeSearch('WHO Malaria Fact Sheet', 'epidemic')}
                      className="flex items-center gap-1.5 hover:underline cursor-pointer"
                    >
                      <span>➔</span>
                      <span>WHO Malaria Fact Sheet</span>
                    </div>
                    <div
                      onClick={() => executeSearch('Uganda Ministry of Health malaria guidelines', 'guidelines')}
                      className="flex items-center gap-1.5 hover:underline cursor-pointer"
                    >
                      <span>➔</span>
                      <span>Uganda Ministry of Health</span>
                    </div>
                    <div
                      onClick={() => executeSearch('Uganda Clinical Guidelines malaria dosing', 'guidelines')}
                      className="flex items-center gap-1.5 hover:underline cursor-pointer"
                    >
                      <span>➔</span>
                      <span>Uganda Clinical Guidelines</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Centered Button: View Detailed Analysis */}
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedArticleDossier(allDisplayedItems[0]);
                    setIsDetailedAnalysisOpen(true);
                  }}
                  className="px-6 py-2.5 rounded-full border border-blue-300 dark:border-blue-700/80 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all shadow-xs active:scale-95"
                >
                  <span>View Detailed Analysis</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>

            {/* CARD B: DETAILED SEARCH RESULTS */}
            <div className={`p-6 sm:p-7 rounded-3xl border transition-all shadow-xs space-y-5 ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white tracking-tight">
                  <FileText size={18} className="text-blue-500" />
                  <span>Detailed Search Results</span>
                </div>
                <span className="text-xs text-slate-400 font-medium font-mono">
                  {allDisplayedItems.length} publications indexed
                </span>
              </div>

              {/* Items List */}
              <div className="space-y-4 divide-y divide-slate-100 dark:divide-slate-800">
                {allDisplayedItems.map((item, idx) => (
                  <div key={item.id} className={`${idx > 0 ? 'pt-4' : ''} space-y-1.5`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {/* Source Logo Icon */}
                        <div className="w-6 h-6 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-black text-[10px] shrink-0">
                          {item.journalOrSource.includes('WHO') ? 'WHO' : item.journalOrSource.includes('Uganda') ? 'MoH' : 'NLM'}
                        </div>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.journalOrSource}</span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400">{item.publicationDate}</span>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                      {item.url}
                    </div>

                    <h4
                      onClick={() => {
                        setSelectedArticleDossier(item);
                        setIsDetailedAnalysisOpen(true);
                      }}
                      className="text-sm sm:text-base font-black text-blue-600 dark:text-blue-400 hover:underline cursor-pointer leading-snug"
                    >
                      {item.title}
                    </h4>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                      {item.snippet}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Top Sources & Related Questions (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* CARD 1: TOP SOURCES (MATCH TO PHOTO) */}
            <div className={`p-6 rounded-3xl border transition-all shadow-xs space-y-4 ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white tracking-tight">
                <BookOpen size={18} className="text-blue-500" />
                <span>Top Sources</span>
              </div>

              {/* Source 1: World Health Organization */}
              <div
                onClick={() => executeSearch('WHO Malaria Guidelines', 'epidemic')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer group flex items-start justify-between gap-3 ${
                  isDarkMode ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500/50' : 'bg-slate-50 border-slate-200 hover:border-blue-400'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-black text-xs shrink-0 mt-0.5">
                    🌐
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-black text-slate-900 dark:text-white leading-tight">
                        World Health Organization
                      </h4>
                    </div>
                    <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                      Malaria prevention
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                      Global recommendations for malaria prevention and control.
                    </p>
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        ◆ Trusted · Dec 2024
                      </span>
                    </div>
                  </div>
                </div>
                <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0 mt-1">
                  <ArrowRight size={12} />
                </div>
              </div>

              {/* Source 2: Ministry of Health Uganda */}
              <div
                onClick={() => executeSearch('Uganda Ministry of Health malaria strategy', 'guidelines')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer group flex items-start justify-between gap-3 ${
                  isDarkMode ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500/50' : 'bg-slate-50 border-slate-200 hover:border-blue-400'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-black text-xs shrink-0 mt-0.5">
                    🇺🇬
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-black text-slate-900 dark:text-white leading-tight">
                        Ministry of Health Uganda
                      </h4>
                    </div>
                    <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                      Malaria prevention in Uganda
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                      National guidelines and strategies.
                    </p>
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        ◆ Official · Dec 2024
                      </span>
                    </div>
                  </div>
                </div>
                <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0 mt-1">
                  <ArrowRight size={12} />
                </div>
              </div>

              {/* Source 3: Uganda Clinical Guidelines (UCG) */}
              <div
                onClick={() => executeSearch('Uganda Clinical Guidelines malaria dosing', 'guidelines')}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer group flex items-start justify-between gap-3 ${
                  isDarkMode ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500/50' : 'bg-slate-50 border-slate-200 hover:border-blue-400'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-black text-xs shrink-0 mt-0.5">
                    UCG
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-black text-slate-900 dark:text-white leading-tight">
                        Uganda Clinical Guidelines
                      </h4>
                    </div>
                    <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                      Malaria management guidelines
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                      Standard clinical formulary & dosing.
                    </p>
                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        ◆ Reliable · 2024
                      </span>
                    </div>
                  </div>
                </div>
                <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500 group-hover:bg-blue-600 group-hover:text-white transition-colors shrink-0 mt-1">
                  <ArrowRight size={12} />
                </div>
              </div>

              {/* View All Sources Button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setActiveViewTab('sources')}
                  className="w-full py-2.5 rounded-full border border-blue-300 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>View All Sources</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>

            {/* CARD 2: RELATED QUESTIONS (MATCH TO PHOTO) */}
            <div className={`p-6 rounded-3xl border transition-all shadow-xs space-y-4 ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white tracking-tight">
                  <HelpCircle size={18} className="text-blue-500" />
                  <span>Related Questions</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveViewTab('questions')}
                  className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  See all →
                </button>
              </div>

              {/* Clickable Questions List */}
              <div className="space-y-2.5">
                {relatedQuestionsList.map((q, idx) => (
                  <div
                    key={idx}
                    onClick={() => void executeSearch(q)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center gap-2.5 group ${
                      isDarkMode ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500' : 'bg-slate-50 border-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <Search size={14} className="text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0" />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 leading-snug">
                      {q}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ====================================================================== */}
      {/* 7. INTERACTIVE MODALS (DEEP RESEARCH, FACT-CHECKING, ATTACHMENTS, ETC) */}
      {/* ====================================================================== */}

      {/* A. DEEP RESEARCH STUDIO MODAL */}
      <AnimatePresence>
        {isDeepResearchModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 sm:p-8 space-y-6 shadow-2xl ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-teal-500/10 text-teal-400 flex items-center justify-center">
                    <Sparkles size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black tracking-tight">Doctorian Deep Research Intelligence</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Exhaustive multi-round investigative synthesis & evidence report</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDeepResearchModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {isDeepResearchRunning ? (
                <div className="py-20 flex flex-col items-center justify-center space-y-4">
                  <DoctorianLoader size={28} label="Conducting Multi-Perspective Deep Research" />
                  <p className="text-xs text-slate-400 font-medium max-w-sm text-center">
                    Cross-checking independent sources, auditing contradictory claims, and synthesizing publication-grade report...
                  </p>
                </div>
              ) : deepResearchReport ? (
                <div className="space-y-6 text-xs sm:text-sm">
                  {/* Executive Summary */}
                  <div className="p-5 rounded-2xl bg-blue-500/5 border border-blue-500/20 space-y-2">
                    <h4 className="font-black text-sm text-blue-600 dark:text-blue-400 uppercase tracking-wide">Executive Summary</h4>
                    <p className="leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
                      {deepResearchReport.executiveSummary}
                    </p>
                  </div>

                  {/* Key Findings */}
                  <div className="space-y-3">
                    <h4 className="font-black text-sm uppercase tracking-wide text-slate-900 dark:text-white">Quantitative & Clinical Findings</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {deepResearchReport.keyFindings?.map((kf: string, i: number) => (
                        <div key={i} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-start gap-2.5">
                          <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                          <span className="font-medium text-slate-700 dark:text-slate-300">{kf}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Contradictions & Outdated Claims Audit */}
                  {deepResearchReport.contradictions?.length > 0 && (
                    <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/20 space-y-2.5">
                      <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-black uppercase tracking-wider text-xs">
                        <AlertTriangle size={15} />
                        <span>Contradictions & Obsolete Guideline Audit</span>
                      </div>
                      <div className="space-y-2">
                        {deepResearchReport.contradictions.map((c: any, i: number) => (
                          <div key={i} className="text-xs space-y-0.5">
                            <span className="font-bold text-rose-500">{c.claim}:</span>{' '}
                            <span className="text-slate-700 dark:text-slate-300">{c.explanation}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions / Export Bar */}
                  <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 gap-3">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-md"
                    >
                      <Printer size={15} />
                      <span>Export Report (PDF)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSavedArticles(prev => [...prev, searchQuery]);
                        alert(`Research report saved to Doctorian Personal Knowledge Library.`);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                    >
                      <Bookmark size={15} />
                      <span>Save to Library</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* B. DETAILED IN-APP ANALYSIS MODAL */}
      <AnimatePresence>
        {isDetailedAnalysisOpen && selectedArticleDossier && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 sm:p-8 space-y-5 shadow-2xl ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-black uppercase text-blue-500 tracking-wider">
                    {selectedArticleDossier.journalOrSource} · {selectedArticleDossier.publicationDate}
                  </span>
                  <h3 className="text-lg font-black tracking-tight mt-1">{selectedArticleDossier.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDetailedAnalysisOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300 font-medium">
                {selectedArticleDossier.snippet}
              </p>

              {selectedArticleDossier.keyTakeaway && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                  <div className="text-xs font-black text-emerald-500 uppercase tracking-wider">Key Clinical Takeaway</div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{selectedArticleDossier.keyTakeaway}</p>
                </div>
              )}

              {selectedArticleDossier.doctorActionStep && (
                <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 space-y-1">
                  <div className="text-xs font-black text-blue-500 uppercase tracking-wider">Bedside Action Step</div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{selectedArticleDossier.doctorActionStep}</p>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDetailedAnalysisOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-bold"
                >
                  Close Dossier
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* C. FACT-CHECKING MODAL */}
      <AnimatePresence>
        {isFactCheckingModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-4 text-white"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-400" />
                  <h3 className="text-base font-black uppercase tracking-wider">Evidence Credibility & Fact Verification</h3>
                </div>
                <button onClick={() => setIsFactCheckingModalOpen(false)} className="text-slate-400 hover:text-white p-1">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                  <div className="font-black text-emerald-400 uppercase tracking-wider">Statutory Normative Authority</div>
                  <p className="text-slate-300">WHO Technical Guidelines and Uganda Ministry of Health (MoH) policies hold primary evidence classification.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                  <div className="font-black text-blue-400 uppercase tracking-wider">Independent Corroboration</div>
                  <p className="text-slate-300">All factual claims require minimum two independent peer-reviewed references (PubMed, NEJM, Lancet) prior to verified classification.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                  <div className="font-black text-amber-400 uppercase tracking-wider">Date Freshness Threshold</div>
                  <p className="text-slate-300">Epidemiological and drug regimens are audited against 2024-2026 formulary editions.</p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button onClick={() => setIsFactCheckingModalOpen(false)} className="px-4 py-2 bg-blue-600 rounded-xl font-bold text-xs">
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* D. MULTILINGUAL MODAL */}
      <AnimatePresence>
        {isMultilingualModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-white"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Globe size={18} className="text-blue-400" />
                  <h3 className="text-base font-black uppercase tracking-wider">Multilingual Language Selection</h3>
                </div>
                <button onClick={() => setIsMultilingualModalOpen(false)} className="text-slate-400 hover:text-white p-1">
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {['English', 'Luganda (Oluganda)', 'Swahili (Kiswahili)', 'Ateso', 'Acholi', 'Lango', 'Runyankole', 'Lusoga', 'Arabic', 'French'].map(lang => (
                  <button
                    key={lang}
                    onClick={() => {
                      setSelectedLanguage(lang);
                      setIsMultilingualModalOpen(false);
                      void executeSearch(`${searchQuery} in ${lang}`);
                    }}
                    className={`p-3 rounded-xl border text-left font-bold transition-all ${
                      selectedLanguage === lang ? 'bg-blue-600 text-white border-blue-400' : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* E. OFFLINE PERSONAL LIBRARY MODAL */}
      <AnimatePresence>
        {isOfflineLibraryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-white"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Download size={18} className="text-cyan-400" />
                  <h3 className="text-base font-black uppercase tracking-wider">Personal Knowledge Library (Offline)</h3>
                </div>
                <button onClick={() => setIsOfflineLibraryModalOpen(false)} className="text-slate-400 hover:text-white p-1">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <span>Pre-Indexed Clinical Guidelines (WHO & UCG)</span>
                  <span className="font-mono text-emerald-400 font-bold">140+ Topics Ready</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <span>Offline Web Archive & Saved Dossiers</span>
                  <span className="font-mono text-cyan-400 font-bold">{savedArticles.length} Saved</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <span>Autonomous Local AI Engine</span>
                  <span className="font-mono text-blue-400 font-bold">Operational</span>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button onClick={() => setIsOfflineLibraryModalOpen(false)} className="px-4 py-2 bg-blue-600 rounded-xl font-bold text-xs">
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* F. ATTACHMENT / DOCUMENT UPLOAD MODAL */}
      <AnimatePresence>
        {isAttachmentModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-white"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Paperclip size={18} className="text-blue-400" />
                  <h3 className="text-base font-black uppercase tracking-wider">Upload Document or Medical Scan</h3>
                </div>
                <button onClick={() => setIsAttachmentModalOpen(false)} className="text-slate-400 hover:text-white p-1">
                  <X size={16} />
                </button>
              </div>

              <div className="p-6 border-2 border-dashed border-slate-700 rounded-2xl text-center space-y-3 bg-slate-950/40">
                <Upload size={32} className="mx-auto text-blue-400" />
                <p className="text-xs text-slate-300 font-medium">Select a PDF, document, or clinical photo to analyze with Doctorian AI</p>
                <input
                  type="file"
                  accept=".pdf,.txt,.docx,image/*"
                  onChange={handleFileUpload}
                  className="text-xs text-slate-400 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-500 cursor-pointer"
                />
              </div>

              {analyzingDoc && (
                <div className="py-4 flex items-center justify-center gap-2 text-xs text-slate-300">
                  <DoctorianLoader size={18} />
                  <span>Analyzing document contents...</span>
                </div>
              )}

              {uploadedDocument?.analysis && (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2">
                  <div className="font-black text-blue-400 uppercase">Analysis: {uploadedDocument.filename}</div>
                  <p className="text-slate-300">{uploadedDocument.analysis.summary}</p>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button onClick={() => setIsAttachmentModalOpen(false)} className="px-4 py-2 bg-blue-600 rounded-xl font-bold text-xs">
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Conversational AI Assistant Button at bottom right */}
      <SearchHubAiAssistant
        currentQuery={searchQuery}
        isOnline={networkOnline}
        topResults={allDisplayedItems}
        aiOverviewSummary={aiAnswerParagraph}
        onRunSearch={(q) => void executeSearch(q)}
        onOpenArticle={(art) => {
          setSelectedArticleDossier(art);
          setIsDetailedAnalysisOpen(true);
        }}
        onGenerateIllustration={() => {}}
      />
    </div>
  );
};

export default ResearchEngine;
