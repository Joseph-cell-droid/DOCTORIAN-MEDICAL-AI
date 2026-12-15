import { api } from '../api';
import { runClinicalSafeTranslation, extractClinicalSafetyTokens } from './marianMT';
import { normalizeLanguageCode, translate, type LanguageCode } from './translations';

export type MarathonTranslationMode =
  | 'instant'
  | 'marathon_document'
  | 'clinical_breakdown'
  | 'patient_handout'
  | 'cultural_adapt';

export interface MarathonSafetyAlert {
  level: 'urgent' | 'warning' | 'info';
  message: string;
}

export interface MarathonTranslationResult {
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  mode: MarathonTranslationMode;
  provider: string;
  durationMs: number;
  chunkCount: number;
  cacheHits: number;
  offlineFallbackUsed: boolean;
  backTranslation: string;
  plainLanguageExplanation: string;
  patientActionSteps: string[];
  clinicalSafetyAlerts: MarathonSafetyAlert[];
  culturalNote: string;
  preservedTokens: string[];
}

export interface MarathonProgressUpdate {
  doneChunks: number;
  totalChunks: number;
  percent: number;
  partialText: string;
  cacheHits: number;
  stageLabel: string;
}

const TM_STORAGE_KEY = 'doctorian_marathon_tm_v2';
const MAX_TM_ENTRIES = 600;

interface TmEntry {
  t: string; // translated text
  p: string; // provider
  ts: number; // timestamp
}

let memoryTmCache: Record<string, TmEntry> | null = null;

function loadTmCache(): Record<string, TmEntry> {
  if (memoryTmCache) return memoryTmCache;
  if (typeof window === 'undefined') {
    memoryTmCache = {};
    return memoryTmCache;
  }
  try {
    const raw = localStorage.getItem(TM_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        memoryTmCache = parsed;
        return memoryTmCache!;
      }
    }
  } catch {
    // ignore corrupt cache
  }
  memoryTmCache = {};
  return memoryTmCache;
}

function saveTmCache(cache: Record<string, TmEntry>): void {
  if (typeof window === 'undefined') return;
  try {
    const keys = Object.keys(cache);
    if (keys.length > MAX_TM_ENTRIES) {
      keys
        .sort((a, b) => (cache[a]?.ts || 0) - (cache[b]?.ts || 0))
        .slice(0, keys.length - MAX_TM_ENTRIES)
        .forEach((oldKey) => {
          delete cache[oldKey];
        });
    }
    localStorage.setItem(TM_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // ignore quota limits
  }
}

export function getTranslationMemoryStats(): { entries: number; languagesCovered: number } {
  const cache = loadTmCache();
  const keys = Object.keys(cache);
  const langs = new Set<string>();
  for (const k of keys) {
    const arrowIdx = k.indexOf('->');
    const sepIdx = k.indexOf(':::');
    if (arrowIdx !== -1 && sepIdx > arrowIdx) {
      langs.add(k.slice(arrowIdx + 2, sepIdx));
    }
  }
  return { entries: keys.length, languagesCovered: langs.size };
}

export function lookupMarathonCache(sourceLang: string, targetLang: string, chunk: string): TmEntry | null {
  const key = `${normalizeLanguageCode(sourceLang)}->${normalizeLanguageCode(targetLang)}:::${chunk.trim()}`;
  const cache = loadTmCache();
  return cache[key] || null;
}

export function storeMarathonCache(sourceLang: string, targetLang: string, chunk: string, translated: string, provider: string): void {
  const cleanSrc = chunk.trim();
  const cleanDst = translated.trim();
  if (!cleanSrc || !cleanDst) return;
  const key = `${normalizeLanguageCode(sourceLang)}->${normalizeLanguageCode(targetLang)}:::${cleanSrc}`;
  const cache = loadTmCache();
  cache[key] = { t: cleanDst, p: provider, ts: Date.now() };
  saveTmCache(cache);
}

/**
 * Splits long documents / transcripts cleanly at paragraph and sentence boundaries
 * while preserving original spacing/newlines and avoiding mid-sentence corruption.
 */
export function smartChunkTextForMarathon(input: string, maxChunkChars: number = 420): Array<{ text: string; trailingSeparator: string }> {
  const normalized = input.replace(/\r\n/g, '\n');
  const paragraphs = normalized.split(/(\n+)/);
  const chunks: Array<{ text: string; trailingSeparator: string }> = [];

  for (let i = 0; i < paragraphs.length; i += 2) {
    const para = (paragraphs[i] || '').trim();
    const trailingParaSep = paragraphs[i + 1] || '';
    if (!para) {
      if (chunks.length > 0 && trailingParaSep) {
        chunks[chunks.length - 1].trailingSeparator += trailingParaSep;
      }
      continue;
    }

    if (para.length <= maxChunkChars) {
      chunks.push({ text: para, trailingSeparator: trailingParaSep || (i + 2 < paragraphs.length ? '\n' : '') });
      continue;
    }

    // Split long paragraph cleanly along sentence boundaries
    const sentences = para.match(/[^.!?]+(?:[.!?]+|$)/g) || [para];
    let buffer = '';
    for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
      const sentence = sentences[sIdx].trim();
      if (!sentence) continue;
      if (buffer && (buffer.length + 1 + sentence.length) > maxChunkChars) {
        chunks.push({ text: buffer, trailingSeparator: ' ' });
        buffer = sentence;
      } else {
        buffer = buffer ? `${buffer} ${sentence}` : sentence;
      }
    }
    if (buffer) {
      chunks.push({ text: buffer, trailingSeparator: trailingParaSep || (i + 2 < paragraphs.length ? '\n' : '') });
    }
  }

  return chunks;
}

