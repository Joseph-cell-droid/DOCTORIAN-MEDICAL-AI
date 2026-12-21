import React, { useState, useEffect, useRef } from 'react';
import {
  X, Bookmark, History, HardDrive, Download, Shield, Sliders,
  Trash2, ExternalLink, Upload, Plus, Cpu, Check
} from 'lucide-react';
import {
  clearWebArchive,
  getArchiveStats,
  searchArchivedWebPages,
  type ArchivedWebPage,
} from '../utils/webArchiveStorage';
import {
  loadShieldStats,
  resetShieldStats,
  type BrowserShieldStats,
} from '../utils/browserSecurity';
import {
  exportBookmarksAsHtml,
  parseBookmarksImport,
  triggerFileDownload,
  type BookmarkEntry,
  type BrowserPreferences,
  type DownloadEntry,
  type HistoryEntry,
  type PerformanceProfile,
  type SearchVertical,
} from '../utils/browserWorkspaceStore';

export type WorkspaceDrawerSection =
  | 'bookmarks'
  | 'history'
  | 'offline'
  | 'downloads'
  | 'privacy'
  | 'settings';

interface BrowserWorkspaceDrawerProps {
  isOpen: boolean;
  initialSection?: WorkspaceDrawerSection;
  bookmarks: BookmarkEntry[];
  history: HistoryEntry[];
  downloads: DownloadEntry[];
  prefs: BrowserPreferences;
  shieldStatsVersion: number;
  onClose: () => void;
  onOpenUrlInTab: (url: string, title?: string) => void;
  onAddBookmark: (entry: BookmarkEntry) => void;
  onImportBookmarks: (entries: BookmarkEntry[]) => void;
  onRemoveBookmark: (id: string) => void;
  onClearHistory: () => void;
  onClearAiMemory: () => void;
  onUpdatePrefs: (patch: Partial<BrowserPreferences>) => void;
  onRecordDownload: (entry: DownloadEntry) => void;
  onOpenOllamaSetup: () => void;
  onSuspendInactiveTabs: () => void;
}

const SECTIONS: Array<{ id: WorkspaceDrawerSection; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
  { id: 'history', label: 'History', icon: History },
  { id: 'offline', label: 'Offline', icon: HardDrive },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'privacy', label: 'Privacy', icon: Shield },
  { id: 'settings', label: 'Preferences', icon: Sliders },
];

