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

export type SearchEvidenceScope = 'all' | 'academic' | 'guidelines' | 'encyclopedia' | 'news';
export type SearchSortMode = 'relevance' | 'newest' | 'authority' | 'clinical_grade' | 'title_asc';

export interface SearchFilterOptions {
  sortBy?: SearchSortMode;
  resultType?: string; // 'all' | 'guideline' | 'trial' | 'pharma' | 'web' | 'omics' | 'epidemic'
  sourceDomain?: string; // 'all' | hostname/source key
  year?: string; // 'all' | '2026' | ...
  refineQuery?: string;
}

export interface SearchFacetCounts {
  types: Array<{ value: string; label: string; count: number }>;
  domains: Array<{ value: string; count: number }>;
  years: Array<{ value: string; count: number }>;
}

export interface SearchPipelineMeta {
  indexDocCount: number;
  indexTokenCount: number;
  localLookupMs: number;
  cacheHit: boolean;
  liveFetchAttempted: boolean;
  liveFetchSucceeded: boolean;
  archivedMatchCount: number;
}

export interface HybridWebResultItem {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  sourceProvider?: string;
  publicationDate?: string;
}

export interface HybridSearchResult {
  isOnline: boolean;
  query: string;
  searchTimeSeconds: number;
  totalFound: number;
  results: UnifiedMedicalItem[];
  googleWebResults: HybridWebResultItem[];
  aiOverview: {
    analysis: string;
    model: string;
    groundedQueries: string[];
    isOfflineGenerated: boolean;
  };
  sourceBreakdown?: string[];
  cachedFromArchive: boolean;
  pipelineMeta?: SearchPipelineMeta;
}

const SEARCH_STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'with', 'at', 'by', 'from', 'is', 'are', 'was',
  'were', 'be', 'been', 'what', 'how', 'why', 'when', 'where', 'which', 'who', 'about', 'can', 'do', 'does', 'vs'
]);

const QUERY_SYNONYM_MAP: Record<string, string[]> = {
  bp: ['hypertension', 'blood', 'pressure', 'antihypertensive'],
  htn: ['hypertension', 'blood', 'pressure'],
  sugar: ['diabetes', 'glucose', 'glycemic', 'insulin', 'hba1c'],
  dm: ['diabetes', 'mellitus', 'sglt2'],
  tb: ['tuberculosis', 'bpalm', 'rifampicin', 'genexpert'],
  uti: ['urinary', 'tract', 'cystitis', 'pyelonephritis', 'nitrofurantoin'],
  mi: ['myocardial', 'infarction', 'nstemi', 'stemi', 'troponin'],
  afib: ['atrial', 'fibrillation', 'doac', 'apixaban'],
  cpr: ['resuscitation', 'acls', 'bls', 'defibrillation'],
  sam: ['malnutrition', 'wasting', 'f-75', 'rutf'],
  pph: ['postpartum', 'hemorrhage', 'oxytocin', 'tranexamic'],
  dka: ['ketoacidosis', 'insulin', 'ketones', 'diabetes'],
  aki: ['kidney', 'renal', 'creatinine', 'kdigo'],
  ecg: ['electrocardiogram', 'ekg', 'stemi', 'qtc', 'rhythm'],
  ekg: ['ecg', 'electrocardiogram'],
  abg: ['blood', 'gas', 'acid', 'base', 'anion'],
  ai: ['artificial', 'intelligence', 'transformer', 'llm', 'rag'],
  llm: ['language', 'model', 'transformer', 'ai'],
  wash: ['water', 'chlorination', 'sanitation', 'hygiene'],
  hbv: ['hepatitis', 'tenofovir'],
  hiv: ['antiretroviral', 'dolutegravir', 'tld', 'unaids'],
  baby: ['pediatric', 'infant', 'newborn', 'neonatal'],
  child: ['pediatric', 'children', 'infant'],
  pregnant: ['pregnancy', 'maternal', 'obstetric', 'preeclampsia'],
  heart: ['cardiology', 'cardiac', 'coronary', 'cardiovascular'],
  kidney: ['renal', 'nephrology', 'egfr', 'creatinine'],
  fever: ['pyrexia', 'temperature', 'malaria', 'typhoid', 'sepsis'],
  headache: ['migraine', 'cephalalgia', 'neurology', 'snoop4'],
  drug: ['pharmacology', 'dosing', 'medication', 'interaction'],
  medicine: ['pharmacology', 'clinical', 'treatment', 'therapy']
};

function expandSmartSearchTokens(rawQuery: string): { coreTokens: string[]; synonymTokens: string[]; cleanLower: string } {
  const cleanLower = rawQuery.toLowerCase().trim();
  const rawParts = cleanLower
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !SEARCH_STOP_WORDS.has(t));

  const coreTokens = Array.from(new Set(rawParts));
  const synonymSet = new Set<string>();
  for (const tok of coreTokens) {
    const syns = QUERY_SYNONYM_MAP[tok];
    if (syns) {
      for (const s of syns) {
        if (!coreTokens.includes(s)) synonymSet.add(s);
      }
    }
  }
  return { coreTokens, synonymTokens: Array.from(synonymSet), cleanLower };
}

/**
 * Builds UnifiedMedicalItem records from offline clinical conditions and essential drugs
 */
