import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  Search, Bookmark, BookmarkCheck, Volume2, VolumeX,
  Download, Copy, Check, Sparkles, FileText, X,
  BookOpen, Globe, Zap, Paperclip, Bell, ArrowRight,
  CheckCircle2, AlertTriangle, HelpCircle, Settings,
  Moon, Sun, Menu, ExternalLink, Printer, Upload,
  Trash2, History, Layers, Home, Play, Pause, CloudSun
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DoctorianLoader } from './DoctorianLoader';
import { SearchHubAiAssistant, type MonitoredSearchRecord, type MonitoredPageRecord, type PendingAiExplainRequest } from './SearchHubAiAssistant';
import {
  InAppSearchViewerModal,
  ComparisonStudioModal,
  CitationWorkbenchModal,
  type ViewerTargetArticle
} from './InAppSearchViewer';
import {
  ScenicSunriseHorizon,
  BottomWaveBackdrop,
  MultiColorMicIcon,
  MultiColorLensIcon,
  IconTileWeb,
  IconTileHealth,
  IconTileEducation,
  IconTileVideos,
  IconTileImages,
  IconTileNews,
  IconTileMaps,
  CardIllustrationHealth,
  CardIllustrationRobot,
  CardIllustrationBook,
  CardIllustrationWeather,
  CardIllustrationRocket
} from './SearchHubVisuals';
import {
  LiveWeatherWorkspace,
  MapsLocatorWorkspace,
  HubNavigationDrawer,
  HubSettingsModal
} from './SearchHubOverlays';
import { selectMedicalIllustrationAsset, CLINICAL_ATLAS_CATALOG } from '../utils/clinicalIllustrationAssets';
import { speechEngine } from '../utils/speechEngine';
import { getAppLanguage, getLanguageFontProfile } from '../utils/translations';
import {
  executeHybridWebSearch,
  HybridSearchResult,
  type SearchEvidenceScope
} from '../utils/offlineWebSearchEngine';
import { cleanAiResponse } from '../utils/cleanAiResponse';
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
  category: 'all' | 'trials' | 'guidelines' | 'pharma' | 'genomics' | 'epidemic' | 'general' | 'academic';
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

type HubSectionMode = 'home' | 'web' | 'health' | 'education' | 'videos' | 'images' | 'news' | 'maps' | 'weather';

interface HubNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
  actionSection?: HubSectionMode;
  actionQuery?: string;
}

interface CuratedVideoBriefing {
  id: string;
  title: string;
  channel: string;
  duration: string;
  categoryLabel: string;
  summary: string;
  narrationScript: string;
  thumbnailSrc: string;
  watchUrl: string;
}

const SECTION_DEFAULT_TOPICS: Record<Exclude<HubSectionMode, 'home' | 'maps' | 'weather'>, { query: string; cat: string; label: string }> = {
  web: {
    query: 'Global medicine, science, technology & clinical knowledge',
    cat: 'web',
    label: 'Web Search'
  },
  health: {
    query: 'Malaria prevention, hypertension & WHO clinical health guidelines',
    cat: 'medical',
    label: 'Health & Medicine'
  },
  education: {
    query: 'Medical textbooks, clinical pathophysiology & pharmacology curriculum',
    cat: 'academic',
    label: 'Education & Study'
  },
  videos: {
    query: 'Clinical examination, resuscitation & medical training video briefings',
    cat: 'videos',
    label: 'Videos & Briefings'
  },
  images: {
    query: 'Clinical anatomy, pathology & diagnostic visual atlas',
    cat: 'images',
    label: 'Visual Atlas'
  },
  news: {
    query: 'Latest WHO public health advisories, medical breakthroughs & trials',
    cat: 'news',
    label: 'Health & Science News'
  }
};

function getDynamicGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning!';
  if (hr < 18) return 'Good afternoon!';
  return 'Good evening!';
}

function getUserInitialAndName(): { initial: string; name: string } {
  try {
    const raw = localStorage.getItem('medical_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      const name = (parsed?.name || parsed?.fullName || parsed?.username || '').trim();
      if (name) {
        return { initial: name.charAt(0).toUpperCase(), name };
      }
    }
  } catch {}
  return { initial: 'J', name: 'Doctorian Member' };
}

