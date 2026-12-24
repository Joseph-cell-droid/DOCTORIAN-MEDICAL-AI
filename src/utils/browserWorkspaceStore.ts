// Persistent client-side state helpers for Doctorian Intelligent Browser Workspace.
// Stores tabs, tab groups, bookmarks, history, downloads log, privacy controls, and preferences.

import type { AiModelId } from '../components/AiModelIcon';

export type SearchVertical = 'all' | 'uganda' | 'who' | 'academic' | 'news' | 'images' | 'videos';
export type PerformanceProfile = 'eco' | 'balanced' | 'performance';
export type TabKind = 'search' | 'page';

export interface BrowserTabGroup {
  id: string;
  name: string;
  color: 'slate' | 'blue' | 'emerald' | 'amber' | 'rose' | 'violet';
}

export interface BrowserTab {
  id: string;
  kind: TabKind;
  title: string;
  url?: string;
  domain?: string;
  snippet?: string;
  query?: string;
  scope?: SearchVertical;
  pinned?: boolean;
  suspended?: boolean;
  groupId?: string;
  lastActiveAt: number;
  excerpt?: string;
}

export interface BookmarkEntry {
  id: string;
  title: string;
  url: string;
  domain: string;
  folder: string;
  createdAt: string;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  domain: string;
  visitedAt: string;
  kind: 'page' | 'search';
}

export interface DownloadEntry {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sourceUrl?: string;
  createdAt: string;
}

export interface BrowserPreferences {
  blockTrackers: boolean;
  stripTrackingParams: boolean;
  warnHttp: boolean;
  saveHistory: boolean;
  saveAiMemory: boolean;
  performanceProfile: PerformanceProfile;
  autoSuspendMinutes: number;
  defaultScope: SearchVertical;
  preferredModelId: AiModelId;
  readerFontScale: 'sm' | 'md' | 'lg';
  zoomPercent?: number;
  highContrastReader?: boolean;
  defaultTranslateLang: string;
  compactTabStrip: boolean;
}

export interface BrowserWorkspaceState {
  tabs: BrowserTab[];
  groups: BrowserTabGroup[];
  activeTabId: string;
  splitSecondaryTabId: string | null;
  closedTabs: BrowserTab[];
  bookmarks: BookmarkEntry[];
  history: HistoryEntry[];
  downloads: DownloadEntry[];
  prefs: BrowserPreferences;
}

const STORAGE_KEY = 'doctorian_browser_workspace_v1';

export const DEFAULT_BROWSER_PREFS: BrowserPreferences = {
  blockTrackers: true,
  stripTrackingParams: true,
  warnHttp: true,
  saveHistory: true,
  saveAiMemory: true,
  performanceProfile: 'balanced',
  autoSuspendMinutes: 15,
  defaultScope: 'all',
  preferredModelId: 'haxzyon',
  readerFontScale: 'md',
  zoomPercent: 100,
  highContrastReader: false,
  defaultTranslateLang: 'English',
  compactTabStrip: true,
};

export function createSearchTab(query = '', scope: SearchVertical = 'all'): BrowserTab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'search',
    title: query.trim() ? query.trim().slice(0, 32) : 'New Tab',
    query: query.trim() || undefined,
    scope,
    lastActiveAt: Date.now(),
  };
}

export function createPageTab(params: {
  title: string;
  url: string;
  snippet?: string;
  domain?: string;
  groupId?: string;
}): BrowserTab {
  let domain = params.domain || '';
  if (!domain) {
    try {
      domain = new URL(params.url).hostname.replace(/^www\./, '');
    } catch {
      domain = 'web.reference';
    }
  }
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'page',
    title: (params.title || domain).trim().slice(0, 80),
    url: params.url,
    domain,
    snippet: params.snippet,
    groupId: params.groupId,
    lastActiveAt: Date.now(),
  };
}

export function getDefaultWorkspaceState(): BrowserWorkspaceState {
  const initialTab = createSearchTab();
  return {
    tabs: [initialTab],
    groups: [],
    activeTabId: initialTab.id,
    splitSecondaryTabId: null,
    closedTabs: [],
    bookmarks: [],
    history: [],
    downloads: [],
    prefs: { ...DEFAULT_BROWSER_PREFS },
  };
}