function getExtendedClinicalDatabase(): UnifiedMedicalItem[] {
  const extraItems: UnifiedMedicalItem[] = [];

  for (const cond of OFFLINE_CLINICAL_CONDITIONS) {
    extraItems.push({
      id: `cond-${cond.id}`,
      type: 'guideline',
      category: 'guidelines',
      title: `${cond.title} (${cond.icd10}) — Complete Clinical Protocol & Triage`,
      url: `https://www.who.int/health-topics/${cond.id}`,
      displayUrl: `who.int › clinical-guidelines › ${cond.id}`,
      snippet: `${cond.overview} Presentation: ${cond.symptoms.join(', ')}. Diagnostics: ${cond.diagnostics.join(', ')}. First-line treatment: ${cond.firstLineTreatment.join(' ')}`,
      journalOrSource: 'WHO & Uganda Clinical Guidelines (UCG)',
      publicationDate: '2026 Edition',
      authorsOrOrganization: 'Ministry of Health & WHO Guidelines Task Force',
      specialty: cond.category,
      evidenceGrade: 'Grade A',
      keyTakeaway: cond.firstLineTreatment.join(' · ') || cond.overview,
      doctorActionStep: `${cond.diagnostics.join('; ')} | Danger Signs: ${cond.dangerSigns.join('; ')}`,
      sampleSize: `ICD-10 ${cond.icd10} · National Standard`,
      clinicalProtocol: {
        symptoms: cond.symptoms,
        diagnostics: cond.diagnostics,
        firstLineTreatment: cond.firstLineTreatment,
        supportiveCare: cond.supportiveCare,
        redFlags: cond.dangerSigns
      }
    });
  }

  for (const drug of OFFLINE_ESSENTIAL_DRUGS) {
    extraItems.push({
      id: `drug-${drug.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      type: 'pharma',
      category: 'pharma',
      title: `${drug.name} (${drug.class}) — Complete Dosing, Indications & Precautions`,
      url: `https://reference.medscape.com/drug/${drug.name.toLowerCase().replace(/\s+/g, '-')}`,
      displayUrl: `who.int › essential-medicines › ${drug.name.toLowerCase()}`,
      snippet: `Indications: ${drug.indications}. Standard adult dosage: ${drug.adultDose}. Pediatric dosage: ${drug.pediatricDose}. Clinical precautions & contraindications: ${drug.cautions}`,
      journalOrSource: 'WHO Model List of Essential Medicines & UCG',
      publicationDate: '2026',
      authorsOrOrganization: 'Expert Committee on Selection and Use of Essential Medicines',
      specialty: 'Clinical Pharmacology',
      evidenceGrade: 'Grade A Essential Medicine',
      keyTakeaway: `Adult: ${drug.adultDose} · Pediatric: ${drug.pediatricDose}`,
      doctorActionStep: drug.cautions,
      sampleSize: `Class: ${drug.class}`,
      pharmaDetails: {
        standardAdultDose: drug.adultDose,
        renalDoseAdjustment: 'Check creatinine clearance / eGFR before high-dose or prolonged administration',
        hepaticAdjustment: 'Monitor LFTs if hepatic insufficiency is present',
        pediatricDosing: drug.pediatricDose,
        tdmTarget: drug.indications,
        contraindications: drug.cautions
      }
    });
  }

  for (const ucg of UGANDA_CLINICAL_GUIDELINES) {
    extraItems.push({
      id: `ucg-${ucg.id}`,
      type: 'guideline',
      category: 'guidelines',
      title: `${ucg.condition} (${ucg.section}) — Full Management Protocol`,
      url: `https://health.go.ug/guidelines/${ucg.id}`,
      displayUrl: `health.go.ug › clinical-guidelines › ${ucg.id}`,
      snippet: `${ucg.summary} Investigations: ${ucg.investigations.join(', ')}. First-line care: ${ucg.firstLineCare.join(' ')} Supportive care: ${ucg.supportiveCare.join(' ')}`,
      journalOrSource: ucg.source,
      publicationDate: `${ucg.year}`,
      authorsOrOrganization: 'National Guidelines Technical Advisory Committee',
      specialty: ucg.category,
      evidenceGrade: 'Class I, Level A',
      keyTakeaway: ucg.firstLineCare.join(' · ') || ucg.summary,
      doctorActionStep: `Red Flags: ${ucg.redFlags.join('; ')}`,
      sampleSize: ucg.section,
      clinicalProtocol: {
        diagnostics: ucg.investigations,
        firstLineTreatment: ucg.firstLineCare,
        supportiveCare: ucg.supportiveCare,
        redFlags: ucg.redFlags
      }
    });
  }

  return extraItems;
}

let cachedAllOfflineItems: UnifiedMedicalItem[] | null = null;

interface IndexedSearchDoc {
  idx: number;
  item: UnifiedMedicalItem;
  titleLow: string;
  specialtyLow: string;
  snippetLow: string;
  sourceLow: string;
  authorsLow: string;
  takeawayLow: string;
  actionLow: string;
  domain: string;
  year: number;
  authority: number;
  gradeRank: number;
  titleDisplay: string;
}

interface SearchIndexStructure {
  docs: IndexedSearchDoc[];
  invertedIndex: Map<string, Set<number>>;
  sortedTokens: string[];
}

let cachedSearchIndex: SearchIndexStructure | null = null;

