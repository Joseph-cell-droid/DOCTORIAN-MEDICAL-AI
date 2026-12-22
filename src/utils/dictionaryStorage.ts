/**
 * Persistent Offline Multilingual Dictionary Storage (IndexedDB)
 * Stores downloadable language packs and cached live lookups inside the browser
 * so words, meanings, examples, and translations work cleanly both online and offline.
 */

export interface DictionaryPackMeta {
  code: string;
  name: string;
  nativeName: string;
  region: string;
  estimatedWords: number;
  description: string;
  installed?: boolean;
  wordCount?: number;
  downloadedAt?: string;
}

export interface DictionaryEntryRecord {
  id: string;
  lang: string;
  word: string;
  wordLower: string;
  phonetic?: string;
  partOfSpeech: string;
  definition: string;
  englishMeaning?: string;
  example?: string;
  synonyms?: string[];
  translations?: Record<string, string>;
  category?: string;
  source?: string;
  updatedAt: number;
}

export interface DictionaryLookupResult {
  word: string;
  lang: string;
  phonetic: string;
  audioUrl?: string;
  meanings: Array<{
    partOfSpeech: string;
    definitions: Array<{ definition: string; example?: string }>;
    synonyms?: string[];
  }>;
  translations: Record<string, string>;
  source: string;
  offlineReady: boolean;
  cached?: boolean;
}

const DB_NAME = 'Doctorian_Dictionary_DB';
const DB_VERSION = 1;

let dictDbPromise: Promise<IDBDatabase> | null = null;

