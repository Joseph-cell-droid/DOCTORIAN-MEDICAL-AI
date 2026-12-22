/**
 * Persistent Client-Side Web Archive & Google Search Cache Storage
 * Built on IndexedDB with localStorage fallback for resilient offline searching.
 * Caches live Google search results, web snippets, AI overviews, and imported browser data.
 */

export interface ArchivedWebPage {
  id: string;
  query: string;
  title: string;
  url: string;
  domain: string;
  snippet: string;
  source: 'google' | 'scholar' | 'pubmed' | 'who' | 'browser_import' | 'offline_pack';
  category: 'all' | 'trials' | 'guidelines' | 'pharma' | 'genomics' | 'epidemic' | 'general';
  publicationDate?: string;
  authorsOrOrganization?: string;
  specialty?: string;
  evidenceGrade?: string;
  aiTakeaway?: string;
  timestamp: number;
}

export interface CachedAiSynthesis {
  query: string;
  aiAnalysis: string;
  searchQueries: string[];
  searchResults: Array<{ title: string; url: string; snippet: string; domain: string }>;
  model: string;
  timestamp: number;
}

export interface BrowserImportedItem {
  id: string;
  title: string;
  url: string;
  domain: string;
  folder?: string;
  addedAt: number;
  tags: string[];
}

export interface SearchFrequencyStat {
  queryKey: string;
  query: string;
  hitCount: number;
  lastSearchedAt: number;
  lastScope?: string;
}

const DB_NAME = 'Doctorian_Web_Archive_DB';
const DB_VERSION = 2;

let dbInstance: IDBDatabase | null = null;

export async function openWebArchiveDB(): Promise<IDBDatabase> {
  if (dbInstance) return dbInstance;
  if (typeof window === 'undefined' || !window.indexedDB) {
    throw new Error('IndexedDB is not supported in this environment');
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // 1. Cached web pages from Google and other engines
      if (!db.objectStoreNames.contains('web_pages')) {
        const pageStore = db.createObjectStore('web_pages', { keyPath: 'id' });
        pageStore.createIndex('query', 'query', { unique: false });
        pageStore.createIndex('domain', 'domain', { unique: false });
        pageStore.createIndex('category', 'category', { unique: false });
        pageStore.createIndex('timestamp', 'timestamp', { unique: false });
      }

      // 2. Cached AI syntheses and overviews
      if (!db.objectStoreNames.contains('ai_syntheses')) {
        const synthStore = db.createObjectStore('ai_syntheses', { keyPath: 'query' });
        synthStore.createIndex('timestamp', 'timestamp', { unique: false });
      }

      // 3. Imported bookmarks and browser history from Chrome/Firefox/Safari
      if (!db.objectStoreNames.contains('browser_imports')) {
        const importStore = db.createObjectStore('browser_imports', { keyPath: 'id' });
        importStore.createIndex('domain', 'domain', { unique: false });
        importStore.createIndex('addedAt', 'addedAt', { unique: false });
      }

      // 4. Commonly searched query frequencies for offline quick access
      if (!db.objectStoreNames.contains('search_stats')) {
        const statStore = db.createObjectStore('search_stats', { keyPath: 'queryKey' });
        statStore.createIndex('hitCount', 'hitCount', { unique: false });
        statStore.createIndex('lastSearchedAt', 'lastSearchedAt', { unique: false });
      }
    };

    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

/**
 * Saves a single web page or search result into the offline web archive
 */
export async function saveWebPageToArchive(page: ArchivedWebPage): Promise<void> {
  try {
    const db = await openWebArchiveDB();
    const tx = db.transaction('web_pages', 'readwrite');
    const store = tx.objectStore('web_pages');
    store.put(page);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    // Fallback to localStorage for small collections
    try {
      const key = `doc_web_arch_${page.id}`;
      localStorage.setItem(key, JSON.stringify(page));
    } catch {}
  }
}

/**
 * Saves a batch of web pages into the offline archive
 */
export async function saveBatchWebPages(pages: ArchivedWebPage[]): Promise<number> {
  if (!pages.length) return 0;
  try {
    const db = await openWebArchiveDB();
    const tx = db.transaction('web_pages', 'readwrite');
    const store = tx.objectStore('web_pages');
    for (const page of pages) {
      store.put(page);
    }
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(pages.length);
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('[WebArchive] Batch save error, writing subset to localStorage', err);
    let count = 0;
    for (const p of pages.slice(0, 50)) {
      try {
        localStorage.setItem(`doc_web_arch_${p.id}`, JSON.stringify(p));
        count++;
      } catch {
        break;
      }
    }
    return count;
  }
}

/**
 * Searches the archived web pages using client-side full-text token matching
 */
export async function searchArchivedWebPages(
  query: string,
  category: string = 'all',
  limit: number = 30
): Promise<ArchivedWebPage[]> {
  const cleanQ = query.toLowerCase().trim();
  const tokens = cleanQ.split(/\s+/).filter(Boolean);

  let allPages: ArchivedWebPage[] = [];

  try {
    const db = await openWebArchiveDB();
    const tx = db.transaction('web_pages', 'readonly');
    const store = tx.objectStore('web_pages');
    const request = store.getAll();

    allPages = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    // Read from localStorage fallback
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('doc_web_arch_')) {
          const val = localStorage.getItem(k);
          if (val) allPages.push(JSON.parse(val));
        }
      }
    } catch {}
  }

  if (!cleanQ) {
    return allPages
      .filter((p) => category === 'all' || p.category === category)
      .slice(0, limit);
  }

  // Token-based relevancy scoring
  const scored = allPages
    .map((page) => {
      if (category !== 'all' && page.category !== category) return { page, score: 0 };

      const titleLow = page.title.toLowerCase();
      const snippetLow = page.snippet.toLowerCase();
      const domainLow = page.domain.toLowerCase();
      const takeawayLow = (page.aiTakeaway || '').toLowerCase();
      const querySavedLow = (page.query || '').toLowerCase();

      let score = 0;

      // Exact query matches
      if (titleLow === cleanQ) score += 100;
      else if (titleLow.includes(cleanQ)) score += 50;
      if (querySavedLow === cleanQ) score += 40;
      if (snippetLow.includes(cleanQ)) score += 25;
      if (takeawayLow.includes(cleanQ)) score += 20;

      // Token matches
      for (const tok of tokens) {
        if (titleLow.includes(tok)) score += 15;
        if (snippetLow.includes(tok)) score += 8;
        if (takeawayLow.includes(tok)) score += 6;
        if (domainLow.includes(tok)) score += 5;
      }

      return { page, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.page)
    .slice(0, limit);

  return scored;
}

/**
 * Caches a Google AI Overview / Synthesis result for a given query
 */
export async function saveAiSynthesis(synthesis: CachedAiSynthesis): Promise<void> {
  const normKey = synthesis.query.toLowerCase().trim();
  try {
    const db = await openWebArchiveDB();
    const tx = db.transaction('ai_syntheses', 'readwrite');
    const store = tx.objectStore('ai_syntheses');
    store.put({ ...synthesis, query: normKey });
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(`doc_ai_synth_${normKey}`, JSON.stringify(synthesis));
    } catch {}
  }
}