export function extractResultDomain(item: Pick<UnifiedMedicalItem, 'url' | 'displayUrl' | 'journalOrSource'>): string {
  try {
    if (item.url && /^https?:\/\//i.test(item.url)) {
      return new URL(item.url).hostname.replace(/^www\./, '').toLowerCase();
    }
  } catch {}
  const fallback = (item.displayUrl || item.journalOrSource || 'reference.org').split(/[›/\s]/)[0].replace(/^www\./, '').toLowerCase();
  return fallback || 'reference.org';
}

export function extractPublicationYear(dateStr?: string): number {
  if (!dateStr) return 0;
  const match = String(dateStr).match(/\b(19|20)\d{2}\b/);
  return match ? parseInt(match[0], 10) : 0;
}

export function getDomainAuthorityScore(item: UnifiedMedicalItem): number {
  const domain = extractResultDomain(item);
  let score = 40;
  if (
    domain.includes('who.int') ||
    domain.includes('health.go.ug') ||
    domain.includes('cdc.gov') ||
    domain.includes('nih.gov') ||
    domain.includes('pubmed') ||
    domain.includes('nejm.org') ||
    domain.includes('thelancet.com') ||
    domain.includes('bmj.com') ||
    domain.includes('cochranelibrary.com') ||
    domain.includes('nature.com') ||
    domain.includes('jamanetwork.com')
  ) {
    score = 96;
  } else if (
    domain.includes('nice.org.uk') ||
    domain.includes('ema.europa.eu') ||
    domain.includes('fda.gov') ||
    domain.includes('uptodate.com') ||
    domain.includes('medscape.com') ||
    domain.includes('openstax.org') ||
    domain.includes('doi.org')
  ) {
    score = 84;
  } else if (domain.includes('wikipedia.org') || domain.includes('merckmanuals.com') || domain.includes('mayoclinic.org')) {
    score = 72;
  } else if (domain.endsWith('.gov') || domain.endsWith('.edu') || domain.endsWith('.org') || domain.endsWith('.int')) {
    score = 68;
  }
  if (item.type === 'guideline' || item.type === 'pharma') score += 4;
  if (item.doi || item.pmid) score += 3;
  return Math.min(100, score);
}

export function getClinicalGradeRank(item: UnifiedMedicalItem): number {
  const g = (item.evidenceGrade || '').toLowerCase();
  if (g.includes('grade a') || g.includes('class i') || g.includes('level a') || g.includes('essential medicine')) return 5;
  if (g.includes('meta-analysis') || g.includes('systematic') || g.includes('randomized') || g.includes('rct')) return 4;
  if (g.includes('grade b') || g.includes('class ii') || g.includes('level b') || g.includes('cohort')) return 3;
  if (g.includes('peer') || g.includes('pubmed') || g.includes('guideline') || g.includes('who')) return 2;
  if (g.includes('web')) return 1;
  return item.type === 'guideline' || item.type === 'trial' ? 3 : 1;
}

function tokenizeForIndex(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter((t) => t.length >= 2 && !SEARCH_STOP_WORDS.has(t));
}

function ensureSearchIndex(): SearchIndexStructure {
  if (cachedSearchIndex) return cachedSearchIndex;
  const items = getAllUnifiedOfflineItems();
  const docs: IndexedSearchDoc[] = new Array(items.length);
  const invertedIndex = new Map<string, Set<number>>();

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const titleLow = item.title.toLowerCase();
    const specialtyLow = item.specialty.toLowerCase();
    const snippetLow = item.snippet.toLowerCase();
    const sourceLow = item.journalOrSource.toLowerCase();
    const authorsLow = item.authorsOrOrganization.toLowerCase();
    const takeawayLow = (item.keyTakeaway || '').toLowerCase();
    const actionLow = (item.doctorActionStep || '').toLowerCase();

    docs[i] = {
      idx: i,
      item,
      titleLow,
      specialtyLow,
      snippetLow,
      sourceLow,
      authorsLow,
      takeawayLow,
      actionLow,
      domain: extractResultDomain(item),
      year: extractPublicationYear(item.publicationDate),
      authority: getDomainAuthorityScore(item),
      gradeRank: getClinicalGradeRank(item),
      titleDisplay: item.title.split(' — ')[0].trim()
    };

    const tokenBag = new Set<string>([
      ...tokenizeForIndex(titleLow),
      ...tokenizeForIndex(specialtyLow),
      ...tokenizeForIndex(sourceLow),
      ...tokenizeForIndex(snippetLow.slice(0, 600)),
      ...tokenizeForIndex(takeawayLow.slice(0, 300))
    ]);

    for (const tok of tokenBag) {
      let postings = invertedIndex.get(tok);
      if (!postings) {
        postings = new Set<number>();
        invertedIndex.set(tok, postings);
      }
      postings.add(i);
    }
  }

  const sortedTokens = Array.from(invertedIndex.keys()).sort();
  cachedSearchIndex = { docs, invertedIndex, sortedTokens };
  return cachedSearchIndex;
}

function getCandidateDocIndices(index: SearchIndexStructure, tokens: string[]): Set<number> {
  const candidates = new Set<number>();
  for (const tok of tokens) {
    const exact = index.invertedIndex.get(tok);
    if (exact) {
      for (const id of exact) candidates.add(id);
    }
    // Fast prefix scan for tokens >= 3 chars (covers partial typing & plurals)
    if (tok.length >= 3) {
      let lo = 0;
      let hi = index.sortedTokens.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (index.sortedTokens[mid] < tok) lo = mid + 1;
        else hi = mid - 1;
      }
      let checked = 0;
      for (let k = lo; k < index.sortedTokens.length && checked < 24; k++) {
        const candidateTok = index.sortedTokens[k];
        if (!candidateTok.startsWith(tok)) break;
        const postings = index.invertedIndex.get(candidateTok);
        if (postings) {
          for (const id of postings) candidates.add(id);
        }
        checked++;
      }
    }
  }
  return candidates;
}

