import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft, ArrowRight, RotateCw, ShieldCheck, ShieldAlert, Lock,
  ExternalLink, Volume2, VolumeX, Bookmark, BookmarkCheck, Download,
  Languages, Sparkles, Columns2, HardDriveDownload, Check, Copy, X, Clock,
  ZoomIn, ZoomOut, Contrast, Search, Globe
} from 'lucide-react';
import { api } from '../api';
import { speechEngine } from '../utils/speechEngine';
import {
  analyzeUrlSecurity,
  recordShieldEvent,
  type UrlSecurityReport,
} from '../utils/browserSecurity';
import { saveWebPageToArchive } from '../utils/webArchiveStorage';
import {
  triggerFileDownload,
  type BrowserPreferences,
  type BrowserTab,
  type DownloadEntry,
} from '../utils/browserWorkspaceStore';

const TRANSLATE_LANGUAGES = [
  'English',
  'Luganda',
  'Swahili',
  'French',
  'Arabic',
  'Spanish',
  'Portuguese',
  'Runyankole',
];

const ZOOM_STEPS = [100, 115, 130, 150, 175];

interface LoadedPage {
  url: string;
  canonicalUrl?: string;
  domain: string;
  title: string;
  description: string;
  imageUrl?: string;
  images?: Array<{ url: string; alt: string }>;
  headings: string[];
  paragraphs: string[];
  keyTakeaways: string[];
  relatedLinks: Array<{ title: string; url: string; domain: string }>;
  readMinutes: number;
  fetchMode: string;
  serverSecurity?: {
    isHttps: boolean;
    riskLevel: 'safe' | 'caution' | 'warning';
    reasons: string[];
    strippedParamsCount: number;
    ssrfVerified: boolean;
  };
}

interface BrowserPagePaneProps {
  tab: BrowserTab;
  prefs: BrowserPreferences;
  isBookmarked: boolean;
  isSplitSecondary?: boolean;
  isSplitActive?: boolean;
  zoomPercent?: number;
  highContrast?: boolean;
  onZoomChange?: (nextZoom: number) => void;
  onToggleHighContrast?: () => void;
  onSearchFromBrowser?: (query: string) => void;
  onUpdateTab: (tabId: string, patch: Partial<BrowserTab>) => void;
  onNavigateInTab: (tabId: string, url: string, title?: string, snippet?: string) => void;
  onToggleBookmark: (entry: { title: string; url: string; domain: string }) => void;
  onRecordDownload: (entry: DownloadEntry) => void;
  onAskAiAboutPage: (ctx: { title: string; url: string; excerpt: string }) => void;
  onToggleSplit?: () => void;
  onClosePane?: () => void;
  onShieldUpdated?: () => void;
}