/**
 * Retrieves a cached Google AI synthesis for offline browsing
 */
export async function getCachedAiSynthesis(query: string): Promise<CachedAiSynthesis | null> {
  const normKey = query.toLowerCase().trim();
  try {
    const db = await openWebArchiveDB();
    const tx = db.transaction('ai_syntheses', 'readonly');
    const store = tx.objectStore('ai_syntheses');
    const request = store.get(normKey);
    return new Promise((resolve) => {
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => resolve(null);
    });
  } catch {
    try {
      const val = localStorage.getItem(`doc_ai_synth_${normKey}`);
      if (val) return JSON.parse(val);
    } catch {}
    return null;
  }
}

/**
 * Imports bookmarks and web links from browsers (Chrome, Edge, Safari, Firefox)
 */
export async function importBrowserData(
  items: Array<{ title: string; url: string; folder?: string; tags?: string[] }>
): Promise<number> {
  const valid = items.filter((it) => it.url && it.title);
  if (!valid.length) return 0;

  const webPagesToArchive: ArchivedWebPage[] = [];

  for (const item of valid) {
    let domain = 'web.source';
    try {
      domain = new URL(item.url).hostname;
    } catch {}

    const id = `import_${Math.abs(hashString(item.url))}`;
    webPagesToArchive.push({
      id,
      query: item.title,
      title: item.title,
      url: item.url,
      domain,
      snippet: `Imported from browser (${item.folder || 'Bookmarks'}) · ${item.url}`,
      source: 'browser_import',
      category: 'general',
      publicationDate: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      authorsOrOrganization: domain,
      timestamp: Date.now()
    });
  }

  const savedCount = await saveBatchWebPages(webPagesToArchive);

  try {
    const db = await openWebArchiveDB();
    const tx = db.transaction('browser_imports', 'readwrite');
    const store = tx.objectStore('browser_imports');
    for (const item of valid) {
      let domain = 'browser.bookmark';
      try {
        domain = new URL(item.url).hostname;
      } catch {}
      store.put({
        id: `bm_${Math.abs(hashString(item.url))}`,
        title: item.title,
        url: item.url,
        domain,
        folder: item.folder || 'Default',
        addedAt: Date.now(),
        tags: item.tags || []
      });
    }
  } catch {}

  return savedCount;
}

/**
 * Retrieves total stats about the cached web data
 */