/**
 * Deterministic local offline clinical analyzer so red flags, dosages, action steps,
 * and plain-language guidance work 100% offline even without network access.
 */
export function analyzeClinicalTranslationOffline(
  sourceText: string,
  translatedText: string,
  targetLang: string
): {
  preservedTokens: string[];
  clinicalSafetyAlerts: MarathonSafetyAlert[];
  patientActionSteps: string[];
  plainLanguageExplanation: string;
  culturalNote: string;
} {
  const preservedTokens = extractClinicalSafetyTokens(sourceText);
  const lower = sourceText.toLowerCase();
  const canonTarget = normalizeLanguageCode(targetLang);

  const alerts: MarathonSafetyAlert[] = [];
  if (/\b(chest pain|difficulty breathing|shortness of breath|seizure|unconscious|bleeding|severe fever|emergency|stat|immediately)\b/i.test(lower)) {
    alerts.push({
      level: 'urgent',
      message: 'Emergency symptom detected — seek immediate clinical care or tap SOS if symptoms worsen.'
    });
  }
  if (preservedTokens.length > 0) {
    alerts.push({
      level: 'warning',
      message: `Dosage & vital precision locked (${preservedTokens.join(', ')}). Confirm units strictly before taking medicine.`
    });
  }
  if (/\b(pregnant|pregnancy|child|infant|baby|pediatric|allergy|allergic)\b/i.test(lower)) {
    alerts.push({
      level: 'info',
      message: 'Special patient group (maternal, pediatric, or allergy) — confirm with a licensed clinician.'
    });
  }

  const steps: string[] = [];
  if (/\b(water|drink|fluid|hydrat|ors)\b/i.test(lower)) {
    steps.push(translate('Drink clean boiled water regularly.', canonTarget));
  }
  if (/\b(tablet|capsule|dose|take|twice|daily|day|morning|night|after eating|food)\b/i.test(lower)) {
    steps.push(translate('Take your medication on schedule after meals as directed.', canonTarget));
  }
  if (/\b(test|malaria|lab|doctor|clinic|hospital|fever)\b/i.test(lower)) {
    steps.push(translate('Visit a clinician or lab if fever persists after 24–48 hours.', canonTarget));
  }
  if (steps.length === 0) {
    steps.push(translatedText.split(/[.!?]/)[0]?.trim() || translatedText);
  }

  const culturalMap: Partial<Record<LanguageCode, string>> = {
    Luganda: 'In Luganda clinical care, polite opening ("Oli otya" / "Ssebo" or "Nnyabo") builds patient trust before giving instructions.',
    'Runyankole-Rukiga': 'Use respectful Runyankole greeting ("Agandi" / "Oraire ota") and clear timing cues like morning/evening.',
    'Acholi-Luo': 'In Acholi/Luo consultations, pairing dosage numbers with meal times (odiko / otyeno) improves adherence.',
    Iteso: 'In Ateso community guidance, emphasize clean drinking water and exact meal-based timing.',
    Lugbara: 'In Lugbara outreach, pair short direct sentences with concrete symptom checks.',
    Swahili: 'Kiswahili phrases remain clear across East Africa when numeric dosages stay intact beside simple time cues.'
  };

  const plainExplanation =
    canonTarget === 'Luganda'
      ? `Mu bufunze: ${translatedText}`
      : canonTarget === 'Swahili'
      ? `Kwa ufupi: ${translatedText}`
      : translatedText;

  return {
    preservedTokens,
    clinicalSafetyAlerts: alerts,
    patientActionSteps: steps,
    plainLanguageExplanation: plainExplanation,
    culturalNote:
      culturalMap[canonTarget] ||
      `Adapted for ${targetLang} clarity while keeping clinical units (${preservedTokens.join(', ') || 'all metrics'}) exact.`
  };
}

function isForcedOfflineMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return !navigator.onLine || localStorage.getItem('medical_forced_offline') === 'true';
  } catch {
    return false;
  }
}

async function translateChunkLocallyOffline(chunk: string, targetLang: string): Promise<string> {
  const canon = normalizeLanguageCode(targetLang);
  const safeRes = await runClinicalSafeTranslation(chunk, canon);
  if (safeRes.translatedText && safeRes.translatedText.trim() && safeRes.translatedText !== chunk) {
    return safeRes.translatedText;
  }
  const syncFallback = translate(chunk, canon);
  return syncFallback || chunk;
}

/**
 * High-Tech Marathon Translation Pipeline:
 * 1. Smart paragraph & sentence chunking (zero mid-sentence splits).
 * 2. Instant 0ms local Translation Memory hits per chunk.
 * 3. Parallel batched cloud translation via Sunbird AI API v2 + Gemini neural fallback.
 * 4. Seamless zero-downtime offline neural/lexicon fallback with preserved medical dosages.
 * 5. Optional clinical guidance, patient care handout, action steps, and back-translation verification.
 */
export async function runMarathonTranslation(
  sourceText: string,
  targetLang: string,
  sourceLang: string = 'English',
  options?: {
    mode?: MarathonTranslationMode;
    onProgress?: (update: MarathonProgressUpdate) => void;
    signal?: AbortSignal;
    includeBackTranslation?: boolean;
  }
): Promise<MarathonTranslationResult> {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const cleanInput = sourceText.trim();
  const mode: MarathonTranslationMode = options?.mode || 'marathon_document';

  if (!cleanInput) {
    return {
      sourceText: '',
      translatedText: '',
      sourceLang,
      targetLang,
      mode,
      provider: 'Ready',
      durationMs: 0,
      chunkCount: 0,
      cacheHits: 0,
      offlineFallbackUsed: false,
      backTranslation: '',
      plainLanguageExplanation: '',
      patientActionSteps: [],
      clinicalSafetyAlerts: [],
      culturalNote: '',
      preservedTokens: []
    };
  }

  const chunkItems = smartChunkTextForMarathon(cleanInput, 420);
  const totalChunks = chunkItems.length;
  const resolvedByIndex: string[] = Array(totalChunks).fill('');
  const pendingChunksMap = new Map<string, number[]>();
  let cacheHits = 0;
  let providerLabel = 'Sunbird AI Cache (0ms)';
  let offlineFallbackUsed = false;

  const emitProgress = (doneChunks: number, stageLabel: string) => {
    const partial = chunkItems
      .map((item, idx) => (resolvedByIndex[idx] || item.text) + item.trailingSeparator)
      .join('')
      .trim();
    options?.onProgress?.({
      doneChunks,
      totalChunks,
      percent: totalChunks === 0 ? 100 : Math.min(100, Math.round((doneChunks / totalChunks) * 100)),
      partialText: partial,
      cacheHits,
      stageLabel
    });
  };

  // Phase 1: Instant 0ms Translation Memory Lookup
  chunkItems.forEach((item, idx) => {
    const cached = lookupMarathonCache(sourceLang, targetLang, item.text);
    if (cached) {
      resolvedByIndex[idx] = cached.t;
      cacheHits++;
      providerLabel = `${cached.p} (Cached)`;
    } else {
      const indices = pendingChunksMap.get(item.text) || [];
      indices.push(idx);
      pendingChunksMap.set(item.text, indices);
    }
  });

  emitProgress(cacheHits, cacheHits === totalChunks ? 'Loaded instantaneously from Translation Memory' : 'Checking cloud neural translation...');

  const missingUnique = Array.from(pendingChunksMap.keys());
  let doneCount = cacheHits;

  // Phase 2: Batched Cloud Marathon Pipeline (up to 12 chunks per request)
  if (missingUnique.length > 0 && !isForcedOfflineMode()) {
    const batchSize = 12;
    for (let i = 0; i < missingUnique.length; i += batchSize) {
      if (options?.signal?.aborted) break;
      const slice = missingUnique.slice(i, i + batchSize);
      emitProgress(doneCount, `Marathon cloud batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(missingUnique.length / batchSize)}...`);

      try {
        const batchRes = await api.ai.translateBatch(slice, targetLang, sourceLang, options?.signal);
        if (batchRes?.provider) providerLabel = batchRes.provider;
        for (const chunkText of slice) {
          const translated = batchRes?.translations?.[chunkText];
          if (translated && translated.trim()) {
            storeMarathonCache(sourceLang, targetLang, chunkText, translated.trim(), batchRes.provider);
            for (const targetIdx of pendingChunksMap.get(chunkText) || []) {
              resolvedByIndex[targetIdx] = translated.trim();
              doneCount++;
            }
            pendingChunksMap.delete(chunkText);
          }
        }
        emitProgress(doneCount, `Translated ${doneCount}/${totalChunks} segments`);
      } catch {
        // gracefully fall through remaining chunks to offline clinical neural engine
        break;
      }
    }
  }

  // Phase 3: Offline Clinical & Lexicon Zero-Drop Fallback for any remaining chunks
  if (pendingChunksMap.size > 0 && !options?.signal?.aborted) {
    offlineFallbackUsed = true;
    providerLabel = cacheHits > 0 ? 'Hybrid Memory + Offline Clinical Pack' : 'Doctorian Offline Clinical Pack';
    for (const [chunkText, indices] of pendingChunksMap.entries()) {
      const offlineTranslated = await translateChunkLocallyOffline(chunkText, targetLang);
      for (const idx of indices) {
        resolvedByIndex[idx] = offlineTranslated;
        doneCount++;
      }
    }
    emitProgress(doneCount, 'Completed via Offline Clinical Pack');
  }

  const finalTranslatedText = chunkItems
    .map((item, idx) => `${resolvedByIndex[idx] || item.text}${item.trailingSeparator}`)
    .join('')
    .trim();

  const offlineAnalysis = analyzeClinicalTranslationOffline(cleanInput, finalTranslatedText, targetLang);

  // Phase 4: Multi-utility Clinical Assist / Handout / Back-Translation Check when online & requested
  let backTranslation = '';
  let plainLanguageExplanation = offlineAnalysis.plainLanguageExplanation;
  let patientActionSteps = offlineAnalysis.patientActionSteps;
  let clinicalSafetyAlerts = offlineAnalysis.clinicalSafetyAlerts;
  let culturalNote = offlineAnalysis.culturalNote;
  let preservedTokens = offlineAnalysis.preservedTokens;

  const needsRichAssist =
    !isForcedOfflineMode() &&
    !options?.signal?.aborted &&
    (mode === 'clinical_breakdown' || mode === 'patient_handout' || mode === 'cultural_adapt' || Boolean(options?.includeBackTranslation));

  if (needsRichAssist && cleanInput.length <= 3400) {
    emitProgress(totalChunks, 'Running clinical safety verification & care guidance...');
    try {
      const assistMode =
        mode === 'patient_handout' || mode === 'cultural_adapt'
          ? mode
          : 'clinical_breakdown';
      const assist = await api.ai.translateAssist(cleanInput, targetLang, sourceLang, assistMode, options?.signal);
      if (assist.backTranslation) backTranslation = assist.backTranslation;
      if (assist.plainLanguageExplanation) plainLanguageExplanation = assist.plainLanguageExplanation;
      if (assist.patientActionSteps.length > 0) patientActionSteps = assist.patientActionSteps;
      if (assist.clinicalSafetyAlerts.length > 0) {
        clinicalSafetyAlerts = assist.clinicalSafetyAlerts.map((a) => ({
          level: a.level === 'urgent' || a.level === 'warning' ? a.level : 'info',
          message: String(a.message || '')
        }));
      }
      if (assist.culturalNote) culturalNote = assist.culturalNote;
      if (assist.preservedTokens.length > 0) {
        preservedTokens = Array.from(new Set([...preservedTokens, ...assist.preservedTokens]));
      }
      if (assist.provider) providerLabel = assist.provider;
    } catch {
      // keep deterministic offline clinical analysis gracefully
    }
  } else if (options?.includeBackTranslation && !backTranslation && finalTranslatedText) {
    // Offline deterministic back-check
    backTranslation = translate(finalTranslatedText, normalizeLanguageCode(sourceLang));
  }

  const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    sourceText: cleanInput,
    translatedText: finalTranslatedText,
    sourceLang,
    targetLang,
    mode,
    provider: providerLabel,
    durationMs: Math.max(1, Math.round(endedAt - startedAt)),
    chunkCount: totalChunks,
    cacheHits,
    offlineFallbackUsed,
    backTranslation,
    plainLanguageExplanation,
    patientActionSteps,
    clinicalSafetyAlerts,
    culturalNote,
    preservedTokens
  };
}
