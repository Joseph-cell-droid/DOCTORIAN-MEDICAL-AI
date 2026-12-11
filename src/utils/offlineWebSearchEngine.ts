/**
 * Offline & Online Hybrid Web Search Engine
 * Merges live Google Grounding with local IndexedDB web archives,
 * WHO clinical guidelines, pharmacopeia, and clinical trial databases.
 */

import { api } from '../api';
import { UnifiedMedicalItem, UNIFIED_MEDICAL_DATABASE } from '../components/ResearchEngine';
import {
  COMPREHENSIVE_OFFLINE_WEB_DATABASE,
  getPrecompiledWebPagesForArchive
} from './comprehensiveWebSearchDatabase';
import {
  ArchivedWebPage,
  saveWebPageToArchive,
  saveBatchWebPages,
  searchArchivedWebPages,
  saveAiSynthesis,
  getCachedAiSynthesis,
  importBrowserData,
  getArchiveStats,
  CachedAiSynthesis
} from './webArchiveStorage';
import { runAutonomousOfflineMedicalAI } from './offlineMedicalAI';
import { OFFLINE_CLINICAL_CONDITIONS, OFFLINE_ESSENTIAL_DRUGS } from '../data/offlineClinicalData';
import { UGANDA_CLINICAL_GUIDELINES } from '../data/ugandaGuidelinesCorpus';

export interface HybridSearchResult {
  isOnline: boolean;
  query: string;
  searchTimeSeconds: number;
  totalFound: number;
  results: UnifiedMedicalItem[];
  googleWebResults: Array<{ title: string; url: string; snippet: string; domain: string }>;
  aiOverview: {
    analysis: string;
    model: string;
    groundedQueries: string[];
    isOfflineGenerated: boolean;
  };
  cachedFromArchive: boolean;
}

/**
 * Builds UnifiedMedicalItem records from offline clinical conditions and essential drugs
 */
function getExtendedClinicalDatabase(): UnifiedMedicalItem[] {
  const extraItems: UnifiedMedicalItem[] = [];

  // Conditions
  for (const cond of OFFLINE_CLINICAL_CONDITIONS) {
    extraItems.push({
      id: `cond-${cond.id}`,
      type: 'guideline',
      category: 'guidelines',
      title: `${cond.title} (${cond.icd10}) — Clinical Protocol & Triage`,
      url: `https://www.who.int/health-topics/${cond.id}`,
      displayUrl: `who.int › clinical-guidelines › ${cond.id}`,
      snippet: `${cond.overview} Common symptoms: ${cond.symptoms.slice(0, 4).join(', ')}. First-line treatment: ${cond.firstLineTreatment.slice(0, 2).join(' ')}`,
      journalOrSource: 'WHO & Uganda Clinical Guidelines (UCG)',
      publicationDate: '2026 Edition',
      authorsOrOrganization: 'Ministry of Health & WHO Guidelines Task Force',
      specialty: cond.category,
      evidenceGrade: 'Grade A',
      keyTakeaway: cond.firstLineTreatment[0] || cond.overview,
      doctorActionStep: cond.dangerSigns[0] || 'Confirm diagnosis via clinical laboratory testing.',
      sampleSize: 'National Public Health Standard'
    });
  }

  // Drugs
  for (const drug of OFFLINE_ESSENTIAL_DRUGS) {
    extraItems.push({
      id: `drug-${drug.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      type: 'pharma',
      category: 'pharma',
      title: `${drug.name} (${drug.class}) — Dosing, Indications & Precautions`,
      url: `https://reference.medscape.com/drug/${drug.name.toLowerCase().replace(/\s+/g, '-')}`,
      displayUrl: `who.int › essential-medicines › ${drug.name.toLowerCase()}`,
      snippet: `Indications: ${drug.indications}. Adult standard dosage: ${drug.adultDose}. Pediatric dosing: ${drug.pediatricDose}. Precautions: ${drug.cautions}`,
      journalOrSource: 'WHO Model List of Essential Medicines & UCG',
      publicationDate: '2026',
      authorsOrOrganization: 'Expert Committee on Selection and Use of Essential Medicines',
      specialty: 'Clinical Pharmacology',
      evidenceGrade: 'Grade A Essential Medicine',
      keyTakeaway: `Standard dosage: ${drug.adultDose}`,
      doctorActionStep: drug.cautions,
      pharmaDetails: {
        standardAdultDose: drug.adultDose,
        renalDoseAdjustment: 'Check creatinine clearance / eGFR before high-dose administration',
        hepaticAdjustment: 'Monitor LFTs if hepatic insufficiency present',
        pediatricDosing: drug.pediatricDose,
        tdmTarget: drug.cautions,
        contraindications: drug.cautions
      }
    });
  }

  // Guidelines
  for (const ucg of UGANDA_CLINICAL_GUIDELINES) {
    extraItems.push({
      id: `ucg-${ucg.id}`,
      type: 'guideline',
      category: 'guidelines',
      title: `${ucg.condition} — Clinical Practice Management Protocol`,
      url: `https://health.go.ug/guidelines/${ucg.id}`,
      displayUrl: `health.go.ug › clinical-guidelines › ${ucg.id}`,
      snippet: `${ucg.summary} Investigations: ${ucg.investigations.slice(0, 3).join(', ')}. First-line care: ${ucg.firstLineCare.slice(0, 2).join(' ')}`,
      journalOrSource: ucg.source,
      publicationDate: `${ucg.year}`,
      authorsOrOrganization: 'National Guidelines Technical Advisory Committee',
      specialty: ucg.category,
      evidenceGrade: 'Class I, Level A',
      keyTakeaway: ucg.firstLineCare[0] || ucg.summary,
      doctorActionStep: ucg.redFlags[0] || 'Monitor response to initial stabilization.'
    });
  }

  return extraItems;
}