export const BrowserWorkspaceDrawer: React.FC<BrowserWorkspaceDrawerProps> = ({
  isOpen,
  initialSection = 'bookmarks',
  bookmarks,
  history,
  downloads,
  prefs,
  shieldStatsVersion,
  onClose,
  onOpenUrlInTab,
  onAddBookmark,
  onImportBookmarks,
  onRemoveBookmark,
  onClearHistory,
  onClearAiMemory,
  onUpdatePrefs,
  onRecordDownload,
  onOpenOllamaSetup,
  onSuspendInactiveTabs,
}) => {
  const [section, setSection] = useState<WorkspaceDrawerSection>(initialSection);
  const [filter, setFilter] = useState('');
  const [offlinePages, setOfflinePages] = useState<ArchivedWebPage[]>([]);
  const [archiveCount, setArchiveCount] = useState(0);
  const [shieldStats, setShieldStats] = useState<BrowserShieldStats>(() => loadShieldStats());
  const [permissions, setPermissions] = useState<Record<string, string>>({});
  const [newBmTitle, setNewBmTitle] = useState('');
  const [newBmUrl, setNewBmUrl] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSection(initialSection);
      setShieldStats(loadShieldStats());
    }
  }, [isOpen, initialSection, shieldStatsVersion]);

  useEffect(() => {
    if (!isOpen) return;
    if (section === 'offline' || section === 'privacy') {
      void searchArchivedWebPages('').then((list) => setOfflinePages(list.slice(0, 60))).catch(() => {});
      void getArchiveStats().then((st) => setArchiveCount(st.totalWebPages)).catch(() => {});
    }
    if (section === 'privacy' && typeof navigator !== 'undefined' && navigator.permissions?.query) {
      const names: PermissionName[] = ['microphone', 'camera', 'geolocation', 'notifications'];
      Promise.all(
        names.map(async (name) => {
          try {
            const st = await navigator.permissions.query({ name });
            return [name, st.state] as const;
          } catch {
            return [name, 'unknown'] as const;
          }
        })
      ).then((entries) => {
        setPermissions(Object.fromEntries(entries));
      }).catch(() => {});
    }
  }, [isOpen, section]);

  if (!isOpen) return null;

  const lowerFilter = filter.trim().toLowerCase();
  const filteredBookmarks = bookmarks.filter(
    (b) => !lowerFilter || b.title.toLowerCase().includes(lowerFilter) || b.url.toLowerCase().includes(lowerFilter)
  );
  const filteredHistory = history.filter(
    (h) => !lowerFilter || h.title.toLowerCase().includes(lowerFilter) || h.url.toLowerCase().includes(lowerFilter)
  );
  const filteredOffline = offlinePages.filter(
    (p) => !lowerFilter || p.title.toLowerCase().includes(lowerFilter) || p.domain.toLowerCase().includes(lowerFilter)
  );

  const handleManualAddBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = newBmUrl.trim();
    if (!rawUrl) return;
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let domain = 'web.reference';
    try {
      domain = new URL(normalized).hostname.replace(/^www\./, '');
    } catch {
      return;
    }
    onAddBookmark({
      id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: newBmTitle.trim() || domain,
      url: normalized,
      domain,
      folder: 'General',
      createdAt: new Date().toISOString(),
    });
    setNewBmTitle('');
    setNewBmUrl('');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseBookmarksImport(text);
      if (imported.length > 0) {
        onImportBookmarks(imported);
        setImportNotice(`Imported ${imported.length} bookmark${imported.length === 1 ? '' : 's'}.`);
      } else {
        setImportNotice('No valid HTTP/HTTPS bookmarks found in file.');
      }
    } catch {
      setImportNotice('Could not read bookmark file.');
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-[180] flex justify-end bg-slate-950/45 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-white dark:bg-[#0d121b] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <h2 className="text-sm font-semibold tracking-tight">Browser Workspace</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workspace drawer"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Section Tabs */}
        <nav className="flex items-center gap-1 px-3 py-2 border-b border-slate-200/80 dark:border-slate-800/80 overflow-x-auto no-scrollbar shrink-0">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSection(s.id);
                  setFilter('');
                  setImportNotice(null);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon size={13} />
                <span>{s.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {(section === 'bookmarks' || section === 'history' || section === 'offline') && (
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={`Filter ${section}…`}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
            />
          )}

          {/* BOOKMARKS */}
          {section === 'bookmarks' && (
            <div className="space-y-4">
              <form onSubmit={handleManualAddBookmark} className="space-y-2 pb-3 border-b border-slate-200/70 dark:border-slate-800/70">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newBmTitle}
                    onChange={(e) => setNewBmTitle(e.target.value)}
                    placeholder="Title"
                    className="w-1/2 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newBmUrl}
                    onChange={(e) => setNewBmUrl(e.target.value)}
                    placeholder="https://…"
                    className="w-1/2 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-medium cursor-pointer"
                  >
                    <Plus size={12} /> Add bookmark
                  </button>
                  <div className="flex items-center gap-2">
                    <input ref={fileInputRef} type="file" accept=".html,.htm,.json" className="hidden" onChange={(e) => void handleImportFile(e)} />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                    >
                      <Upload size={12} /> Import
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const html = exportBookmarksAsHtml(bookmarks);
                        const dl = triggerFileDownload('doctorian-bookmarks.html', html, 'text/html;charset=utf-8');
                        onRecordDownload(dl);
                      }}
                      className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                    >
                      <Download size={12} /> Export
                    </button>
                  </div>
                </div>
                {importNotice && <p className="text-emerald-600 dark:text-emerald-400">{importNotice}</p>}
              </form>

              {filteredBookmarks.length === 0 ? (
                <p className="text-slate-500 py-6 text-center">No bookmarks saved yet.</p>
              ) : (
                <ul className="space-y-2">
                  {filteredBookmarks.map((b) => (
                    <li key={b.id} className="flex items-start justify-between gap-2 py-2 border-b border-slate-100 dark:border-slate-800/60">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenUrlInTab(b.url, b.title);
                          onClose();
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer group"
                      >
                        <p className="font-medium text-slate-900 dark:text-slate-100 group-hover:underline truncate">{b.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{b.domain}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(b.id)}
                        aria-label="Remove bookmark"
                        className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* HISTORY */}
          {section === 'history' && (
            <div className="space-y-3">
              {history.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    <Trash2 size={12} /> Clear history
                  </button>
                </div>
              )}
              {filteredHistory.length === 0 ? (
                <p className="text-slate-500 py-6 text-center">Browsing history is empty.</p>
              ) : (
                <ul className="space-y-2">
                  {filteredHistory.map((h) => (
                    <li key={h.id} className="py-2 border-b border-slate-100 dark:border-slate-800/60">
                      <button
                        type="button"
                        onClick={() => {
                          if (h.kind === 'page' && h.url) onOpenUrlInTab(h.url, h.title);
                          onClose();
                        }}
                        className="text-left w-full cursor-pointer group"
                      >
                        <p className="font-medium text-slate-900 dark:text-slate-100 group-hover:underline truncate">{h.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {h.domain} · {new Date(h.visitedAt).toLocaleString()}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* OFFLINE SAVED PAGES */}
          {section === 'offline' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-slate-500">
                <span>{archiveCount} page{archiveCount === 1 ? '' : 's'} cached in IndexedDB</span>
                {archiveCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      void clearWebArchive().then(() => {
                        setOfflinePages([]);
                        setArchiveCount(0);
                      });
                    }}
                    className="text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Clear cache
                  </button>
                )}
              </div>
              {filteredOffline.length === 0 ? (
                <p className="text-slate-500 py-6 text-center">Save any article in Reader mode to read it offline.</p>
              ) : (
                <ul className="space-y-2.5">
                  {filteredOffline.map((p) => (
                    <li key={p.id} className="py-2 border-b border-slate-100 dark:border-slate-800/60 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenUrlInTab(p.url, p.title);
                          onClose();
                        }}
                        className="text-left w-full cursor-pointer group"
                      >
                        <p className="font-medium text-slate-900 dark:text-slate-100 group-hover:underline truncate">{p.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{p.domain}</p>
                      </button>
                      {p.snippet && <p className="text-[11px] text-slate-500 line-clamp-2">{p.snippet}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* DOWNLOADS */}
          {section === 'downloads' && (
            <div className="space-y-2">
              {downloads.length === 0 ? (
                <p className="text-slate-500 py-6 text-center">Exported articles, bookmarks, and notes appear here.</p>
              ) : (
                <ul className="space-y-2">
                  {downloads.map((d) => (
                    <li key={d.id} className="py-2.5 border-b border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{d.filename}</p>
                        <p className="text-[11px] text-slate-500">
                          {(d.sizeBytes / 1024).toFixed(1)} KB · {new Date(d.createdAt).toLocaleString()}
                        </p>
                      </div>
                      {d.sourceUrl && (
                        <a href={d.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-slate-700 dark:hover:text-white shrink-0">
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* PRIVACY & PERMISSIONS */}
          {section === 'privacy' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 pb-4 border-b border-slate-200/70 dark:border-slate-800/70">
                <div>
                  <p className="text-slate-500">Pages scanned</p>
                  <p className="text-lg font-semibold tabular-nums">{shieldStats.pagesScanned}</p>
                </div>
                <div>
                  <p className="text-slate-500">Trackers blocked</p>
                  <p className="text-lg font-semibold tabular-nums">{shieldStats.trackersBlocked}</p>
                </div>
                <div>
                  <p className="text-slate-500">Tracking params stripped</p>
                  <p className="text-lg font-semibold tabular-nums">{shieldStats.paramsStripped}</p>
                </div>
                <div>
                  <p className="text-slate-500">Phishing warnings</p>
                  <p className="text-lg font-semibold tabular-nums">{shieldStats.warningsIssued}</p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="font-semibold text-slate-900 dark:text-white">Shield protections</p>
                {(
                  [
                    ['blockTrackers', 'Block known third-party tracker domains'],
                    ['stripTrackingParams', 'Strip UTM / ad-click tracking parameters'],
                    ['warnHttp', 'Warn on unencrypted HTTP pages'],
                    ['saveHistory', 'Record local browsing history'],
                    ['saveAiMemory', 'Remember AI assistant conversation locally'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-slate-700 dark:text-slate-300">{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs[key])}
                      onChange={(e) => onUpdatePrefs({ [key]: e.target.checked })}
                      className="accent-slate-900 dark:accent-white cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-200/70 dark:border-slate-800/70">
                <p className="font-semibold text-slate-900 dark:text-white">Site permissions</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['microphone', 'camera', 'geolocation', 'notifications'] as const).map((p) => (
                    <div key={p} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/50">
                      <span className="capitalize text-slate-600 dark:text-slate-400">{p}</span>
                      <span className="font-medium capitalize text-slate-900 dark:text-slate-200">
                        {permissions[p] || 'prompt'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-200/70 dark:border-slate-800/70">
                <p className="font-semibold text-slate-900 dark:text-white">Clear stored data</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Clear history
                  </button>
                  <button
                    type="button"
                    onClick={onClearAiMemory}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Clear AI memory
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void clearWebArchive().then(() => setArchiveCount(0));
                      setShieldStats(resetShieldStats());
                    }}
                    className="px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    Reset cache &amp; counters
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PREFERENCES & PERFORMANCE */}
          {section === 'settings' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">Performance profile</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['eco', 'balanced', 'performance'] as PerformanceProfile[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        onUpdatePrefs({
                          performanceProfile: mode,
                          autoSuspendMinutes: mode === 'eco' ? 5 : mode === 'balanced' ? 15 : 60,
                        })
                      }
                      className={`py-2 px-2 rounded-lg border text-xs font-medium capitalize cursor-pointer flex items-center justify-center gap-1 ${
                        prefs.performanceProfile === mode
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {prefs.performanceProfile === mode && <Check size={12} />}
                      <span>{mode}</span>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Eco suspends idle tabs after 5 min to minimize RAM and CPU use on low-spec hardware.
                </p>
                <button
                  type="button"
                  onClick={onSuspendInactiveTabs}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Suspend inactive tabs now
                </button>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-200/70 dark:border-slate-800/70">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-900 dark:text-white">Default search vertical</span>
                  <select
                    value={prefs.defaultScope}
                    onChange={(e) => onUpdatePrefs({ defaultScope: e.target.value as SearchVertical })}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none"
                  >
                    <option value="all" className="text-slate-900">All sources</option>
                    <option value="uganda" className="text-slate-900">Uganda Guidelines</option>
                    <option value="who" className="text-slate-900">WHO &amp; MOH</option>
                    <option value="academic" className="text-slate-900">Academic</option>
                    <option value="news" className="text-slate-900">News</option>
                    <option value="images" className="text-slate-900">Images</option>
                    <option value="videos" className="text-slate-900">Videos</option>
                  </select>
                </label>

                <label className="block space-y-1 pt-2">
                  <span className="font-semibold text-slate-900 dark:text-white">Reader font size</span>
                  <select
                    value={prefs.readerFontScale}
                    onChange={(e) => onUpdatePrefs({ readerFontScale: e.target.value as 'sm' | 'md' | 'lg' })}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent focus:outline-none"
                  >
                    <option value="sm" className="text-slate-900">Compact</option>
                    <option value="md" className="text-slate-900">Standard</option>
                    <option value="lg" className="text-slate-900">Large</option>
                  </select>
                </label>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-200/70 dark:border-slate-800/70">
                <p className="font-semibold text-slate-900 dark:text-white">Offline AI runtime</p>
                <p className="text-[11px] text-slate-500">
                  Connect local Ollama models when running Doctorian Desktop or a local host.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOllamaSetup();
                  }}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-medium cursor-pointer"
                >
                  <Cpu size={14} />
                  <span>Open Local AI / Ollama Setup</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
