import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft, ArrowRight, RotateCw, ShieldCheck, ShieldAlert, Lock,
  ExternalLink, Volume2, VolumeX, Bookmark, BookmarkCheck, Download,
  Languages, Sparkles, Columns2, HardDriveDownload, Check, Copy, X, Clock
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

interface LoadedPage {
  url: string;
  domain: string;
  title: string;
  description: string;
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
  onUpdateTab: (tabId: string, patch: Partial<BrowserTab>) => void;
  onNavigateInTab: (tabId: string, url: string, title?: string, snippet?: string) => void;
  onToggleBookmark: (entry: { title: string; url: string; domain: string }) => void;
  onRecordDownload: (entry: DownloadEntry) => void;
  onAskAiAboutPage: (ctx: { title: string; url: string; excerpt: string }) => void;
  onToggleSplit?: () => void;
  onClosePane?: () => void;
  onShieldUpdated?: () => void;
}

export const BrowserPagePane: React.FC<BrowserPagePaneProps> = ({
  tab,
  prefs,
  isBookmarked,
  isSplitSecondary,
  isSplitActive,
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

    // Track client-side security scan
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
          domain: res.domain || securityReport.hostname || 'web.reference',
          title: res.title || tab.title,
          description: res.description || tab.snippet || '',
          headings: Array.isArray(res.headings) ? res.headings : [],
          paragraphs: Array.isArray(res.paragraphs) && res.paragraphs.length > 0
            ? res.paragraphs
            : [tab.snippet || 'Page loaded inside Doctorian Reader.'],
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
        setNavHistory((prev) => {
          if (prev[navIndex] === targetUrl) return prev;
          const next = [...prev.slice(0, navIndex + 1), targetUrl];
          setNavIndex(next.length - 1);
          return next;
        });
      } catch (err: any) {
        if (cancelled) return;
        setError(err?.message || 'Could not load this page inside Reader mode.');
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

  if (tab.suspended) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#fbfcfd] dark:bg-[#0b0f16] text-slate-600 dark:text-slate-300">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Tab suspended to save memory</p>
        <p className="text-xs text-slate-500 mt-1 max-w-sm truncate">{tab.url || tab.title}</p>
        <button
          type="button"
          onClick={() => onUpdateTab(tab.id, { suspended: false, lastActiveAt: Date.now() })}
          className="mt-4 px-4 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-medium cursor-pointer"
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
  const textSizeClass =
    prefs.readerFontScale === 'lg'
      ? 'text-[17px] leading-[1.78]'
      : prefs.readerFontScale === 'sm'
        ? 'text-[14px] leading-[1.68]'
        : 'text-[15.5px] leading-[1.74]';

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 bg-[#fbfcfd] dark:bg-[#0b0f16] text-slate-900 dark:text-slate-100">
      {/* Compact Browser Navigation + Security Address Bar */}
      <div className="relative flex items-center gap-1.5 px-3 sm:px-4 py-2 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-950/75 backdrop-blur-md shrink-0">
        <button
          type="button"
          disabled={navIndex <= 0}
          onClick={() => {
            if (navIndex > 0) {
              const target = navHistory[navIndex - 1];
              setNavIndex(navIndex - 1);
              onNavigateInTab(tab.id, target);
            }
          }}
          aria-label="Back"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-default shrink-0"
        >
          <ArrowLeft size={15} />
        </button>
        <button
          type="button"
          disabled={navIndex < 0 || navIndex >= navHistory.length - 1}
          onClick={() => {
            if (navIndex < navHistory.length - 1) {
              const target = navHistory[navIndex + 1];
              setNavIndex(navIndex + 1);
              onNavigateInTab(tab.id, target);
            }
          }}
          aria-label="Forward"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 cursor-pointer disabled:cursor-default shrink-0"
        >
          <ArrowRight size={15} />
        </button>
        <button
          type="button"
          onClick={() => setReloadNonce((n) => n + 1)}
          aria-label="Reload page"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
        >
          <RotateCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>

        {/* Address Bar with Shield Trigger */}
        <form onSubmit={handleAddressSubmit} className="flex-1 min-w-0 flex items-center">
          <div className="w-full h-8 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 focus-within:border-slate-400 dark:focus-within:border-slate-600 px-2.5 flex items-center gap-2 transition-colors">
            <button
              type="button"
              onClick={() => setShowShieldPopover((v) => !v)}
              title="Inspect URL security report"
              className="shrink-0 cursor-pointer flex items-center"
            >
              {effectiveRisk === 'safe' ? (
                <ShieldCheck size={14} className="text-emerald-500" />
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
              aria-label="Address bar"
              className="w-full bg-transparent text-[12.5px] text-slate-800 dark:text-slate-200 focus:outline-none min-w-0"
            />
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              aria-label="Copy cleaned URL"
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
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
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
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white shrink-0"
          >
            <ExternalLink size={14} />
          </a>
        )}
        {isSplitSecondary && onClosePane && (
          <button
            type="button"
            onClick={onClosePane}
            aria-label="Close split pane"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        )}

        {/* Security Shield Popover */}
        {showShieldPopover && (
          <div className="absolute left-12 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3.5 text-xs space-y-2">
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
            <div className="space-y-1 text-slate-600 dark:text-slate-300">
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

      {/* Slim Reader Action Bar */}
      <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-2 border-b border-slate-100 dark:border-slate-800/60 bg-[#fbfcfd] dark:bg-[#0b0f16] text-xs shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400 shrink-0">
          <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[160px]">
            {page?.domain || tab.domain || 'Reader'}
          </span>
          {page && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Clock size={12} />
              {page.readMinutes} min
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300">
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
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-40"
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
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {isBookmarked ? <BookmarkCheck size={13} className="text-blue-500" /> : <Bookmark size={13} />}
            <span className="hidden sm:inline">{isBookmarked ? 'Saved' : 'Bookmark'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSaveOffline()}
            disabled={!page}
            title="Save page offline in IndexedDB"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-40"
          >
            {savedOffline ? <Check size={13} className="text-emerald-500" /> : <HardDriveDownload size={13} />}
            <span className="hidden sm:inline">{savedOffline ? 'Cached' : 'Offline'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={!page}
            title="Download Markdown notes"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-40"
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
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-medium cursor-pointer"
          >
            <Sparkles size={12} />
            <span>Ask AI</span>
          </button>
        </div>
      </div>

      {/* Article Reader Canvas */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-8 min-w-0">
        <div className="max-w-[68ch] mx-auto space-y-5">
          {securityReport.riskLevel === 'warning' && !error && (
            <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 space-y-1">
              <p className="font-semibold">Security Warning</p>
              {securityReport.reasons.map((r, i) => (
                <p key={i}>{r}</p>
              ))}
            </div>
          )}

          {loading && (
            <div className="space-y-3 py-4" role="status">
              <p className="text-xs text-slate-500">Opening safely in Doctorian Reader…</p>
              <div className="h-6 w-3/4 rounded bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
              <div className="h-3.5 w-full rounded bg-slate-200/60 dark:bg-slate-800/80 animate-pulse" />
              <div className="h-3.5 w-11/12 rounded bg-slate-200/50 dark:bg-slate-800/70 animate-pulse" />
              <div className="h-3.5 w-4/5 rounded bg-slate-200/40 dark:bg-slate-800/60 animate-pulse" />
            </div>
          )}

          {error && !loading && (
            <div className="py-10 space-y-3">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldAlert size={18} className="text-rose-500" />
                <span>{securityReport.riskLevel === 'blocked' ? 'Blocked for your protection' : 'Reader unavailable'}</span>
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">{error}</p>
              {securityReport.riskLevel !== 'blocked' && securityReport.cleanedUrl && (
                <a
                  href={securityReport.cleanedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1a0dab] dark:text-[#7ab7ff] hover:underline"
                >
                  Open original site externally <ExternalLink size={14} />
                </a>
              )}
            </div>
          )}

          {page && !loading && (
            <>
              <header className="space-y-2 pb-4 border-b border-slate-200/70 dark:border-slate-800/70">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {page.domain} · {page.fetchMode.replace(/-/g, ' ')}
                </p>
                <h1
                  className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-slate-950 dark:text-white leading-tight"
                  style={{ fontFamily: 'var(--doctorian-font-display)' }}
                >
                  {page.title}
                </h1>
              </header>

              {isTranslating && (
                <p className="text-xs text-slate-500">Translating page into {translateLang}…</p>
              )}
              {translateError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{translateError}</p>
              )}

              {page.keyTakeaways.length > 0 && !translatedParagraphs && (
                <section className="py-3 border-b border-slate-200/60 dark:border-slate-800/60 space-y-1.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Key takeaways</h2>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                    {page.keyTakeaways.map((k, i) => (
                      <li key={i}>{k}</li>
                    ))}
                  </ul>
                </section>
              )}

              <div className={`space-y-4 text-slate-800 dark:text-slate-200 ${textSizeClass}`}>
                {displayedParagraphs.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>

              {page.relatedLinks.length > 0 && (
                <section className="pt-6 border-t border-slate-200/70 dark:border-slate-800/70 space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Linked references</h2>
                  <ul className="space-y-2">
                    {page.relatedLinks.slice(0, 8).map((link, idx) => (
                      <li key={`${link.url}-${idx}`}>
                        <button
                          type="button"
                          onClick={() => onNavigateInTab(tab.id, link.url, link.title)}
                          className="text-left text-sm text-[#1a0dab] dark:text-[#7ab7ff] hover:underline cursor-pointer"
                        >
                          {link.title} <span className="text-xs text-slate-400">({link.domain})</span>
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