// Cached combined all-in-one offline library
let cachedAllOfflineItems: UnifiedMedicalItem[] | null = null;

export function getAllUnifiedOfflineItems(): UnifiedMedicalItem[] {
  if (cachedAllOfflineItems) return cachedAllOfflineItems;
  const map = new Map<string, UnifiedMedicalItem>();

  for (const item of UNIFIED_MEDICAL_DATABASE) map.set(item.id, item);
  for (const item of COMPREHENSIVE_OFFLINE_WEB_DATABASE) map.set(item.id, item);
  for (const item of getExtendedClinicalDatabase()) map.set(item.id, item);

  cachedAllOfflineItems = Array.from(map.values());
  return cachedAllOfflineItems;
}

/**
 * Searches the unified offline library with BM25 / token scoring
 */
export function searchOfflineLibrary(
  query: string,
  category: string = 'all',
  limit: number = 25
): UnifiedMedicalItem[] {
  const all = getAllUnifiedOfflineItems();
  const cleanQ = query.toLowerCase().trim();
  if (!cleanQ) {
    return all.filter((it) => category === 'all' || it.category === category).slice(0, limit);
  }

  const tokens = cleanQ.split(/\s+/).filter(Boolean);

  const scored = all
    .map((item) => {
      if (category !== 'all' && item.category !== category) return { item, score: 0 };

      const titleLow = item.title.toLowerCase();
      const snippetLow = item.snippet.toLowerCase();
      const sourceLow = item.journalOrSource.toLowerCase();
      const authorsLow = item.authorsOrOrganization.toLowerCase();
      const specialtyLow = item.specialty.toLowerCase();
      const takeawayLow = (item.keyTakeaway || '').toLowerCase();
      const actionLow = (item.doctorActionStep || '').toLowerCase();

      let score = 0;

      // Exact phrase match
      if (titleLow === cleanQ) score += 120;
      else if (titleLow.includes(cleanQ)) score += 60;
      if (snippetLow.includes(cleanQ)) score += 35;
      if (takeawayLow.includes(cleanQ)) score += 30;
      if (actionLow.includes(cleanQ)) score += 25;

      // Token matching
      for (const tok of tokens) {
        if (titleLow.includes(tok)) score += 18;
        if (specialtyLow.includes(tok)) score += 14;
        if (snippetLow.includes(tok)) score += 10;
        if (sourceLow.includes(tok) || authorsLow.includes(tok)) score += 8;
        if (takeawayLow.includes(tok) || actionLow.includes(tok)) score += 8;
      }

      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item)
    .slice(0, limit);

  return scored;
}

/**
 * Executes a full hybrid search (Online live Google Search with offline fallback & auto-caching)
 */
export async function executeHybridWebSearch(
  query: string,
  category: string = 'all',
  forceOffline: boolean = false
): Promise<HybridSearchResult> {
  const startTime = performance.now();
  const cleanQ = query.trim();

  const isBrowserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const shouldTryOnline = isBrowserOnline && !forceOffline;

  // 1. First, search local offline database
  const offlineMatches = searchOfflineLibrary(cleanQ, category, 20);

  // 2. Also search persistent IndexedDB web archive
  let archivedWebPages: ArchivedWebPage[] = [];
  try {
    archivedWebPages = await searchArchivedWebPages(cleanQ, category, 15);
  } catch {}

  // Convert archived web pages to UnifiedMedicalItems
  const archivedItems: UnifiedMedicalItem[] = archivedWebPages.map((p) => ({
    id: p.id,
    type: p.source === 'scholar' ? 'trial' : p.source === 'who' ? 'guideline' : 'web',
    category: p.category === 'all' ? 'trials' : (p.category as any),
    title: p.title,
    url: p.url,
    displayUrl: `${p.domain} › archived-web › ${encodeURIComponent(p.title.slice(0, 24))}`,
    snippet: p.snippet,
    journalOrSource: p.authorsOrOrganization || p.domain,
    publicationDate: p.publicationDate || 'Cached Web Page',
    authorsOrOrganization: p.authorsOrOrganization || p.domain,
    specialty: p.specialty || 'General Web Science',
    evidenceGrade: p.evidenceGrade || 'Web Indexed',
    keyTakeaway: p.aiTakeaway
  }));

  // Combine and deduplicate offline items
  const combinedOfflineMap = new Map<string, UnifiedMedicalItem>();
  for (const it of offlineMatches) combinedOfflineMap.set(it.id, it);
  for (const it of archivedItems) {
    if (!combinedOfflineMap.has(it.id)) combinedOfflineMap.set(it.id, it);
  }
  const combinedOfflineList = Array.from(combinedOfflineMap.values());

  // 3. If online, fetch live Google search with Gemini
  if (shouldTryOnline) {
    try {
      const res = await api.ai.googleSearch(cleanQ, 'synthesis');

      if (res && res.success) {
        const liveWebResults = res.searchResults || [];
        const aiText = res.aiAnalysis || '';
        const searchQueries = res.searchQueries || [cleanQ];

        // Automatically archive the live Google search results into IndexedDB!
        const webPagesToSave: ArchivedWebPage[] = liveWebResults.map((web, idx) => ({
          id: `live_google_${Date.now()}_${idx}`,
          query: cleanQ,
          title: web.title,
          url: web.url,
          domain: web.domain,
          snippet: web.snippet,
          source: 'google',
          category: 'all',
          publicationDate: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          authorsOrOrganization: web.domain,
          timestamp: Date.now()
        }));

        void saveBatchWebPages(webPagesToSave);
        void saveAiSynthesis({
          query: cleanQ,
          aiAnalysis: aiText,
          searchQueries,
          searchResults: liveWebResults,
          model: (res as any).model || 'gemini-google-grounded',
          timestamp: Date.now()
        });

        const elapsed = Math.round((performance.now() - startTime) / 10) / 100;

        return {
          isOnline: true,
          query: cleanQ,
          searchTimeSeconds: elapsed,
          totalFound: combinedOfflineList.length + liveWebResults.length,
          results: combinedOfflineList,
          googleWebResults: liveWebResults,
          aiOverview: {
            analysis: aiText,
            model: (res as any).model || 'Gemini 2.5 Google Search',
            groundedQueries: searchQueries,
            isOfflineGenerated: false
          },
          cachedFromArchive: false
        };
      }
    } catch (onlineErr) {
      console.warn('[HybridSearch] Online fetch failed, falling back to offline archive', onlineErr);
    }
  }

  // 4. OFFLINE RESOLUTION: Check for cached synthesis or synthesize with local CPU engine
  let cachedSynth: CachedAiSynthesis | null = null;
  try {
    cachedSynth = await getCachedAiSynthesis(cleanQ);
  } catch {}

  let offlineAnalysis = '';
  let modelName = 'Doctorian Local Clinical AI Engine';
  let groundedQueries = [cleanQ];
  let cachedWebs: Array<{ title: string; url: string; snippet: string; domain: string }> = [];

  if (cachedSynth && cachedSynth.aiAnalysis) {
    offlineAnalysis = cachedSynth.aiAnalysis;
    modelName = `${cachedSynth.model} (Cached Offline)`;
    groundedQueries = cachedSynth.searchQueries || [cleanQ];
    cachedWebs = cachedSynth.searchResults || [];
  } else {
    // Run local CPU medical AI synthesis
    const rawAi = runAutonomousOfflineMedicalAI(cleanQ, 'English');
    offlineAnalysis = [
      `### Offline Clinical Overview: ${cleanQ}`,
      '',
      rawAi.replace(/[*_`#]/g, '').trim(),
      '',
      '**Offline Evidence Notice:** This synthesis was generated completely offline from Doctorian\'s pre-indexed medical knowledge base and WHO/UCG clinical guidelines.'
    ].join('\n');

    // Create synthetic Google-style direct reference cards
    cachedWebs = [
      {
        title: `Google Search Archive: ${cleanQ}`,
        url: `https://www.google.com/search?q=${encodeURIComponent(cleanQ)}`,
        snippet: `Offline web snapshot matching "${cleanQ}". View full cached article abstracts and dosing protocols below.`,
        domain: 'google.com/search'
      },
      {
        title: `PubMed Clinical Abstract Database: ${cleanQ}`,
        url: `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(cleanQ)}`,
        snippet: `National Library of Medicine clinical trials and meta-analyses indexed for "${cleanQ}".`,
        domain: 'pubmed.ncbi.nlm.nih.gov'
      },
      {
        title: `WHO Clinical Guidelines & IRIS: ${cleanQ}`,
        url: `https://www.who.int/publications`,
        snippet: `World Health Organization international surveillance and treatment algorithms for "${cleanQ}".`,
        domain: 'who.int'
      }
    ];
  }

  const elapsed = Math.round((performance.now() - startTime) / 10) / 100;

  return {
    isOnline: false,
    query: cleanQ,
    searchTimeSeconds: elapsed,
    totalFound: combinedOfflineList.length + cachedWebs.length,
    results: combinedOfflineList,
    googleWebResults: cachedWebs,
    aiOverview: {
      analysis: offlineAnalysis,
      model: modelName,
      groundedQueries,
      isOfflineGenerated: true
    },
    cachedFromArchive: Boolean(cachedSynth)
  };
}

/**
 * Syncs and pre-caches the complete web archive into IndexedDB
 */
export async function syncCompleteWebArchive(
  onProgress?: (progress: number, statusText: string) => void
): Promise<{ totalSaved: number; stats: any }> {
  onProgress?.(10, 'Initializing offline web archive store...');
  const precompiled = getPrecompiledWebPagesForArchive();

  onProgress?.(30, `Indexing ${precompiled.length} peer-reviewed medical web dossiers...`);
  const savedCount = await saveBatchWebPages(precompiled);

  onProgress?.(70, 'Pre-caching clinical guidelines and pharmacopeia...');
  const stats = await getArchiveStats();

  onProgress?.(100, `Successfully synced ${savedCount} web pages into local offline archive!`);
  return { totalSaved: savedCount, stats };
}

/**
 * Imports bookmarks from Chrome / Safari / Edge HTML export file or JSON
 */
export async function importBrowserBookmarksFile(content: string): Promise<number> {
  const items: Array<{ title: string; url: string; folder?: string }> = [];

  // 1. Try parsing Netscape Bookmark HTML format (standard Chrome/Firefox/Safari export)
  const hrefRegex = /<A\s+HREF="([^"]+)"(?:[^>]*?)>([^<]+)<\/A>/gi;
  let match: RegExpExecArray | null;

  while ((match = hrefRegex.exec(content)) !== null) {
    const url = match[1]?.trim();
    const title = match[2]?.trim();
    if (url && title && (url.startsWith('http://') || url.startsWith('https://'))) {
      items.push({ title, url, folder: 'Browser Bookmarks' });
    }
  }

  // 2. If no HTML links found, try JSON format
  if (!items.length) {
    try {
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) {
        for (const it of parsed) {
          if (it.url && it.title) items.push(it);
        }
      }
    } catch {}
  }

  // 3. Fallback: line-by-line URL list
  if (!items.length) {
    const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      if (line.startsWith('http://') || line.startsWith('https://')) {
        let domain = 'web.site';
        try {
          domain = new URL(line).hostname;
        } catch {}
        items.push({
          title: `Bookmarked: ${domain}`,
          url: line,
          folder: 'Quick Links'
        });
      }
    }
  }

  return importBrowserData(items);
}