export function loadWorkspaceState(): BrowserWorkspaceState {
  if (typeof localStorage === 'undefined') return getDefaultWorkspaceState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultWorkspaceState();
    const parsed = JSON.parse(raw) as Partial<BrowserWorkspaceState>;
    const tabs = Array.isArray(parsed.tabs) && parsed.tabs.length > 0
      ? parsed.tabs.slice(0, 24)
      : [createSearchTab()];
    const activeExists = tabs.some((t) => t.id === parsed.activeTabId);
    const activeTabId = activeExists ? String(parsed.activeTabId) : tabs[0].id;
    const splitExists =
      parsed.splitSecondaryTabId &&
      parsed.splitSecondaryTabId !== activeTabId &&
      tabs.some((t) => t.id === parsed.splitSecondaryTabId);

    return {
      tabs,
      groups: Array.isArray(parsed.groups) ? parsed.groups.slice(0, 12) : [],
      activeTabId,
      splitSecondaryTabId: splitExists ? String(parsed.splitSecondaryTabId) : null,
      closedTabs: Array.isArray(parsed.closedTabs) ? parsed.closedTabs.slice(0, 10) : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks.slice(0, 300) : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 300) : [],
      downloads: Array.isArray(parsed.downloads) ? parsed.downloads.slice(0, 100) : [],
      prefs: {
        ...DEFAULT_BROWSER_PREFS,
        ...(parsed.prefs || {}),
      },
    };
  } catch {
    return getDefaultWorkspaceState();
  }
}

export function saveWorkspaceState(state: BrowserWorkspaceState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    // Keep serialized excerpts short to conserve memory & storage quota
    const leanState: BrowserWorkspaceState = {
      ...state,
      tabs: state.tabs.map((t) => ({
        ...t,
        excerpt: t.suspended ? undefined : t.excerpt ? t.excerpt.slice(0, 600) : undefined,
      })),
      closedTabs: state.closedTabs.slice(0, 10).map((t) => ({ ...t, excerpt: undefined })),
      history: state.history.slice(0, 250),
      bookmarks: state.bookmarks.slice(0, 300),
      downloads: state.downloads.slice(0, 100),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(leanState));
  } catch {}
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): DownloadEntry {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'doctorian-export.txt';
  const blob = new Blob([content], { type: mimeType });
  const sizeBytes = blob.size;
  if (typeof document !== 'undefined') {
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = safeName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
      a.remove();
    }, 1000);
  }
  return {
    id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    filename: safeName,
    mimeType,
    sizeBytes,
    createdAt: new Date().toISOString(),
  };
}

export function exportBookmarksAsHtml(bookmarks: BookmarkEntry[]): string {
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const lines = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>Doctorian Browser Bookmarks</TITLE>',
    '<H1>Doctorian Browser Bookmarks</H1>',
    '<DL><p>',
  ];
  for (const b of bookmarks) {
    const isSafe = /^https?:\/\//i.test(b.url);
    if (!isSafe) continue;
    const ts = Math.floor((Date.parse(b.createdAt) || Date.now()) / 1000);
    lines.push(`  <DT><A HREF="${escape(b.url)}" ADD_DATE="${ts}">${escape(b.title)}</A>`);
  }
  lines.push('</DL><p>');
  return lines.join('\n');
}

export function parseBookmarksImport(raw: string): BookmarkEntry[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const results: BookmarkEntry[] = [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [];
      for (const item of list) {
        const u = String(item?.url || '').trim();
        if (!/^https?:\/\//i.test(u)) continue;
        let domain = 'web.reference';
        try {
          domain = new URL(u).hostname.replace(/^www\./, '');
        } catch {}
        results.push({
          id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: String(item?.title || domain).slice(0, 140),
          url: u,
          domain,
          folder: String(item?.folder || 'Imported').slice(0, 40),
          createdAt: new Date().toISOString(),
        });
      }
      return results.slice(0, 200);
    } catch {}
  }

  // Netscape HTML bookmarks fallback using DOMParser (safe — no innerHTML execution)
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(trimmed, 'text/html');
    const anchors = Array.from(doc.querySelectorAll('a[href]'));
    for (const a of anchors) {
      const u = a.getAttribute('href') || '';
      if (!/^https?:\/\//i.test(u)) continue;
      let domain = 'web.reference';
      try {
        domain = new URL(u).hostname.replace(/^www\./, '');
      } catch {}
      results.push({
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: (a.textContent || domain).trim().slice(0, 140),
        url: u,
        domain,
        folder: 'Imported',
        createdAt: new Date().toISOString(),
      });
    }
  }
  return results.slice(0, 200);
}

export function getGroupColorClasses(color: BrowserTabGroup['color']): {
  dot: string;
  chip: string;
} {
  switch (color) {
    case 'blue':
      return { dot: 'bg-blue-400', chip: 'bg-blue-500/15 text-blue-300 border-blue-500/30' };
    case 'emerald':
      return { dot: 'bg-emerald-400', chip: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
    case 'amber':
      return { dot: 'bg-amber-400', chip: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
    case 'rose':
      return { dot: 'bg-rose-400', chip: 'bg-rose-500/15 text-rose-300 border-rose-500/30' };
    case 'violet':
      return { dot: 'bg-violet-400', chip: 'bg-violet-500/15 text-violet-300 border-violet-500/30' };
    default:
      return { dot: 'bg-slate-400', chip: 'bg-slate-500/15 text-slate-300 border-slate-500/30' };
  }
}
