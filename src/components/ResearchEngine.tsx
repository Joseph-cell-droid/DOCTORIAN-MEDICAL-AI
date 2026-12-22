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
  Palette,
  Dices,
  ArrowRight,
  Flame,
  Cpu,
  Volume2,
  VolumeX,
  Radio,
  Star,
  Loader2,
  BookOpen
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
import { saveWebPageToArchive } from '../utils/webArchiveStorage';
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

import searchHubBackdrop from '../assets/images/search_hub_calm_backdrop_1797873227429.jpg';
import oceanHorizonBackdrop from '../assets/images/bg_ocean_horizon_1797278776324.jpg';
import alpineSunriseBackdrop from '../assets/images/bg_alpine_sunrise_1797278774827.jpg';
import forestLakeBackdrop from '../assets/images/bg_forest_lake_1797278775722.jpg';

// Preserve shared exports for other modules importing from ResearchEngine
export type { UnifiedMedicalItem } from '../data/medicalSearchCatalog';
export { UNIFIED_MEDICAL_DATABASE } from '../data/medicalSearchCatalog';

const BACKDROP_STORAGE_KEY = 'doctorian_search_backdrop_v2';
const ADAPTIVE_BG_STORAGE_KEY = 'doctorian_search_adaptive_bg_v1';
const CUSTOM_SITES_STORAGE_KEY = 'doctorian_search_quick_sites_v1';

type BackdropPresetId = 'alpine' | 'ocean' | 'forest' | 'twilight' | 'minimal';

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

