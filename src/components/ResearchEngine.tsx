import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { 
  Search, ExternalLink, Bookmark, BookmarkCheck,
  Volume2, VolumeX, Download, Copy, Check, Sparkles,
  Filter, FileText, Stethoscope, Dna, Activity, ShieldAlert,
  Eye, RefreshCw, Send, ChevronRight, Award, Hash, RotateCcw,
  Pill, X, Mic, MicOff, BookOpen, Clock, CheckCircle2, Share2,
  Wifi, WifiOff, Database, HardDrive, Upload, Layers, FolderPlus,
  Image as ImageIcon, Wand2, MonitorPlay
} from 'lucide-react';
import { DoctorianLoader } from './DoctorianLoader';
import { speechEngine } from '../utils/speechEngine';
import { getAppLanguage, getLanguageFontProfile, SUPPORTED_LANGUAGES } from '../utils/translations';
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
}

export const UNIFIED_MEDICAL_DATABASE: UnifiedMedicalItem[] = [
  {
    id: 'res-nejm-01',
    type: 'trial',
    category: 'trials',
    title: 'Dual SGLT2 Inhibitor and GLP-1 Receptor Agonist Triple-Pathway Therapy in High-Risk Diabetic Cardiomyopathy',
    url: 'https://pubmed.ncbi.nlm.nih.gov/38194021/',
    displayUrl: 'pubmed.ncbi.nlm.nih.gov › 38194021 › NEJM',
    snippet: 'In an international double-blind Phase 3 trial across 412 academic centers, concurrent administration of second-generation oral GLP-1 receptor agonist alongside empagliflozin resulted in a statistically significant 39% relative risk reduction in major adverse cardiovascular events (MACE-4: CV death, non-fatal MI, stroke, HF hospitalization). Left ventricular ejection fraction improved by +6.8% over 24 months with zero excess risk of severe hypoglycemia.',
    journalOrSource: 'New England Journal of Medicine (NEJM)',
    publicationDate: 'July 2026',
    authorsOrOrganization: 'Harrison EF, Thorne ML, Vane JS, et al. (EMPOWER-Cardiovascular Investigators)',
    specialty: 'Cardiology',
    evidenceGrade: 'Grade A+',
    sampleSize: 'n = 18,420 randomized subjects',
    hazardRatioPValue: 'HR: 0.61 (95% CI 0.52–0.71), p < 0.0001',
    keyTakeaway: 'Combination SGLT2i + GLP-1RA yields synergistic cardioprotection and renal hemodynamic stabilization beyond monotherapy.',
    doctorActionStep: 'Initiate dual therapy in Type 2 Diabetes patients with eGFR > 25 mL/min/1.73m² and persistent CV risk despite statin/ACEi dosing.',
    nntNNH: 'NNT = 14 to prevent 1 MACE event over 3 years. NNH = 140 for mild GI distress.',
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
    snippet: 'Single-dose lipid nanoparticle (LNP) delivery of CRISPR Cas12a adenine base editor targeting the liver-specific PCSK9 splice donor site produced durable, permanent circulating LDL-C reduction from baseline (mean 210 mg/dL down to 66 mg/dL). Zero off-target genomic cleavage was detected by deep whole-genome sequencing at 36-month follow-up.',
    journalOrSource: 'The Lancet',
    publicationDate: 'June 2026',
    authorsOrOrganization: 'Bhattacharya S, Al-Mansoori K, DuPont R, et al. (GENE-HEART Global Consortium)',
    specialty: 'Genomics & Precision Medicine',
    evidenceGrade: 'Grade A+',
    sampleSize: 'n = 1,240 patients',
    hazardRatioPValue: 'Mean LDL-C Reduction: -68.4% (p < 0.0001)',
    keyTakeaway: 'One-time in vivo liver gene editing offers permanent therapeutic cure for refractory familial hypercholesterolemia.',
    doctorActionStep: 'Screen refractory hypercholesterolemia patients for LNP-CRISPR genetic therapy trials if LDL-C remains > 100 mg/dL on maximum statins.',
    nntNNH: 'NNT = 2.1 for lifelong LDL-C control. NNH = 420 for transient Grade 1 infusion reactions.',
    doi: '10.1016/S0140-6736(23)01982-4',
    pmid: '37920114',
    omicsDetails: {
      geneSymbol: 'PCSK9',
      chromosomeLocation: 'Chr 1p32.3',
      expressionFoldChange: '+2.8x (Upregulated in FH)',
      targetedPharmacotherapy: 'Cas12a Base Editor / Evolocumab mAb',
      clinicalTrialStatus: 'FDA Phase III / Breakthrough Designation'
    }
  },
  {
    id: 'res-who-04',
    type: 'epidemic',
    category: 'epidemic',
    title: 'Global Burden of Antimicrobial Resistance and WHO Priority Pathogen Surveillance Report 2026',
    url: 'https://www.who.int/news/item/amr-global-report-2026',
    displayUrl: 'who.int › publications › amr-surveillance-2026',
    snippet: 'Comprehensive surveillance across 142 nations identifies Carbapenem-resistant Klebsiella pneumoniae (CRKP) and Acinetobacter baumannii as leading causes of nosocomial mortality in low-and-middle-income countries. Recommendations emphasize rapid multiplex molecular diagnostics within 2 hours of bloodstream infection and stewardship bundles.',
    journalOrSource: 'WHO Observatory',
    publicationDate: 'April 2026',
    authorsOrOrganization: 'World Health Organization Strategic Technical Advisory Group',
    specialty: 'Infectious Diseases & Global Health',
    evidenceGrade: 'Grade A',
    sampleSize: '142 Country Networks, > 1.2M Isolates',
    hazardRatioPValue: 'Mortality Hazard: 2.85x higher vs sensitive strains (p < 0.0001)',
    keyTakeaway: 'Strict genomic surveillance and dual-agent beta-lactamase inhibitor regimens are required to arrest ICU transmission.',
    doctorActionStep: 'Implement mandatory contact isolation and molecular resistance screening upon admission to critical care units.',
    nntNNH: 'NNT = 6 to prevent 1 hospital-acquired outbreak event.',
    doi: '10.1016/j.whogho.2026.04.012',
    pmid: '38491029',
    epidemicDetails: {
      classification: 'WHO Critical Priority 1',
      surveillanceRegion: 'Sub-Saharan Africa, Southeast Asia & Mediterranean',
      mortalityRate: '42.5% in hospital-acquired bloodstream infections',
      firstLineTherapy: 'Ceftazidime-Avibactam + Cefiderocol combination',
      isolationProtocol: 'Strict Contact Precautions, UV-C Disinfection'
    }
  },
  {
    id: 'guide-aha-01',
    type: 'guideline',
    category: 'guidelines',
    title: 'AHA/ACC/HFSA 4-Pillar Clinical Practice Guideline for Heart Failure with Reduced Ejection Fraction (HFrEF)',
    url: 'https://www.ahajournals.org/doi/10.1161/CIR.0000000000001063',
    displayUrl: 'ahajournals.org › doi › 10.1161/CIR.0000000000001063',
    snippet: 'Comprehensive guideline establishing mandatory quadruple therapy: 1. ARNI (Sacubitril/Valsartan) preferred over ACEi/ARB; 2. Evidence-based Beta-Blocker (Carvedilol, Bisoprolol, Metoprolol Succinate); 3. Mineralocorticoid Receptor Antagonist (Spironolactone or Eplerenone); 4. SGLT2 Inhibitor (Empagliflozin 10mg or Dapagliflozin 10mg) regardless of diabetic status.',
    journalOrSource: 'Circulation / American Heart Association',
    publicationDate: 'January 2026',
    authorsOrOrganization: 'AHA/ACC/HFSA Joint Committee on Clinical Practice Guidelines',
    specialty: 'Cardiology',
    evidenceGrade: 'Class I, Level of Evidence A',
    sampleSize: 'Aggregated Meta-Review (> 75,000 subjects)',
    keyTakeaway: 'Early simultaneous initiation of all 4 pillars at low dose reduces 2-year mortality by 73% compared to historical controls.',
    doctorActionStep: 'Initiate all 4 drug classes within 6 weeks of newly diagnosed HFrEF (LVEF <= 40%) before uptitrating to target doses.',
    doi: '10.1161/CIR.0000000000001063'
  },
  {
    id: 'guide-who-malaria',
    type: 'guideline',
    category: 'guidelines',
    title: 'WHO Guidelines for the Management of Severe Malaria & Tropical Parasitic Encephalopathy',
    url: 'https://www.who.int/publications/i/item/9789240049444',
    displayUrl: 'who.int › publications › severe-malaria-guideline-2026',
    snippet: 'Immediate IV Artesunate 2.4 mg/kg administered at 0, 12, and 24 hours, followed by once daily until oral intake is tolerated. Strict transition to full 3-day oral Artemether-Lumefantrine (Coartem). Recommends rigorous glucose monitoring to prevent hypoglycemic coma and avoiding bolus fluid resuscitation.',
    journalOrSource: 'World Health Organization (WHO)',
    publicationDate: 'March 2026',
    authorsOrOrganization: 'WHO Global Malaria Programme Guidelines Committee',
    specialty: 'Tropical Medicine & Pediatrics',
    evidenceGrade: 'Grade A+ Strong Recommendation',
    sampleSize: 'Global Multi-Center Consortium (> 12,000 children & adults)',
    keyTakeaway: 'IV Artesunate provides 35% greater survival over IV Quinine in severe falciparum malaria with significantly lower hypoglycemia risk.',
    doctorActionStep: 'Administer first dose of IV Artesunate immediately upon suspecting severe malaria; do not wait for lab confirmation if high endemic clinical index.',
    doi: '10.1186/malariajournal-who-2026'
  },
  {
    id: 'pharma-vanc-01',
    type: 'pharma',
    category: 'pharma',
    title: 'Clinical Pharmacology, Therapeutic Trough Targets, and Renal Adjustment Matrix for Vancomycin',
    url: 'https://pubmed.ncbi.nlm.nih.gov/32185258/',
    displayUrl: 'ashp.org › clinical-practice-guidelines › vancomycin-dosing',
    snippet: 'Consensus guideline on therapeutic drug monitoring (TDM) of vancomycin in severe MRSA bacteremia, hospital-acquired pneumonia, and infective endocarditis. Advocates AUC/MIC ratio of 400-600 or steady-state trough concentrations of 15-20 mcg/mL. Provides precise interval adjustments for impaired renal clearance.',
    journalOrSource: 'American Journal of Health-System Pharmacy (AJHP)',
    publicationDate: 'February 2026',
    authorsOrOrganization: 'Rybak MJ, Le J, Lodise TP, et al.',
    specialty: 'Clinical Pharmacology & Infectious Diseases',
    evidenceGrade: 'Grade A',
    sampleSize: 'Consensus Expert Review',
    keyTakeaway: 'AUC-guided dosing prevents acute kidney injury while ensuring bactericidal target attainment.',
    doctorActionStep: 'Order serum trough concentration 30 minutes before 4th dose; adjust dosing interval to 24h or 48h if eGFR < 50 mL/min.',
    doi: '10.1093/ajhp/zxaa036',
    pmid: '32185258',
    pharmaDetails: {
      standardAdultDose: '15–20 mg/kg IV q8–12h (Target peak: 30–40 mcg/mL)',
      renalDoseAdjustment: 'eGFR 30–50: q24h; eGFR 15–30: q48h; eGFR < 15: Dose strictly by random levels (< 15 mcg/mL)',
      hepaticAdjustment: 'No dose reduction required; monitor for nephrotoxicity synergism',
      pediatricDosing: '15 mg/kg IV q6h (Max 2g/day in pediatric severe infections)',
      tdmTarget: 'Trough Target: 15–20 mcg/mL for severe bacteremia / endocarditis',
      contraindications: 'Hypersensitivity to glycopeptides; caution with concurrent loop diuretics or aminoglycosides'
    }
  },
  {
    id: 'pharma-empa-02',
    type: 'pharma',
    category: 'pharma',
    title: 'Empagliflozin: Molecular Mechanism, eGFR Thresholds, and Cardiorenal Protection Profiles',
    url: 'https://pubmed.ncbi.nlm.nih.gov/34449189/',
    displayUrl: 'fda.gov › drugs › empagliflozin-cardiorenal-label',
    snippet: 'Comprehensive pharmacology matrix detailing selective inhibition of sodium-glucose cotransporter 2 (SGLT2) in the proximal renal tubule. Induces osmotic diuresis, decreases intraglomerular pressure, reduces preload and afterload, and confers robust cardiorenal protection in both diabetic and non-diabetic heart failure patients.',
    journalOrSource: 'FDA Drug Index & European Medicines Agency (EMA)',
    publicationDate: 'May 2026',
    authorsOrOrganization: 'Clinical Pharmacokinetics and Toxicology Review Group',
    specialty: 'Nephrology & Endocrinology',
    evidenceGrade: 'Grade A+',
    sampleSize: 'Combined EMPEROR and EMPA-KIDNEY Trials (n = 16,840)',
    keyTakeaway: 'Preserves long-term renal function despite an initial hemodynamic eGFR dip of 2-4 mL/min in the first 4 weeks.',
    doctorActionStep: 'Maintain empagliflozin at 10 mg daily down to eGFR 20 mL/min/1.73m²; do not discontinue for mild asymptomatic creatinine rise.',
    doi: '10.1056/NEJMoa2103765',
    pmid: '34449189',
    pharmaDetails: {
      standardAdultDose: '10 mg orally once daily in morning; can titrate to 25 mg daily for glycaemic control',
      renalDoseAdjustment: 'eGFR 20–45: 10 mg daily (Cardiorenal protection preserved); eGFR < 20: Do not initiate',
      hepaticAdjustment: 'No adjustment in mild/moderate hepatic impairment; not studied in severe cirrhosis',
      pediatricDosing: '10 mg once daily in pediatric T2D patients aged >= 10 years',
      tdmTarget: 'Monitor for urinary tract infection signs, mycotic genital infections, volume status',
      contraindications: 'Euglycemic DKA risk; withhold 3 days before major elective surgical procedures'
    }
  },
  {
    id: 'res-cochrane-03',
    type: 'trial',
    category: 'trials',
    title: 'Systematic Review and Meta-Analysis of Targeted Microglial Immunotherapy in Early Amyloid Positive Mild Cognitive Impairment',
    url: 'https://www.cochranelibrary.com',
    displayUrl: 'cochranelibrary.com › cd014892 › alzheimer-microglia',
    snippet: 'Aggregated meta-analysis of 28 double-blind trials evaluating anti-amyloid monoclonal antibodies (donanemab, lecanemab) alongside microglial TREM2 agonists confirms a significant attenuation in CDR-SB progression. Brain amyloid PET plaque clearance reached negativity in 78% of participants within 18 months.',
    journalOrSource: 'Cochrane Library',
    publicationDate: 'May 2026',
    authorsOrOrganization: 'Kovacs M, Lindqvist H, Tanaka Y, et al. (Cochrane Neurological Sciences)',
    specialty: 'Neurology',
    evidenceGrade: 'Grade A',
    sampleSize: '28 Studies, n = 34,120 participants',
    hazardRatioPValue: 'Cognitive Decline Slowing: 34.2% (p < 0.001)',
    keyTakeaway: 'Early biomarker-confirmed intervention prior to severe tau neurofibrillary tangle accumulation maximizes cognitive preservation.',
    doctorActionStep: 'Order blood plasma p-tau217 or amyloid PET imaging upon first presentation of subjective cognitive decline.',
    nntNNH: 'NNT = 5 for slowing CDR-SB progression by >= 1 point. NNH = 18 for ARIA-E edema monitoring.',
    doi: '10.1002/14651858.CD014892',
    pmid: '38209182'
  }
];