export async function getArchiveStats(): Promise<{
  totalWebPages: number;
  totalAiSyntheses: number;
  totalBrowserImports: number;
  estimatedSizeKb: number;
}> {
  let pagesCount = 0;
  let synthCount = 0;
  let importsCount = 0;

  try {
    const db = await openWebArchiveDB();

    pagesCount = await new Promise((res) => {
      const tx = db.transaction('web_pages', 'readonly');
      const req = tx.objectStore('web_pages').count();
      req.onsuccess = () => res(req.result || 0);
      req.onerror = () => res(0);
    });

    synthCount = await new Promise((res) => {
      const tx = db.transaction('ai_syntheses', 'readonly');
      const req = tx.objectStore('ai_syntheses').count();
      req.onsuccess = () => res(req.result || 0);
      req.onerror = () => res(0);
    });

    importsCount = await new Promise((res) => {
      const tx = db.transaction('browser_imports', 'readonly');
      const req = tx.objectStore('browser_imports').count();
      req.onsuccess = () => res(req.result || 0);
      req.onerror = () => res(0);
    });
  } catch {
    // Check localStorage fallback
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith('doc_web_arch_')) pagesCount++;
        if (k?.startsWith('doc_ai_synth_')) synthCount++;
      }
    } catch {}
  }

  const estimatedSizeKb = Math.round(pagesCount * 1.8 + synthCount * 3.5 + importsCount * 0.5);

  return {
    totalWebPages: pagesCount,
    totalAiSyntheses: synthCount,
    totalBrowserImports: importsCount,
    estimatedSizeKb
  };
}

export async function recordSearchQuery(query: string, scope = 'all'): Promise<void> {
  const clean = query.trim();
  const queryKey = clean.toLowerCase().replace(/\s+/g, ' ');
  if (!queryKey || queryKey.length < 2) return;
  try {
    const db = await openWebArchiveDB();
    const tx = db.transaction('search_stats', 'readwrite');
    const store = tx.objectStore('search_stats');
    const existing = await new Promise<SearchFrequencyStat | undefined>((resolve) => {
      const req = store.get(queryKey);
      req.onsuccess = () => resolve(req.result as SearchFrequencyStat | undefined);
      req.onerror = () => resolve(undefined);
    });
    store.put({
      queryKey,
      query: existing?.query || clean,
      hitCount: (existing?.hitCount || 0) + 1,
      lastSearchedAt: Date.now(),
      lastScope: scope
    });
  } catch {}
}

export async function getTopSearchedQueries(limit = 12): Promise<SearchFrequencyStat[]> {
  try {
    const db = await openWebArchiveDB();
    const tx = db.transaction('search_stats', 'readonly');
    const req = tx.objectStore('search_stats').getAll();
    const all = await new Promise<SearchFrequencyStat[]>((resolve) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
    return all
      .sort((a, b) => b.hitCount - a.hitCount || b.lastSearchedAt - a.lastSearchedAt)
      .slice(0, limit);
  } catch {
    return [];
  }
}

export async function saveFullSearchBundle(params: {
  query: string;
  scope?: string;
  aiAnalysis?: string;
  model?: string;
  searchResults?: Array<{
    title: string;
    url: string;
    snippet?: string;
    domain?: string;
    sourceProvider?: string;
    sourceCategory?: string;
    publicationDate?: string;
  }>;
}): Promise<void> {
  const cleanQuery = params.query.trim();
  if (!cleanQuery) return;
  await recordSearchQuery(cleanQuery, params.scope || 'all');

  const now = Date.now();
  const rows = (params.searchResults || []).slice(0, 30);
  if (rows.length > 0) {
    const pages: ArchivedWebPage[] = rows
      .filter((r) => r && r.url && r.title)
      .map((r) => {
        let domain = r.domain || 'web.source';
        try {
          domain = new URL(r.url).hostname.replace(/^www\./, '');
        } catch {}
        return {
          id: `live_${Math.abs(hashString(r.url))}`,
          query: cleanQuery,
          title: r.title,
          url: r.url,
          domain,
          snippet: r.snippet || '',
          source: domain.includes('who.int')
            ? 'who'
            : domain.includes('pubmed') || domain.includes('pmc')
              ? 'pubmed'
              : r.sourceCategory === 'academic'
                ? 'scholar'
                : 'google',
          category: r.sourceCategory === 'clinical' ? 'guidelines' : 'general',
          publicationDate: r.publicationDate || new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          authorsOrOrganization: r.sourceProvider || domain,
          timestamp: now
        };
      });
    await saveBatchWebPages(pages);
  }

  if (params.aiAnalysis && params.aiAnalysis.trim().length > 20) {
    await saveAiSynthesis({
      query: cleanQuery,
      aiAnalysis: params.aiAnalysis,
      searchQueries: [cleanQuery],
      searchResults: rows.slice(0, 15).map((r) => ({
        title: r.title,
        url: r.url,
        snippet: r.snippet || '',
        domain: r.domain || 'web.source'
      })),
      model: params.model || 'google-search-live',
      timestamp: now
    });
  }
}

/**
 * Clears the offline archive if requested
 */
export async function clearWebArchive(): Promise<void> {
  try {
    const db = await openWebArchiveDB();
    const stores = ['web_pages', 'ai_syntheses', 'browser_imports'];
    if (db.objectStoreNames.contains('search_stats')) stores.push('search_stats');
    const tx = db.transaction(stores, 'readwrite');
    for (const s of stores) tx.objectStore(s).clear();
    return new Promise((resolve) => {
      tx.oncomplete = () => resolve();
    });
  } catch {
    // clear localStorage keys
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('doc_web_arch_') || k.startsWith('doc_ai_synth_'))) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) localStorage.removeItem(k);
  }
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return hash;
}