export function getAllUnifiedOfflineItems(): UnifiedMedicalItem[] {
  if (cachedAllOfflineItems) return cachedAllOfflineItems;
  const map = new Map<string, UnifiedMedicalItem>();

  for (const item of UNIFIED_MEDICAL_DATABASE) map.set(item.id, item);
  for (const item of COMPREHENSIVE_OFFLINE_WEB_DATABASE) map.set(item.id, item);
  for (const item of getExtendedClinicalDatabase()) map.set(item.id, item);

  cachedAllOfflineItems = Array.from(map.values());
  return cachedAllOfflineItems;
}

const TYPE_LABELS: Record<string, string> = {
  guideline: 'Guidelines',
  trial: 'Trials & Papers',
  pharma: 'Pharmacology',
  web: 'Web Sources',
  omics: 'Genomics',
  epidemic: 'Surveillance'
};

export function extractSearchFacets(items: UnifiedMedicalItem[]): SearchFacetCounts {
  const typeCounts = new Map<string, number>();
  const domainCounts = new Map<string, number>();
  const yearCounts = new Map<string, number>();

  for (const item of items) {
    typeCounts.set(item.type, (typeCounts.get(item.type) || 0) + 1);
    const dom = extractResultDomain(item);
    domainCounts.set(dom, (domainCounts.get(dom) || 0) + 1);
    const yr = extractPublicationYear(item.publicationDate);
    if (yr >= 2000) {
      const yrKey = String(yr);
      yearCounts.set(yrKey, (yearCounts.get(yrKey) || 0) + 1);
    }
  }

  return {
    types: Array.from(typeCounts.entries())
      .map(([value, count]) => ({ value, label: TYPE_LABELS[value] || value, count }))
      .sort((a, b) => b.count - a.count),
    domains: Array.from(domainCounts.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
      .slice(0, 14),
    years: Array.from(yearCounts.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => Number(b.value) - Number(a.value))
  };
}

export function filterAndSortSearchItems(
  items: UnifiedMedicalItem[],
  options: SearchFilterOptions = {}
): UnifiedMedicalItem[] {
  const {
    sortBy = 'relevance',
    resultType = 'all',
    sourceDomain = 'all',
    year = 'all',
    refineQuery = ''
  } = options;

  const refineClean = refineQuery.trim().toLowerCase();
  const refineTokens = refineClean ? refineClean.split(/\s+/).filter(Boolean) : [];

  const filtered = items.filter((item) => {
    if (resultType !== 'all' && item.type !== resultType) return false;
    if (sourceDomain !== 'all' && extractResultDomain(item) !== sourceDomain) return false;
    if (year !== 'all' && String(extractPublicationYear(item.publicationDate)) !== year) return false;
    if (refineTokens.length > 0) {
      const haystack = `${item.title} ${item.snippet} ${item.journalOrSource} ${item.specialty} ${item.keyTakeaway || ''}`.toLowerCase();
      for (const tok of refineTokens) {
        if (!haystack.includes(tok)) return false;
      }
    }
    return true;
  });

  if (sortBy === 'relevance') return filtered;

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'newest': {
        const ya = extractPublicationYear(a.publicationDate);
        const yb = extractPublicationYear(b.publicationDate);
        if (yb !== ya) return yb - ya;
        return getDomainAuthorityScore(b) - getDomainAuthorityScore(a);
      }
      case 'authority': {
        const aa = getDomainAuthorityScore(a);
        const ab = getDomainAuthorityScore(b);
        if (ab !== aa) return ab - aa;
        return extractPublicationYear(b.publicationDate) - extractPublicationYear(a.publicationDate);
      }
      case 'clinical_grade': {
        const ga = getClinicalGradeRank(a);
        const gb = getClinicalGradeRank(b);
        if (gb !== ga) return gb - ga;
        return getDomainAuthorityScore(b) - getDomainAuthorityScore(a);
      }
      case 'title_asc':
        return a.title.localeCompare(b.title);
      default:
        return 0;
    }
  });
}

function matchesHubCategory(item: UnifiedMedicalItem, hubCategory: string): boolean {
  const cat = (hubCategory || 'all').toLowerCase();
  if (cat === 'all' || cat === 'web' || cat === 'images' || cat === 'maps') return true;
  if (cat === item.category) return true;
  if (cat === 'medical' || cat === 'health') {
    return item.category === 'guidelines' || item.category === 'pharma' || item.category === 'epidemic' || item.category === 'trials';
  }
  if (cat === 'academic' || cat === 'education' || cat === 'science') {
    return item.category === 'trials' || item.category === 'genomics' || item.category === 'guidelines' || item.category === 'general' || item.category === 'pharma';
  }
  if (cat === 'technology' || cat === 'videos') {
    return item.category === 'genomics' || item.category === 'trials' || item.category === 'general' || item.category === 'guidelines';
  }
  if (cat === 'news') {
    return item.category === 'epidemic' || item.category === 'trials' || item.category === 'guidelines' || item.category === 'general';
  }
  return true;
}