const BACKDROP_PRESETS: Array<{
  id: BackdropPresetId;
  label: string;
  image?: string;
  isLightSurface: boolean;
}> = [
  { id: 'alpine', label: 'Alpine Sunrise Lake', image: alpineSunriseBackdrop, isLightSurface: false },
  { id: 'ocean', label: 'Ocean Horizon', image: oceanHorizonBackdrop, isLightSurface: false },
  { id: 'forest', label: 'Misty Forest Lake', image: forestLakeBackdrop, isLightSurface: false },
  { id: 'twilight', label: 'Twilight Horizon', image: searchHubBackdrop, isLightSurface: false },
  { id: 'minimal', label: 'Clean Minimal', isLightSurface: true },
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

function getResponsiveScopeGradient(scope: SearchVertical): string {
  switch (scope) {
    case 'uganda':
    case 'who':
      return 'from-emerald-50/90 via-white/90 to-cyan-50/90 dark:from-[#06181c]/92 dark:via-[#0b1526]/92 dark:to-[#071f24]/92';
    case 'academic':
      return 'from-indigo-50/90 via-white/90 to-slate-50/90 dark:from-[#0c1128]/92 dark:via-[#0b1424]/92 dark:to-[#101932]/92';
    case 'news':
      return 'from-amber-50/88 via-white/90 to-sky-50/88 dark:from-[#19130b]/92 dark:via-[#0c1424]/92 dark:to-[#0b1829]/92';
    case 'images':
    case 'videos':
      return 'from-slate-100/90 via-white/92 to-sky-50/90 dark:from-[#070b14]/94 dark:via-[#0c1220]/94 dark:to-[#091629]/94';
    default:
      return 'from-sky-50/90 via-white/90 to-blue-50/90 dark:from-[#071324]/92 dark:via-[#0b1528]/92 dark:to-[#0c1a30]/92';
  }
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
        <span className="font-display text-lg font-bold text-blue-600 select-none">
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
      p: ({ children }: any) => <p className="leading-[1.74]">{children}</p>,
      h1: ({ children }: any) => (
        <h3 className="text-[18px] font-semibold text-slate-900 dark:text-white pt-3">{children}</h3>
      ),
      h2: ({ children }: any) => (
        <h3 className="text-[17px] font-semibold text-slate-900 dark:text-white pt-3">{children}</h3>
      ),
      h3: ({ children }: any) => (
        <h4 className="text-[15.5px] font-semibold text-slate-900 dark:text-white pt-2">{children}</h4>
      ),
      ul: ({ children }: any) => <ul className="list-disc pl-5 space-y-1.5">{children}</ul>,
      ol: ({ children }: any) => <ol className="list-decimal pl-5 space-y-1.5">{children}</ol>,
      li: ({ children }: any) => <li className="leading-[1.68]">{children}</li>,
      strong: ({ children }: any) => (
        <strong className="font-semibold text-slate-950 dark:text-white">{children}</strong>
      ),
      a: ({ href, children }: any) => {
        const safe = safeExternalUrl(href);
        if (!safe) return <span>{children}</span>;
        return (
          <button
            type="button"
            onClick={() => onOpenUrl(safe, String(children || safe))}
            className="inline text-left text-[#1a0dab] dark:text-[#7ab7ff] underline decoration-[#1a0dab]/30 dark:decoration-[#7ab7ff]/35 underline-offset-2 hover:decoration-current transition-colors cursor-pointer"
          >
            {children}
          </button>
        );
      },
      code: ({ children }: any) => (
        <code className="font-mono text-[13.5px] text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-slate-800/80 px-1.5 py-0.5 rounded">
          {children}
        </code>
      ),
    }),
    [onOpenUrl]
  );

  return (
    <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={mdComponents}>
      {answer}
    </ReactMarkdown>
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
  latestTurnRef: React.RefObject<HTMLDivElement | null>;
  onOpenUrl: (url: string, title?: string, snippet?: string, opts?: { inSplit?: boolean }) => void;
  onRetry: (query: string, scope: SearchVertical) => void;
  onCopy: (turn: SearchTurn) => void;
  onSpeakToggle: (turn: SearchTurn) => void;
  onAskAssistant: (query: string) => void;
  onLoadMore: (turnId: string) => void;
  onOpenDictionaries?: () => void;
}>(({ turn, isLast, isSearching, copiedTurnId, speakingTurnId, latestTurnRef, onOpenUrl, onRetry, onCopy, onSpeakToggle, onAskAssistant, onLoadMore, onOpenDictionaries }) => {
  const isTurnLoading = isLast && isSearching && !turn.answer && turn.images.length === 0 && !turn.error;
  const isTurnSpeaking = speakingTurnId === turn.id;
  return (
    <article
      ref={isLast ? latestTurnRef : undefined}
      className="rounded-3xl bg-white/90 dark:bg-[#0d182d]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] p-5 sm:p-7 shadow-[0_6px_28px_rgba(15,23,42,0.06)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2
          className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-slate-900 dark:text-white leading-snug"
          style={{ textWrap: 'balance' }}
        >
          {turn.query}
        </h2>
        {turn.elapsedMs !== undefined && (
          <span className="font-mono tabular-nums text-[11.5px] text-slate-500 dark:text-slate-400">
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
          <p className="text-[13px] text-blue-600 dark:text-sky-400 font-medium">
            Searching live web, global news, academic papers, books &amp; clinical sources...
          </p>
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
        <div className="max-w-[68ch] text-[15.5px] leading-[1.74] text-slate-800 dark:text-slate-200 space-y-4">
          {turn.isDraftAnswer && isSearching && (
            <p className="text-xs font-medium text-blue-600 dark:text-sky-400">
              Streaming live synthesis...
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
              <button
                type="button"
                onClick={() => onAskAssistant(turn.query)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1d6ef5]/25 bg-[#1d6ef5]/8 hover:bg-[#1d6ef5]/15 text-[#1d6ef5] dark:text-sky-300 font-medium transition-colors cursor-pointer"
              >
                <Sparkles size={13} />
                <span>Ask assistant</span>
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
  onToggleShowAll: () => void;
  onLoadMore: (turnId: string) => void;
  onOpenUrl: (url: string, title?: string, snippet?: string, opts?: { inSplit?: boolean }) => void;
  onToggleBookmark: (entry: { title: string; url: string; domain: string }) => void;
}>(({ turnId, sources, totalResults, hasMore, isLoadingMore, categoryCounts, showAllSources, bookmarks, onToggleShowAll, onLoadMore, onOpenUrl, onToggleBookmark }) => {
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

  return (
    <section className="mt-6 rounded-3xl bg-white/90 dark:bg-[#0d182d]/90 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] p-5 sm:p-7 shadow-[0_6px_28px_rgba(15,23,42,0.05)]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h3 className="text-[13px] font-semibold text-slate-600 dark:text-slate-300">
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
                  ? 'bg-[#1d6ef5]/12 text-[#1d6ef5] dark:bg-sky-500/20 dark:text-sky-300 font-semibold'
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
              className="w-full h-8 pl-8 pr-7 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.1] text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#1d6ef5]"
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
            className="h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.1] text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#1d6ef5] cursor-pointer"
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

                <div className="flex items-start gap-2">
                  {safeHref ? (
                    <button
                      type="button"
                      onClick={() => onOpenUrl(safeHref, src.title, src.snippet)}
                      className="text-left text-[16px] leading-snug font-semibold text-[#0b5ed7] dark:text-[#7ab7ff] hover:underline cursor-pointer"
                    >
                      {src.title}
                    </button>
                  ) : (
                    <span className="text-[16px] leading-snug font-semibold text-slate-900 dark:text-slate-100">
                      {src.title}
                    </span>
                  )}
                  {safeHref && (
                    <span className="inline-flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity pt-0.5 shrink-0">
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
                        className="p-1 rounded-md text-slate-400 hover:text-[#1d6ef5] hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Bookmark size={13} className={isBookmarked ? 'fill-current text-[#1d6ef5]' : ''} />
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
                  <p className="text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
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
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-lg bg-[#1d6ef5] hover:bg-[#175bd0] disabled:opacity-60 text-white text-[12.5px] font-semibold transition-colors cursor-pointer"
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
  const [searchMode, setSearchMode] = useState<'digest' | 'research' | 'daily' | 'education'>('digest');

  // Speed & Predictive Autocomplete
  const deferredQueryInput = useDeferredValue(queryInput);
  const [autocompleteOpen, setAutocompleteOpen] = useState(false);
  const [selectedSuggestionIdx, setSelectedSuggestionIdx] = useState(-1);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchStartRef = useRef<number>(0);
  const hoverPrefetchTimerRef = useRef<number | null>(null);
  const [lastSearchMetric, setLastSearchMetric] = useState<{ ms: number; cached: boolean } | null>(null);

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

  const [backdropId, setBackdropId] = useState<BackdropPresetId>(() => {
    if (typeof localStorage === 'undefined') return 'alpine';
    const saved = localStorage.getItem(BACKDROP_STORAGE_KEY) as BackdropPresetId | null;
    return BACKDROP_PRESETS.some((b) => b.id === saved) && saved ? saved : 'alpine';
  });
  const [adaptiveResultsBg, setAdaptiveResultsBg] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(ADAPTIVE_BG_STORAGE_KEY) !== 'false';
  });

  const selectBackdrop = (id: BackdropPresetId) => {
    setBackdropId(id);
    setShowCustomizeMenu(false);
    try {
      localStorage.setItem(BACKDROP_STORAGE_KEY, id);
    } catch {}
  };

  const toggleAdaptiveResultsBg = () => {
    setAdaptiveResultsBg((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ADAPTIVE_BG_STORAGE_KEY, String(next));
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
    [activeScope]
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

  // Non-blocking predictive autocomplete + recent queries on focus
  const autocompleteSuggestions = useMemo(() => {
    const q = deferredQueryInput.trim().toLowerCase();
    const seen = new Set<string>();
    const matches: Array<{ text: string; kind: 'history' | 'guideline' | 'trending' }> = [];

    if (!q || q.length < 2) {
      for (const h of workspace.history) {
        if (h.kind === 'search' && !seen.has(h.title.toLowerCase())) {
          seen.add(h.title.toLowerCase());
          matches.push({ text: h.title, kind: 'history' });
          if (matches.length >= 4) break;
        }
      }
      if (matches.length < 4) {
        for (const t of TRENDING_SEARCHES) {
          if (!seen.has(t.toLowerCase())) {
            seen.add(t.toLowerCase());
            matches.push({ text: t, kind: 'trending' });
            if (matches.length >= 5) break;
          }
        }
      }
      return matches;
    }

    for (const h of workspace.history) {
      if (h.kind === 'search' && h.title.toLowerCase().includes(q) && !seen.has(h.title.toLowerCase())) {
        seen.add(h.title.toLowerCase());
        matches.push({ text: h.title, kind: 'history' });
        if (matches.length >= 2) break;
      }
    }
    for (const item of UNIFIED_MEDICAL_DATABASE) {
      if (
        (item.title.toLowerCase().includes(q) || item.snippet.toLowerCase().includes(q)) &&
        !seen.has(item.title.toLowerCase())
      ) {
        seen.add(item.title.toLowerCase());
        matches.push({ text: item.title, kind: 'guideline' });
        if (matches.length >= 5) break;
      }
    }
    for (const t of TRENDING_SEARCHES) {
      if (t.toLowerCase().includes(q) && !seen.has(t.toLowerCase())) {
        seen.add(t.toLowerCase());
        matches.push({ text: t, kind: 'trending' });
      }
    }
    return matches.slice(0, 6);
  }, [deferredQueryInput, workspace.history]);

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
      opts?: { targetScope?: SearchVertical; isFollowUp?: boolean; targetTabId?: string; mode?: 'digest' | 'ai'; readAloud?: boolean }
    ) => {
      const clean = rawQuery.trim();
      if (!clean) return;

      // Cancel any slower in-flight search immediately so rapid queries stay responsive
      if (searchAbortRef.current) {
        searchAbortRef.current.abort();
      }
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setAutocompleteOpen(false);
      setSelectedSuggestionIdx(-1);

      // Smart URL omnibox detection
      if (!opts?.isFollowUp && /^(https?:\/\/|[a-z0-9-]+\.[a-z]{2,}(\/|$))/i.test(clean) && !clean.includes(' ')) {
        const targetUrl = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
        openUrlInTab(targetUrl, clean);
        return;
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

      const requestedMode = (opts?.mode as 'digest' | 'research' | 'daily' | 'education') || searchMode;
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
        return;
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

        if (controller.signal.aborted) return;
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
        };

        setTabTurns((prev) => ({
          ...prev,
          [tabId]: (prev[tabId] || []).map((t) => (t.id === turnId ? { ...completedTurn, dictionaryEntry: t.dictionaryEntry || null } : t)),
        }));

        if ((opts?.readAloud || voiceAutoReadRef.current) && completedTurn.answer) {
          speakTurnAnswer(completedTurn);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        setTabTurns((prev) => ({
          ...prev,
          [tabId]: (prev[tabId] || []).map((t) =>
            t.id === turnId
              ? { ...t, error: err?.message || 'Unable to reach primary sources right now.' }
              : t
          ),
        }));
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
      void executeSearch(queryInput.trim(), { targetScope: 'all', mode: 'ai', isFollowUp: false });
      return;
    }
    const pick = LUCKY_DISCOVERIES[Math.floor(Math.random() * LUCKY_DISCOVERIES.length)];
    void executeSearch(pick, { targetScope: 'all', isFollowUp: false });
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

  const handleCopy = async (turn: SearchTurn) => {
    if (!turn.answer) return;
    try {
      await navigator.clipboard.writeText(turn.answer);
      setCopiedTurnId(turn.id);
      setTimeout(() => setCopiedTurnId((curr) => (curr === turn.id ? null : curr)), 1800);
    } catch {}
  };

  const activeBackdrop = BACKDROP_PRESETS.find((b) => b.id === backdropId) || BACKDROP_PRESETS[0];

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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
      if (picked) void executeSearch(picked.text, { isFollowUp: false });
    } else if (e.key === 'Escape') {
      setAutocompleteOpen(false);
    }
  };

  const renderTopNavHeader = () => (
    <header className="sticky top-0 z-30 h-13 px-3 sm:px-5 bg-white/95 dark:bg-[#0d1526]/95 backdrop-blur-md border-b border-slate-200/85 dark:border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
      {/* Zone 1: Brand Lockup */}
      <button
        type="button"
        onClick={handleResetActiveSearch}
        className="flex items-center gap-2 shrink-0 cursor-pointer group whitespace-nowrap"
      >
        <RealAppLogo className="w-7 h-7 transition-transform duration-150 group-hover:scale-105" />
        <span className="font-display text-[15.5px] font-bold tracking-tight whitespace-nowrap">
          <span className="text-[#1d6ef5] dark:text-sky-400">Doctorian</span>{' '}
          <span className="text-slate-900 dark:text-white">Search</span>
        </span>
      </button>

      {/* Zone 2: Horizontal Navigation Bar matching mockup */}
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
                    void executeSearch(queryInput.trim(), { targetScope: 'all', mode: 'ai', isFollowUp: false });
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
                  ? 'text-[#1d6ef5] dark:text-sky-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <Icon size={14} className={active ? 'text-[#1d6ef5] dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'} />
              <span>{item.label}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-[#1d6ef5] dark:bg-sky-400"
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
                <Bot size={14} className="text-blue-600 dark:text-sky-400" />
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
                <Bookmark size={14} className="text-blue-600 dark:text-sky-400" />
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

      {/* Zone 3: Right Circular Utility Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            setDrawerSection('settings');
            setDrawerOpen(true);
          }}
          title="Search & browser preferences"
          aria-label="Search settings"
          className="w-8 h-8 rounded-full bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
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
          className="w-8 h-8 rounded-full bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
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
          className="w-8 h-8 rounded-full bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
        >
          <User size={15} />
        </button>

        <button
          type="button"
          onClick={() => void handleToggleFullscreen()}
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen mode'}
          aria-label="Toggle fullscreen"
          className="hidden sm:flex w-8 h-8 rounded-full bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 items-center justify-center transition-colors cursor-pointer"
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </div>
    </header>
  );

  const renderSearchView = () => {
    if (!hasResults) {
      const isMinimalSurface = activeBackdrop.isLightSurface;
      return (
        <section
          className={`relative w-full flex-1 min-h-[calc(100dvh-116px)] flex flex-col items-center justify-between overflow-x-hidden px-4 sm:px-8 pt-8 sm:pt-12 pb-6 transition-colors duration-300 ${
            isMinimalSurface
              ? 'bg-gradient-to-br from-[#eef4fc] via-[#ffffff] to-[#e6f0fc] dark:from-[#091120] dark:via-[#0e172a] dark:to-[#07101f] text-slate-900 dark:text-white'
              : 'bg-slate-950 text-white'
          }`}
        >
          {/* Full-Bleed Scenic Background matching mockup */}
          {activeBackdrop.image ? (
            <>
              <img
                src={activeBackdrop.image}
                alt={activeBackdrop.label}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-blue-950/28 via-slate-950/15 to-slate-950/55"
              />
            </>
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(29,110,245,0.12),transparent_60%)]"
            />
          )}

          {/* Main Centered Hero Stack */}
          <div className="relative z-10 w-full max-w-5xl flex flex-col items-center text-center my-auto py-4">
            {/* Hero Brand Lockup matching picture */}
            <div className="mb-6 flex flex-col sm:flex-row items-center gap-3 sm:gap-4 select-none">
              <RealAppLogo className="w-14 h-14 sm:w-16 sm:h-16 drop-shadow-[0_10px_22px_rgba(0,0,0,0.28)] shrink-0" />
              <div className="text-center sm:text-left">
                <h1
                  className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.025em] leading-none"
                  style={{ textWrap: 'balance' }}
                >
                  <span className={isMinimalSurface ? 'text-[#1d6ef5]' : 'text-[#6fd0ff] drop-shadow-sm'}>
                    Doctorian
                  </span>{' '}
                  <span className={isMinimalSurface ? 'text-slate-900 dark:text-white' : 'text-white drop-shadow-sm'}>
                    Search
                  </span>
                </h1>
                <p
                  className={`mt-1.5 text-sm sm:text-[15.5px] font-medium ${
                    isMinimalSurface ? 'text-slate-600 dark:text-slate-300' : 'text-white/95 drop-shadow'
                  }`}
                >
                  Search Smarter. Explore More.
                </p>
              </div>
            </div>

            {/* Signature Rounded White Pill Search Bar + Predictive Autocomplete */}
            <div className="relative w-full max-w-[46rem]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void executeSearch(queryInput, { isFollowUp: false });
                }}
                className="w-full"
              >
                <div className="group flex items-center w-full h-14 sm:h-[58px] rounded-full bg-white/98 dark:bg-[#101c31]/96 border border-white/90 dark:border-white/15 focus-within:ring-4 focus-within:ring-sky-400/35 transition-all duration-150 pl-5 pr-2 shadow-[0_16px_42px_rgba(8,22,48,0.24)]">
                  <Search size={19} className="text-slate-500 dark:text-sky-400 shrink-0 mr-3" aria-hidden="true" />
                  <input
                    ref={heroInputRef}
                    type="text"
                    value={queryInput}
                    onFocus={() => setAutocompleteOpen(true)}
                    onBlur={() => setTimeout(() => setAutocompleteOpen(false), 160)}
                    onKeyDown={handleSearchKeyDown}
                    onChange={(e) => {
                      setQueryInput(e.target.value);
                      setAutocompleteOpen(true);
                      setSelectedSuggestionIdx(-1);
                    }}
                    placeholder="Search the web, ask anything or get AI answers..."
                    aria-label="Search the web, ask anything or get AI answers"
                    className="w-full bg-transparent text-[15px] sm:text-[16px] text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none"
                    autoComplete="off"
                  />
                  {queryInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setQueryInput('');
                        setAutocompleteOpen(false);
                        heroInputRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 mr-1"
                    >
                      <X size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleVoiceSearch}
                    aria-label={isListening ? 'Stop voice search' : 'Voice search'}
                    title="Voice search"
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 mr-1 ${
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
                    className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-gradient-to-r from-[#2563eb] to-[#1d8cf8] hover:from-[#1d4ed8] hover:to-[#0ea5e9] disabled:opacity-65 text-white text-[14px] font-semibold shadow-[0_6px_16px_rgba(37,99,235,0.35)] flex items-center justify-center transition-all shrink-0 cursor-pointer disabled:cursor-default whitespace-nowrap"
                  >
                    Search
                  </button>
                </div>
              </form>

              {/* Predictive Instant Suggestions & Recent History Popover */}
              {autocompleteOpen && autocompleteSuggestions.length > 0 && (
                <div className="absolute left-2 right-2 top-[64px] rounded-2xl bg-white/98 dark:bg-[#0f1b33]/98 backdrop-blur-xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl overflow-hidden z-40 text-left py-1.5">
                  {autocompleteSuggestions.map((item, idx) => (
                    <button
                      key={`${item.text}-${idx}`}
                      type="button"
                      onMouseEnter={() => scheduleHoverPrefetch(item.text)}
                      onMouseLeave={cancelHoverPrefetch}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        void executeSearch(item.text, { isFollowUp: false });
                      }}
                      className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-sm transition-colors cursor-pointer ${
                        selectedSuggestionIdx === idx
                          ? 'bg-blue-50 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300'
                          : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0 truncate">
                        <Search size={14} className="text-slate-400 shrink-0" />
                        <span className="truncate">{item.text}</span>
                      </span>
                      <span className="text-[11px] text-slate-400 capitalize shrink-0">{item.kind}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {voiceError && (
              <p className="mt-2.5 text-xs font-medium text-rose-200 bg-rose-950/60 px-3 py-1 rounded-lg">
                {voiceError}
              </p>
            )}

            {/* 3 Focused Search Modes Below Search Bar (No Redundant Duplicates) */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (queryInput.trim()) {
                    void executeSearch(queryInput.trim(), { targetScope: 'all', mode: 'ai', isFollowUp: false });
                  } else {
                    setAgentMode('assistant');
                    setAgentOpen(true);
                  }
                }}
                className="h-10 px-4 rounded-xl bg-white/24 hover:bg-white/34 dark:bg-white/15 dark:hover:bg-white/25 backdrop-blur-md border border-white/45 text-white text-[13px] font-medium inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles size={14} className="text-sky-200" />
                <span>AI Deep Search</span>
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
                className="h-10 px-4 rounded-xl bg-white/24 hover:bg-white/34 dark:bg-white/15 dark:hover:bg-white/25 backdrop-blur-md border border-white/45 text-white text-[13px] font-medium inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldCheck size={14} className="text-emerald-200" />
                <span>Clinical Guidelines</span>
              </button>

              <button
                type="button"
                onClick={handleLuckySearch}
                className="h-10 px-4 rounded-xl bg-white/24 hover:bg-white/34 dark:bg-white/15 dark:hover:bg-white/25 backdrop-blur-md border border-white/45 text-white text-[13px] font-medium inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Dices size={14} className="text-white" />
                <span>I&apos;m Feeling Lucky</span>
              </button>
            </div>

            {/* Quick Site Shortcuts Row */}
            <div className="mt-6 w-full max-w-4xl flex flex-wrap items-start justify-center gap-3.5 sm:gap-5">
              {quickSites.map((site) => (
                <div key={site.id} className="relative group flex flex-col items-center w-[62px] sm:w-[68px]">
                  <button
                    type="button"
                    onClick={() => openUrlInTab(site.url, site.name, `${site.name} web portal`)}
                    className="w-14 h-14 sm:w-[58px] sm:h-[58px] rounded-2xl bg-white/95 hover:bg-white shadow-[0_10px_24px_rgba(15,23,42,0.18)] flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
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
                      className="absolute -top-1.5 -right-0.5 w-5 h-5 rounded-full bg-slate-900/85 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  )}
                  <span
                    className={`mt-1.5 text-[12px] font-medium truncate max-w-full ${
                      isMinimalSurface ? 'text-slate-700 dark:text-slate-200' : 'text-white drop-shadow'
                    }`}
                  >
                    {site.name}
                  </span>
                </div>
              ))}

              {/* + Add Site Tile */}
              <div className="flex flex-col items-center w-[62px] sm:w-[68px]">
                <button
                  type="button"
                  onClick={() => setShowAddSiteModal(true)}
                  className="w-14 h-14 sm:w-[58px] sm:h-[58px] rounded-2xl bg-white/92 hover:bg-white shadow-[0_10px_24px_rgba(15,23,42,0.18)] text-slate-700 flex items-center justify-center transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                  title="Add custom site shortcut"
                >
                  <Plus size={22} />
                </button>
                <span
                  className={`mt-1.5 text-[12px] font-medium ${
                    isMinimalSurface ? 'text-slate-700 dark:text-slate-200' : 'text-white drop-shadow'
                  }`}
                >
                  Add Site
                </span>
              </div>
            </div>

            {/* Clean Un-Nested Trending Discovery Strip */}
            <div className="mt-6 w-full max-w-4xl px-4 py-2 rounded-2xl bg-white/75 dark:bg-[#0d192f]/80 backdrop-blur-md border border-white/65 dark:border-white/[0.12] shadow-md flex items-center justify-start sm:justify-center gap-x-4 gap-y-1.5 overflow-x-auto no-scrollbar">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                <Flame size={13} className="text-orange-500 fill-current" />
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
                    className="text-[12.5px] font-medium text-slate-800 dark:text-slate-200 hover:text-[#1d6ef5] dark:hover:text-sky-300 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    {term}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {/* 4 Core Browser Capability Cards (Spacious Anchor Deck) */}
            <div className="mt-5 w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-left">
              <button
                type="button"
                onClick={() => {
                  updatePrefs({ performanceProfile: 'performance' });
                  setDrawerSection('settings');
                  setDrawerOpen(true);
                }}
                className="group p-4 rounded-2xl bg-white/85 hover:bg-white/95 dark:bg-[#0e1b33]/85 dark:hover:bg-[#132442]/94 backdrop-blur-md border border-white/75 dark:border-white/[0.12] shadow-[0_10px_28px_rgba(15,23,42,0.12)] transition-all cursor-pointer flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-500 flex items-center justify-center shrink-0 mt-0.5">
                  <Zap size={19} className="fill-current" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
                    Ultra Fast
                  </h2>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    {lastSearchMetric
                      ? `${lastSearchMetric.cached ? 'Instant cache' : 'Streamed search'}: ${lastSearchMetric.ms}ms`
                      : 'Real-time streaming and instant search caching.'}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-blue-600 dark:text-sky-400 group-hover:underline">
                    <span>Preferences</span>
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
                className="group p-4 rounded-2xl bg-white/85 hover:bg-white/95 dark:bg-[#0e1b33]/85 dark:hover:bg-[#132442]/94 backdrop-blur-md border border-white/75 dark:border-white/[0.12] shadow-[0_10px_28px_rgba(15,23,42,0.12)] transition-all cursor-pointer flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck size={19} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
                    Maximum Security
                  </h2>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    {shieldStats.paramsStripped > 0 || shieldStats.trackersBlocked > 0
                      ? `${shieldStats.paramsStripped} trackers stripped across ${shieldStats.pagesScanned} pages.`
                      : 'Private browsing and tracker protection active.'}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-blue-600 dark:text-sky-400 group-hover:underline">
                    <span>Privacy Shield</span>
                    <ArrowRight size={12} />
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAgentMode('assistant');
                  setAgentOpen(true);
                }}
                className="group p-4 rounded-2xl bg-white/85 hover:bg-white/95 dark:bg-[#0e1b33]/85 dark:hover:bg-[#132442]/94 backdrop-blur-md border border-white/75 dark:border-white/[0.12] shadow-[0_10px_28px_rgba(15,23,42,0.12)] transition-all cursor-pointer flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot size={19} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
                    Built-in AI Assistant
                  </h2>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    Summarize webpages, synthesize research, and automate tasks.
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-blue-600 dark:text-sky-400 group-hover:underline">
                    <span>Open Assistant</span>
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
                className="group p-4 rounded-2xl bg-white/85 hover:bg-white/95 dark:bg-[#0e1b33]/85 dark:hover:bg-[#132442]/94 backdrop-blur-md border border-white/75 dark:border-white/[0.12] shadow-[0_10px_28px_rgba(15,23,42,0.12)] transition-all cursor-pointer flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                  <BookOpen size={19} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
                    Offline &amp; Dictionaries
                  </h2>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 leading-snug">
                    {isOnline
                      ? 'Auto-saved searches, reader pages, and 16 downloadable language dictionaries.'
                      : 'Offline archive and downloaded dictionaries active.'}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-blue-600 dark:text-sky-400 group-hover:underline">
                    <span>Open Dictionaries</span>
                    <ArrowRight size={12} />
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Clean Bottom-Right Customize Dock */}
          <div className="relative z-20 mt-4 w-full max-w-5xl flex items-center justify-end">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowCustomizeMenu((v) => !v)}
                className="h-10 px-4 rounded-xl bg-white/90 dark:bg-[#0d192f]/90 hover:bg-white dark:hover:bg-[#13223d] backdrop-blur-md border border-white/80 dark:border-white/[0.14] text-slate-800 dark:text-white text-[13px] font-semibold shadow-md inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Palette size={14} className="text-blue-600 dark:text-sky-400" />
                <span>Customize</span>
              </button>

              {showCustomizeMenu && (
                <div className="absolute right-0 bottom-12 w-60 p-2 rounded-2xl bg-white dark:bg-[#101c33] border border-slate-200 dark:border-white/[0.12] shadow-2xl text-left z-40 space-y-1">
                  <p className="px-2.5 pt-1 pb-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                    Search Backdrop
                  </p>
                  {BACKDROP_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => selectBackdrop(preset.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[12.5px] cursor-pointer transition-colors ${
                        backdropId === preset.id
                          ? 'bg-blue-50 dark:bg-sky-500/15 text-blue-700 dark:text-sky-300 font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>{preset.label}</span>
                      {backdropId === preset.id && <Check size={13} />}
                    </button>
                  ))}
                  <div className="pt-1.5 mt-1.5 border-t border-slate-100 dark:border-white/[0.08]">
                    <button
                      type="button"
                      onClick={toggleAdaptiveResultsBg}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[12px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                    >
                      <span>Responsive Results Backdrop</span>
                      <span className={`font-semibold ${adaptiveResultsBg ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                        {adaptiveResultsBg ? 'On' : 'Off'}
                      </span>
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
                className="relative z-10 w-full max-w-sm rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200 dark:border-white/[0.1] p-5 shadow-2xl text-left space-y-4"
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
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.12] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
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
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.12] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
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
                    className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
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

    // RESULTS STATE: Responsive Translucent Web Canvas Reacting to Search Vertical & Scenic Backdrop
    const responsiveWash = getResponsiveScopeGradient(activeScope);

    return (
      <div ref={resultsScrollRef} className="relative flex-1 min-h-0 overflow-y-auto text-slate-900 dark:text-slate-100">
        {/* Responding Ambient Web Backdrop Layer */}
        {adaptiveResultsBg && activeBackdrop.image ? (
          <>
            <img
              src={activeBackdrop.image}
              alt=""
              aria-hidden="true"
              className="fixed inset-0 w-full h-full object-cover object-center blur-sm opacity-22 dark:opacity-16 transform-gpu pointer-events-none select-none"
            />
            <div
              aria-hidden="true"
              className={`fixed inset-0 bg-gradient-to-br ${responsiveWash} pointer-events-none`}
            />
          </>
        ) : (
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#f8fafd] dark:bg-[#0a101d] pointer-events-none"
          />
        )}

        {/* Sticky Streamlined Results Command Bar with Integrated Vertical Tabs */}
        <div className="sticky top-0 z-20 bg-white/90 dark:bg-[#0b1322]/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-2.5 pb-2 space-y-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleResetActiveSearch}
                title="Back to Search Home"
                aria-label="Back to Search Home"
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft size={15} />
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void executeSearch(queryInput, { isFollowUp: false });
                }}
                className="flex-1 min-w-0 max-w-3xl"
              >
                <div className="flex items-center h-10 rounded-xl bg-white dark:bg-[#0f1c33] border border-slate-200 dark:border-white/[0.14] focus-within:border-[#1d6ef5] focus-within:ring-2 focus-within:ring-[#1d6ef5]/20 pl-3.5 pr-1.5 shadow-2xs transition-all">
                  <Search size={15} className="text-[#1d6ef5] dark:text-sky-400 shrink-0 mr-2.5" aria-hidden="true" />
                  <input
                    ref={topInputRef}
                    type="text"
                    value={queryInput}
                    onChange={(e) => setQueryInput(e.target.value)}
                    placeholder="Search guidelines, web, or enter a URL..."
                    aria-label="Search query"
                    className="w-full bg-transparent text-[14.5px] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
                    autoComplete="off"
                  />
                  {queryInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setQueryInput('');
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
                    className={`p-1.5 rounded-lg mx-1 cursor-pointer shrink-0 transition-colors ${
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
                    className="h-7 px-3.5 rounded-lg bg-gradient-to-r from-[#2563eb] to-[#1d8cf8] hover:from-[#1d4ed8] hover:to-[#0ea5e9] disabled:opacity-45 text-white text-[12px] font-semibold transition-all cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    Search
                  </button>
                </div>
              </form>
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
                          ? 'bg-[#1d6ef5]/10 text-[#1d6ef5] dark:bg-sky-500/20 dark:text-sky-300 font-semibold'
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
                  className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.12] bg-white/90 dark:bg-white/[0.05] text-[12px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="digest" className="text-slate-900">Quick Web</option>
                  <option value="research" className="text-slate-900">Deep Research</option>
                  <option value="daily" className="text-slate-900">Daily Work</option>
                  <option value="education" className="text-slate-900">Education</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerSection('dictionaries');
                    setDrawerOpen(true);
                  }}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer hover:bg-indigo-100 dark:hover:bg-indigo-500/25"
                >
                  <BookOpen size={12} />
                  <span>Dictionaries</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Balanced 2-Column Desktop Results Layout */}
        <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] gap-6 items-start">
            {/* Primary Answer & Sources Column */}
            <div className="min-w-0">
              <div className="space-y-6">
                {turns.map((turn, idx) => (
                  <SearchTurnArticle
                    key={turn.id}
                    turn={turn}
                    isLast={idx === turns.length - 1}
                    isSearching={isSearching}
                    copiedTurnId={copiedTurnId}
                    speakingTurnId={speakingTurnId}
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
                  <div className="flex items-center h-12 rounded-2xl bg-white/95 dark:bg-[#0d182d]/95 backdrop-blur-md border border-slate-200 dark:border-white/[0.12] focus-within:border-[#1d6ef5] focus-within:ring-2 focus-within:ring-[#1d6ef5]/20 pl-4 pr-2 shadow-sm transition-all">
                    <input
                      type="text"
                      value={followUpInput}
                      onChange={(e) => setFollowUpInput(e.target.value)}
                      placeholder="Ask a follow-up question..."
                      aria-label="Ask a follow-up question"
                      className="w-full bg-transparent text-[14.5px] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
                      autoComplete="off"
                    />
                    <button
                      type="submit"
                      disabled={!followUpInput.trim()}
                      className="h-8 px-4 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#1d8cf8] hover:from-[#1d4ed8] hover:to-[#0ea5e9] disabled:opacity-45 text-white text-xs font-semibold flex items-center gap-1 transition-all shrink-0 ml-2 cursor-pointer disabled:cursor-default"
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
                  <div className="rounded-2xl bg-white/88 dark:bg-[#0d182d]/88 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.05)]">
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
                  <div className="rounded-2xl bg-white/88 dark:bg-[#0d182d]/88 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.05)]">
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

                <div className="rounded-2xl bg-white/88 dark:bg-[#0d182d]/88 backdrop-blur-md border border-slate-200/80 dark:border-white/[0.09] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.05)] space-y-2">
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
                    <Bot size={14} className="text-blue-600 dark:text-sky-400" />
                    <span>Analyze with AI Assistant</span>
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
    <div className="w-full min-h-[calc(100dvh-68px)] flex flex-col bg-[#eef3f8] dark:bg-[#0a101d] text-slate-900 dark:text-slate-100">
      {/* Compact Browser Tab & Split-Workspace Bar */}
      <div className="h-9 px-2.5 sm:px-3.5 bg-[#e6edf6] dark:bg-[#080e19] border-b border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between gap-2 shrink-0 select-none">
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
                  <Globe size={11} className="shrink-0 text-[#1d6ef5] dark:text-sky-400" />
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
                ? 'bg-[#1d6ef5] text-white'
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
            onExecuteSearch={(q, sc) => void executeSearch(q, { targetScope: sc || 'all', isFollowUp: false })}
            onOpenUrlInTab={(url, title) => openUrlInTab(url, title)}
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
                    : 'bg-[#1d6ef5] text-white hover:bg-[#175bd0]'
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
                          className="w-[2.5px] rounded-full bg-[#1d6ef5] dark:bg-sky-400 transition-all duration-75"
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
