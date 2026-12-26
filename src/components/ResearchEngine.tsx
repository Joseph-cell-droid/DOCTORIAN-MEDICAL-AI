import React, { useState, useRef, useEffect, useCallback, useMemo, useDeferredValue, Suspense } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowUp,
  ArrowLeft,
  Search,
  X,
  Copy,
  Check,
  RotateCcw,
  Mic,
  MicOff,
  Plus,
  Columns2,
  ShieldCheck,
  Bookmark,
  Sparkles,
  Bot,
  Moon,
  ExternalLink,
  Undo2,
  Globe,
  Image as ImageIcon,
  Home,
  Play,
  Newspaper,
  GraduationCap,
  ChevronDown,
  Settings,
  User,
  Maximize2,
  Minimize2,
  Zap,
  CloudOff,
  Cloud,
  Dices,
  ArrowRight,
  Flame,
  Cpu,
  Volume2,
  VolumeX,
  Radio,
  Star,
  Loader2,
  BookOpen,
  ZoomIn,
  ZoomOut,
  Contrast,
  Eye,
  Calculator,
  Download,
  History,
  SlidersHorizontal
} from 'lucide-react';
import { api } from '../api';
import { applyVoiceCalibration, speechEngine } from '../utils/speechEngine';
import { parseBrowserVoiceCommand, type BrowserVoiceCommand } from '../utils/smartVoiceRouter';
import {
  isWebSpeechRecognitionAvailable,
  startAudioClipRecorder,
  type RecorderSessionHandle,
} from '../utils/voiceTranslator';
import { getAppLanguage } from '../utils/translations';
import { analyzeUrlSecurity, loadShieldStats, recordShieldEvent } from '../utils/browserSecurity';
import { saveWebPageToArchive, getTopSearchedQueries } from '../utils/webArchiveStorage';
import {
  detectDictionaryIntent,
  type DictionaryLookupResult,
} from '../utils/dictionaryStorage';
import { UNIFIED_MEDICAL_DATABASE } from '../data/medicalSearchCatalog';
import {
  createPageTab,
  createSearchTab,
  getGroupColorClasses,
  loadWorkspaceState,
  saveWorkspaceState,
  type BookmarkEntry,
  type BrowserPreferences,
  type BrowserTab,
  type BrowserTabGroup,
  type BrowserWorkspaceState,
  type DownloadEntry,
  type SearchVertical,
} from '../utils/browserWorkspaceStore';
import type { WorkspaceDrawerSection } from './BrowserWorkspaceDrawer';

const BrowserPagePane = React.lazy(() =>
  import('./BrowserPagePane').then((m) => ({ default: m.BrowserPagePane }))
);
const BrowserWorkspaceDrawer = React.lazy(() =>
  import('./BrowserWorkspaceDrawer').then((m) => ({ default: m.BrowserWorkspaceDrawer }))
);
const BrowserAgentPanel = React.lazy(() =>
  import('./BrowserAgentPanel').then((m) => ({ default: m.BrowserAgentPanel }))
);
const LocalAISetupWizard = React.lazy(() =>
  import('./LocalAISetupWizard').then((m) => ({ default: m.LocalAISetupWizard }))
);

import { evaluateInstantSearchTool, formatSearchBriefMarkdown } from '../utils/quickSearchTools';

// Preserve shared exports for other modules importing from ResearchEngine
export type { UnifiedMedicalItem } from '../data/medicalSearchCatalog';
export { UNIFIED_MEDICAL_DATABASE } from '../data/medicalSearchCatalog';

const CUSTOM_SITES_STORAGE_KEY = 'doctorian_search_quick_sites_v1';
const COMPACT_RESULTS_STORAGE_KEY = 'doctorian_search_compact_v1';

interface QuickSiteEntry {
  id: string;
  name: string;
  url: string;
  brand: 'google' | 'youtube' | 'gmail' | 'maps' | 'wikipedia' | 'drive' | 'playstore' | 'bing' | 'custom';
  custom?: boolean;
}

const DEFAULT_QUICK_SITES: QuickSiteEntry[] = [
  { id: 'site-google', name: 'Google', url: 'https://www.google.com', brand: 'google' },
  { id: 'site-youtube', name: 'YouTube', url: 'https://www.youtube.com', brand: 'youtube' },
  { id: 'site-gmail', name: 'Gmail', url: 'https://mail.google.com', brand: 'gmail' },
  { id: 'site-maps', name: 'Maps', url: 'https://maps.google.com', brand: 'maps' },
  { id: 'site-wiki', name: 'Wikipedia', url: 'https://en.wikipedia.org', brand: 'wikipedia' },
  { id: 'site-drive', name: 'Drive', url: 'https://drive.google.com', brand: 'drive' },
  { id: 'site-play', name: 'Play Store', url: 'https://play.google.com', brand: 'playstore' },
  { id: 'site-bing', name: 'Bing', url: 'https://www.bing.com', brand: 'bing' },
];

const SEARCH_OPERATORS: Array<{ label: string; token: string; hint: string }> = [
  { label: 'WHO', token: 'site:who.int ', hint: 'Search World Health Organization' },
  { label: 'PubMed', token: 'site:pubmed.ncbi.nlm.nih.gov ', hint: 'Search peer-reviewed papers' },
  { label: 'PDF', token: 'filetype:pdf ', hint: 'Find downloadable PDF documents' },
  { label: 'Define', token: 'define: ', hint: 'Instant dictionary definition' },
];

type SourceCategoryKey = 'web' | 'news' | 'academic' | 'books_archive' | 'tech' | 'reference' | 'clinical';

interface SourceItem {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  sourceProvider?: string;
  sourceCategory?: SourceCategoryKey;
  publicationDate?: string;
  sourceType?: 'guideline' | 'who' | 'literature' | 'web' | 'reference';
  thumbnailUrl?: string;
  videoDuration?: string;
  citationsCount?: number;
  starsCount?: number;
  openAccess?: boolean;
  isLiveFeed?: boolean;
}

interface ImageResultItem {
  title: string;
  url: string;
  imageUrl: string;
  thumbnailUrl: string;
  domain: string;
  sourceProvider: string;
  snippet: string;
  width?: number;
  height?: number;
}

interface SearchTurn {
  id: string;
  query: string;
  answer: string;
  isDraftAnswer?: boolean;
  sources: SourceItem[];
  images: ImageResultItem[];
  sourceBreakdown: string[];
  synthesisError?: string | null;
  error?: string | null;
  scope: SearchVertical;
  elapsedMs?: number;
  cachedResult?: boolean;
  timestamp: string;
  poolId?: string;
  page?: number;
  totalResults?: number;
  hasMore?: boolean;
  categoryCounts?: Record<string, number>;
  isLoadingMore?: boolean;
  dictionaryEntry?: DictionaryLookupResult | null;
  embeddedLinkPreview?: { url: string; domain: string; title: string; snippet: string } | null;
  searchMode?: 'digest' | 'research' | 'daily' | 'education';
  progressStage?: { step: string; label: string; detail?: string; pagesRead?: number } | null;
}

const TRENDING_SEARCHES = [
  'World Breaking News Today',
  'Deep Research: Renewable Energy 2026',
  'Define resilience',
  'Open Source AI Models & Coding',
  'Study Guide: Data Structures & Algorithms',
  'Uganda Clinical Guidelines Malaria',
];

const LUCKY_DISCOVERIES = [
  'James Webb Space Telescope latest discoveries and exoplanet atmospheres',
  'How open-source AI agents and fast browsers are changing global knowledge access',
  'WHO essential medicines update and evidence-based primary care protocols',
  'History of the Library of Alexandria and modern digital archives',
  'Global renewable energy breakthroughs and grid battery storage 2026',
];

const TOP_NAV_ITEMS: Array<{
  id: 'home' | 'assistant' | SearchVertical;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'assistant', label: 'AI Assistant', icon: Sparkles },
  { id: 'all', label: 'Web', icon: Globe },
  { id: 'videos', label: 'Videos', icon: Play },
  { id: 'images', label: 'Images', icon: ImageIcon },
  { id: 'news', label: 'News', icon: Newspaper },
  { id: 'academic', label: 'Academic', icon: GraduationCap },
];

const EXTRA_SCOPES: Array<{ id: SearchVertical; label: string; desc: string }> = [
  { id: 'uganda', label: 'Uganda Clinical Guidelines', desc: 'MOH & UCG 2023 protocols' },
  { id: 'who', label: 'WHO & MOH Protocols', desc: 'Global & East African advisories' },
];

function safeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function getSourceLabel(item: SourceItem): string {
  if (item.sourceType === 'guideline') return 'Uganda Clinical Guidelines / MOH';
  if (item.sourceType === 'who') return 'World Health Organization';
  if (item.sourceProvider) return item.sourceProvider;
  return item.domain;
}

const RealAppLogo: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <img
    src="/logo.png"
    alt="Doctorian"
    draggable={false}
    onError={(e) => {
      const img = e.currentTarget;
      if (!img.dataset.fallback) {
        img.dataset.fallback = '1';
        img.src = '/doctorian-logo.png';
      }
    }}
    className={`object-contain select-none rounded-xl ${className}`}
  />
);

const QuickSiteIcon: React.FC<{ brand: QuickSiteEntry['brand']; name: string }> = React.memo(({ brand, name }) => {
  switch (brand) {
    case 'google':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
          <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46c-.28 1.5-1.12 2.77-2.38 3.62v3h3.86c2.25-2.08 3.56-5.14 3.56-8.81Z" />
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.86-3c-1.08.72-2.45 1.16-4.08 1.16-3.13 0-5.78-2.11-6.73-4.96H1.3v3.09C3.28 21.31 7.31 24 12 24Z" />
          <path fill="#FBBC05" d="M5.27 14.29c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.3A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.3 5.38l3.97-3.09Z" />
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.28 2.69 1.3 6.62l3.97 3.09C6.22 6.86 8.87 4.75 12 4.75Z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
          <rect x="2" y="5" width="20" height="14" rx="4.5" fill="#FF0000" />
          <path d="M10 9l5.5 3L10 15V9Z" fill="#ffffff" />
        </svg>
      );
    case 'gmail':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
          <path fill="#4285F4" d="M3 7.5v9c0 .83.67 1.5 1.5 1.5H6V10l-3-2.5Z" />
          <path fill="#34A853" d="M21 7.5v9c0 .83-.67 1.5-1.5 1.5H18V10l3-2.5Z" />
          <path fill="#EA4335" d="M6 10l6 4.5L18 10V6.5l-6 4.5-6-4.5V10Z" />
          <path fill="#FBBC05" d="M18 6.5V10l3-2.5c0-1.15-1.3-1.8-2.2-1.1L18 6.5Z" />
          <path fill="#C5221F" d="M6 6.5V10L3 7.5c0-1.15 1.3-1.8 2.2-1.1L6 6.5Z" />
        </svg>
      );
    case 'maps':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
          <path fill="#EA4335" d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Z" />
          <circle cx="12" cy="9" r="3" fill="#ffffff" />
          <path fill="#34A853" d="M12 12a3 3 0 0 1-3-3H5c0 5.25 7 13 7 13V12Z" fillOpacity="0.65" />
          <path fill="#FBBC05" d="M7.5 14.5L12 22V12a3 3 0 0 1-3-3H5.2c.3 2 1.2 3.9 2.3 5.5Z" fillOpacity="0.55" />
        </svg>
      );
    case 'wikipedia':
      return (
        <span className="font-serif text-[26px] font-bold text-slate-900 leading-none select-none">W</span>
      );
    case 'drive':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
          <path fill="#0066DA" d="M8.5 3.5 2 14.8l3.2 5.7 6.5-11.3L8.5 3.5Z" />
          <path fill="#00AC47" d="M15.5 3.5H8.5l6.5 11.3H22L15.5 3.5Z" />
          <path fill="#FFBA00" d="M5.2 20.5h13.6L22 14.8H8.4l-3.2 5.7Z" />
        </svg>
      );
    case 'playstore':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
          <path fill="#00D2FF" d="M4 3.5v17c0 .5.4.8.8.8.2 0 .3 0 .5-.1l10-9.2L5.3 2.8A.7.7 0 0 0 4 3.5Z" />
          <path fill="#32FF7E" d="m15.3 12-10-9.2 12.1 6.7c.4.2.6.6.6 1s-.2.8-.6 1L15.3 12Z" />
          <path fill="#FFBE0B" d="M15.3 12l2.1 1.2 2.4 1.3c.4.2.6.6.6 1s-.2.8-.6 1l-4.5-4.5Z" />
          <path fill="#FF4D6D" d="m5.3 21.2 10-9.2 2.1 1.2-12.1 8Z" />
        </svg>
      );
    case 'bing':
      return (
        <svg viewBox="0 0 24 24" className="w-7 h-7" aria-hidden="true">
          <path fill="#008373" d="M5 3v14.8l4.5 2.7 8.5-4.8v-4.2l-6.2-2.2 1.8 4.4-4.1 2.3V5.6L5 3Z" />
          <path fill="#00B294" d="M11.8 9.3 18 11.5v4.2l-8.5 4.8L5 17.8l4.5-2.6 4.1-2.3-1.8-3.6Z" />
        </svg>
      );
    default:
      return (
        <span className="font-display text-lg font-bold text-teal-700 dark:text-teal-400 select-none">
          {name.slice(0, 2).toUpperCase()}
        </span>
      );
  }
});

QuickSiteIcon.displayName = 'QuickSiteIcon';

const REMARK_PLUGINS = [remarkGfm];

const SearchAnswerMarkdown: React.FC<{
  answer: string;
  onOpenUrl: (url: string, title?: string) => void;
}> = React.memo(({ answer, onOpenUrl }) => {
  const mdComponents = useMemo(
    () => ({
      p: ({ children }: any) => <p className="leading-[1.74] break-words [overflow-wrap:anywhere] max-w-full">{children}</p>,
      h1: ({ children }: any) => (
        <h3 className="text-[1.15em] font-semibold text-slate-900 dark:text-white pt-3 break-words">{children}</h3>
      ),
      h2: ({ children }: any) => (
        <h3 className="text-[1.1em] font-semibold text-slate-900 dark:text-white pt-3 break-words">{children}</h3>
      ),
      h3: ({ children }: any) => (
        <h4 className="text-[1.02em] font-semibold text-slate-900 dark:text-white pt-2 break-words">{children}</h4>
      ),
      ul: ({ children }: any) => <ul className="list-disc pl-5 space-y-1.5 max-w-full">{children}</ul>,
      ol: ({ children }: any) => <ol className="list-decimal pl-5 space-y-1.5 max-w-full">{children}</ol>,
      li: ({ children }: any) => <li className="leading-[1.68] break-words [overflow-wrap:anywhere]">{children}</li>,
      strong: ({ children }: any) => (
        <strong className="font-semibold text-slate-950 dark:text-white">{children}</strong>
      ),
      a: ({ href, children }: any) => {
        const safe = safeExternalUrl(href);
        if (!safe) return <span className="break-words">{children}</span>;
        return (
          <button
            type="button"
            onClick={() => onOpenUrl(safe, String(children || safe))}
            className="inline text-left text-[#1a0dab] dark:text-[#7ab7ff] underline decoration-[#1a0dab]/30 dark:decoration-[#7ab7ff]/35 underline-offset-2 hover:decoration-current transition-colors cursor-pointer break-words [overflow-wrap:anywhere]"
          >
            {children}
          </button>
        );
      },
      code: ({ children }: any) => (
        <code className="font-mono text-[0.88em] text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800/80 px-1.5 py-0.5 rounded break-words [overflow-wrap:anywhere]">
          {children}
        </code>
      ),
      pre: ({ children }: any) => (
        <pre className="w-full max-w-full overflow-x-auto rounded-lg bg-slate-100 dark:bg-slate-900 p-3 text-[0.85em] border border-slate-200 dark:border-slate-800">
          {children}
        </pre>
      ),
      table: ({ children }: any) => (
        <div className="w-full max-w-full overflow-x-auto my-3 border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left border-collapse text-[0.9em]">{children}</table>
        </div>
      ),
      th: ({ children }: any) => (
        <th className="px-3 py-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 font-semibold">
          {children}
        </th>
      ),
      td: ({ children }: any) => (
        <td className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 break-words">{children}</td>
      ),
    }),
    [onOpenUrl]
  );

  return (
    <div className="w-full max-w-full min-w-0 break-words [overflow-wrap:anywhere]">
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={mdComponents}>
        {answer}
      </ReactMarkdown>
    </div>
  );
});

SearchAnswerMarkdown.displayName = 'SearchAnswerMarkdown';