export const DEFAULT_DICTIONARY_PACKS: DictionaryPackMeta[] = [
  { code: 'en', name: 'English', nativeName: 'English', region: 'Global', estimatedWords: 120, description: 'Definitions, phonetics, synonyms, academic, daily work, tech, and health terms.' },
  { code: 'lg', name: 'Luganda', nativeName: 'Oluganda', region: 'Uganda', estimatedWords: 75, description: 'Everyday expressions, education, workplace, travel, and health vocabulary with English meanings.' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', region: 'East Africa', estimatedWords: 80, description: 'Core Swahili definitions, grammar notes, daily work, and clinical vocabulary.' },
  { code: 'fr', name: 'French', nativeName: 'Français', region: 'Global / Africa', estimatedWords: 70, description: 'Essential French dictionary with English glosses, usage examples, and academic terms.' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', region: 'Global', estimatedWords: 70, description: 'Core Spanish definitions, everyday idioms, business, science, and healthcare terms.' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', region: 'Global / MENA', estimatedWords: 65, description: 'Modern Standard Arabic terms with transliteration, English meanings, and examples.' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', region: 'Global', estimatedWords: 60, description: 'Core Portuguese lexicon covering daily communication, education, and work.' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', region: 'Europe', estimatedWords: 60, description: 'Core German vocabulary with articles, English translations, and science terms.' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', region: 'South Asia', estimatedWords: 60, description: 'Essential Hindi words with transliteration, English definitions, and usage.' },
  { code: 'zh', name: 'Chinese (Mandarin)', nativeName: '中文', region: 'East Asia', estimatedWords: 60, description: 'Common Mandarin words with pinyin, English meanings, and example phrases.' },
  { code: 'nyn', name: 'Runyankole', nativeName: 'Orunyankore', region: 'Western Uganda', estimatedWords: 50, description: 'Essential Runyankole phrases, family, community, school, and healthcare vocabulary.' },
  { code: 'ach', name: 'Acholi', nativeName: 'Leb Acoli', region: 'Northern Uganda', estimatedWords: 50, description: 'Everyday Acholi greetings, community, education, and clinical terms.' },
  { code: 'lgg', name: 'Lugbara', nativeName: 'Lugbarati', region: 'West Nile, Uganda', estimatedWords: 50, description: 'Essential Lugbara words for daily conversation, education, and clinic visits.' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', region: 'East Asia', estimatedWords: 55, description: 'Core Japanese words with romaji, English translations, and usage examples.' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', region: 'Eurasia', estimatedWords: 55, description: 'Essential Russian vocabulary with transliteration and English meanings.' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', region: 'Europe', estimatedWords: 55, description: 'Core Italian dictionary for daily use, travel, education, and work.' }
];

// Built-in core offline seed entries so dictionary lookup works instantly before any download
const BUILTIN_CORE_ENTRIES: Array<Omit<DictionaryEntryRecord, 'id' | 'wordLower' | 'updatedAt'>> = [
  { lang: 'en', word: 'research', phonetic: '/rɪˈsɜːrtʃ/', partOfSpeech: 'noun', definition: 'Systematic investigation into and study of materials and sources in order to establish facts and reach new conclusions.', englishMeaning: 'research', example: 'Her research on solar microgrids transformed rural clinics.', synonyms: ['study', 'investigation', 'inquiry', 'analysis'], translations: { lg: 'okunoonyereza', sw: 'utafiti', fr: 'recherche', es: 'investigación', ar: 'بحث' }, category: 'education', source: 'Core Offline Lexicon' },
  { lang: 'en', word: 'education', phonetic: '/ˌedʒʊˈkeɪʃən/', partOfSpeech: 'noun', definition: 'The process of receiving or giving systematic instruction, especially at a school, college, or university.', englishMeaning: 'education', example: 'Accessible education drives long-term community growth.', synonyms: ['learning', 'schooling', 'instruction', 'training'], translations: { lg: 'ebyenjigiriza', sw: 'elimu', fr: 'éducation', es: 'educación', ar: 'تعليم' }, category: 'education', source: 'Core Offline Lexicon' },
  { lang: 'en', word: 'health', phonetic: '/helθ/', partOfSpeech: 'noun', definition: 'The state of being free from illness or injury; complete physical, mental, and social well-being.', englishMeaning: 'health', example: 'Clean water and nutrition are essential for public health.', synonyms: ['well-being', 'fitness', 'vitality', 'wellness'], translations: { lg: 'obulamu', sw: 'afya', fr: 'santé', es: 'salud', ar: 'صحة' }, category: 'health', source: 'Core Offline Lexicon' },
  { lang: 'en', word: 'algorithm', phonetic: '/ˈælɡərɪðəm/', partOfSpeech: 'noun', definition: 'A finite sequence of step-by-step instructions used to solve a class of problems or perform a computation.', englishMeaning: 'algorithm', example: 'The ranking algorithm sorts results by accuracy and freshness.', synonyms: ['procedure', 'formula', 'routine', 'method'], translations: { lg: 'enkola y’okubala', sw: 'kanuni ya kompyuta', fr: 'algorithme', es: 'algoritmo', ar: 'خوارزمية' }, category: 'tech', source: 'Core Offline Lexicon' },
  { lang: 'en', word: 'strategy', phonetic: '/ˈstrætədʒi/', partOfSpeech: 'noun', definition: 'A plan of action designed to achieve a long-term or overall goal.', englishMeaning: 'strategy', example: 'Our quarterly strategy focuses on faster service delivery.', synonyms: ['plan', 'approach', 'roadmap', 'blueprint'], translations: { lg: 'enteekateeka', sw: 'mkakati', fr: 'stratégie', es: 'estrategia', ar: 'استراتيجية' }, category: 'work', source: 'Core Offline Lexicon' },
  { lang: 'en', word: 'resilience', phonetic: '/rɪˈzɪljəns/', partOfSpeech: 'noun', definition: 'The capacity to withstand or recover quickly from difficulties and adapt to change.', englishMeaning: 'resilience', example: 'Offline caching gives the platform strong network resilience.', synonyms: ['toughness', 'adaptability', 'endurance', 'flexibility'], translations: { lg: 'obugumiikiriza', sw: 'ustahimilivu', fr: 'résilience', es: 'resiliencia', ar: 'مرونة' }, category: 'daily', source: 'Core Offline Lexicon' },
  { lang: 'lg', word: 'gyebale ko', phonetic: '/dʒe-ba-le ko/', partOfSpeech: 'phrase', definition: 'A polite Luganda greeting meaning "well done" or "thank you for your work".', englishMeaning: 'well done / hello', example: 'Gyebale ko ssebo, mulimu mulungi.', synonyms: ['webale', 'oli otya'], category: 'daily', source: 'Core Offline Lexicon' },
  { lang: 'lg', word: 'eddwaliro', phonetic: '/e-ddwa-li-ro/', partOfSpeech: 'noun', definition: 'Hospital or medical clinic where patients receive care.', englishMeaning: 'hospital', example: 'Twagenda ku ddwaliro e Mulago.', synonyms: ['ekifo ky’abasawo'], category: 'health', source: 'Core Offline Lexicon' },
  { lang: 'lg', word: 'okunoonyereza', phonetic: '/o-ku-noo-nye-re-za/', partOfSpeech: 'noun', definition: 'Research, investigation, or careful search for knowledge.', englishMeaning: 'research', example: 'Okunoonyereza kuno kwanguwa.', synonyms: ['okusoma'], category: 'education', source: 'Core Offline Lexicon' },
  { lang: 'lg', word: 'omulimu', phonetic: '/o-mu-li-mu/', partOfSpeech: 'noun', definition: 'Work, job, duty, or assigned task.', englishMeaning: 'work / job', example: 'Nkoze omulimu gwange leero.', synonyms: ['emirimu'], category: 'work', source: 'Core Offline Lexicon' },
  { lang: 'sw', word: 'habari', phonetic: '/ha-ba-ri/', partOfSpeech: 'noun', definition: 'News, information, or common greeting asking how things are.', englishMeaning: 'news / hello', example: 'Habari za asubuhi?', synonyms: ['taarifa', 'salama'], category: 'daily', source: 'Core Offline Lexicon' },
  { lang: 'sw', word: 'utafiti', phonetic: '/u-ta-fi-ti/', partOfSpeech: 'noun', definition: 'Research or scientific investigation.', englishMeaning: 'research', example: 'Utafiti wa kisayansi unahitaji ushahidi.', synonyms: ['uchunguzi'], category: 'education', source: 'Core Offline Lexicon' },
  { lang: 'sw', word: 'hospitali', phonetic: '/hos-pi-ta-li/', partOfSpeech: 'noun', definition: 'Hospital or healthcare center.', englishMeaning: 'hospital', example: 'Daktari yuko hospitali.', synonyms: ['zahanati', 'kliniki'], category: 'health', source: 'Core Offline Lexicon' },
  { lang: 'sw', word: 'kazi', phonetic: '/ka-zi/', partOfSpeech: 'noun', definition: 'Work, employment, or daily task.', englishMeaning: 'work', example: 'Tunafanya kazi kwa bidii.', synonyms: ['shughuli', 'ajira'], category: 'work', source: 'Core Offline Lexicon' },
  { lang: 'fr', word: 'recherche', phonetic: '/ʁə.ʃɛʁʃ/', partOfSpeech: 'noun', definition: 'Systematic research, inquiry, or search.', englishMeaning: 'research / search', example: 'La recherche scientifique progresse vite.', synonyms: ['étude', 'enquête'], category: 'education', source: 'Core Offline Lexicon' },
  { lang: 'fr', word: 'santé', phonetic: '/sɑ̃.te/', partOfSpeech: 'noun', definition: 'Health and physical or mental well-being.', englishMeaning: 'health', example: 'Prenez soin de votre santé.', synonyms: ['bien-être'], category: 'health', source: 'Core Offline Lexicon' },
  { lang: 'es', word: 'investigación', phonetic: '/im.bes.ti.ɣaˈsjon/', partOfSpeech: 'noun', definition: 'Investigation, study, or academic research.', englishMeaning: 'research', example: 'La investigación médica salva vidas.', synonyms: ['estudio', 'indagación'], category: 'education', source: 'Core Offline Lexicon' },
  { lang: 'es', word: 'salud', phonetic: '/saˈluð/', partOfSpeech: 'noun', definition: 'Health or well-being.', englishMeaning: 'health', example: 'La salud pública es una prioridad.', synonyms: ['bienestar'], category: 'health', source: 'Core Offline Lexicon' },
  { lang: 'ar', word: 'صحة', phonetic: 'sihha', partOfSpeech: 'noun', definition: 'Health, soundness, and well-being.', englishMeaning: 'health', example: 'الصحة تاج على رؤوس الأصحاء.', synonyms: ['عافية'], category: 'health', source: 'Core Offline Lexicon' },
  { lang: 'ar', word: 'بحث', phonetic: 'bahth', partOfSpeech: 'noun', definition: 'Search, inquiry, or research study.', englishMeaning: 'research / search', example: 'هذا بحث علمي دقيق.', synonyms: ['دراسة'], category: 'education', source: 'Core Offline Lexicon' },
  { lang: 'nyn', word: 'agandi', phonetic: '/a-ga-ndi/', partOfSpeech: 'phrase', definition: 'Common Runyankole greeting meaning "how are you?" / "what is the news?"', englishMeaning: 'how are you', example: 'Agandi sebo? Nibyegye.', synonyms: ['oraire ota'], category: 'daily', source: 'Core Offline Lexicon' },
  { lang: 'ach', word: 'apwoyo', phonetic: '/a-pwo-yo/', partOfSpeech: 'verb', definition: 'Thank you / I am grateful in Acholi.', englishMeaning: 'thank you', example: 'Apwoyo matek pi konyi.', synonyms: ['apwoyo matek'], category: 'daily', source: 'Core Offline Lexicon' },
  { lang: 'lgg', word: 'awa’di fo', phonetic: '/a-wa-di fo/', partOfSpeech: 'phrase', definition: 'Thank you very much in Lugbara.', englishMeaning: 'thank you', example: 'Awa’di fo edri ma.', synonyms: ['awadifo'], category: 'daily', source: 'Core Offline Lexicon' }
];

function openDictDB(): Promise<IDBDatabase> {
  if (dictDbPromise) return dictDbPromise;
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  dictDbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('packs')) {
        db.createObjectStore('packs', { keyPath: 'code' });
      }
      if (!db.objectStoreNames.contains('entries')) {
        const store = db.createObjectStore('entries', { keyPath: 'id' });
        store.createIndex('lang', 'lang', { unique: false });
        store.createIndex('wordLower', 'wordLower', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dictDbPromise = null;
      reject(req.error);
    };
  });
  return dictDbPromise;
}

export async function saveDictionaryEntries(entries: DictionaryEntryRecord[]): Promise<number> {
  if (!entries.length) return 0;
  try {
    const db = await openDictDB();
    const tx = db.transaction('entries', 'readwrite');
    const store = tx.objectStore('entries');
    for (const entry of entries) {
      store.put(entry);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return entries.length;
  } catch {
    return 0;
  }
}

export async function saveLookupResultToOfflineDictionary(res: DictionaryLookupResult): Promise<void> {
  if (!res?.word || !res.meanings?.length) return;
  const firstMeaning = res.meanings[0];
  const firstDef = firstMeaning?.definitions?.[0];
  if (!firstDef?.definition) return;
  const record: DictionaryEntryRecord = {
    id: `${res.lang || 'en'}::${res.word.toLowerCase().trim()}`,
    lang: res.lang || 'en',
    word: res.word.trim(),
    wordLower: res.word.toLowerCase().trim(),
    phonetic: res.phonetic || '',
    partOfSpeech: firstMeaning.partOfSpeech || 'word',
    definition: firstDef.definition,
    englishMeaning: res.translations?.en || (res.lang === 'en' ? res.word : ''),
    example: firstDef.example || '',
    synonyms: firstMeaning.synonyms || [],
    translations: res.translations || {},
    source: res.source || 'Cached Lookup',
    updatedAt: Date.now()
  };
  await saveDictionaryEntries([record]);
}

export async function installLanguagePackData(
  pack: DictionaryPackMeta,
  entries: Array<{
    word: string;
    phonetic?: string;
    partOfSpeech: string;
    definition: string;
    englishMeaning?: string;
    example?: string;
    synonyms?: string[];
    category?: string;
  }>
): Promise<number> {
  const now = Date.now();
  const records: DictionaryEntryRecord[] = entries
    .filter((e) => e && e.word && (e.definition || e.englishMeaning))
    .map((e) => ({
      id: `${pack.code}::${e.word.toLowerCase().trim()}`,
      lang: pack.code,
      word: e.word.trim(),
      wordLower: e.word.toLowerCase().trim(),
      phonetic: e.phonetic || '',
      partOfSpeech: e.partOfSpeech || 'word',
      definition: e.definition || e.englishMeaning || '',
      englishMeaning: e.englishMeaning || '',
      example: e.example || '',
      synonyms: e.synonyms || [],
      category: e.category || 'daily',
      source: `${pack.name} Offline Pack`,
      updatedAt: now
    }));

  // Always include builtin entries for that language too
  const coreMatches = BUILTIN_CORE_ENTRIES.filter((b) => b.lang === pack.code);
  for (const c of coreMatches) {
    const id = `${c.lang}::${c.word.toLowerCase().trim()}`;
    if (!records.some((r) => r.id === id)) {
      records.push({ ...c, id, wordLower: c.word.toLowerCase().trim(), updatedAt: now });
    }
  }

  await saveDictionaryEntries(records);
  try {
    const db = await openDictDB();
    const tx = db.transaction('packs', 'readwrite');
    tx.objectStore('packs').put({
      ...pack,
      installed: true,
      wordCount: records.length,
      downloadedAt: new Date().toISOString()
    });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
  return records.length;
}

export async function removeLanguagePack(langCode: string): Promise<void> {
  try {
    const db = await openDictDB();
    const tx = db.transaction(['packs', 'entries'], 'readwrite');
    tx.objectStore('packs').delete(langCode);
    const entryStore = tx.objectStore('entries');
    const allReq = entryStore.getAll();
    await new Promise<void>((resolve) => {
      allReq.onsuccess = () => {
        const rows = (allReq.result || []) as DictionaryEntryRecord[];
        for (const r of rows) {
          if (r.lang === langCode) entryStore.delete(r.id);
        }
        resolve();
      };
      allReq.onerror = () => resolve();
    });
  } catch {}
}

export async function getInstalledLanguagePacks(): Promise<DictionaryPackMeta[]> {
  try {
    const db = await openDictDB();
    const tx = db.transaction('packs', 'readonly');
    const req = tx.objectStore('packs').getAll();
    const rows = await new Promise<DictionaryPackMeta[]>((resolve) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
    return rows;
  } catch {
    return [];
  }
}

export async function searchOfflineDictionaries(
  query: string,
  langFilter = 'all',
  limit = 20
): Promise<DictionaryEntryRecord[]> {
  const cleanQ = query.toLowerCase().trim();
  let dbEntries: DictionaryEntryRecord[] = [];
  try {
    const db = await openDictDB();
    const tx = db.transaction('entries', 'readonly');
    const req = tx.objectStore('entries').getAll();
    dbEntries = await new Promise<DictionaryEntryRecord[]>((resolve) => {
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch {}

  const mergedMap = new Map<string, DictionaryEntryRecord>();
  for (const b of BUILTIN_CORE_ENTRIES) {
    const id = `${b.lang}::${b.word.toLowerCase().trim()}`;
    mergedMap.set(id, { ...b, id, wordLower: b.word.toLowerCase().trim(), updatedAt: 0 });
  }
  for (const e of dbEntries) {
    mergedMap.set(e.id, e);
  }

  const pool = Array.from(mergedMap.values()).filter((e) => langFilter === 'all' || e.lang === langFilter);
  if (!cleanQ) return pool.slice(0, limit);

  return pool
    .map((entry) => {
      let score = 0;
      const w = entry.wordLower;
      const d = (entry.definition || '').toLowerCase();
      const eng = (entry.englishMeaning || '').toLowerCase();
      if (w === cleanQ || eng === cleanQ) score += 100;
      else if (w.startsWith(cleanQ) || eng.startsWith(cleanQ)) score += 60;
      else if (w.includes(cleanQ) || eng.includes(cleanQ)) score += 40;
      if (d.includes(cleanQ)) score += 20;
      if ((entry.synonyms || []).some((s) => s.toLowerCase().includes(cleanQ))) score += 25;
      if (entry.translations) {
        for (const tv of Object.values(entry.translations)) {
          if (tv.toLowerCase().includes(cleanQ)) score += 30;
        }
      }
      return { entry, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.entry);
}

export async function getDictionaryStats(): Promise<{
  installedPacksCount: number;
  totalEntries: number;
  estimatedSizeKb: number;
}> {
  try {
    const db = await openDictDB();
    const installedPacksCount = await new Promise<number>((res) => {
      const req = db.transaction('packs', 'readonly').objectStore('packs').count();
      req.onsuccess = () => res(req.result || 0);
      req.onerror = () => res(0);
    });
    const storedEntries = await new Promise<number>((res) => {
      const req = db.transaction('entries', 'readonly').objectStore('entries').count();
      req.onsuccess = () => res(req.result || 0);
      req.onerror = () => res(0);
    });
    const totalEntries = Math.max(BUILTIN_CORE_ENTRIES.length, storedEntries);
    return {
      installedPacksCount,
      totalEntries,
      estimatedSizeKb: Math.round(totalEntries * 0.65)
    };
  } catch {
    return {
      installedPacksCount: 0,
      totalEntries: BUILTIN_CORE_ENTRIES.length,
      estimatedSizeKb: Math.round(BUILTIN_CORE_ENTRIES.length * 0.65)
    };
  }
}

export function detectDictionaryIntent(query: string): { isDictionary: boolean; term: string; targetLang?: string } {
  const clean = query.trim();
  const defMatch = clean.match(/^(?:define|definition of|meaning of|what does|what is the meaning of|dictionary:?|dict:?)\s+["']?(.+?)["']?\s*(?:mean)?\??$/i);
  if (defMatch && defMatch[1]) {
    return { isDictionary: true, term: defMatch[1].trim() };
  }
  const transMatch = clean.match(/^translate\s+["']?(.+?)["']?\s+(?:to|into)\s+(luganda|swahili|french|spanish|arabic|portuguese|german|hindi|chinese|runyankole|acholi|lugbara|japanese|russian|italian|english)$/i);
  if (transMatch && transMatch[1]) {
    const map: Record<string, string> = {
      luganda: 'lg', swahili: 'sw', french: 'fr', spanish: 'es', arabic: 'ar',
      portuguese: 'pt', german: 'de', hindi: 'hi', chinese: 'zh', runyankole: 'nyn',
      acholi: 'ach', lugbara: 'lgg', japanese: 'ja', russian: 'ru', italian: 'it', english: 'en'
    };
    return { isDictionary: true, term: transMatch[1].trim(), targetLang: map[transMatch[2].toLowerCase()] };
  }
  // Single clean dictionary word without URL or math operators
  if (/^[a-zA-Z'-]{3,28}$/.test(clean) && !/^(who|what|where|when|why|how|news|today)$/i.test(clean)) {
    return { isDictionary: true, term: clean };
  }
  return { isDictionary: false, term: '' };
}