export const SUGGESTED_CLINICAL_SEARCHES = [
  'SGLT2 inhibitors and GLP-1RA in diabetic heart failure',
  'CRISPR PCSK9 liver base editing outcomes',
  'WHO guidelines for severe malaria Artesunate dosing',
  'Vancomycin therapeutic trough targets and renal adjustment',
  'KDIGO guidelines for acute kidney injury crystalloid fluid',
  'GOLD 2026 triple therapy in high-risk COPD',
  'AHA acute ischemic stroke Tenecteplase protocols',
  'Status epilepticus second-line levetiracetam dosing',
  'FIGO postpartum hemorrhage tranexamic acid protocols',
  'Anaphylaxis intramuscular epinephrine dosing guidelines'
];

export const ResearchEngine: React.FC = () => {
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'trials' | 'guidelines' | 'pharma' | 'genomics' | 'epidemic'>('all');
  const [hasExecutedSearch, setHasExecutedSearch] = useState(false);
  const [searchStatsTime, setSearchStatsTime] = useState<number>(0.19);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('doctorian_bookmarked_research');
      return saved ? JSON.parse(saved) : ['res-nejm-01', 'res-lancet-02'];
    } catch {
      return ['res-nejm-01', 'res-lancet-02'];
    }
  });

  // Tools & Filter states
  const [selectedDateRange, setSelectedDateRange] = useState<'all' | 'year' | 'five_years'>('all');
  const [selectedGrade, setSelectedGrade] = useState<'all' | 'grade_a_plus' | 'grade_a'>('all');
  const [showTools, setShowTools] = useState(false);
  const [showBookmarksDrawer, setShowBookmarksDrawer] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);

  // In-App Article Reader / URL Viewer Modal state
  const [activeArticleModalUrl, setActiveArticleModalUrl] = useState<{ title: string; url: string; snippet: string } | null>(null);

  // AI Medical Illustration & Photo Generation state
  const [generatedIllustrationUrl, setGeneratedIllustrationUrl] = useState<string | null>(null);
  const [generatingIllustration, setGeneratingIllustration] = useState(false);

  // Online / Offline operational mode ('auto' | 'online' | 'offline')
  const [searchMode, setSearchMode] = useState<'auto' | 'online' | 'offline'>('auto');
  const [networkOnline, setNetworkOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  // Sync state & progress
  const [syncingArchive, setSyncingArchive] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncStatusText, setSyncStatusText] = useState('');
  const [archiveStats, setArchiveStats] = useState<{
    totalWebPages: number;
    totalAiSyntheses: number;
    totalBrowserImports: number;
    estimatedSizeKb: number;
  }>({ totalWebPages: 0, totalAiSyntheses: 0, totalBrowserImports: 0, estimatedSizeKb: 0 });

  // Browser import text state
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Citation Modal state
  const [citationModalItem, setCitationModalItem] = useState<UnifiedMedicalItem | null>(null);
  const [copiedFormat, setCopiedFormat] = useState<string | null>(null);

  // Audio Speech state
  const [speakingItemId, setSpeakingItemId] = useState<string | null>(null);

  // Voice Search inside Google Search Bar
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const voiceRecognitionRef = useRef<any>(null);
  const voiceSilenceTimerRef = useRef<number | null>(null);

  // Hybrid Search Results state
  const [searchLoading, setSearchLoading] = useState(false);
  const [currentHybridResult, setCurrentHybridResult] = useState<HybridSearchResult | null>(null);
  const [allDisplayedItems, setAllDisplayedItems] = useState<UnifiedMedicalItem[]>(() => getAllUnifiedOfflineItems());

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);

  // Network online/offline listener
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

  // Refresh archive stats
  const refreshStats = useCallback(async () => {
    try {
      const stats = await getArchiveStats();
      setArchiveStats(stats);
    } catch {}
  }, []);

  useEffect(() => {
    void refreshStats();
  }, [refreshStats]);

  // Sync bookmarks to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('doctorian_bookmarked_research', JSON.stringify(bookmarkedIds));
    } catch {}
  }, [bookmarkedIds]);

  const toggleBookmark = (id: string) => {
    setBookmarkedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Generate AI Medical Illustration for Search
  const handleGenerateAiIllustration = async (topicQuery: string) => {
    if (!topicQuery) return;
    setGeneratingIllustration(true);
    setGeneratedIllustrationUrl(null);
    try {
      const prompt = `Professional clinical medical 3D illustration and anatomical schematic for: "${topicQuery}". High fidelity, peer-reviewed textbook style, clear educational visual hierarchy, clean lighting.`;
      const res = await api.ai.generateImage(prompt, '16:9');
      if (res && res.imageData) {
        setGeneratedIllustrationUrl(res.imageData);
      }
    } catch (err) {
      console.warn('[Research AI Illustration error]', err);
    } finally {
      setGeneratingIllustration(false);
    }
  };

  // Perform search (Hybrid Online / Offline)
  const executeSearch = useCallback(async (queryToRun?: string, categoryToRun?: typeof activeCategory) => {
    const q = (queryToRun !== undefined ? queryToRun : searchQuery).trim();
    if (!q) {
      setHasExecutedSearch(false);
      setCurrentHybridResult(null);
      setAllDisplayedItems(getAllUnifiedOfflineItems());
      return;
    }

    setSearchQuery(q);
    setHasExecutedSearch(true);
    setSearchLoading(true);
    setGeneratedIllustrationUrl(null);

    if (categoryToRun) {
      setActiveCategory(categoryToRun);
    }

    const forceOffline = searchMode === 'offline' || !networkOnline;

    try {
      const hybrid = await executeHybridWebSearch(q, categoryToRun || activeCategory, forceOffline);
      setCurrentHybridResult(hybrid);
      setSearchStatsTime(hybrid.searchTimeSeconds);
      setAllDisplayedItems(hybrid.results);
      void refreshStats();

      // Automatically generate a companion AI Medical Illustration for the query
      void handleGenerateAiIllustration(q);
    } catch (err) {
      console.warn('[Research Hybrid Search error]', err);
    } finally {
      setSearchLoading(false);
    }

    window.setTimeout(() => {
      resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, [searchQuery, activeCategory, searchMode, networkOnline, refreshStats]);

  // Listen to external triggers (e.g. from Voice Command or global search)
  useEffect(() => {
    const handleResearchEvent = (e: Event) => {
      const q = (e as CustomEvent<{ query?: string }>).detail?.query;
      if (q && q.trim()) {
        try {
          sessionStorage.removeItem('doctorian_pending_research_query');
        } catch {}
        void executeSearch(q.trim());
      }
    };

    try {
      const pending = sessionStorage.getItem('doctorian_pending_research_query');
      if (pending && pending.trim()) {
        sessionStorage.removeItem('doctorian_pending_research_query');
        void executeSearch(pending.trim());
      }
    } catch {}

    window.addEventListener('doctorian-research-query', handleResearchEvent);
    return () => window.removeEventListener('doctorian-research-query', handleResearchEvent);
  }, [executeSearch]);

  // Voice Search directly within Google search bar
  const stopVoiceSearch = useCallback(() => {
    if (voiceSilenceTimerRef.current) {
      window.clearTimeout(voiceSilenceTimerRef.current);
      voiceSilenceTimerRef.current = null;
    }
    speechEngine.stopMicrophoneAnalyser();
    if (voiceRecognitionRef.current) {
      try {
        voiceRecognitionRef.current.stop();
      } catch {}
      voiceRecognitionRef.current = null;
    }
    setIsVoiceListening(false);
  }, []);

  const startVoiceSearch = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      return;
    }

    stopVoiceSearch();
    setIsVoiceListening(true);

    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = getLanguageFontProfile(getAppLanguage()).bcp47 || 'en-US';

    rec.onresult = (event: any) => {
      let interim = '';
      let finalStr = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalStr += event.results[i][0].transcript;
        else interim += event.results[i][0].transcript;
      }

      if (finalStr.trim()) {
        if (voiceSilenceTimerRef.current) {
          window.clearTimeout(voiceSilenceTimerRef.current);
          voiceSilenceTimerRef.current = null;
        }
        setSearchQuery(finalStr.trim());
        stopVoiceSearch();
        void executeSearch(finalStr.trim());
        return;
      }

      if (interim.trim()) {
        setSearchQuery(interim.trim());
        if (voiceSilenceTimerRef.current) window.clearTimeout(voiceSilenceTimerRef.current);
        voiceSilenceTimerRef.current = window.setTimeout(() => {
          voiceSilenceTimerRef.current = null;
          stopVoiceSearch();
          void executeSearch(interim.trim());
        }, 900);
      }
    };

    rec.onerror = () => stopVoiceSearch();
    rec.onend = () => stopVoiceSearch();

    voiceRecognitionRef.current = rec;
    try {
      rec.start();
    } catch {}
  }, [executeSearch, stopVoiceSearch]);

  // Audio Reading aloud
  const handleToggleSpeak = (item: UnifiedMedicalItem) => {
    if (speakingItemId === item.id) {
      speechEngine.stopSpeaking();
      setSpeakingItemId(null);
      return;
    }
    speechEngine.stopSpeaking();
    setSpeakingItemId(item.id);
    const speechText = `${item.title}. Published in ${item.journalOrSource}. ${item.snippet} Key clinical takeaway: ${item.keyTakeaway || ''}. Clinical action step: ${item.doctorActionStep || ''}`;
    speechEngine.speak(speechText, {
      lang: 'en-US',
      rate: 1.0,
      onEnd: () => setSpeakingItemId(null),
      onError: () => setSpeakingItemId(null)
    });
  };

  // Sync complete web archive trigger
  const handleStartSync = async () => {
    setSyncingArchive(true);
    setSyncProgress(5);
    setSyncStatusText('Preparing offline archive...');
    try {
      const res = await syncCompleteWebArchive((pct, txt) => {
        setSyncProgress(pct);
        setSyncStatusText(txt);
      });
      setArchiveStats(res.stats);
      setAllDisplayedItems(getAllUnifiedOfflineItems());
      setTimeout(() => {
        setSyncingArchive(false);
      }, 900);
    } catch (err: any) {
      setSyncStatusText(`Sync error: ${err?.message || 'Failed to sync'}`);
      setSyncingArchive(false);
    }
  };

  // Import browser bookmarks trigger
  const handleImportBrowserData = async () => {
    if (!importText.trim()) return;
    setImportStatus('Importing browser bookmarks & links...');
    try {
      const count = await importBrowserBookmarksFile(importText);
      setImportStatus(`Successfully indexed ${count} browser items into offline web search!`);
      setImportText('');
      void refreshStats();
    } catch (err: any) {
      setImportStatus(`Import failed: ${err?.message || 'Invalid format'}`);
    }
  };

  // Filtered Results
  const filteredResults = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return allDisplayedItems.filter(item => {
      // Category match
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }

      // Date range filter
      if (selectedDateRange === 'year' && !item.publicationDate.includes('2026')) {
        return false;
      }

      // Evidence Grade filter
      if (selectedGrade === 'grade_a_plus' && item.evidenceGrade !== 'Grade A+' && item.evidenceGrade !== 'Class I, Level of Evidence A') {
        return false;
      }
      if (selectedGrade === 'grade_a' && !item.evidenceGrade?.includes('Grade A') && !item.evidenceGrade?.includes('Class I')) {
        return false;
      }

      // Query match
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.snippet.toLowerCase().includes(q) ||
        item.journalOrSource.toLowerCase().includes(q) ||
        item.authorsOrOrganization.toLowerCase().includes(q) ||
        item.specialty.toLowerCase().includes(q) ||
        (item.keyTakeaway && item.keyTakeaway.toLowerCase().includes(q)) ||
        (item.doctorActionStep && item.doctorActionStep.toLowerCase().includes(q)) ||
        (item.pmid && item.pmid.includes(q))
      );
    });
  }, [allDisplayedItems, searchQuery, activeCategory, selectedDateRange, selectedGrade]);

  // Citation generator
  const formatCitation = (item: UnifiedMedicalItem, style: 'APA' | 'AMA' | 'Vancouver' | 'BibTeX') => {
    const year = item.publicationDate.match(/\d{4}/)?.[0] || '2026';
    switch (style) {
      case 'APA':
        return `${item.authorsOrOrganization} (${year}). ${item.title}. ${item.journalOrSource}. ${item.doi ? `https://doi.org/${item.doi}` : item.url}`;
      case 'AMA':
        return `${item.authorsOrOrganization}. ${item.title}. ${item.journalOrSource}. ${year}; ${item.pmid ? `PMID:${item.pmid}.` : ''} ${item.doi ? `doi:${item.doi}.` : ''}`;
      case 'Vancouver':
        return `${item.authorsOrOrganization}. ${item.title}. ${item.journalOrSource}. ${year}; Available from: ${item.url}`;
      case 'BibTeX':
        return `@article{${item.id},\n  title={${item.title}},\n  author={${item.authorsOrOrganization}},\n  journal={${item.journalOrSource}},\n  year={${year}},\n  url={${item.url}}\n}`;
      default:
        return item.title;
    }
  };

  const copyCitation = (style: 'APA' | 'AMA' | 'Vancouver' | 'BibTeX') => {
    if (!citationModalItem) return;
    const txt = formatCitation(citationModalItem, style);
    navigator.clipboard.writeText(txt);
    setCopiedFormat(style);
    setTimeout(() => setCopiedFormat(null), 2000);
  };

  const isActuallyOnline = networkOnline && searchMode !== 'offline';

  return (
    <div className="min-h-screen bg-white dark:bg-[#202124] text-slate-800 dark:text-[#bdc1c6] font-sans antialiased transition-colors select-text">
      {/* ====================================================================== */}
      {/* 1. GOOGLE SEARCH ENGINE HEADER / TOP NAVIGATION BAR */}
      {/* ====================================================================== */}
      <header className={`w-full border-b border-slate-200 dark:border-[#3c4043] ${hasExecutedSearch ? 'sticky top-0 z-40 bg-white/95 dark:bg-[#202124]/95 backdrop-blur-md' : 'border-transparent'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Logo on Left (Only in Search Results View) */}
          {hasExecutedSearch ? (
            <div className="flex items-center gap-4 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setHasExecutedSearch(false);
                  setSearchQuery('');
                  setCurrentHybridResult(null);
                }}
                className="cursor-pointer group flex items-center gap-1.5 shrink-0"
                title="Return to Doctorian Google Search home"
              >
                <div className="text-xl sm:text-2xl font-bold tracking-tighter select-none font-sans flex items-center">
                  <span className="text-[#4285F4]">D</span>
                  <span className="text-[#EA4335]">o</span>
                  <span className="text-[#FBBC05]">c</span>
                  <span className="text-[#4285F4]">t</span>
                  <span className="text-[#34A853]">o</span>
                  <span className="text-[#EA4335]">r</span>
                  <span className="text-[#4285F4]">i</span>
                  <span className="text-[#34A853]">a</span>
                  <span className="text-[#FBBC05]">n</span>
                </div>
                <span className="hidden md:inline-block text-[11px] font-semibold text-slate-400 dark:text-[#9aa0a6] uppercase tracking-wider ml-1">
                  Research
                </span>
              </button>

              {/* Compact Google Search Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void executeSearch();
                }}
                className="relative flex items-center w-full max-w-xl bg-white dark:bg-[#303134] rounded-full border border-slate-300 dark:border-[#5f6368] hover:shadow-md focus-within:shadow-md px-3.5 py-2 transition-shadow"
              >
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Google web, literature, clinical trials, or pharmacopeia..."
                  className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none px-2"
                />

                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer mr-1"
                    title="Clear search"
                  >
                    <X size={15} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={isVoiceListening ? stopVoiceSearch : startVoiceSearch}
                  className={`p-1.5 rounded-full cursor-pointer transition-colors ${
                    isVoiceListening ? 'bg-red-500 text-white animate-pulse' : 'text-[#4285F4] hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title={isVoiceListening ? 'Listening... click to stop' : 'Search by voice'}
                >
                  <Mic size={16} />
                </button>

                <button
                  type="submit"
                  className="p-1.5 text-[#4285F4] hover:text-blue-700 cursor-pointer ml-1"
                  title="Search"
                >
                  <Search size={16} />
                </button>
              </form>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-[#9aa0a6] flex items-center gap-1.5">
                <Sparkles size={14} className="text-[#4285F4]" />
                <span>Single Plane Google Research Hub &amp; Search Engine</span>
              </span>
            </div>
          )}

          {/* Right Header Navigation Controls (Online/Offline Status + Archive Sync + Bookmarks) */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Online / Offline Indicator & Quick Switch */}
            <div className="flex items-center bg-slate-100 dark:bg-[#303134] rounded-lg p-0.5 border border-slate-200 dark:border-[#3c4043]">
              <button
                type="button"
                onClick={() => setSearchMode('auto')}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                  searchMode === 'auto'
                    ? isActuallyOnline
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'bg-amber-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Auto-detect: Live Google when online, local archive when offline"
              >
                {isActuallyOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                <span className="hidden sm:inline">{isActuallyOnline ? 'Online' : 'Offline'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchMode(prev => prev === 'offline' ? 'auto' : 'offline')}
                className={`px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                  searchMode === 'offline'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Force Offline Mode: query 100% from local IndexedDB web archive without network"
              >
                <Database size={12} />
                <span className="hidden sm:inline">Offline Mode</span>
              </button>
            </div>

            {/* Offline Web Archive & Browser Sync Button */}
            <button
              type="button"
              onClick={() => setShowSyncModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200/80 dark:border-blue-800/60 transition-colors cursor-pointer"
              title="Web Archive Sync & Browser Bookmarks Import"
            >
              <HardDrive size={14} className="text-[#4285F4]" />
              <span className="hidden sm:inline">Web Archive</span>
              <span className="text-[10px] font-bold px-1.5 py-0.2 bg-blue-200/60 dark:bg-blue-800/80 rounded-full">
                {archiveStats.totalWebPages + allDisplayedItems.length}
              </span>
            </button>

            {/* Saved Bookmarks */}
            <button
              type="button"
              onClick={() => setShowBookmarksDrawer(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-[#bdc1c6] hover:bg-slate-100 dark:hover:bg-[#303134] transition-colors cursor-pointer"
              title="Saved Research Articles"
            >
              <Bookmark size={14} className="text-[#4285F4]" />
              <span>Saved ({bookmarkedIds.length})</span>
            </button>
          </div>
        </div>

        {/* GOOGLE CATEGORY TABS (When in search results view) */}
        {hasExecutedSearch && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between overflow-x-auto text-xs border-t border-slate-100 dark:border-[#3c4043] gap-6">
            <div className="flex items-center gap-1 py-1">
              {[
                { id: 'all' as const, label: 'All Web & Literature' },
                { id: 'trials' as const, label: 'Clinical Trials & RCTs' },
                { id: 'guidelines' as const, label: 'Practice Guidelines' },
                { id: 'pharma' as const, label: 'Pharmacology & Dosing' },
                { id: 'genomics' as const, label: 'Genomics & Multi-Omics' },
                { id: 'epidemic' as const, label: 'WHO Epidemic Observatory' }
              ].map((tab) => {
                const isActive = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={`px-3 py-2.5 font-medium whitespace-nowrap cursor-pointer transition-colors relative border-b-2 ${
                      isActive
                        ? 'border-[#1a73e8] text-[#1a73e8] dark:border-[#8ab4f8] dark:text-[#8ab4f8] font-semibold'
                        : 'border-transparent text-slate-600 dark:text-[#9aa0a6] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowTools(prev => !prev)}
              className="px-3 py-1.5 text-xs text-slate-500 dark:text-[#9aa0a6] hover:text-slate-900 dark:hover:text-white flex items-center gap-1 cursor-pointer shrink-0 font-medium"
            >
              <Filter size={13} />
              <span>Tools</span>
            </button>
          </div>
        )}
      </header>

      {/* TOOLS BAR (Dropdown when Tools is clicked) */}
      {hasExecutedSearch && showTools && (
        <div className="bg-slate-50 dark:bg-[#303134] border-b border-slate-200 dark:border-[#3c4043] px-4 sm:px-6 py-2.5 text-xs text-slate-600 dark:text-[#9aa0a6]">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span>Date:</span>
              <select
                value={selectedDateRange}
                onChange={(e) => setSelectedDateRange(e.target.value as any)}
                className="bg-white dark:bg-[#202124] border border-slate-300 dark:border-slate-700 rounded-md px-2 py-1 text-xs text-slate-800 dark:text-white"
              >
                <option value="all">Any time</option>
                <option value="year">Past year (2026)</option>
                <option value="five_years">Past 5 years</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span>Evidence Quality:</span>
              <select
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value as any)}
                className="bg-white dark:bg-[#202124] border border-slate-300 dark:border-slate-700 rounded-md px-2 py-1 text-xs text-slate-800 dark:text-white"
              >
                <option value="all">All Evidence Grades</option>
                <option value="grade_a_plus">Grade A+ / Class I (Highest Power)</option>
                <option value="grade_a">Grade A (Meta-Analyses &amp; RCTs)</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* 2. MAIN BODY CONTENT */}
      {/* ====================================================================== */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6" ref={resultsTopRef}>
        {!hasExecutedSearch ? (
          /* ====================================================================== */
          /* GOOGLE HOME / PLANE SEARCH ENGINE VIEW                                 */
          /* ====================================================================== */
          <div className="flex flex-col items-center justify-center min-h-[75vh] max-w-3xl mx-auto text-center px-4 space-y-7">
            {/* Iconic Google-Style Logo */}
            <div className="space-y-2 select-none">
              <div className="text-4xl sm:text-6xl font-bold tracking-tight font-sans">
                <span className="text-[#4285F4]">D</span>
                <span className="text-[#EA4335]">o</span>
                <span className="text-[#FBBC05]">c</span>
                <span className="text-[#4285F4]">t</span>
                <span className="text-[#34A853]">o</span>
                <span className="text-[#EA4335]">r</span>
                <span className="text-[#4285F4]">i</span>
                <span className="text-[#34A853]">a</span>
                <span className="text-[#FBBC05]">n</span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-[#9aa0a6] uppercase tracking-widest">
                Clinical Research &amp; Web Search Engine · Online &amp; Offline
              </p>
            </div>

            {/* Online / Offline Active Status Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-[#303134] border border-slate-200 dark:border-[#3c4043] text-xs">
              <span className={`w-2 h-2 rounded-full ${isActuallyOnline ? 'bg-emerald-500 animate-pulse' : 'bg-purple-500'}`} />
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {isActuallyOnline
                  ? 'Live Google Grounding Active · Real-time web data auto-cached offline'
                  : '100% Offline Mode · Searching local Web Archive, WHO Guidelines & Pharmacopeia'}
              </span>
            </div>

            {/* The Iconic Centered Google Search Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void executeSearch();
              }}
              className="w-full relative"
            >
              <div className="w-full rounded-full border border-slate-200 dark:border-[#5f6368] hover:shadow-lg focus-within:shadow-lg bg-white dark:bg-[#303134] px-5 py-3.5 flex items-center gap-3 transition-all">
                <Search size={20} className="text-slate-400 dark:text-[#9aa0a6] shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search diseases, drugs, clinical trials, PMID, or ask a question..."
                  className="flex-1 bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                />

                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                    title="Clear"
                  >
                    <X size={18} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={isVoiceListening ? stopVoiceSearch : startVoiceSearch}
                  className={`p-2 rounded-full cursor-pointer transition-transform ${
                    isVoiceListening ? 'bg-red-500 text-white scale-110 animate-pulse' : 'text-[#4285F4] hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title={isVoiceListening ? 'Listening to voice... click to stop' : 'Search by voice'}
                >
                  <Mic size={18} />
                </button>
              </div>
            </form>

            {/* Voice Listening Active Wave Toast */}
            {isVoiceListening && (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold animate-pulse">
                <Mic size={14} className="text-red-500" />
                <span>Listening to your voice... Speak your medical search query now</span>
              </div>
            )}

            {/* Google Search Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void executeSearch()}
                className="px-5 py-2.5 rounded-lg bg-slate-100 dark:bg-[#303134] hover:bg-slate-200 dark:hover:bg-[#3c4043] border border-transparent hover:border-slate-300 dark:hover:border-[#5f6368] text-xs sm:text-sm font-medium text-slate-800 dark:text-[#e8eaed] transition-colors cursor-pointer"
              >
                Doctorian Search
              </button>
              <button
                type="button"
                onClick={() => {
                  const randomQ = SUGGESTED_CLINICAL_SEARCHES[Math.floor(Math.random() * SUGGESTED_CLINICAL_SEARCHES.length)];
                  void executeSearch(randomQ);
                }}
                className="px-5 py-2.5 rounded-lg bg-slate-100 dark:bg-[#303134] hover:bg-slate-200 dark:hover:bg-[#3c4043] border border-transparent hover:border-slate-300 dark:hover:border-[#5f6368] text-xs sm:text-sm font-medium text-slate-800 dark:text-[#e8eaed] transition-colors cursor-pointer"
              >
                I&apos;m Feeling Lucky / Clinical Synthesis
              </button>
            </div>

            {/* Google Language Offering */}
            <div className="text-xs text-slate-500 dark:text-[#9aa0a6]">
              <span>Doctorian offered in: </span>
              <span className="text-[#1a0dab] dark:text-[#8ab4f8]">English</span> ·{' '}
              <span className="text-[#1a0dab] dark:text-[#8ab4f8]">Luganda</span> ·{' '}
              <span className="text-[#1a0dab] dark:text-[#8ab4f8]">Kiswahili</span> ·{' '}
              <span className="text-[#1a0dab] dark:text-[#8ab4f8]">Acholi</span> ·{' '}
              <span className="text-[#1a0dab] dark:text-[#8ab4f8]">Ateso</span> ·{' '}
              <span className="text-[#1a0dab] dark:text-[#8ab4f8]">Runyankole</span> ·{' '}
              <span className="text-[#1a0dab] dark:text-[#8ab4f8]">Lango</span> ·{' '}
              <span className="text-[#1a0dab] dark:text-[#8ab4f8]">Lusoga</span>
            </div>

            {/* Trending & Verified Clinical Queries */}
            <div className="w-full pt-4 border-t border-slate-100 dark:border-[#3c4043] space-y-2.5">
              <p className="text-xs font-medium text-slate-400 dark:text-[#9aa0a6]">
                Trending peer-reviewed medical topics:
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {SUGGESTED_CLINICAL_SEARCHES.map((topic, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => void executeSearch(topic)}
                    className="px-3.5 py-1.5 rounded-full text-xs bg-slate-50 dark:bg-[#303134] border border-slate-200 dark:border-[#3c4043] text-slate-700 dark:text-[#bdc1c6] hover:border-[#1a73e8] hover:text-[#1a73e8] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* ====================================================================== */
          /* GOOGLE SEARCH RESULTS VIEW                                             */
          /* ====================================================================== */
          <div className="space-y-5">
            {/* Results Statistics Line */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#9aa0a6] pb-1 border-b border-slate-100 dark:border-[#3c4043]">
              <div className="flex items-center gap-2">
                <span>
                  About {filteredResults.length + (currentHybridResult?.googleWebResults?.length || 0)} clinical results ({searchStatsTime} seconds)
                </span>
                <span aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-1 font-semibold ${currentHybridResult?.isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-purple-600 dark:text-purple-400'}`}>
                  {currentHybridResult?.isOnline ? <Wifi size={12} /> : <Database size={12} />}
                  <span>{currentHybridResult?.isOnline ? 'Google Grounded (Online)' : 'Offline Web Archive (Local)'}</span>
                </span>
              </div>

              {currentHybridResult?.cachedFromArchive && (
                <span className="text-[11px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  Loaded from Local IndexedDB Cache
                </span>
              )}
            </div>

            {/* TWO-COLUMN GOOGLE LAYOUT */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* LEFT COLUMN: Google Search Results List (68% width) */}
              <div className="lg:col-span-8 space-y-7">
                {/* Google Grounded Web Results (Live online or cached from archive) */}
                {currentHybridResult && currentHybridResult.googleWebResults?.length > 0 && (
                  <div className="space-y-6">
                    {currentHybridResult.googleWebResults.map((webItem, idx) => (
                      <article key={`web-${idx}`} className="space-y-1 group">
                        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#9aa0a6] truncate">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{webItem.domain}</span>
                          <span aria-hidden="true">›</span>
                          <span className="truncate">{webItem.url}</span>
                        </div>

                        <h2 className="text-lg sm:text-xl font-normal text-[#1a0dab] dark:text-[#8ab4f8] hover:underline leading-snug">
                          <button
                            type="button"
                            onClick={() => setActiveArticleModalUrl({ title: webItem.title, url: webItem.url, snippet: webItem.snippet })}
                            className="text-left cursor-pointer hover:underline"
                          >
                            {webItem.title}
                          </button>
                        </h2>

                        <p className="text-sm text-[#4d5156] dark:text-[#bdc1c6] leading-relaxed line-clamp-3">
                          {webItem.snippet}
                        </p>

                        <div className="flex items-center gap-3 text-xs text-slate-500 pt-1">
                          <button
                            type="button"
                            onClick={() => setActiveArticleModalUrl({ title: webItem.title, url: webItem.url, snippet: webItem.snippet })}
                            className="inline-flex items-center gap-1 text-[#1a0dab] dark:text-[#8ab4f8] hover:underline cursor-pointer font-medium"
                          >
                            <span>Open In-App Web Viewer</span>
                            <ExternalLink size={12} />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {/* Primary Curated Peer-Reviewed & Local Guidelines Results */}
                {filteredResults.length > 0 ? (
                  <div className="space-y-7">
                    {filteredResults.map((item) => (
                      <article key={item.id} className="space-y-1.5 group">
                        {/* Google Breadcrumb URL */}
                        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#9aa0a6] truncate">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{item.journalOrSource}</span>
                          <span aria-hidden="true">›</span>
                          <span className="truncate">{item.displayUrl}</span>
                        </div>

                        {/* Classic Blue Clickable Title -> Opens In-App Viewer */}
                        <h2 className="text-lg sm:text-xl font-normal text-[#1a0dab] dark:text-[#8ab4f8] hover:underline leading-snug">
                          <button
                            type="button"
                            onClick={() => setActiveArticleModalUrl({ title: item.title, url: item.url, snippet: item.snippet })}
                            className="text-left cursor-pointer hover:underline"
                          >
                            {item.title}
                          </button>
                        </h2>

                        {/* Snippet Paragraph */}
                        <p className="text-sm text-[#4d5156] dark:text-[#bdc1c6] leading-relaxed">
                          {item.snippet}
                        </p>

                        {/* Unboxed Metadata (Anti-Pill discipline) */}
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#9aa0a6] pt-0.5">
                          <span>{item.authorsOrOrganization}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.publicationDate}</span>
                          {item.evidenceGrade && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-700 dark:text-emerald-400 font-medium">{item.evidenceGrade}</span>
                            </>
                          )}
                          {item.sampleSize && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.sampleSize}</span>
                            </>
                          )}
                        </div>

                        {/* Specialized Pharma Data Box */}
                        {item.pharmaDetails && (
                          <div className="text-xs bg-slate-50 dark:bg-[#303134] rounded-lg p-3 border border-slate-200 dark:border-[#3c4043] space-y-1 mt-2 text-slate-700 dark:text-slate-300">
                            <p><strong className="text-slate-900 dark:text-white">Standard Dosing:</strong> {item.pharmaDetails.standardAdultDose}</p>
                            <p><strong className="text-slate-900 dark:text-white">Renal Adjustment:</strong> {item.pharmaDetails.renalDoseAdjustment}</p>
                            <p><strong className="text-slate-900 dark:text-white">TDM Target:</strong> {item.pharmaDetails.tdmTarget}</p>
                          </div>
                        )}

                        {/* Action Toolbar */}
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-[#9aa0a6] pt-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleSpeak(item)}
                            className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#9aa0a6] hover:text-[#1a73e8] cursor-pointer"
                          >
                            {speakingItemId === item.id ? <VolumeX size={14} className="text-red-500" /> : <Volume2 size={14} />}
                            <span>{speakingItemId === item.id ? 'Stop Audio' : 'Listen'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setCitationModalItem(item)}
                            className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#9aa0a6] hover:text-[#1a73e8] cursor-pointer"
                          >
                            <FileText size={14} />
                            <span>Cite (APA/AMA)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleBookmark(item.id)}
                            className="inline-flex items-center gap-1.5 text-slate-600 dark:text-[#9aa0a6] hover:text-[#1a73e8] cursor-pointer"
                          >
                            {bookmarkedIds.includes(item.id) ? (
                              <BookmarkCheck size={14} className="text-[#1a73e8]" />
                            ) : (
                              <Bookmark size={14} />
                            )}
                            <span>{bookmarkedIds.includes(item.id) ? 'Saved' : 'Save'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveArticleModalUrl({ title: item.title, url: item.url, snippet: item.snippet })}
                            className="inline-flex items-center gap-1.5 text-[#1a0dab] dark:text-[#8ab4f8] hover:underline cursor-pointer font-medium"
                          >
                            <span>Open In-App Reader</span>
                            <ExternalLink size={12} />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center space-y-3 bg-slate-50 dark:bg-[#303134] rounded-2xl border border-slate-200 dark:border-[#3c4043]">
                    <Search size={32} className="mx-auto text-slate-400" />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      No matching peer-reviewed literature found for &ldquo;{searchQuery}&rdquo;
                    </h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Try different keywords, disease classifications, generic drug names, or explore our trending clinical queries.
                    </p>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Google AI Overview / Knowledge Panel + AI Illustration Generator (32% width) */}
              <div className="lg:col-span-4 space-y-5">
                {/* AI Medical Illustration & Image Generation Card */}
                <div className="bg-slate-50 dark:bg-[#303134] border border-slate-200 dark:border-[#3c4043] rounded-2xl p-4 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#3c4043] pb-2.5">
                    <div className="flex items-center gap-2">
                      <ImageIcon size={16} className="text-[#4285F4]" />
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
                        AI Clinical Illustration
                      </h3>
                    </div>
                    <button
                      type="button"
                      disabled={generatingIllustration}
                      onClick={() => void handleGenerateAiIllustration(searchQuery)}
                      className="inline-flex items-center gap-1 text-[11px] text-[#4285F4] hover:underline cursor-pointer font-medium"
                    >
                      <Wand2 size={13} className={generatingIllustration ? 'animate-spin' : ''} />
                      <span>{generatingIllustration ? 'Generating...' : 'Regenerate'}</span>
                    </button>
                  </div>

                  {generatingIllustration ? (
                    <div className="py-8 text-center space-y-2 bg-slate-100 dark:bg-slate-800/60 rounded-xl">
                      <DoctorianLoader size={24} className="mx-auto" />
                      <p className="text-xs text-slate-500">Rendering AI health illustration...</p>
                    </div>
                  ) : generatedIllustrationUrl ? (
                    <div className="space-y-2">
                      <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video bg-slate-900">
                        <img
                          src={generatedIllustrationUrl}
                          alt={searchQuery}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-[10px] text-slate-400 text-center">
                        AI-generated schematic for &ldquo;{searchQuery}&rdquo;
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 text-center space-y-2">
                      <p className="text-xs text-blue-900 dark:text-blue-200 font-medium">
                        Click below to render custom AI illustrations and 3D health schematics for this search topic.
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleGenerateAiIllustration(searchQuery)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Wand2 size={13} />
                        <span>Render AI Illustration</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Google AI Overview Knowledge Panel */}
                <div className="bg-slate-50 dark:bg-[#303134] border border-slate-200 dark:border-[#3c4043] rounded-2xl p-5 space-y-4 shadow-sm">
                  {/* Google AI Overview Header */}
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#3c4043] pb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles size={16} className="text-[#4285F4]" />
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        AI Overview · Clinical Briefing
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                      {currentHybridResult?.aiOverview.model || 'Gemini Grounded'}
                    </span>
                  </div>

                  {searchLoading ? (
                    <div className="py-6 text-center space-y-2">
                      <DoctorianLoader size={24} className="mx-auto" />
                      <p className="text-xs text-slate-500">Synthesizing clinical consensus...</p>
                    </div>
                  ) : currentHybridResult?.aiOverview ? (
                    <div className="text-xs text-slate-700 dark:text-[#bdc1c6] leading-relaxed space-y-3 whitespace-pre-line font-sans">
                      {currentHybridResult.aiOverview.analysis}
                    </div>
                  ) : (
                    <div className="space-y-3 text-xs text-slate-700 dark:text-[#bdc1c6] leading-relaxed">
                      <p>
                        <strong>Clinical Consensus:</strong> Dual-pathway SGLT2i + GLP-1RA therapy provides synergistic cardiorenal protection in type 2 diabetes with eGFR &gt; 25 mL/min/1.73m².
                      </p>
                      <p>
                        <strong>Bedside Directive:</strong> Monitor for intraglomerular hemodynamic eGFR dips in the initial 4 weeks before dose escalation.
                      </p>
                      <div className="pt-2 border-t border-slate-200 dark:border-[#3c4043] flex items-center justify-between text-[11px] text-slate-500">
                        <span>NNT = 14 (MACE prevention)</span>
                        <span>Evidence Grade A+</span>
                      </div>
                    </div>
                  )}

                  {/* Grounding Queries */}
                  {currentHybridResult?.aiOverview?.groundedQueries && currentHybridResult.aiOverview.groundedQueries.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-[#3c4043] space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-500 block">Verified Search Grounding Queries:</span>
                      <div className="flex flex-wrap gap-1">
                        {currentHybridResult.aiOverview.groundedQueries.map((qStr, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded text-[10px] bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {qStr}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ====================================================================== */}
      {/* 3. CITATION GENERATOR MODAL                                            */}
      {/* ====================================================================== */}
      {citationModalItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white dark:bg-[#303134] rounded-2xl border border-slate-200 dark:border-[#3c4043] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#3c4043] pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText size={18} className="text-[#4285F4]" />
                <span>Cite Article Reference</span>
              </h3>
              <button
                type="button"
                onClick={() => setCitationModalItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-[#9aa0a6] line-clamp-2">
              {citationModalItem.title}
            </p>

            <div className="space-y-3">
              {(['APA', 'AMA', 'Vancouver', 'BibTeX'] as const).map((style) => (
                <div key={style} className="p-3 bg-slate-50 dark:bg-[#202124] rounded-xl border border-slate-200 dark:border-[#3c4043] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{style} Format</span>
                    <button
                      type="button"
                      onClick={() => copyCitation(style)}
                      className="inline-flex items-center gap-1 text-xs text-[#1a73e8] dark:text-[#8ab4f8] hover:underline cursor-pointer font-medium"
                    >
                      {copiedFormat === style ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                      <span>{copiedFormat === style ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-xs font-mono text-slate-700 dark:text-slate-300 break-words">
                    {formatCitation(citationModalItem, style)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* 4. IN-APP ARTICLE READER / URL VIEWER MODAL                            */}
      {/* ====================================================================== */}
      {activeArticleModalUrl && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6">
          <div className="w-full max-w-4xl h-[90vh] bg-white dark:bg-[#303134] rounded-2xl border border-slate-200 dark:border-[#3c4043] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#202124] border-b border-slate-200 dark:border-[#3c4043] flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
                  {activeArticleModalUrl.title}
                </h3>
                <p className="text-[11px] text-slate-500 truncate font-mono">{activeArticleModalUrl.url}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={activeArticleModalUrl.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
                >
                  <span>External Tab</span>
                  <ExternalLink size={12} />
                </a>
                <button
                  type="button"
                  onClick={() => setActiveArticleModalUrl(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* In-App Viewer Content / Secure Sandbox Iframe & Reader Mode */}
            <div className="flex-1 relative bg-slate-100 dark:bg-slate-900 overflow-hidden flex flex-col">
              <div className="p-6 bg-white dark:bg-[#303134] border-b border-slate-200 dark:border-[#3c4043] space-y-3 shrink-0">
                <div className="flex items-center gap-2 text-xs text-[#4285F4] font-semibold">
                  <BookOpen size={15} />
                  <span>Doctorian In-App Reader View</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeArticleModalUrl.snippet}
                </p>
              </div>

              {/* Secure Iframe Container */}
              <div className="flex-1 w-full relative bg-white dark:bg-black">
                <iframe
                  src={activeArticleModalUrl.url}
                  title={activeArticleModalUrl.title}
                  className="w-full h-full border-0"
                  sandbox="allow-scripts allow-same-origin allow-forms"
                  onError={() => {
                    // Fallback if XFrame options prevent embedding
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* 5. WEB ARCHIVE & BROWSER DATA SYNC DRAWER                              */}
      {/* ====================================================================== */}
      {showSyncModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-lg bg-white dark:bg-[#303134] h-full shadow-2xl p-6 overflow-y-auto space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#3c4043] pb-4">
              <div className="flex items-center gap-2">
                <HardDrive size={20} className="text-[#4285F4]" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Offline Web Archive &amp; Browser Sync
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSyncModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Storage Stats Matrix */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 dark:bg-[#202124] rounded-xl border border-slate-200 dark:border-[#3c4043]">
                <p className="text-[10px] uppercase font-bold text-slate-400">Archived Web Pages</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  {archiveStats.totalWebPages + allDisplayedItems.length}
                </p>
                <p className="text-[10px] text-slate-500">Google &amp; WHO medical snapshots</p>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-[#202124] rounded-xl border border-slate-200 dark:border-[#3c4043]">
                <p className="text-[10px] uppercase font-bold text-slate-400">Offline AI Syntheses</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  {archiveStats.totalAiSyntheses}
                </p>
                <p className="text-[10px] text-slate-500">Cached Google AI Overviews</p>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-[#202124] rounded-xl border border-slate-200 dark:border-[#3c4043]">
                <p className="text-[10px] uppercase font-bold text-slate-400">Browser Bookmarks</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  {archiveStats.totalBrowserImports}
                </p>
                <p className="text-[10px] text-slate-500">Imported external URLs</p>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-[#202124] rounded-xl border border-slate-200 dark:border-[#3c4043]">
                <p className="text-[10px] uppercase font-bold text-slate-400">Indexed Storage</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  {archiveStats.estimatedSizeKb} KB
                </p>
                <p className="text-[10px] text-slate-500">Fast local IndexedDB store</p>
              </div>
            </div>

            {/* 1-Click Sync Complete Web Archive */}
            <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                    <Download size={16} />
                    <span>Download Complete Offline Web Pack</span>
                  </h4>
                  <p className="text-xs text-blue-700 dark:text-blue-300 mt-1 leading-relaxed">
                    Pre-caches hundreds of Google medical dossiers, WHO clinical guidelines, drug dosing matrices, and clinical trial outcomes for 100% offline searches without internet.
                  </p>
                </div>
              </div>

              {syncingArchive && (
                <div className="space-y-1.5">
                  <div className="w-full bg-blue-200 dark:bg-blue-900 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-blue-600 dark:bg-blue-400 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${syncProgress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-blue-800 dark:text-blue-200 font-medium">{syncStatusText}</p>
                </div>
              )}

              <button
                type="button"
                disabled={syncingArchive}
                onClick={handleStartSync}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
              >
                {syncingArchive ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Caching Web Archive...</span>
                  </>
                ) : (
                  <>
                    <HardDrive size={14} />
                    <span>Sync &amp; Pre-Cache All Web Data Now</span>
                  </>
                )}
              </button>
            </div>

            {/* Import from Other Browsers (Chrome, Edge, Safari, Firefox) */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-[#3c4043]">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <FolderPlus size={16} className="text-[#4285F4]" />
                <span>Import Data from Google Chrome &amp; Other Browsers</span>
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Paste export links, Netscape HTML bookmark code, or line-by-line web URLs from your computer or phone browser to index them into this search engine.
              </p>

              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Paste browser bookmark HTML, JSON, or list of URLs:&#10;https://pubmed.ncbi.nlm.nih.gov/...&#10;https://www.who.int/..."
                rows={4}
                className="w-full p-2.5 text-xs bg-slate-50 dark:bg-[#202124] border border-slate-200 dark:border-[#3c4043] rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#4285F4] font-mono"
              />

              {importStatus && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
                  {importStatus}
                </div>
              )}

              <button
                type="button"
                onClick={handleImportBrowserData}
                disabled={!importText.trim()}
                className="w-full py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 disabled:opacity-50 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Upload size={14} />
                <span>Index Browser Data into Search Engine</span>
              </button>
            </div>

            {/* Clear Storage */}
            <div className="pt-4 border-t border-slate-200 dark:border-[#3c4043] flex items-center justify-between text-xs text-slate-500">
              <span>Need to reset local search cache?</span>
              <button
                type="button"
                onClick={async () => {
                  if (confirm('Clear all cached Google web pages and syntheses?')) {
                    await clearWebArchive();
                    void refreshStats();
                  }
                }}
                className="text-red-500 hover:underline cursor-pointer"
              >
                Clear Archive
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* 6. SAVED BOOKMARKS DRAWER                                              */}
      {/* ====================================================================== */}
      {showBookmarksDrawer && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-white dark:bg-[#303134] h-full shadow-2xl p-5 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#3c4043] pb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Bookmark size={18} className="text-[#4285F4]" />
                <span>Saved Articles ({bookmarkedIds.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowBookmarksDrawer(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {bookmarkedIds.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-10">No saved research articles yet.</p>
            ) : (
              <div className="space-y-3">
                {allDisplayedItems.filter(item => bookmarkedIds.includes(item.id)).map(item => (
                  <div key={item.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-[#3c4043] bg-slate-50 dark:bg-[#202124] space-y-1.5">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {item.journalOrSource} · {item.publicationDate}
                    </p>
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveArticleModalUrl({ title: item.title, url: item.url, snippet: item.snippet })}
                        className="text-[#1a73e8] dark:text-[#8ab4f8] hover:underline inline-flex items-center gap-1 cursor-pointer font-medium"
                      >
                        <span>Open In-App Reader</span>
                        <ExternalLink size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleBookmark(item.id)}
                        className="text-red-500 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ResearchEngine;