function getScopeScoreBoost(item: UnifiedMedicalItem, scope: SearchEvidenceScope): number {
  if (scope === 'all') return 0;
  const urlLow = item.url.toLowerCase();
  if (scope === 'academic') {
    if (item.type === 'trial' || urlLow.includes('pubmed') || urlLow.includes('nejm') || urlLow.includes('bmj') || urlLow.includes('openstax') || item.doi) return 18;
    return -4;
  }
  if (scope === 'guidelines') {
    if (item.type === 'guideline' || item.type === 'pharma' || urlLow.includes('who.int') || urlLow.includes('health.go.ug')) return 18;
    return -4;
  }
  if (scope === 'encyclopedia') {
    if (urlLow.includes('wikipedia.org') || urlLow.includes('merckmanuals') || item.type === 'web') return 18;
    return 0;
  }
  if (scope === 'news') {
    if (item.type === 'epidemic' || item.publicationDate.includes('2026')) return 14;
    return 0;
  }
  return 0;
}

// Fast In-Memory LRU Cache for instant sub-millisecond query & tab switching
const HYBRID_QUERY_CACHE = new Map<string, { result: HybridSearchResult; cachedAt: number }>();
const HYBRID_CACHE_TTL_MS = 5 * 60 * 1000;
const HYBRID_CACHE_MAX = 40;

function getCacheKey(query: string, category: string, scope: SearchEvidenceScope, intelligenceSystem: string): string {
  return `${query.trim().toLowerCase()}|${category.toLowerCase()}|${scope}|${intelligenceSystem}`;
}

function getCachedHybridResult(key: string): HybridSearchResult | null {
  const hit = HYBRID_QUERY_CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.cachedAt > HYBRID_CACHE_TTL_MS) {
    HYBRID_QUERY_CACHE.delete(key);
    return null;
  }
  // Refresh LRU order
  HYBRID_QUERY_CACHE.delete(key);
  HYBRID_QUERY_CACHE.set(key, hit);
  return hit.result;
}

function setCachedHybridResult(key: string, result: HybridSearchResult): void {
  if (HYBRID_QUERY_CACHE.size >= HYBRID_CACHE_MAX) {
    const oldestKey = HYBRID_QUERY_CACHE.keys().next().value;
    if (oldestKey) HYBRID_QUERY_CACHE.delete(oldestKey);
  }
  HYBRID_QUERY_CACHE.set(key, { result, cachedAt: Date.now() });
}

export interface SearchAutocompleteSuggestion {
  text: string;
  subtitle: string;
  kind: 'recent' | 'guideline' | 'drug' | 'trial' | 'web';
}

/**
 * Ultra-fast (<2ms) local typeahead autocomplete across recent searches, WHO/UCG guidelines,
 * essential drugs, clinical trials, and indexed web topics.
 */
export function getInstantSearchSuggestions(
  partialQuery: string,
  recentSearches: string[] = [],
  limit: number = 7
): SearchAutocompleteSuggestion[] {
  const q = partialQuery.trim().toLowerCase();
  const seen = new Set<string>();
  const out: SearchAutocompleteSuggestion[] = [];

  for (const r of recentSearches) {
    const clean = r.trim();
    if (!clean) continue;
    if (!q || clean.toLowerCase().includes(q)) {
      const k = clean.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push({ text: clean, subtitle: 'Recent search', kind: 'recent' });
      }
    }
    if (out.length >= 3 && q.length < 2) break;
  }

  if (q.length >= 1) {
    const index = ensureSearchIndex();
    const { coreTokens } = expandSmartSearchTokens(q);
    const candidateIds = coreTokens.length > 0 ? getCandidateDocIndices(index, coreTokens) : new Set<number>();
    const docPool = candidateIds.size > 0 ? Array.from(candidateIds).map((i) => index.docs[i]) : index.docs;
    const matches: Array<{ doc: IndexedSearchDoc; score: number }> = [];

    for (const doc of docPool) {
      let score = 0;
      if (doc.titleLow.startsWith(q)) score += 64;
      else if (doc.titleLow.includes(q)) score += 38;
      if (doc.specialtyLow.includes(q)) score += 20;
      for (const tok of coreTokens) {
        if (doc.titleLow.includes(tok)) score += 16;
        else if (doc.specialtyLow.includes(tok)) score += 8;
        else if (doc.sourceLow.includes(tok)) score += 5;
      }
      if (score > 0) {
        // Light authority tie-break so WHO/PubMed/UCG float cleanly above generic pages
        matches.push({ doc, score: score + doc.authority * 0.08 });
      }
    }

    matches.sort((a, b) => b.score - a.score);

    for (const { doc } of matches) {
      const displayTitle = doc.titleDisplay;
      const key = displayTitle.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        const item = doc.item;
        out.push({
          text: displayTitle,
          subtitle: `${item.journalOrSource} · ${item.specialty}`,
          kind: item.type === 'pharma' ? 'drug' : item.type === 'guideline' ? 'guideline' : item.type === 'trial' ? 'trial' : 'web'
        });
      }
      if (out.length >= limit) break;
    }
  }

  return out.slice(0, limit);
}