function renderHighlightedParagraph(text: string, findTerm: string): React.ReactNode {
  const q = findTerm.trim();
  if (!q || q.length < 2) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className="bg-amber-300/80 dark:bg-amber-400/35 text-slate-950 dark:text-amber-100 rounded px-0.5">
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export const BrowserPagePane: React.FC<BrowserPagePaneProps> = ({
  tab,
  prefs,
  isBookmarked,
  isSplitSecondary,
  isSplitActive,
  zoomPercent = 100,
  highContrast = false,
  onZoomChange,
  onToggleHighContrast,
  onSearchFromBrowser,
  onUpdateTab,
  onNavigateInTab,
  onToggleBookmark,
  onRecordDownload,
  onAskAiAboutPage,
  onToggleSplit,
  onClosePane,
  onShieldUpdated,
}) => {
  const [navHistory, setNavHistory] = useState<string[]>([]);
  const [navIndex, setNavIndex] = useState(-1);
  const isHistoryNavRef = useRef(false);
  const navIndexRef = useRef(-1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<LoadedPage | null>(null);
  const [urlBarInput, setUrlBarInput] = useState(tab.url || '');
  const [showShieldPopover, setShowShieldPopover] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [savedOffline, setSavedOffline] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [translateLang, setTranslateLang] = useState<string>('English');
  const [translatedParagraphs, setTranslatedParagraphs] = useState<string[] | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [findOpen, setFindOpen] = useState(false);
  const [findTerm, setFindTerm] = useState('');
  const [localZoom, setLocalZoom] = useState<number>(zoomPercent);
  const [localHighContrast, setLocalHighContrast] = useState<boolean>(highContrast);

  const effectiveZoom = onZoomChange ? zoomPercent : localZoom;
  const effectiveContrast = onToggleHighContrast ? highContrast : localHighContrast;

  useEffect(() => {
    setLocalZoom(zoomPercent);
  }, [zoomPercent]);

  useEffect(() => {
    setLocalHighContrast(highContrast);
  }, [highContrast]);

  useEffect(() => {
    navIndexRef.current = navIndex;
  }, [navIndex]);

  const applyZoomStep = (delta: number) => {
    const idx = ZOOM_STEPS.indexOf(effectiveZoom);
    const currentIdx = idx === -1 ? 0 : idx;
    const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, currentIdx + delta));
    const nextZoom = ZOOM_STEPS[nextIdx];
    if (onZoomChange) onZoomChange(nextZoom);
    else setLocalZoom(nextZoom);
  };

  const toggleContrast = () => {
    if (onToggleHighContrast) onToggleHighContrast();
    else setLocalHighContrast((v) => !v);
  };

  const securityReport: UrlSecurityReport = useMemo(
    () =>
      analyzeUrlSecurity(tab.url || '', {
        stripTrackers: prefs.stripTrackingParams,
        blockTrackers: prefs.blockTrackers,
        warnHttp: prefs.warnHttp,
      }),
    [tab.url, prefs.stripTrackingParams, prefs.blockTrackers, prefs.warnHttp]
  );

  useEffect(() => {
    setUrlBarInput(securityReport.cleanedUrl || tab.url || '');
  }, [tab.url, securityReport.cleanedUrl]);

  useEffect(() => {
    if (!tab.url || tab.suspended) return;
    const targetUrl = securityReport.cleanedUrl || tab.url;

    recordShieldEvent(securityReport);
    onShieldUpdated?.();

    if (securityReport.riskLevel === 'blocked') {
      setPage(null);
      setError(securityReport.reasons[0] || 'Blocked by Doctorian Security Shield.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setTranslatedParagraphs(null);
    setTranslateLang('English');
    setTranslateError(null);
    setSavedOffline(false);

    const load = async () => {
      try {
        const res = await api.ai.readUrl(targetUrl, tab.title, tab.snippet || '');
        if (cancelled) return;
        const loaded: LoadedPage = {
          url: res.url || targetUrl,
          canonicalUrl: res.canonicalUrl,
          domain: res.domain || securityReport.hostname || 'web.reference',
          title: res.title || tab.title,
          description: res.description || tab.snippet || '',
          imageUrl: res.imageUrl,
          images: Array.isArray(res.images) ? res.images : [],
          headings: Array.isArray(res.headings) ? res.headings : [],
          paragraphs:
            Array.isArray(res.paragraphs) && res.paragraphs.length > 0
              ? res.paragraphs
              : [tab.snippet || 'Page loaded inside Doctorian Browser.'],
          keyTakeaways: Array.isArray(res.keyTakeaways) ? res.keyTakeaways : [],
          relatedLinks: Array.isArray(res.relatedLinks) ? res.relatedLinks : [],
          readMinutes: res.readMinutes || 1,
          fetchMode: res.fetchMode || 'direct-html-reader',
          serverSecurity: res.securityReport,
        };
        setPage(loaded);
        onUpdateTab(tab.id, {
          title: loaded.title.slice(0, 80),
          domain: loaded.domain,
          excerpt: loaded.paragraphs.slice(0, 3).join(' ').slice(0, 600),
          lastActiveAt: Date.now(),
        });

        if (isHistoryNavRef.current) {
          isHistoryNavRef.current = false;
        } else {
          setNavHistory((prev) => {
            const currentIdx = navIndexRef.current;
            if (prev[currentIdx] === targetUrl) return prev;
            const next = [...prev.slice(0, currentIdx + 1), targetUrl];
            const nextIdx = next.length - 1;
            navIndexRef.current = nextIdx;
            setNavIndex(nextIdx);
            return next;
          });
        }
      } catch (err: any) {
        if (cancelled) return;
        isHistoryNavRef.current = false;
        setError(err?.message || 'Could not load this page inside Doctorian Browser.');
        setPage(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab.id, tab.url, tab.suspended, reloadNonce]);

  useEffect(() => {
    return () => {
      if (isSpeaking) speechEngine.stopSpeaking();
    };
  }, [isSpeaking]);

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlBarInput.trim();
    if (!raw) return;

    const looksLikeUrl = /^(https?:\/\/|[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?)$/i.test(raw) && !raw.includes(' ');
    if (!looksLikeUrl && onSearchFromBrowser) {
      onSearchFromBrowser(raw);
      return;
    }

    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const check = analyzeUrlSecurity(normalized, {
      stripTrackers: prefs.stripTrackingParams,
      blockTrackers: prefs.blockTrackers,
      warnHttp: prefs.warnHttp,
    });
    if (check.protocol !== 'http:' && check.protocol !== 'https:') {
      setError('Only HTTP and HTTPS links are supported.');
      return;
    }
    isHistoryNavRef.current = false;
    onNavigateInTab(tab.id, check.cleanedUrl);
  };

  const handleSpeakToggle = () => {
    if (isSpeaking) {
      speechEngine.stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const body = (translatedParagraphs || page?.paragraphs || []).join(' ').slice(0, 3500);
    if (!body) return;
    setIsSpeaking(true);
    speechEngine.speak(`${page?.title || tab.title}. ${body}`, {
      rate: 1,
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleTranslate = async (lang: string) => {
    setTranslateLang(lang);
    setTranslateError(null);
    if (lang === 'English' || !page) {
      setTranslatedParagraphs(null);
      return;
    }
    setIsTranslating(true);
    try {
      const sample = page.paragraphs.slice(0, 8).join('\n\n').slice(0, 6000);
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ text: sample, targetLanguage: lang }),
      });
      const data = await res.json();
      if (!res.ok || !data.translatedText) {
        throw new Error(data.error || 'Translation request failed.');
      }
      setTranslatedParagraphs(
        String(data.translatedText)
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean)
      );
    } catch (err: any) {
      setTranslateError(err?.message || 'Unable to translate page right now.');
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSaveOffline = async () => {
    if (!page) return;
    try {
      await saveWebPageToArchive({
        id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        query: tab.title,
        title: page.title,
        url: page.url,
        domain: page.domain,
        snippet: page.paragraphs.slice(0, 3).join('\n\n').slice(0, 1800),
        source: page.domain.includes('who.int')
          ? 'who'
          : page.domain.includes('pubmed')
            ? 'pubmed'
            : 'google',
        category: 'general',
        aiTakeaway: page.keyTakeaways[0],
        timestamp: Date.now(),
      });
      setSavedOffline(true);
    } catch {}
  };

  const handleExportMarkdown = () => {
    if (!page) return;
    const md = [
      `# ${page.title}`,
      ``,
      `- Source: ${page.url}`,
      `- Domain: ${page.domain}`,
      `- Saved: ${new Date().toISOString()}`,
      ``,
      ...(page.keyTakeaways.length > 0
        ? [`## Key Takeaways`, ...page.keyTakeaways.map((k) => `- ${k}`), ``]
        : []),
      `## Article`,
      ``,
      ...(translatedParagraphs || page.paragraphs).map((p) => `${p}\n`),
    ].join('\n');
    const slug = page.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'article';
    const dl = triggerFileDownload(`${slug}.md`, md, 'text/markdown;charset=utf-8');
    onRecordDownload({ ...dl, sourceUrl: page.url });
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(securityReport.cleanedUrl || tab.url || '');
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1600);
    } catch {}
  };

  const matchCount = useMemo(() => {
    const q = findTerm.trim().toLowerCase();
    if (!q || q.length < 2) return 0;
    const joined = (translatedParagraphs || page?.paragraphs || []).join(' ').toLowerCase();
    return joined.split(q).length - 1;
  }, [findTerm, translatedParagraphs, page?.paragraphs]);

  if (tab.suspended) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-white dark:bg-[#0b0f16] text-slate-600 dark:text-slate-300">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Tab suspended to save memory</p>
        <p className="text-xs text-slate-500 mt-1 max-w-sm truncate">{tab.url || tab.title}</p>
        <button
          type="button"
          onClick={() => onUpdateTab(tab.id, { suspended: false, lastActiveAt: Date.now() })}
          className="mt-4 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-medium cursor-pointer"
        >
          Wake tab
        </button>
      </div>
    );
  }

  const effectiveRisk =
    securityReport.riskLevel === 'blocked' || securityReport.riskLevel === 'warning'
      ? securityReport.riskLevel
      : page?.serverSecurity?.riskLevel || securityReport.riskLevel;

  const displayedParagraphs = translatedParagraphs || page?.paragraphs || [];
  const baseFontPx =
    prefs.readerFontScale === 'lg' ? 17 : prefs.readerFontScale === 'sm' ? 14 : 15.5;
  const scaledBodyPx = Math.round(baseFontPx * (effectiveZoom / 100) * 10) / 10;
  const scaledTitlePx = Math.round(26 * (effectiveZoom / 100));

  return (
    <div
      className={`flex flex-col h-full min-h-0 min-w-0 max-w-full overflow-x-hidden ${
        effectiveContrast
          ? 'bg-white dark:bg-black text-black dark:text-white'
          : 'bg-white/65 dark:bg-slate-950/45 backdrop-blur-md text-slate-900 dark:text-slate-100'
      }`}
    >
      {/* Flat Browser Navigation + Omnibox Address Bar */}
      <div className="relative flex items-center gap-1.5 px-2.5 sm:px-4 py-2 border-b border-slate-200/80 dark:border-white/[0.1] bg-white/80 dark:bg-slate-950/60 backdrop-blur-md shrink-0 max-w-full">
        <button
          type="button"
          disabled={navIndex <= 0}
          onClick={() => {
            if (navIndex > 0) {
              const targetIdx = navIndex - 1;
              const target = navHistory[targetIdx];
              isHistoryNavRef.current = true;
              navIndexRef.current = targetIdx;
              setNavIndex(targetIdx);
              onNavigateInTab(tab.id, target);
            }
          }}
          aria-label="Back"
          title="Back"
          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-default shrink-0"
        >
          <ArrowLeft size={15} />
        </button>
        <button
          type="button"
          disabled={navIndex < 0 || navIndex >= navHistory.length - 1}
          onClick={() => {
            if (navIndex < navHistory.length - 1) {
              const targetIdx = navIndex + 1;
              const target = navHistory[targetIdx];
              isHistoryNavRef.current = true;
              navIndexRef.current = targetIdx;
              setNavIndex(targetIdx);
              onNavigateInTab(tab.id, target);
            }
          }}
          aria-label="Forward"
          title="Forward"
          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer disabled:cursor-default shrink-0"
        >
          <ArrowRight size={15} />
        </button>
        <button
          type="button"
          onClick={() => setReloadNonce((n) => n + 1)}
          aria-label="Reload page"
          title="Reload page"
          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <RotateCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>

        {/* Address Bar accepting URLs or search queries */}
        <form onSubmit={handleAddressSubmit} className="flex-1 min-w-0 flex items-center">
          <div className="w-full h-9 rounded-lg border border-slate-300/90 dark:border-slate-700 bg-white/85 dark:bg-slate-900/75 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-500/20 px-2.5 flex items-center gap-2 transition-colors min-w-0">
            <button
              type="button"
              onClick={() => setShowShieldPopover((v) => !v)}
              title="Inspect URL security report"
              className="shrink-0 cursor-pointer flex items-center"
            >
              {effectiveRisk === 'safe' ? (
                <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
              ) : effectiveRisk === 'caution' ? (
                <Lock size={13} className="text-amber-500" />
              ) : (
                <ShieldAlert size={14} className="text-rose-500" />
              )}
            </button>
            <input
              type="text"
              value={urlBarInput}
              onChange={(e) => setUrlBarInput(e.target.value)}
              placeholder="Enter website URL or search the web..."
              aria-label="Address bar or search"
              className="w-full bg-transparent text-[13px] text-slate-900 dark:text-slate-100 focus:outline-none min-w-0"
            />
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              aria-label="Copy cleaned URL"
              title="Copy URL"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
            >
              {copiedUrl ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
            </button>
          </div>
        </form>

        {/* Split-Screen / External / Close */}
        {!isSplitSecondary && onToggleSplit && (
          <button
            type="button"
            onClick={onToggleSplit}
            title={isSplitActive ? 'Exit split screen' : 'Open split screen'}
            className={`p-1.5 rounded-lg cursor-pointer shrink-0 hidden md:inline-flex ${
              isSplitActive
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Columns2 size={14} />
          </button>
        )}
        {securityReport.cleanedUrl && securityReport.riskLevel !== 'blocked' && (
          <a
            href={securityReport.cleanedUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open original website in new window"
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <ExternalLink size={14} />
          </a>
        )}
        {isSplitSecondary && onClosePane && (
          <button
            type="button"
            onClick={onClosePane}
            aria-label="Close split pane"
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        )}

        {/* Security Shield Popover */}
        {showShieldPopover && (
          <div className="absolute left-4 sm:left-12 top-12 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-3.5 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                {effectiveRisk === 'safe' ? (
                  <ShieldCheck size={14} className="text-emerald-500" />
                ) : effectiveRisk === 'caution' ? (
                  <Lock size={14} className="text-amber-500" />
                ) : (
                  <ShieldAlert size={14} className="text-rose-500" />
                )}
                Security Shield: {effectiveRisk === 'safe' ? 'Protected' : effectiveRisk === 'caution' ? 'Caution' : 'Warning'}
              </span>
              <button
                type="button"
                onClick={() => setShowShieldPopover(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X size={13} />
              </button>
            </div>
            <div className="space-y-1 text-slate-600 dark:text-slate-300 break-words">
              <p>Connection: {securityReport.isHttps ? 'HTTPS encrypted' : 'Unencrypted HTTP'}</p>
              {securityReport.isTrustedAuthority && <p className="text-emerald-600 dark:text-emerald-400">Verified authoritative reference domain.</p>}
              {securityReport.strippedTrackers.length > 0 && (
                <p>Stripped {securityReport.strippedTrackers.length} tracking parameter{securityReport.strippedTrackers.length === 1 ? '' : 's'}.</p>
              )}
              {page?.serverSecurity?.ssrfVerified && <p>Server-side fetch protection verified.</p>}
              {securityReport.reasons.map((r, i) => (
                <p key={i} className="text-amber-700 dark:text-amber-300">{r}</p>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Flat Action & Accessibility Magnifier Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/55 dark:bg-slate-950/35 text-xs shrink-0 max-w-full">
        <div className="flex items-center gap-2 min-w-0">
          <Globe size={13} className="text-teal-700 dark:text-teal-400 shrink-0" />
          <span className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[160px] sm:max-w-[240px]">
            {page?.domain || tab.domain || 'Browser'}
          </span>
          {page && (
            <span className="inline-flex items-center gap-1 text-slate-500 whitespace-nowrap shrink-0">
              <Clock size={12} />
              {page.readMinutes} min
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0">
          {/* Magnifying Accessibility Controls */}
          <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 overflow-hidden">
            <button
              type="button"
              onClick={() => applyZoomStep(-1)}
              disabled={effectiveZoom <= ZOOM_STEPS[0]}
              aria-label="Zoom out text"
              title="Smaller text"
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
            >
              <ZoomOut size={13} />
            </button>
            <span className="px-1.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {effectiveZoom}%
            </span>
            <button
              type="button"
              onClick={() => applyZoomStep(1)}
              disabled={effectiveZoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
              aria-label="Magnify text"
              title="Magnify text for easier reading"
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer text-teal-700 dark:text-teal-400"
            >
              <ZoomIn size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleContrast}
            title="Toggle high contrast reading"
            aria-label="Toggle high contrast"
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border cursor-pointer transition-colors ${
              effectiveContrast
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-black dark:border-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Contrast size={13} />
            <span className="hidden sm:inline">Contrast</span>
          </button>

          <button
            type="button"
            onClick={() => setFindOpen((v) => !v)}
            title="Find word on page"
            aria-label="Find on page"
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border cursor-pointer transition-colors ${
              findOpen
                ? 'bg-teal-700 text-white border-teal-700'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Search size={13} />
            <span className="hidden sm:inline">Find</span>
          </button>

          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300">
            <Languages size={13} />
            <select
              value={translateLang}
              onChange={(e) => void handleTranslate(e.target.value)}
              disabled={!page || isTranslating}
              aria-label="Translate page"
              className="bg-transparent text-xs focus:outline-none cursor-pointer"
            >
              {TRANSLATE_LANGUAGES.map((l) => (
                <option key={l} value={l} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                  {l}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleSpeakToggle}
            disabled={!page}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-40"
          >
            {isSpeaking ? <VolumeX size={13} className="text-rose-500" /> : <Volume2 size={13} />}
            <span className="hidden sm:inline">{isSpeaking ? 'Stop' : 'Listen'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onToggleBookmark({
                title: page?.title || tab.title,
                url: securityReport.cleanedUrl || tab.url || '',
                domain: page?.domain || tab.domain || 'web.reference',
              })
            }
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {isBookmarked ? <BookmarkCheck size={13} className="text-teal-700 dark:text-teal-400" /> : <Bookmark size={13} />}
          </button>

          <button
            type="button"
            onClick={() => void handleSaveOffline()}
            disabled={!page}
            title="Save page offline in IndexedDB"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-40"
          >
            {savedOffline ? <Check size={13} className="text-emerald-500" /> : <HardDriveDownload size={13} />}
          </button>

          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={!page}
            title="Download Markdown notes"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-40"
          >
            <Download size={13} />
          </button>

          <button
            type="button"
            onClick={() =>
              onAskAiAboutPage({
                title: page?.title || tab.title,
                url: securityReport.cleanedUrl || tab.url || '',
                excerpt: (page?.paragraphs || [tab.snippet || '']).slice(0, 6).join('\n\n'),
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 text-white font-medium cursor-pointer"
          >
            <Sparkles size={12} />
            <span>Ask AI</span>
          </button>
        </div>
      </div>

      {/* In-Page Find Bar */}
      {findOpen && (
        <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-slate-900 shrink-0">
          <Search size={14} className="text-slate-500 shrink-0" />
          <input
            type="text"
            autoFocus
            value={findTerm}
            onChange={(e) => setFindTerm(e.target.value)}
            placeholder="Find words inside this page..."
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
          />
          {findTerm.trim().length >= 2 && (
            <span className="text-xs font-mono text-slate-600 dark:text-slate-300 shrink-0">
              {matchCount} match{matchCount === 1 ? '' : 'es'}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setFindTerm('');
              setFindOpen(false);
            }}
            aria-label="Close find bar"
            className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Flat Plane Article Reader Canvas — strictly contained inside page boundaries */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-8 py-6 min-w-0 max-w-full">
        <div className="w-full max-w-[78ch] mx-auto space-y-5 min-w-0 break-words [overflow-wrap:anywhere]">
          {securityReport.riskLevel === 'warning' && !error && (
            <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 space-y-1">
              <p className="font-semibold">Security Warning</p>
              {securityReport.reasons.map((r, i) => (
                <p key={i}>{r}</p>
              ))}
            </div>
          )}

          {loading && (
            <div className="space-y-3 py-4" role="status">
              <p className="text-xs text-slate-500">Loading live webpage safely inside Doctorian Browser…</p>
              <div className="h-6 w-3/4 rounded bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
              <div className="h-3.5 w-full rounded bg-slate-200/60 dark:bg-slate-800/80 animate-pulse" />
              <div className="h-3.5 w-11/12 rounded bg-slate-200/50 dark:bg-slate-800/70 animate-pulse" />
              <div className="h-3.5 w-4/5 rounded bg-slate-200/40 dark:bg-slate-800/60 animate-pulse" />
            </div>
          )}

          {error && !loading && (
            <div className="py-10 space-y-3">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldAlert size={18} className="text-rose-500 shrink-0" />
                <span>{securityReport.riskLevel === 'blocked' ? 'Blocked for your protection' : 'Page preview unavailable'}</span>
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 break-words">{error}</p>
              {securityReport.riskLevel !== 'blocked' && securityReport.cleanedUrl && (
                <a
                  href={securityReport.cleanedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline"
                >
                  Open original website externally <ExternalLink size={14} />
                </a>
              )}
            </div>
          )}

          {page && !loading && (
            <>
              <header className={`space-y-2 pb-4 border-b ${effectiveContrast ? 'border-black/25 dark:border-white/30' : 'border-slate-200 dark:border-slate-800'}`}>
                <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
                  {page.domain} · {page.fetchMode.replace(/-/g, ' ')}
                </p>
                <h1
                  className={`font-bold tracking-[-0.02em] leading-tight break-words ${effectiveContrast ? 'text-black dark:text-white' : 'text-slate-950 dark:text-white'}`}
                  style={{ fontSize: `${scaledTitlePx}px` }}
                >
                  {page.title}
                </h1>
                {page.description && (
                  <p
                    className={`leading-relaxed break-words ${effectiveContrast ? 'text-black/85 dark:text-white/90' : 'text-slate-600 dark:text-slate-300'}`}
                    style={{ fontSize: `${Math.max(13, scaledBodyPx - 1)}px` }}
                  >
                    {page.description}
                  </p>
                )}
              </header>

              {/* Safe Extracted Page Image */}
              {page.imageUrl && (
                <figure className="w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                  <img
                    src={page.imageUrl}
                    alt={page.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget.parentElement as HTMLElement | null)?.classList.add('hidden');
                    }}
                    className="w-full max-h-[340px] object-cover"
                  />
                </figure>
              )}

              {isTranslating && (
                <p className="text-xs text-slate-500">Translating page into {translateLang}…</p>
              )}
              {translateError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{translateError}</p>
              )}

              {/* Headings Outline */}
              {page.headings.length > 0 && !translatedParagraphs && (
                <section className={`p-3.5 rounded-lg border ${effectiveContrast ? 'border-black/25 dark:border-white/30 bg-slate-50 dark:bg-neutral-900' : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60'}`}>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">On this page</h2>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {page.headings.slice(0, 8).map((h, i) => (
                      <li key={i} className="truncate text-slate-700 dark:text-slate-300">
                        • {h}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {page.keyTakeaways.length > 0 && !translatedParagraphs && (
                <section className={`py-3 border-b space-y-1.5 ${effectiveContrast ? 'border-black/25 dark:border-white/30' : 'border-slate-200 dark:border-slate-800'}`}>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Key takeaways</h2>
                  <ul
                    className={`list-disc pl-5 space-y-1.5 leading-relaxed ${effectiveContrast ? 'text-black dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}
                    style={{ fontSize: `${Math.max(13, scaledBodyPx - 1)}px` }}
                  >
                    {page.keyTakeaways.map((k, i) => (
                      <li key={i} className="break-words">{k}</li>
                    ))}
                  </ul>
                </section>
              )}

              <div
                className={`space-y-4 leading-[1.78] break-words [overflow-wrap:anywhere] ${
                  effectiveContrast ? 'text-black dark:text-white font-medium' : 'text-slate-800 dark:text-slate-200'
                }`}
                style={{ fontSize: `${scaledBodyPx}px` }}
              >
                {displayedParagraphs.map((para, i) => (
                  <p key={i} className="max-w-full">
                    {renderHighlightedParagraph(para, findTerm)}
                  </p>
                ))}
              </div>

              {page.relatedLinks.length > 0 && (
                <section className={`pt-6 border-t space-y-3 ${effectiveContrast ? 'border-black/25 dark:border-white/30' : 'border-slate-200 dark:border-slate-800'}`}>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Browse Linked Pages ({page.relatedLinks.length})
                  </h2>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {page.relatedLinks.slice(0, 20).map((link, idx) => (
                      <li key={`${link.url}-${idx}`} className="min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            isHistoryNavRef.current = false;
                            onNavigateInTab(tab.id, link.url, link.title);
                          }}
                          className="w-full text-left p-2.5 rounded-lg border border-slate-200/85 dark:border-slate-800 bg-white/75 dark:bg-slate-900/60 hover:border-teal-600 hover:bg-teal-50/40 dark:hover:bg-teal-500/10 transition-colors cursor-pointer min-w-0"
                        >
                          <p
                            className="font-medium text-teal-800 dark:text-teal-300 break-words leading-snug"
                            style={{ fontSize: `${Math.max(13, scaledBodyPx - 2)}px` }}
                          >
                            {link.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {link.domain}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