function findInstantLocalMatches(rawQuery: string): { draft: string; sources: SourceItem[] } {
  const tokens = rawQuery
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
  if (tokens.length === 0) return { draft: '', sources: [] };
  const scored: Array<{ score: number; item: (typeof UNIFIED_MEDICAL_DATABASE)[number] }> = [];
  for (const item of UNIFIED_MEDICAL_DATABASE) {
    const hay = `${item.title} ${item.specialty} ${item.journalOrSource} ${item.snippet}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (item.title.toLowerCase().includes(tok)) score += 3;
      else if (hay.includes(tok)) score += 1;
    }
    if (score >= (tokens.length > 1 ? 2 : 1)) {
      scored.push({ score, item });
    }
  }
  if (scored.length === 0) return { draft: '', sources: [] };
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 3).map((s) => s.item);
  const primary = top[0];
  const draft = `${primary.snippet}${primary.keyTakeaway ? `\n\n**Clinical Highlight:** ${primary.keyTakeaway}` : ''}`;
  const sources: SourceItem[] = top.map((it) => {
    let domain = it.journalOrSource || 'Clinical Guidelines';
    try {
      domain = new URL(it.url).hostname.replace(/^www\./, '');
    } catch {}
    return {
      title: it.title,
      url: it.url,
      snippet: it.snippet,
      domain,
      sourceProvider: it.journalOrSource || 'Clinical Reference',
      publicationDate: it.publicationDate || 'Verified',
      sourceType: it.type === 'guideline' ? 'guideline' : domain.includes('who.int') ? 'who' : 'literature',
    };
  });
  return { draft, sources };
}

function getFollowUpSuggestions(query: string, scope: SearchVertical): string[] {
  const q = query.trim();
  if (!q) return [];
  if (scope === 'uganda' || scope === 'who' || scope === 'academic' || /\b(malaria|fever|pain|hiv|tb|diabetes|hypertension|drug|dose|mg|treatment|guideline|symptom|asthma|pneumonia|sepsis)\b/i.test(q)) {
    return [
      `First-line dosing and duration for ${q}`,
      `Red flags and urgent referral criteria for ${q}`,
      `Latest clinical trials and guideline updates on ${q}`,
    ];
  }
  return [
    `Key facts and practical summary of ${q}`,
    `Compare main options and trade-offs for ${q}`,
    `Latest updates and primary sources on ${q}`,
  ];
}

const SearchTurnArticle = React.memo<{
  turn: SearchTurn;
  isLast: boolean;
  isSearching: boolean;
  copiedTurnId: string | null;
  speakingTurnId: string | null;
  zoomPercent: number;
  highContrast: boolean;
  latestTurnRef: React.RefObject<HTMLDivElement | null>;
  onOpenUrl: (url: string, title?: string, snippet?: string, opts?: { inSplit?: boolean }) => void;
  onRetry: (query: string, scope: SearchVertical) => void;
  onCopy: (turn: SearchTurn) => void;
  onSpeakToggle: (turn: SearchTurn) => void;
  onAskAssistant: (query: string) => void;
  onLoadMore: (turnId: string) => void;
  onOpenDictionaries?: () => void;
  compact?: boolean;
  onExportBrief?: (turn: SearchTurn) => void;
}>(({ turn, isLast, isSearching, copiedTurnId, speakingTurnId, zoomPercent, highContrast, latestTurnRef, onOpenUrl, onRetry, onCopy, onSpeakToggle, onAskAssistant, onLoadMore, onOpenDictionaries, compact = false, onExportBrief }) => {
  const isTurnLoading = isLast && isSearching && !turn.answer && turn.images.length === 0 && !turn.error;
  const isTurnSpeaking = speakingTurnId === turn.id;
  const bodyFontPx = Math.round(15.5 * (zoomPercent / 100) * 10) / 10;
  const titleFontPx = Math.round((compact ? 19 : 22) * (zoomPercent / 100));
  return (
    <article
      ref={isLast ? latestTurnRef : undefined}
      className={`w-full max-w-full min-w-0 overflow-hidden rounded-2xl border break-words [overflow-wrap:anywhere] ${
        compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-6'
      } ${
        highContrast
          ? 'bg-white dark:bg-black border-slate-900 dark:border-white text-black dark:text-white'
          : 'bg-white/88 dark:bg-slate-900/78 backdrop-blur-md border-slate-200/80 dark:border-white/[0.1] shadow-sm'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4 min-w-0">
        <h2
          className={`font-display font-bold tracking-[-0.02em] leading-snug break-words min-w-0 ${
            highContrast ? 'text-black dark:text-white' : 'text-slate-900 dark:text-white'
          }`}
          style={{ fontSize: `${titleFontPx}px`, textWrap: 'balance' }}
        >
          {turn.query}
        </h2>
        {turn.elapsedMs !== undefined && (
          <span className="font-mono tabular-nums text-[11.5px] text-slate-500 dark:text-slate-400 shrink-0">
            {turn.cachedResult ? `Cached (${turn.elapsedMs}ms)` : `${(turn.elapsedMs / 1000).toFixed(2)}s`}
          </span>
        )}
      </div>

      {/* Inline Multilingual Dictionary Card */}
      {turn.dictionaryEntry && (
        <div className="mb-5 rounded-2xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/35 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <BookOpen size={15} className="text-indigo-600 dark:text-indigo-400 self-center" />
              <span className="text-lg font-bold text-slate-900 dark:text-white">{turn.dictionaryEntry.word}</span>
              {turn.dictionaryEntry.phonetic && (
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{turn.dictionaryEntry.phonetic}</span>
              )}
              <span className="text-[11px] uppercase tracking-wide text-indigo-700 dark:text-indigo-300 font-medium">
                {turn.dictionaryEntry.lang}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span>{turn.dictionaryEntry.offlineReady ? 'Saved offline' : turn.dictionaryEntry.source}</span>
              {onOpenDictionaries && (
                <button
                  type="button"
                  onClick={onOpenDictionaries}
                  className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                >
                  All Dictionaries
                </button>
              )}
            </div>
          </div>
          <div className="space-y-2">
            {turn.dictionaryEntry.meanings.slice(0, 3).map((m, mi) => (
              <div key={mi} className="text-[13.5px] leading-relaxed">
                <span className="italic font-semibold text-indigo-700 dark:text-indigo-300 mr-2">{m.partOfSpeech}</span>
                {m.definitions[0]?.definition && (
                  <span className="text-slate-800 dark:text-slate-200">{m.definitions[0].definition}</span>
                )}
                {m.definitions[0]?.example && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic mt-0.5">"{m.definitions[0].example}"</p>
                )}
                {m.synonyms && m.synonyms.length > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    <span className="font-medium">Synonyms:</span> {m.synonyms.slice(0, 6).join(', ')}
                  </p>
                )}
              </div>
            ))}
          </div>
          {turn.dictionaryEntry.translations && Object.keys(turn.dictionaryEntry.translations).length > 0 && (
            <div className="pt-2 border-t border-indigo-200/60 dark:border-indigo-500/20 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {Object.entries(turn.dictionaryEntry.translations).slice(0, 6).map(([code, val]) => (
                <span key={code} className="text-slate-700 dark:text-slate-300">
                  <strong className="uppercase text-indigo-700 dark:text-indigo-300">{code}:</strong> {val}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Embedded URL Link Preview Card */}
      {turn.embeddedLinkPreview && (
        <div className="mb-5 rounded-2xl border border-sky-200/80 dark:border-sky-500/30 bg-sky-50/70 dark:bg-sky-950/35 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 uppercase tracking-wide">
              Link Inspected In-App · {turn.embeddedLinkPreview.domain}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate mt-0.5">
              {turn.embeddedLinkPreview.title}
            </p>
            {turn.embeddedLinkPreview.snippet && (
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">
                {turn.embeddedLinkPreview.snippet}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenUrl(turn.embeddedLinkPreview!.url, turn.embeddedLinkPreview!.title, turn.embeddedLinkPreview!.snippet)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ExternalLink size={12} />
            Open Full Page
          </button>
        </div>
      )}

      {isTurnLoading && (
        <div className="space-y-3 py-2 max-w-[64ch]" role="status" aria-live="polite">
          <div className="flex items-center gap-2 text-[13px] text-teal-700 dark:text-teal-400 font-semibold">
            <Loader2 size={14} className="animate-spin shrink-0" />
            <span>
              {turn.progressStage?.label || 'Searching worldwide web, research papers & references...'}
            </span>
          </div>
          {turn.progressStage?.detail && (
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              {turn.progressStage.detail}
            </p>
          )}
          <div className="h-3.5 w-[92%] rounded bg-slate-200/75 dark:bg-white/10 animate-pulse" />
          <div className="h-3.5 w-[84%] rounded bg-slate-200/65 dark:bg-white/10 animate-pulse" />
          <div className="h-3.5 w-[68%] rounded bg-slate-200/55 dark:bg-white/10 animate-pulse" />
        </div>
      )}

      {turn.error && (
        <div className="py-3 text-[14.5px] text-rose-700 dark:text-rose-300 flex items-center gap-3 flex-wrap">
          <span>{turn.error}</span>
          <button
            type="button"
            onClick={() => onRetry(turn.query, turn.scope)}
            className="inline-flex items-center gap-1 text-slate-900 dark:text-white underline underline-offset-4 hover:opacity-80 cursor-pointer font-medium"
          >
            <RotateCcw size={13} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {turn.synthesisError && !turn.answer && !isTurnLoading && !turn.error && turn.scope !== 'images' && (
        <p className="text-[14px] text-amber-700 dark:text-amber-300/90 mb-4 max-w-[68ch]">
          {turn.synthesisError}
        </p>
      )}

      {turn.scope === 'images' && turn.images.length > 0 && (
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {turn.images.map((img, iIdx) => (
              <figure key={`${img.url}-${iIdx}`} className="group space-y-1.5">
                <button
                  type="button"
                  onClick={() => onOpenUrl(img.url, img.title, img.snippet)}
                  className="block w-full aspect-[4/3] overflow-hidden rounded-xl bg-slate-200/60 dark:bg-slate-800 cursor-pointer"
                >
                  <img
                    src={img.thumbnailUrl}
                    alt={img.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </button>
                <figcaption className="text-[12px] leading-snug text-slate-700 dark:text-slate-300 line-clamp-1">
                  {img.title}
                </figcaption>
                <p className="text-[11px] text-slate-500">{img.sourceProvider}</p>
              </figure>
            ))}
          </div>
          {turn.hasMore && (
            <button
              type="button"
              disabled={turn.isLoadingMore}
              onClick={() => onLoadMore(turn.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.1] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-60"
            >
              {turn.isLoadingMore && <Loader2 size={13} className="animate-spin" />}
              <span>{turn.isLoadingMore ? 'Loading more world images...' : 'Load More World Images'}</span>
            </button>
          )}
        </div>
      )}

      {turn.scope === 'images' && !isTurnLoading && turn.images.length === 0 && !turn.error && (
        <p className="text-sm text-slate-500">No open-licensed world images matched this query.</p>
      )}

      {turn.answer && (
        <div
          className={`w-full max-w-full min-w-0 leading-[1.76] space-y-4 break-words [overflow-wrap:anywhere] ${
            highContrast ? 'text-black dark:text-white font-medium' : 'text-slate-800 dark:text-slate-200'
          }`}
          style={{ fontSize: `${bodyFontPx}px` }}
        >
          {turn.isDraftAnswer && isSearching && (
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
              <Loader2 size={12} className="animate-spin shrink-0" />
              <span>
                {turn.progressStage?.label || 'Reading live sources & synthesizing marathon brief...'}
              </span>
            </p>
          )}
          <SearchAnswerMarkdown answer={turn.answer} onOpenUrl={onOpenUrl} />

          <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-slate-600 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onCopy(turn)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.1] font-medium transition-colors cursor-pointer"
              >
                {copiedTurnId === turn.id ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                <span>{copiedTurnId === turn.id ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSpeakToggle(turn)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer ${
                  isTurnSpeaking
                    ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                    : 'border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.1]'
                }`}
              >
                {isTurnSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
                <span>{isTurnSpeaking ? 'Stop Audio' : 'Read Aloud'}</span>
              </button>
              {onExportBrief && (
                <button
                  type="button"
                  onClick={() => onExportBrief(turn)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.1] font-medium transition-colors cursor-pointer"
                >
                  <Download size={13} />
                  <span>Export .md</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onAskAssistant(turn.query)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-600/25 bg-teal-600/10 hover:bg-teal-600/15 text-teal-700 dark:text-teal-300 font-medium transition-colors cursor-pointer"
              >
                <BookOpen size={13} />
                <span>More details</span>
              </button>
            </div>
            {turn.sourceBreakdown.length > 0 && (
              <span className="text-[12px] text-slate-500 dark:text-slate-400">
                {turn.sourceBreakdown.slice(0, 4).join(' · ')}
              </span>
            )}
          </div>
        </div>
      )}
    </article>
  );
});

SearchTurnArticle.displayName = 'SearchTurnArticle';

const SOURCE_CATEGORY_TABS: Array<{ id: 'all' | SourceCategoryKey; label: string }> = [
  { id: 'all', label: 'All Sources' },
  { id: 'web', label: 'Live Web' },
  { id: 'news', label: 'News' },
  { id: 'academic', label: 'Academic' },
  { id: 'books_archive', label: 'Books & Archive' },
  { id: 'tech', label: 'Tech & Code' },
  { id: 'reference', label: 'Reference' },
  { id: 'clinical', label: 'Clinical' },
];

const PrimarySourcesSection = React.memo<{
  turnId: string;
  sources: SourceItem[];
  totalResults?: number;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  categoryCounts?: Record<string, number>;
  showAllSources: boolean;
  bookmarks: BookmarkEntry[];
  zoomPercent: number;
  highContrast: boolean;
  onToggleShowAll: () => void;
  onLoadMore: (turnId: string) => void;
  onOpenUrl: (url: string, title?: string, snippet?: string, opts?: { inSplit?: boolean }) => void;
  onToggleBookmark: (entry: { title: string; url: string; domain: string }) => void;
}>(({ turnId, sources, totalResults, hasMore, isLoadingMore, categoryCounts, showAllSources, bookmarks, zoomPercent, highContrast, onToggleShowAll, onLoadMore, onOpenUrl, onToggleBookmark }) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | SourceCategoryKey>('all');
  const [filterText, setFilterText] = useState('');
  const [sortBy, setSortBy] = useState<'ranked' | 'citations' | 'stars' | 'recent'>('ranked');
  const deferredFilter = useDeferredValue(filterText);

  useEffect(() => {
    setSelectedCategory('all');
    setFilterText('');
    setSortBy('ranked');
  }, [turnId]);

  const bookmarkedSet = useMemo(() => new Set(bookmarks.map((b) => b.url)), [bookmarks]);

  const liveCounts = useMemo(() => {
    const counts: Record<string, number> = { all: sources.length };
    for (const s of sources) {
      const cat = s.sourceCategory || 'web';
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [sources]);

  const filteredAndSorted = useMemo(() => {
    const q = deferredFilter.trim().toLowerCase();
    let list = sources.filter((src) => {
      if (selectedCategory !== 'all' && (src.sourceCategory || 'web') !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        src.title.toLowerCase().includes(q) ||
        src.domain.toLowerCase().includes(q) ||
        (src.snippet || '').toLowerCase().includes(q) ||
        (src.sourceProvider || '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'citations') {
      list = [...list].sort((a, b) => (b.citationsCount || 0) - (a.citationsCount || 0));
    } else if (sortBy === 'stars') {
      list = [...list].sort((a, b) => (b.starsCount || 0) - (a.starsCount || 0));
    } else if (sortBy === 'recent') {
      list = [...list].sort((a, b) => {
        const ya = parseInt((a.publicationDate || '').match(/\d{4}/)?.[0] || '0', 10);
        const yb = parseInt((b.publicationDate || '').match(/\d{4}/)?.[0] || '0', 10);
        return yb - ya;
      });
    }
    return list;
  }, [sources, selectedCategory, deferredFilter, sortBy]);

  if (sources.length === 0) return null;

  const initialCap = 12;
  const visibleSources = showAllSources ? filteredAndSorted : filteredAndSorted.slice(0, initialCap);
  const pooledTotal = Math.max(sources.length, totalResults || 0);
  const srcTitlePx = Math.round(16 * (zoomPercent / 100));
  const srcBodyPx = Math.round(13.5 * (zoomPercent / 100) * 10) / 10;

  return (
    <section
      className={`mt-6 w-full max-w-full min-w-0 overflow-hidden rounded-xl border p-4 sm:p-6 break-words [overflow-wrap:anywhere] ${
        highContrast
          ? 'bg-white dark:bg-black border-slate-900 dark:border-white text-black dark:text-white'
          : 'bg-white/84 dark:bg-slate-900/74 backdrop-blur-md border-slate-200/80 dark:border-white/[0.1] shadow-[0_6px_24px_rgba(15,23,42,0.05)]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 min-w-0">
        <h3 className={`text-[13px] font-semibold ${highContrast ? 'text-black dark:text-white' : 'text-slate-700 dark:text-slate-200'}`}>
          World Sources &amp; Live Index
        </h3>
        <span className="font-mono tabular-nums text-[12px] text-slate-500 dark:text-slate-400">
          Showing {filteredAndSorted.length} of {pooledTotal} indexed sources
        </span>
      </div>

      {/* Category Filter Tabs across all world data domains */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-3 mb-4 border-b border-slate-100 dark:border-white/[0.07] text-[12px]">
        {SOURCE_CATEGORY_TABS.map((cat) => {
          const count = cat.id === 'all' ? sources.length : liveCounts[cat.id] || categoryCounts?.[cat.id] || 0;
          if (cat.id !== 'all' && count === 0) return null;
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-teal-700/12 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Fast Filter & Sort Controls for large result pools */}
      {sources.length > 6 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-5">
          <div className="relative flex-1 min-w-0">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter loaded sources by title, domain, or keyword..."
              className="w-full h-8 pl-8 pr-7 rounded-lg bg-slate-50/90 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.1] text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-teal-600"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Clear filter"
              >
                <X size={12} />
              </button>
            )}
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            aria-label="Sort sources"
            className="h-8 px-2.5 rounded-lg bg-slate-50/90 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.1] text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-teal-600 cursor-pointer"
          >
            <option value="ranked">Sort: Best Ranked</option>
            <option value="recent">Sort: Most Recent</option>
            <option value="citations">Sort: Most Cited</option>
            <option value="stars">Sort: GitHub Stars</option>
          </select>
        </div>
      )}

      <ol className="space-y-5">
        {visibleSources.map((src, idx) => {
          const safeHref = safeExternalUrl(src.url);
          const isBookmarked = bookmarkedSet.has(src.url);
          return (
            <li key={`${src.url}-${idx}`} className="group flex items-start gap-3.5">
              {src.thumbnailUrl && (
                <button
                  type="button"
                  onClick={() => safeHref && onOpenUrl(safeHref, src.title, src.snippet)}
                  className="relative w-24 sm:w-28 aspect-video rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0 mt-1 cursor-pointer"
                >
                  <img
                    src={src.thumbnailUrl}
                    alt={src.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                  />
                  {src.videoDuration && (
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-white">
                      {src.videoDuration}
                    </span>
                  )}
                </button>
              )}

              <div className="min-w-0 flex-1">
                <div className="text-[12px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 mb-0.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{getSourceLabel(src)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[220px]">{src.domain}</span>
                  {src.publicationDate && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{src.publicationDate}</span>
                    </>
                  )}
                  {typeof src.citationsCount === 'number' && src.citationsCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{src.citationsCount.toLocaleString()} citations</span>
                    </>
                  )}
                  {typeof src.starsCount === 'number' && src.starsCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                        <Star size={11} className="text-amber-500 fill-current" />
                        {src.starsCount.toLocaleString()}
                      </span>
                    </>
                  )}
                  {src.openAccess && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">Open Access</span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-start gap-2 min-w-0">
                  {safeHref ? (
                    <button
                      type="button"
                      onClick={() => onOpenUrl(safeHref, src.title, src.snippet)}
                      style={{ fontSize: `${srcTitlePx}px` }}
                      className="text-left leading-snug font-semibold text-teal-800 dark:text-teal-300 hover:underline cursor-pointer break-words [overflow-wrap:anywhere] min-w-0 flex-1"
                    >
                      {src.title}
                    </button>
                  ) : (
                    <span
                      style={{ fontSize: `${srcTitlePx}px` }}
                      className={`leading-snug font-semibold break-words min-w-0 flex-1 ${highContrast ? 'text-black dark:text-white' : 'text-slate-900 dark:text-slate-100'}`}
                    >
                      {src.title}
                    </span>
                  )}
                  {safeHref && (
                    <span className="inline-flex items-center gap-1 pt-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenUrl(safeHref, src.title, src.snippet)}
                        title="Browse page inside Doctorian"
                        className="px-2 py-0.5 rounded border border-teal-600/30 bg-teal-600/8 hover:bg-teal-600/15 text-teal-800 dark:text-teal-300 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Browse
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenUrl(safeHref, src.title, src.snippet, { inSplit: true })}
                        title="Open in split screen"
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Columns2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBookmark({ title: src.title, url: safeHref, domain: src.domain })}
                        title={isBookmarked ? 'Remove bookmark' : 'Bookmark'}
                        className="p-1 rounded-md text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Bookmark size={13} className={isBookmarked ? 'fill-current text-teal-700 dark:text-teal-400' : ''} />
                      </button>
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open externally"
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
                      >
                        <ExternalLink size={12} />
                      </a>
                    </span>
                  )}
                </div>

                {src.snippet && (
                  <p
                    style={{ fontSize: `${srcBodyPx}px` }}
                    className={`leading-relaxed mt-1 break-words [overflow-wrap:anywhere] ${
                      highContrast ? 'text-black dark:text-white' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {src.snippet}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {filteredAndSorted.length === 0 && (
        <p className="text-sm text-slate-500 py-4">No sources match this filter.</p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        {filteredAndSorted.length > initialCap && (
          <button
            type="button"
            onClick={onToggleShowAll}
            className="inline-flex items-center px-4 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.1] text-[12.5px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            {showAllSources ? 'Show top 12' : `Expand all ${filteredAndSorted.length} loaded`}
          </button>
        )}

        {hasMore && (
          <button
            type="button"
            disabled={isLoadingMore}
            onClick={() => onLoadMore(turnId)}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 disabled:opacity-60 text-white text-[12.5px] font-semibold transition-colors cursor-pointer"
          >
            {isLoadingMore ? <Loader2 size={13} className="animate-spin" /> : <Globe size={13} />}
            <span>{isLoadingMore ? 'Crawling more global sources...' : 'Load More World Results'}</span>
          </button>
        )}
      </div>
    </section>
  );
});

PrimarySourcesSection.displayName = 'PrimarySourcesSection';

const GROUP_COLORS: BrowserTabGroup['color'][] = ['blue', 'emerald', 'amber', 'violet', 'rose', 'slate'];

export interface ResearchEngineProps {
  onNavigate?: (view: any) => void;
  onOpenProfile?: () => void;
}

export const ResearchEngine: React.FC<ResearchEngineProps> = React.memo(({ onNavigate, onOpenProfile }) => {
  const [workspace, setWorkspace] = useState<BrowserWorkspaceState>(() => loadWorkspaceState());
  const [tabTurns, setTabTurns] = useState<Record<string, SearchTurn[]>>({});
  const [queryInput, setQueryInput] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [showAllSources, setShowAllSources] = useState(false);
  const [searchMode, setSearchMode] = useState<'digest' | 'research' | 'daily' | 'education'>('research');

  // Speed & Predictive Autocomplete
  const deferredQueryInput = useDeferredValue(queryInput);
  const [autocompleteOpen, setAutocompleteOpen] = useState(false);
  const [selectedSuggestionIdx, setSelectedSuggestionIdx] = useState(-1);
  const [remoteSuggestions, setRemoteSuggestions] = useState<Array<{ text: string; kind: 'web' | 'wiki' | 'url'; description?: string; url?: string }>>([]);
  const [topCachedQueries, setTopCachedQueries] = useState<string[]>([]);
  const [isPredicting, setIsPredicting] = useState(false);
  const searchAbortRef = useRef<AbortController | null>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const searchStartRef = useRef<number>(0);
  const hoverPrefetchTimerRef = useRef<number | null>(null);
  const [lastSearchMetric, setLastSearchMetric] = useState<{ ms: number; cached: boolean } | null>(null);

  // Accessibility Magnifier & Reading Aid (for users with visual impairments / eye defects)
  const ZOOM_LEVELS = [100, 115, 130, 150, 175];
  const [zoomPercent, setZoomPercent] = useState<number>(() => {
    if (typeof localStorage === 'undefined') return 100;
    const raw = Number(localStorage.getItem('doctorian_search_zoom_v1') || '100');
    return ZOOM_LEVELS.includes(raw) ? raw : 100;
  });
  const [highContrast, setHighContrast] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem('doctorian_search_high_contrast_v1') === 'true';
  });
  const [readingGuide, setReadingGuide] = useState<boolean>(false);
  const [readingGuideY, setReadingGuideY] = useState<number | null>(null);
  const [magnifierMenuOpen, setMagnifierMenuOpen] = useState(false);

  const handleSetZoom = useCallback((nextZoom: number) => {
    const clamped = Math.max(100, Math.min(175, nextZoom));
    setZoomPercent(clamped);
    try {
      localStorage.setItem('doctorian_search_zoom_v1', String(clamped));
    } catch {}
  }, []);

  const stepZoom = useCallback((delta: number) => {
    const idx = ZOOM_LEVELS.indexOf(zoomPercent);
    const currentIdx = idx === -1 ? 0 : idx;
    const nextIdx = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, currentIdx + delta));
    handleSetZoom(ZOOM_LEVELS[nextIdx]);
  }, [zoomPercent, handleSetZoom]);

  const toggleHighContrast = useCallback(() => {
    setHighContrast((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('doctorian_search_high_contrast_v1', String(next));
      } catch {}
      return next;
    });
  }, []);

  // Next-level voice command HUD & speech state
  const [isListening, setIsListening] = useState(false);
  const [voiceHudOpen, setVoiceHudOpen] = useState(false);
  const [handsFreeVoice, setHandsFreeVoice] = useState(false);
  const [voiceAutoRead, setVoiceAutoRead] = useState(false);
  const [voiceInterim, setVoiceInterim] = useState('');
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [voiceActionFeedback, setVoiceActionFeedback] = useState<string | null>(null);
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const voiceRafRef = useRef<number | null>(null);
  const clipRecorderRef = useRef<RecorderSessionHandle | null>(null);
  const voiceKeepAliveRef = useRef(false);
  const voiceAutoReadRef = useRef(false);
  const resultsScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    voiceAutoReadRef.current = voiceAutoRead;
  }, [voiceAutoRead]);

  useEffect(() => {
    voiceKeepAliveRef.current = handsFreeVoice;
  }, [handsFreeVoice]);

  // Quick shortcuts & custom sites
  const [quickSites, setQuickSites] = useState<QuickSiteEntry[]>(() => {
    if (typeof localStorage === 'undefined') return DEFAULT_QUICK_SITES;
    try {
      const raw = localStorage.getItem(CUSTOM_SITES_STORAGE_KEY);
      if (!raw) return DEFAULT_QUICK_SITES;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_QUICK_SITES;
    } catch {
      return DEFAULT_QUICK_SITES;
    }
  });
  const [showAddSiteModal, setShowAddSiteModal] = useState(false);
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteUrl, setNewSiteUrl] = useState('');

  // Navigation popovers & overlays
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showCustomizeMenu, setShowCustomizeMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSection, setDrawerSection] = useState<WorkspaceDrawerSection>('bookmarks');
  const [agentOpen, setAgentOpen] = useState(false);
  const [agentMode, setAgentMode] = useState<'assistant' | 'agent'>('assistant');
  const [agentInitialPrompt, setAgentInitialPrompt] = useState<string | null>(null);
  const [ollamaOpen, setOllamaOpen] = useState(false);
  const [shieldStatsVersion, setShieldStatsVersion] = useState(0);

  const [compactResults, setCompactResults] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(COMPACT_RESULTS_STORAGE_KEY) === 'true';
  });
  const [copiedInstantTool, setCopiedInstantTool] = useState(false);

  const toggleCompactResults = () => {
    setCompactResults((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COMPACT_RESULTS_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const heroInputRef = useRef<HTMLInputElement>(null);
  const topInputRef = useRef<HTMLInputElement>(null);
  const latestTurnRef = useRef<HTMLDivElement>(null);

  const activeTab = workspace.tabs.find((t) => t.id === workspace.activeTabId) || workspace.tabs[0];
  const secondaryTab = workspace.splitSecondaryTabId
    ? workspace.tabs.find((t) => t.id === workspace.splitSecondaryTabId) || null
    : null;

  const activeScope: SearchVertical = activeTab?.scope || workspace.prefs.defaultScope || 'all';
  const turns = activeTab ? tabTurns[activeTab.id] || [] : [];
  const hasResults = turns.length > 0 || isSearching;
  const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;

  const shieldStats = useMemo(() => loadShieldStats(), [shieldStatsVersion]);

  const scheduleHoverPrefetch = useCallback(
    (term: string) => {
      if (hoverPrefetchTimerRef.current) window.clearTimeout(hoverPrefetchTimerRef.current);
      hoverPrefetchTimerRef.current = window.setTimeout(() => {
        api.ai.prefetchSearch(term, activeScope);
      }, 260);
    },
    [activeScope, searchMode]
  );

  const cancelHoverPrefetch = useCallback(() => {
    if (hoverPrefetchTimerRef.current) {
      window.clearTimeout(hoverPrefetchTimerRef.current);
      hoverPrefetchTimerRef.current = null;
    }
  }, []);

  // Monitor online/offline & fullscreen state
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('fullscreenchange', onFsChange);
      searchAbortRef.current?.abort();
      speechEngine.stopListening();
      speechEngine.stopMicrophoneAnalyser();
      speechEngine.stopSpeaking();
      if (voiceRafRef.current) cancelAnimationFrame(voiceRafRef.current);
      if (hoverPrefetchTimerRef.current) window.clearTimeout(hoverPrefetchTimerRef.current);
    };
  }, []);

  // Load top cached searches from IndexedDB for instant offline prediction
  useEffect(() => {
    let active = true;
    void getTopSearchedQueries(15)
      .then((stats) => {
        if (!active || !Array.isArray(stats)) return;
        setTopCachedQueries(stats.map((s) => s.query).filter(Boolean));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [workspace.history.length]);

  // Live debounced search-as-you-type predictions (Google Suggest + Wikipedia OpenSearch)
  useEffect(() => {
    const raw = queryInput.trim();
    if (raw.length < 1) {
      suggestAbortRef.current?.abort();
      setRemoteSuggestions([]);
      setIsPredicting(false);
      return;
    }
    if (!isOnline) {
      setRemoteSuggestions([]);
      setIsPredicting(false);
      return;
    }

    const timer = window.setTimeout(() => {
      suggestAbortRef.current?.abort();
      const ctrl = new AbortController();
      suggestAbortRef.current = ctrl;
      setIsPredicting(true);
      void api.ai
        .suggestQueries(raw, activeScope, ctrl.signal)
        .then((list) => {
          if (!ctrl.signal.aborted) {
            setRemoteSuggestions(list);
            const topQuery = list.find((s) => s.kind !== 'url' && s.text.trim().length >= 4)?.text;
            if (topQuery && !raw.includes('://')) {
              api.ai.prefetchSearch(topQuery, activeScope);
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!ctrl.signal.aborted) setIsPredicting(false);
        });
    }, 120);

    // Silent background warm-up for typed queries so submitting enters marathon synthesis faster
    const prefetchTimer =
      raw.length >= 4 && !/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(raw)
        ? window.setTimeout(() => {
            api.ai.prefetchSearch(raw, activeScope);
          }, 420)
        : null;

    return () => {
      window.clearTimeout(timer);
      if (prefetchTimer !== null) window.clearTimeout(prefetchTimer);
    };
  }, [queryInput, activeScope, searchMode, isOnline]);

  // Non-blocking predictive autocomplete (URL shortcut + history + cached + live web/wiki + guidelines + trending)
  const autocompleteSuggestions = useMemo(() => {
    const q = deferredQueryInput.trim();
    const ql = q.toLowerCase();
    const seen = new Set<string>();
    const matches: Array<{
      text: string;
      kind: 'url' | 'web' | 'wiki' | 'history' | 'cached' | 'guideline' | 'trending';
      description?: string;
      url?: string;
    }> = [];

    const push = (item: {
      text: string;
      kind: 'url' | 'web' | 'wiki' | 'history' | 'cached' | 'guideline' | 'trending';
      description?: string;
      url?: string;
    }) => {
      const key = item.text.trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      matches.push(item);
    };

    if (!ql) {
      for (const h of workspace.history) {
        if (h.kind === 'search') {
          push({ text: h.title, kind: 'history' });
          if (matches.length >= 4) break;
        }
      }
      for (const cq of topCachedQueries) {
        push({ text: cq, kind: 'cached', description: 'Saved offline' });
        if (matches.length >= 6) break;
      }
      for (const t of TRENDING_SEARCHES) {
        push({ text: t, kind: 'trending' });
        if (matches.length >= 8) break;
      }
      return matches;
    }

    // Direct website browsing prediction when typing a domain/URL
    if (/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(q) && !q.includes(' ')) {
      const normUrl = /^https?:\/\//i.test(q) ? q : `https://${q}`;
      push({ text: q, kind: 'url', description: `Browse ${q} directly in-app`, url: normUrl });
    }

    // Matching user history first
    let histCount = 0;
    for (const h of workspace.history) {
      if (h.kind === 'search' && h.title.toLowerCase().includes(ql)) {
        push({ text: h.title, kind: 'history' });
        histCount += 1;
        if (histCount >= 2) break;
      }
    }

    // Matching frequently cached offline queries
    let cachedCount = 0;
    for (const cq of topCachedQueries) {
      if (cq.toLowerCase().includes(ql)) {
        push({ text: cq, kind: 'cached', description: 'Available offline' });
        cachedCount += 1;
        if (cachedCount >= 2) break;
      }
    }

    // Live Google Suggest & Wikipedia OpenSearch predictions
    for (const rs of remoteSuggestions) {
      push({
        text: rs.text,
        kind: rs.kind,
        description: rs.description,
        url: rs.url,
      });
      if (matches.length >= 8) break;
    }

    // Offline medical guidelines fallback
    for (const item of UNIFIED_MEDICAL_DATABASE) {
      if (matches.length >= 9) break;
      if (item.title.toLowerCase().includes(ql) || item.snippet.toLowerCase().includes(ql)) {
        push({ text: item.title, kind: 'guideline', description: item.journalOrSource });
      }
    }

    // General trending fallback
    for (const t of TRENDING_SEARCHES) {
      if (matches.length >= 9) break;
      if (t.toLowerCase().includes(ql)) {
        push({ text: t, kind: 'trending' });
      }
    }

    return matches.slice(0, 9);
  }, [deferredQueryInput, workspace.history, topCachedQueries, remoteSuggestions]);

  // Inline ghost text prediction right inside the search input before user finishes typing
  const inlineGhostText = useMemo(() => {
    const raw = queryInput;
    if (!raw || raw.length < 2 || raw.endsWith('  ')) return '';
    const lower = raw.toLowerCase();
    const match = autocompleteSuggestions.find(
      (s) => s.kind !== 'url' && s.text.toLowerCase().startsWith(lower) && s.text.length > raw.length
    );
    if (!match) return '';
    return match.text.slice(raw.length);
  }, [queryInput, autocompleteSuggestions]);

  // Debounced workspace persistence so active search renders never stall on JSON serialization
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveWorkspaceState(workspace);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [workspace]);

  useEffect(() => {
    const flush = () => saveWorkspaceState(workspace);
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, [workspace]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_SITES_STORAGE_KEY, JSON.stringify(quickSites));
    } catch {}
  }, [quickSites]);

  // Low-RAM automatic idle tab hibernation
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const cutoff = Date.now() - Math.max(2, workspace.prefs.autoSuspendMinutes) * 60_000;
      setWorkspace((prev) => {
        let changed = false;
        const nextTabs = prev.tabs.map((t) => {
          if (
            t.kind === 'page' &&
            !t.pinned &&
            !t.suspended &&
            t.id !== prev.activeTabId &&
            t.id !== prev.splitSecondaryTabId &&
            t.lastActiveAt < cutoff
          ) {
            changed = true;
            return { ...t, suspended: true, excerpt: undefined };
          }
          return t;
        });
        return changed ? { ...prev, tabs: nextTabs } : prev;
      });
    }, 60_000);
    return () => clearInterval(interval);
  }, [workspace.prefs.autoSuspendMinutes]);

  // Keep search input synced when switching search tabs
  useEffect(() => {
    if (activeTab?.kind === 'search') {
      setQueryInput(activeTab.query || '');
      if (!turns.length) {
        setTimeout(() => heroInputRef.current?.focus(), 40);
      }
    }
  }, [activeTab?.id, activeTab?.kind, activeTab?.query, turns.length]);

  const updateTab = useCallback((tabId: string, patch: Partial<BrowserTab>) => {
    setWorkspace((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) => (t.id === tabId ? { ...t, ...patch } : t)),
    }));
  }, []);

  const recordHistory = useCallback((entry: { title: string; url: string; domain: string; kind: 'page' | 'search' }) => {
    setWorkspace((prev) => {
      if (!prev.prefs.saveHistory) return prev;
      const item = {
        id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...entry,
        visitedAt: new Date().toISOString(),
      };
      return { ...prev, history: [item, ...prev.history].slice(0, 250) };
    });
  }, []);

  const openUrlInTab = useCallback(
    (rawUrl: string, title?: string, snippet?: string, opts?: { inSplit?: boolean }) => {
      const check = analyzeUrlSecurity(rawUrl, {
        stripTrackers: workspace.prefs.stripTrackingParams,
        blockTrackers: workspace.prefs.blockTrackers,
        warnHttp: workspace.prefs.warnHttp,
      });
      if (check.protocol !== 'http:' && check.protocol !== 'https:') return;
      recordShieldEvent(check);
      setShieldStatsVersion((v) => v + 1);

      const newTab = createPageTab({
        title: title || check.hostname || 'Web page',
        url: check.cleanedUrl,
        domain: check.hostname,
        snippet,
      });

      setWorkspace((prev) => ({
        ...prev,
        tabs: [...prev.tabs, newTab].slice(-20),
        activeTabId: opts?.inSplit ? prev.activeTabId : newTab.id,
        splitSecondaryTabId: opts?.inSplit ? newTab.id : prev.splitSecondaryTabId,
      }));
      recordHistory({
        title: newTab.title,
        url: newTab.url || check.cleanedUrl,
        domain: newTab.domain || check.hostname,
        kind: 'page',
      });
    },
    [workspace.prefs.stripTrackingParams, workspace.prefs.blockTrackers, workspace.prefs.warnHttp, recordHistory]
  );

  const navigateInTab = useCallback(
    (tabId: string, rawUrl: string, title?: string, snippet?: string) => {
      const check = analyzeUrlSecurity(rawUrl, {
        stripTrackers: workspace.prefs.stripTrackingParams,
        blockTrackers: workspace.prefs.blockTrackers,
        warnHttp: workspace.prefs.warnHttp,
      });
      if (check.protocol !== 'http:' && check.protocol !== 'https:') return;
      recordShieldEvent(check);
      setShieldStatsVersion((v) => v + 1);

      updateTab(tabId, {
        kind: 'page',
        url: check.cleanedUrl,
        domain: check.hostname,
        title: (title || check.hostname).slice(0, 80),
        snippet,
        suspended: false,
        lastActiveAt: Date.now(),
      });
      recordHistory({
        title: title || check.hostname,
        url: check.cleanedUrl,
        domain: check.hostname,
        kind: 'page',
      });
    },
    [workspace.prefs.stripTrackingParams, workspace.prefs.blockTrackers, workspace.prefs.warnHttp, updateTab, recordHistory]
  );

  const createNewSearchTab = useCallback(
    (initialQuery = '', scope?: SearchVertical) => {
      const nt = createSearchTab(initialQuery, scope || workspace.prefs.defaultScope);
      setWorkspace((prev) => ({
        ...prev,
        tabs: [...prev.tabs, nt].slice(-20),
        activeTabId: nt.id,
      }));
      setQueryInput(initialQuery);
      return nt.id;
    },
    [workspace.prefs.defaultScope]
  );

  const closeTab = useCallback((tabId: string) => {
    setWorkspace((prev) => {
      const target = prev.tabs.find((t) => t.id === tabId);
      if (prev.tabs.length <= 1) {
        const fresh = createSearchTab('', prev.prefs.defaultScope);
        return {
          ...prev,
          tabs: [fresh],
          activeTabId: fresh.id,
          splitSecondaryTabId: null,
          closedTabs: target ? [target, ...prev.closedTabs].slice(0, 10) : prev.closedTabs,
        };
      }
      const nextTabs = prev.tabs.filter((t) => t.id !== tabId);
      const nextActive = prev.activeTabId === tabId ? nextTabs[nextTabs.length - 1].id : prev.activeTabId;
      const nextSplit =
        prev.splitSecondaryTabId === tabId || prev.splitSecondaryTabId === nextActive
          ? null
          : prev.splitSecondaryTabId;
      return {
        ...prev,
        tabs: nextTabs,
        activeTabId: nextActive,
        splitSecondaryTabId: nextSplit,
        closedTabs: target ? [target, ...prev.closedTabs].slice(0, 10) : prev.closedTabs,
      };
    });
    setTabTurns((prev) => {
      const copy = { ...prev };
      delete copy[tabId];
      return copy;
    });
  }, []);

  const reopenClosedTab = useCallback(() => {
    setWorkspace((prev) => {
      if (prev.closedTabs.length === 0) return prev;
      const [restored, ...rest] = prev.closedTabs;
      const cleanTab = { ...restored, lastActiveAt: Date.now() };
      return {
        ...prev,
        tabs: [...prev.tabs, cleanTab].slice(-20),
        activeTabId: cleanTab.id,
        closedTabs: rest,
      };
    });
  }, []);

  const suspendInactiveTabs = useCallback(() => {
    setWorkspace((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) =>
        t.kind === 'page' && t.id !== prev.activeTabId && t.id !== prev.splitSecondaryTabId && !t.pinned
          ? { ...t, suspended: true, excerpt: undefined }
          : t
      ),
    }));
  }, []);

  const groupOpenTabs = useCallback((groupName: string) => {
    const cleanName = groupName.trim().slice(0, 28) || 'Research';
    setWorkspace((prev) => {
      const existing = prev.groups.find((g) => g.name.toLowerCase() === cleanName.toLowerCase());
      const group = existing || {
        id: `grp-${Date.now()}`,
        name: cleanName,
        color: GROUP_COLORS[prev.groups.length % GROUP_COLORS.length],
      };
      return {
        ...prev,
        groups: existing ? prev.groups : [...prev.groups, group].slice(-8),
        tabs: prev.tabs.map((t) => (t.groupId ? t : { ...t, groupId: group.id })),
      };
    });
  }, []);

  const toggleBookmark = useCallback((entry: { title: string; url: string; domain: string }) => {
    if (!entry.url) return;
    setWorkspace((prev) => {
      const exists = prev.bookmarks.some((b) => b.url === entry.url);
      if (exists) {
        return { ...prev, bookmarks: prev.bookmarks.filter((b) => b.url !== entry.url) };
      }
      const next: BookmarkEntry = {
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: entry.title || entry.domain,
        url: entry.url,
        domain: entry.domain,
        folder: 'General',
        createdAt: new Date().toISOString(),
      };
      return { ...prev, bookmarks: [next, ...prev.bookmarks].slice(0, 300) };
    });
  }, []);

  const recordDownload = useCallback((entry: DownloadEntry) => {
    setWorkspace((prev) => ({
      ...prev,
      downloads: [entry, ...prev.downloads].slice(0, 100),
    }));
  }, []);

  const updatePrefs = useCallback((patch: Partial<BrowserPreferences>) => {
    setWorkspace((prev) => ({ ...prev, prefs: { ...prev.prefs, ...patch } }));
  }, []);

  const speakTurnAnswer = useCallback((turn: SearchTurn | null) => {
    if (!turn?.answer) return;
    if (speakingTurnId === turn.id && speechEngine.isSpeaking()) {
      speechEngine.stopSpeaking();
      setSpeakingTurnId(null);
      return;
    }
    const cleanSpeech = turn.answer
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[#*_`>~-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1800);
    if (!cleanSpeech) return;
    setSpeakingTurnId(turn.id);
    speechEngine.speak(cleanSpeech, {
      rate: 1.02,
      volume: 0.9,
      onStart: () => setSpeakingTurnId(turn.id),
      onEnd: () => setSpeakingTurnId((curr) => (curr === turn.id ? null : curr)),
      onError: () => setSpeakingTurnId((curr) => (curr === turn.id ? null : curr)),
    });
  }, [speakingTurnId]);

  const executeSearch = useCallback(
    async (
      rawQuery: string,
      opts?: { targetScope?: SearchVertical; isFollowUp?: boolean; targetTabId?: string; mode?: 'digest' | 'ai' | 'research' | 'daily' | 'education'; readAloud?: boolean }
    ): Promise<SearchTurn | null> => {
      const clean = rawQuery.trim();
      if (!clean) return null;

      // Cancel any slower in-flight search immediately so rapid queries stay responsive
      if (searchAbortRef.current) {
        searchAbortRef.current.abort();
      }
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setAutocompleteOpen(false);
      setSelectedSuggestionIdx(-1);

      // Smart URL omnibox detection (handles subdomains, paths, and full URLs)
      if (!opts?.isFollowUp && /^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(clean) && !clean.includes(' ')) {
        const targetUrl = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
        openUrlInTab(targetUrl, clean);
        return null;
      }

      const tabId =
        opts?.targetTabId ||
        (activeTab?.kind === 'search' ? activeTab.id : createNewSearchTab(clean, opts?.targetScope));
      const scopeToUse = opts?.targetScope ?? activeScope;
      const existingTurns = tabTurns[tabId] || [];
      const isFollowUp = Boolean(opts?.isFollowUp && existingTurns.length > 0);
      const historyPayload = isFollowUp
        ? existingTurns.flatMap((t) => [
            { role: 'user' as const, text: t.query },
            ...(t.answer ? [{ role: 'assistant' as const, text: t.answer }] : []),
          ])
        : undefined;

      const requestedMode: 'digest' | 'research' | 'daily' | 'education' =
        opts?.mode === 'ai'
          ? 'research'
          : (opts?.mode as 'digest' | 'research' | 'daily' | 'education') || searchMode;
      const dictIntent = !isFollowUp ? detectDictionaryIntent(clean) : { isDictionary: false, term: '' };
      if (dictIntent.isDictionary && dictIntent.term) {
        void api.dictionary
          .lookup(dictIntent.term, 'en', dictIntent.targetLang || '')
          .then((dictRes) => {
            setTabTurns((prev) => ({
              ...prev,
              [tabId]: (prev[tabId] || []).map((t) =>
                t.query === clean ? { ...t, dictionaryEntry: dictRes } : t
              ),
            }));
          })
          .catch(() => {});
      }
      const cachedHit = !isFollowUp ? api.ai.peekCachedSearch(clean, requestedMode, scopeToUse) : null;

      if (cachedHit) {
        const instantTurn: SearchTurn = {
          id: `turn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          query: clean,
          answer: (cachedHit.aiAnalysis || '').trim(),
          isDraftAnswer: false,
          sources: Array.isArray(cachedHit.searchResults) ? cachedHit.searchResults : [],
          images: Array.isArray(cachedHit.imageResults) ? cachedHit.imageResults : [],
          sourceBreakdown: Array.isArray(cachedHit.sourceBreakdown) ? cachedHit.sourceBreakdown : [],
          synthesisError: cachedHit.synthesisError || null,
          error: null,
          scope: scopeToUse,
          elapsedMs: 1,
          cachedResult: true,
          timestamp: cachedHit.timestamp || new Date().toISOString(),
          poolId: cachedHit.poolId,
          page: cachedHit.page || 1,
          totalResults: cachedHit.totalResults || cachedHit.searchResults?.length || 0,
          hasMore: Boolean(cachedHit.hasMore),
          categoryCounts: cachedHit.categoryCounts,
          searchMode: requestedMode,
          progressStage: null,
        };
        setIsSearching(false);
        setShowAllSources(false);
        setQueryInput(clean);
        setLastSearchMetric({ ms: 1, cached: true });
        updateTab(tabId, {
          kind: 'search',
          title: clean.slice(0, 32),
          query: clean,
          scope: scopeToUse,
          lastActiveAt: Date.now(),
        });
        setTabTurns((prev) => ({
          ...prev,
          [tabId]: [instantTurn],
        }));
        recordHistory({
          title: clean,
          url: '',
          domain: `search:${scopeToUse}`,
          kind: 'search',
        });
        if ((opts?.readAloud || voiceAutoReadRef.current) && instantTurn.answer) {
          speakTurnAnswer(instantTurn);
        }
        setTimeout(() => {
          latestTurnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 30);
        return instantTurn;
      }

      const localSeed =
        !isFollowUp && scopeToUse !== 'images'
          ? findInstantLocalMatches(clean)
          : { draft: '', sources: [] };

      const turnId = `turn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const pendingTurn: SearchTurn = {
        id: turnId,
        query: clean,
        answer: localSeed.draft,
        isDraftAnswer: Boolean(localSeed.draft),
        sources: localSeed.sources,
        images: [],
        sourceBreakdown: localSeed.sources.length > 0 ? ['Clinical Reference'] : [],
        synthesisError: null,
        error: null,
        scope: scopeToUse,
        timestamp: new Date().toISOString(),
        page: 1,
        searchMode: requestedMode,
        progressStage: {
          step: 'retrieving',
          label: requestedMode === 'digest' ? 'Searching web & references...' : 'Launching marathon multi-source search & page reading...',
        },
      };

      searchStartRef.current = performance.now();
      setIsSearching(true);
      setShowAllSources(false);
      setQueryInput(clean);
      updateTab(tabId, {
        kind: 'search',
        title: clean.slice(0, 32),
        query: clean,
        scope: scopeToUse,
        lastActiveAt: Date.now(),
      });
      setTabTurns((prev) => ({
        ...prev,
        [tabId]: isFollowUp ? [...(prev[tabId] || []), pendingTurn] : [pendingTurn],
      }));
      if (isFollowUp) setFollowUpInput('');

      recordHistory({
        title: clean,
        url: '',
        domain: `search:${scopeToUse}`,
        kind: 'search',
      });

      setTimeout(() => {
        latestTurnRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);

      try {
        const res = await api.ai.googleSearchStream(clean, {
          mode: requestedMode,
          studyType: scopeToUse,
          conversationHistory: historyPayload,
          signal: controller.signal,
          onStage: (stage) => {
            if (controller.signal.aborted) return;
            setTabTurns((prev) => ({
              ...prev,
              [tabId]: (prev[tabId] || []).map((t) => {
                if (t.id !== turnId) return t;
                if (stage.phase === 'progress') {
                  const stageObj =
                    typeof stage.progress === 'string'
                      ? { step: 'running', label: stage.progress }
                      : (stage.progress as any) || t.progressStage;
                  return {
                    ...t,
                    progressStage: stageObj,
                  };
                }
                if (stage.phase === 'instant') {
                  return {
                    ...t,
                    answer: !t.answer && stage.draftAnswer ? stage.draftAnswer : t.answer,
                    isDraftAnswer: Boolean((!t.answer && stage.draftAnswer) || t.isDraftAnswer),
                    sources: stage.ucgItems?.length ? stage.ucgItems : t.sources,
                    sourceBreakdown: stage.sourceBreakdown?.length ? stage.sourceBreakdown : t.sourceBreakdown,
                  };
                }
                if (stage.phase === 'delta' && stage.deltaText) {
                  return {
                    ...t,
                    answer: stage.deltaText,
                    isDraftAnswer: true,
                  };
                }
                return {
                  ...t,
                  sources: stage.searchResults?.length ? stage.searchResults : t.sources,
                  images: stage.imageResults?.length ? stage.imageResults : t.images,
                  sourceBreakdown: stage.sourceBreakdown?.length ? stage.sourceBreakdown : t.sourceBreakdown,
                };
              }),
            }));
          },
        });

        if (controller.signal.aborted) return null;
        const clientElapsed = Math.max(1, Math.round(performance.now() - searchStartRef.current));
        const finalMs = res.cachedResult ? clientElapsed : res.elapsedMs || clientElapsed;
        setLastSearchMetric({ ms: finalMs, cached: Boolean(res.cachedResult) });

        const finalAnswer = (res.aiAnalysis || '').trim();
        const completedTurn: SearchTurn = {
          ...pendingTurn,
          answer: finalAnswer || localSeed.draft,
          isDraftAnswer: false,
          sources: Array.isArray(res.searchResults) ? res.searchResults : pendingTurn.sources,
          images: Array.isArray(res.imageResults) ? res.imageResults : pendingTurn.images,
          sourceBreakdown: Array.isArray(res.sourceBreakdown) ? res.sourceBreakdown : pendingTurn.sourceBreakdown,
          synthesisError: res.synthesisError || null,
          error: null,
          elapsedMs: finalMs,
          cachedResult: Boolean(res.cachedResult),
          timestamp: res.timestamp || new Date().toISOString(),
          poolId: res.poolId,
          page: res.page || 1,
          totalResults: res.totalResults || res.searchResults?.length || 0,
          hasMore: Boolean(res.hasMore),
          categoryCounts: res.categoryCounts,
          embeddedLinkPreview: res.embeddedLinkPreview || null,
          searchMode: requestedMode,
          progressStage: null,
        };

        setTabTurns((prev) => ({
          ...prev,
          [tabId]: (prev[tabId] || []).map((t) => (t.id === turnId ? { ...completedTurn, dictionaryEntry: t.dictionaryEntry || null } : t)),
        }));

        if ((opts?.readAloud || voiceAutoReadRef.current) && completedTurn.answer) {
          speakTurnAnswer(completedTurn);
        }
        return completedTurn;
      } catch (err: any) {
        if (err?.name === 'AbortError' || controller.signal.aborted) return null;
        setTabTurns((prev) => ({
          ...prev,
          [tabId]: (prev[tabId] || []).map((t) =>
            t.id === turnId
              ? { ...t, error: err?.message || 'Unable to reach primary sources right now.', progressStage: null }
              : t
          ),
        }));
        return null;
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    },
    [activeTab, activeScope, searchMode, tabTurns, updateTab, openUrlInTab, createNewSearchTab, recordHistory, speakTurnAnswer]
  );

  const handleLoadMoreResults = useCallback(
    async (turnId: string) => {
      if (!activeTab) return;
      const list = tabTurns[activeTab.id] || [];
      const target = list.find((t) => t.id === turnId);
      if (!target || target.isLoadingMore || !target.hasMore) return;
      const nextPage = (target.page || 1) + 1;

      setTabTurns((prev) => ({
        ...prev,
        [activeTab.id]: (prev[activeTab.id] || []).map((t) =>
          t.id === turnId ? { ...t, isLoadingMore: true } : t
        ),
      }));

      try {
        const more = await api.ai.loadMoreSearchResults({
          poolId: target.poolId,
          query: target.query,
          studyType: target.scope,
          page: nextPage,
          pageSize: 20,
        });

        setTabTurns((prev) => ({
          ...prev,
          [activeTab.id]: (prev[activeTab.id] || []).map((t) => {
            if (t.id !== turnId) return t;
            const seenSrc = new Set(t.sources.map((s) => s.url.replace(/\/+$/, '')));
            const mergedSources = [...t.sources];
            for (const s of more.searchResults || []) {
              const cleanUrl = (s.url || '').replace(/\/+$/, '');
              if (cleanUrl && !seenSrc.has(cleanUrl)) {
                seenSrc.add(cleanUrl);
                mergedSources.push(s);
              }
            }
            const seenImg = new Set(t.images.map((im) => im.url));
            const mergedImages = [...t.images];
            for (const im of more.imageResults || []) {
              if (im.url && !seenImg.has(im.url)) {
                seenImg.add(im.url);
                mergedImages.push(im);
              }
            }
            return {
              ...t,
              sources: mergedSources,
              images: mergedImages,
              page: more.page || nextPage,
              totalResults: Math.max(mergedSources.length, more.totalResults || 0),
              hasMore: Boolean(more.hasMore),
              categoryCounts: more.categoryCounts || t.categoryCounts,
              isLoadingMore: false,
            };
          }),
        }));
        setShowAllSources(true);
      } catch {
        setTabTurns((prev) => ({
          ...prev,
          [activeTab.id]: (prev[activeTab.id] || []).map((t) =>
            t.id === turnId ? { ...t, isLoadingMore: false } : t
          ),
        }));
      }
    },
    [activeTab, tabTurns]
  );

  const stopVoiceHudCapture = useCallback(() => {
    speechEngine.stopListening();
    speechEngine.stopMicrophoneAnalyser();
    if (voiceRafRef.current) {
      cancelAnimationFrame(voiceRafRef.current);
      voiceRafRef.current = null;
    }
    if (clipRecorderRef.current) {
      clipRecorderRef.current.cancel();
      clipRecorderRef.current = null;
    }
    setIsRecordingClip(false);
    setIsListening(false);
    setVoiceLevel(0);
    setVoiceInterim('');
  }, []);

  const showTimedFeedback = useCallback((msg: string) => {
    setVoiceActionFeedback(msg);
    window.setTimeout(() => {
      setVoiceActionFeedback((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const handleBrowserVoiceCommand = useCallback(
    (cmd: BrowserVoiceCommand) => {
      showTimedFeedback(cmd.summary);
      if (cmd.kind === 'search') {
        const targetTabId = cmd.newTab ? createNewSearchTab(cmd.query, cmd.scope) : undefined;
        void executeSearch(cmd.query, {
          targetScope: cmd.scope,
          mode: cmd.mode,
          targetTabId,
          readAloud: Boolean(cmd.readAloud || voiceAutoReadRef.current),
          isFollowUp: false,
        });
        return;
      }
      if (cmd.kind === 'open_url') {
        openUrlInTab(cmd.url, cmd.title, `${cmd.title} web portal`, { inSplit: cmd.inSplit });
        return;
      }
      // workspace & browser actions
      switch (cmd.action) {
        case 'new_tab':
          createNewSearchTab();
          break;
        case 'close_tab':
          if (activeTab) closeTab(activeTab.id);
          break;
        case 'reopen_tab':
          reopenClosedTab();
          break;
        case 'split_on':
          setWorkspace((prev) => {
            if (prev.splitSecondaryTabId) return prev;
            const other = prev.tabs.find((t) => t.id !== prev.activeTabId);
            if (other) return { ...prev, splitSecondaryTabId: other.id };
            const fresh = createSearchTab('', prev.prefs.defaultScope);
            return { ...prev, tabs: [...prev.tabs, fresh], splitSecondaryTabId: fresh.id };
          });
          break;
        case 'split_off':
          setWorkspace((prev) => ({ ...prev, splitSecondaryTabId: null }));
          break;
        case 'bookmark':
          if (activeTab?.url) {
            toggleBookmark({
              title: activeTab.title,
              url: activeTab.url,
              domain: activeTab.domain || 'web.reference',
            });
          } else if (latestTurn?.sources?.[0]) {
            const top = latestTurn.sources[0];
            toggleBookmark({ title: top.title, url: top.url, domain: top.domain });
          }
          break;
        case 'save_offline':
          if (activeTab?.url) {
            void saveWebPageToArchive({
              id: `offline-${Date.now()}`,
              query: activeTab.title,
              title: activeTab.title,
              url: activeTab.url,
              domain: activeTab.domain || 'web.reference',
              snippet: activeTab.excerpt || activeTab.snippet || '',
              source: activeTab.domain?.includes('who.int') ? 'who' : 'google',
              category: 'general',
              timestamp: Date.now(),
            });
          }
          break;
        case 'go_home':
          searchAbortRef.current?.abort();
          setIsSearching(false);
          if (activeTab) {
            setTabTurns((prev) => ({ ...prev, [activeTab.id]: [] }));
            updateTab(activeTab.id, { query: undefined, title: 'New Tab' });
          }
          setQueryInput('');
          break;
        case 'scroll_down':
          resultsScrollRef.current?.scrollBy({ top: 480, behavior: 'smooth' });
          window.scrollBy({ top: 480, behavior: 'smooth' });
          break;
        case 'scroll_up':
          resultsScrollRef.current?.scrollBy({ top: -480, behavior: 'smooth' });
          window.scrollBy({ top: -480, behavior: 'smooth' });
          break;
        case 'read_aloud':
          if (latestTurn) speakTurnAnswer(latestTurn);
          break;
        case 'stop_speaking':
          speechEngine.stopSpeaking();
          setSpeakingTurnId(null);
          break;
        case 'open_bookmarks':
          setDrawerSection('bookmarks');
          setDrawerOpen(true);
          break;
        case 'open_history':
          setDrawerSection('history');
          setDrawerOpen(true);
          break;
        case 'open_downloads':
          setDrawerSection('offline');
          setDrawerOpen(true);
          break;
        case 'open_privacy':
          setDrawerSection('privacy');
          setDrawerOpen(true);
          break;
        case 'open_settings':
          setDrawerSection('settings');
          setDrawerOpen(true);
          break;
        case 'open_assistant':
          setAgentMode('assistant');
          setAgentOpen(true);
          break;
        case 'open_agent':
          setAgentMode('agent');
          setAgentOpen(true);
          break;
        case 'load_more':
          if (latestTurn) void handleLoadMoreResults(latestTurn.id);
          break;
        case 'dark_mode':
          window.dispatchEvent(new CustomEvent('doctorian-set-theme', { detail: { dark: true } }));
          break;
        case 'light_mode':
          window.dispatchEvent(new CustomEvent('doctorian-set-theme', { detail: { dark: false } }));
          break;
        case 'fullscreen_toggle':
          if (!document.fullscreenElement) {
            void document.documentElement.requestFullscreen().catch(() => {});
          } else {
            void document.exitFullscreen().catch(() => {});
          }
          break;
        case 'scope_switch':
          if (cmd.scope) {
            if (activeTab && activeTab.kind === 'search') {
              updateTab(activeTab.id, { scope: cmd.scope });
            }
            if (latestTurn) {
              void executeSearch(latestTurn.query, { targetScope: cmd.scope, isFollowUp: false });
            }
          }
          break;
      }
    },
    [
      activeTab,
      closeTab,
      createNewSearchTab,
      executeSearch,
      handleLoadMoreResults,
      latestTurn,
      openUrlInTab,
      reopenClosedTab,
      showTimedFeedback,
      speakTurnAnswer,
      toggleBookmark,
      updateTab,
    ]
  );

  const runVoiceTranscript = useCallback(
    (rawText: string) => {
      const calibrated = applyVoiceCalibration(rawText.trim()).calibrated;
      if (!calibrated) return;
      const parsed = parseBrowserVoiceCommand(calibrated);
      if (parsed) {
        if (parsed.kind === 'search') setQueryInput(parsed.query);
        handleBrowserVoiceCommand(parsed);
        return;
      }
      setQueryInput(calibrated);
      showTimedFeedback(`World Search: "${calibrated}"`);
      void executeSearch(calibrated, {
        isFollowUp: false,
        readAloud: voiceAutoReadRef.current,
      });
    },
    [executeSearch, handleBrowserVoiceCommand, showTimedFeedback]
  );

  const startVoiceLevelLoop = useCallback(() => {
    if (voiceRafRef.current) cancelAnimationFrame(voiceRafRef.current);
    const buf = new Uint8Array(8);
    let lastDraw = 0;
    void speechEngine.setupMicrophoneAnalyser().then((analyser) => {
      if (!analyser) return;
      const tick = (now: number) => {
        voiceRafRef.current = requestAnimationFrame(tick);
        if (now - lastDraw < 65) return;
        lastDraw = now;
        speechEngine.getAnalyserData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        setVoiceLevel(Math.min(1, sum / (buf.length * 125)));
      };
      voiceRafRef.current = requestAnimationFrame(tick);
    });
  }, []);

  const stopClipAndRunVoice = useCallback(async () => {
    const handle = clipRecorderRef.current;
    clipRecorderRef.current = null;
    setIsRecordingClip(false);
    setIsListening(false);
    speechEngine.stopMicrophoneAnalyser();
    if (voiceRafRef.current) {
      cancelAnimationFrame(voiceRafRef.current);
      voiceRafRef.current = null;
    }
    if (!handle) return;
    try {
      const { transcript } = await handle.stopAndTranscribe(getAppLanguage());
      if (transcript.trim()) {
        runVoiceTranscript(transcript.trim());
      } else {
        setVoiceError('No speech detected — please try again.');
      }
    } catch (err: any) {
      setVoiceError(err?.message || 'Unable to transcribe audio clip.');
    }
  }, [runVoiceTranscript]);

  const startVoiceHudCapture = useCallback(
    (continuousOverride?: boolean) => {
      setVoiceError(null);
      setVoiceHudOpen(true);
      setVoiceInterim('');

      if (!isWebSpeechRecognitionAvailable() || !speechEngine.isSTTSupported()) {
        // Fallback audio recorder + server STT for browsers without WebSpeech API
        setIsRecordingClip(true);
        setIsListening(true);
        startVoiceLevelLoop();
        void startAudioClipRecorder()
          .then((handle) => {
            clipRecorderRef.current = handle;
          })
          .catch(() => {
            setIsRecordingClip(false);
            setIsListening(false);
            setVoiceError('Microphone permission denied or unavailable.');
          });
        return;
      }

      const useContinuous = continuousOverride ?? handsFreeVoice;
      setIsListening(true);
      startVoiceLevelLoop();

      speechEngine.startListening(
        {
          onResult: (transcript, isFinal) => {
            const calibrated = applyVoiceCalibration(transcript).calibrated;
            setVoiceInterim(calibrated);
            setQueryInput(calibrated);
            if (isFinal && calibrated.trim()) {
              setVoiceInterim('');
              if (!useContinuous && !voiceKeepAliveRef.current) {
                stopVoiceHudCapture();
              }
              runVoiceTranscript(calibrated.trim());
            }
          },
          onError: (err) => {
            stopVoiceHudCapture();
            setVoiceError(typeof err === 'string' ? err : 'Voice recognition stopped.');
          },
          onEnd: () => {
            if (voiceKeepAliveRef.current) {
              window.setTimeout(() => {
                if (voiceKeepAliveRef.current) {
                  startVoiceHudCapture(true);
                }
              }, 240);
            } else {
              stopVoiceHudCapture();
            }
          },
        },
        { continuous: useContinuous }
      );
    },
    [handsFreeVoice, runVoiceTranscript, startVoiceLevelLoop, stopVoiceHudCapture]
  );

  const toggleVoiceSearch = useCallback(() => {
    setVoiceError(null);
    if (isRecordingClip) {
      void stopClipAndRunVoice();
      return;
    }
    if (isListening) {
      setHandsFreeVoice(false);
      voiceKeepAliveRef.current = false;
      stopVoiceHudCapture();
      return;
    }
    startVoiceHudCapture();
  }, [isListening, isRecordingClip, startVoiceHudCapture, stopClipAndRunVoice, stopVoiceHudCapture]);

  // Listen to global voice events, cross-view research dispatches, and keyboard shortcuts (/, Cmd+K, Cmd+Shift+V)
  useEffect(() => {
    const onResearchEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<any>).detail;
      if (!detail?.query) return;
      try {
        sessionStorage.removeItem('doctorian_pending_research_query');
        sessionStorage.removeItem('doctorian_pending_browser_voice_cmd');
      } catch {}
      const targetTabId = detail.newTab ? createNewSearchTab(detail.query, detail.scope || 'all') : undefined;
      void executeSearch(String(detail.query), {
        targetScope: detail.scope || 'all',
        mode: detail.mode || 'digest',
        targetTabId,
        readAloud: Boolean(detail.readAloud),
        isFollowUp: false,
      });
    };

    const onBrowserVoiceEvent = (ev: Event) => {
      const cmd = (ev as CustomEvent<BrowserVoiceCommand>).detail;
      if (!cmd) return;
      try {
        sessionStorage.removeItem('doctorian_pending_browser_voice_cmd');
      } catch {}
      handleBrowserVoiceCommand(cmd);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inEditable = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        (hasResults ? topInputRef.current : heroInputRef.current)?.focus();
      } else if (e.key === '/' && !inEditable) {
        e.preventDefault();
        (hasResults ? topInputRef.current : heroInputRef.current)?.focus();
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        toggleVoiceSearch();
      }
    };

    window.addEventListener('doctorian-research-query', onResearchEvent);
    window.addEventListener('doctorian-browser-voice-action', onBrowserVoiceEvent);
    window.addEventListener('keydown', onKeyDown);

    // Flush any pending command buffered before ResearchEngine mounted
    try {
      const rawCmd = sessionStorage.getItem('doctorian_pending_browser_voice_cmd');
      const rawQ = sessionStorage.getItem('doctorian_pending_research_query');
      if (rawCmd) {
        sessionStorage.removeItem('doctorian_pending_browser_voice_cmd');
        sessionStorage.removeItem('doctorian_pending_research_query');
        const parsed = JSON.parse(rawCmd) as BrowserVoiceCommand;
        if (parsed && parsed.kind) {
          handleBrowserVoiceCommand(parsed);
        }
      } else if (rawQ) {
        sessionStorage.removeItem('doctorian_pending_research_query');
        void executeSearch(rawQ, { isFollowUp: false });
      }
    } catch {}

    return () => {
      window.removeEventListener('doctorian-research-query', onResearchEvent);
      window.removeEventListener('doctorian-browser-voice-action', onBrowserVoiceEvent);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [createNewSearchTab, executeSearch, handleBrowserVoiceCommand, hasResults, toggleVoiceSearch]);

  const handleLuckySearch = () => {
    if (queryInput.trim()) {
      void executeSearch(queryInput.trim(), { targetScope: 'all', mode: 'research', isFollowUp: false });
      return;
    }
    const pick = LUCKY_DISCOVERIES[Math.floor(Math.random() * LUCKY_DISCOVERIES.length)];
    void executeSearch(pick, { targetScope: 'all', mode: 'research', isFollowUp: false });
  };

  const handleScopeChange = (nextScope: SearchVertical) => {
    setShowMoreMenu(false);
    if (activeTab) {
      if (activeTab.kind === 'page') {
        createNewSearchTab(queryInput, nextScope);
      } else {
        updateTab(activeTab.id, { scope: nextScope });
      }
    }
    if (latestTurn) {
      void executeSearch(latestTurn.query, { targetScope: nextScope, isFollowUp: false });
    } else if (queryInput.trim()) {
      void executeSearch(queryInput.trim(), { targetScope: nextScope, isFollowUp: false });
    }
  };

  const handleResetActiveSearch = () => {
    searchAbortRef.current?.abort();
    setIsSearching(false);
    setShowMoreMenu(false);
    if (!activeTab) return;
    if (activeTab.kind === 'page') {
      const firstSearch = workspace.tabs.find((t) => t.kind === 'search');
      if (firstSearch) {
        setWorkspace((prev) => ({ ...prev, activeTabId: firstSearch.id }));
        setTabTurns((prev) => ({ ...prev, [firstSearch.id]: [] }));
        updateTab(firstSearch.id, { query: undefined, title: 'New Tab' });
      } else {
        createNewSearchTab('', 'all');
      }
    } else {
      setTabTurns((prev) => ({ ...prev, [activeTab.id]: [] }));
      updateTab(activeTab.id, { query: undefined, title: 'New Tab' });
    }
    setQueryInput('');
    setFollowUpInput('');
    setShowAllSources(false);
    setTimeout(() => heroInputRef.current?.focus(), 40);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  const handleAddQuickSite = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newSiteName.trim();
    let cleanUrl = newSiteUrl.trim();
    if (!cleanName || !cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl)) cleanUrl = `https://${cleanUrl}`;
    const valid = safeExternalUrl(cleanUrl);
    if (!valid) return;
    const entry: QuickSiteEntry = {
      id: `site-custom-${Date.now()}`,
      name: cleanName.slice(0, 18),
      url: valid,
      brand: 'custom',
      custom: true,
    };
    setQuickSites((prev) => [...prev, entry]);
    setNewSiteName('');
    setNewSiteUrl('');
    setShowAddSiteModal(false);
  };

  const handleRemoveQuickSite = (id: string) => {
    setQuickSites((prev) => prev.filter((s) => s.id !== id));
  };

  const handleToggleSplit = () => {
    setWorkspace((prev) => {
      if (prev.splitSecondaryTabId) {
        return { ...prev, splitSecondaryTabId: null };
      }
      const other = prev.tabs.find((t) => t.id !== prev.activeTabId);
      if (other) {
        return { ...prev, splitSecondaryTabId: other.id };
      }
      const fresh = createSearchTab('', prev.prefs.defaultScope);
      return { ...prev, tabs: [...prev.tabs, fresh], splitSecondaryTabId: fresh.id };
    });
  };

  const handleSaveActiveOffline = async () => {
    if (!activeTab?.url) return;
    await saveWebPageToArchive({
      id: `offline-${Date.now()}`,
      query: activeTab.title,
      title: activeTab.title,
      url: activeTab.url,
      domain: activeTab.domain || 'web.reference',
      snippet: activeTab.excerpt || activeTab.snippet || '',
      source: activeTab.domain?.includes('who.int') ? 'who' : 'google',
      category: 'general',
      timestamp: Date.now(),
    });
  };

  const readAndExtractOpenTabs = useCallback(async () => {
    const pageTabs = workspace.tabs.filter((t) => t.kind === 'page' && t.url);
    const extracted: Array<{ id: string; title: string; url?: string; excerpt: string }> = [];
    await Promise.all(
      pageTabs.map(async (tab) => {
        if (tab.excerpt && tab.excerpt.length > 180 && !tab.suspended) {
          extracted.push({ id: tab.id, title: tab.title, url: tab.url, excerpt: tab.excerpt });
          return;
        }
        try {
          const res = await api.ai.readUrl(tab.url!, tab.title, tab.snippet || '');
          const combined = [
            res.description || '',
            ...(res.keyTakeaways || []).slice(0, 4),
            ...(res.paragraphs || []).slice(0, 6),
          ]
            .filter(Boolean)
            .join('\n')
            .slice(0, 3500);
          const finalExcerpt = combined || tab.snippet || tab.title;
          updateTab(tab.id, {
            title: res.title || tab.title,
            excerpt: finalExcerpt,
            suspended: false,
            lastActiveAt: Date.now(),
          });
          extracted.push({ id: tab.id, title: res.title || tab.title, url: tab.url, excerpt: finalExcerpt });
        } catch {
          extracted.push({
            id: tab.id,
            title: tab.title,
            url: tab.url,
            excerpt: tab.excerpt || tab.snippet || tab.title,
          });
        }
      })
    );
    return extracted;
  }, [workspace.tabs, updateTab]);

  const handleCopy = async (turn: SearchTurn) => {
    if (!turn.answer) return;
    try {
      await navigator.clipboard.writeText(turn.answer);
      setCopiedTurnId(turn.id);
      setTimeout(() => setCopiedTurnId((curr) => (curr === turn.id ? null : curr)), 1800);
    } catch {}
  };

  const handleExportSearchBrief = useCallback((turn: SearchTurn) => {
    const md = formatSearchBriefMarkdown({
      query: turn.query,
      answer: turn.answer,
      sources: turn.sources.map((s) => ({ title: s.title, url: s.url, domain: s.domain })),
      timestamp: turn.timestamp,
    });
    const slug = turn.query
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'search-brief';
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `doctorian-brief-${slug}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, []);

  const instantToolResult = useMemo(
    () => evaluateInstantSearchTool(queryInput),
    [queryInput]
  );

  const recentSearchQueries = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const h of workspace.history) {
      if (h.kind !== 'search') continue;
      const clean = String(h.title || '').trim();
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) continue;
      seen.add(key);
      list.push(clean);
      if (list.length >= 4) break;
    }
    return list;
  }, [workspace.history]);

  const handleCopyInstantResult = async () => {
    if (!instantToolResult) return;
    try {
      await navigator.clipboard.writeText(instantToolResult.result);
      setCopiedInstantTool(true);
      setTimeout(() => setCopiedInstantTool(false), 1500);
    } catch {}
  };

  const insertSearchOperator = (token: string) => {
    setQueryInput((prev) => {
      if (prev.includes(token.trim())) return prev;
      const sep = prev && !prev.endsWith(' ') ? ' ' : '';
      return `${prev}${sep}${token}`;
    });
    heroInputRef.current?.focus();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' && inlineGhostText) {
      e.preventDefault();
      setQueryInput((prev) => prev + inlineGhostText);
      return;
    }
    if (
      e.key === 'ArrowRight' &&
      inlineGhostText &&
      e.currentTarget.selectionStart === queryInput.length &&
      e.currentTarget.selectionEnd === queryInput.length
    ) {
      e.preventDefault();
      setQueryInput((prev) => prev + inlineGhostText);
      return;
    }
    if (!autocompleteOpen || autocompleteSuggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedSuggestionIdx((i) => (i + 1) % autocompleteSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedSuggestionIdx((i) => (i <= 0 ? autocompleteSuggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter' && selectedSuggestionIdx >= 0) {
      e.preventDefault();
      const picked = autocompleteSuggestions[selectedSuggestionIdx];
      if (picked?.kind === 'url' && picked.url) {
        openUrlInTab(picked.url, picked.text);
      } else if (picked) {
        void executeSearch(picked.text, { isFollowUp: false });
      }
    } else if (e.key === 'Escape') {
      setAutocompleteOpen(false);
    }
  };

  const renderAutocompleteDropdown = (className: string) => {
    if (!autocompleteOpen || autocompleteSuggestions.length === 0) return null;
    return (
      <div
        role="listbox"
        aria-label="Predicted search suggestions"
        className={`${className} rounded-lg bg-white dark:bg-[#0f1b33] border border-slate-300 dark:border-white/[0.15] shadow-xl overflow-hidden z-50 text-left py-1`}
      >
        {isPredicting && (
          <div className="px-3.5 py-1 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 border-b border-slate-100 dark:border-white/[0.06]">
            <Loader2 size={11} className="animate-spin text-teal-700 dark:text-teal-400" />
            <span>Predicting live searches…</span>
          </div>
        )}
        {autocompleteSuggestions.map((item, idx) => {
          const isSelected = selectedSuggestionIdx === idx;
          const kindLabel =
            item.kind === 'url'
              ? 'Open Site'
              : item.kind === 'wiki'
                ? 'Wiki'
                : item.kind === 'web'
                  ? 'Predict'
                  : item.kind === 'cached'
                    ? 'Offline'
                    : item.kind === 'guideline'
                      ? 'Health'
                      : item.kind === 'history'
                        ? 'Recent'
                        : 'Trending';
          return (
            <div
              key={`${item.text}-${item.kind}-${idx}`}
              role="option"
              aria-selected={isSelected}
              className={`w-full px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                isSelected
                  ? 'bg-teal-50 dark:bg-teal-500/20 text-teal-900 dark:text-teal-200'
                  : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.07]'
              }`}
            >
              <button
                type="button"
                onMouseEnter={() => scheduleHoverPrefetch(item.text)}
                onMouseLeave={cancelHoverPrefetch}
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (item.kind === 'url' && item.url) {
                    openUrlInTab(item.url, item.text);
                  } else {
                    void executeSearch(item.text, { isFollowUp: false });
                  }
                }}
                className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
              >
                {item.kind === 'url' ? (
                  <Globe size={15} className="text-teal-700 dark:text-teal-400 shrink-0" />
                ) : item.kind === 'wiki' ? (
                  <BookOpen size={14} className="text-indigo-500 shrink-0" />
                ) : item.kind === 'guideline' ? (
                  <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
                ) : item.kind === 'cached' ? (
                  <Zap size={14} className="text-amber-500 shrink-0" />
                ) : (
                  <Search size={14} className="text-slate-400 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className="font-medium break-words [overflow-wrap:anywhere] leading-snug"
                    style={{ fontSize: `${Math.round(13.5 * Math.min(1.3, zoomPercent / 100))}px` }}
                  >
                    {item.text}
                  </p>
                  {item.description && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.description}
                    </p>
                  )}
                </div>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10.5px] font-medium text-slate-400 uppercase tracking-wide hidden sm:inline">
                  {kindLabel}
                </span>
                {item.kind !== 'url' && (
                  <button
                    type="button"
                    title="Fill into search box"
                    aria-label={`Fill ${item.text}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setQueryInput(item.text);
                      setSelectedSuggestionIdx(-1);
                    }}
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/15 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <ArrowUp size={12} className="-rotate-45" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderTopNavHeader = () => (
    <header className="sticky top-0 z-30 h-13 px-3 sm:px-5 bg-white/65 dark:bg-slate-950/40 backdrop-blur-md border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
      {/* Zone 1: Brand Lockup */}
      <button
        type="button"
        onClick={handleResetActiveSearch}
        className="flex items-center gap-2 shrink-0 cursor-pointer group whitespace-nowrap"
      >
        <RealAppLogo className="w-7 h-7 transition-transform duration-150 group-hover:scale-105" />
        <span className="font-display text-[15.5px] font-bold tracking-tight whitespace-nowrap">
          <span className="text-teal-700 dark:text-teal-400">Doctorian</span>{' '}
          <span className="text-slate-900 dark:text-white">Search</span>
        </span>
      </button>

      {/* Zone 2: Horizontal Navigation Bar */}
      <nav aria-label="Search navigation" className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-1">
        {TOP_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isHomeActive = item.id === 'home' && activeTab?.kind === 'search' && !hasResults;
          const isAssistantActive = item.id === 'assistant' && agentOpen && agentMode === 'assistant';
          const isScopeActive =
            item.id !== 'home' &&
            item.id !== 'assistant' &&
            activeTab?.kind === 'search' &&
            (hasResults || activeScope !== 'all') &&
            activeScope === item.id;
          const active = isHomeActive || isAssistantActive || isScopeActive;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'home') {
                  handleResetActiveSearch();
                } else if (item.id === 'assistant') {
                  if (queryInput.trim() && !hasResults) {
                    void executeSearch(queryInput.trim(), { targetScope: 'all', mode: 'research', isFollowUp: false });
                  } else {
                    setAgentMode('assistant');
                    setAgentOpen(true);
                  }
                } else {
                  handleScopeChange(item.id);
                }
              }}
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-2 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'text-teal-700 dark:text-teal-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <Icon size={14} className={active ? 'text-teal-700 dark:text-teal-300' : 'text-slate-500 dark:text-slate-400'} />
              <span>{item.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-teal-600 dark:bg-teal-400"
                />
              )}
            </button>
          );
        })}

        {/* More Dropdown */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowMoreMenu((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-2 text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>More</span>
            <ChevronDown size={13} />
          </button>

          {showMoreMenu && (
            <div className="absolute right-0 sm:left-0 top-10 w-60 p-1.5 rounded-2xl bg-white dark:bg-[#111c33] border border-slate-200 dark:border-white/[0.12] shadow-xl z-50 text-left">
              {EXTRA_SCOPES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleScopeChange(sc.id)}
                  className={`w-full px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                    activeScope === sc.id
                      ? 'bg-blue-50 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300'
                      : 'hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <p className="text-xs font-semibold">{sc.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{sc.desc}</p>
                </button>
              ))}
              <div className="my-1 border-t border-slate-100 dark:border-white/[0.08]" />
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  setAgentMode('agent');
                  setAgentOpen(true);
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Bot size={14} className="text-teal-700 dark:text-teal-400" />
                <span>Autonomous Browsing Agent</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  setDrawerSection('bookmarks');
                  setDrawerOpen(true);
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Bookmark size={14} className="text-teal-700 dark:text-teal-400" />
                <span>Bookmarks &amp; History</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  setOllamaOpen(true);
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Cpu size={14} className="text-emerald-600 dark:text-emerald-400" />
                <span>Local Offline AI Setup</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* Zone 3: Right Utility Controls including Accessibility Magnifier for Eye Defects */}
      <div className="relative flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setMagnifierMenuOpen((v) => !v)}
          title="Magnifier & reading aid for low vision"
          aria-label="Open magnifier and zoom controls"
          className={`h-8 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
            zoomPercent > 100 || highContrast || readingGuide
              ? 'bg-teal-700 text-white border-teal-700'
              : 'bg-slate-100/90 dark:bg-white/[0.08] border-slate-200 dark:border-white/[0.1] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200'
          }`}
        >
          <ZoomIn size={15} />
          <span className="font-mono tabular-nums text-[11px]">{zoomPercent}%</span>
        </button>

        {magnifierMenuOpen && (
          <div className="absolute right-0 top-10 w-72 max-w-[calc(100vw-1.5rem)] p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/[0.16] shadow-2xl z-50 text-left space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Eye size={15} className="text-teal-700 dark:text-teal-400" />
                <span>Visual Magnifier</span>
              </div>
              <button
                type="button"
                onClick={() => setMagnifierMenuOpen(false)}
                aria-label="Close magnifier panel"
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-snug">
              Enlarge text and increase contrast while keeping everything neatly inside page boundaries.
            </p>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => stepZoom(-1)}
                disabled={zoomPercent <= 100}
                aria-label="Zoom out"
                className="flex-1 h-9 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center gap-1 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
              >
                <ZoomOut size={15} />
                <span>Smaller</span>
              </button>
              <span className="font-mono font-bold text-sm tabular-nums text-teal-700 dark:text-teal-400 w-12 text-center">
                {zoomPercent}%
              </span>
              <button
                type="button"
                onClick={() => stepZoom(1)}
                disabled={zoomPercent >= 175}
                aria-label="Zoom in"
                className="flex-1 h-9 rounded-lg bg-teal-700 hover:bg-teal-600 text-white flex items-center justify-center gap-1 text-xs font-semibold disabled:opacity-35 cursor-pointer"
              >
                <ZoomIn size={15} />
                <span>Larger</span>
              </button>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {ZOOM_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => handleSetZoom(lvl)}
                  className={`py-1.5 rounded text-[11px] font-mono font-semibold cursor-pointer border ${
                    zoomPercent === lvl
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {lvl}%
                </button>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
              <button
                type="button"
                onClick={toggleHighContrast}
                className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                  highContrast
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-black dark:border-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Contrast size={14} />
                  <span>High-Contrast Mode</span>
                </span>
                <span>{highContrast ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={() => setReadingGuide((v) => !v)}
                className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                  readingGuide
                    ? 'bg-amber-400 text-slate-950 border-amber-500'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Eye size={14} />
                  <span>Reading Guide Strip</span>
                </span>
                <span>{readingGuide ? 'ON' : 'OFF'}</span>
              </button>
              {(zoomPercent !== 100 || highContrast || readingGuide) && (
                <button
                  type="button"
                  onClick={() => {
                    handleSetZoom(100);
                    setHighContrast(false);
                    setReadingGuide(false);
                    try {
                      localStorage.setItem('doctorian_search_high_contrast_v1', 'false');
                    } catch {}
                  }}
                  className="w-full py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Reset visual settings
                </button>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setDrawerSection('settings');
            setDrawerOpen(true);
          }}
          title="Search & browser preferences"
          aria-label="Search settings"
          className="w-8 h-8 rounded-lg bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
        >
          <Settings size={15} />
        </button>

        <button
          type="button"
          onClick={() => {
            setDrawerSection('privacy');
            setDrawerOpen(true);
          }}
          title="Security & Privacy Shield"
          aria-label="Security shield"
          className="w-8 h-8 rounded-lg bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
        >
          <ShieldCheck size={15} />
        </button>

        <button
          type="button"
          onClick={() => {
            if (onOpenProfile) onOpenProfile();
            else if (onNavigate) onNavigate('profile');
            else {
              setDrawerSection('bookmarks');
              setDrawerOpen(true);
            }
          }}
          title="Account & Medical ID"
          aria-label="Open account"
          className="w-8 h-8 rounded-lg bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
        >
          <User size={15} />
        </button>

        <button
          type="button"
          onClick={() => void handleToggleFullscreen()}
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
          aria-label="Toggle fullscreen"
          className="hidden sm:flex w-8 h-8 rounded-lg bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 items-center justify-center transition-colors cursor-pointer"
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </div>
    </header>
  );

  const renderSearchView = () => {
    if (!hasResults) {
      return (
        <section
          className={`relative w-full flex-1 min-h-[calc(100dvh-116px)] flex flex-col items-center justify-between overflow-x-hidden px-4 sm:px-8 pt-8 sm:pt-12 pb-8 transition-colors duration-300 ${
            highContrast
              ? 'bg-white dark:bg-black text-black dark:text-white'
              : 'bg-transparent text-slate-900 dark:text-white'
          }`}
        >
          {/* Main Centered Hero Stack — sits cleanly on the permanent app background */}
          <div className="relative z-10 w-full max-w-5xl flex flex-col items-center text-center my-auto py-4">
            {/* Hero Brand Lockup */}
            <div className="mb-6 flex flex-col sm:flex-row items-center gap-3 sm:gap-4 select-none">
              <RealAppLogo className="w-13 h-13 sm:w-15 sm:h-15 drop-shadow-[0_6px_16px_rgba(15,23,42,0.16)] shrink-0" />
              <div className="text-center sm:text-left">
                <h1
                  className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.025em] leading-none"
                  style={{ textWrap: 'balance' }}
                >
                  <span className="text-teal-700 dark:text-teal-400">
                    Doctorian
                  </span>{' '}
                  <span className="text-slate-900 dark:text-white">
                    Search
                  </span>
                </h1>
                <p className="mt-1.5 text-sm sm:text-[15px] font-medium text-slate-600 dark:text-slate-300">
                  Fast research, safe web reading, and instant workplace tools.
                </p>
              </div>
            </div>

            {/* Clean Search Bar with Inline Ghost Prediction, Instant Tool & Magnifier */}
            <div className="relative w-full max-w-[48rem] min-w-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void executeSearch(queryInput, { isFollowUp: false });
                }}
                className="w-full"
              >
                <div
                  className={`group flex items-center w-full h-14 sm:h-[58px] rounded-2xl border focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-500/20 transition-all duration-150 pl-4 pr-2 ${
                    highContrast
                      ? 'bg-white dark:bg-black border-slate-900 dark:border-white shadow-lg'
                      : 'bg-white/92 dark:bg-slate-900/86 backdrop-blur-md border-slate-200/90 dark:border-white/[0.14] shadow-[0_10px_28px_rgba(15,23,42,0.08)] dark:shadow-[0_12px_32px_rgba(2,6,23,0.45)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => stepZoom(zoomPercent >= 175 ? -4 : 1)}
                    title={`Magnify text (currently ${zoomPercent}%)`}
                    aria-label={`Magnify text, currently ${zoomPercent} percent`}
                    className="p-1.5 rounded-lg text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-500/15 shrink-0 mr-2 cursor-pointer"
                  >
                    <ZoomIn size={20} />
                  </button>

                  <div className="relative flex-1 min-w-0 flex items-center h-full overflow-hidden">
                    {inlineGhostText && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 flex items-center pointer-events-none select-none overflow-hidden whitespace-pre text-[15px] sm:text-[16px]"
                        style={{ fontSize: `${Math.round(15.5 * Math.min(1.25, zoomPercent / 100))}px` }}
                      >
                        <span className="text-transparent">{queryInput}</span>
                        <span className="text-slate-400/90 dark:text-slate-500">{inlineGhostText}</span>
                      </div>
                    )}
                    <input
                      ref={heroInputRef}
                      type="text"
                      value={queryInput}
                      onFocus={() => setAutocompleteOpen(true)}
                      onBlur={() => setTimeout(() => setAutocompleteOpen(false), 180)}
                      onKeyDown={handleSearchKeyDown}
                      onChange={(e) => {
                        setQueryInput(e.target.value);
                        setAutocompleteOpen(true);
                        setSelectedSuggestionIdx(-1);
                      }}
                      placeholder="Search the web, enter a website URL, or ask anything..."
                      aria-label="Search the web, enter a website URL, or ask anything"
                      style={{ fontSize: `${Math.round(15.5 * Math.min(1.25, zoomPercent / 100))}px` }}
                      className={`relative z-10 w-full bg-transparent focus:outline-none min-w-0 ${
                        highContrast
                          ? 'text-black dark:text-white placeholder-slate-700 dark:placeholder-slate-300 font-medium'
                          : 'text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400'
                      }`}
                      autoComplete="off"
                    />
                  </div>

                  {inlineGhostText && (
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setQueryInput((prev) => prev + inlineGhostText);
                      }}
                      className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-500 mr-1.5 cursor-pointer shrink-0"
                    >
                      Tab
                    </button>
                  )}

                  {queryInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setQueryInput('');
                        setAutocompleteOpen(false);
                        setRemoteSuggestions([]);
                        heroInputRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 mr-1"
                    >
                      <X size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleVoiceSearch}
                    aria-label={isListening ? 'Stop voice search' : 'Voice search'}
                    title="Voice search"
                    className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 mr-1 ${
                      isListening
                        ? 'bg-rose-500 text-white'
                        : 'text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-500/15'
                    }`}
                  >
                    {isListening ? <MicOff size={17} /> : <Mic size={17} />}
                  </button>
                  <button
                    type="submit"
                    disabled={!queryInput.trim()}
                    aria-label="Search"
                    className="h-10 px-4 sm:px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-[14px] font-medium flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:cursor-default whitespace-nowrap"
                  >
                    Search
                  </button>
                </div>
              </form>

              {/* Predictive Instant Suggestions */}
              {renderAutocompleteDropdown('absolute left-0 right-0 top-[62px]')}
            </div>

            {/* Instant Safe Calculator / Unit Converter Card */}
            {instantToolResult && (
              <div className="mt-3 w-full max-w-[48rem] rounded-xl border border-teal-200/80 dark:border-teal-800/70 bg-white/92 dark:bg-slate-900/88 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-3 text-left shadow-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                    <Calculator size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                      {instantToolResult.label}
                      {instantToolResult.detail ? ` · ${instantToolResult.detail}` : ''}
                    </p>
                    <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white font-mono tabular-nums truncate">
                      {instantToolResult.expression} = {instantToolResult.result}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyInstantResult()}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedInstantTool ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                  <span>{copiedInstantTool ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}

            {/* Quick Research Operators */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 text-[11.5px]">
              <span className="text-slate-500 dark:text-slate-400 mr-1">Filter:</span>
              {SEARCH_OPERATORS.map((op) => (
                <button
                  key={op.token}
                  type="button"
                  title={op.hint}
                  onClick={() => insertSearchOperator(op.token)}
                  className="px-2.5 py-1 rounded-lg bg-white/75 dark:bg-slate-900/65 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 font-mono text-[11px] transition-colors cursor-pointer"
                >
                  {op.token.trim()}
                </button>
              ))}
            </div>

            {voiceError && (
              <p className="mt-2.5 text-xs font-medium text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 px-3 py-1.5 rounded-lg">
                {voiceError}
              </p>
            )}

            {/* Focused Action Row */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSearchMode('research');
                  if (queryInput.trim()) {
                    void executeSearch(queryInput.trim(), { targetScope: 'all', mode: 'research', isFollowUp: false });
                  } else {
                    void executeSearch('Latest global scientific and technology breakthroughs', {
                      targetScope: 'academic',
                      mode: 'research',
                      isFollowUp: false,
                    });
                  }
                }}
                className="h-9 px-3.5 rounded-xl bg-white/80 hover:bg-white dark:bg-slate-900/70 dark:hover:bg-slate-800/90 backdrop-blur-md border border-slate-200/85 dark:border-white/[0.12] text-slate-800 dark:text-slate-100 text-[12.5px] font-medium inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen size={14} className="text-teal-700 dark:text-teal-400" />
                <span>Deep Research</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSearchMode('daily');
                  if (queryInput.trim()) {
                    void executeSearch(queryInput.trim(), { targetScope: 'all', mode: 'daily', isFollowUp: false });
                  } else {
                    setAgentMode('agent');
                    setAgentOpen(true);
                  }
                }}
                className="h-9 px-3.5 rounded-xl bg-white/80 hover:bg-white dark:bg-slate-900/70 dark:hover:bg-slate-800/90 backdrop-blur-md border border-slate-200/85 dark:border-white/[0.12] text-slate-800 dark:text-slate-100 text-[12.5px] font-medium inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bot size={14} className="text-slate-600 dark:text-slate-300" />
                <span>Task Agent</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (queryInput.trim()) {
                    void executeSearch(queryInput.trim(), { targetScope: 'uganda', isFollowUp: false });
                  } else {
                    void executeSearch('Uganda Clinical Guidelines first-line protocols', {
                      targetScope: 'uganda',
                      isFollowUp: false,
                    });
                  }
                }}
                className="h-9 px-3.5 rounded-xl bg-white/80 hover:bg-white dark:bg-slate-900/70 dark:hover:bg-slate-800/90 backdrop-blur-md border border-slate-200/85 dark:border-white/[0.12] text-slate-800 dark:text-slate-100 text-[12.5px] font-medium inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
                <span>Clinical Guidelines</span>
              </button>

              <button
                type="button"
                onClick={handleLuckySearch}
                className="h-9 px-3.5 rounded-xl bg-white/80 hover:bg-white dark:bg-slate-900/70 dark:hover:bg-slate-800/90 backdrop-blur-md border border-slate-200/85 dark:border-white/[0.12] text-slate-800 dark:text-slate-100 text-[12.5px] font-medium inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Dices size={14} className="text-slate-600 dark:text-slate-300" />
                <span>Discover</span>
              </button>
            </div>

            {/* Quick Site Shortcuts Row */}
            <div className="mt-6 w-full max-w-4xl flex flex-wrap items-start justify-center gap-3.5 sm:gap-5">
              {quickSites.map((site) => (
                <div key={site.id} className="relative group flex flex-col items-center w-[62px] sm:w-[68px]">
                  <button
                    type="button"
                    onClick={() => openUrlInTab(site.url, site.name, `${site.name} web portal`)}
                    className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-white/90 hover:bg-white dark:bg-slate-900/82 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-white/[0.12] shadow-sm flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
                    title={`Open ${site.name}`}
                  >
                    <QuickSiteIcon brand={site.brand} name={site.name} />
                  </button>
                  {site.custom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveQuickSite(site.id);
                      }}
                      aria-label={`Remove ${site.name}`}
                      className="absolute -top-1.5 -right-0.5 w-5 h-5 rounded-full bg-slate-900 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  )}
                  <span className="mt-1.5 text-[12px] font-medium truncate max-w-full text-slate-700 dark:text-slate-200">
                    {site.name}
                  </span>
                </div>
              ))}

              {/* + Add Site Tile */}
              <div className="flex flex-col items-center w-[62px] sm:w-[68px]">
                <button
                  type="button"
                  onClick={() => setShowAddSiteModal(true)}
                  className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-white/75 hover:bg-white dark:bg-slate-900/65 dark:hover:bg-slate-800 border border-dashed border-slate-300 dark:border-white/[0.2] text-slate-600 dark:text-slate-300 flex items-center justify-center transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
                  title="Add custom site shortcut"
                >
                  <Plus size={20} />
                </button>
                <span className="mt-1.5 text-[12px] font-medium text-slate-700 dark:text-slate-200">
                  Add Site
                </span>
              </div>
            </div>

            {/* Recent Searches Strip */}
            {recentSearchQueries.length > 0 && (
              <div className="mt-5 w-full max-w-3xl flex flex-wrap items-center justify-center gap-2 text-[12px]">
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium">
                  <History size={12} />
                  <span>Recent:</span>
                </span>
                {recentSearchQueries.map((rq) => (
                  <button
                    key={rq}
                    type="button"
                    onClick={() => void executeSearch(rq, { isFollowUp: false })}
                    className="px-2.5 py-1 rounded-lg bg-white/70 hover:bg-white dark:bg-slate-900/65 dark:hover:bg-slate-800 border border-slate-200/75 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 max-w-[200px] truncate cursor-pointer transition-colors"
                  >
                    {rq}
                  </button>
                ))}
              </div>
            )}

            {/* Clean Trending Discovery Strip */}
            <div className="mt-5 w-full max-w-4xl px-4 py-2.5 rounded-2xl bg-white/75 dark:bg-slate-900/65 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.1] shadow-xs flex items-center justify-start sm:justify-center gap-x-4 gap-y-1.5 overflow-x-auto no-scrollbar">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                <Flame size={13} className="text-amber-500 fill-current" />
                <span>Trending:</span>
              </span>
              {TRENDING_SEARCHES.map((term, tIdx) => (
                <React.Fragment key={term}>
                  {tIdx > 0 && (
                    <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-600 select-none">
                      ·
                    </span>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => scheduleHoverPrefetch(term)}
                    onMouseLeave={cancelHoverPrefetch}
                    onClick={() => void executeSearch(term, { isFollowUp: false })}
                    className="text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-teal-300 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    {term}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {/* 4 Core Capability Cards */}
            <div className="mt-5 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-left">
              <button
                type="button"
                onClick={() => {
                  setSearchMode('research');
                  heroInputRef.current?.focus();
                }}
                className="group p-4 rounded-2xl bg-white/82 hover:bg-white dark:bg-slate-900/72 dark:hover:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.1] shadow-sm transition-colors cursor-pointer flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[14.5px] font-semibold text-slate-900 dark:text-white leading-tight">
                    Deep Research
                  </h2>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    {lastSearchMetric
                      ? `Last multi-source run: ${(lastSearchMetric.ms / 1000).toFixed(1)}s`
                      : 'Reads live pages, compares sources, and exports briefs.'}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-teal-700 dark:text-teal-400 group-hover:underline">
                    <span>Start Research</span>
                    <ArrowRight size={12} />
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawerSection('privacy');
                  setDrawerOpen(true);
                }}
                className="group p-4 rounded-2xl bg-white/82 hover:bg-white dark:bg-slate-900/72 dark:hover:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.1] shadow-sm transition-colors cursor-pointer flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[14.5px] font-semibold text-slate-900 dark:text-white leading-tight">
                    Privacy Shield
                  </h2>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    {shieldStats.paramsStripped > 0 || shieldStats.trackersBlocked > 0
                      ? `${shieldStats.paramsStripped} trackers stripped across ${shieldStats.pagesScanned} pages.`
                      : 'SSRF-safe reading and tracker stripping active.'}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-teal-700 dark:text-teal-400 group-hover:underline">
                    <span>Inspect Shield</span>
                    <ArrowRight size={12} />
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAgentMode('agent');
                  setAgentOpen(true);
                }}
                className="group p-4 rounded-2xl bg-white/82 hover:bg-white dark:bg-slate-900/72 dark:hover:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.1] shadow-sm transition-colors cursor-pointer flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[14.5px] font-semibold text-slate-900 dark:text-white leading-tight">
                    Task Agent
                  </h2>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    Chain live searches, open top URLs, and compare findings.
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-teal-700 dark:text-teal-400 group-hover:underline">
                    <span>Open Agent</span>
                    <ArrowRight size={12} />
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawerSection('dictionaries');
                  setDrawerOpen(true);
                }}
                className="group p-4 rounded-2xl bg-white/82 hover:bg-white dark:bg-slate-900/72 dark:hover:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.1] shadow-sm transition-colors cursor-pointer flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0 mt-0.5">
                  <BookOpen size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[14.5px] font-semibold text-slate-900 dark:text-white leading-tight">
                    Offline &amp; Dictionaries
                  </h2>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    {isOnline
                      ? 'Saved pages and 16 downloadable language packs.'
                      : 'Offline archive and downloaded dictionaries active.'}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-teal-700 dark:text-teal-400 group-hover:underline">
                    <span>Open Dictionaries</span>
                    <ArrowRight size={12} />
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Bottom-Right Preferences Dock (Permanent App Background — no wallpaper swapper) */}
          <div className="relative z-20 mt-4 w-full max-w-5xl flex items-center justify-end">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowCustomizeMenu((v) => !v)}
                className="h-9 px-3.5 rounded-xl bg-white/85 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 backdrop-blur-md border border-slate-200/85 dark:border-white/[0.12] text-slate-800 dark:text-white text-[12.5px] font-medium shadow-xs inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal size={14} className="text-teal-700 dark:text-teal-400" />
                <span>Preferences</span>
              </button>

              {showCustomizeMenu && (
                <div className="absolute right-0 bottom-11 w-64 p-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl text-left z-40 space-y-1">
                  <p className="px-2.5 pt-1 pb-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Search Preferences
                  </p>
                  <button
                    type="button"
                    onClick={toggleCompactResults}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[12.5px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span>Compact Result Cards</span>
                    <span className={`font-medium ${compactResults ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'}`}>
                      {compactResults ? 'On' : 'Off'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHighContrast((v) => !v)}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[12.5px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span>High-Contrast Mode</span>
                    <span className={`font-medium ${highContrast ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'}`}>
                      {highContrast ? 'On' : 'Off'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadingGuide((v) => !v)}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[12.5px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span>Reading Guide Strip</span>
                    <span className={`font-medium ${readingGuide ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'}`}>
                      {readingGuide ? 'On' : 'Off'}
                    </span>
                  </button>
                  <div className="pt-1 mt-1 border-t border-slate-100 dark:border-slate-800 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowCustomizeMenu(false);
                        setDrawerSection('privacy');
                        setDrawerOpen(true);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[12px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span>Privacy Shield Stats</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">{shieldStats.paramsStripped}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWorkspace((prev) => ({ ...prev, history: [] }));
                        setShowCustomizeMenu(false);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[12px] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <span>Clear Local History</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Add Custom Quick Site Modal */}
          {showAddSiteModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
              <div className="fixed inset-0" onClick={() => setShowAddSiteModal(false)} />
              <form
                onSubmit={handleAddQuickSite}
                className="relative z-10 w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/[0.1] p-5 shadow-2xl text-left space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Add Quick Shortcut</h3>
                  <button
                    type="button"
                    onClick={() => setShowAddSiteModal(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Site Name</label>
                  <input
                    type="text"
                    required
                    value={newSiteName}
                    onChange={(e) => setNewSiteName(e.target.value)}
                    placeholder="e.g. PubMed"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.12] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Website URL</label>
                  <input
                    type="text"
                    required
                    value={newSiteUrl}
                    onChange={(e) => setNewSiteUrl(e.target.value)}
                    placeholder="https://pubmed.ncbi.nlm.nih.gov"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.12] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddSiteModal(false)}
                    className="h-9 px-3.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Add Site
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      );
    }

    // RESULTS STATE: Transparent canvas sitting directly on the permanent app background
    return (
      <div
        ref={resultsScrollRef}
        className={`relative flex-1 min-h-0 overflow-y-auto text-slate-900 dark:text-slate-100 ${
          highContrast ? 'bg-white dark:bg-black' : 'bg-transparent'
        }`}
      >
        {/* Sticky Results Command Bar */}
        <div
          className={`sticky top-0 z-20 border-b ${
            highContrast
              ? 'bg-white dark:bg-black border-slate-900 dark:border-white'
              : 'bg-white/80 dark:bg-slate-950/60 backdrop-blur-md border-slate-200/80 dark:border-white/[0.08]'
          }`}
        >
          <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 pt-2.5 pb-2 space-y-2 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={handleResetActiveSearch}
                title="Back to Search Home"
                aria-label="Back to Search Home"
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft size={15} />
              </button>

              <div className="relative flex-1 min-w-0 max-w-3xl">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void executeSearch(queryInput, { isFollowUp: false });
                  }}
                  className="w-full"
                >
                  <div
                    className={`flex items-center h-10 rounded-xl border focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-500/20 pl-3 pr-1.5 transition-all min-w-0 ${
                      highContrast
                        ? 'bg-white dark:bg-black border-slate-900 dark:border-white'
                        : 'bg-white/90 dark:bg-slate-900/80 border-slate-300/90 dark:border-white/[0.14]'
                    }`}
                  >
                    <Search size={15} className="text-teal-700 dark:text-teal-400 shrink-0 mr-2" aria-hidden="true" />
                    <div className="relative flex-1 min-w-0 flex items-center h-full overflow-hidden">
                      {inlineGhostText && autocompleteOpen && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center pointer-events-none select-none overflow-hidden whitespace-pre text-[14.5px]"
                        >
                          <span className="text-transparent">{queryInput}</span>
                          <span className="text-slate-400 dark:text-slate-500">{inlineGhostText}</span>
                        </div>
                      )}
                      <input
                        ref={topInputRef}
                        type="text"
                        value={queryInput}
                        onFocus={() => setAutocompleteOpen(true)}
                        onBlur={() => setTimeout(() => setAutocompleteOpen(false), 180)}
                        onKeyDown={handleSearchKeyDown}
                        onChange={(e) => {
                          setQueryInput(e.target.value);
                          setAutocompleteOpen(true);
                          setSelectedSuggestionIdx(-1);
                        }}
                        placeholder="Search web, predict queries, or enter a URL..."
                        aria-label="Search query or website URL"
                        className={`relative z-10 w-full bg-transparent text-[14.5px] focus:outline-none min-w-0 ${
                          highContrast
                            ? 'text-black dark:text-white placeholder-slate-700 dark:placeholder-slate-300 font-medium'
                            : 'text-slate-900 dark:text-slate-100 placeholder-slate-400'
                        }`}
                        autoComplete="off"
                      />
                    </div>
                    {queryInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setQueryInput('');
                          setRemoteSuggestions([]);
                          topInputRef.current?.focus();
                        }}
                        aria-label="Clear search"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
                      >
                        <X size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={toggleVoiceSearch}
                      aria-label={isListening ? 'Stop voice search' : 'Voice search'}
                      className={`p-1.5 rounded-lg mx-0.5 cursor-pointer shrink-0 transition-colors ${
                        isListening
                          ? 'bg-rose-500 text-white'
                          : 'text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-500/15'
                      }`}
                    >
                      {isListening ? <MicOff size={15} /> : <Mic size={15} />}
                    </button>
                    <button
                      type="submit"
                      disabled={!queryInput.trim()}
                      className="h-7 px-3 rounded-lg bg-teal-700 hover:bg-teal-600 disabled:opacity-45 text-white text-[12px] font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      Search
                    </button>
                  </div>
                </form>

                {renderAutocompleteDropdown('absolute left-0 right-0 top-[44px]')}
              </div>

              {/* Inline Magnifier Stepper for Eye Defects */}
              <div className="hidden md:inline-flex items-center border border-slate-200/90 dark:border-slate-700 rounded-xl bg-white/85 dark:bg-slate-900/75 shrink-0 overflow-hidden">
                <button
                  type="button"
                  onClick={() => stepZoom(-1)}
                  disabled={zoomPercent <= 100}
                  aria-label="Smaller text"
                  title="Decrease magnification"
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                >
                  <ZoomOut size={14} />
                </button>
                <span className="px-1.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {zoomPercent}%
                </span>
                <button
                  type="button"
                  onClick={() => stepZoom(1)}
                  disabled={zoomPercent >= 175}
                  aria-label="Larger text"
                  title="Magnify text for easier reading"
                  className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer text-teal-700 dark:text-teal-400"
                >
                  <ZoomIn size={14} />
                </button>
              </div>
            </div>

            {/* Inline Vertical Scope Filters + Research Mode & Dictionaries */}
            <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar text-[12.5px]">
              <div className="flex items-center gap-1 shrink-0">
                {(
                  [
                    { id: 'all' as SearchVertical, label: 'All Web' },
                    { id: 'academic' as SearchVertical, label: 'Academic' },
                    { id: 'news' as SearchVertical, label: 'News' },
                    { id: 'uganda' as SearchVertical, label: 'Health / UCG' },
                    { id: 'images' as SearchVertical, label: 'Images' },
                    { id: 'videos' as SearchVertical, label: 'Videos' },
                  ] as const
                ).map((tabItem) => {
                  const selected = activeScope === tabItem.id;
                  return (
                    <button
                      key={tabItem.id}
                      type="button"
                      onClick={() => handleScopeChange(tabItem.id)}
                      className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-teal-700/12 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {tabItem.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  aria-label="Search depth mode"
                  value={searchMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as 'digest' | 'research' | 'daily' | 'education';
                    setSearchMode(nextMode);
                    if (latestTurn?.query) {
                      void executeSearch(latestTurn.query, { mode: nextMode, targetScope: activeScope, isFollowUp: false });
                    }
                  }}
                  className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.12] bg-white/85 dark:bg-slate-900/75 text-[12px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="research" className="text-slate-900">Marathon Research</option>
                  <option value="daily" className="text-slate-900">Daily Work &amp; Tasks</option>
                  <option value="education" className="text-slate-900">Education &amp; Study</option>
                  <option value="digest" className="text-slate-900">Quick Lookup</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setAgentMode('agent');
                    setAgentOpen(true);
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-teal-200 dark:border-teal-500/30 bg-teal-50/90 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer hover:bg-teal-100 dark:hover:bg-teal-500/25"
                >
                  <Bot size={12} />
                  <span>Task Agent</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerSection('dictionaries');
                    setDrawerOpen(true);
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.14] bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer hover:bg-white dark:hover:bg-slate-800"
                >
                  <BookOpen size={12} className="text-teal-700 dark:text-teal-400" />
                  <span>Dictionaries</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Balanced 2-Column Desktop Results Layout — strictly contained within page boundaries */}
        <main className="relative z-10 w-full max-w-6xl mx-auto px-3 sm:px-6 pt-5 pb-24 min-w-0 overflow-x-hidden">
          {instantToolResult && (
            <div className="mb-4 max-w-3xl rounded-xl border border-teal-200/80 dark:border-teal-800/70 bg-white/90 dark:bg-slate-900/85 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                  <Calculator size={15} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                    {instantToolResult.label}
                    {instantToolResult.detail ? ` · ${instantToolResult.detail}` : ''}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white font-mono tabular-nums truncate">
                    {instantToolResult.expression} = {instantToolResult.result}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyInstantResult()}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedInstantTool ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                <span>{copiedInstantTool ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start min-w-0">
            {/* Primary Answer & Sources Column */}
            <div className="min-w-0 max-w-full">
              <div className="space-y-5 min-w-0">
                {turns.map((turn, idx) => (
                  <SearchTurnArticle
                    key={turn.id}
                    turn={turn}
                    isLast={idx === turns.length - 1}
                    isSearching={isSearching}
                    copiedTurnId={copiedTurnId}
                    speakingTurnId={speakingTurnId}
                    zoomPercent={zoomPercent}
                    highContrast={highContrast}
                    latestTurnRef={latestTurnRef}
                    onOpenUrl={openUrlInTab}
                    onRetry={(q, sc) => void executeSearch(q, { targetScope: sc, isFollowUp: false })}
                    onCopy={(t) => void handleCopy(t)}
                    onSpeakToggle={speakTurnAnswer}
                    onLoadMore={(tid) => void handleLoadMoreResults(tid)}
                    onOpenDictionaries={() => {
                      setDrawerSection('dictionaries');
                      setDrawerOpen(true);
                    }}
                    onAskAssistant={(q) => {
                      setAgentMode('assistant');
                      setAgentInitialPrompt(`Expand on "${q}" with practical next steps.`);
                      setAgentOpen(true);
                    }}
                    compact={compactResults}
                    onExportBrief={handleExportSearchBrief}
                  />
                ))}
              </div>

              {/* Inline Follow-Up Bar */}
              {!isSearching && latestTurn && latestTurn.scope !== 'images' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void executeSearch(followUpInput, { isFollowUp: true });
                  }}
                  className="mt-5"
                >
                  <div className="flex items-center h-12 rounded-xl bg-white/88 dark:bg-slate-900/78 backdrop-blur-md border border-slate-300/90 dark:border-white/[0.14] focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-500/20 pl-4 pr-2 shadow-sm transition-all">
                    <input
                      type="text"
                      value={followUpInput}
                      onChange={(e) => setFollowUpInput(e.target.value)}
                      placeholder="Ask a follow-up question..."
                      aria-label="Ask a follow-up question"
                      className="w-full bg-transparent text-[14.5px] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none min-w-0"
                      autoComplete="off"
                    />
                    <button
                      type="submit"
                      disabled={!followUpInput.trim()}
                      className="h-8 px-4 rounded-lg bg-teal-700 hover:bg-teal-600 disabled:opacity-45 text-white text-xs font-semibold flex items-center gap-1 transition-all shrink-0 ml-2 cursor-pointer disabled:cursor-default"
                    >
                      <span>Ask</span>
                      <ArrowUp size={13} strokeWidth={2.25} />
                    </button>
                  </div>
                </form>
              )}

              {/* Authoritative Worldwide Primary Sources List */}
              {latestTurn && latestTurn.scope !== 'images' && (
                <PrimarySourcesSection
                  turnId={latestTurn.id}
                  sources={latestTurn.sources}
                  totalResults={latestTurn.totalResults}
                  hasMore={latestTurn.hasMore}
                  isLoadingMore={latestTurn.isLoadingMore}
                  categoryCounts={latestTurn.categoryCounts}
                  showAllSources={showAllSources}
                  bookmarks={workspace.bookmarks}
                  zoomPercent={zoomPercent}
                  highContrast={highContrast}
                  onToggleShowAll={() => setShowAllSources((prev) => !prev)}
                  onLoadMore={(tid) => void handleLoadMoreResults(tid)}
                  onOpenUrl={openUrlInTab}
                  onToggleBookmark={toggleBookmark}
                />
              )}
            </div>

            {/* Contextual Intelligence Rail (Source Breakdown, Related Deep-Dives, Quick Workspace Actions) */}
            {latestTurn && (
              <aside className="lg:sticky lg:top-28 space-y-4">
                {latestTurn.sourceBreakdown.length > 0 && (
                  <div className="rounded-2xl bg-white/82 dark:bg-slate-900/72 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.1] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.05)]">
                    <h3 className="text-[12.5px] font-semibold text-slate-900 dark:text-white mb-2.5">
                      Source Coverage
                    </h3>
                    <div className="text-[12.5px] text-slate-600 dark:text-slate-300 space-y-1.5">
                      {latestTurn.sourceBreakdown.map((srcName) => (
                        <div key={srcName} className="flex items-center justify-between py-0.5">
                          <span>{srcName}</span>
                          <Check size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {latestTurn.scope !== 'images' && !isSearching && (
                  <div className="rounded-2xl bg-white/82 dark:bg-slate-900/72 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.1] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.05)]">
                    <h3 className="text-[12.5px] font-semibold text-slate-900 dark:text-white mb-2.5">
                      Explore Deeper
                    </h3>
                    <div className="space-y-1.5">
                      {getFollowUpSuggestions(latestTurn.query, latestTurn.scope).map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => void executeSearch(suggestion, { isFollowUp: true })}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100/80 dark:hover:bg-white/[0.06] text-[12.5px] text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        >
                          <span className="line-clamp-2">{suggestion}</span>
                          <ArrowRight size={13} className="text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl bg-white/82 dark:bg-slate-900/72 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.1] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.05)] space-y-2">
                  <h3 className="text-[12.5px] font-semibold text-slate-900 dark:text-white mb-1">
                    Browser Workspace
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setAgentMode('assistant');
                      setAgentInitialPrompt(`Summarize and analyze "${latestTurn.query}" with actionable takeaways.`);
                      setAgentOpen(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-slate-100/80 dark:hover:bg-white/[0.06] text-[12.5px] font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <BookOpen size={14} className="text-teal-700 dark:text-teal-400" />
                    <span>Deep Dive &amp; Summary</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerSection('privacy');
                      setDrawerOpen(true);
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-slate-100/80 dark:hover:bg-white/[0.06] text-[12.5px] font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
                    <span>Privacy Shield ({shieldStats.paramsStripped} stripped)</span>
                  </button>
                </div>
              </aside>
            )}
          </div>
        </main>
      </div>
    );
  };

  const renderTabPane = (tab: BrowserTab, isSplitSecondary = false) => {
    if (tab.kind === 'page' && tab.url) {
      const isBm = workspace.bookmarks.some((b) => b.url === tab.url);
      return (
        <Suspense fallback={null}>
          <BrowserPagePane
            tab={tab}
            prefs={workspace.prefs}
            isBookmarked={isBm}
            isSplitSecondary={isSplitSecondary}
            isSplitActive={Boolean(secondaryTab)}
            zoomPercent={zoomPercent}
            highContrast={highContrast}
            onZoomChange={handleSetZoom}
            onToggleHighContrast={toggleHighContrast}
            onSearchFromBrowser={(q) => {
              const targetTab = createNewSearchTab(q, activeScope);
              void executeSearch(q, { targetTabId: targetTab, targetScope: activeScope, isFollowUp: false });
            }}
            onUpdateTab={updateTab}
            onNavigateInTab={navigateInTab}
            onToggleBookmark={toggleBookmark}
            onRecordDownload={recordDownload}
            onAskAiAboutPage={(ctx) => {
              setAgentMode('assistant');
              setAgentInitialPrompt(
                `Summarize and analyze "${ctx.title}" (${ctx.url}). Focus on key clinical or factual takeaways.\n\nExcerpt:\n${ctx.excerpt.slice(0, 1000)}`
              );
              setAgentOpen(true);
            }}
            onToggleSplit={handleToggleSplit}
            onClosePane={
              isSplitSecondary
                ? () => setWorkspace((prev) => ({ ...prev, splitSecondaryTabId: null }))
                : undefined
            }
            onShieldUpdated={() => setShieldStatsVersion((v) => v + 1)}
          />
        </Suspense>
      );
    }
    return renderSearchView();
  };

  return (
    <div
      onMouseMove={(e) => {
        if (readingGuide) setReadingGuideY(e.clientY);
      }}
      onTouchMove={(e) => {
        if (readingGuide && e.touches[0]) setReadingGuideY(e.touches[0].clientY);
      }}
      className={`w-full max-w-full min-h-[calc(100dvh-68px)] flex flex-col overflow-x-hidden ${
        highContrast ? 'bg-white dark:bg-black text-black dark:text-white' : 'bg-transparent text-slate-900 dark:text-slate-100'
      }`}
    >
      {readingGuide && readingGuideY !== null && (
        <div
          aria-hidden="true"
          style={{ top: `${Math.max(0, readingGuideY - 22)}px` }}
          className="fixed left-0 right-0 h-11 bg-amber-300/25 border-y-2 border-amber-500/70 pointer-events-none z-50 transition-[top] duration-75"
        />
      )}
      {/* Compact Browser Tab & Split-Workspace Bar */}
      <div className="h-9 px-2.5 sm:px-3.5 bg-white/45 dark:bg-slate-950/30 backdrop-blur-md border-b border-slate-200/70 dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0 select-none">
        <div className="flex items-end gap-1 overflow-x-auto no-scrollbar min-w-0 flex-1 h-full pt-1">
          {workspace.tabs.map((tab) => {
            const isActive = tab.id === activeTab?.id;
            const grp = tab.groupId ? workspace.groups.find((g) => g.id === tab.groupId) : undefined;
            const grpClasses = grp ? getGroupColorClasses(grp.color) : null;
            return (
              <div
                key={tab.id}
                onClick={() =>
                  setWorkspace((prev) => ({
                    ...prev,
                    activeTabId: tab.id,
                    tabs: prev.tabs.map((t) =>
                      t.id === tab.id ? { ...t, lastActiveAt: Date.now() } : t
                    ),
                  }))
                }
                className={`group flex items-center gap-1.5 px-2.5 text-[11.5px] max-w-[180px] shrink-0 cursor-pointer transition-all ${
                  isActive
                    ? 'h-8 rounded-t-lg bg-white dark:bg-[#0d1526] text-slate-900 dark:text-white font-medium border-x border-t border-slate-200/90 dark:border-white/[0.1]'
                    : 'h-6.5 mb-0.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.07]'
                }`}
                title={tab.url || tab.title}
              >
                {grpClasses && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${grpClasses.dot}`} />}
                {tab.suspended ? (
                  <Moon size={11} className="shrink-0 text-amber-500 dark:text-amber-300/80" />
                ) : tab.kind === 'page' ? (
                  <Globe size={11} className="shrink-0 text-teal-700 dark:text-teal-400" />
                ) : (
                  <Search size={11} className="shrink-0 opacity-70" />
                )}
                <span className="truncate">{tab.title}</span>
                {workspace.tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tab.id);
                    }}
                    aria-label={`Close ${tab.title}`}
                    className="opacity-55 hover:opacity-100 p-0.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/15 shrink-0 cursor-pointer"
                  >
                    <X size={10} />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => createNewSearchTab()}
            title="New tab"
            aria-label="New tab"
            className="w-6.5 h-6.5 mb-0.5 rounded-full text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <Plus size={13} />
          </button>
          {workspace.closedTabs.length > 0 && (
            <button
              type="button"
              onClick={reopenClosedTab}
              title="Reopen closed tab"
              aria-label="Reopen closed tab"
              className="w-6.5 h-6.5 mb-0.5 rounded-full text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <Undo2 size={12} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleToggleSplit}
            title={secondaryTab ? 'Exit split screen' : 'Split screen'}
            aria-label="Toggle split screen"
            className={`hidden md:inline-flex w-6.5 h-6.5 items-center justify-center rounded-md cursor-pointer transition-colors ${
              secondaryTab
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-white/10'
            }`}
          >
            <Columns2 size={13} />
          </button>
          <button
            type="button"
            onClick={() => {
              setDrawerSection('bookmarks');
              setDrawerOpen(true);
            }}
            title="Bookmarks & History"
            aria-label="Open browser workspace"
            className="w-6.5 h-6.5 inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-white/10 cursor-pointer transition-colors"
          >
            <Bookmark size={13} />
          </button>
          <button
            type="button"
            onClick={() => {
              setAgentMode('agent');
              setAgentOpen(true);
            }}
            title="Autonomous Browsing Agent"
            aria-label="Open autonomous agent"
            className="w-6.5 h-6.5 inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-white/10 cursor-pointer transition-colors"
          >
            <Bot size={13} />
          </button>
        </div>
      </div>

      {/* Signature Doctorian Search Top Navigation Bar matching mockup */}
      {renderTopNavHeader()}

      {/* Main Browser Content Viewport */}
      <div
        className={`flex-1 flex flex-col min-h-0 ${
          secondaryTab ? 'md:grid md:grid-cols-2 md:divide-x md:divide-slate-200 dark:md:divide-slate-800' : ''
        }`}
      >
        <div className="flex flex-col flex-1 min-h-0 min-w-0">
          {activeTab && renderTabPane(activeTab, false)}
        </div>
        {secondaryTab && (
          <div className="hidden md:flex flex-col min-h-0 min-w-0">
            {renderTabPane(secondaryTab, true)}
          </div>
        )}
      </div>

      {/* Workspace Drawer (Lazy-loaded on demand) */}
      {drawerOpen && (
        <Suspense fallback={null}>
          <BrowserWorkspaceDrawer
            isOpen={drawerOpen}
            initialSection={drawerSection}
            bookmarks={workspace.bookmarks}
            history={workspace.history}
            downloads={workspace.downloads}
            prefs={workspace.prefs}
            shieldStatsVersion={shieldStatsVersion}
            onClose={() => setDrawerOpen(false)}
            onOpenUrlInTab={(url, title) => openUrlInTab(url, title)}
            onRunSearch={(q) => void executeSearch(q, { isFollowUp: false })}
            onAddBookmark={(entry) =>
              setWorkspace((prev) => ({ ...prev, bookmarks: [entry, ...prev.bookmarks].slice(0, 300) }))
            }
            onImportBookmarks={(entries) =>
              setWorkspace((prev) => ({
                ...prev,
                bookmarks: [
                  ...entries.filter((e) => !prev.bookmarks.some((b) => b.url === e.url)),
                  ...prev.bookmarks,
                ].slice(0, 300),
              }))
            }
            onRemoveBookmark={(id) =>
              setWorkspace((prev) => ({ ...prev, bookmarks: prev.bookmarks.filter((b) => b.id !== id) }))
            }
            onClearHistory={() => setWorkspace((prev) => ({ ...prev, history: [] }))}
            onClearAiMemory={() => {
              try {
                localStorage.removeItem('doctorian_browser_ai_memory_v1');
              } catch {}
            }}
            onUpdatePrefs={updatePrefs}
            onRecordDownload={recordDownload}
            onOpenOllamaSetup={() => setOllamaOpen(true)}
            onSuspendInactiveTabs={suspendInactiveTabs}
          />
        </Suspense>
      )}

      {/* AI Assistant & Autonomous Agent (Lazy-loaded on demand) */}
      {agentOpen && (
        <Suspense fallback={null}>
          <BrowserAgentPanel
            isOpen={agentOpen}
            initialMode={agentMode}
            initialPrompt={agentInitialPrompt}
            activeTab={activeTab || null}
            tabs={workspace.tabs}
            preferredModelId={workspace.prefs.preferredModelId}
            saveAiMemory={workspace.prefs.saveAiMemory}
            onClose={() => setAgentOpen(false)}
            onChangeModel={(modelId) => updatePrefs({ preferredModelId: modelId })}
            onExecuteSearch={async (q, sc, modeOverride) => {
              const turn = await executeSearch(q, {
                targetScope: sc || 'all',
                mode: modeOverride || 'research',
                isFollowUp: false,
              });
              return turn?.sources || [];
            }}
            onOpenUrlInTab={(url, title) => openUrlInTab(url, title)}
            onReadExtractTabs={readAndExtractOpenTabs}
            onGroupTabs={groupOpenTabs}
            onBookmarkActive={() => {
              if (activeTab?.url) {
                toggleBookmark({
                  title: activeTab.title,
                  url: activeTab.url,
                  domain: activeTab.domain || 'web.reference',
                });
              }
            }}
            onSaveActiveOffline={handleSaveActiveOffline}
            onConsumeInitialPrompt={() => setAgentInitialPrompt(null)}
          />
        </Suspense>
      )}

      {/* Local Ollama Setup Wizard (Lazy-loaded on demand) */}
      {ollamaOpen && (
        <Suspense fallback={null}>
          <LocalAISetupWizard isOpen={ollamaOpen} onClose={() => setOllamaOpen(false)} />
        </Suspense>
      )}

      {/* Next-Level Voice Command HUD (Live Frequency Bars + NLU Preview + Hands-Free Mode) */}
      {(voiceHudOpen || isListening || voiceActionFeedback) && (
        <div
          role="region"
          aria-label="Voice Command Center"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[min(94vw,580px)] rounded-2xl bg-white/96 dark:bg-[#0d182d]/96 backdrop-blur-xl border border-slate-200/90 dark:border-white/[0.14] shadow-[0_20px_50px_rgba(8,22,48,0.28)] px-4 py-3 text-slate-900 dark:text-white"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={toggleVoiceSearch}
                aria-label={isListening ? 'Stop voice capture' : 'Start voice capture'}
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  isListening
                    ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30'
                    : 'bg-teal-700 text-white hover:bg-teal-600'
                }`}
              >
                {isListening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold tracking-tight">
                    {isRecordingClip
                      ? 'Recording Audio Clip (Tap Mic to Transcribe)'
                      : isListening
                        ? handsFreeVoice
                          ? 'Hands-Free Voice AI Active'
                          : 'Listening for Search or Browser Command...'
                        : voiceActionFeedback
                          ? 'Voice Command Executed'
                          : 'Voice Command Center'}
                  </span>
                  {isListening && (
                    <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                      {[0.4, 0.85, 0.6, 1.0, 0.7, 0.9, 0.5, 0.8].map((weight, bIdx) => (
                        <span
                          key={bIdx}
                          className="w-[2.5px] rounded-full bg-teal-600 dark:bg-teal-400 transition-all duration-75"
                          style={{ height: `${Math.max(3, Math.round(3 + weight * 11 * (0.25 + voiceLevel * 1.25)))}px` }}
                        />
                      ))}
                    </span>
                  )}
                </div>
                <p className="text-[12.5px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                  {voiceInterim || voiceActionFeedback || (voiceHudOpen ? 'Try: "Search latest news on renewable energy", "Open Wikipedia", "Split screen"' : '')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !handsFreeVoice;
                  setHandsFreeVoice(next);
                  voiceKeepAliveRef.current = next;
                  if (next && !isListening) startVoiceHudCapture(true);
                }}
                title="Continuous hands-free listening"
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  handsFreeVoice
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.14]'
                }`}
              >
                <Radio size={12} />
                <span className="hidden sm:inline">Continuous</span>
              </button>

              <button
                type="button"
                onClick={() => setVoiceAutoRead((v) => !v)}
                title="Auto-read answers aloud"
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  voiceAutoRead
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.14]'
                }`}
              >
                <Volume2 size={12} />
                <span className="hidden sm:inline">Auto-Read</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setHandsFreeVoice(false);
                  voiceKeepAliveRef.current = false;
                  stopVoiceHudCapture();
                  setVoiceHudOpen(false);
                  setVoiceActionFeedback(null);
                }}
                aria-label="Close voice hub"
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {voiceHudOpen && (
            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-white/[0.08] flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
              <span className="text-slate-400 font-medium shrink-0">Say:</span>
              {[
                'Search world news on climate tech',
                'Search papers on quantum computing',
                'Open Wikipedia',
                'Split screen',
                'Read aloud',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => runVoiceTranscript(sample)}
                  className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] hover:bg-blue-50 dark:hover:bg-sky-500/20 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  &ldquo;{sample}&rdquo;
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

ResearchEngine.displayName = 'ResearchEngine';

export default ResearchEngine;