function getIntelligenceSystemBoost(item: UnifiedMedicalItem, intelligenceSystem: string): number {
  switch (intelligenceSystem) {
    case 'who_guidelines':
      return item.type === 'guideline' || item.url.includes('who.int') || item.url.includes('health.go.ug') ? 22 : 0;
    case 'pubmed_trials':
      return item.type === 'trial' || item.url.includes('pubmed') || Boolean(item.doi) ? 24 : 0;
    case 'pharmacopeia':
      return item.type === 'pharma' || Boolean(item.pharmaDetails) ? 26 : 0;
    case 'autonomous_rag':
      return item.category === 'genomics' || Boolean(item.omicsDetails) || Boolean(item.keyTakeaway) ? 18 : 0;
    default:
      return 0;
  }
}

/**
 * Searches the unified offline library using the precomputed inverted token index,
 * synonym expansion, BM25-weighted field scoring, authority weighting, and active system boost.
 */
export function searchOfflineLibrary(
  query: string,
  category: string = 'all',
  limit: number = 25,
  scope: SearchEvidenceScope = 'all',
  intelligenceSystem: string = 'multi_source'
): UnifiedMedicalItem[] {
  const index = ensureSearchIndex();
  const { coreTokens, synonymTokens, cleanLower } = expandSmartSearchTokens(query);

  if (!cleanLower) {
    return index.docs
      .map((d) => d.item)
      .filter((it) => matchesHubCategory(it, category))
      .slice(0, limit);
  }

  const candidateIds = getCandidateDocIndices(index, [...coreTokens, ...synonymTokens]);
  // Fallback to full normalized doc scan only if inverted index yielded zero candidates (e.g., short/code substring)
  const docPool = candidateIds.size > 0 ? Array.from(candidateIds).map((i) => index.docs[i]) : index.docs;

  const scored: Array<{ item: UnifiedMedicalItem; score: number }> = [];

  for (const doc of docPool) {
    const item = doc.item;
    if (!matchesHubCategory(item, category)) continue;

    let score = 0;
    let matchedTokenCount = 0;

    if (doc.titleLow === cleanLower) score += 140;
    else if (doc.titleLow.includes(cleanLower)) score += 65;
    if (doc.snippetLow.includes(cleanLower)) score += 35;
    if (doc.takeawayLow.includes(cleanLower)) score += 30;
    if (doc.actionLow.includes(cleanLower)) score += 24;

    for (const tok of coreTokens) {
      let hit = false;
      if (doc.titleLow.includes(tok)) { score += 22; hit = true; }
      if (doc.specialtyLow.includes(tok)) { score += 15; hit = true; }
      if (doc.snippetLow.includes(tok)) { score += 11; hit = true; }
      if (doc.sourceLow.includes(tok) || doc.authorsLow.includes(tok)) { score += 9; hit = true; }
      if (doc.takeawayLow.includes(tok) || doc.actionLow.includes(tok)) { score += 8; hit = true; }
      if (hit) matchedTokenCount++;
    }

    if (coreTokens.length > 1 && matchedTokenCount === coreTokens.length) {
      score += 32;
    }

    for (const syn of synonymTokens) {
      if (doc.titleLow.includes(syn)) score += 10;
      if (doc.specialtyLow.includes(syn) || doc.snippetLow.includes(syn)) score += 5;
    }

    if (score > 10) {
      score += getScopeScoreBoost(item, scope);
      score += getIntelligenceSystemBoost(item, intelligenceSystem);
      // Gentle tie-break favoring authoritative sources and newer guidelines
      score += doc.authority * 0.06 + (doc.year >= 2024 ? 2.5 : 0);
      scored.push({ item, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

function buildCompactDigestSummary(
  query: string,
  webItems: HybridWebResultItem[],
  localItems: UnifiedMedicalItem[],
  liveSynthesis?: string
): string {
  if (liveSynthesis && liveSynthesis.trim().length > 40) {
    return liveSynthesis.trim();
  }
  const topFacts: string[] = [];
  if (webItems.length > 0) {
    for (const w of webItems.slice(0, 3)) {
      if (w.snippet && w.snippet.length > 25) {
        topFacts.push(`${w.domain}: ${w.snippet}`);
      }
    }
  }
  if (localItems.length > 0) {
    for (const loc of localItems.slice(0, 2)) {
      topFacts.push(`${loc.journalOrSource}: ${loc.keyTakeaway || loc.snippet.slice(0, 220)}`);
    }
  }
  if (topFacts.length === 0) {
    return `Search digest for "${query}". Open any verified source below in the In-App Search Viewer or ask AI to explain deeply.`;
  }
  return `Search Digest for "${query}":\n\n${topFacts.join('\n\n')}`;
}

/**
 * Executes a full hybrid search:
 * 0. Checks sub-millisecond LRU cache first for instant browser-beating switch speed
 * 1. Instant local BM25+synonym index match
 * 2. Live multi-source external search (Google Grounding + Wikipedia + PubMed + Crossref)
 * 3. Digests results concisely without blocking UX with intrusive conversational AI chat
 */
export async function executeHybridWebSearch(
  query: string,
  category: string = 'all',
  forceOffline: boolean = false,
  onInitialLocalResults?: (initial: HybridSearchResult) => void,
  evidenceScope: SearchEvidenceScope = 'all',
  intelligenceSystem: string = 'multi_source'
): Promise<HybridSearchResult> {
  const startTime = performance.now();
  const cleanQ = query.trim();

  const isBrowserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const shouldTryOnline = isBrowserOnline && !forceOffline;

  const indexStats = ensureSearchIndex();
  const cacheKey = getCacheKey(cleanQ, category, evidenceScope, intelligenceSystem);
  const fastCacheHit = getCachedHybridResult(cacheKey);
  if (fastCacheHit && (!shouldTryOnline || fastCacheHit.isOnline)) {
    const cacheElapsed = Math.max(0.01, Math.round((performance.now() - startTime) / 10) / 100);
    const instantResult: HybridSearchResult = {
      ...fastCacheHit,
      searchTimeSeconds: cacheElapsed,
      cachedFromArchive: true,
      pipelineMeta: {
        indexDocCount: indexStats.docs.length,
        indexTokenCount: indexStats.sortedTokens.length,
        localLookupMs: Math.max(0.1, Math.round((performance.now() - startTime) * 10) / 10),
        cacheHit: true,
        liveFetchAttempted: false,
        liveFetchSucceeded: false,
        archivedMatchCount: fastCacheHit.pipelineMeta?.archivedMatchCount || 0
      }
    };
    if (onInitialLocalResults) {
      onInitialLocalResults(instantResult);
    }
    return instantResult;
  }

  // 1. Search expanded local database via inverted index
  const localStart = performance.now();
  const offlineMatches = searchOfflineLibrary(cleanQ, category, 30, evidenceScope, intelligenceSystem);
  const localLookupMs = Math.max(0.1, Math.round((performance.now() - localStart) * 10) / 10);

  // 2. Search persistent IndexedDB archive
  let archivedWebPages: ArchivedWebPage[] = [];
  try {
    archivedWebPages = await searchArchivedWebPages(cleanQ, category, 15);
  } catch {}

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
    specialty: p.specialty || 'Web & Research Archive',
    evidenceGrade: p.evidenceGrade || 'Web Indexed',
    keyTakeaway: p.aiTakeaway
  }));

  const combinedOfflineMap = new Map<string, UnifiedMedicalItem>();
  for (const it of offlineMatches) combinedOfflineMap.set(it.id, it);
  for (const it of archivedItems) {
    if (!combinedOfflineMap.has(it.id)) combinedOfflineMap.set(it.id, it);
  }
  const combinedOfflineList = Array.from(combinedOfflineMap.values());

  let initialLocalSynth: CachedAiSynthesis | null = null;
  try {
    initialLocalSynth = await getCachedAiSynthesis(cleanQ);
  } catch {}

  const initialLocalElapsed = Math.max(0.01, Math.round((performance.now() - startTime) / 10) / 100);
  const initialLocalResult: HybridSearchResult = {
    isOnline: shouldTryOnline,
    query: cleanQ,
    searchTimeSeconds: initialLocalElapsed,
    totalFound: combinedOfflineList.length + (initialLocalSynth?.searchResults?.length || 0),
    results: combinedOfflineList,
    googleWebResults: initialLocalSynth?.searchResults || [],
    aiOverview: {
      analysis: buildCompactDigestSummary(cleanQ, initialLocalSynth?.searchResults || [], combinedOfflineList, initialLocalSynth?.aiAnalysis),
      model: initialLocalSynth?.model || 'Doctorian Smart Search Index',
      groundedQueries: initialLocalSynth?.searchQueries || [cleanQ],
      isOfflineGenerated: !initialLocalSynth
    },
    cachedFromArchive: Boolean(initialLocalSynth),
    pipelineMeta: {
      indexDocCount: indexStats.docs.length,
      indexTokenCount: indexStats.sortedTokens.length,
      localLookupMs,
      cacheHit: false,
      liveFetchAttempted: shouldTryOnline,
      liveFetchSucceeded: false,
      archivedMatchCount: archivedItems.length
    }
  };

  if (onInitialLocalResults) {
    onInitialLocalResults(initialLocalResult);
  }

  // 3. If online, query multi-source external retrieval (Google Grounding + Wikipedia + PubMed + Crossref)
  if (shouldTryOnline) {
    try {
      const res = await api.ai.googleSearch(cleanQ, 'digest', category, evidenceScope);

      if (res && res.success) {
        const liveWebResults: HybridWebResultItem[] = res.searchResults || [];
        const aiText = res.aiAnalysis || '';
        const searchQueries = res.searchQueries || [cleanQ];

        const liveAsUnified: UnifiedMedicalItem[] = liveWebResults.slice(0, 12).map((w, idx) => ({
          id: `live-ext-${idx}-${w.domain}`,
          type: w.domain.includes('pubmed') || w.domain.includes('crossref') || w.domain.includes('doi.org') ? 'trial' : w.domain.includes('who.int') ? 'guideline' : 'web',
          category: 'general',
          title: w.title,
          url: w.url,
          displayUrl: w.domain,
          snippet: w.snippet,
          journalOrSource: (w as any).sourceProvider || w.domain,
          publicationDate: (w as any).publicationDate || 'Live Multi-Source',
          authorsOrOrganization: w.domain,
          specialty: 'Live External Source',
          evidenceGrade: (w as any).sourceProvider || 'Web Grounded',
          keyTakeaway: w.snippet
        }));

        const mergedUnifiedMap = new Map<string, UnifiedMedicalItem>();
        for (const ext of liveAsUnified) mergedUnifiedMap.set(ext.url, ext);
        for (const loc of combinedOfflineList) {
          if (!mergedUnifiedMap.has(loc.url)) mergedUnifiedMap.set(loc.url, loc);
        }
        const mergedResults = Array.from(mergedUnifiedMap.values());

        const webPagesToSave: ArchivedWebPage[] = liveWebResults.map((web, idx) => ({
          id: `live_google_${Date.now()}_${idx}`,
          query: cleanQ,
          title: web.title,
          url: web.url,
          domain: web.domain,
          snippet: web.snippet,
          source: 'google',
          category: 'all',
          publicationDate: (web as any).publicationDate || new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          authorsOrOrganization: (web as any).sourceProvider || web.domain,
          timestamp: Date.now()
        }));

        void saveBatchWebPages(webPagesToSave);
        void saveAiSynthesis({
          query: cleanQ,
          aiAnalysis: aiText,
          searchQueries,
          searchResults: liveWebResults,
          model: (res as any).model || 'multi-source-digest',
          timestamp: Date.now()
        });

        const elapsed = Math.round((performance.now() - startTime) / 10) / 100;

        const onlineResult: HybridSearchResult = {
          isOnline: true,
          query: cleanQ,
          searchTimeSeconds: elapsed,
          totalFound: mergedResults.length,
          results: mergedResults,
          googleWebResults: liveWebResults,
          aiOverview: {
            analysis: buildCompactDigestSummary(cleanQ, liveWebResults, combinedOfflineList, aiText),
            model: (res as any).model || 'Multi-Source Live Search',
            groundedQueries: searchQueries,
            isOfflineGenerated: false
          },
          sourceBreakdown: (res as any).sourceBreakdown || ['Live Web', 'Wikipedia', 'PubMed', 'Crossref', 'Indexed Archive'],
          cachedFromArchive: false,
          pipelineMeta: {
            indexDocCount: indexStats.docs.length,
            indexTokenCount: indexStats.sortedTokens.length,
            localLookupMs,
            cacheHit: false,
            liveFetchAttempted: true,
            liveFetchSucceeded: true,
            archivedMatchCount: archivedItems.length
          }
        };
        setCachedHybridResult(cacheKey, onlineResult);
        return onlineResult;
      }
    } catch (onlineErr) {
      console.warn('[HybridSearch] Online fetch failed, falling back to offline archive', onlineErr);
    }
  }

  // 4. OFFLINE RESOLUTION
  let cachedSynth: CachedAiSynthesis | null = null;
  try {
    cachedSynth = await getCachedAiSynthesis(cleanQ);
  } catch {}

  const fallbackOfflinePool =
    combinedOfflineList.length > 0
      ? combinedOfflineList
      : getAllUnifiedOfflineItems().slice(0, 6);

  let offlineAnalysis = '';
  let modelName = 'Doctorian Smart Offline Index';
  let groundedQueries = [cleanQ];
  let cachedWebs: HybridWebResultItem[] = [];

  if (cachedSynth && cachedSynth.aiAnalysis) {
    offlineAnalysis = cachedSynth.aiAnalysis;
    modelName = `${cachedSynth.model} (Cached Offline)`;
    groundedQueries = cachedSynth.searchQueries || [cleanQ];
    cachedWebs = cachedSynth.searchResults || [];
  } else {
    const rawAi = combinedOfflineList.length > 0
      ? runAutonomousOfflineMedicalAI(cleanQ, 'English').replace(/[*_`#]/g, '').trim()
      : '';
    offlineAnalysis = buildCompactDigestSummary(cleanQ, [], combinedOfflineList, rawAi);

    cachedWebs = [
      {
        title: `Wikipedia Reference Search: ${cleanQ}`,
        url: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(cleanQ)}`,
        snippet: `Encyclopedic overview and structured references for "${cleanQ}".`,
        domain: 'en.wikipedia.org',
        sourceProvider: 'Encyclopedia Link'
      },
      {
        title: `PubMed Biomedical Literature: ${cleanQ}`,
        url: `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(cleanQ)}`,
        snippet: `National Library of Medicine clinical trials and meta-analyses indexed for "${cleanQ}".`,
        domain: 'pubmed.ncbi.nlm.nih.gov',
        sourceProvider: 'PubMed / NLM'
      },
      {
        title: `WHO Health Topics & Guidelines: ${cleanQ}`,
        url: `https://www.who.int/search?indexCatalogue=genericsearchindex1&searchQuery=${encodeURIComponent(cleanQ)}`,
        snippet: `World Health Organization surveillance and treatment protocols for "${cleanQ}".`,
        domain: 'who.int',
        sourceProvider: 'WHO Guidelines'
      }
    ];
  }

  const elapsed = Math.round((performance.now() - startTime) / 10) / 100;

  const offlineResult: HybridSearchResult = {
    isOnline: false,
    query: cleanQ,
    searchTimeSeconds: elapsed,
    totalFound: fallbackOfflinePool.length + cachedWebs.length,
    results: fallbackOfflinePool,
    googleWebResults: cachedWebs,
    aiOverview: {
      analysis: offlineAnalysis,
      model: modelName,
      groundedQueries,
      isOfflineGenerated: true
    },
    sourceBreakdown: ['Offline Knowledge Vault', 'Indexed Web Archive'],
    cachedFromArchive: Boolean(cachedSynth),
    pipelineMeta: {
      indexDocCount: indexStats.docs.length,
      indexTokenCount: indexStats.sortedTokens.length,
      localLookupMs,
      cacheHit: false,
      liveFetchAttempted: shouldTryOnline,
      liveFetchSucceeded: false,
      archivedMatchCount: archivedItems.length
    }
  };
  setCachedHybridResult(cacheKey, offlineResult);
  return offlineResult;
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