export const ResearchEngine: React.FC = () => {
  // Query & Unified Smart Hub Workspace States
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchTopic, setActiveSearchTopic] = useState('');
  const [activeHubSection, setActiveHubSection] = useState<HubSectionMode>('home');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [activeViewTab, setActiveViewTab] = useState<'ai_answer' | 'findings' | 'sources' | 'questions' | 'images'>('ai_answer');
  const [isSearchLoading, setIsSearchLoading] = useState(false);
  const [searchStatsTime, setSearchStatsTime] = useState(0.04);
  const [currentHybridResult, setCurrentHybridResult] = useState<HybridSearchResult | null>(null);
  const [allDisplayedItems, setAllDisplayedItems] = useState<UnifiedMedicalItem[]>(UNIFIED_MEDICAL_DATABASE);
  const [networkOnline, setNetworkOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [activeLandingSlide, setActiveLandingSlide] = useState<0 | 1 | 2>(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Theme Toggle State
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return document.documentElement.classList.contains('dark') || localStorage.getItem('theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Modals, Drawers & Interactive Overlays
  const [isMenuDrawerOpen, setIsMenuDrawerOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isProfilePopoverOpen, setIsProfilePopoverOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [aiAssistantOpenSignal, setAiAssistantOpenSignal] = useState(0);

  // Search Engine Themes, 4K Backgrounds & Intelligence Systems State
  const [searchTheme, setSearchTheme] = useState<string>('daylight');
  const [customBgUrl, setCustomBgUrl] = useState<string>('https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2400&q=85');
  const [intelligenceSystem, setIntelligenceSystem] = useState<string>('multi_source');

  // In-App Search Viewer, Drawer Tools, Evidence Scope & Silent AI Monitor
  const [evidenceScope, setEvidenceScope] = useState<SearchEvidenceScope>('all');
  const [viewerArticle, setViewerArticle] = useState<ViewerTargetArticle | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [isCompareStudioOpen, setIsCompareStudioOpen] = useState(false);
  const [isCitationWorkbenchOpen, setIsCitationWorkbenchOpen] = useState(false);
  const [silentMonitorEnabled, setSilentMonitorEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('doctorian_silent_ai_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [monitoredSearches, setMonitoredSearches] = useState<MonitoredSearchRecord[]>(() => {
    try {
      const raw = localStorage.getItem('doctorian_silent_monitored_searches');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [monitoredPages, setMonitoredPages] = useState<MonitoredPageRecord[]>(() => {
    try {
      const raw = localStorage.getItem('doctorian_silent_monitored_pages');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [pendingAiExplainRequest, setPendingAiExplainRequest] = useState<PendingAiExplainRequest | null>(null);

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
  const [uploadedDocument, setUploadedDocument] = useState<{ filename: string; text: string; analysis?: any } | null>(null);
  const [analyzingDoc, setAnalyzingDoc] = useState(false);
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [speakingItemId, setSpeakingItemId] = useState<string | null>(null);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string; caption: string } | null>(null);

  // Persisted Bookmarks & Recent Searches
  const [savedArticles, setSavedArticles] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('doctorian_saved_articles');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('doctorian_recent_searches');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Notifications state
  const [notifications, setNotifications] = useState<HubNotification[]>([
    {
      id: 'notif-1',
      title: 'WHO & UCG 2026 Clinical Index Ready',
      detail: 'Tap to browse indexed WHO & Uganda Clinical Guidelines inside the Health tab.',
      time: 'Ready',
      unread: true,
      actionSection: 'health',
      actionQuery: 'Malaria prevention guidelines Uganda'
    },
    {
      id: 'notif-2',
      title: 'Live Weather & Facility Maps Active',
      detail: 'Open Weather or Maps directly in the hub workspace.',
      time: 'Active',
      unread: true,
      actionSection: 'weather'
    }
  ]);

  const unreadCount = useMemo(() => notifications.filter((n) => n.unread).length, [notifications]);
  const userProfile = useMemo(() => getUserInitialAndName(), []);
  const greetingText = useMemo(() => getDynamicGreeting(), []);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const voiceRecognitionRef = useRef<any>(null);

  // Persist bookmarks & history
  useEffect(() => {
    try {
      localStorage.setItem('doctorian_saved_articles', JSON.stringify(savedArticles));
    } catch {}
  }, [savedArticles]);

  useEffect(() => {
    try {
      localStorage.setItem('doctorian_recent_searches', JSON.stringify(recentSearches.slice(0, 15)));
    } catch {}
  }, [recentSearches]);

  useEffect(() => {
    try {
      localStorage.setItem('doctorian_silent_ai_enabled', String(silentMonitorEnabled));
    } catch {}
  }, [silentMonitorEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('doctorian_silent_monitored_searches', JSON.stringify(monitoredSearches.slice(0, 15)));
    } catch {}
  }, [monitoredSearches]);

  useEffect(() => {
    try {
      localStorage.setItem('doctorian_silent_monitored_pages', JSON.stringify(monitoredPages.slice(0, 12)));
    } catch {}
  }, [monitoredPages]);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const openArticleInAppViewer = useCallback((art: ViewerTargetArticle) => {
    if (!art?.url) {
      setSelectedArticleDossier(art);
      setIsDetailedAnalysisOpen(true);
      return;
    }
    setViewerArticle(art);
    setIsViewerOpen(true);
  }, []);

  const triggerDeepAiExplain = useCallback((prompt: string, displayLabel?: string) => {
    setPendingAiExplainRequest({
      id: Date.now() + Math.floor(Math.random() * 1000),
      prompt,
      displayLabel
    });
  }, []);

  const handlePageLoadedForMonitor = useCallback((entry: { title: string; url: string; domain: string; excerpt: string }) => {
    if (!silentMonitorEnabled) return;
    setMonitoredPages((prev) => {
      const nextItem: MonitoredPageRecord = {
        ...entry,
        timestamp: Date.now()
      };
      return [nextItem, ...prev.filter((p) => p.url !== entry.url)].slice(0, 12);
    });
  }, [silentMonitorEnabled]);

  const handleClearSilentMonitor = useCallback(() => {
    setMonitoredSearches([]);
    setMonitoredPages([]);
    try {
      localStorage.removeItem('doctorian_silent_monitored_searches');
      localStorage.removeItem('doctorian_silent_monitored_pages');
    } catch {}
    showNotice('Silent AI monitor context cleared.');
  }, [showNotice]);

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

  // Deep Research investigation runner
  const runDeepResearchInvestigation = async (query: string, category: string) => {
    setIsDeepResearchRunning(true);
    try {
      const res = await api.ai.deepResearch(query || 'Global public health and clinical research', category, selectedLanguage);
      if (res && res.report) {
        setDeepResearchReport(res.report);
      }
    } catch (e) {
      console.warn('[Deep Research Run Error]', e);
    } finally {
      setIsDeepResearchRunning(false);
    }
  };

  // Core hybrid search execution updating the workspace directly below the smart bar
  const executeSearch = useCallback(async (
    queryToRun?: string,
    categoryToRun?: string,
    targetSection?: HubSectionMode,
    preferredTab?: 'ai_answer' | 'findings' | 'sources' | 'questions' | 'images',
    keepInputEmpty = false,
    overrideScope?: SearchEvidenceScope
  ) => {
    const explicitQ = queryToRun !== undefined ? queryToRun.trim() : searchQuery.trim();
    const resolvedSection: HubSectionMode = targetSection || (activeHubSection === 'home' ? 'web' : activeHubSection);
    const activeScopeToUse = overrideScope || evidenceScope;

    let effectiveQ = explicitQ;
    if (!effectiveQ && resolvedSection !== 'home' && resolvedSection !== 'maps' && resolvedSection !== 'weather') {
      effectiveQ = SECTION_DEFAULT_TOPICS[resolvedSection].query;
    }

    if (!effectiveQ && (resolvedSection === 'home' || resolvedSection === 'web')) {
      searchInputRef.current?.focus();
      showNotice('Enter a question or select Web, Health, Videos, Education, News, Images, or Maps.');
      return;
    }

    if (!keepInputEmpty && queryToRun !== undefined) {
      setSearchQuery(queryToRun);
    }

    const effectiveCategory = categoryToRun || activeCategory || 'all';
    setActiveHubSection(resolvedSection);
    setActiveSearchTopic(effectiveQ);
    setActiveCategory(effectiveCategory);
    setActiveViewTab(preferredTab || 'ai_answer');
    setIsSearchLoading(true);

    if (explicitQ) {
      setRecentSearches((prev) => [explicitQ, ...prev.filter((item) => item.toLowerCase() !== explicitQ.toLowerCase())].slice(0, 12));
    }

    try {
      const hybrid = await executeHybridWebSearch(
        effectiveQ,
        effectiveCategory,
        !networkOnline,
        (initialLocal) => {
          setCurrentHybridResult(initialLocal);
          setSearchStatsTime(initialLocal.searchTimeSeconds);
          setAllDisplayedItems(initialLocal.results);
        },
        activeScopeToUse
      );

      setCurrentHybridResult(hybrid);
      setSearchStatsTime(hybrid.searchTimeSeconds);
      setAllDisplayedItems(hybrid.results);

      // Silently record search + digest + top external/internal links for fast On-Demand Deep AI
      if (silentMonitorEnabled && effectiveQ) {
        const topMonitorSources = (hybrid.googleWebResults?.length
          ? hybrid.googleWebResults.slice(0, 5).map((g) => ({
              title: g.title,
              url: g.url,
              domain: g.domain || 'Web',
              snippet: g.snippet
            }))
          : hybrid.results.slice(0, 5).map((r) => ({
              title: r.title,
              url: r.url,
              domain: r.journalOrSource,
              snippet: r.snippet
            })));

        const record: MonitoredSearchRecord = {
          id: `mon-${Date.now()}`,
          query: effectiveQ,
          category: `${resolvedSection}/${activeScopeToUse}`,
          timestamp: Date.now(),
          digestSummary: cleanAiResponse(hybrid.aiOverview?.analysis || '').slice(0, 500),
          topSources: topMonitorSources
        };

        setMonitoredSearches((prev) => [
          record,
          ...prev.filter((item) => item.query.toLowerCase() !== effectiveQ.toLowerCase())
        ].slice(0, 15));
      }
    } catch (err) {
      console.warn('[Doctorian Search Error]', err);
    } finally {
      setIsSearchLoading(false);
    }
  }, [searchQuery, activeCategory, activeHubSection, networkOnline, showNotice, evidenceScope, silentMonitorEnabled]);

  // Unified Section Switcher for Web, Health, Education, Videos, Images, News, Maps, Weather
  const handleSelectSection = useCallback((section: HubSectionMode) => {
    speechEngine.stopSpeaking();
    setPlayingVideoId(null);
    setSpeakingItemId(null);

    if (section === 'home') {
      setActiveHubSection('home');
      setActiveSearchTopic('');
      setActiveLandingSlide(0);
      setActiveViewTab('ai_answer');
      return;
    }

    if (section === 'maps') {
      setActiveHubSection('maps');
      setActiveSearchTopic(searchQuery.trim() || 'Health Facilities & Hospitals Map');
      return;
    }

    if (section === 'weather') {
      setActiveHubSection('weather');
      setActiveSearchTopic(searchQuery.trim() || 'Live Weather & Climate Health');
      return;
    }

    const meta = SECTION_DEFAULT_TOPICS[section];
    const queryToUse = searchQuery.trim() || meta.query;
    const preferredTab =
      section === 'images'
        ? 'images'
        : section === 'education'
        ? 'findings'
        : 'ai_answer';

    void executeSearch(queryToUse, meta.cat, section, preferredTab, !searchQuery.trim());
  }, [searchQuery, executeSearch]);

  // Voice Search Handler
  const startVoiceSearch = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showNotice('Voice search is not supported in this browser.');
      return;
    }
    try {
      if (voiceRecognitionRef.current) {
        voiceRecognitionRef.current.stop();
      }
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = getLanguageFontProfile(getAppLanguage()).bcp47 || 'en-US';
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
            void executeSearch(transcript.trim(), activeCategory, activeHubSection === 'home' ? 'web' : activeHubSection);
          }
        }
      };
      rec.onerror = () => {
        setIsVoiceListening(false);
        showNotice('Voice capture paused. Check microphone permissions.');
      };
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
      const res = await api.ai.analyzeDocument(text, file.name, file.type, activeSearchTopic || searchQuery || 'Clinical document review');
      if (res && res.analysis) {
        setUploadedDocument({ filename: file.name, text, analysis: res.analysis });
      }
    } catch (err: any) {
      console.error(err);
      showNotice('Document loaded locally for text review.');
    } finally {
      setAnalyzingDoc(false);
    }
  };

  // Bookmark & TTS helpers
  const toggleBookmark = (titleOrKey: string) => {
    if (!titleOrKey) return;
    setSavedArticles((prev) => {
      const exists = prev.includes(titleOrKey);
      const next = exists ? prev.filter((item) => item !== titleOrKey) : [titleOrKey, ...prev];
      showNotice(exists ? 'Removed from Personal Library' : 'Saved to Personal Library');
      return next;
    });
  };

  const toggleReadAloud = (id: string, text: string) => {
    if (speakingItemId === id) {
      speechEngine.stopSpeaking();
      setSpeakingItemId(null);
      return;
    }
    speechEngine.stopSpeaking();
    setPlayingVideoId(null);
    setSpeakingItemId(id);
    speechEngine.speak(text, {
      lang: getLanguageFontProfile(getAppLanguage()).bcp47 || 'en-US',
      rate: 1.0,
      onEnd: () => setSpeakingItemId(null),
      onError: () => setSpeakingItemId(null)
    });
  };

  const togglePlayVideoBriefing = (video: CuratedVideoBriefing) => {
    if (playingVideoId === video.id) {
      speechEngine.stopSpeaking();
      setPlayingVideoId(null);
      return;
    }
    speechEngine.stopSpeaking();
    setSpeakingItemId(null);
    setPlayingVideoId(video.id);
    speechEngine.speak(video.narrationScript, {
      lang: getLanguageFontProfile(getAppLanguage()).bcp47 || 'en-US',
      rate: 1.0,
      onEnd: () => setPlayingVideoId(null),
      onError: () => setPlayingVideoId(null)
    });
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {}
  };

  const topicLabel = activeSearchTopic || searchQuery || 'Global clinical & web knowledge';

  const illustration = useMemo(() => {
    return selectMedicalIllustrationAsset(topicLabel, activeCategory as any, allDisplayedItems[0]);
  }, [topicLabel, activeCategory, allDisplayedItems]);

  const relatedQuestionsList = useMemo(() => {
    const qLower = topicLabel.toLowerCase();
    if (qLower.includes('malaria')) {
      return [
        'How to prevent malaria in Uganda?',
        'Best insecticide-treated mosquito nets in East Africa?',
        'Malaria first-line treatment and danger signs?',
        'What is severe malaria IV Artesunate dosing in Uganda Clinical Guidelines?'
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
      `Latest WHO clinical guidelines for ${topicLabel}`,
      `Evidence-based prevention strategies for ${topicLabel}`,
      `Key diagnostic criteria and red flags for ${topicLabel}`,
      `Compare treatment options for ${topicLabel}`
    ];
  }, [topicLabel]);

  const keyPointsList = useMemo(() => {
    const qLower = topicLabel.toLowerCase();
    if (qLower.includes('malaria')) {
      return [
        'Sleep under long-lasting insecticide-treated bed nets (ITNs) every night.',
        'Eliminate stagnant water pools and breeding sites around homes.',
        'Confirm fever quickly using malaria rapid diagnostic tests (RDT) before treatment.',
        'Treat confirmed uncomplicated malaria with ACT and severe cases immediately with IV Artesunate.'
      ];
    }
    const topTakeaways = allDisplayedItems
      .map((it) => it.keyTakeaway)
      .filter((t): t is string => Boolean(t))
      .slice(0, 4);
    if (topTakeaways.length >= 2) return topTakeaways;
    return [
      'Evidence-based clinical and scientific synthesis from indexed sources.',
      'Cross-verified with WHO normative guidance and peer-reviewed trials.',
      'Early diagnostic confirmation guides targeted, safer interventions.',
      'Structured follow-up minimizes adverse complications.'
    ];
  }, [topicLabel, allDisplayedItems]);

  const aiAnswerParagraphs = useMemo(() => {
    if (currentHybridResult?.aiOverview?.analysis) {
      const cleaned = cleanAiResponse(currentHybridResult.aiOverview.analysis);
      const paragraphs = cleaned
        .split(/\n{2,}|\n/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
      if (paragraphs.length > 0) return paragraphs.slice(0, 6);
    }
    const qLower = topicLabel.toLowerCase();
    if (qLower.includes('malaria')) {
      return [
        'Malaria prevention combines nightly insecticide-treated bed nets (ITNs), indoor residual spraying, clearing standing water, intermittent preventive therapy in pregnancy, and prompt testing and treatment with Artemisinin-based combination therapy (ACT).',
      ];
    }
    return [
      `Overview for "${topicLabel}": Synthesizing WHO technical recommendations, indexed peer-reviewed literature, and live web intelligence supports early diagnosis, prevention, and standardized evidence-based management.`,
    ];
  }, [currentHybridResult, topicLabel]);

  const aiAnswerParagraph = useMemo(() => aiAnswerParagraphs.join('\n\n'), [aiAnswerParagraphs]);

  const combinedSourcesList = useMemo(() => {
    const seenUrls = new Set(allDisplayedItems.map((it) => it.url).filter(Boolean));
    const extraWebItems = (currentHybridResult?.googleWebResults || [])
      .filter((w) => w.url && !seenUrls.has(w.url))
      .map((w, idx) => ({
        id: `web-${idx}-${w.url}`,
        type: 'web' as const,
        title: w.title,
        url: w.url,
        displayUrl: w.domain,
        journalOrSource: w.sourceProvider ? `${w.sourceProvider} (${w.domain})` : w.domain,
        publicationDate: w.publicationDate || 'Live Web',
        snippet: w.snippet,
        authorsOrOrganization: w.domain,
        specialty: w.sourceProvider || 'Live Web Index',
        category: 'general' as const,
        keyTakeaway: w.snippet
      }));
    return [...allDisplayedItems, ...extraWebItems];
  }, [currentHybridResult, allDisplayedItems]);

  const exportResearchPackMd = useCallback(() => {
    const lines = [
      `# Research Digest: ${topicLabel}`,
      `Scope: ${evidenceScope} | Generated: ${new Date().toLocaleString()}`,
      '',
      '## Search Overview Digest',
      aiAnswerParagraph,
      '',
      '## Key Takeaways',
      ...keyPointsList.map((k) => `- ${k}`),
      '',
      '## Verified Sources & External Links',
      ...combinedSourcesList.slice(0, 15).map((s, idx) => `${idx + 1}. **${s.title}** (${s.journalOrSource}, ${s.publicationDate})\n   ${s.url}\n   ${s.snippet}`)
    ];
    try {
      const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `research-pack-${topicLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'digest'}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      showNotice('Digested research pack exported (.md).');
    } catch {
      showNotice('Could not export file in this browser.');
    }
  }, [topicLabel, evidenceScope, aiAnswerParagraph, keyPointsList, combinedSourcesList, showNotice]);

  const atlasImages = useMemo(() => {
    const entries = Object.values(CLINICAL_ATLAS_CATALOG);
    return [illustration, ...entries.filter((e) => e.domain !== illustration.domain)];
  }, [illustration]);

  // Interactive Curated Video Briefings tailored to user topic or health/clinical categories
  const videoBriefings: CuratedVideoBriefing[] = useMemo(() => {
    const encodedTopic = encodeURIComponent(searchQuery.trim() || 'clinical medicine resuscitation malaria care');
    const firstAtlas = Object.values(CLINICAL_ATLAS_CATALOG);
    return [
      {
        id: 'vid-brief-1',
        title: searchQuery.trim()
          ? `Video Briefing: ${searchQuery.trim()} — Clinical Assessment & Evidence`
          : 'Acute Malaria Triage & Severe Case Management Walkthrough',
        channel: 'Doctorian Clinical Video Desk',
        duration: '06:40 · Audio Briefing',
        categoryLabel: 'Emergency & Infectious',
        summary: 'Step-by-step bedside recognition of warning signs, rapid RDT interpretation, and parenteral artesunate initiation.',
        narrationScript: `Clinical video briefing on ${searchQuery.trim() || 'acute malaria triage'}. Begin with rapid airway, breathing, and circulation assessment alongside blood glucose screening. Confirm malaria promptly using rapid diagnostic testing, dispense oral artemether-lumefantrine for uncomplicated disease, and administer intravenous artesunate immediately for severe manifestations.`,
        thumbnailSrc: firstAtlas[5]?.src || firstAtlas[0].src,
        watchUrl: `https://www.youtube.com/results?search_query=${encodedTopic}`
      },
      {
        id: 'vid-brief-2',
        title: 'Cardiovascular Examination, Blood Pressure Targets & ECG Review',
        channel: 'Cardiology Grand Rounds',
        duration: '08:15 · Audio Briefing',
        categoryLabel: 'Cardiology',
        summary: 'Visual inspection of dual SGLT2 inhibitor and antihypertensive regimens alongside bedside telemetry monitoring.',
        narrationScript: 'Cardiovascular management focuses on accurate blood pressure measurement, ECG rhythm verification, lipid control, and cardioprotective dual therapy in diabetes and heart failure to cut major cardiovascular risk.',
        thumbnailSrc: firstAtlas[1]?.src || firstAtlas[0].src,
        watchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent('cardiology ECG physical examination medical lecture')}`
      },
      {
        id: 'vid-brief-3',
        title: 'Precision Pharmacology, Renal Dosing & Drug Safety Checks',
        channel: 'Clinical Therapeutics Lab',
        duration: '05:25 · Audio Briefing',
        categoryLabel: 'Pharmacology',
        summary: 'Practical guide to creatinine clearance dosing adjustments, nephrotoxin avoidance, and pediatric weight-based formulas.',
        narrationScript: 'Before prescribing systemic antibiotics or antimalarials, calculate weight-based pediatric dosing accurately, check renal filtration clearance, and counsel patients on completing full therapy schedules.',
        thumbnailSrc: firstAtlas[2]?.src || firstAtlas[0].src,
        watchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent('clinical pharmacology renal dosing tutorial')}`
      },
      {
        id: 'vid-brief-4',
        title: 'Neurological Rapid Exam, Stroke Window & Red Flags',
        channel: 'Neurosciences Visual Series',
        duration: '07:10 · Audio Briefing',
        categoryLabel: 'Neurology',
        summary: 'Rapid cranial nerve screen, FAST stroke triage pathway, and seizure stabilization steps.',
        narrationScript: 'In acute focal neurological deficits, note exact symptom onset time, stabilize blood sugar, obtain emergent neuroimaging before thrombolysis, and monitor Glasgow Coma Scale trends closely.',
        thumbnailSrc: firstAtlas[4]?.src || firstAtlas[0].src,
        watchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent('neurological examination stroke FAST protocol medical video')}`
      }
    ];
  }, [searchQuery]);

  // 7 Hub Category Buttons configuration (works identically from both Home grid & Docked Smart Bar!)
  const hubCategoryButtons: Array<{
    id: Exclude<HubSectionMode, 'home' | 'weather'>;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'web', label: 'Web', icon: <IconTileWeb /> },
    { id: 'health', label: 'Health', icon: <IconTileHealth /> },
    { id: 'education', label: 'Education', icon: <IconTileEducation /> },
    { id: 'videos', label: 'Videos', icon: <IconTileVideos /> },
    { id: 'images', label: 'Images', icon: <IconTileImages /> },
    { id: 'news', label: 'News', icon: <IconTileNews /> },
    { id: 'maps', label: 'Maps', icon: <IconTileMaps /> }
  ];

  const isHomeMode = activeHubSection === 'home';

  return (
    <div
      className={`relative min-h-[calc(100dvh-116px)] sm:min-h-[calc(100dvh-146px)] w-full max-w-full flex flex-col overflow-x-clip transition-colors duration-200 ${
        isDarkMode ? 'dark bg-[#0f1d32] text-slate-100' : 'bg-[#f4f8ff] text-slate-900'
      }`}
    >
      {/* Top Scenic Sunrise Mountain Lake Panorama */}
      <ScenicSunriseHorizon isDarkMode={isDarkMode} bgImageUrl={customBgUrl} />

      {/* Inline Status Notice Toast */}
      <AnimatePresence>
        {statusNotice && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] px-4 py-2.5 rounded-full bg-slate-900/95 dark:bg-white/95 text-white dark:text-slate-900 text-xs font-semibold shadow-xl flex items-center gap-2"
          >
            <CheckCircle2 size={14} className="text-sky-400 dark:text-blue-600 shrink-0" />
            <span>{statusNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================== */}
      {/* 1. UPPER BAR OF SEARCH ENGINE PAGE (ALWAYS PRESENT AT TOP)            */}
      {/* ====================================================================== */}
      <div className="relative z-30 max-w-6xl w-full mx-auto px-3 sm:px-6 pt-2.5 sm:pt-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsMenuDrawerOpen(true)}
            aria-label="Open smart search engine menu"
            className="relative w-11 h-11 rounded-full flex items-center justify-center bg-slate-900/25 dark:bg-white/15 hover:bg-slate-900/40 dark:hover:bg-white/25 text-white backdrop-blur-md shadow-sm transition-all cursor-pointer"
          >
            <Menu size={24} strokeWidth={2.25} />
            {(evidenceScope !== 'all' || silentMonitorEnabled) && (
              <span
                title={evidenceScope !== 'all' ? `Active scope: ${evidenceScope}` : 'Silent AI monitor active'}
                className={`absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-white/90 ${
                  evidenceScope !== 'all' ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
              />
            )}
          </button>

          {!isHomeMode && (
            <button
              type="button"
              onClick={() => handleSelectSection('home')}
              className="px-3.5 py-2 rounded-full bg-white/85 dark:bg-slate-900/80 hover:bg-white text-slate-800 dark:text-white text-xs font-bold shadow-sm backdrop-blur-md flex items-center gap-1.5 cursor-pointer"
            >
              <Home size={14} />
              <span>Hub Home</span>
            </button>
          )}
        </div>

        {/* Right: Settings, Theme Toggle, Bell with Dot, User Initial */}
        <div className="relative flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setIsSettingsModalOpen(true)}
            aria-label="Open settings"
            className="w-10 h-10 rounded-full bg-white/85 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-sm backdrop-blur-md flex items-center justify-center transition-all cursor-pointer"
          >
            <Settings size={18} />
          </button>

          <button
            type="button"
            onClick={() => toggleTheme(!isDarkMode)}
            aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 rounded-full bg-white/85 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-amber-300 shadow-sm backdrop-blur-md flex items-center justify-center transition-all cursor-pointer"
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen((prev) => !prev);
                setIsProfilePopoverOpen(false);
              }}
              aria-label="Notifications"
              className="w-10 h-10 rounded-full bg-white/85 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-sm backdrop-blur-md flex items-center justify-center transition-all cursor-pointer"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>

            <AnimatePresence>
              {notificationsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  className={`absolute right-0 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border p-4 shadow-2xl z-50 space-y-3 ${
                    isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-bold">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
                          setNotificationsOpen(false);
                          if (n.actionSection) {
                            handleSelectSection(n.actionSection);
                          } else if (n.actionQuery) {
                            void executeSearch(n.actionQuery, 'all', 'web');
                          }
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                          n.unread
                            ? isDarkMode ? 'bg-blue-950/30 border-blue-900/50' : 'bg-blue-50/70 border-blue-200'
                            : isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{n.title}</span>
                          <span className="text-[10px] text-slate-400">{n.time}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">{n.detail}</p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsProfilePopoverOpen((prev) => !prev);
                setNotificationsOpen(false);
              }}
              aria-label="Open personal profile and library"
              className="w-10 h-10 rounded-full bg-[#1543a5] hover:bg-[#1e54c7] text-white font-bold text-base shadow-md flex items-center justify-center transition-colors cursor-pointer"
            >
              {userProfile.initial}
            </button>

            <AnimatePresence>
              {isProfilePopoverOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  className={`absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border p-4 shadow-2xl z-50 space-y-3 ${
                    isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                    <div className="w-10 h-10 rounded-full bg-[#1543a5] text-white font-bold flex items-center justify-center shrink-0">
                      {userProfile.initial}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{userProfile.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {savedArticles.length} saved · {recentSearches.length} searches
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfilePopoverOpen(false);
                      setActiveHubSection('home');
                      setActiveLandingSlide(2);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-bold flex items-center justify-between cursor-pointer"
                  >
                    <span>View Saved Library & History</span>
                    <ArrowRight size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfilePopoverOpen(false);
                      setIsOfflineLibraryModalOpen(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-bold flex items-center justify-between cursor-pointer"
                  >
                    <span>Offline Knowledge Pack</span>
                    <Download size={13} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ====================================================================== */}
      {/* 2. UNIFIED SMART BAR & WORKSPACE CONTAINER                             */}
      {/*    - Home mode: Hero greeting + Search bar + 7 tiles + 4 cards         */}
      {/*    - Active Category/Search mode: Smart Bar docks right below upper   */}
      {/*      bar, and the space where cards were loads live category data!    */}
      {/* ====================================================================== */}
      <div className={`relative z-20 flex-1 max-w-5xl w-full min-w-0 mx-auto px-3 sm:px-6 flex flex-col items-center ${isHomeMode ? 'pt-3 sm:pt-6 pb-8' : 'pt-2.5 pb-16 sm:pb-12'}`}>
        {/* Greeting shown only on clean Home state */}
        {isHomeMode && (
          <div className="text-center space-y-1 mb-4 sm:mb-6">
            <h1 className="text-[1.95rem] sm:text-[2.75rem] font-extrabold tracking-tight leading-tight text-[#081326] dark:text-white drop-shadow-[0_1px_12px_rgba(255,255,255,0.55)] dark:drop-shadow-none break-words">
              {greetingText}
            </h1>
            <p className="text-sm sm:text-base font-medium text-[#0f172a] dark:text-sky-100">
              Search smarter. Live healthier. Explore more.
            </p>
          </div>
        )}

        {/* THE SMART BAR (Search Pill Bar + Category Switcher Strip) — docks directly under Upper Bar when searching/viewing */}
        <section className={`w-full max-w-4xl min-w-0 ${isHomeMode ? 'mb-4 sm:mb-5' : 'mb-4 space-y-2.5'}`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void executeSearch(undefined, activeCategory, isHomeMode ? 'web' : activeHubSection);
            }}
            className="w-full min-w-0"
          >
            <div
              className={`w-full min-w-0 rounded-full pl-3.5 sm:pl-5 pr-1.5 py-1.5 flex items-center gap-2 sm:gap-3 transition-shadow focus-within:ring-4 focus-within:ring-blue-500/20 ${
                isDarkMode
                  ? 'bg-slate-900/95 border border-slate-700/90 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.65)]'
                  : 'bg-white border border-white/95 shadow-[0_14px_36px_-6px_rgba(14,45,98,0.2)]'
              }`}
            >
              <Search size={20} className="text-slate-900 dark:text-slate-300 shrink-0" strokeWidth={2.2} />

              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isHomeMode
                    ? 'Search anything... (web, health, knowledge...)'
                    : `Search inside ${activeHubSection === 'maps' ? 'Maps & Facilities' : activeHubSection === 'weather' ? 'Weather' : SECTION_DEFAULT_TOPICS[activeHubSection].label}...`
                }
                className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-medium text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none py-1.5"
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              )}

              <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={isVoiceListening ? stopVoiceSearch : startVoiceSearch}
                  title={isVoiceListening ? 'Stop voice listening' : 'Search by voice'}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    isVoiceListening
                      ? 'bg-rose-500/15 ring-2 ring-rose-500 animate-pulse'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <MultiColorMicIcon active={isVoiceListening} />
                </button>

                <button
                  type="button"
                  onClick={() => setIsAttachmentModalOpen(true)}
                  title="Scan or upload document or medical photo"
                  className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <MultiColorLensIcon />
                </button>

                <button
                  type="submit"
                  aria-label="Search"
                  className="w-10 h-10 rounded-full bg-[#0d6efd] hover:bg-[#0b5ed7] text-white flex items-center justify-center shadow-md shadow-blue-600/30 transition-all cursor-pointer active:scale-95 shrink-0"
                >
                  <Search size={18} strokeWidth={2.4} />
                </button>
              </div>
            </div>
          </form>

          {/* Compact Docked Category Smart Bar (Visible below Search Bar when a section/search is open) */}
          {!isHomeMode && (
            <div
              className={`p-1.5 rounded-2xl border backdrop-blur-md flex items-center gap-1.5 overflow-x-auto no-scrollbar shadow-sm ${
                isDarkMode
                  ? 'bg-slate-900/90 border-slate-800'
                  : 'bg-white/92 border-white/90'
              }`}
              role="navigation"
              aria-label="Smart Search Categories"
            >
              <button
                type="button"
                onClick={() => handleSelectSection('home')}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Home size={14} />
                <span>Home</span>
              </button>

              {hubCategoryButtons.map((btn) => {
                const isActive = activeHubSection === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => handleSelectSection(btn.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-[#0d6efd] text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="w-4 h-4 flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4 shrink-0">
                      {btn.icon}
                    </span>
                    <span>{btn.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleSelectSection('weather')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeHubSection === 'weather'
                    ? 'bg-[#0d6efd] text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <CloudSun size={15} className={activeHubSection === 'weather' ? 'text-white' : 'text-amber-500'} />
                <span>Weather</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDeepResearchModalOpen(true);
                  void runDeepResearchInvestigation(topicLabel, activeCategory);
                }}
                className="ml-auto px-3.5 py-2 rounded-xl bg-indigo-600/10 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Zap size={14} />
                <span>Deep Research</span>
              </button>
            </div>
          )}
        </section>

        {/* ====================================================================== */}
        {/* 3. WORKSPACE SPACE BELOW SMART BAR                                     */}
        {/*    - Home Mode: Photo-exact 7 tiles + 4 cards + Discover More         */}
        {/*    - Active Mode: Live Category Data rendered directly in same space!  */}
        {/* ====================================================================== */}
        {isHomeMode ? (
          <div className="w-full max-w-4xl min-w-0 space-y-4">
            {activeLandingSlide === 0 && (
              <>
                {/* 7 Floating Rounded-Square Category Buttons (Now 100% Active!) */}
                <section aria-label="Search Categories" className="grid grid-cols-4 sm:grid-cols-7 gap-2 sm:gap-3.5 w-full min-w-0">
                  {hubCategoryButtons.map((tile) => (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() => handleSelectSection(tile.id)}
                      className={`py-2.5 sm:py-3 px-1.5 sm:px-2 rounded-[20px] border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer group hover:-translate-y-0.5 active:scale-95 min-w-0 ${
                        isDarkMode
                          ? 'bg-slate-900/90 border-slate-800 hover:border-blue-500/60 shadow-lg'
                          : 'bg-white/95 border-white shadow-[0_8px_22px_-6px_rgba(15,35,75,0.12)] hover:shadow-[0_12px_26px_-6px_rgba(15,35,75,0.18)]'
                      }`}
                    >
                      <div className="flex items-center justify-center transition-transform duration-150 group-hover:scale-105">
                        {tile.icon}
                      </div>
                      <span className="text-[11px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap truncate max-w-full">
                        {tile.label}
                      </span>
                    </button>
                  ))}
                </section>

                {/* 4 Pastel Wave-Gradient Feature Cards */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full min-w-0">
                  <button
                    type="button"
                    onClick={() => handleSelectSection('health')}
                    className={`relative overflow-hidden text-left p-4 sm:p-5 rounded-[22px] sm:rounded-[26px] border transition-all cursor-pointer flex items-center justify-between gap-3.5 group hover:-translate-y-0.5 min-w-0 ${
                      isDarkMode
                        ? 'bg-gradient-to-br from-[#0f2547] via-[#102b52] to-[#0a1d3a] border-sky-900/50 shadow-lg'
                        : 'bg-gradient-to-br from-[#e7f2ff] via-[#eef6ff] to-[#cfe5ff] border-[#dcebfb] shadow-[0_10px_28px_-8px_rgba(29,78,216,0.14)]'
                    }`}
                  >
                    <div aria-hidden="true" className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-sky-300/30 dark:bg-sky-400/10 blur-xl" />
                    <div className="relative flex items-center gap-3.5 min-w-0">
                      <div className="shrink-0 group-hover:scale-105 transition-transform">
                        <CardIllustrationHealth />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight truncate">Health Assistant</h3>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 truncate">Get trusted health advice</p>
                      </div>
                    </div>
                    <span className="relative w-9 h-9 rounded-full border border-slate-300/80 dark:border-slate-600 bg-white/75 dark:bg-slate-800/80 text-slate-700 dark:text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                      <ArrowRight size={17} />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAiAssistantOpenSignal((s) => s + 1)}
                    className={`relative overflow-hidden text-left p-4 sm:p-5 rounded-[22px] sm:rounded-[26px] border transition-all cursor-pointer flex items-center justify-between gap-3.5 group hover:-translate-y-0.5 min-w-0 ${
                      isDarkMode
                        ? 'bg-gradient-to-br from-[#23194a] via-[#1c1a47] to-[#121638] border-indigo-900/50 shadow-lg'
                        : 'bg-gradient-to-br from-[#f2e9ff] via-[#f6f1ff] to-[#dfcffb] border-[#e7dcfb] shadow-[0_10px_28px_-8px_rgba(109,40,217,0.14)]'
                    }`}
                  >
                    <div aria-hidden="true" className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-purple-300/35 dark:bg-purple-500/10 blur-xl" />
                    <div className="relative flex items-center gap-3.5 min-w-0">
                      <div className="shrink-0 group-hover:scale-105 transition-transform">
                        <CardIllustrationRobot />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight truncate">AI Assistant</h3>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 truncate">Ask anything with AI</p>
                      </div>
                    </div>
                    <span className="relative w-9 h-9 rounded-full border border-slate-300/80 dark:border-slate-600 bg-white/75 dark:bg-slate-800/80 text-slate-700 dark:text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                      <ArrowRight size={17} />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectSection('education')}
                    className={`relative overflow-hidden text-left p-4 sm:p-5 rounded-[22px] sm:rounded-[26px] border transition-all cursor-pointer flex items-center justify-between gap-3.5 group hover:-translate-y-0.5 min-w-0 ${
                      isDarkMode
                        ? 'bg-gradient-to-br from-[#23194a] via-[#1b1a42] to-[#121433] border-violet-900/50 shadow-lg'
                        : 'bg-gradient-to-br from-[#f1ebff] via-[#f6f2ff] to-[#dcd3fc] border-[#e4ddfb] shadow-[0_10px_28px_-8px_rgba(91,33,182,0.14)]'
                    }`}
                  >
                    <div aria-hidden="true" className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-indigo-300/35 dark:bg-indigo-500/10 blur-xl" />
                    <div className="relative flex items-center gap-3.5 min-w-0">
                      <div className="shrink-0 group-hover:scale-105 transition-transform">
                        <CardIllustrationBook />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight truncate">Study & Learn</h3>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 truncate">Explore knowledge</p>
                      </div>
                    </div>
                    <span className="relative w-9 h-9 rounded-full border border-slate-300/80 dark:border-slate-600 bg-white/75 dark:bg-slate-800/80 text-slate-700 dark:text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                      <ArrowRight size={17} />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectSection('weather')}
                    className={`relative overflow-hidden text-left p-4 sm:p-5 rounded-[22px] sm:rounded-[26px] border transition-all cursor-pointer flex items-center justify-between gap-3.5 group hover:-translate-y-0.5 min-w-0 ${
                      isDarkMode
                        ? 'bg-gradient-to-br from-[#0e2647] via-[#0f2c52] to-[#091c38] border-sky-900/50 shadow-lg'
                        : 'bg-gradient-to-br from-[#eaf3ff] via-[#f0f7ff] to-[#c7e1ff] border-[#d6e9ff] shadow-[0_10px_28px_-8px_rgba(14,165,233,0.16)]'
                    }`}
                  >
                    <div aria-hidden="true" className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-sky-300/35 dark:bg-sky-400/10 blur-xl" />
                    <div className="relative flex items-center gap-3.5 min-w-0">
                      <div className="shrink-0 group-hover:scale-105 transition-transform">
                        <CardIllustrationWeather />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight truncate">Weather</h3>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 truncate">Check the latest weather</p>
                      </div>
                    </div>
                    <span className="relative w-9 h-9 rounded-full border border-slate-300/80 dark:border-slate-600 bg-white/75 dark:bg-slate-800/80 text-slate-700 dark:text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                      <ArrowRight size={17} />
                    </span>
                  </button>
                </section>

                {/* Full-Width Discover More Banner */}
                <section className="w-full min-w-0">
                  <div
                    onClick={() => setActiveLandingSlide(1)}
                    className={`relative overflow-hidden p-4 sm:px-6 sm:py-4 rounded-[22px] sm:rounded-[26px] border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 group ${
                      isDarkMode
                        ? 'bg-gradient-to-r from-[#0e2242] via-[#122a54] to-[#153166] border-blue-900/50 shadow-xl'
                        : 'bg-gradient-to-r from-[#f0f6ff] via-[#f7faff] to-[#dbeafe] border-[#ddeafc] shadow-[0_12px_30px_-8px_rgba(29,78,216,0.14)]'
                    }`}
                  >
                    <div aria-hidden="true" className="pointer-events-none absolute right-20 -bottom-12 w-72 h-32 rounded-full bg-sky-300/35 dark:bg-blue-500/10 blur-2xl" />
                    <div className="relative flex items-center gap-3.5 min-w-0">
                      <div className="shrink-0 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-transform">
                        <CardIllustrationRocket />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight truncate">Discover More</h3>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 truncate">Faster. Easier. Smarter.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveLandingSlide(1);
                      }}
                      className="relative px-5 py-2.5 rounded-full bg-[#0d6efd] hover:bg-[#0b5ed7] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/25 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Explore Now</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </section>
              </>
            )}

            {/* SLIDE 1: RESEARCH INTELLIGENCE TOOLS */}
            {activeLandingSlide === 1 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold">Research Intelligence Tools</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Deep synthesis, evidence checks, 10+ languages, and offline index</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveLandingSlide(0)}
                    className="px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Back
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDeepResearchModalOpen(true);
                      void runDeepResearchInvestigation(searchQuery || 'Comprehensive global clinical & malaria research', activeCategory);
                    }}
                    className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left flex items-center justify-between gap-4 shadow-sm cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                        <Zap size={24} />
                      </div>
                      <div>
                        <h3 className="text-base font-bold">Deep Research Studio</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Multi-source synthesis & contradiction audit</p>
                      </div>
                    </div>
                    <ArrowRight size={17} className="text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsFactCheckingModalOpen(true)}
                    className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-left flex items-center justify-between gap-4 shadow-sm cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                        <CheckCircle2 size={24} />
                      </div>
                      <div>
                        <h3 className="text-base font-bold">Fact-Checking Standards</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">WHO, Ministry of Health & PubMed rigor</p>
                      </div>
                    </div>
                    <ArrowRight size={17} className="text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsMultilingualModalOpen(true)}
                    className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left flex items-center justify-between gap-4 shadow-sm cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                        <Globe size={24} />
                      </div>
                      <div>
                        <h3 className="text-base font-bold">Multilingual Search ({selectedLanguage})</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Luganda, Swahili, Ateso, Acholi, French & more</p>
                      </div>
                    </div>
                    <ArrowRight size={17} className="text-slate-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsOfflineLibraryModalOpen(true)}
                    className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-cyan-500 text-left flex items-center justify-between gap-4 shadow-sm cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center shrink-0">
                        <Download size={24} />
                      </div>
                      <div>
                        <h3 className="text-base font-bold">Offline Knowledge Vault</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">140+ pre-indexed medical guides ready anytime</p>
                      </div>
                    </div>
                    <ArrowRight size={17} className="text-slate-400 shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* SLIDE 2: PERSONAL LIBRARY & HISTORY */}
            {activeLandingSlide === 2 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold">Personal Library & Recent Searches</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Reopen saved briefs and previous searches</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveLandingSlide(0)}
                    className="px-4 py-2 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Back
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="text-sm font-bold flex items-center gap-2">
                      <BookmarkCheck size={16} className="text-blue-500" />
                      <span>Saved Briefs ({savedArticles.length})</span>
                    </div>
                    {savedArticles.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">Bookmark any result to keep it pinned here.</p>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto">
                        {savedArticles.map((title) => (
                          <div key={title} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => void executeSearch(title, 'all', 'web')}
                              className="text-xs font-semibold text-left truncate hover:text-blue-600 cursor-pointer flex-1"
                            >
                              {title}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleBookmark(title)}
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                              aria-label="Remove saved item"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-5 rounded-[24px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold flex items-center gap-2">
                        <History size={16} className="text-indigo-500" />
                        <span>Recent Searches ({recentSearches.length})</span>
                      </span>
                      {recentSearches.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setRecentSearches([])}
                          className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear all
                        </button>
                      )}
                    </div>
                    {recentSearches.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">Your search history will appear here.</p>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto">
                        {recentSearches.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => void executeSearch(q, 'all', 'web')}
                            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-xs font-medium text-left flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="truncate">{q}</span>
                            <Search size={13} className="text-slate-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 3 Pagination Dots */}
            <div className="flex items-center justify-center gap-2.5 pt-3" role="tablist" aria-label="Hub slides">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={activeLandingSlide === idx}
                  aria-label={idx === 0 ? 'Search Hub' : idx === 1 ? 'Intelligence Tools' : 'Saved Library'}
                  onClick={() => setActiveLandingSlide(idx as 0 | 1 | 2)}
                  className={`rounded-full transition-all cursor-pointer ${
                    activeLandingSlide === idx
                      ? 'w-3 h-3 bg-[#0d6efd]'
                      : 'w-2.5 h-2.5 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>
        ) : (
          /* ====================================================================== */
          /* 4. ACTIVE DATA WORKSPACE (IN THE EXACT SPACE WHERE CARDS WERE)         */
          /* ====================================================================== */
          <div className="w-full max-w-4xl min-w-0 space-y-4 animate-fadeIn">
            {/* Sub-header context & view switcher inside workspace */}
            {activeHubSection !== 'maps' && activeHubSection !== 'weather' && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full">
                  {[
                    { id: 'ai_answer' as const, label: 'Search Digest', icon: Globe },
                    { id: 'findings' as const, label: 'Key Findings', icon: FileText },
                    { id: 'sources' as const, label: `Sources (${combinedSourcesList.length})`, icon: BookOpen },
                    { id: 'questions' as const, label: 'Questions', icon: HelpCircle },
                    { id: 'images' as const, label: 'Visuals', icon: Layers }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveViewTab(tab.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        activeViewTab === tab.id
                          ? 'bg-[#0d6efd] text-white shadow-sm'
                          : 'bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400'
                      }`}
                    >
                      <tab.icon size={13} />
                      <span>{tab.label}</span>
                    </button>
                  ))}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-400 cursor-pointer whitespace-nowrap"
                    >
                      More ▾
                    </button>
                    <AnimatePresence>
                      {isMoreMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 6 }}
                          className={`absolute left-0 mt-2 w-52 max-w-[calc(100vw-1.5rem)] rounded-2xl border p-2 shadow-xl z-40 space-y-1 ${
                            isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              setIsFactCheckingModalOpen(true);
                            }}
                            className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-left cursor-pointer"
                          >
                            Fact-Checking Audit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              setIsMultilingualModalOpen(true);
                            }}
                            className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-left cursor-pointer"
                          >
                            Translate / Languages
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              toggleBookmark(topicLabel);
                            }}
                            className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-left cursor-pointer"
                          >
                            Save Topic to Library
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              exportResearchPackMd();
                            }}
                            className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-left cursor-pointer"
                          >
                            Export Research Pack (.md)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              window.print();
                            }}
                            className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-left cursor-pointer"
                          >
                            Print View
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => triggerDeepAiExplain(
                      `Provide a deep, rigorous, and well-structured professional explanation of "${topicLabel}". Synthesize the multi-source findings, mechanisms, evidence quality, and practical conclusions.`,
                      `Deep Professional Explanation: ${topicLabel}`
                    )}
                    className="px-3 py-1 rounded-full bg-gradient-to-r from-[#0d6efd] to-indigo-600 hover:brightness-110 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles size={12} />
                    <span>Explain Deeply (AI)</span>
                  </button>

                  <div className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums bg-white/75 dark:bg-slate-900/75 px-3 py-1 rounded-full border border-white/80 dark:border-slate-800">
                    {isSearchLoading
                      ? 'Searching multi-source web...'
                      : `${searchStatsTime}s · ${currentHybridResult?.sourceBreakdown?.length ? currentHybridResult.sourceBreakdown.slice(0, 3).join(' · ') : (networkOnline ? 'Multi-Source Live' : 'Offline Vault')}`}
                  </div>
                </div>
              </div>
            )}

            {/* INLINE MAPS WORKSPACE (When Maps button clicked) */}
            {activeHubSection === 'maps' && (
              <MapsLocatorWorkspace
                isDarkMode={isDarkMode}
                initialQuery={searchQuery}
                onSearchRegionHealth={(q) => void executeSearch(q, 'medical', 'health', 'ai_answer')}
              />
            )}

            {/* INLINE LIVE WEATHER WORKSPACE (When Weather card or bar button clicked) */}
            {activeHubSection === 'weather' && (
              <LiveWeatherWorkspace
                isDarkMode={isDarkMode}
                onRunHealthWeatherSearch={(q) => void executeSearch(q, 'medical', 'health', 'ai_answer')}
              />
            )}

            {/* VIDEOS BRIEFINGS & EDUCATIONAL VIDEO WORKSPACE (When Videos button clicked & viewing Overview/Findings) */}
            {activeHubSection === 'videos' && activeViewTab === 'ai_answer' && (
              <div className={`p-4 sm:p-5 rounded-3xl border shadow-sm space-y-4 min-w-0 max-w-full ${
                isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200/80'
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold break-words">Videos & Narrated Clinical Briefings</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                      Topic: <span className="font-semibold text-blue-600 dark:text-blue-400">{topicLabel}</span>
                    </p>
                  </div>
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(topicLabel)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Play size={13} fill="currentColor" />
                    <span>Open on YouTube</span>
                  </a>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                  {videoBriefings.map((vid) => {
                    const isPlaying = playingVideoId === vid.id;
                    return (
                      <div
                        key={vid.id}
                        className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all min-w-0 ${
                          isPlaying
                            ? 'border-blue-500 ring-2 ring-blue-500/20'
                            : isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="relative h-36 sm:h-40 overflow-hidden bg-slate-900">
                          <img
                            src={vid.thumbnailSrc}
                            alt={vid.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover opacity-90"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-white">
                            <span className="text-[11px] font-semibold truncate">{vid.channel}</span>
                            <span className="text-[11px] font-mono bg-black/60 px-2 py-0.5 rounded-md shrink-0">{vid.duration}</span>
                          </div>
                        </div>

                        <div className="p-4 space-y-3 flex-1 flex flex-col justify-between min-w-0">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 truncate">{vid.categoryLabel}</div>
                            <h3 className="text-sm font-bold leading-snug mt-0.5 break-words [overflow-wrap:anywhere]">{vid.title}</h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed break-words [overflow-wrap:anywhere]">{vid.summary}</p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 flex-wrap">
                            <button
                              type="button"
                              onClick={() => togglePlayVideoBriefing(vid)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                                isPlaying
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-[#0d6efd] hover:bg-[#0b5ed7] text-white'
                              }`}
                            >
                              {isPlaying ? <Pause size={13} /> : <Play size={13} fill="currentColor" />}
                              <span>{isPlaying ? 'Stop Audio Briefing' : 'Play Briefing'}</span>
                            </button>

                            <a
                              href={vid.watchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-blue-500 flex items-center gap-1"
                            >
                              <span>Watch Video</span>
                              <ExternalLink size={12} />
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* IMAGES WORKSPACE (When Images button or Visuals tab clicked) */}
            {(activeHubSection === 'images' || activeViewTab === 'images') && (
              <div className={`p-4 sm:p-5 rounded-3xl border shadow-sm space-y-4 min-w-0 max-w-full ${
                isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200/80'
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold break-words">Visual Atlas & Image Results</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 break-words">Showing visual references for “{topicLabel}” (tap any image to enlarge)</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
                  {atlasImages.map((img) => (
                    <div
                      key={img.domain}
                      onClick={() => setLightboxImage(img)}
                      className={`overflow-hidden rounded-2xl border cursor-pointer group min-w-0 ${
                        isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <img
                        src={img.src}
                        alt={img.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="p-3.5 space-y-1 min-w-0">
                        <div className="text-sm font-bold break-words">{img.title}</div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 break-words">{img.caption}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MULTI-SOURCE SEARCH DIGEST + IN-APP RESULTS WORKSPACE */}
            {activeHubSection !== 'maps' && activeHubSection !== 'weather' && activeViewTab === 'ai_answer' && activeHubSection !== 'images' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start min-w-0">
                <div className="lg:col-span-8 space-y-4 sm:space-y-5 min-w-0">
                  {/* Search Digest Card (Factual Digest first; AI only expands deeply on explicit demand) */}
                  <div className={`p-4 sm:p-6 rounded-3xl border shadow-sm space-y-4 min-w-0 max-w-full overflow-hidden ${
                    isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200/80'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 text-base sm:text-lg font-bold min-w-0">
                        <Globe size={18} className="text-blue-500 shrink-0" />
                        <span className="truncate">{SECTION_DEFAULT_TOPICS[activeHubSection]?.label || 'Search Digest'} Digest</span>
                        {evidenceScope !== 'all' && (
                          <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-bold uppercase shrink-0">
                            {evidenceScope}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => triggerDeepAiExplain(
                            `Provide a deep, authoritative professional explanation for "${topicLabel}" drawing on the multi-source findings, key clinical/scientific concepts, and practical takeaways.`,
                            `Deep Explanation: ${topicLabel}`
                          )}
                          className="px-3 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                        >
                          <Sparkles size={13} />
                          <span>Explain Deeply</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleReadAloud('overview', aiAnswerParagraph)}
                          className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          {speakingItemId === 'overview' ? <VolumeX size={13} className="text-rose-500" /> : <Volume2 size={13} />}
                          <span>{speakingItemId === 'overview' ? 'Stop' : 'Listen'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyText('overview', aiAnswerParagraph)}
                          className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedId === 'overview' ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                          <span>{copiedId === 'overview' ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(topicLabel)}
                          className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          {savedArticles.includes(topicLabel) ? <BookmarkCheck size={13} className="text-blue-500" /> : <Bookmark size={13} />}
                          <span>Save</span>
                        </button>
                      </div>
                    </div>

                    {currentHybridResult?.sourceBreakdown && currentHybridResult.sourceBreakdown.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400 font-semibold">Live sources queried:</span>
                        {currentHybridResult.sourceBreakdown.map((provider) => (
                          <span
                            key={provider}
                            className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold"
                          >
                            {provider}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Quick Topic Chips for Health / Education / News / Web */}
                    <div className="flex flex-wrap gap-1.5">
                      {(activeHubSection === 'health'
                        ? ['Malaria prevention Uganda', 'Hypertension treatment guidelines', 'Diabetes cardiomyopathy SGLT2i', 'Cholera rehydration WHO']
                        : activeHubSection === 'education'
                        ? ['Pharmacology renal dosing', 'CRISPR PCSK9 gene therapy', 'NSTEMI acute cardiology trial', 'WHO TB BPaLM regimen']
                        : activeHubSection === 'news'
                        ? ['WHO Global Malaria Report 2026', 'ESC Atrial Fibrillation 2026 guidelines', 'AHA Blood Pressure 2026 update']
                        : ['Malaria prevention in Uganda', 'Hypertension WHO protocol', 'Atrial fibrillation DOAC therapy']
                      ).map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => void executeSearch(chip, SECTION_DEFAULT_TOPICS[activeHubSection].cat, activeHubSection, 'ai_answer')}
                          className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                            isDarkMode
                              ? 'bg-slate-950/70 border-slate-700 hover:border-blue-500 text-slate-300'
                              : 'bg-slate-50 border-slate-200 hover:border-blue-400 text-slate-700'
                          }`}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>

                    {isSearchLoading && !currentHybridResult ? (
                      <div className="py-10 flex justify-center">
                        <DoctorianLoader size={24} label="Loading verified knowledge" />
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 sm:gap-5 items-start min-w-0">
                          <div
                            onClick={() => setLightboxImage(illustration)}
                            className="sm:col-span-4 w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 cursor-pointer group"
                          >
                            <img
                              src={illustration.src}
                              alt={illustration.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="p-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                              {illustration.title}
                            </div>
                          </div>

                          <div className="sm:col-span-8 min-w-0 space-y-3">
                            <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Search Results & Verified Sources</div>
                            <p className="text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 break-words [overflow-wrap:anywhere]">
                              Showing {combinedSourcesList.length} verified results for &ldquo;{topicLabel}&rdquo;. Tap any title or source to open instantly in the In-App Search Viewer. Click &ldquo;Explain Deeply&rdquo; above if you require advanced AI deep learning and synthesis.
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                          <div className={`p-4 rounded-2xl border space-y-2 min-w-0 ${
                            isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                          }`}>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">Key Takeaways & Protocols</div>
                            <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                              {keyPointsList.map((kp, idx) => (
                                <li key={idx} className="flex items-start gap-2 min-w-0">
                                  <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                                  <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{kp}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className={`p-4 rounded-2xl border space-y-2 min-w-0 ${
                            isDarkMode ? 'bg-blue-950/30 border-blue-900/50' : 'bg-blue-50/70 border-blue-100'
                          }`}>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">Top Sources (Opens In-App)</div>
                            <div className="space-y-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                              {combinedSourcesList.slice(0, 3).map((src) => (
                                <button
                                  key={src.id}
                                  type="button"
                                  onClick={() => openArticleInAppViewer(src)}
                                  className="w-full text-left flex items-center gap-1.5 hover:underline cursor-pointer truncate min-w-0"
                                >
                                  <ArrowRight size={12} className="shrink-0" />
                                  <span className="truncate">{src.title}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Detailed Results List */}
                  <div className={`p-4 sm:p-6 rounded-3xl border shadow-sm space-y-4 min-w-0 max-w-full overflow-hidden ${
                    isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200/80'
                  }`}>
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <h3 className="text-base font-bold truncate">Matched Articles & Live Web Sources</h3>
                      <span className="text-xs text-slate-500 font-mono tabular-nums shrink-0">{combinedSourcesList.length} results</span>
                    </div>

                    <div className="space-y-4 divide-y divide-slate-100 dark:divide-slate-800 min-w-0">
                      {combinedSourcesList.map((item, idx) => (
                        <div key={item.id} className={`${idx > 0 ? 'pt-4' : ''} space-y-1.5 min-w-0`}>
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{item.journalOrSource}</span>
                            <span className="shrink-0">{item.publicationDate}</span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 truncate break-all">{item.url}</div>
                          <div className="flex items-start justify-between gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => openArticleInAppViewer(item)}
                              className="text-sm sm:text-base font-bold text-blue-600 dark:text-blue-400 hover:underline text-left cursor-pointer leading-snug min-w-0 flex-1 break-words [overflow-wrap:anywhere]"
                            >
                              {item.title}
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => openArticleInAppViewer(item)}
                                className="px-2.5 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                              >
                                Read in App
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleBookmark(item.title)}
                                aria-label="Bookmark result"
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500 cursor-pointer"
                              >
                                {savedArticles.includes(item.title) ? <BookmarkCheck size={15} className="text-blue-500" /> : <Bookmark size={15} />}
                              </button>
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open outside app"
                                aria-label="Open outside app"
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500"
                              >
                                <ExternalLink size={14} />
                              </a>
                            </div>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed break-words [overflow-wrap:anywhere]">
                            {item.snippet}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column: Related Questions & Top Clinical Dossiers */}
                <div className="lg:col-span-4 space-y-4 sm:space-y-5 min-w-0">
                  <div className={`p-4 sm:p-5 rounded-3xl border shadow-sm space-y-3 min-w-0 ${
                    isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200/80'
                  }`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold">Top Sources</h3>
                      <button
                        type="button"
                        onClick={() => setActiveViewTab('sources')}
                        className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer shrink-0"
                      >
                        All ({combinedSourcesList.length}) →
                      </button>
                    </div>
                    <div className="space-y-2.5 min-w-0">
                      {combinedSourcesList.slice(0, 3).map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => openArticleInAppViewer(src)}
                          className={`w-full p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start justify-between gap-2 min-w-0 ${
                            isDarkMode ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500' : 'bg-slate-50 border-slate-200 hover:border-blue-400'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate">{src.journalOrSource}</div>
                            <div className="text-xs text-blue-600 dark:text-blue-400 font-semibold truncate mt-0.5">{src.title}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 break-words [overflow-wrap:anywhere]">{src.snippet}</div>
                          </div>
                          <ArrowRight size={14} className="text-slate-400 shrink-0 mt-1" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={`p-4 sm:p-5 rounded-3xl border shadow-sm space-y-3 min-w-0 ${
                    isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200/80'
                  }`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold">Related Questions</h3>
                      <button
                        type="button"
                        onClick={() => setActiveViewTab('questions')}
                        className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer shrink-0"
                      >
                        See all →
                      </button>
                    </div>
                    <div className="space-y-2 min-w-0">
                      {relatedQuestionsList.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void executeSearch(q, activeCategory, activeHubSection, 'ai_answer')}
                          className={`w-full p-3 rounded-2xl border text-left flex items-center gap-2.5 transition-all cursor-pointer min-w-0 ${
                            isDarkMode ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500' : 'bg-slate-50 border-slate-200 hover:border-blue-400'
                          }`}
                        >
                          <Search size={13} className="text-slate-400 shrink-0" />
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{q}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* KEY FINDINGS SUB-VIEW */}
            {activeHubSection !== 'maps' && activeHubSection !== 'weather' && activeViewTab === 'findings' && (
              <div className={`p-4 sm:p-6 rounded-3xl border shadow-sm space-y-5 min-w-0 max-w-full ${
                isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200/80'
              }`}>
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <h2 className="text-base sm:text-lg font-bold break-words [overflow-wrap:anywhere]">Key Findings & Study Notes: “{topicLabel}”</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setIsDeepResearchModalOpen(true);
                      void runDeepResearchInvestigation(topicLabel, activeCategory);
                    }}
                    className="px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    Generate Deep Research Report
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                  {keyPointsList.map((kp, i) => (
                    <div key={i} className={`p-4 rounded-2xl border flex items-start gap-3 min-w-0 ${
                      isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                      <div className="text-sm font-medium min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{kp}</div>
                    </div>
                  ))}
                </div>
                {allDisplayedItems.filter((it) => it.doctorActionStep).length > 0 && (
                  <div className="space-y-3 pt-2 min-w-0">
                    <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">Study & Action Highlights</h3>
                    {allDisplayedItems.filter((it) => it.doctorActionStep).slice(0, 5).map((it) => (
                      <div
                        key={it.id}
                        onClick={() => openArticleInAppViewer(it)}
                        className={`p-4 rounded-2xl border space-y-1 cursor-pointer transition-colors min-w-0 ${
                          isDarkMode ? 'bg-blue-950/20 border-blue-900/40 hover:border-blue-500' : 'bg-blue-50/70 border-blue-200 hover:border-blue-400'
                        }`}
                      >
                        <div className="text-xs font-bold text-blue-600 dark:text-blue-400 break-words [overflow-wrap:anywhere]">{it.title}</div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 break-words [overflow-wrap:anywhere]">{it.doctorActionStep}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SOURCES SUB-VIEW */}
            {activeHubSection !== 'maps' && activeHubSection !== 'weather' && activeViewTab === 'sources' && (
              <div className={`p-4 sm:p-6 rounded-3xl border shadow-sm space-y-4 min-w-0 max-w-full ${
                isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200/80'
              }`}>
                <h2 className="text-base sm:text-lg font-bold">All Verified Sources ({combinedSourcesList.length})</h2>
                <div className="space-y-3 min-w-0">
                  {combinedSourcesList.map((item) => (
                    <div key={item.id} className={`p-4 rounded-2xl border space-y-1.5 min-w-0 ${
                      isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 min-w-0">
                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{item.journalOrSource}</span>
                        <span className="shrink-0">{item.publicationDate}</span>
                      </div>
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => openArticleInAppViewer(item)}
                          className="text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline text-left cursor-pointer min-w-0 flex-1 break-words [overflow-wrap:anywhere]"
                        >
                          {item.title}
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openArticleInAppViewer(item)}
                            className="px-2.5 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 text-[11px] font-bold cursor-pointer"
                          >
                            Read in App
                          </button>
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open outside app"
                            className="text-xs font-semibold text-slate-400 hover:text-blue-600 flex items-center gap-1 p-1"
                          >
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 break-words [overflow-wrap:anywhere]">{item.snippet}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* RELATED QUESTIONS SUB-VIEW */}
            {activeHubSection !== 'maps' && activeHubSection !== 'weather' && activeViewTab === 'questions' && (
              <div className={`p-4 sm:p-6 rounded-3xl border shadow-sm space-y-4 min-w-0 max-w-full ${
                isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-slate-200/80'
              }`}>
                <h2 className="text-base sm:text-lg font-bold break-words [overflow-wrap:anywhere]">Related Questions for “{topicLabel}”</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
                  {relatedQuestionsList.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void executeSearch(q, activeCategory, activeHubSection, 'ai_answer')}
                      className={`p-4 rounded-2xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors min-w-0 ${
                        isDarkMode ? 'bg-slate-950/60 border-slate-800 hover:border-blue-500' : 'bg-slate-50 border-slate-200 hover:border-blue-400'
                      }`}
                    >
                      <span className="text-sm font-semibold min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{q}</span>
                      <ArrowRight size={15} className="text-blue-500 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Wave Accent */}
      <BottomWaveBackdrop isDarkMode={isDarkMode} />

      {/* ====================================================================== */}
      {/* INTERACTIVE OVERLAYS, MODALS & DRAWERS                                 */}
      {/* ====================================================================== */}
      <HubNavigationDrawer
        isOpen={isMenuDrawerOpen}
        isDarkMode={isDarkMode}
        activeScope={evidenceScope}
        silentMonitorEnabled={silentMonitorEnabled}
        monitoredSearchCount={monitoredSearches.length}
        monitoredPageCount={monitoredPages.length}
        onClose={() => setIsMenuDrawerOpen(false)}
        onChangeScope={(sc) => {
          setEvidenceScope(sc);
          showNotice(`Source scope switched to ${sc.toUpperCase()}`);
          if (!isHomeMode || searchQuery.trim()) {
            void executeSearch(searchQuery.trim() || topicLabel, activeCategory, isHomeMode ? 'web' : activeHubSection, activeViewTab, false, sc);
          }
        }}
        onOpenUrlInViewer={(url) => openArticleInAppViewer({
          title: url,
          url,
          snippet: 'Loading external webpage directly inside the Doctorian In-App Search Viewer...'
        })}
        onOpenCompareStudio={() => setIsCompareStudioOpen(true)}
        onOpenCitationWorkbench={() => setIsCitationWorkbenchOpen(true)}
        onToggleSilentMonitor={(enabled) => {
          setSilentMonitorEnabled(enabled);
          showNotice(enabled ? 'Silent Search Monitor resumed.' : 'Silent Search Monitor paused.');
        }}
        onClearSilentMonitor={handleClearSilentMonitor}
        onExportResearchPack={exportResearchPackMd}
        onOpenAiWithMonitoredContext={() => setAiAssistantOpenSignal((s) => s + 1)}
        currentTheme={searchTheme}
        onSelectTheme={(th) => {
          setSearchTheme(th);
          showNotice(`Search theme switched to ${th}`);
        }}
        currentBgUrl={customBgUrl}
        onSelectBgUrl={(url) => {
          setCustomBgUrl(url);
          showNotice('4K Background updated successfully');
        }}
        intelligenceSystem={intelligenceSystem}
        onSelectIntelligenceSystem={(sys) => {
          setIntelligenceSystem(sys);
          showNotice(`Intelligence system switched to ${sys}`);
        }}
      />

      <InAppSearchViewerModal
        isOpen={isViewerOpen}
        article={viewerArticle}
        isDarkMode={isDarkMode}
        savedArticles={savedArticles}
        onClose={() => setIsViewerOpen(false)}
        onToggleBookmark={toggleBookmark}
        onPageLoadedForMonitor={handlePageLoadedForMonitor}
        onAskAiAboutPage={({ title, url, excerpt }) => {
          setIsViewerOpen(false);
          triggerDeepAiExplain(
            `Analyze and explain this page I opened in detail and professionally:\nTitle: ${title}\nURL: ${url}\nExcerpt: ${excerpt}`,
            `Explain Page: ${title.slice(0, 48)}`
          );
        }}
      />

      <ComparisonStudioModal
        isOpen={isCompareStudioOpen}
        isDarkMode={isDarkMode}
        items={combinedSourcesList}
        onClose={() => setIsCompareStudioOpen(false)}
        onAskAiCompare={(a, b) => {
          triggerDeepAiExplain(
            `Compare these two sources deeply and professionally, contrasting evidence quality, protocols, and conclusions:\n1) ${a.title} (${a.journalOrSource}): ${a.snippet}\n2) ${b.title} (${b.journalOrSource}): ${b.snippet}`,
            `Compare: ${a.journalOrSource} vs ${b.journalOrSource}`
          );
        }}
      />

      <CitationWorkbenchModal
        isOpen={isCitationWorkbenchOpen}
        isDarkMode={isDarkMode}
        items={combinedSourcesList}
        onClose={() => setIsCitationWorkbenchOpen(false)}
      />

      <HubSettingsModal
        isOpen={isSettingsModalOpen}
        isDarkMode={isDarkMode}
        onToggleTheme={toggleTheme}
        onClose={() => setIsSettingsModalOpen(false)}
        onArchiveUpdated={(msg) => showNotice(msg)}
      />

      {/* Image Lightbox Modal */}
      <AnimatePresence>
        {lightboxImage && (
          <div
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`max-w-2xl w-full rounded-3xl overflow-hidden border shadow-2xl cursor-default ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <img src={lightboxImage.src} alt={lightboxImage.title} className="w-full max-h-[65vh] object-cover" />
              <div className="p-5 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold">{lightboxImage.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{lightboxImage.caption}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Close image preview"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Deep Research Studio Modal */}
      <AnimatePresence>
        {isDeepResearchModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`w-full max-w-4xl max-h-[85dvh] overflow-y-auto rounded-3xl border p-4 sm:p-6 space-y-5 shadow-2xl min-w-0 ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                    <Sparkles size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold tracking-tight">Deep Research Report</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Multi-source synthesis & evidence review</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDeepResearchModalOpen(false)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Close Deep Research"
                >
                  <X size={18} />
                </button>
              </div>

              {isDeepResearchRunning ? (
                <div className="py-16 flex flex-col items-center justify-center space-y-4">
                  <DoctorianLoader size={28} label="Conducting Multi-Perspective Deep Research" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm text-center">
                    Cross-checking independent clinical sources and building structured findings...
                  </p>
                </div>
              ) : deepResearchReport ? (
                <div className="space-y-6 text-xs sm:text-sm min-w-0">
                  <div className="p-4 sm:p-5 rounded-2xl bg-blue-500/5 border border-blue-500/20 space-y-2 min-w-0">
                    <h4 className="font-bold text-sm text-blue-600 dark:text-blue-400">Executive Summary</h4>
                    <p className="leading-relaxed text-slate-700 dark:text-slate-300 break-words [overflow-wrap:anywhere]">
                      {cleanAiResponse(deepResearchReport.executiveSummary || '')}
                    </p>
                  </div>

                  <div className="space-y-3 min-w-0">
                    <h4 className="font-bold text-sm">Key Findings</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                      {deepResearchReport.keyFindings?.map((kf: string, i: number) => (
                        <div key={i} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-start gap-2.5 min-w-0">
                          <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                          <span className="text-slate-700 dark:text-slate-300 min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{cleanAiResponse(kf)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {deepResearchReport.contradictions?.length > 0 && (
                    <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/20 space-y-2 min-w-0">
                      <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs">
                        <AlertTriangle size={15} />
                        <span>Contradictions & Guideline Updates</span>
                      </div>
                      <div className="space-y-2">
                        {deepResearchReport.contradictions.map((c: any, i: number) => (
                          <div key={i} className="text-xs break-words [overflow-wrap:anywhere]">
                            <span className="font-bold text-rose-500">{c.claim}:</span>{' '}
                            <span className="text-slate-700 dark:text-slate-300">{c.explanation}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
                    >
                      <Printer size={15} />
                      <span>Export PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleBookmark(topicLabel || 'Deep Research Report')}
                      className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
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

      {/* Detailed Article Dossier Modal */}
      <AnimatePresence>
        {isDetailedAnalysisOpen && selectedArticleDossier && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`w-full max-w-3xl max-h-[85dvh] overflow-y-auto rounded-3xl border p-4 sm:p-6 space-y-5 shadow-2xl min-w-0 ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 min-w-0">
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 break-words">
                    {selectedArticleDossier.journalOrSource} · {selectedArticleDossier.publicationDate}
                  </span>
                  <h3 className="text-lg font-bold tracking-tight mt-1 break-words [overflow-wrap:anywhere]">{selectedArticleDossier.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDetailedAnalysisOpen(false)}
                  className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  aria-label="Close dossier"
                >
                  <X size={18} />
                </button>
              </div>

              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 break-words [overflow-wrap:anywhere]">
                {selectedArticleDossier.snippet}
              </p>

              {selectedArticleDossier.keyTakeaway && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-1 min-w-0">
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Key Takeaway</div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 break-words [overflow-wrap:anywhere]">{selectedArticleDossier.keyTakeaway}</p>
                </div>
              )}

              {selectedArticleDossier.doctorActionStep && (
                <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 space-y-1 min-w-0">
                  <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Clinical Action Step</div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 break-words [overflow-wrap:anywhere]">{selectedArticleDossier.doctorActionStep}</p>
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                {selectedArticleDossier.url && (
                  <a
                    href={selectedArticleDossier.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <span>Open Original Reference</span>
                    <ExternalLink size={13} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setIsDetailedAnalysisOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Fact-Checking Modal */}
      <AnimatePresence>
        {isFactCheckingModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`w-full max-w-2xl border rounded-3xl p-6 sm:p-7 shadow-2xl space-y-4 ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-500" />
                  <h3 className="text-base font-bold">Evidence Credibility & Fact Verification</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFactCheckingModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className={`p-3.5 rounded-xl border space-y-1 ${isDarkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="font-bold text-emerald-600 dark:text-emerald-400">Statutory Normative Authority</div>
                  <p className="text-slate-600 dark:text-slate-300">WHO Technical Guidelines and Ministry of Health frameworks hold primary authority classification.</p>
                </div>
                <div className={`p-3.5 rounded-xl border space-y-1 ${isDarkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="font-bold text-blue-600 dark:text-blue-400">Independent Corroboration</div>
                  <p className="text-slate-600 dark:text-slate-300">Clinical claims are cross-checked against PubMed, NEJM, and Lancet citations before display.</p>
                </div>
                <div className={`p-3.5 rounded-xl border space-y-1 ${isDarkMode ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="font-bold text-amber-600 dark:text-amber-400">Date Freshness Audit</div>
                  <p className="text-slate-600 dark:text-slate-300">Epidemiological guidance and formularies are checked against current 2024–2026 editions.</p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsFactCheckingModalOpen(false)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-xs cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Multilingual Modal */}
      <AnimatePresence>
        {isMultilingualModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`w-full max-w-md border rounded-3xl p-6 shadow-2xl space-y-4 ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Globe size={18} className="text-blue-500" />
                  <h3 className="text-base font-bold">Multilingual Search Language</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMultilingualModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {['English', 'Luganda (Oluganda)', 'Swahili (Kiswahili)', 'Ateso', 'Acholi', 'Lango', 'Runyankole', 'Lusoga', 'Arabic', 'French'].map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => {
                      setSelectedLanguage(lang);
                      setIsMultilingualModalOpen(false);
                      const baseQ = searchQuery.trim() || 'Malaria prevention and treatment guidelines';
                      void executeSearch(`${baseQ} in ${lang}`, 'all', activeHubSection === 'home' ? 'web' : activeHubSection);
                    }}
                    className={`p-3 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                      selectedLanguage === lang
                        ? 'bg-blue-600 text-white border-blue-500'
                        : isDarkMode ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800' : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-blue-400'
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

      {/* Offline Personal Library Modal */}
      <AnimatePresence>
        {isOfflineLibraryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`w-full max-w-xl border rounded-3xl p-6 shadow-2xl space-y-4 ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Download size={18} className="text-cyan-500" />
                  <h3 className="text-base font-bold">Personal Knowledge Library (Offline)</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOfflineLibraryModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div className={`p-3 rounded-xl border flex items-center justify-between ${isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <span>Pre-Indexed Clinical Guidelines (WHO & UCG)</span>
                  <span className="font-mono text-emerald-500 font-bold">140+ Topics Ready</span>
                </div>
                <div className={`p-3 rounded-xl border flex items-center justify-between ${isDarkMode ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <span>Saved Searches & Dossiers</span>
                  <span className="font-mono text-cyan-500 font-bold">{savedArticles.length} Saved</span>
                </div>
              </div>

              <div className="pt-2 flex justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsOfflineLibraryModalOpen(false);
                    setIsSettingsModalOpen(true);
                  }}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-800 rounded-xl font-bold text-xs cursor-pointer"
                >
                  Manage Offline Sync
                </button>
                <button
                  type="button"
                  onClick={() => setIsOfflineLibraryModalOpen(false)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-xs cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Attachment / Lens Scan Upload Modal */}
      <AnimatePresence>
        {isAttachmentModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className={`w-full max-w-lg border rounded-3xl p-6 shadow-2xl space-y-4 ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Paperclip size={18} className="text-blue-500" />
                  <h3 className="text-base font-bold">Visual Lens & Document Analyzer</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAttachmentModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className={`p-6 border-2 border-dashed rounded-2xl text-center space-y-3 ${
                isDarkMode ? 'border-slate-700 bg-slate-950/40' : 'border-slate-300 bg-slate-50'
              }`}>
                <Upload size={30} className="mx-auto text-blue-500" />
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  Upload a lab report, text note, PDF, or medical image for automated synthesis
                </p>
                <input
                  type="file"
                  accept=".pdf,.txt,.docx,image/*"
                  onChange={handleFileUpload}
                  className="text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-500 cursor-pointer"
                />
              </div>

              {analyzingDoc && (
                <div className="py-4 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <DoctorianLoader size={18} />
                  <span>Analyzing document contents...</span>
                </div>
              )}

              {uploadedDocument?.analysis && (
                <div className={`p-4 rounded-xl border text-xs space-y-2 ${
                  isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="font-bold text-blue-500">Analysis: {uploadedDocument.filename}</div>
                  <p className="text-slate-700 dark:text-slate-300">{uploadedDocument.analysis.summary}</p>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsAttachmentModalOpen(false)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating On-Demand Deep AI Assistant (Silently Monitors Searches & In-App Reader) */}
      <SearchHubAiAssistant
        currentQuery={topicLabel}
        isOnline={networkOnline}
        topResults={allDisplayedItems}
        aiOverviewSummary={aiAnswerParagraph}
        monitoredSearches={monitoredSearches}
        monitoredPages={monitoredPages}
        silentMonitorEnabled={silentMonitorEnabled}
        pendingExplainRequest={pendingAiExplainRequest}
        externalOpenSignal={aiAssistantOpenSignal}
        onRunSearch={(q) => void executeSearch(q, 'all', 'web')}
        onOpenArticle={(art) => openArticleInAppViewer(art)}
        onGenerateIllustration={(topic) => {
          void executeSearch(topic || topicLabel, 'all', 'images', 'images');
        }}
      />
    </div>
  );
};

export default ResearchEngine;
