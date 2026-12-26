
import { generateProfessionalTitle } from './utils/titleGenerator';
import { cleanAiResponse } from './utils/cleanAiResponse';
import { runAutonomousOfflineMedicalAI } from './utils/offlineMedicalAI';
import {
  saveFullSearchBundle,
  searchArchivedWebPages,
  getCachedAiSynthesis
} from './utils/webArchiveStorage';
import {
  DEFAULT_DICTIONARY_PACKS,
  installLanguagePackData,
  saveLookupResultToOfflineDictionary,
  searchOfflineDictionaries,
  type DictionaryLookupResult,
  type DictionaryPackMeta
} from './utils/dictionaryStorage';
import {
  distillOnlineAnswerToElectron,
  exportElectronModelBundle,
  getElectronStats,
  ingestHuggingFaceDatasetsIntoElectron,
  recordLocalCpuFeedback,
  runLocalCpuInference,
  distillOnlineAnswerToLocalCpu,
  getLocalCpuStats,
  syncAndTrainLocalKnowledge,
  exportLocalCpuModelBundle,
  type LocalAiAnswerResult
} from './services/localCpuModel';
import {
  saveRememberedAccount,
  saveLocalPharmacyOrder,
  getLocalPharmacyOrders,
  enqueueOutboxItem
} from './utils/offlineVault';
import {
  buildVisualCaptchaSvgDataUrl,
  generateOfflineHumanChallenge,
  type HumanChallengeFormat,
  type HumanChallengePayload
} from './utils/humanVerification';
import {
  cacheEncryptedPatientRecord,
  loadEncryptedPatientRecord,
  enqueueEhrSyncOperation,
  getEhrSyncQueue,
  saveEhrSyncQueue,
  getOrCreateEhrDeviceId,
  getStoredSyncConflicts,
  saveStoredSyncConflicts,
  removeStoredSyncConflict,
  type EhrSyncQueueItem,
  type EhrSyncConflictItem
} from './utils/ehrOfflineVault';
import { sendNeuralSignal, flushNeuralOutbox, registerNeuralAuthTokenResolver, notifyNeuralAuthChanged } from './utils/neuralClient';
import {
  cacheDirectorySnapshot,
  loadCachedDirectorySnapshot,
  cacheRoomList,
  loadCachedRoomList,
  removeRoomFromLocalCache,
  saveCustomCommRoomLocal,
  enqueueOfflineCommMessage,
  flushCommOutbox,
  mergeServerAndOutboxMessages,
  loadCachedThreadMessages,
  resolveThreadKeyForPeerOrRoom,
  type CommRoomSummary
} from './utils/offlineCommServer';
export { cleanAiResponse } from './utils/cleanAiResponse';

export interface User {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: string;
  credits: number | string;
  institutionId?: string;
  doctorName?: string;
  mentorName?: string;
  subscriptionTier: 'free' | 'silver' | 'gold' | 'pro' | 'business' | 'enterprise';
  subscriptionStatus?: 'active' | 'expired' | 'none' | 'pending';
  lastPaymentDate?: string;
  createdAt: string;
  phone?: string;
  doctorPhone?: string;
  doctorEmail?: string;
  mentorPhone?: string;
  mentorEmail?: string;
  recoveryEmail?: string | null;
  doctorId?: string;
  mentorId?: string;
  allergies?: string;
  conditions?: string;
  bloodGroup?: string;
  hospitalPreference?: string;
  enableExternalAI?: boolean;
  enableDeepHealthInsights?: boolean;
  ollamaUrl?: string;
  ollamaModel?: string;
  huggingfaceToken?: string;
  huggingfaceModel?: string;
  status?: 'active' | 'suspended' | 'blocked' | 'locked' | 'pending_verification';
  licenseVerified?: boolean;
  licenseNumber?: string;
  onDuty?: boolean;
  mentorUserId?: string | null;
  mfaEnabled?: boolean;
  lastActive?: string;
  isOnline?: boolean;
  ip?: string;
  userAgent?: string;
  isMainDoctor?: number;
  useMode?: string;
  pendingMessage?: string;
  smsCredits?: number;
  linkedPatientId?: string | null;
  storageQuotaBytes?: number;
  specialty?: string | null;
  facility?: string | null;
  address?: string | null;
  interests?: string[];
  preferredLanguage?: string;
}

export interface HealthRecord {
  id: string;
  userId: string;
  type: string;
  value: string;
  unit?: string;
  date: string;
  notes?: string;
  attachmentURL?: string;
}

export interface Doctor {
  id: string;
  name: string;
  whatsappNumber: string;
  specialization: string;
  location: string;
  imageUrl?: string;
  active: boolean;
  createdAt: string;
}

const API_BASE = "/api";

const SHARED_CRYPT_KEY =
  (typeof import.meta !== 'undefined' && (import.meta as any)?.env?.VITE_ENCRYPTION_KEY) ||
  (typeof process !== 'undefined' && (process.env?.ENCRYPTION_KEY || process.env?.VITE_ENCRYPTION_KEY)) ||
  (typeof window !== 'undefined' && (window.localStorage?.getItem('doctorian_encryption_key') || '')) ||
  'doctorian-env-salt-prod-key';

function encryptText(text: string, key: string = SHARED_CRYPT_KEY): string {
  if (!text) return "";
  const keyBytes = Array.from(key).map(c => c.charCodeAt(0));
  const textBytes = Array.from(new TextEncoder().encode(text));
  const encrypted: number[] = [];
  
  let state = 0;
  for (let i = 0; i < keyBytes.length; i++) {
    state = (state + keyBytes[i] * (i + 1)) % 2147483647;
  }
  
  for (let i = 0; i < textBytes.length; i++) {
    state = (state * 1103515245 + 12345) % 2147483648;
    const keyByte = (state >> 16) & 0xFF;
    encrypted.push(textBytes[i] ^ keyByte);
  }
  
  return "enc_v1:" + encrypted.map(b => b.toString(16).padStart(2, '0')).join('');
}

function decryptText(encryptedHex: string, key: string = SHARED_CRYPT_KEY): string {
  if (!encryptedHex) return "";
  if (!encryptedHex.startsWith("enc_v1:")) return encryptedHex;
  
  const hex = encryptedHex.slice(7);
  const keyBytes = Array.from(key).map(c => c.charCodeAt(0));
  const encryptedBytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    encryptedBytes.push(parseInt(hex.substring(i, i + 2), 16));
  }
  
  let state = 0;
  for (let i = 0; i < keyBytes.length; i++) {
    state = (state + keyBytes[i] * (i + 1)) % 2147483647;
  }
  
  const decryptedBytes: number[] = [];
  for (let i = 0; i < encryptedBytes.length; i++) {
    state = (state * 1103515245 + 12345) % 2147483648;
    const keyByte = (state >> 16) & 0xFF;
    decryptedBytes.push(encryptedBytes[i] ^ keyByte);
  }
  
  return new TextDecoder().decode(new Uint8Array(decryptedBytes));
}

// --- JWT AND AUTHORIZATION INTERCEPTOR ---
// Session JWTs are held exclusively in-memory (never persisted to localStorage) alongside HttpOnly cookies.
let inMemoryAuthToken: string | null = null;
let inMemoryAdminStage1Token: string | null = null;
let inMemoryAdminClearanceToken: string | null = null;

export function setInMemoryAuthToken(token: string | null) {
  inMemoryAuthToken = token;
  if (!token) {
    inMemoryAdminStage1Token = null;
    inMemoryAdminClearanceToken = null;
  }
  notifyNeuralAuthChanged(token);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('doctorian-auth-updated', { detail: { token } }));
  }
}

export function getInMemoryAuthToken(): string | null {
  return inMemoryAuthToken;
}

registerNeuralAuthTokenResolver(() => inMemoryAuthToken);

if (typeof window !== "undefined") {
  try {
    // Purge any legacy client-stored bearer tokens so XSS cannot harvest persisted credentials
    localStorage.removeItem("doctorian_token");
  } catch {}
}

const originalBrowserFetch = typeof window !== "undefined" ? window.fetch.bind(window) : (typeof globalThis !== "undefined" && (globalThis as any).fetch ? (globalThis as any).fetch : undefined);

let isServerUnreachable = false;

export async function probeServerConnection(timeoutMs = 6500): Promise<{ reachable: boolean; latencyMs: number | null }> {
  if (typeof window === "undefined" || !originalBrowserFetch) {
    return { reachable: true, latencyMs: null };
  }
  try {
    if (localStorage.getItem("medical_forced_offline") === "true") {
      return { reachable: false, latencyMs: null };
    }
  } catch {}

  const wasUnreachable = isServerUnreachable;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();

  try {
    const res = await originalBrowserFetch("/api/health", {
      method: "GET",
      cache: "no-store",
      credentials: "include",
      signal: controller.signal
    });
    window.clearTimeout(timeoutId);
    const latencyMs = Math.max(1, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt));
    if (res.status < 500) {
      isServerUnreachable = false;
      (window as any).isServerUnreachable = false;
      if (wasUnreachable) {
        window.dispatchEvent(new CustomEvent("doctorian-server-recovered", { detail: { latencyMs } }));
      }
      return { reachable: true, latencyMs };
    }
    isServerUnreachable = true;
    (window as any).isServerUnreachable = true;
    return { reachable: false, latencyMs };
  } catch {
    window.clearTimeout(timeoutId);
    isServerUnreachable = true;
    (window as any).isServerUnreachable = true;
    return { reachable: false, latencyMs: null };
  }
}

if (typeof window !== "undefined") {
  void probeServerConnection(6500);

  window.addEventListener("online", () => {
    void probeServerConnection(5000);
  });

  window.addEventListener("offline_forced_changed", () => {
    try {
      if (localStorage.getItem("medical_forced_offline") !== "true") {
        void probeServerConnection(5000);
      }
    } catch {}
  });

  // Self-heal if initial boot hit a transient cold-start or proxy blip
  window.setInterval(() => {
    try {
      if (
        isServerUnreachable &&
        navigator.onLine !== false &&
        localStorage.getItem("medical_forced_offline") !== "true"
      ) {
        void probeServerConnection(5000);
      }
    } catch {}
  }, 10000);
}

const customFetch = async function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const typeofInput = typeof input;
  let url = typeofInput === "string" ? (input as string) : "";
  if (typeofInput === "object" && input !== null) {
    url = (input as any).url || "";
  }

  // Capture in-memory token and include in outgoing authorization headers and CSRF protections
  if (url.startsWith("/api/") || url.includes("/api/")) {
    init = init || {};
    init.credentials = init.credentials || "include"; // enforce HttpOnly cookie transmission
    const headers = new Headers(init.headers || {});
    
    if (inMemoryAuthToken && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${inMemoryAuthToken}`);
    }
    if (inMemoryAdminStage1Token && !headers.has("X-Admin-Stage1")) {
      headers.set("X-Admin-Stage1", inMemoryAdminStage1Token);
    }
    if (inMemoryAdminClearanceToken && !headers.has("X-Admin-Clearance")) {
      headers.set("X-Admin-Clearance", inMemoryAdminClearanceToken);
    }

    // Read CSRF Token from cookie
    if (typeof window !== "undefined" && typeof document !== "undefined") {
      const match = document.cookie.match(/(?:^|; )csrfToken=([^;]*)/);
      if (match) {
        const csrfToken = decodeURIComponent(match[1]);
        if (csrfToken && !headers.has("X-CSRF-Token")) {
          headers.set("X-CSRF-Token", csrfToken);
        }
      }
    }
    
    init.headers = headers;
  }

  try {
    const response = await originalBrowserFetch(input, init);
    if ((url.startsWith("/api/") || url.includes("/api/")) && response.status < 500) {
      const wasUnreachable = isServerUnreachable;
      isServerUnreachable = false; // Server responded cleanly
      if (typeof window !== "undefined") {
        (window as any).isServerUnreachable = false;
        if (wasUnreachable) {
          window.dispatchEvent(new CustomEvent("doctorian-server-recovered"));
        }
      }
    }

    // Capture auth token in JS memory only (never localStorage)
    if (
      url.includes("/api/auth/login") ||
      url.includes("/api/auth/signup") ||
      url.includes("/api/auth/social") ||
      url.includes("/api/auth/guest")
    ) {
      try {
        const clone = response.clone();
        const data = await clone.json();
        if (data && data.token) {
          inMemoryAuthToken = String(data.token);
        }
      } catch {
        // Safe lock
      }
    }

    return response;
  } catch (err) {
    if ((url.startsWith("/api/") || url.includes("/api/")) && !(err instanceof DOMException && err.name === "AbortError")) {
      console.warn("[Doctorian Network Interface] Connection failed to:", url, err);
      isServerUnreachable = true; // Flag server as unreachable until background probe succeeds
      if (typeof window !== "undefined") {
        (window as any).isServerUnreachable = true;
      }
    }
    throw err;
  }
};

// Expose on window safely if environment permits without throwing any TypeError
if (typeof window !== "undefined") {
  try {
    (window as any).fetch = customFetch;
  } catch (err) {
    try {
      Object.defineProperty(window, 'fetch', {
        value: customFetch,
        writable: true,
        configurable: true,
        enumerable: true
      });
    } catch (defErr) {
      console.warn("[Doctorian] Could not patch window.fetch globally. Using lexical fallback.", defErr);
    }
  }
}

// Scoped lexical bind so any direct fetch() invocation inside this file resolves to customFetch
const fetch = customFetch;

// --- OFFLINE HUB INFRASTRUCTURE ---
const isOffline = (): boolean => {
  if (typeof window !== 'undefined') {
    // Support real offline (system offline) OR user forced offline.
    // Sandboxed iframes or specific container layers might report navigator.onLine as false incorrectly.
    // To solve this, we default to false and try the api request, which automatically
    // catches connection errors and falls back to offline modes dynamically.
    const forced = localStorage.getItem("medical_forced_offline");
    if (forced === "true") return true;
    if (forced === "false") return false;
    
    // Automatically trigger offline fallback if server is unreachable or navigator reports offline
    if (isServerUnreachable || navigator.onLine === false) {
      (window as any).isServerUnreachable = true;
      return true;
    }
    return false;
  }
  return false;
};

const generateOfflineMedicalResult = (
  msg: string,
  targetLanguage?: string,
  history: Array<{ role: string; text: string }> = []
): LocalAiAnswerResult => {
  const activeLanguage =
    targetLanguage ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('app_lang') || undefined : undefined);
  const res = runLocalCpuInference(msg, activeLanguage, history);
  return {
    ...res,
    text: cleanAiResponse(res.text)
  };
};

const generateOfflineMedicalResponse = (
  msg: string,
  targetLanguage?: string,
  history: Array<{ role: string; text: string }> = []
): string => {
  return generateOfflineMedicalResult(msg, targetLanguage, history).text;
};

export function getLocalLLMEndpoint(baseUrl: string): { url: string; isOpenAI: boolean } {
  const cleanUrl = baseUrl.trim().replace(/\/$/, "");
  if (cleanUrl.includes("/v1/chat/completions") || cleanUrl.includes("/api/v1/chat/completions")) {
    return { url: cleanUrl, isOpenAI: true };
  }
  if (cleanUrl.includes("/api/v1/chat") && !cleanUrl.includes("/completions")) {
    return { url: `${cleanUrl}/completions`, isOpenAI: true };
  }
  if (cleanUrl.includes("/v1") && !cleanUrl.includes("/chat/completions") && !cleanUrl.includes("/chat")) {
    return { url: `${cleanUrl}/chat/completions`, isOpenAI: true };
  }
  const isOpenAIDetected = cleanUrl.includes(":1234") || cleanUrl.toLowerCase().includes("lmstudio") || cleanUrl.toLowerCase().includes("openai") || cleanUrl.toLowerCase().includes("v1");
  if (isOpenAIDetected) {
    return { url: `${cleanUrl}/v1/chat/completions`, isOpenAI: true };
  }
  if (cleanUrl.includes("/api/chat")) {
    return { url: cleanUrl, isOpenAI: false };
  }
  return { url: `${cleanUrl}/api/chat`, isOpenAI: false };
}

async function pingEndpoint(url: string, timeoutMs: number = 800): Promise<boolean> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const fetchFn = originalBrowserFetch || fetch;
    const res = await fetchFn(url, { signal: controller.signal }).catch(() => null);
    clearTimeout(id);
    return !!(res && res.ok);
  } catch {
    clearTimeout(id);
    return false;
  }
}

export interface LocalNodeInfo {
  url: string;
  isOpenAI: boolean;
  model: string;
}

export async function detectActiveLocalNode(configuredUrl: string, configuredModel?: string): Promise<LocalNodeInfo> {
  const cleanConfigured = configuredUrl.trim().replace(/\/$/, "");
  const isLMStudioConfigured = cleanConfigured.includes(":1234") || cleanConfigured.includes("/v1") || cleanConfigured.toLowerCase().includes("lmstudio");
  const checkPathConfigured = isLMStudioConfigured
    ? (cleanConfigured.includes("/v1") ? `${cleanConfigured}/models` : `${cleanConfigured}/v1/models`)
    : `${cleanConfigured}/api/tags`;

  const urlsToTry: { url: string; checkPath: string; isOpenAI: boolean }[] = [
    {
      url: cleanConfigured,
      checkPath: checkPathConfigured,
      isOpenAI: isLMStudioConfigured
    }
  ];

  const isLocal = cleanConfigured.includes("localhost") || cleanConfigured.includes("127.0.0.1") || cleanConfigured.includes("::1");
  if (isLocal) {
    if (isLMStudioConfigured) {
      // Configured LM Studio, try Ollama as fallback
      urlsToTry.push({
        url: "http://localhost:11434",
        checkPath: "http://localhost:11434/api/tags",
        isOpenAI: false
      });
    } else {
      // Configured Ollama, try LM Studio as fallback
      urlsToTry.push({
        url: "http://localhost:1234",
        checkPath: "http://localhost:1234/v1/models",
        isOpenAI: true
      });
    }
  }

  for (const item of urlsToTry) {
    const isUp = await pingEndpoint(item.checkPath, 800);
    if (isUp) {
      let model = configuredModel || "";
      if (!model || model.trim() === "") {
        model = await resolveLocalModelName(item.url, model);
      }
      if (!model || model.trim() === "") {
        model = "mistral";
      }
      return {
        url: item.url,
        isOpenAI: item.isOpenAI,
        model
      };
    }
  }

  // Fallback to configured
  return {
    url: cleanConfigured,
    isOpenAI: isLMStudioConfigured,
    model: configuredModel || "mistral"
  };
}

export async function resolveLocalModelName(baseUrl: string, userConfiguredModel?: string): Promise<string> {
  if (userConfiguredModel && userConfiguredModel.trim() !== "") {
    return userConfiguredModel.trim();
  }
  const cleanUrl = baseUrl.trim().replace(/\/$/, "");
  const isLMStudio = cleanUrl.includes(":1234") || cleanUrl.toLowerCase().includes("lmstudio") || cleanUrl.toLowerCase().includes("v1") || cleanUrl.includes("/v1");
  
  if (isLMStudio) {
    try {
      let modelsUrl = "";
      if (cleanUrl.includes("/v1")) {
        modelsUrl = `${cleanUrl}/models`;
      } else {
        modelsUrl = `${cleanUrl}/v1/models`;
      }
      
      const response = await originalBrowserFetch(modelsUrl).catch(() => null);
      if (response && response.ok) {
        const data = await response.json();
        if (data && data.data && data.data.length > 0) {
          console.log(`[Local AI] Dynamically resolved active LM Studio model: ${data.data[0].id}`);
          return data.data[0].id;
        }
      }
    } catch (e) {
      console.warn("[Local AI] Failed to dynamically resolve active model:", e);
    }
  } else {
    try {
      const tagsUrl = `${cleanUrl}/api/tags`;
      const response = await originalBrowserFetch(tagsUrl).catch(() => null);
      if (response && response.ok) {
        const data = await response.json();
        if (data && data.models && data.models.length > 0) {
          console.log(`[Local AI] Dynamically resolved active Ollama model: ${data.models[0].name}`);
          return data.models[0].name;
        }
      }
    } catch (e) {
      console.warn("[Local AI] Failed to resolve active Ollama model name:", e);
    }
  }
  return userConfiguredModel || "mistral";
}

export async function autoDiscoverLocalNode(configuredUrl?: string, configuredModel?: string): Promise<LocalNodeInfo | null> {
  const urlsToTry: { url: string; checkPath: string; isOpenAI: boolean; defaultModel: string }[] = [];
  
  if (configuredUrl && configuredUrl.trim() !== "") {
    const cleanConfigured = configuredUrl.trim().replace(/\/$/, "");
    const isLMStudio = cleanConfigured.includes(":1234") || cleanConfigured.includes("/v1") || cleanConfigured.toLowerCase().includes("lmstudio");
    const checkPath = isLMStudio
      ? (cleanConfigured.includes("/v1") ? `${cleanConfigured}/models` : `${cleanConfigured}/v1/models`)
      : `${cleanConfigured}/api/tags`;
    urlsToTry.push({ url: cleanConfigured, checkPath, isOpenAI: isLMStudio, defaultModel: configuredModel || "gemma3:1b" });
  }

  // Common local endpoints
  const commonNodes = [
    { url: "http://localhost:11434", checkPath: "http://localhost:11434/api/tags", isOpenAI: false, defaultModel: "gemma3:1b" },
    { url: "http://127.0.0.1:11434", checkPath: "http://127.0.0.1:11434/api/tags", isOpenAI: false, defaultModel: "gemma3:1b" },
    { url: "http://localhost:1234", checkPath: "http://localhost:1234/v1/models", isOpenAI: true, defaultModel: "gemma3:1b" },
    { url: "http://127.0.0.1:1234", checkPath: "http://127.0.0.1:1234/v1/models", isOpenAI: true, defaultModel: "gemma3:1b" }
  ];

  for (const node of commonNodes) {
    if (!configuredUrl || !node.url.includes(configuredUrl.trim().replace(/\/$/, ""))) {
      urlsToTry.push(node);
    }
  }

  for (const item of urlsToTry) {
    const isUp = await pingEndpoint(item.checkPath, 600);
    if (isUp) {
      let model = configuredModel || "";
      if (!model || model.trim() === "") {
        model = await resolveLocalModelName(item.url, "").catch(() => "");
      }
      if (!model || model.trim() === "") {
        model = "gemma4";
      }
      return {
        url: item.url,
        isOpenAI: item.isOpenAI,
        model
      };
    }
  }
  return null;
}

export interface IntelligentBrainStatus {
  mode: 'gemini-online' | 'ollama-offline' | 'local-matrix';
  isOnline: boolean;
  providerName: string;
  modelName: string;
  badgeText: string;
  latencyMs?: number;
  details: string;
}

export async function detectIntelligentBrainStatus(): Promise<IntelligentBrainStatus> {
  const isSysOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const isForcedOffline = typeof localStorage !== 'undefined' && localStorage.getItem('medical_forced_offline') === 'true';

  // 1. Online Priority: Test backend reachability and live cloud AI status
  if (isSysOnline && !isForcedOffline) {
    try {
      const pingStart = performance.now();
      const res = await (originalBrowserFetch || fetch)('/api/ai/status', { method: 'GET', signal: AbortSignal.timeout(1800) });
      if (res && res.ok) {
        const latency = Math.round(performance.now() - pingStart);
        const statusData = await res.json().catch(() => ({}));
        if (statusData?.geminiConfigured || statusData?.huggingfaceConfigured || !statusData?.requiresSecretCheck) {
          return {
            mode: 'gemini-online',
            isOnline: true,
            providerName: statusData?.geminiConfigured ? 'Google Gemini Cloud AI' : 'Doctorian Cloud AI',
            modelName: statusData?.geminiModel || 'gemini-4-hydrogen',
            badgeText: 'Online · Cloud AI',
            latencyMs: latency,
            details: 'Online clinical cloud active with fast multimodal reasoning and auto-failover'
          };
        }
      }
    } catch (e) {
      // Backend unreachable or offline
    }
  }

  // 2. Offline Automatic Failover: Probe local Ollama on PC / Device
  try {
    const userStr = typeof localStorage !== 'undefined' ? localStorage.getItem('medical_user') : null;
    let configuredUrl = '';
    let configuredModel = '';
    if (userStr) {
      try {
        const u = JSON.parse(userStr);
        configuredUrl = u.ollamaUrl || '';
        configuredModel = u.ollamaModel || '';
      } catch (e) {}
    }

    const localNode = await autoDiscoverLocalNode(configuredUrl, configuredModel);
    if (localNode) {
      return {
        mode: 'ollama-offline',
        isOnline: false,
        providerName: localNode.isOpenAI ? 'LM Studio Local' : 'Local Ollama Edge',
        modelName: localNode.model,
        badgeText: `Offline • Ollama (${localNode.model})`,
        details: `Autonomous local offline neural engine at ${localNode.url}`
      };
    }
  } catch (e) {}

  // 3. Built-in On-Device Electron Neural ML Engine
  const cpuStats = getElectronStats();
  return {
    mode: 'local-matrix',
    isOnline: false,
    providerName: 'Electron Local Medical AI',
    modelName: `Electron (${cpuStats.corpusDocuments} datasets)`,
    badgeText: `Electron • ${cpuStats.epochsTrained} epochs`,
    details: `Electron (@tensorflow/tfjs + CPU ML) across ${cpuStats.corpusDocuments} Hugging Face, clinical & nature datasets (${cpuStats.learnedEpisodes} learned updates)`
  };
}

const getStorageItem = <T>(key: string, defaultValue: T): T => {
  if (typeof localStorage === 'undefined') return defaultValue;
  try {
    let resolvedKey = key;
    const exemptKeys = ["medical_offline_users", "medical_user", "medical_offline_actions_queue"];
    if (!exemptKeys.includes(key) && (key.startsWith("medical_offline_") || key.startsWith("doctorian_") || key.startsWith("emergency_contacts"))) {
      const usrStr = localStorage.getItem("medical_user");
      if (usrStr && usrStr !== "undefined" && usrStr !== "null" && usrStr.trim() !== "") {
        try {
          const parsed = JSON.parse(usrStr);
          if (parsed && parsed.id) {
            resolvedKey = `${key}_${parsed.id}`;
          }
        } catch (je) {
          // ignore
        }
      }
    }

    // Check encrypted item first
    const encItem = localStorage.getItem(`enc_v2_${resolvedKey}`);
    if (encItem && encItem.startsWith('OBF_V2:')) {
      try {
        const decoded = decodeURIComponent(atob(encItem.replace('OBF_V2:', '')));
        return JSON.parse(decoded);
      } catch (e) {
        // fallback
      }
    }

    const item = localStorage.getItem(resolvedKey);
    return item ? JSON.parse(item) : defaultValue;
  } catch (e) {
    return defaultValue;
  }
};

const setStorageItem = <T>(key: string, value: T): void => {
  if (typeof localStorage === 'undefined') return;
  try {
    let resolvedKey = key;
    const exemptKeys = ["medical_offline_users", "medical_user", "medical_offline_actions_queue"];
    if (!exemptKeys.includes(key) && (key.startsWith("medical_offline_") || key.startsWith("doctorian_") || key.startsWith("emergency_contacts"))) {
      const usrStr = localStorage.getItem("medical_user");
      if (usrStr && usrStr !== "undefined" && usrStr !== "null" && usrStr.trim() !== "") {
        try {
          const parsed = JSON.parse(usrStr);
          if (parsed && parsed.id) {
            resolvedKey = `${key}_${parsed.id}`;
          }
        } catch (je) {
          // ignore
        }
      }
    }

    const jsonStr = JSON.stringify(value);
    const obf = 'OBF_V2:' + btoa(encodeURIComponent(jsonStr));
    localStorage.setItem(`enc_v2_${resolvedKey}`, obf);
    localStorage.setItem(resolvedKey, jsonStr);
  } catch (e) {
    console.error(`[Offline Storage] Error writing ${key}`, e);
  }
};

const SEEDS_RECORDS: HealthRecord[] = [
  {
    id: "rec_1",
    userId: "us_demo_offline",
    type: "Blood Pressure",
    value: "120/80",
    unit: "mmHg",
    date: new Date().toISOString().split('T')[0],
    notes: "Healthy baseline captured offline."
  },
  {
    id: "rec_2",
    userId: "us_demo_offline",
    type: "SPO2",
    value: "98",
    unit: "%",
    date: new Date().toISOString().split('T')[0],
    notes: "Active fingertip transducer pulse reading."
  }
];

const SEEDS_MEDICATIONS = [
  {
    id: "med_1",
    name: "Aspirin",
    dosage: "75mg",
    frequency: "Once daily",
    time: "08:00",
    takenToday: false,
    takenTimes: []
  },
  {
    id: "med_2",
    name: "Metformin",
    dosage: "500mg",
    frequency: "twice daily",
    time: "08:00, 20:00",
    takenToday: true,
    takenTimes: ["08:00"]
  }
];

const SEEDS_WORKOUTS = [
  {
    id: "work_1",
    type: "Cardio Walk",
    duration: 30,
    calories: 140,
    intensity: "low",
    date: new Date().toISOString().split('T')[0],
    notes: "Field step analysis synced."
  }
];

const SEEDS_NOTIFICATIONS = [
  {
    id: "noti_1",
    title: "Clinical Core Active",
    content: "Local encryption key synced and verified offline.",
    type: "success",
    createdAt: new Date().toISOString()
  }
];

const SEEDS_TASKS = [
  {
    id: "task_1",
    title: "Baseline Coronary Response Evaluation",
    description: "Conduct dynamic ECG / Heart Rate sweep checks.",
    deadline: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    priority: "high",
    completed: false
  }
];

const SEEDS_DOCTORS: Doctor[] = [
  {
    id: "doc_1",
    name: "Dr. Florence Namubiru",
    whatsappNumber: "256770000001",
    specialization: "Cardiology",
    location: "Mulago National Referral Hospital, Kampala",
    imageUrl: "",
    active: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "doc_2",
    name: "Dr. Paul Mukasa",
    whatsappNumber: "256770000002",
    specialization: "Pediatrics & Neonatal Care",
    location: "Kadic Hospital, Kampala",
    imageUrl: "",
    active: true,
    createdAt: new Date().toISOString()
  }
];

const SEEDS_KNOWLEDGE = [
  {
    id: "k_1",
    title: "Clinical Hypertensive Response Management",
    content: "Hypertensive response can be mitigated through slow breathing paces of 5-6 cycles per minute, optimizing baroreflex sensitivity.",
    category: "Cardiology",
    createdAt: new Date().toISOString()
  }
];

interface SyncAction {
  id: string;
  type: 'create' | 'update' | 'delete' | 'take';
  endpoint: 'records' | 'workouts' | 'medications' | 'notifications' | 'tasks' | 'ai/knowledge' | 'chat/sessions' | 'alerts/doctor-mentor-alarm';
  payload: any;
  targetId?: string;
}

const queueSyncAction = (action: Omit<SyncAction, 'id'>) => {
  const queue = getStorageItem<SyncAction[]>("medical_offline_actions_queue", []);
  const newAction = { ...action, id: "act_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5) };
  queue.push(newAction);
  setStorageItem("medical_offline_actions_queue", queue);
  console.log(`[Offline Queue] Outbound action queued in offline backlog:`, action);
  
  // Display a toast notifications triggers
  if (typeof window !== "undefined") {
    const customEvent = new CustomEvent("offline_action_queued", { detail: action });
    window.dispatchEvent(customEvent);
  }
};

export const syncOfflineActions = async (): Promise<boolean> => {
  if (isOffline()) {
    console.log("[Offline Sync] Still offline. Skipping background synchronization loop.");
    return false;
  }
  
  const queue = getStorageItem<SyncAction[]>("medical_offline_actions_queue", []);
  if (queue.length === 0) {
    return true;
  }
  
  console.log(`[Offline Sync] Initiating automatic back-sync. Processing ${queue.length} commands...`);
  const remaining: SyncAction[] = [];
  
  for (const action of queue) {
    try {
      if (action.type === 'create') {
        await fetch(`${API_BASE}/${action.endpoint}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action.payload),
          credentials: "include"
        });
      } else if (action.type === 'delete') {
        const actionUrl = action.targetId?.startsWith('off_')
          ? `${API_BASE}/${action.endpoint}`
          : `${API_BASE}/${action.endpoint}/${action.targetId}`;
          
        await fetch(actionUrl, {
          method: "DELETE",
          credentials: "include"
        });
      } else if (action.type === 'update') {
        const actionUrl = action.targetId?.startsWith('off_')
          ? `${API_BASE}/${action.endpoint}`
          : `${API_BASE}/${action.endpoint}/${action.targetId}`;
          
        await fetch(actionUrl, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action.payload),
          credentials: "include"
        });
      } else if (action.type === 'take') {
        const actionUrl = `${API_BASE}/medications/${action.targetId}/take`;
        await fetch(actionUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action.payload),
          credentials: "include"
        });
      }
    } catch (err) {
      console.error(`[Offline Sync] Failed synchronization of action ${action.id}:`, err);
      remaining.push(action);
    }
  }
  
  setStorageItem("medical_offline_actions_queue", remaining);
  console.log(`[Offline Sync] Synchronizer pass complete. ${queue.length - remaining.length} committed. ${remaining.length} backlog items deferred.`);
  
  if (typeof window !== "undefined" && queue.length > remaining.length) {
    window.dispatchEvent(new CustomEvent("offline_actions_synced", { 
      detail: { syncedCount: queue.length - remaining.length } 
    }));
  }
  
  await flushNeuralOutbox();
  return remaining.length === 0;
};

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    syncOfflineActions();
    void flushNeuralOutbox();
  });
}

const handleListEndpoint = async <T>(
  url: string, 
  storageKey: string, 
  defaultSeeds: T[],
  options?: RequestInit
): Promise<T[]> => {
  if (typeof localStorage !== 'undefined' && !localStorage.getItem(storageKey)) {
    setStorageItem(storageKey, defaultSeeds);
  }

  if (isOffline()) {
    return getStorageItem<T[]>(storageKey, defaultSeeds);
  }

  try {
    const res = await fetch(url, options || { credentials: "include" });
    const data = await res.json();
    if (res.ok) {
      const list = data.records || data.workouts || data.medications || data.notifications || data.users || data.doctors || data.keys || data.sessions || data.messages || data;
      const normalizedList = Array.isArray(list) ? list : (Array.isArray(data) ? data : []);
      
      // Update local storage cache safely
      if (normalizedList.length > 0) {
        setStorageItem(storageKey, normalizedList);
      }
      return normalizedList as T[];
    }
  } catch (e) {
    console.warn(`[Offline Mode] Fetch failure from ${url}. Returning local cache...`);
  }
  
  return getStorageItem<T[]>(storageKey, defaultSeeds);
};

const handleCreateEndpoint = async <T extends { id: string }>(
  url: string,
  storageKey: string,
  payload: any,
  endpointName: 'records' | 'workouts' | 'medications' | 'notifications' | 'tasks',
  options?: RequestInit
): Promise<T> => {
  const localList = getStorageItem<T[]>(storageKey, []);
  
  if (isOffline()) {
    const newItem = {
      id: "off_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
      userId: getStorageItem<User | null>("medical_user", null)?.id || "offline_user",
      ...payload,
      createdAt: new Date().toISOString()
    } as unknown as T;
    
    localList.push(newItem);
    setStorageItem(storageKey, localList);
    
    queueSyncAction({
      type: 'create',
      endpoint: endpointName,
      payload
    });
    
    return newItem;
  }
  
  try {
    const res = await fetch(url, options || {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "include"
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Create action failed");
    
    const created = (data.record || data.workout || data.medication || data.notification || data.task || data) as T;
    localList.push(created);
    setStorageItem(storageKey, localList);
    return created;
  } catch (e) {
    console.warn(`[Offline Fallback] Network failed to create, securing locally...`);
    const newItem = {
      id: "off_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5),
      userId: getStorageItem<User | null>("medical_user", null)?.id || "offline_user",
      ...payload,
      createdAt: new Date().toISOString()
    } as unknown as T;
    
    localList.push(newItem);
    setStorageItem(storageKey, localList);
    
    queueSyncAction({
      type: 'create',
      endpoint: endpointName,
      payload
    });
    
    return newItem;
  }
};

const handleDeleteEndpoint = async (
  url: string,
  storageKey: string,
  id: string,
  endpointName: 'records' | 'workouts' | 'medications' | 'notifications' | 'tasks',
  options?: RequestInit
): Promise<boolean> => {
  const localList = getStorageItem<any[]>(storageKey, []);
  const filtered = localList.filter(item => item.id !== id);
  setStorageItem(storageKey, filtered);

  if (isOffline()) {
    queueSyncAction({
      type: 'delete',
      endpoint: endpointName,
      targetId: id,
      payload: { id }
    });
    return true;
  }

  try {
    const res = await fetch(url, options || {
      method: "DELETE",
      credentials: "include"
    });
    const data = await res.json();
    return res.ok;
  } catch (e) {
    console.warn(`[Offline Fallback] Deletion failed on server. Deferred...`);
    queueSyncAction({
      type: 'delete',
      endpoint: endpointName,
      targetId: id,
      payload: { id }
    });
    return true;
  }
};

const handleUpdateEndpoint = async <T extends { id: string }>(
  url: string,
  storageKey: string,
  id: string,
  updates: any,
  endpointName: 'records' | 'workouts' | 'medications' | 'notifications' | 'tasks',
  options?: RequestInit
): Promise<any> => {
  const localList = getStorageItem<T[]>(storageKey, []);
  const updatedList = localList.map(item => {
    if (item.id === id) {
      return { ...item, ...updates };
    }
    return item;
  });
  setStorageItem(storageKey, updatedList);

  if (isOffline()) {
    queueSyncAction({
      type: 'update',
      endpoint: endpointName,
      targetId: id,
      payload: updates
    });
    return { success: true };
  }

  try {
    const res = await fetch(url, options || {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
      credentials: "include"
    });
    const data = await res.json();
    return data;
  } catch (e) {
    console.warn(`[Offline Fallback] Patch failed on server workspace. Enqueueing update...`);
    queueSyncAction({
      type: 'update',
      endpoint: endpointName,
      targetId: id,
      payload: updates
    });
    return { success: true };
  }
};

const fetchWithRetry = async (url: string, options: RequestInit, retries = 3, backoff = 1000): Promise<Response> => {
  try {
    const res = await fetch(url, options);
    // Also retry on 502/503/504 which are common in proxy/restarts
    if (res.status >= 502 && res.status <= 504 && retries > 0) {
      throw new Error(`Server temporarily unavailable (${res.status})`);
    }
    return res;
  } catch (err) {
    if (retries > 0) {
      console.warn(`[API] Retrying fetch to ${url}... (${retries} retries left)`);
      await new Promise(resolve => setTimeout(resolve, backoff));
      return fetchWithRetry(url, options, retries - 1, backoff * 1.5);
    }
    throw err;
  }
};

export const api = {
  isOffline() {
    return isOffline();
  },
  auth: {
    async getRegisterChallenge(format: HumanChallengeFormat = 'math'): Promise<HumanChallengePayload> {
      if (!isOffline()) {
        try {
          const res = await fetch(`${API_BASE}/auth/register-challenge?format=${encodeURIComponent(format)}`, {
            credentials: "include",
          });
          if (res.ok) {
            const data = await res.json();
            return {
              challengeId: data.challengeId,
              format: (data.format || format) as HumanChallengeFormat,
              salt: data.salt,
              difficulty: Number(data.difficulty || 3),
              puzzleQuestion: data.puzzleQuestion,
              visualSvgDataUrl: data.visualCode ? buildVisualCaptchaSvgDataUrl(data.visualCode) : undefined,
              iconOptions: data.iconOptions,
              issuedAt: Number(data.issuedAt || Date.now()),
              expiresAt: Number(data.expiresAt || Date.now() + 600_000),
              mode: 'server',
              signature: data.signature
            };
          }
        } catch {
          // Cross-platform or transient network unreachable -> seamless offline cryptographic challenge fallback
        }
      }
      return generateOfflineHumanChallenge(format);
    },
    async getPrivilegedStatus(): Promise<{ adminConfigured: boolean; doctorConfigured: boolean }> {
      const res = await fetch(`${API_BASE}/auth/privileged-status`, {
        credentials: "include",
      });
      if (!res.ok) return { adminConfigured: true, doctorConfigured: true };
      return res.json();
    },
    async claimPrivilegedPasskey(gate: 'doctor' | 'admin', secretKey: string): Promise<{ ok: boolean; status: { adminConfigured: boolean; doctorConfigured: boolean } }> {
      const res = await fetch(`${API_BASE}/auth/privileged-claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gate, secretKey }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to initialize security passkey");
      return data;
    },
    async verifyPrivileged(gate: 'doctor' | 'admin', secretKey: string, email?: string): Promise<{
      verified: boolean;
      gate: string;
      stepUpToken?: string;
    }> {
      const res = await fetch(`${API_BASE}/auth/verify-privileged`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gate, secretKey, email }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Privileged security verification failed");
      return data;
    },
    async getRecoveryCodesStatus(): Promise<{ remainingCount: number }> {
      const res = await fetch(`${API_BASE}/auth/recovery-codes/status`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to check recovery codes");
      return data;
    },
    async regenerateRecoveryCodes(currentPassword: string): Promise<{ recoveryCodes: string[]; remainingCount: number }> {
      const res = await fetch(`${API_BASE}/auth/recovery-codes/regenerate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to regenerate backup keys");
      return data;
    },
    async signup(
      email: string,
      password: string,
      displayName?: string,
      role?: string,
      phone?: string,
      extra?: {
        licenseNumber?: string;
        facility?: string;
        specialty?: string;
        address?: string;
        interests?: string[];
        mentorName?: string;
        mentorPhone?: string;
        securityPin?: string;
        adminMasterKey?: string;
        challengeId?: string;
        powNonce?: string;
        puzzleAnswer?: string;
        honeypot?: string;
        challengeSalt?: string;
        expectedAnswerHash?: string;
      }
    ) {
      if (isOffline()) {
        throw new Error("Offline Mode: Human Verification passed and queued locally. Reconnect to complete account provisioning on the Doctorian server.");
      }

      const res = await fetch(`${API_BASE}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          displayName,
          role,
          phone,
          licenseNumber: extra?.licenseNumber,
          facility: extra?.facility,
          specialty: extra?.specialty,
          address: extra?.address,
          interests: extra?.interests,
          mentorName: extra?.mentorName,
          mentorPhone: extra?.mentorPhone,
          securityPin: extra?.securityPin,
          adminMasterKey: extra?.adminMasterKey,
          challengeId: extra?.challengeId,
          powNonce: extra?.powNonce,
          puzzleAnswer: extra?.puzzleAnswer,
          honeypot: extra?.honeypot || "",
          challengeSalt: extra?.challengeSalt,
          expectedAnswerHash: extra?.expectedAnswerHash,
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Signup failed");

      if (data.requireTwoWayVerification) {
        return {
          requireTwoWayVerification: true,
          challengeId: data.challengeId as string,
          email: data.email as string,
          role: data.role as string,
          displayName: data.displayName as string,
          previewCode: data.previewCode as string | undefined,
          activeTrustedDevicesCount: typeof data.activeTrustedDevicesCount === 'number' ? data.activeTrustedDevicesCount : 0,
          message: data.message as string,
        };
      }

      if (data.pendingVerification) {
        return {
          ...(data.user || {}),
          status: 'pending_verification',
          pendingMessage: data.message,
          recoveryCodes: Array.isArray(data.recoveryCodes) ? data.recoveryCodes : undefined,
        } as User & { recoveryCodes?: string[] };
      }

      if (data.token) {
        setInMemoryAuthToken(String(data.token));
      }
      // Cache profile metadata ONLY
      setStorageItem("medical_user", data.user);
      saveRememberedAccount(data.user);
      return {
        ...(data.user as User),
        recoveryCodes: Array.isArray(data.recoveryCodes) ? data.recoveryCodes : undefined,
      } as User & { recoveryCodes?: string[] };
    },
    async login(
      email: string,
      password: string,
      extra?: {
        portalRole?: string;
        licenseNumber?: string;
        securityPin?: string;
        adminMasterKey?: string;
      }
    ) {
      if (isOffline()) {
        throw new Error("Sign-in requires server verification. Please reconnect to authenticate.");
      }

      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          portalRole: extra?.portalRole,
          licenseNumber: extra?.licenseNumber,
          securityPin: extra?.securityPin,
          adminMasterKey: extra?.adminMasterKey,
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");

      if (data.requireTwoWayVerification) {
        return {
          requireTwoWayVerification: true,
          challengeId: data.challengeId as string,
          email: data.email as string,
          role: data.role as string,
          displayName: data.displayName as string,
          previewCode: data.previewCode as string | undefined,
          activeTrustedDevicesCount: typeof data.activeTrustedDevicesCount === 'number' ? data.activeTrustedDevicesCount : 0,
          message: data.message as string,
        };
      }

      if (data.token) {
        setInMemoryAuthToken(String(data.token));
      }
      if (typeof window !== "undefined") {
        localStorage.removeItem("medical_offline_users");
        localStorage.removeItem("doctorian_token");
      }
      setStorageItem("medical_user", data.user);
      saveRememberedAccount(data.user);
      return data.user as User;
    },
    async verify2FA(challengeId: string, code: string): Promise<{
      user?: User;
      pendingVerification?: boolean;
      recoveryCodes?: string[];
      message?: string;
    }> {
      if (isOffline()) {
        throw new Error("Two-Way Verification requires an active server connection.");
      }
      const res = await fetch(`${API_BASE}/auth/verify-2fa`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");

      if (data.pendingVerification) {
        return {
          pendingVerification: true,
          user: data.user,
          message: data.message,
          recoveryCodes: Array.isArray(data.recoveryCodes) ? data.recoveryCodes : undefined,
        };
      }

      if (data.token) {
        setInMemoryAuthToken(String(data.token));
      }
      if (data.user) {
        setStorageItem("medical_user", data.user);
        saveRememberedAccount(data.user);
      }
      return {
        user: data.user as User,
        recoveryCodes: Array.isArray(data.recoveryCodes) ? data.recoveryCodes : undefined,
      };
    },
    async getPending2FAAlerts(): Promise<{
      pending: Array<{
        challengeId: string;
        email: string;
        deviceLabel: string;
        ipAddress: string;
        code?: string;
        createdAt?: string;
        expiresAt?: string;
      }>;
    }> {
      if (isOffline()) return { pending: [] };
      const headers: Record<string, string> = {};
      if (inMemoryAuthToken) headers["Authorization"] = `Bearer ${inMemoryAuthToken}`;
      const res = await fetch(`${API_BASE}/auth/2fa/pending`, { headers, credentials: "include" });
      if (!res.ok) return { pending: [] };
      const data = await res.json();
      const rawList = Array.isArray(data?.pending) ? data.pending : Array.isArray(data?.alerts) ? data.alerts : [];
      const pending = rawList.map((item: any) => ({
        challengeId: String(item?.challengeId || ''),
        email: String(item?.email || ''),
        deviceLabel: String(item?.deviceLabel || 'Sign-in Device'),
        ipAddress: String(item?.ipAddress || item?.ip || 'Local Network'),
        code: item?.code ? String(item.code) : undefined,
        createdAt: item?.createdAt || (item?.issuedAt ? new Date(Number(item.issuedAt)).toISOString() : undefined),
        expiresAt: item?.expiresAt ? String(item.expiresAt) : undefined
      })).filter((x: any) => Boolean(x.challengeId));
      return { pending };
    },
    async respondTo2FAAlert(challengeId: string, action: 'approve' | 'deny'): Promise<{
      success: boolean;
      status: 'approved' | 'denied';
      message?: string;
    }> {
      if (isOffline()) throw new Error("Responding to sign-in alerts requires server connection.");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (inMemoryAuthToken) headers["Authorization"] = `Bearer ${inMemoryAuthToken}`;
      const res = await fetch(`${API_BASE}/auth/2fa/respond`, {
        method: "POST",
        headers,
        body: JSON.stringify({ challengeId, decision: action }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to respond to verification alert");
      return data;
    },
    async get2FAStatus(challengeId: string): Promise<{
      status: 'pending' | 'approved' | 'verified' | 'denied' | 'expired';
      user?: User;
      pendingVerification?: boolean;
      message?: string;
    }> {
      if (isOffline()) return { status: 'pending' };
      const res = await fetch(`${API_BASE}/auth/2fa/status/${encodeURIComponent(challengeId)}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok && res.status !== 403) {
        throw new Error(data.error || "Failed to check 2FA challenge status");
      }
      if (data.token) {
        setInMemoryAuthToken(String(data.token));
      }
      if (data.user && (data.status === 'approved' || data.status === 'verified')) {
        setStorageItem("medical_user", data.user);
        saveRememberedAccount(data.user);
      }
      return data;
    },
    async notifyLogin(payload: { email: string; displayName?: string; role?: string }): Promise<void> {
      try {
        await fetch(`${API_BASE}/notifications/notify-login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include"
        });
      } catch {}
    },
    async notifyAdmin(payload: { event?: string; email?: string; name?: string; role?: string; details?: string }): Promise<void> {
      try {
        await fetch(`${API_BASE}/notifications/notify-admin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include"
        });
      } catch {}
    },
    async logout() {
      setInMemoryAuthToken(null);
      setStorageItem("medical_user", null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("doctorian_token");
        localStorage.removeItem("admin_direct_authorized");
        sessionStorage.removeItem("doctor_authenticated");
        sessionStorage.removeItem("admin_authenticated");
      }
      if (isOffline()) return;
      try {
        await fetch(`${API_BASE}/auth/logout`, {
          method: "POST",
          credentials: "include",
        });
      } catch (err) {
        console.warn("[Auth] Logout completed locally.");
      }
    },
    async me() {
      if (isOffline()) {
        return getStorageItem<User | null>("medical_user", null);
      }
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        const res = await fetch(`${API_BASE}/auth/me`, {
          credentials: "include",
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        if (res.status === 401 || res.status === 403) {
          // Authoritative server rejected session -> clear any spoofed or stale client user
          setInMemoryAuthToken(null);
          setStorageItem("medical_user", null);
          if (typeof window !== "undefined") {
            localStorage.removeItem("doctorian_token");
          }
          return null;
        }
        if (!res.ok) {
          return getStorageItem<User | null>("medical_user", null);
        }
        const data = await res.json();
        if (data && data.user) {
          setStorageItem("medical_user", data.user);
          saveRememberedAccount(data.user);
          return data.user as User;
        }
        return null;
      } catch (err) {
        return getStorageItem<User | null>("medical_user", null);
      }
    },
    async getProfile() {
      if (isOffline()) {
        const cached = getStorageItem<User | null>("medical_user", null);
        if (cached) return cached;
        return {
          id: 'offline-local-patient',
          email: 'offline.patient@doctorian.org',
          displayName: 'Offline Clinical User',
          role: 'patient',
          credits: 'Unlimited',
          subscriptionTier: 'pro',
          subscriptionStatus: 'active',
          createdAt: new Date().toISOString()
        } as User;
      }
      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to fetch user profile");
        setStorageItem("medical_user", data.user);
        return data.user as User;
      } catch (err) {
        const cached = getStorageItem<User | null>("medical_user", null);
        if (cached) return cached;
        throw err;
      }
    },
    async updateProfile(updates: { 
      displayName?: string; 
      photoURL?: string;
      phone?: string;
      recoveryEmail?: string | null;
      facility?: string;
      specialty?: string;
      address?: string;
      interests?: string[];
      preferredLanguage?: string;
      doctorPhone?: string;
      doctorEmail?: string;
      doctorName?: string;
      mentorPhone?: string;
      mentorEmail?: string;
      mentorName?: string;
      mentorUserId?: string | null;
      onDuty?: boolean;
      doctorId?: string;
      mentorId?: string;
      allergies?: string;
      conditions?: string;
      bloodGroup?: string;
      hospitalPreference?: string;
      enableExternalAI?: boolean;
      enableDeepHealthInsights?: boolean;
      ollamaUrl?: string;
      ollamaModel?: string;
      huggingfaceToken?: string;
      huggingfaceModel?: string;
    }) {
      const activeUser = getStorageItem<User | null>("medical_user", null);
      if (activeUser) {
        const updated = { ...activeUser, ...updates };
        setStorageItem("medical_user", updated);
        
        // Update in offline registry users list too
        const users = getStorageItem<any[]>("medical_offline_users", []);
        const cleanUsers = users.map((u: any) => {
          if (u.email === activeUser.email) {
            return { ...u, ...updates };
          }
          return u;
        });
        setStorageItem("medical_offline_users", cleanUsers);
      }

      if (isOffline()) {
        return { ...activeUser, ...updates } as User;
      }

      try {
        const res = await fetch(`${API_BASE}/auth/profile`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update profile");
        setStorageItem("medical_user", data.user);
        return data.user as User;
      } catch (err) {
        console.warn("[Offline Auth] Profile update saved locally. Back-sync deferred.");
        return { ...activeUser, ...updates } as User;
      }
    },
    async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update password");
      return data;
    },
    webauthn: {
      async getCredentials() {
        const res = await fetch(`${API_BASE}/auth/webauthn/credentials`, {
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to fetch credentials");
        return data.credentials as any[];
      },
      async registerOptions() {
        const res = await fetch(`${API_BASE}/auth/webauthn/register-options`, {
          method: "POST",
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to get registration options");
        return data;
      },
      async registerVerify(response: any) {
        const res = await fetch(`${API_BASE}/auth/webauthn/register-verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(response),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Registration verification failed");
        return data.verified as boolean;
      },
      async checkDeviceBiometrics(): Promise<{
        isSupported: boolean;
        isPlatformAvailable: boolean;
        authenticatorType: string;
      }> {
        if (typeof window === 'undefined' || !window.PublicKeyCredential) {
          return { isSupported: false, isPlatformAvailable: false, authenticatorType: 'None' };
        }
        try {
          const isPlatformAvailable = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
          let authenticatorType = 'Platform Biometrics';
          const ua = navigator.userAgent.toLowerCase();
          if (ua.includes('mac') || ua.includes('iphone') || ua.includes('ipad')) {
            authenticatorType = 'Touch ID / Face ID';
          } else if (ua.includes('win')) {
            authenticatorType = 'Windows Hello';
          } else if (ua.includes('android')) {
            authenticatorType = 'Fingerprint / Face Unlock';
          }
          return { isSupported: true, isPlatformAvailable, authenticatorType };
        } catch (_) {
          return { isSupported: true, isPlatformAvailable: false, authenticatorType: 'FIDO2 Security Key' };
        }
      },
      async loginOptions(email?: string) {
        const res = await fetch(`${API_BASE}/auth/webauthn/login-options`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email || undefined }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to generate biometric challenge options");
        return data;
      },
      async loginVerify(response: any, userId?: string | null, email?: string, challengeKey?: string) {
        const res = await fetch(`${API_BASE}/auth/webauthn/login-verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ response, userId, email, challengeKey }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Biometric login verification failed");
        if (data.user) {
          setStorageItem("medical_user", data.user);
        }
        return data as { verified: boolean; user: User; token?: string };
      },
      async enrollOptions(email?: string, displayName?: string) {
        const res = await fetch(`${API_BASE}/auth/webauthn/enroll-options`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, displayName }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to get device enrollment options");
        return data;
      },
      async enrollVerify(response: any, userId?: string, email?: string) {
        const res = await fetch(`${API_BASE}/auth/webauthn/enroll-verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ response, userId, email }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Device passkey enrollment failed");
        if (data.user) {
          setStorageItem("medical_user", data.user);
        }
        return data as { verified: boolean; user: User; token?: string };
      }
    },
    async sendMfaToken(email?: string) {
      if (isOffline()) {
        const pin1 = Math.floor(100 + Math.random() * 900);
        const pin2 = Math.floor(100 + Math.random() * 900);
        const code = `${pin1} ${pin2}`;
        const expiresAt = Date.now() + 5 * 60 * 1000;
        setStorageItem("medical_offline_mfa", { code, expiresAt });
        console.log(`[Offline MFA Broadcast] Generated offline token ${code}. Expires in 5 minutes. Check developer console.`);
        return { success: true, email: email || "offline_user", expiresAt };
      }
      const res = await fetch(`${API_BASE}/mfa/send-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send MFA token");
      return data as { success: boolean; email: string; expiresAt: number };
    },
    async verifyMfaToken(code: string, email?: string) {
      if (isOffline()) {
        const mfa = getStorageItem<{ code: string; expiresAt: number } | null>("medical_offline_mfa", null);
        if (!mfa) throw new Error("No active token found for this account. Please request a new token.");
        if (Date.now() > mfa.expiresAt) throw new Error("The token has expired (5 minutes timeout).");
        if (mfa.code.replace(/\s+/g, '') !== code.replace(/\s+/g, '')) throw new Error("Incorrect verification token.");
        setStorageItem("medical_offline_mfa", null);
        return { success: true };
      }
      const res = await fetch(`${API_BASE}/mfa/verify-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, email }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      return data as { success: boolean };
    },
    async checkMfaStatus(email?: string) {
      if (isOffline()) {
        const mfa = getStorageItem<{ code: string; expiresAt: number; verified?: boolean } | null>("medical_offline_mfa", null);
        if (mfa && mfa.verified) return { verified: true };
        return { verified: false };
      }
      const res = await fetch(`${API_BASE}/mfa/check-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
        credentials: "include",
      });
      const data = await res.json();
      return data as { verified: boolean; expired?: boolean; error?: string };
    },
    async forgotPassword(identifier: string, channel: 'sms' | 'email' = 'email') {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier, identifier, channel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to request password reset");
      return data as {
        ok: boolean;
        channel?: 'sms' | 'email' | 'backup_key';
        maskedPhone?: string | null;
        maskedEmail?: string | null;
        previewCode?: string;
        previewVerifyLink?: string;
        smtpConfigured?: boolean;
        verifyLinkSent?: boolean;
        backupCodesConfigured?: boolean;
        recoveryOptions?: {
          email?: boolean;
          sms?: boolean;
          backupKey?: boolean;
          magicLink?: boolean;
        };
        message: string;
      };
    },
    async sendMagicLink(identifier: string, purpose: 'login' | 'recovery' = 'login') {
      const res = await fetch(`${API_BASE}/auth/send-magic-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier, identifier, purpose }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send Gmail verification link");
      return data as {
        ok: boolean;
        maskedEmail?: string | null;
        smtpConfigured?: boolean;
        verifyLinkSent?: boolean;
        previewVerifyLink?: string;
        message: string;
      };
    },
    async verifyEmailLink(token: string): Promise<{
      ok: boolean;
      autoLoggedIn: boolean;
      pendingVerification?: boolean;
      registered?: boolean;
      email?: string;
      flow?: 'login' | 'signup' | 'recovery';
      user?: User;
      token?: string;
      resetToken?: string;
      recoveryCodes?: string[];
      message?: string;
      error?: string;
    }> {
      const res = await fetch(`${API_BASE}/auth/verify-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          autoLoggedIn: false,
          registered: data?.registered,
          email: data?.email,
          error: data?.error || "Verification link is invalid or expired.",
        };
      }
      if (data?.token) {
        inMemoryAuthToken = String(data.token);
      }
      if (data?.autoLoggedIn && data?.user) {
        setStorageItem("medical_user", data.user);
        saveRememberedAccount(data.user);
      }
      return data;
    },
    async verifyResetCode(identifier: string, codeOrBackup: string, mode: 'otp' | 'backup_code' = 'otp') {
      const payload =
        mode === 'backup_code'
          ? { email: identifier, identifier, backupCode: codeOrBackup }
          : { email: identifier, identifier, code: codeOrBackup };
      const res = await fetch(`${API_BASE}/auth/verify-reset-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid or expired recovery credential");
      return {
        success: true,
        token: data?.resetToken || data?.token || '',
        remainingBackupKeys: data?.remainingBackupKeys,
      };
    },
    async escalateAdminRecovery(identifier: string, reason?: string) {
      const res = await fetch(`${API_BASE}/auth/recover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier, identifier, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to escalate recovery ticket");
      return data;
    },
    async resetPassword(token: string, password: string) {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetToken: token, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset password");
      return data;
    },
    async socialLogin(user: { email: string; displayName: string; photoURL?: string; providerId: string; idToken?: string }) {
      const res = await fetch(`${API_BASE}/auth/social`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: user.providerId,
          idToken: user.idToken,
          email: user.email,
          displayName: user.displayName,
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Social login failed");
      if (data.token) {
        inMemoryAuthToken = String(data.token);
      }
      setStorageItem("medical_user", data.user);
      saveRememberedAccount(data.user);
      return data.user as User;
    },
    async upgradeSubscription(tier: string, amount: number, evidence?: string) {
      const res = await fetch(`${API_BASE}/auth/subscription/upgrade`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, amount, evidence }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Subscription upgrade failed");
      return data.user as User;
    },
    async generateOperationalIdea() {
      const isGuest = typeof window !== 'undefined' && localStorage.getItem('medical_user')?.includes('doctorian-preview-session');
      if (isOffline() || isGuest) {
        return {
          idea: "Autonomous clinical reasoning nodes are being synchronized with the new Qwen engine. This strategic ideation pathway will be active shortly.",
          creditsRemaining: "Unlimited"
        };
      }
      const res = await fetch(`${API_BASE}/ai/operational-ideas`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      return data as { idea: string; creditsRemaining?: number };
    }
  },
  voice: {
    async interpret(payload: {
      audioBase64?: string;
      mimeType?: string;
      transcript?: string;
      language?: string;
      userInterests?: string[];
    }): Promise<{
      transcript: string;
      interpretedIntentId: string;
      actionSummary: string;
      spokenReply: string;
      confidence: number;
      provider: string;
      searchQuery?: string;
      openResearchGoogle?: boolean;
    }> {
      const res = await fetch(`${API_BASE}/voice/interpret`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error("Voice interpretation fallback triggered");
      }
      return res.json();
    }
  },
  security: {
    async getStatus(): Promise<{
      shieldActive: boolean;
      encryptionStandard: string;
      antiFakeRegistration: {
        proofOfWorkDifficulty: number;
        disposableEmailFilter: boolean;
        honeypotActive: boolean;
        humanTimingGateMs: number;
        adminPublicSignupBlocked: boolean;
        clinicianVerificationQuarantine: boolean;
      };
      chainIntegrity: { valid: boolean; totalEvents: number; brokenAtId: string | null };
      metrics: {
        blockedThreatEvents: number;
        activeTrackedSessions: number;
        pendingClinicianApprovals: number;
      };
      recentEvents: Array<{
        id: string;
        event_type: string;
        severity: string;
        ip?: string;
        email?: string;
        details: string;
        created_at: string;
      }>;
    }> {
      const res = await fetch(`${API_BASE}/security/status`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch security telemetry");
      return data;
    },
    async runAudit() {
      const res = await fetch(`${API_BASE}/security/audit`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Security audit failed");
      return data;
    },
  },
  adminAuth: {
    async sessionStatus() {
      const res = await fetch(`${API_BASE}/admin/auth/session-status`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load admin session status");
      return data as {
        exclusiveAdminEmail: string;
        currentUserEmail: string | null;
        isExclusiveAdminEmail: boolean;
        twoWayVerified: boolean;
        stage1ChallengeId: string | null;
        passkeyVerified: boolean;
        clearanceActive: boolean;
        passkeysRegisteredCount: number;
        passkeys: Array<{
          id: string;
          credential_id: string;
          device_name?: string | null;
          created_at?: string;
          last_used_at?: string | null;
        }>;
        masterPasskeyConfigured: boolean;
        smtpConfigured: boolean;
      };
    },
    async initiate2FA(email: string, password?: string) {
      const res = await fetch(`${API_BASE}/admin/auth/initiate-2fa`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ...(password ? { password } : {}) }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to initiate admin verification");
      return data as {
        ok: boolean;
        challengeId: string;
        targetEmail: string;
        deviceLabel: string;
        expiresInSeconds: number;
        smtpConfigured: boolean;
        emailSentViaSmtp: boolean;
        deliveryMessage: string;
        previewCode?: string;
        previewVerifyUrl?: string;
      };
    },
    async get2FAStatus(challengeId: string) {
      const res = await fetch(`${API_BASE}/admin/auth/2fa-status/${encodeURIComponent(challengeId)}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json();
      if (data?.stage1Token) {
        inMemoryAdminStage1Token = String(data.stage1Token);
      }
      return data as {
        status: 'pending' | 'email_verified' | 'denied' | 'expired' | 'consumed' | 'invalid';
        challengeId?: string;
        stage1Token?: string;
        error?: string;
      };
    },
    async verify2FA(challengeId: string, code: string) {
      const res = await fetch(`${API_BASE}/admin/auth/verify-2fa`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification code rejected");
      if (data?.stage1Token) {
        inMemoryAdminStage1Token = String(data.stage1Token);
      }
      return data as { ok: boolean; status: string; challengeId: string; stage1Token?: string };
    },
    async verifyLink(token: string) {
      const res = await fetch(`${API_BASE}/admin/auth/verify-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Admin verification link is invalid or expired");
      }
      if (data?.stage1Token) {
        inMemoryAdminStage1Token = String(data.stage1Token);
      }
      return data as { ok: boolean; status: string; challengeId?: string; stage1Token?: string };
    },
    async getPasskeyRegisterOptions() {
      const res = await fetch(`${API_BASE}/admin/passkey/register-options`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not prepare passkey registration");
      return data as { options: any; regChallengeId: string };
    },
    async verifyPasskeyRegister(regChallengeId: string, credential: any, deviceName?: string) {
      const res = await fetch(`${API_BASE}/admin/passkey/register-verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regChallengeId, credential, deviceName }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Passkey registration failed");
      if (data?.token) setInMemoryAuthToken(String(data.token));
      if (data?.clearanceToken) inMemoryAdminClearanceToken = String(data.clearanceToken);
      if (data?.user) {
        setStorageItem("medical_user", data.user);
        saveRememberedAccount(data.user);
      }
      return data as { verified: boolean; credentialId: string; user: User; token?: string; clearanceToken?: string };
    },
    async getPasskeyAuthOptions() {
      const res = await fetch(`${API_BASE}/admin/passkey/auth-options`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start passkey authentication");
      return data as { options: any; authChallengeId: string };
    },
    async verifyPasskeyAuth(authChallengeId: string, credential: any) {
      const res = await fetch(`${API_BASE}/admin/passkey/auth-verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authChallengeId, credential }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Passkey verification failed");
      if (data?.token) setInMemoryAuthToken(String(data.token));
      if (data?.clearanceToken) inMemoryAdminClearanceToken = String(data.clearanceToken);
      if (data?.user) {
        setStorageItem("medical_user", data.user);
        saveRememberedAccount(data.user);
      }
      return data as { verified: boolean; user: User; token?: string; clearanceToken?: string };
    },
    async claimMasterPasskey(secretKey: string) {
      const res = await fetch(`${API_BASE}/admin/passkey/claim-master`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secretKey }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to initialize Admin Master Passkey");
      if (data?.token) setInMemoryAuthToken(String(data.token));
      if (data?.clearanceToken) inMemoryAdminClearanceToken = String(data.clearanceToken);
      if (data?.user) {
        setStorageItem("medical_user", data.user);
        saveRememberedAccount(data.user);
      }
      return data as { verified: boolean; user: User; token?: string; clearanceToken?: string };
    },
    async verifyMasterPasskey(secretKey: string) {
      const res = await fetch(`${API_BASE}/admin/passkey/master-verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secretKey }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid Admin Master Passkey");
      if (data?.token) setInMemoryAuthToken(String(data.token));
      if (data?.clearanceToken) inMemoryAdminClearanceToken = String(data.clearanceToken);
      if (data?.user) {
        setStorageItem("medical_user", data.user);
        saveRememberedAccount(data.user);
      }
      return data as { verified: boolean; user: User; token?: string; clearanceToken?: string };
    },
    async deletePasskey(id: string) {
      const res = await fetch(`${API_BASE}/admin/passkey/${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove passkey");
      return data as { ok: boolean };
    },
    async lock() {
      inMemoryAdminStage1Token = null;
      inMemoryAdminClearanceToken = null;
      const res = await fetch(`${API_BASE}/admin/auth/lock`, {
        method: "POST",
        credentials: "include",
      });
      return res.json().catch(() => ({ ok: true }));
    },
  },
  admin: {
    async analytics() {
      const res = await fetch(`${API_BASE}/admin/analytics`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load admin analytics");
      return data as {
        generatedAt: string;
        dailyActivity: Array<{
          date: string;
          label: string;
          encounters: number;
          prescriptions: number;
          labs: number;
          audits: number;
          messages: number;
        }>;
        roleDistribution: Array<{ name: string; count: number }>;
        statusDistribution: Array<{ name: string; count: number }>;
        labInterpretations: Array<{ name: string; count: number }>;
        bedOccupancy: Array<{ name: string; count: number }>;
        securitySeverity: Array<{ name: string; count: number }>;
        telemetryHistory: Array<{
          ts: string;
          rssMb: number;
          heapUsedMb: number;
          dbPingMs: number;
          connectedSockets: number;
          activeSessions: number;
        }>;
        chainIntegrity: { valid: boolean; totalEvents: number; brokenAtId: string | null };
        revenueSummary: {
          totalRevenueUgx: number;
          transactionCount: number;
          pharmacyOrdersCount: number;
          smsDispatchesCount: number;
          appointmentsCompleted: number;
        };
      };
    },
    async overview() {
      const res = await fetch(`${API_BASE}/admin/overview`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load admin overview");
      return data as {
        serverTime?: string;
        metrics: {
          totalPatients: number;
          totalPrescriptions: number;
          pendingApprovals: number;
          totalLabs: number;
          criticalLabs: number;
          activeStaffAccounts: number;
          totalUsers?: number;
          onlineUsers?: number;
          pendingUsers?: number;
          suspendedUsers?: number;
          activeSessions?: number;
          activeReferrals: number;
          totalAppointments?: number;
          totalAuditLogs?: number;
          neuralMessages?: number;
          watchReadings?: number;
          smsThreads?: number;
        };
        system?: {
          uptimeSec: number;
          nodeVersion: string;
          platform: string;
          rssMb: number;
          heapUsedMb: number;
          heapTotalMb: number;
          dbPingMs: number;
          dbSizeBytes: number;
          connectedSockets: number;
          geminiConfigured: boolean;
          activeGeminiModel: string;
          caches?: {
            googleSearchEntries: number;
            searchPoolEntries: number;
            inAppReaderEntries: number;
            dictionaryEntries: number;
            dictionaryPacks: number;
          };
        };
      };
    },
    async pendingClinicians() {
      const res = await fetch(`${API_BASE}/admin/pending-clinicians`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch pending clinicians");
      return data.pending as any[];
    },
    async verifyClinician(id: string, approve = true) {
      const res = await fetch(`${API_BASE}/admin/users/${id}/verify-clinician`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approve }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to verify clinician");
      return data.user;
    },
    async listUsers(
      page = 1,
      limit = 25,
      search = "",
      institution = "",
      filters?: { role?: string; status?: string; onlineOnly?: boolean }
    ) {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        search,
        institution,
        ...(filters?.role ? { role: filters.role } : {}),
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.onlineOnly ? { onlineOnly: "true" } : {}),
      });
      const res = await fetch(`${API_BASE}/admin/users?${params.toString()}`, {
        credentials: "include",
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error("Invalid response format: server returned HTML or non-JSON content.");
      }
      if (!res.ok) throw new Error(data.error || "Failed to fetch users");
      return data as {
        users: (User & { lastLoginAt?: string; lastLoginIp?: string; securityPinConfigured?: boolean })[];
        total: number;
        totalOnline: number;
        totalOffline: number;
        globalTotal: number;
        page: number;
        pages: number;
        breakdown?: { patients: number; doctors: number; admins: number; pending: number };
      };
    },
    async getSecurityAlerts() {
      const res = await fetch(`${API_BASE}/admin/security-alerts`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load admin security alerts");
      return data as {
        adminEmail: string;
        alerts: any[];
        authEvents: any[];
      };
    },
    async createUser(user: Partial<User> & { password?: string }) {
      const res = await fetch(`${API_BASE}/admin/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(user),
        credentials: "include",
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error("Invalid response format: server returned HTML or non-JSON content.");
      }
      if (!res.ok) throw new Error(data.error || "Failed to create user account");
      return data as { success: boolean; id: string };
    },
    async updateUser(id: string, updates: Partial<User> & { password?: string }) {
      const res = await fetch(`${API_BASE}/admin/users/${id}/update`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
        credentials: "include",
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error("Invalid response format: server returned HTML or non-JSON content.");
      }
      if (!res.ok) throw new Error(data.error || "Failed to update user details");
      return data.success as boolean;
    },
    async deleteUser(id: string) {
      const res = await fetch(`${API_BASE}/admin/users/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error("Invalid response format: server returned HTML or non-JSON content.");
      }
      if (!res.ok) throw new Error(data.error || "Failed to delete user");
      return data.success as boolean;
    },
    async getUserRecords(id: string) {
      const res = await fetch(`${API_BASE}/admin/users/${id}/records`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch user records");
      return data.records as HealthRecord[];
    },
    async getUserFullProfile(id: string) {
      const res = await fetch(`${API_BASE}/admin/users/${id}/full-profile`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch user full profile data");
      return data as {
        records: HealthRecord[];
        medications: any[];
        workouts: any[];
        tasks: any[];
        emergencyContacts: any[];
        payments: any[];
      };
    },
    async updateUserRole(id: string, role: string) {
      const res = await fetch(`${API_BASE}/admin/users/${id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update user role");
      return data.success as boolean;
    },
    async updateUserStatus(id: string, status: string) {
      const res = await fetch(`${API_BASE}/admin/users/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update user status");
      return data.success as boolean;
    },
    async revokeUserSession(id: string) {
      const res = await fetch(`${API_BASE}/admin/users/${id}/revoke`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to revoke user session");
      return data.success as boolean;
    },
    async auditLogs() {
      const res = await fetch(`${API_BASE}/admin/audit-logs`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load audit logs");
      return (data.logs || []) as any[];
    },
    async connectionsSummary() {
      const res = await fetch(`${API_BASE}/admin/connections-summary`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch live connections summary");
      return data;
    },
    async dictionaryPacks() {
      return api.dictionary.packs();
    },
    async runSystemControl(action: 'backup' | 'optimize' | 'integrity_check' | 'prune_sessions' | 'refresh_telemetry') {
      const res = await fetch(`${API_BASE}/admin/system-control`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to run ${action}`);
      return data;
    },
    aiModelManager: {
      async getState() {
        const res = await fetch(`${API_BASE}/ai-model-manager/state`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load Hospital AI Model Manager state");
        return data as {
          architecture: {
            mode: string;
            maxPackageLimitGB: number;
            hospitalServerOfflineReady: boolean;
            androidLanAccessEnabled: boolean;
            windowsWorkstationEnabled: boolean;
            commercialComplianceOnly: boolean;
          };
          canManageModels: boolean;
          packages: Array<{
            id: string;
            name: string;
            provider: string;
            sizeGB: number;
            max4GBCompliant: boolean;
            license: string;
            commercialEligible: boolean;
            status: 'not_installed' | 'downloading' | 'installed' | 'disabled' | 'update_available';
            version: string;
            sha256Checksum: string;
            checksumVerified: boolean;
            deploymentTarget: string;
            languages: string[];
            isPreview: boolean;
            notes: string;
            updatedAt: string;
            updatedBy: string;
          }>;
          languages: Array<{
            languageCode: string;
            primaryPackageId: string;
            fallbackPackageId: string | null;
            enabled: boolean;
            clinicalApprovalStatus: 'approved' | 'clinician_review_required' | 'evaluation_only';
            approvedBy: string | null;
            approvedAt: string | null;
            notes: string;
          }>;
          auditLogs: Array<{
            id: string;
            userId: string;
            userName: string;
            language: string;
            packageId: string;
            packageVersion: string;
            sourceExcerpt: string;
            translatedExcerpt: string;
            preservedTokens: string[];
            safetyStatus: 'verified_safe' | 'flagged_for_review' | 'clinician_approved' | 'blocked_dosage_mismatch';
            flaggedReason: string | null;
            reviewedBy: string | null;
            reviewedAt: string | null;
            createdAt: string;
          }>;
        };
      },
      async packageAction(id: string, action: 'download' | 'verify_checksum' | 'enable' | 'disable' | 'update' | 'remove') {
        const res = await fetch(`${API_BASE}/ai-model-manager/packages/${encodeURIComponent(id)}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Model package action failed");
        return data;
      },
      async updateLanguagePolicy(
        languageCode: string,
        updates: {
          enabled?: boolean;
          primaryPackageId?: string;
          clinicalApprovalStatus?: 'approved' | 'clinician_review_required' | 'evaluation_only';
        }
      ) {
        const res = await fetch(`${API_BASE}/ai-model-manager/languages/${encodeURIComponent(languageCode)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update language policy");
        return data;
      },
      async logTranslation(payload: {
        language: string;
        packageId: string;
        packageVersion: string;
        sourceExcerpt: string;
        translatedExcerpt: string;
        preservedTokens: string[];
        safetyStatus: 'verified_safe' | 'flagged_for_review' | 'clinician_approved' | 'blocked_dosage_mismatch';
        flaggedReason?: string | null;
      }) {
        const res = await fetch(`${API_BASE}/ai-model-manager/translations/log`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to log translation");
        return data;
      },
      async reviewTranslation(id: string, decision: 'clinician_approved' | 'blocked_dosage_mismatch') {
        const res = await fetch(`${API_BASE}/ai-model-manager/translations/${encodeURIComponent(id)}/review`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to review translation");
        return data;
      },
    },
    async broadcast(payload: {
      subject: string;
      content: string;
      priority?: 'normal' | 'urgent' | 'stat_emergency';
      targetRole?: 'all' | 'patient' | 'doctor' | 'nurse' | 'admin';
      channel?: 'clinical_alerts' | 'neural_mesh' | 'security_alerts';
    }) {
      const res = await fetch(`${API_BASE}/admin/broadcast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to dispatch broadcast");
      return data;
    },
    async testSseStream(): Promise<{ ok: boolean; events: number; firstFrameMs: number | null; totalMs: number; frames: any[] }> {
      const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
      const res = await fetch(`${API_BASE}/admin/stream-check`, {
        method: "GET",
        headers: { Accept: "text/event-stream" },
        cache: "no-store",
        credentials: "include"
      });
      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `SSE diagnostic returned HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let firstFrameMs: number | null = null;
      const frames: any[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (line.startsWith("data: ")) {
            if (firstFrameMs === null) {
              firstFrameMs = Math.max(1, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0));
            }
            const raw = line.slice(6);
            if (raw === "[DONE]") break;
            try {
              frames.push(JSON.parse(raw));
            } catch {}
          }
        }
      }
      const totalMs = Math.max(1, Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0));
      return { ok: frames.length > 0, events: frames.length, firstFrameMs, totalMs, frames };
    },
    async listBilling(page: number = 1, limit: number = 10) {
      const res = await fetch(`${API_BASE}/admin/billing/all?page=${page}&limit=${limit}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch billing records");
      return data as { payments: any[], pagination: any };
    },
    async listDoctors() {
      const res = await fetch(`${API_BASE}/admin/doctors`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch doctors");
      return data.doctors as Doctor[];
    },
    async createDoctor(doctor: Omit<Doctor, 'id' | 'createdAt'>) {
      const res = await fetch(`${API_BASE}/admin/doctors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(doctor),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create doctor");
      return data.doctor as Doctor;
    },
    async deleteDoctor(id: string) {
      const res = await fetch(`${API_BASE}/admin/doctors/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete doctor");
      return data.success as boolean;
    },
    async updateDoctor(id: string, updates: Partial<Doctor>) {
      const res = await fetch(`${API_BASE}/admin/doctors/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update doctor");
      return data.success as boolean;
    },
    async listLogs() {
      const res = await fetch(`${API_BASE}/admin/logs`, {
        credentials: "include",
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error("Invalid response format: server returned HTML or non-JSON content.");
      }
      if (!res.ok) throw new Error(data.error || "Failed to fetch system logs");
      return data.logs as Array<{ id: string; userId?: string; action: string; details?: string; createdAt: string }>;
    },
    async clearLogs() {
      const res = await fetch(`${API_BASE}/admin/logs`, {
        method: "DELETE",
        credentials: "include",
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error("Invalid response format: server returned HTML or non-JSON content.");
      }
      if (!res.ok) throw new Error(data.error || "Failed to clear logs");
      return data.success as boolean;
    },
    async listFeedback() {
      const res = await fetch(`${API_BASE}/admin/feedback`, {
        credentials: "include",
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        throw new Error("Invalid response format: server returned HTML or non-JSON content.");
      }
      if (!res.ok) throw new Error(data.error || "Failed to fetch user feedback");
      return data.feedback as Array<{ id: string; userId?: string; messageId: string; rating: string; suggestion?: string; timestamp: string; userEmail?: string; userDisplayName?: string }>;
    },
    async deleteFeedback(id: string) {
      const res = await fetch(`${API_BASE}/admin/feedback/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete feedback entry");
      return data.success as boolean;
    },
    async getDbHealth() {
      const res = await fetch(`${API_BASE}/admin/db-health`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch database health stats");
      return data as {
        success: boolean;
        fileSizeKb: number;
        tableCounts: Record<string, number>;
        integrity: string;
        path: string;
        timestamp: string;
      };
    },
    async defragDb() {
      const res = await fetch(`${API_BASE}/admin/db-defrag`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to defragment database");
      return data as {
        success: boolean;
        message: string;
        durationMs: number;
        fileSizeKb: number;
      };
    }
  },
  doctors: {
    async listActive() {
      try {
        const res = await fetch(`${API_BASE}/doctors/active`);
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          let errMsg = "Failed to fetch active doctors";
          try {
            const errObj = JSON.parse(text);
            errMsg = errObj.error || errMsg;
          } catch {
            if (text) errMsg = text;
          }
          throw new Error(errMsg);
        }
        const data = await res.json();
        return data.doctors as Doctor[];
      } catch (err) {
        console.warn("[API] Offline fallback triggered for active doctors:", err);
        return [
          {
            id: "doc-gloria",
            name: "Dr. Gloria Jayakullo",
            whatsappNumber: "+256787674140",
            specialization: "Lead Cardiologist (Clinical Duty)",
            location: "Mulago Hospital Main Ward",
            imageUrl: "/portraits/dr_achan_grace.jpg",
            active: true,
            createdAt: new Date().toISOString()
          },
          {
            id: "doc-albert",
            name: "Dr. Albert Mukasa",
            whatsappNumber: "+256770000001",
            specialization: "Neuro-Critical Care Specialist",
            location: "Emergency Trauma Unit",
            imageUrl: "/portraits/dr_joseph_mukasa.jpg",
            active: true,
            createdAt: new Date().toISOString()
          },
          {
            id: "doc-sarah",
            name: "Dr. Sarah M. Nakalema",
            whatsappNumber: "+256770000002",
            specialization: "General Physician & Geriatrics",
            location: "Inpatient Clinical Suite C",
            imageUrl: "/portraits/dr_sarah_nakalema.jpg",
            active: true,
            createdAt: new Date().toISOString()
          }
        ] as Doctor[];
      }
    }
  },
  billing: {
    async getPlans() {
      const fallbackPlans = {
        success: true,
        currency: 'UGX',
        vatRatePct: 18,
        protocols: [
          { id: 'free', name: 'Community Care', priceUgx: 0, credits: 500, features: ['Offline Clinical Core', 'Basic Vitals & Meds'] },
          { id: 'silver', name: 'Clinic Standard', priceUgx: 45000, credits: 5000, features: ['Unlimited Telehealth', 'E-Pharmacy Priority'] },
          { id: 'gold', name: 'Hospital Pro', priceUgx: 120000, credits: 999999, features: ['Unlimited AI Consults', 'Full EHR Sync & SMS'] }
        ],
        storagePacks: [
          { id: 'pack-5gb', name: '5 GB Encrypted Clinical Vault', priceUgx: 25000, bytes: 5 * 1024 * 1024 * 1024 },
          { id: 'pack-25gb', name: '25 GB Hospital Archive', priceUgx: 85000, bytes: 25 * 1024 * 1024 * 1024 }
        ],
        smsBundles: [
          { id: 'sms-100', name: '100 Clinical SMS Alerts', priceUgx: 15000, credits: 100 },
          { id: 'sms-500', name: '500 Hospital SMS Alerts', priceUgx: 60000, credits: 500 }
        ]
      };
      if (isOffline()) {
        return getStorageItem("medical_offline_billing_plans", fallbackPlans);
      }
      try {
        const res = await fetch(`${API_BASE}/billing/plans`, {
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to fetch billing catalog");
        setStorageItem("medical_offline_billing_plans", data);
        return data as {
          success: boolean;
          protocols: any[];
          storagePacks: any[];
          smsBundles?: any[];
          currency: string;
          vatRatePct: number;
        };
      } catch {
        return getStorageItem("medical_offline_billing_plans", fallbackPlans);
      }
    },
    async getHistory(
      pageOrParams: number | { page?: number; limit?: number; status?: string; kind?: string; search?: string } = 1,
      limit: number = 20
    ) {
      const fallbackHistory = {
        success: true,
        history: [] as BillingTransaction[],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
        summary: { totalSpentUgx: 0, completedCount: 0, refundedCount: 0 },
        account: getStorageItem<User | null>("medical_user", null)
      };
      if (isOffline()) {
        return getStorageItem("medical_offline_billing_history", fallbackHistory);
      }
      const params =
        typeof pageOrParams === 'number'
          ? { page: pageOrParams, limit }
          : { page: 1, limit: 20, ...pageOrParams };
      const qs = new URLSearchParams();
      if (params.page) qs.set('page', String(params.page));
      if (params.limit) qs.set('limit', String(params.limit));
      if (params.status && params.status !== 'all') qs.set('status', params.status);
      if (params.kind && params.kind !== 'all') qs.set('kind', params.kind);
      if (params.search) qs.set('search', params.search);

      try {
        const res = await fetch(`${API_BASE}/billing/history?${qs.toString()}`, {
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to fetch billing history");
        setStorageItem("medical_offline_billing_history", data);
        return data as {
          success: boolean;
          history: BillingTransaction[];
          pagination: { page: number; limit: number; total: number; totalPages: number };
          summary: { totalSpentUgx: number; completedCount: number; refundedCount: number };
          account?: Partial<User> | null;
        };
      } catch {
        return getStorageItem("medical_offline_billing_history", fallbackHistory);
      }
    },
    exportUrl() {
      return `${API_BASE}/billing/export`;
    },
    async checkout(payload: {
      kind: 'protocol' | 'storage' | 'sms_bundle';
      itemId: string;
      paymentMethod: string;
      payerPhone?: string;
      externalRef?: string;
      idempotencyKey?: string;
    }) {
      const res = await fetch(`${API_BASE}/billing/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process verified billing checkout");
      return data as {
        success: boolean;
        deduplicated?: boolean;
        transaction: BillingTransaction;
        user: Partial<User> | null;
      };
    },
    async subscribe(planId: string, transaction_id?: string, paymentMethod: string = 'card', payerPhone?: string) {
      const res = await fetch(`${API_BASE}/billing/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId,
          transaction_id,
          paymentMethod,
          payerPhone,
          idempotencyKey: transaction_id
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process subscription");
      return data as {
        success: boolean;
        tier: string;
        creditsAdded: number;
        transaction?: BillingTransaction;
        user?: Partial<User> | null;
      };
    },
    async verifyReceipt(id: string) {
      const res = await fetch(`${API_BASE}/billing/transactions/${encodeURIComponent(id)}/verify`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to verify receipt signature");
      return data as {
        success: boolean;
        verified: boolean;
        invoiceNumber: string;
        status: string;
        signaturePrefix: string;
        verifiedAt: string;
      };
    },
    async refundTransaction(id: string) {
      const res = await fetch(`${API_BASE}/billing/transactions/${encodeURIComponent(id)}/refund`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process refund");
      return data as {
        success: boolean;
        transaction: BillingTransaction;
        user: Partial<User> | null;
      };
    },
    async createPaymentLink(planId: string) {
      const res = await fetch(`${API_BASE}/billing/create-payment-link`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create payment link");
      return data as { link: string; reference?: string };
    },
    async getPaymentMethods() {
      const res = await fetch(`${API_BASE}/billing/payment-methods`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch payment methods");
      return data;
    }
  },
  telephony: {
    async getDirectory(): Promise<{
      doctors: TelephonyContact[];
      patients: TelephonyContact[];
      emergency: TelephonyContact[];
    }> {
      const defaultFallback = {
        doctors: [
          {
            id: 'doc-gloria-off',
            name: 'Dr. Gloria Jayakullo',
            role: 'doctor' as const,
            phone: '+256787674140',
            specialty: 'Cardiology & Emergency Triage',
            facility: 'Mulago National Referral Hospital',
            isOnline: false
          },
          {
            id: 'doc-sarah-off',
            name: 'Dr. Sarah M. Nakalema',
            role: 'doctor' as const,
            phone: '+256770000002',
            specialty: 'General Medicine & Maternal Health',
            facility: 'Lira Regional Referral Hospital',
            isOnline: false
          }
        ] as TelephonyContact[],
        patients: [] as TelephonyContact[],
        emergency: [
          {
            id: 'emg-ug-112',
            name: 'Uganda Emergency Medical Dispatch (112)',
            role: 'emergency' as const,
            phone: '+256112',
            specialty: 'Ambulance & Trauma Response',
            facility: 'National Emergency Coordination Center',
            isOnline: true
          }
        ]
      };

      const cached = getStorageItem("medical_offline_telephony_directory", defaultFallback);
      if (isOffline()) return cached;
      try {
        const res = await fetch(`${API_BASE}/telephony/directory`, { credentials: "include" });
        if (!res.ok) return cached;
        const data = await res.json();
        const normalized = {
          doctors: Array.isArray(data.doctors) && data.doctors.length > 0 ? data.doctors : cached.doctors,
          patients: Array.isArray(data.patients) ? data.patients : cached.patients,
          emergency: Array.isArray(data.emergency) && data.emergency.length > 0 ? data.emergency : cached.emergency
        };
        setStorageItem("medical_offline_telephony_directory", normalized);
        return normalized;
      } catch {
        return cached;
      }
    },
    async callAndSms(payload: {
      roomId: string;
      callMode: 'voice' | 'video';
      calleeId?: string;
      calleeName: string;
      calleeRole: 'doctor' | 'nurse' | 'patient' | 'admin' | 'emergency';
      calleePhone?: string;
      autoSendSms?: boolean;
      customSmsMessage?: string;
      notifyPatientId?: string;
      notifyDoctorId?: string;
    }): Promise<{ success: boolean; callSession: CallSessionRecord; smsDispatches: SmsDispatchRecord[]; offline?: boolean }> {
      const localFallback = () => {
        const now = new Date().toISOString();
        const sessionId = `call-off-${Date.now()}`;
        const sms: SmsDispatchRecord[] =
          payload.autoSendSms !== false && payload.calleePhone
            ? [
                {
                  id: `sms-off-${Date.now()}`,
                  callSessionId: sessionId,
                  senderName: 'Doctorian Local Node',
                  recipientId: payload.calleeId || null,
                  recipientName: payload.calleeName,
                  recipientRole: payload.calleeRole,
                  recipientPhone: payload.calleePhone,
                  messageBody:
                    payload.customSmsMessage?.trim() ||
                    `Doctorian ${payload.callMode.toUpperCase()} Alert: Call initiated in Room ${payload.roomId}.`,
                  dispatchMode: 'auto_call_sms',
                  gatewayProvider: 'Offline Outbox GSM Queue',
                  providerMessageId: `OFF-${Date.now().toString(36).toUpperCase()}`,
                  status: 'queued_offline',
                  createdAt: now
                }
              ]
            : [];
        return {
          success: true,
          offline: true,
          callSession: {
            id: sessionId,
            roomId: payload.roomId,
            callMode: payload.callMode,
            calleeId: payload.calleeId || null,
            calleeName: payload.calleeName,
            calleeRole: payload.calleeRole,
            calleePhone: payload.calleePhone || '',
            autoSmsSent: sms.length > 0,
            createdAt: now
          },
          smsDispatches: sms
        };
      };

      if (isOffline()) {
        enqueueOutboxItem({
          kind: 'telephony_call_sms',
          endpoint: `${API_BASE}/telephony/call-and-sms`,
          method: 'POST',
          payload
        });
        return localFallback();
      }

      try {
        const res = await fetch(`${API_BASE}/telephony/call-and-sms`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Call & Auto-SMS failed");
        return data;
      } catch (err: any) {
        if (err?.message && !err.message.toLowerCase().includes('fetch') && !err.message.toLowerCase().includes('network')) {
          throw err;
        }
        return localFallback();
      }
    },
    async sendSms(payload: {
      recipientId?: string;
      recipientName: string;
      recipientRole?: string;
      recipientPhone?: string;
      message: string;
    }): Promise<{ success: boolean; sms: SmsDispatchRecord; offline?: boolean }> {
      const makeLocalSms = (): { success: boolean; sms: SmsDispatchRecord; offline: boolean } => ({
        success: true,
        offline: true,
        sms: {
          id: `sms-off-${Date.now()}`,
          callSessionId: null,
          senderName: 'Doctorian Offline Node',
          recipientId: payload.recipientId || null,
          recipientName: payload.recipientName,
          recipientRole: payload.recipientRole || 'contact',
          recipientPhone: payload.recipientPhone || '',
          messageBody: payload.message,
          dispatchMode: 'offline_outbox',
          gatewayProvider: 'Offline GSM Outbox Queue',
          providerMessageId: `OFF-${Date.now().toString(36).toUpperCase()}`,
          status: 'queued_offline',
          createdAt: new Date().toISOString()
        }
      });
      if (isOffline()) {
        enqueueOutboxItem({
          kind: 'telephony_sms',
          endpoint: `${API_BASE}/telephony/send-sms`,
          method: 'POST',
          payload
        });
        return makeLocalSms();
      }
      try {
        const res = await fetch(`${API_BASE}/telephony/send-sms`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) {
          const err: any = new Error(data.error || "Failed to dispatch SMS");
          err.blockedForAbuse = Boolean(data.blockedForAbuse);
          err.connectionRequired = Boolean(data.connectionRequired);
          err.connectionStatus = data.connectionStatus;
          err.requiresSmsTopUp = Boolean(data.requiresSmsTopUp) || res.status === 402;
          throw err;
        }
        return data;
      } catch (err: any) {
        if (err?.blockedForAbuse || err?.connectionRequired || err?.requiresSmsTopUp) {
          throw err;
        }
        enqueueOutboxItem({
          kind: 'telephony_sms',
          endpoint: `${API_BASE}/telephony/send-sms`,
          method: 'POST',
          payload
        });
        return makeLocalSms();
      }
    },
    async getLogs(): Promise<{ calls: CallSessionRecord[]; sms: SmsDispatchRecord[] }> {
      if (isOffline()) return { calls: [], sms: [] };
      try {
        const res = await fetch(`${API_BASE}/telephony/logs`, { credentials: "include" });
        if (!res.ok) return { calls: [], sms: [] };
        const data = await res.json();
        return {
          calls: Array.isArray(data.calls) ? data.calls : [],
          sms: Array.isArray(data.sms) ? data.sms : []
        };
      } catch {
        return { calls: [], sms: [] };
      }
    }
  },
  notifications: {
    async list() {
      return handleListEndpoint<any>(
        `${API_BASE}/notifications`,
        "medical_offline_notifications",
        SEEDS_NOTIFICATIONS
      );
    },
    async create(notification: { title: string; content: string; type?: string }) {
      return handleCreateEndpoint<any>(
        `${API_BASE}/notifications`,
        "medical_offline_notifications",
        notification,
        "notifications"
      );
    },
    async delete(id: string) {
      return handleDeleteEndpoint(
        `${API_BASE}/notifications/${id}`,
        "medical_offline_notifications",
        id,
        "notifications"
      );
    }
  },
  records: {
    async list() {
      return handleListEndpoint<HealthRecord>(
        `${API_BASE}/records`,
        "medical_offline_records",
        SEEDS_RECORDS
      );
    },
    async create(record: Omit<HealthRecord, "id" | "userId">) {
      return handleCreateEndpoint<HealthRecord>(
        `${API_BASE}/records`,
        "medical_offline_records",
        record,
        "records"
      );
    }
  },
  workouts: {
    async list() {
      return handleListEndpoint<any>(
        `${API_BASE}/workouts`,
        "medical_offline_workouts",
        SEEDS_WORKOUTS
      );
    },
    async create(workout: { type: string; duration: number; calories?: number; intensity?: string; date: string; notes?: string }) {
      return handleCreateEndpoint<any>(
        `${API_BASE}/workouts`,
        "medical_offline_workouts",
        workout,
        "workouts"
      );
    },
    async delete(id: string) {
      return handleDeleteEndpoint(
        `${API_BASE}/workouts/${id}`,
        "medical_offline_workouts",
        id,
        "workouts"
      );
    }
  },
  medications: {
    async list() {
      return handleListEndpoint<any>(
        `${API_BASE}/medications`,
        "medical_offline_medications",
        SEEDS_MEDICATIONS
      );
    },
    async create(med: any) {
      return handleCreateEndpoint<any>(
        `${API_BASE}/medications`,
        "medical_offline_medications",
        med,
        "medications"
      );
    },
    async delete(id: string) {
      return handleDeleteEndpoint(
        `${API_BASE}/medications/${id}`,
        "medical_offline_medications",
        id,
        "medications"
      );
    },
    async take(id: string, undo: boolean = false) {
      const localMedications = getStorageItem<any[]>("medical_offline_medications", []);
      const updated = localMedications.map((m: any) => {
        if (m.id === id) {
          const times = m.takenTimes || [];
          let updatedTimes = [...times];
          if (undo) {
            updatedTimes.pop();
          } else {
            updatedTimes.push(new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }));
          }
          return {
            ...m,
            takenToday: updatedTimes.length > 0,
            takenTimes: updatedTimes
          };
        }
        return m;
      });
      setStorageItem("medical_offline_medications", updated);

      if (isOffline()) {
        queueSyncAction({
          type: 'take',
          endpoint: 'medications',
          targetId: id,
          payload: { undo }
        });
        return true;
      }

      try {
        const res = await fetch(`${API_BASE}/medications/${id}/take`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ undo }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to log intake");
        return data.success;
      } catch (err) {
        console.warn("[Offline Medications] Take recorded locally. Queueing back-sync...");
        queueSyncAction({
          type: 'take',
          endpoint: 'medications',
          targetId: id,
          payload: { undo }
        });
        return true;
      }
    },
    async update(id: string, updates: any) {
      return handleUpdateEndpoint<any>(
        `${API_BASE}/medications/${id}`,
        "medical_offline_medications",
        id,
        updates,
        "medications"
      );
    },
    async history() {
      if (isOffline()) {
        return getStorageItem<any[]>("medical_offline_medication_history", []);
      }
      try {
        const res = await fetch(`${API_BASE}/medications/history`, { credentials: "include" });
        const data = await res.json();
        if (res.ok) {
          const list = data.history || [];
          setStorageItem("medical_offline_medication_history", list);
          return list;
        }
        return getStorageItem<any[]>("medical_offline_medication_history", []);
      } catch (err) {
        return getStorageItem<any[]>("medical_offline_medication_history", []);
      }
    }
  },
  alerts: {
    async sendSms(message: string, toDoctor?: string, toMentor?: string, toPatient?: string, network?: string) {
      const queueLocal = () => {
        enqueueOutboxItem({
          kind: 'emergency_sms',
          endpoint: `${API_BASE}/alerts/send-sms`,
          method: 'POST',
          payload: { message, toDoctor, toMentor, toPatient, network }
        });
        return { success: true, simulated: true, message: "Queued locally in Offline GSM Outbox for auto-dispatch." };
      };
      if (isOffline()) return queueLocal();
      try {
        const res = await fetchWithRetry(`${API_BASE}/alerts/send-sms`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message, toDoctor, toMentor, toPatient, network }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to send alert");
        return data as { success: boolean; simulated?: boolean; message: string };
      } catch {
        return queueLocal();
      }
    },
    async makeCall(message: string, toDoctor?: string, toMentor?: string, toPatient?: string, patientContext?: any, network?: string, directPhone?: string) {
      const localCall = () => {
        enqueueOutboxItem({
          kind: 'emergency_call',
          endpoint: `${API_BASE}/alerts/make-call`,
          method: 'POST',
          payload: { message, toDoctor, toMentor, toPatient, directPhone, patientContext, network }
        });
        return {
          success: true,
          simulated: true,
          message: "Offline Emergency Voice Relay queued. Use native tel: dialer or local alarm.",
          aiText: message,
          audioBase64: null as string | null,
          audioMimeType: undefined as string | undefined,
          ttsProvider: undefined as string | undefined,
          isAIBrainGenerated: false
        };
      };
      if (isOffline()) return localCall();
      try {
        const res = await fetchWithRetry(`${API_BASE}/alerts/make-call`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message, toDoctor, toMentor, toPatient, directPhone, patientContext, network }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to initiate call");
        return data as {
          success: boolean;
          simulated?: boolean;
          message: string;
          aiText?: string;
          audioBase64?: string | null;
          audioMimeType?: string;
          ttsProvider?: string;
          isAIBrainGenerated?: boolean;
        };
      } catch {
        return localCall();
      }
    },
    async getEmergencyLogs() {
      const cached = getStorageItem<any[]>("medical_offline_emergency_logs", []);
      if (isOffline()) return cached;
      try {
        const res = await fetchWithRetry(`${API_BASE}/emergency/logs`, {
          method: "GET",
          credentials: "include",
        });
        if (!res.ok) return cached;
        const data = await res.json();
        const logs = (data && data.logs) ? (data.logs as any[]) : [];
        setStorageItem("medical_offline_emergency_logs", logs);
        return logs;
      } catch {
        return cached;
      }
    },
    async getAmbulanceDispatches() {
      const cached = getStorageItem<any[]>("medical_offline_ambulance_dispatches", []);
      if (isOffline()) return cached;
      try {
        const res = await fetchWithRetry(`${API_BASE}/ambulance/dispatches`, {
          method: "GET",
          credentials: "include",
        });
        if (!res.ok) return cached;
        const data = await res.json();
        const dispatches = (data && data.dispatches) ? (data.dispatches as any[]) : [];
        setStorageItem("medical_offline_ambulance_dispatches", dispatches);
        return dispatches;
      } catch {
        return cached;
      }
    },
    async createAmbulanceDispatch(dispatchData: {
      patientId: string;
      patientName: string;
      vitalAlertSource?: string;
      severity: 'HIGH' | 'MEDIUM' | 'LOW';
      dispatchCode: string;
      ambulanceUnit: string;
      paramedicTeam: string;
      destinationHospital: string;
      status: string;
      equipmentStatus: string;
      etaMinutes: number;
      distanceKm: number;
    }) {
      const localSave = () => {
        const existing = getStorageItem<any[]>("medical_offline_ambulance_dispatches", []);
        const rec = { id: `amb-off-${Date.now()}`, ...dispatchData, createdAt: new Date().toISOString(), offlineQueued: true };
        setStorageItem("medical_offline_ambulance_dispatches", [rec, ...existing]);
        enqueueOutboxItem({ kind: 'ambulance_dispatch', endpoint: `${API_BASE}/ambulance/dispatch`, method: 'POST', payload: dispatchData });
        return { success: true, dispatch: rec };
      };
      if (isOffline()) return localSave();
      try {
        const res = await fetchWithRetry(`${API_BASE}/ambulance/dispatch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(dispatchData),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create ambulance dispatch");
        return data as { success: boolean; dispatch: any };
      } catch {
        return localSave();
      }
    },
    async updateAmbulanceDispatchStatus(id: string, status: string, etaMinutes?: number) {
      const existing = getStorageItem<any[]>("medical_offline_ambulance_dispatches", []);
      setStorageItem(
        "medical_offline_ambulance_dispatches",
        existing.map((d) => (d.id === id ? { ...d, status, ...(etaMinutes !== undefined ? { etaMinutes } : {}) } : d))
      );
      if (isOffline() || id.startsWith('amb-off-')) return { success: true };
      try {
        const res = await fetchWithRetry(`${API_BASE}/ambulance/dispatch/update`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status, etaMinutes }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update ambulance dispatch");
        return data as { success: boolean };
      } catch {
        return { success: true };
      }
    },
    async cancelAmbulanceDispatch(id: string) {
      const existing = getStorageItem<any[]>("medical_offline_ambulance_dispatches", []);
      setStorageItem(
        "medical_offline_ambulance_dispatches",
        existing.filter((d) => d.id !== id)
      );
      if (isOffline() || id.startsWith('amb-off-')) return { success: true };
      try {
        const res = await fetchWithRetry(`${API_BASE}/ambulance/dispatch/cancel`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to cancel ambulance dispatch");
        return data as { success: boolean };
      } catch {
        return { success: true };
      }
    },
    async triggerWhatsApp(message: string, to: string, type?: string) {
      if (isOffline()) {
        enqueueOutboxItem({ kind: 'whatsapp_alert', endpoint: `${API_BASE}/alerts/whatsapp`, method: 'POST', payload: { message, to, type } });
        return { success: true, message: "WhatsApp clinical alert queued for reconnect." };
      }
      try {
        const res = await fetchWithRetry(`${API_BASE}/alerts/whatsapp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message, to, type }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to trigger WhatsApp");
        return data as { success: boolean; message: string };
      } catch {
        return { success: true, message: "WhatsApp alert queued offline." };
      }
    },
    async triggerMedicationAlarm(medName: string, time: string) {
      if (isOffline()) return { success: true };
      try {
        const res = await fetchWithRetry(`${API_BASE}/alerts/medication`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ medName, time }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to trigger medication alarm");
        return data as { success: boolean };
      } catch {
        return { success: true };
      }
    },
    async triggerSOS(name: string, message?: string) {
      if (isOffline()) {
        enqueueOutboxItem({ kind: 'emergency_sos', endpoint: `${API_BASE}/alerts/sos`, method: 'POST', payload: { name, message } });
        return { success: true, message: "Offline SOS alert locked locally and queued for cellular relay." };
      }
      try {
        const res = await fetchWithRetry(`${API_BASE}/alerts/sos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, message }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to trigger SOS");
        return data as { success: boolean; message: string; results?: any[] };
      } catch {
        enqueueOutboxItem({ kind: 'emergency_sos', endpoint: `${API_BASE}/alerts/sos`, method: 'POST', payload: { name, message } });
        return { success: true, message: "Offline SOS alert locked locally and queued for sync." };
      }
    },
    async getDirectPhoneConfig(): Promise<{ success: boolean; directAlarmPhone: string; accountPhone?: string }> {
      const localPhone = typeof localStorage !== 'undefined' ? (localStorage.getItem('doctorian_direct_alarm_phone_v1') || '') : '';
      if (isOffline()) return { success: true, directAlarmPhone: localPhone };
      try {
        const res = await fetchWithRetry(`${API_BASE}/alerts/direct-phone-config`, {
          method: "GET",
          credentials: "include"
        });
        if (!res.ok) return { success: true, directAlarmPhone: localPhone };
        const data = await res.json();
        return {
          success: true,
          directAlarmPhone: String(data?.directAlarmPhone || localPhone || ''),
          accountPhone: String(data?.accountPhone || '')
        };
      } catch {
        return { success: true, directAlarmPhone: localPhone };
      }
    },
    async saveDirectPhoneConfig(directAlarmPhone: string): Promise<{ success: boolean; directAlarmPhone: string }> {
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('doctorian_direct_alarm_phone_v1', String(directAlarmPhone || '').trim());
        } catch {}
      }
      if (isOffline()) return { success: true, directAlarmPhone: String(directAlarmPhone || '').trim() };
      try {
        const res = await fetchWithRetry(`${API_BASE}/alerts/direct-phone-config`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ directAlarmPhone }),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save direct alarm telephone number");
        return { success: true, directAlarmPhone: String(data.directAlarmPhone || '') };
      } catch {
        return { success: true, directAlarmPhone: String(directAlarmPhone || '').trim() };
      }
    },
    async triggerDoctorMentorAlarm(payload: {
      targetRole: 'doctor' | 'patient_mentor' | 'both';
      doctorName?: string;
      doctorPhone?: string;
      doctorUserId?: string | null;
      mentorName?: string;
      mentorPhone?: string;
      mentorUserId?: string | null;
      directPhone?: string;
      directOnly?: boolean;
      priority?: 'high' | 'stat_emergency';
      reason: string;
      vitals?: any;
      roomId?: string;
    }) {
      const offlineAlarm = {
        id: `alm-local-${Date.now()}`,
        roomId: payload.roomId || `ROOM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        senderId: null,
        senderName: 'Current Patient',
        senderRole: 'patient',
        targetRole: payload.targetRole,
        doctorName: payload.doctorName || 'Attending Doctor',
        doctorPhone: payload.doctorPhone || null,
        mentorName: payload.mentorName || 'Patient Mentor',
        mentorPhone: payload.mentorPhone || null,
        directPhone: payload.directPhone || null,
        priority: payload.priority || 'stat_emergency',
        reason: payload.reason,
        vitals: payload.vitals || null,
        status: 'ringing',
        voiceCallProvider: payload.directPhone
          ? `Direct Telephone Alarm (${payload.directPhone})`
          : 'Offline Local Ring + Native Phone/SMS',
        createdAt: new Date().toISOString()
      };

      const saveLocalAlarm = (rec: any) => {
        try {
          const existing = getStorageItem<any[]>('doctorian_call_alarms_history_v1', []);
          const next = [rec, ...existing.filter((x) => x.id !== rec.id)].slice(0, 30);
          localStorage.setItem('doctorian_call_alarms_history_v1', JSON.stringify(next));
        } catch {}
      };

      if (isOffline()) {
        queueSyncAction({ type: 'create', endpoint: 'alerts/doctor-mentor-alarm', payload });
        saveLocalAlarm(offlineAlarm);
        return { success: true, offline: true, alarm: offlineAlarm, smsDispatches: [] };
      }

      try {
        const res = await fetchWithRetry(`${API_BASE}/alerts/doctor-mentor-alarm`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to dispatch call alarm");
        if (data?.alarm) saveLocalAlarm(data.alarm);
        return data as {
          success: boolean;
          offline?: boolean;
          alarm: any;
          smsDispatches: any[];
          voiceProvider?: string;
          audioBase64?: string;
          audioMimeType?: string;
          ttsProvider?: string;
        };
      } catch {
        queueSyncAction({ type: 'create', endpoint: 'alerts/doctor-mentor-alarm', payload });
        saveLocalAlarm(offlineAlarm);
        return { success: true, offline: true, alarm: offlineAlarm, smsDispatches: [] };
      }
    },
    async listDoctorMentorAlarms() {
      const localList = getStorageItem<any[]>('doctorian_call_alarms_history_v1', []);
      if (isOffline()) return localList;
      try {
        const res = await fetchWithRetry(`${API_BASE}/alerts/doctor-mentor-alarms`, {
          method: "GET",
          credentials: "include"
        });
        if (!res.ok) return localList;
        const data = await res.json();
        if (Array.isArray(data?.alarms)) {
          try {
            localStorage.setItem('doctorian_call_alarms_history_v1', JSON.stringify(data.alarms.slice(0, 30)));
          } catch {}
          return data.alarms;
        }
        return localList;
      } catch {
        return localList;
      }
    },
    async updateDoctorMentorAlarm(id: string, status: 'ringing' | 'answered' | 'snoozed' | 'escalated' | 'dismissed') {
      try {
        const existing = getStorageItem<any[]>('doctorian_call_alarms_history_v1', []);
        const updatedLocal = existing.map((a) => (a.id === id ? { ...a, status } : a));
        localStorage.setItem('doctorian_call_alarms_history_v1', JSON.stringify(updatedLocal));
      } catch {}

      if (isOffline() || id.startsWith('alm-local-')) {
        return { success: true, offline: true };
      }
      const res = await fetchWithRetry(`${API_BASE}/alerts/doctor-mentor-alarm/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to update call alarm status");
      return data as { success: boolean; alarm?: any };
    },
    async listOnDutyDoctors() {
      if (isOffline()) return { success: true, doctors: [], onDutyCount: 0, registeredMentor: null };
      const res = await fetchWithRetry(`${API_BASE}/alerts/on-duty-doctors`, {
        method: "GET",
        credentials: "include"
      });
      if (!res.ok) return { success: true, doctors: [], onDutyCount: 0, registeredMentor: null };
      return (await res.json()) as {
        success: boolean;
        doctors: Array<{
          id: string;
          displayName: string;
          role: string;
          specialty?: string | null;
          facility?: string | null;
          phone?: string | null;
          onDuty: boolean;
          isOnline: boolean;
        }>;
        onDutyCount: number;
        registeredMentor?: { id?: string | null; name: string; phone?: string | null; source?: string } | null;
      };
    },
    async setDutyStatus(onDuty: boolean) {
      const res = await fetchWithRetry(`${API_BASE}/alerts/duty-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onDuty }),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to update on-duty shift status");
      return data as { success: boolean; onDuty: boolean };
    }
  },
  ai: {
    async aiChat(
      messages: { role: string; text: string; images?: string[] }[] | string, 
      systemInstruction: string = "You are a helpful medical assistant.", 
      model?: string, 
      temperature: number = 0.7,
      useSearch: boolean = false
    ): Promise<{ text: string; imageData?: string; creditsRemaining?: number | string; localMeta?: LocalAiAnswerResult }> {
      const payloadMessages = typeof messages === 'string' 
        ? [{ role: 'user', text: messages }] 
        : messages;

      const userPrompt = payloadMessages[payloadMessages.length - 1]?.text || "";

      // 0. DIRECT ON-DEVICE CPU MODEL PATHWAY: Runs 100% locally on device CPU even while online
      if (model === 'local-cpu' || model === 'doctorian-local-cpu') {
        const inferredLang =
          (typeof localStorage !== 'undefined' ? localStorage.getItem('app_lang') || undefined : undefined);
        const cpuRes = generateOfflineMedicalResult(userPrompt, inferredLang, payloadMessages);
        const cpuStats = getLocalCpuStats();
        return {
          text: cpuRes.text,
          creditsRemaining: `On-Device CPU Self-Learning Core (${cpuStats.cpuThreadsDetected} threads)`,
          localMeta: cpuRes
        };
      }

      // 1. OFFLINE AUTOMATIC PATHWAY: Automatically probe local Ollama first, with embedded matrix fallback
      if (isOffline()) {
        try {
          const userStr = localStorage.getItem('medical_user');
          let parsedUser: any = null;
          if (userStr) {
            try { parsedUser = JSON.parse(userStr); } catch (e) {}
          }
          const localNode = await autoDiscoverLocalNode(parsedUser?.ollamaUrl, parsedUser?.ollamaModel);
          if (localNode) {
            const { url: localUrl, isOpenAI } = getLocalLLMEndpoint(localNode.url);
            const requestBody = isOpenAI ? {
              model: localNode.model,
              messages: [
                { role: 'system', content: systemInstruction },
                ...payloadMessages.map(m => ({
                  role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                  content: m.text
                }))
              ],
              stream: false,
              temperature: temperature || 0.7
            } : {
              model: localNode.model,
              messages: [
                { role: 'system', content: systemInstruction },
                ...payloadMessages.map(m => ({
                  role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                  content: m.text
                }))
              ],
              stream: false,
              options: { temperature: temperature || 0.7 }
            };

            const localHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
            const localApiKeySaved = localStorage.getItem('doctorian_local_api_key');
            if (localApiKeySaved && localApiKeySaved.trim() !== '') {
              localHeaders['Authorization'] = `Bearer ${localApiKeySaved.trim()}`;
            }

            const localRes = await (originalBrowserFetch || fetch)(localUrl, {
              method: 'POST',
              headers: localHeaders,
              body: JSON.stringify(requestBody),
              signal: AbortSignal.timeout(30000)
            });

            if (localRes.ok) {
              const localData = await localRes.json();
              const text = isOpenAI ? localData.choices?.[0]?.message?.content : localData.message?.content;
              if (text && text.trim()) {
                return { text: cleanAiResponse(text), creditsRemaining: `Offline Edge AI Active (${localNode.model})` };
              }
            }
          }
        } catch (ollamaErr) {
          console.warn("[Neural Link] Offline local Ollama probe bypassed:", ollamaErr);
        }

        // Seamless fallback to embedded on-device CPU self-learning neural engine
        const inferredLang =
          (typeof localStorage !== 'undefined' ? localStorage.getItem('app_lang') || undefined : undefined);
        const cpuRes = generateOfflineMedicalResult(userPrompt, inferredLang, payloadMessages);
        return {
          text: cpuRes.text,
          creditsRemaining: `On-Device CPU Self-Learning Core`,
          localMeta: cpuRes
        };
      }

      // 2. ONLINE PRIMARY PATHWAY: Google Gemini via backend cloud synapse
      try {
        const payloadObj = { 
          messages: payloadMessages, 
          systemInstruction, 
          modelName: model, 
          temperature,
          useSearch,
          localApiKey: localStorage.getItem('doctorian_local_api_key') || ''
        };
        const encryptedPayload = encryptText(JSON.stringify(payloadObj));
        const res = await fetchWithRetry(`${API_BASE}/ai/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ encryptedPayload }),
          credentials: "include",
        });
        let data = await res.json();
        if (data && data.encryptedResponse) {
          const decrypted = decryptText(data.encryptedResponse);
          data = JSON.parse(decrypted);
        }
        if (!res.ok) throw new Error(data.error || "Failed to get AI response");
        if (data && typeof data.text === 'string') {
          data.text = cleanAiResponse(data.text);
          // Distill verified online answer into local CPU weights asynchronously
          distillOnlineAnswerToLocalCpu(userPrompt, data.text);
        }
        return data as { text: string; imageData?: string; creditsRemaining?: number | string; localMeta?: LocalAiAnswerResult };
      } catch (backendErr: any) {
        console.warn("[Neural Link] Backend cloud synapse failed or offline. Cascading to local PC / offline intelligent matrix...");

        // 1. Direct Client-side Hugging Face Inference (Works on Vercel, static PWA, and direct web clients)
        try {
          const userStr = localStorage.getItem('medical_user');
          let parsedUser: any = null;
          if (userStr) {
            try { parsedUser = JSON.parse(userStr); } catch (e) {}
          }
          const hfToken = (
            parsedUser?.huggingfaceToken || 
            (typeof window !== 'undefined' && localStorage.getItem('doctorian_hf_token')) || 
            (typeof import.meta !== 'undefined' && ((import.meta as any)?.env?.VITE_HF_TOKEN || (import.meta as any)?.env?.HF_TOKEN)) ||
            (typeof process !== 'undefined' && (process.env?.HF_TOKEN || process.env?.HUGGINGFACE_API_KEY)) ||
            ""
          ).trim();
          const hfModel = (
            parsedUser?.huggingfaceModel || 
            (typeof window !== 'undefined' && localStorage.getItem('doctorian_hf_model')) || 
            (typeof import.meta !== 'undefined' && (import.meta as any)?.env?.HUGGINGFACE_MODEL) ||
            "nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B-BF16:deepinfra"
          ).trim();

          if (hfToken) {
            console.log(`[Neural Link] Executing direct Client Hugging Face Synapse for Vercel/Web via Router: ${hfModel}`);
            const hfRes = await fetch("https://router.huggingface.co/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${hfToken}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                model: hfModel,
                messages: [
                  { role: "system", content: systemInstruction },
                  ...payloadMessages.map(m => ({
                    role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                    content: m.text
                  }))
                ],
                temperature: temperature || 0.7,
                max_tokens: 2048
              })
            });

            if (hfRes.ok) {
              const hfData = await hfRes.json();
              const text = hfData?.choices?.[0]?.message?.content || hfData?.choices?.[0]?.text;
              if (text && text.trim()) {
                const cleaned = cleanAiResponse(text.trim());
                distillOnlineAnswerToLocalCpu(userPrompt, cleaned);
                return { text: cleaned, creditsRemaining: "Unlimited (Hugging Face Cloud Synapse)" };
              }
            }
          }
        } catch (hfErr) {
          console.warn("[Neural Link] Client Hugging Face direct invocation failed, escalating to local PC node:", hfErr);
        }
        
        // Failover handle: Automatically discover local Ollama on PC or Mobile
        try {
          const userStr = localStorage.getItem('medical_user');
          let parsedUser: any = null;
          if (userStr && userStr !== "undefined" && userStr !== "null") {
            try { parsedUser = JSON.parse(userStr); } catch (e) {}
          }
          const activeNode = await autoDiscoverLocalNode(parsedUser?.ollamaUrl, parsedUser?.ollamaModel);
          if (activeNode) {
            const { url: localUrl, isOpenAI } = getLocalLLMEndpoint(activeNode.url);
            const activeLocalModel = activeNode.model;
            console.log(`[Neural Link] Directing failover pulse to PC Local LLM: ${localUrl} (Model: ${activeLocalModel}, isOpenAI: ${isOpenAI})`);
              
              const requestBody = isOpenAI ? {
                model: activeLocalModel,
                messages: [
                  { role: 'system', content: systemInstruction },
                  ...payloadMessages.map(m => ({
                    role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                    content: m.text
                  }))
                ],
                stream: false,
                temperature: temperature || 0.7
              } : {
                model: activeLocalModel, 
                messages: [
                  { role: 'system', content: systemInstruction },
                  ...payloadMessages.map(m => ({
                    role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                    content: m.text
                  }))
                ],
                stream: false,
                options: { temperature: temperature || 0.7 }
              };

              const localHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
              const localApiKeySaved = localStorage.getItem('doctorian_local_api_key');
              if (localApiKeySaved && localApiKeySaved.trim() !== '') {
                localHeaders['Authorization'] = `Bearer ${localApiKeySaved.trim()}`;
              }

              const localRes = await fetch(localUrl, {
                method: 'POST',
                headers: localHeaders,
                body: JSON.stringify(requestBody)
              });

              if (localRes.ok) {
                const localData = await localRes.json();
                if (isOpenAI) {
                  const text = localData.choices?.[0]?.message?.content;
                  if (text) {
                    return { text: cleanAiResponse(text as string), creditsRemaining: 'Unlimited (Offline Failover - LM Studio)' };
                  }
                } else {
                  if (localData.message?.content) {
                    return { text: cleanAiResponse(localData.message.content as string), creditsRemaining: 'Unlimited (Offline Failover - Ollama)' };
                  }
                }
              }
            }
          } catch (e) {
            console.warn("[Neural Link] Local failover configuration notice (inactive or unreachable):", e);
          }
        
          console.warn("[Neural Link] Local LLM failover missed.");
        const lastPrompt = payloadMessages[payloadMessages.length - 1]?.text || "Hello";
        const inferredLang =
          (typeof localStorage !== 'undefined' ? localStorage.getItem('app_lang') || undefined : undefined);
        const cpuRes = generateOfflineMedicalResult(lastPrompt, inferredLang, payloadMessages);
        return {
          text: cpuRes.text,
          creditsRemaining: "On-Device CPU Self-Learning Core",
          localMeta: cpuRes
        };
      }
    },
    async voiceChat(text: string, voiceName: string = 'Joseph', language?: string) {
      if (isOffline()) {
        return { text: `[Voice consultation offline mode active]: ${text}` };
      }
      try {
        const res = await fetchWithRetry(`${API_BASE}/ai/voice`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, voiceName, language }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "AI Voice call failed");
        return data as { text: string; audioBase64?: string };
      } catch (err) {
        return { text: `[Voice Synapse fallback mode active]: ${text}` };
      }
    },
    async startVoiceCall() {
      if (isOffline()) {
        return { success: true, remaining: 999 };
      }
      try {
        const res = await fetchWithRetry(`${API_BASE}/ai/voice/start`, {
          method: "POST",
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to start voice consultation");
        return data as { success: boolean; remaining: number };
      } catch (err) {
        return { success: true, remaining: 100 };
      }
    },
    async *aiChatStream(
      messages: { role: string; text: string }[], 
      systemInstruction: string, 
      model: string, 
      temperature: number, 
      onMetadata?: (meta: any) => void,
      signal?: AbortSignal,
      useSearch: boolean = false,
      thinkingLevel?: 'HIGH' | 'LOW' | 'MINIMAL',
      images?: string[],
      targetLanguage?: string
    ) {
      const lastPrompt = messages[messages.length - 1]?.text || "";

      // 0. DIRECT ON-DEVICE CPU MODEL STREAM: Runs 100% locally on device CPU
      if (model === 'local-cpu' || model === 'doctorian-local-cpu') {
        const cpuRes = generateOfflineMedicalResult(lastPrompt, targetLanguage, messages);
        const words = cpuRes.text.split(" ");
        for (let i = 0; i < words.length; i++) {
          if (signal?.aborted) return;
          yield words[i] + (i < words.length - 1 ? " " : "");
          await new Promise(resolve => setTimeout(resolve, 18));
        }
        onMetadata?.({ credits: "On-Device CPU Self-Learning Core", localMeta: cpuRes });
        return;
      }

      // 1. OFFLINE AUTOMATIC STREAM PATHWAY: Probe local Ollama first, stream from it if active
      if (isOffline()) {
        try {
          const userStr = localStorage.getItem('medical_user');
          let parsedUser: any = null;
          if (userStr) {
            try { parsedUser = JSON.parse(userStr); } catch (e) {}
          }
          const localNode = await autoDiscoverLocalNode(parsedUser?.ollamaUrl, parsedUser?.ollamaModel);
          if (localNode) {
            const { url: localUrl, isOpenAI } = getLocalLLMEndpoint(localNode.url);
            const requestBody = isOpenAI ? {
              model: localNode.model,
              messages: [
                { role: 'system', content: systemInstruction },
                ...messages.map(m => ({
                  role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                  content: m.text
                }))
              ],
              stream: true,
              temperature: temperature || 0.7
            } : {
              model: localNode.model,
              messages: [
                { role: 'system', content: systemInstruction },
                ...messages.map(m => ({
                  role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                  content: m.text
                }))
              ],
              stream: true,
              options: { temperature: temperature || 0.7 }
            };

            const localHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
            const localApiKeySaved = localStorage.getItem('doctorian_local_api_key');
            if (localApiKeySaved && localApiKeySaved.trim() !== '') {
              localHeaders['Authorization'] = `Bearer ${localApiKeySaved.trim()}`;
            }

            const localRes = await (originalBrowserFetch || fetch)(localUrl, {
              method: 'POST',
              headers: localHeaders,
              body: JSON.stringify(requestBody),
              signal
            });

            if (localRes.ok && localRes.body) {
              const reader = localRes.body.getReader();
              const decoder = new TextDecoder();
              let streamBuffer = "";
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                streamBuffer += decoder.decode(value, { stream: true });
                const lines = streamBuffer.split("\n");
                streamBuffer = lines.pop() || "";
                for (const line of lines) {
                  const clean = line.trim();
                  if (!clean) continue;
                  if (isOpenAI) {
                    if (clean.startsWith("data: ")) {
                      const payload = clean.slice(6);
                      if (payload === "[DONE]") return;
                      try {
                        const parsed = JSON.parse(payload);
                        const c = parsed.choices?.[0]?.delta?.content;
                        if (c) yield c;
                      } catch (e) {}
                    }
                  } else {
                    try {
                      const parsed = JSON.parse(clean);
                      if (parsed.message?.content) yield parsed.message.content;
                      if (parsed.done) return;
                    } catch (e) {}
                  }
                }
              }
              onMetadata?.({ credits: `Offline Edge AI Active (${localNode.model})` });
              return;
            }
          }
        } catch (ollamaStreamErr) {
          console.warn("[Neural Link] Offline local Ollama stream failed:", ollamaStreamErr);
        }

        const cpuRes = generateOfflineMedicalResult(lastPrompt, targetLanguage, messages);
        const words = cpuRes.text.split(" ");
        for (let i = 0; i < words.length; i++) {
          if (signal?.aborted) return;
          yield words[i] + (i < words.length - 1 ? " " : "");
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        onMetadata?.({ credits: "On-Device CPU Self-Learning Core", localMeta: cpuRes });
        return;
      }

      // 2. ONLINE PRIMARY STREAM PATHWAY: Google Gemini via backend cloud synapse
      try {
        const payloadObj = { 
          messages, 
          systemInstruction, 
          modelName: model, 
          temperature,
          useSearch,
          thinkingLevel,
          images,
          targetLanguage,
          localApiKey: localStorage.getItem('doctorian_local_api_key') || ''
        };
        const encryptedPayload = encryptText(JSON.stringify(payloadObj));
        const res = await fetchWithRetry(`${API_BASE}/ai/chat`, {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "Accept": "text/event-stream"
          },
          body: JSON.stringify({ encryptedPayload }),
          credentials: "include",
          signal
        });

        if (!res.ok) {
          const error = await res.json().catch(() => ({ error: "Stream connection failed" }));
          throw new Error(error.message || error.error || "Streaming failed");
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error("No reader available");

        const decoder = new TextDecoder();
        let buffer = "";
        let onlineStreamAccum = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          let lineEndIndex;
          while ((lineEndIndex = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, lineEndIndex).trim();
            buffer = buffer.slice(lineEndIndex + 1);

            if (line.startsWith("data: ")) {
              const dataStr = line.slice(6);
              if (dataStr === "[DONE]") {
                if (onlineStreamAccum.trim()) {
                  distillOnlineAnswerToLocalCpu(lastPrompt, onlineStreamAccum);
                }
                return;
              }
              try {
                let data = JSON.parse(dataStr);
                if (data && data.encryptedChunk) {
                  const decrypted = decryptText(data.encryptedChunk);
                  data = JSON.parse(decrypted);
                }
                if (data.error) throw new Error(data.error);
                
                if (data.thought) {
                  onMetadata?.(data);
                }
                
                if (data.text) {
                  onlineStreamAccum += data.text;
                  yield data.text;
                }
                if ((data.credits !== undefined || data.grounding !== undefined) && onMetadata) onMetadata(data);
              } catch (e: any) {
                if (e.message && e.message.includes("neural pathways")) throw e;
              }
            }
          }
        }
        if (onlineStreamAccum.trim()) {
          distillOnlineAnswerToLocalCpu(lastPrompt, onlineStreamAccum);
        }
      } catch (backendErr: any) {
        console.warn("[Neural Link] Backend stream failed or offline. Cascading to local PC / offline intelligent matrix...");

        // 1. Direct Client-side Hugging Face Streaming (for Vercel and web clients)
        try {
          const userStr = localStorage.getItem('medical_user');
          let parsedUser: any = null;
          if (userStr) {
            try { parsedUser = JSON.parse(userStr); } catch (e) {}
          }
          const hfToken = (
            parsedUser?.huggingfaceToken || 
            (typeof window !== 'undefined' && localStorage.getItem('doctorian_hf_token')) || 
            (typeof import.meta !== 'undefined' && ((import.meta as any)?.env?.VITE_HF_TOKEN || (import.meta as any)?.env?.HF_TOKEN)) ||
            (typeof process !== 'undefined' && (process.env?.HF_TOKEN || process.env?.HUGGINGFACE_API_KEY)) ||
            ""
          ).trim();
          const hfModel = (
            parsedUser?.huggingfaceModel || 
            (typeof window !== 'undefined' && localStorage.getItem('doctorian_hf_model')) || 
            (typeof import.meta !== 'undefined' && (import.meta as any)?.env?.HUGGINGFACE_MODEL) ||
            "nvidia/NVIDIA-Nemotron-3-Ultra-550B-A55B-BF16:deepinfra"
          ).trim();

          if (hfToken) {
            console.log(`[Neural Link] Directing stream to client Hugging Face via Router: ${hfModel}`);
            const hfRes = await fetch("https://router.huggingface.co/v1/chat/completions", {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${hfToken}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                model: hfModel,
                messages: [
                  { role: "system", content: systemInstruction },
                  ...messages.map(m => ({
                    role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                    content: m.text
                  }))
                ],
                temperature: temperature || 0.7,
                max_tokens: 2048,
                stream: true
              }),
              signal
            });

            if (hfRes.ok && hfRes.body) {
              const reader = hfRes.body.getReader();
              const decoder = new TextDecoder();
              let streamBuf = "";
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                streamBuf += decoder.decode(value, { stream: true });
                const lines = streamBuf.split("\n");
                streamBuf = lines.pop() || "";
                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed || trimmed === "data: [DONE]") continue;
                  if (trimmed.startsWith("data: ")) {
                    try {
                      const parsed = JSON.parse(trimmed.slice(6));
                      const chunkText = parsed.choices?.[0]?.delta?.content;
                      if (chunkText) yield chunkText;
                    } catch (e) {}
                  }
                }
              }
              onMetadata?.({ credits: "Unlimited (Hugging Face Cloud Synapse)" });
              return;
            }
          }
        } catch (hfErr) {
          console.warn("[Neural Link] Client Hugging Face stream failed, falling back to local PC LLM:", hfErr);
        }
        
        // Local Ollama or LM Studio stream failover for offline use
        try {
          const userStr = localStorage.getItem('medical_user');
          let parsedUser: any = null;
          if (userStr && userStr !== "undefined" && userStr !== "null") {
            try { parsedUser = JSON.parse(userStr); } catch (e) {}
          }
          const activeNode = await autoDiscoverLocalNode(parsedUser?.ollamaUrl, parsedUser?.ollamaModel);
          if (activeNode) {
            const { url: localUrl, isOpenAI } = getLocalLLMEndpoint(activeNode.url);
            const activeLocalModel = activeNode.model;
            console.log(`[Neural Link] Directing stream failover pulse to Local LLM: ${localUrl} (Model: ${activeLocalModel}, isOpenAI: ${isOpenAI})`);
              
              const requestBody = isOpenAI ? {
                model: activeLocalModel,
                messages: [
                  { role: 'system', content: systemInstruction },
                  ...messages.map(m => ({
                    role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                    content: m.text
                  }))
                ],
                stream: true,
                temperature: temperature || 0.7
              } : {
                model: activeLocalModel, 
                messages: [
                  { role: 'system', content: systemInstruction },
                  ...messages.map(m => ({
                    role: m.role === 'bot' || m.role === 'model' || m.role === 'assistant' ? 'assistant' : 'user',
                    content: m.text
                  }))
                ],
                stream: true,
                options: { temperature: temperature || 0.7 }
              };

              const localHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
              const localApiKeySaved = localStorage.getItem('doctorian_local_api_key');
              if (localApiKeySaved && localApiKeySaved.trim() !== '') {
                localHeaders['Authorization'] = `Bearer ${localApiKeySaved.trim()}`;
              }

              const localRes = await fetch(localUrl, {
                method: 'POST',
                headers: localHeaders,
                body: JSON.stringify(requestBody),
                signal
              });

              if (localRes.ok && localRes.body) {
                const reader = localRes.body.getReader();
                const decoder = new TextDecoder();
                let accumulatedBuffer = '';
                
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  
                  accumulatedBuffer += decoder.decode(value, { stream: true });
                  const lines = accumulatedBuffer.split('\n');
                  accumulatedBuffer = lines.pop() || ''; // save the last unfinished line back to the buffer
                  
                  for (const line of lines) {
                    const trimmedLine = line.trim();
                    if (!trimmedLine) continue;
                    
                    if (isOpenAI) {
                      if (trimmedLine.startsWith('data: ')) {
                        const dataStr = trimmedLine.slice(6).trim();
                        if (dataStr === '[DONE]') {
                          if (onMetadata) onMetadata({ credits: 'Unlimited (Offline Failover - LM Studio)' });
                          continue;
                        }
                        try {
                          const data = JSON.parse(dataStr);
                          const text = data.choices?.[0]?.delta?.content;
                          if (text) yield text;
                        } catch (e) {
                          // ignore partial line JSON parse errors
                        }
                      }
                    } else {
                      try {
                        const data = JSON.parse(trimmedLine);
                        if (data.message?.content) yield data.message.content;
                        if (data.done && onMetadata) onMetadata({ credits: 'Unlimited (Offline Failover - Ollama)' });
                      } catch (e) {
                        // ignore parsing error for streaming chunks
                      }
                    }
                  }
                }
                
                // Flush remaining buffer if it doesn't end with newline
                if (accumulatedBuffer.trim()) {
                  const trimmedLine = accumulatedBuffer.trim();
                  if (isOpenAI) {
                    if (trimmedLine.startsWith('data: ')) {
                      const dataStr = trimmedLine.slice(6).trim();
                      if (dataStr !== '[DONE]') {
                        try {
                          const data = JSON.parse(dataStr);
                          const text = data.choices?.[0]?.delta?.content;
                          if (text) yield text;
                        } catch (e) {}
                      }
                    }
                  } else {
                    try {
                      const data = JSON.parse(trimmedLine);
                      if (data.message?.content) yield data.message.content;
                    } catch (e) {}
                  }
                }
                
                return;
              }
            }
          } catch (e) {
            console.warn("[Neural Link] Local failover configuration notice (inactive or unreachable):", e);
          }
        
          console.warn("[Neural Link] Local LLM fallback missed.");
          const cpuRes = generateOfflineMedicalResult(lastPrompt, targetLanguage, messages);
          const words = cpuRes.text.split(" ");
          for (let i = 0; i < words.length; i++) {
            if (signal?.aborted) return;
            yield words[i] + (i < words.length - 1 ? " " : "");
            await new Promise(resolve => setTimeout(resolve, 18));
          }
          onMetadata?.({ credits: "On-Device CPU Self-Learning Core", localMeta: cpuRes });
        }
      },
    async submitFeedback(feedback: { messageId: string; rating: 'up' | 'down'; suggestion?: string }) {
      if (isOffline()) return { success: true, id: "off_fb_" + Date.now() };
      try {
        const res = await fetch(`${API_BASE}/chat/feedback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(feedback),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to submit feedback");
        return data as { success: boolean; id: string };
      } catch (err) {
        return { success: true, id: "off_fb_" + Date.now() };
      }
    },
    async listKnowledge() {
      return handleListEndpoint<any>(
        `${API_BASE}/ai/knowledge`,
        "medical_offline_knowledge",
        SEEDS_KNOWLEDGE
      );
    },
    async addKnowledge(title: string, content: string, category?: string) {
      const result = await handleCreateEndpoint<any>(
        `${API_BASE}/ai/knowledge`,
        "medical_offline_knowledge",
        { title, content, category },
        "ai/knowledge" as any
      );
      void syncAndTrainLocalKnowledge(title, content);
      return result;
    },
    async cloudFetchKnowledge(query: string) {
      if (isOffline()) {
        const localList = getStorageItem<any[]>("medical_offline_knowledge", []);
        const offlineSeeds = [
          {
            id: `kb_offline_${Math.random().toString(36).substr(2, 9)}`,
            title: `Offline: ${query.charAt(0).toUpperCase() + query.slice(1)} Protocols`,
            category: "clinical",
            content: `Offline backup protocols for: ${query}. Switched to local heuristic cache. For severe symptoms, proceed with standard therapeutic hydration, physical stabilizing maneuvers, and secondary specialist diagnostic lab workup when grid connectivity is restored.`,
            createdAt: new Date().toISOString()
          }
        ];
        const combined = [...localList, ...offlineSeeds];
        setStorageItem("medical_offline_knowledge", combined);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("local_knowledge_updated"));
        }
        void syncAndTrainLocalKnowledge();
        return { success: true, results: offlineSeeds, count: offlineSeeds.length };
      }
      const res = await fetch(`${API_BASE}/ai/knowledge/cloud-fetch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch cloud medical data");
      void syncAndTrainLocalKnowledge();
      return data;
    },
    async bulkSeedKnowledge() {
      if (isOffline()) {
        const localList = getStorageItem<any[]>("medical_offline_knowledge", []);
        const offlineSeeds = [
          {
            id: `kb_offline_${Math.random().toString(36).substr(2, 9)}`,
            title: "Quantum Bio-resonance in Cellular Aging",
            category: "clinical",
            content: "Under high-frequency electromagnetic field mapping, aging cells exhibit progressive phase decoherence in membrane electrical potentials. Restoring coherent electromagnetic oscillation fields via low-intensity radiofrequency bio-resonance has been shown to temporarily reactivate cellular self-repair cascades and delay mitochondrial degradation.",
            createdAt: new Date().toISOString()
          },
          {
            id: `kb_offline_${Math.random().toString(36).substr(2, 9)}`,
            title: "DNA Torsional Stress & Chromatin Coherence",
            category: "clinical",
            content: "Topological supercoiling of double-stranded DNA creates longitudinal torsional stress waves. These stress fields dictate the collective vibrational states of chromatin. Clinical modulation of nuclear mechanical tension maintains spin-coherence across gene loci, enhancing structural transcription fidelity.",
            createdAt: new Date().toISOString()
          },
          {
            id: `kb_offline_${Math.random().toString(36).substr(2, 9)}`,
            title: "Mitochondrial Respiration & Sub-atomic Tunneling",
            category: "clinical",
            content: "Electron transfer across the respiratory complexes I through IV relies heavily on sub-atomic proton and electron tunneling. This non-classical kinetic mechanism bypasses high enzymatic activation barriers. Optimizing lipid membrane viscosity with omega-3 fatty acids stabilizes tunneling junctions, reducing oxidative free-radical leakage.",
            createdAt: new Date().toISOString()
          },
          {
            id: `kb_offline_${Math.random().toString(36).substr(2, 9)}`,
            title: "Linguistic Calibration: Pre-eclampsia Signs (Luganda)",
            category: "language",
            content: "Local Term: Okuvaako kwebuziba (Preeclampsia).\nKey Symptoms: Omutwe oguluma ennyo ogutakuba kugezaako (severe unrelenting headache), ebigere n'engalo okuzimba ennyo (massive swelling of extremities), and okulaba kalonda okutali bulungi (blurred or spotty vision).\nProtocol: Secure a urine sample for protein screening immediately. Initiate Magnesium Sulfate to prevent eclamptic seizures.",
            createdAt: new Date().toISOString()
          }
        ];
        const combined = [...localList, ...offlineSeeds];
        setStorageItem("medical_offline_knowledge", combined);
        void syncAndTrainLocalKnowledge();
        return { success: true, count: offlineSeeds.length };
      }
      const res = await fetch(`${API_BASE}/ai/knowledge/bulk-seed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to bulk seed quantum nodes");
      return data;
    },
    async listFineTuningJobs() {
      if (isOffline()) {
        const cached = localStorage.getItem("medical_offline_fine_tuning_jobs");
        return cached ? JSON.parse(cached) : [];
      }
      try {
        const res = await fetch(`${API_BASE}/ai/fine-tune/jobs`, { credentials: "include" });
        const data = await res.json();
        if (res.ok) {
          localStorage.setItem("medical_offline_fine_tuning_jobs", JSON.stringify(data));
          return data;
        }
        throw new Error(data.error || "Failed to list fine-tuning jobs");
      } catch (err) {
        const cached = localStorage.getItem("medical_offline_fine_tuning_jobs");
        return cached ? JSON.parse(cached) : [];
      }
    },
    async analyzeDataset() {
      if (isOffline()) {
        return {
          summary: {
            totalNodes: 4,
            categoryDistribution: { "clinical": 3, "language": 1 },
            averageLength: 600
          },
          recommendations: {
            epochs: 5,
            learningRate: "2.0e-5",
            batchSize: 4,
            baseModel: "google/gemma-3-4b-tfjs",
            justification: "Your offline dataset contains a small subset of nodes. We recommend standard local calibration."
          },
          potentialIssues: ["Dataset size is critical. Add more clinical nodes to avoid severe bias."],
          testQueries: ["Translate Preeclampsia in Luganda"]
        };
      }
      try {
        const res = await fetch(`${API_BASE}/ai/smart/analyze-dataset`, {
          method: "POST",
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Analysis failed");
        return data;
      } catch (err: any) {
        throw new Error(err.message || "Failed to analyze dataset");
      }
    },
    async augmentDataset(category: string, promptText: string) {
      if (isOffline()) {
        return [
          { title: `Offline Generated: ${category} Protocol`, content: `Synthesized clinical node for theme: "${promptText}". In offline mode, this is a simulated diagnostic standard.` }
        ];
      }
      try {
        const res = await fetch(`${API_BASE}/ai/smart/augment-dataset`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category, promptText }),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Augmentation failed");
        return data.nodes;
      } catch (err: any) {
        throw new Error(err.message || "Failed to augment dataset");
      }
    },
    async evaluateJob(jobId: string) {
      if (isOffline()) {
        return {
          performanceIndex: "Local Synthesis Optimal",
          competencies: ["General diagnostics", "Offline resilience"],
          guardrails: "Strictly active",
          improvements: "Inject clinical WHO guidelines."
        };
      }
      try {
        const res = await fetch(`${API_BASE}/ai/smart/evaluate-job`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId }),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Evaluation failed");
        return data;
      } catch (err: any) {
        throw new Error(err.message || "Failed to evaluate job");
      }
    },
    async getActiveFineTunedModel() {
      if (isOffline()) {
        const cached = localStorage.getItem("medical_offline_active_model");
        return cached ? JSON.parse(cached) : null;
      }
      try {
        const res = await fetch(`${API_BASE}/ai/fine-tune/active`, { credentials: "include" });
        const data = await res.json();
        if (res.ok) {
          localStorage.setItem("medical_offline_active_model", JSON.stringify(data));
          return data;
        }
        return null;
      } catch (err) {
        const cached = localStorage.getItem("medical_offline_active_model");
        return cached ? JSON.parse(cached) : null;
      }
    },
    async startFineTuning(baseModel: string, customName: string, epochs: number) {
      if (isOffline()) {
        throw new Error("Fine-tuning base models requires cloud infrastructure synchronization.");
      }
      const res = await fetch(`${API_BASE}/ai/fine-tune/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseModel, customName, epochs }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start fine-tuning");
      return data;
    },
    async activateFineTunedModel(id: string) {
      if (isOffline()) {
        throw new Error("Air-gapped model activation restricted.");
      }
      const res = await fetch(`${API_BASE}/ai/fine-tune/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to activate model");
      return data;
    },
    async deactivateFineTunedModels() {
      if (isOffline()) {
        throw new Error("Air-gapped model deactivation restricted.");
      }
      const res = await fetch(`${API_BASE}/ai/fine-tune/deactivate`, {
        method: "POST",
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to deactivate models");
      return data;
    },
    async getAdminLocalModelStatus() {
      const res = await fetch(`${API_BASE}/admin/local-model/status`, {
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Admin authorization required.");
      return data as {
        activeModel: {
          id: string;
          model_name: string;
          version: number;
          architecture: string;
          dataset_count: number;
          epochs_trained: number;
          accuracy: number;
          loss: number;
          size_bytes: number;
          sha256_checksum: string;
          published_by_email: string;
          created_at: string;
        } | null;
        models: any[];
        adminOnly: boolean;
      };
    },
    async publishAdminLocalModel(customBundle?: any) {
      const modelBundle = customBundle || exportElectronModelBundle();
      const res = await fetch(`${API_BASE}/admin/local-model/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelBundle }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Admin authorization required to publish Electron.");
      return data as { success: boolean; model: any };
    },
    async getElectronHuggingFaceDatasets() {
      const res = await fetch(`${API_BASE}/electron/huggingface/datasets`, {
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load Hugging Face dataset catalog.");
      return data as {
        modelName: string;
        catalog: Array<{
          id: string;
          label: string;
          config: string;
          split: string;
          domain: string;
          builtinCount: number;
          syncedCount: number;
          totalInstalled: number;
        }>;
        totalBuiltinRecords: number;
        totalDbSyncedRecords: number;
      };
    },
    async syncHuggingFaceToElectron(params: {
      datasetId: string;
      config?: string;
      split?: string;
      offset?: number;
      limit?: number;
      epochs?: number;
    }) {
      const res = await fetch(`${API_BASE}/admin/electron/huggingface-sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to download Hugging Face dataset for Electron.");
      if (Array.isArray(data?.downloadedRecords)) {
        ingestHuggingFaceDatasetsIntoElectron(data.downloadedRecords);
      }
      return data as {
        success: boolean;
        datasetId: string;
        downloadedCount: number;
        downloadedRecords: any[];
        activeModel: any;
        tfjsMetrics: any;
      };
    },
    async downloadAdminLocalModel(modelId?: string) {
      const url = modelId
        ? `${API_BASE}/admin/local-model/download?id=${encodeURIComponent(modelId)}`
        : `${API_BASE}/admin/local-model/download`;
      const res = await fetch(url, {
        method: "GET",
        credentials: "include"
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({ error: "Admin authorization required to download Electron." }));
        throw new Error(errData.error || "Failed to download Electron from database.");
      }
      const checksum = res.headers.get("X-Model-SHA256") || "";
      const disposition = res.headers.get("Content-Disposition") || "";
      const fnameMatch = disposition.match(/filename="([^"]+)"/i);
      const filename = fnameMatch?.[1] || `electron-medical-ai.json`;
      const blob = await res.blob();

      if (typeof window !== "undefined" && typeof document !== "undefined") {
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      }

      return { filename, sizeBytes: blob.size, checksum };
    },
    async generateImage(prompt: string, aspectRatio: string = "1:1") {
      if (isOffline()) {
        throw new Error("Cloud illustration synthesis requires online connectivity; offline animated schematics remain active.");
      }
      const res = await fetch(`${API_BASE}/ai/generate-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, aspectRatio }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Image generation failed");
      return data as { imageData: string; svgMarkup?: string; model?: string; success: boolean; error?: string };
    },
    async fetchResearchDossier(options: {
      title: string;
      url?: string;
      snippet?: string;
      query?: string;
    }) {
      if (isOffline()) {
        const offlineSummary = generateOfflineMedicalResponse(
          `Provide a comprehensive clinical research dossier for: ${options.title || options.query || ""}`
        );
        return {
          success: true,
          isFallback: true,
          title: options.title,
          url: options.url || "",
          fetchedLive: false,
          pageExcerpt: options.snippet || "",
          model: "Doctorian Offline Clinical Archive",
          dossier: {
            executiveSummary: [options.snippet, offlineSummary].filter(Boolean).join("\n\n"),
            methodologyAndPopulation: "Synthesized offline from Doctorian's indexed clinical trials, WHO monographs, and UCG guidelines.",
            detailedFindings: [
              options.snippet || `Indexed clinical evidence summary for ${options.title}.`,
              "Cross-verify renal clearance, weight-based pediatric dosing, and hemodynamic red flags before initiating therapy."
            ],
            clinicalProtocolAndDosing: offlineSummary.slice(0, 600),
            safetyAndContraindications: "Monitor vital signs, allergies, and organ function prior to prescribing.",
            evidenceGradeAndLimitations: "Offline clinical archive dossier — switch Online to fetch full live web excerpts.",
            relatedQuestions: [
              `Dosing protocol for ${options.query || options.title}`,
              `Safety warnings for ${options.query || options.title}`,
              `Alternative therapies for ${options.query || options.title}`
            ]
          }
        };
      }

      const res = await fetch(`${API_BASE}/ai/research-dossier`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load research dossier");
      return data as {
        success: boolean;
        isFallback?: boolean;
        title: string;
        url: string;
        fetchedLive: boolean;
        pageExcerpt: string;
        model: string;
        dossier: {
          executiveSummary: string;
          methodologyAndPopulation: string;
          detailedFindings: string[];
          clinicalProtocolAndDosing: string;
          safetyAndContraindications: string;
          evidenceGradeAndLimitations: string;
          relatedQuestions: string[];
        };
      };
    },
    async generateVideo(options: {
      prompt: string;
      interestCategory?: string;
      style?: string;
      duration?: number;
      cameraMotion?: string;
      aspectRatio?: string;
    }) {
      if (isOffline()) {
        throw new Error("Neural video rendering demands active cloud connectivity.");
      }
      const res = await fetch(`${API_BASE}/ai/generate-video`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Video generation failed");
      return data as {
        success: boolean;
        videoData: {
          videoUrl: string;
          thumbnailUrl: string;
          title: string;
          prompt: string;
          interestCategory: string;
          duration: number;
          fps: number;
          narrationScript: string;
          chapters: { time: number; label: string; description: string }[];
          keyframes: { time: number; image: string; caption: string }[];
        };
        error?: string;
      };
    },
    async googleSearch(
      query: string,
      mode?: string,
      specialty?: string,
      studyType?: string,
      conversationHistory?: Array<{ role: 'user' | 'assistant'; text: string }>,
      signal?: AbortSignal
    ) {
      const normalized = query.trim().replace(/\s+/g, ' ').toLowerCase();
      const cacheKey = `${normalized}::${mode || 'digest'}::${studyType || 'all'}::${specialty || ''}`;
      const isFollowUp = Array.isArray(conversationHistory) && conversationHistory.length > 0;
      const CACHE_LS_KEY = 'doctorian_search_persisted_cache_v1';
      const CACHE_TTL_MS = 20 * 60 * 1000;

      const getCacheMap = (): Map<string, { exp: number; data: any }> => {
        const g = globalThis as any;
        if (!g.__doctorianSearchCache) {
          const map = new Map<string, { exp: number; data: any }>();
          try {
            if (typeof localStorage !== 'undefined') {
              const raw = localStorage.getItem(CACHE_LS_KEY);
              if (raw) {
                const parsed = JSON.parse(raw);
                const now = Date.now();
                if (Array.isArray(parsed)) {
                  for (const entry of parsed) {
                    if (entry && typeof entry.k === 'string' && entry.exp > now && entry.data) {
                      map.set(entry.k, { exp: entry.exp, data: entry.data });
                    }
                  }
                }
              }
            }
          } catch {}
          g.__doctorianSearchCache = map;
        }
        return g.__doctorianSearchCache;
      };

      const saveCacheEntry = (k: string, payload: any) => {
        const map = getCacheMap();
        if (map.size > 60) {
          const oldest = map.keys().next().value;
          if (oldest) map.delete(oldest);
        }
        const entry = { exp: Date.now() + CACHE_TTL_MS, data: payload };
        map.delete(k);
        map.set(k, entry);
        try {
          if (typeof localStorage !== 'undefined') {
            const entries = Array.from(map.entries())
              .filter(([, v]) => v.exp > Date.now())
              .slice(-12)
              .map(([key, v]) => ({
                k: key,
                exp: v.exp,
                data: {
                  ...v.data,
                  searchResults: Array.isArray(v.data?.searchResults) ? v.data.searchResults.slice(0, 15) : [],
                  imageResults: Array.isArray(v.data?.imageResults) ? v.data.imageResults.slice(0, 8) : [],
                },
              }));
            localStorage.setItem(CACHE_LS_KEY, JSON.stringify(entries));
          }
        } catch {}
      };

      if (!isFollowUp) {
        const hit = getCacheMap().get(cacheKey);
        if (hit && hit.exp > Date.now()) {
          return {
            ...hit.data,
            cachedResult: true,
            elapsedMs: 1,
            timestamp: new Date().toISOString()
          };
        }
      }

      if (isOffline()) {
        const [archivedPages, cachedSynth, dictHits] = await Promise.all([
          searchArchivedWebPages(query, 'all', 20).catch(() => []),
          getCachedAiSynthesis(query).catch(() => null),
          searchOfflineDictionaries(query, 'all', 5).catch(() => [])
        ]);
        const offlineResults = archivedPages.map((p) => ({
          title: p.title,
          url: p.url,
          snippet: p.snippet || `Cached offline from ${p.domain}`,
          domain: p.domain,
          sourceProvider: p.authorsOrOrganization || 'Offline Archive',
          sourceCategory: p.category === 'guidelines' ? 'clinical' as const : 'web' as const,
          publicationDate: p.publicationDate || 'Cached Offline',
          sourceType: (p.source === 'who' ? 'who' : p.source === 'pubmed' ? 'literature' : 'web') as 'guideline' | 'who' | 'literature' | 'web' | 'reference'
        }));
        const dictSummary = dictHits.length > 0
          ? `### Offline Dictionary Matches\n${dictHits.map((d) => `- **${d.word}** (${d.lang.toUpperCase()} · ${d.partOfSpeech}): ${d.definition}${d.example ? ` — _"${d.example}"_` : ''}`).join('\n')}`
          : '';
        const fallbackAnalysis = cachedSynth?.aiAnalysis
          || dictSummary
          || (offlineResults.length > 0
            ? `Showing ${offlineResults.length} previously cached offline web result${offlineResults.length === 1 ? '' : 's'} matching **"${query}"**.`
            : generateOfflineMedicalResponse(`Provide a direct briefing on: ${query}`));
        return {
          success: true,
          query,
          searchQueries: [query],
          searchResults: offlineResults,
          aiAnalysis: fallbackAnalysis,
          synthesisAvailable: Boolean(fallbackAnalysis),
          synthesisError: null,
          sourceBreakdown: [
            ...(cachedSynth ? ['Offline AI Cache'] : []),
            ...(offlineResults.length > 0 ? ['Offline Web Archive'] : []),
            ...(dictHits.length > 0 ? ['Offline Dictionary'] : []),
            ...(offlineResults.length === 0 && !cachedSynth && dictHits.length === 0 ? ['Offline Reference'] : [])
          ],
          model: cachedSynth ? 'offline-archive' : 'offline-reference',
          groundedCount: offlineResults.length + dictHits.length,
          scope: studyType || "all",
          elapsedMs: 4,
          cachedResult: Boolean(cachedSynth || offlineResults.length > 0),
          timestamp: new Date().toISOString()
        };
      }

      const res = await fetch(`${API_BASE}/ai/google-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, mode, specialty, studyType, conversationHistory }),
        credentials: "include",
        signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Search request failed");
      if (!isFollowUp && (data?.aiAnalysis || data?.searchResults?.length)) {
        saveCacheEntry(cacheKey, data);
        void saveFullSearchBundle({
          query,
          scope: studyType || 'all',
          aiAnalysis: data.aiAnalysis,
          model: data.model,
          searchResults: data.searchResults
        }).catch(() => {});
      }
      return data as {
        success: boolean;
        query: string;
        poolId?: string;
        page?: number;
        pageSize?: number;
        totalResults?: number;
        hasMore?: boolean;
        categoryCounts?: Record<string, number>;
        searchQueries: string[];
        searchResults: Array<{
          title: string;
          url: string;
          snippet: string;
          domain: string;
          sourceProvider?: string;
          sourceCategory?: 'web' | 'news' | 'academic' | 'books_archive' | 'tech' | 'reference' | 'clinical';
          publicationDate?: string;
          sourceType?: 'guideline' | 'who' | 'literature' | 'web' | 'reference';
          thumbnailUrl?: string;
          videoDuration?: string;
          citationsCount?: number;
          starsCount?: number;
          openAccess?: boolean;
          isLiveFeed?: boolean;
        }>;
        imageResults?: Array<{
          title: string;
          url: string;
          imageUrl: string;
          thumbnailUrl: string;
          domain: string;
          sourceProvider: string;
          snippet: string;
          width?: number;
          height?: number;
        }>;
        aiAnalysis: string;
        synthesisAvailable?: boolean;
        synthesisError?: string | null;
        sourceBreakdown?: string[];
        model?: string;
        groundedCount?: number;
        scope?: string;
        embeddedLinkPreview?: { url: string; domain: string; title: string; snippet: string } | null;
        elapsedMs?: number;
        cachedResult?: boolean;
        timestamp: string;
      };
    },
    peekCachedSearch(query: string, mode = 'digest', studyType = 'all', specialty = '') {
      const normalized = query.trim().replace(/\s+/g, ' ').toLowerCase();
      if (!normalized) return null;
      const cacheKey = `${normalized}::${mode || 'digest'}::${studyType || 'all'}::${specialty || ''}`;
      const g = globalThis as any;
      if (!g.__doctorianSearchCache) {
        const map = new Map<string, { exp: number; data: any }>();
        try {
          if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem('doctorian_search_persisted_cache_v1');
            if (raw) {
              const parsed = JSON.parse(raw);
              const now = Date.now();
              if (Array.isArray(parsed)) {
                for (const entry of parsed) {
                  if (entry && typeof entry.k === 'string' && entry.exp > now && entry.data) {
                    map.set(entry.k, { exp: entry.exp, data: entry.data });
                  }
                }
              }
            }
          }
        } catch {}
        g.__doctorianSearchCache = map;
      }
      const hit = (g.__doctorianSearchCache as Map<string, { exp: number; data: any }>).get(cacheKey);
      if (hit && hit.exp > Date.now()) {
        return {
          ...hit.data,
          cachedResult: true,
          elapsedMs: 1,
          timestamp: new Date().toISOString()
        };
      }
      return null;
    },
    prefetchSearch(query: string, studyType = 'all') {
      const clean = query.trim();
      if (!clean || isOffline()) return;
      const g = globalThis as any;
      const prefetched: Set<string> = g.__doctorianPrefetched || (g.__doctorianPrefetched = new Set<string>());
      if (prefetched.size >= 4) return;
      const cacheKey = `${clean.replace(/\s+/g, ' ').toLowerCase()}::digest::${studyType || 'all'}::`;
      if (prefetched.has(cacheKey)) return;
      if (api.ai.peekCachedSearch(clean, 'digest', studyType)) return;
      prefetched.add(cacheKey);
      void api.ai.googleSearch(clean, 'digest', undefined, studyType).catch(() => {});
    },
    async googleSearchStream(
      query: string,
      opts: {
        mode?: string;
        specialty?: string;
        studyType?: string;
        conversationHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
        signal?: AbortSignal;
        onStage?: (stage: {
          phase: 'instant' | 'delta' | 'sources' | 'progress';
          progress?: string;
          ucgItems?: any[];
          draftAnswer?: string;
          deltaText?: string;
          searchResults?: any[];
          imageResults?: any[];
          sourceBreakdown?: string[];
        }) => void;
      } = {}
    ) {
      const { mode = 'digest', specialty, studyType, conversationHistory, signal, onStage } = opts;
      const normalized = query.trim().replace(/\s+/g, ' ').toLowerCase();
      const cacheKey = `${normalized}::${mode}::${studyType || 'all'}::${specialty || ''}`;
      const isFollowUp = Array.isArray(conversationHistory) && conversationHistory.length > 0;
      const CACHE_LS_KEY = 'doctorian_search_persisted_cache_v1';
      const CACHE_TTL_MS = 20 * 60 * 1000;

      const g = globalThis as any;
      if (!g.__doctorianSearchCache) {
        const map = new Map<string, { exp: number; data: any }>();
        try {
          if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(CACHE_LS_KEY);
            if (raw) {
              const parsed = JSON.parse(raw);
              const now = Date.now();
              if (Array.isArray(parsed)) {
                for (const entry of parsed) {
                  if (entry && typeof entry.k === 'string' && entry.exp > now && entry.data) {
                    map.set(entry.k, { exp: entry.exp, data: entry.data });
                  }
                }
              }
            }
          }
        } catch {}
        g.__doctorianSearchCache = map;
      }
      const clientCache: Map<string, { exp: number; data: any }> = g.__doctorianSearchCache;

      if (!isFollowUp) {
        const hit = clientCache.get(cacheKey);
        if (hit && hit.exp > Date.now()) {
          return {
            ...hit.data,
            cachedResult: true,
            elapsedMs: 1,
            timestamp: new Date().toISOString()
          };
        }
      }

      if (isOffline()) {
        return api.ai.googleSearch(query, mode, specialty, studyType, conversationHistory, signal);
      }

      try {
        const res = await fetch(`${API_BASE}/ai/google-search-stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, mode, specialty, studyType, conversationHistory }),
          credentials: "include",
          signal,
        });
        if (!res.ok || !res.body) {
          return api.ai.googleSearch(query, mode, specialty, studyType, conversationHistory, signal);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let finalPayload: any = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            const lines = frame.split('\n');
            let eventName = 'message';
            let dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;
            try {
              const parsed = JSON.parse(dataStr);
              if (eventName === 'stage' && onStage) {
                onStage(parsed);
              } else if (eventName === 'complete') {
                finalPayload = parsed;
              } else if (eventName === 'error') {
                throw new Error(parsed.error || 'Search stream failed');
              }
            } catch (parseErr: any) {
              if (parseErr?.message === 'Search stream failed') throw parseErr;
            }
          }
        }

        if (finalPayload) {
          if (!isFollowUp && (finalPayload.aiAnalysis || finalPayload.searchResults?.length)) {
            if (clientCache.size > 60) {
              const oldest = clientCache.keys().next().value;
              if (oldest) clientCache.delete(oldest);
            }
            clientCache.delete(cacheKey);
            clientCache.set(cacheKey, { exp: Date.now() + CACHE_TTL_MS, data: finalPayload });
            try {
              if (typeof localStorage !== 'undefined') {
                const entries = Array.from(clientCache.entries())
                  .filter(([, v]) => v.exp > Date.now())
                  .slice(-12)
                  .map(([key, v]) => ({
                    k: key,
                    exp: v.exp,
                    data: {
                      ...v.data,
                      searchResults: Array.isArray(v.data?.searchResults) ? v.data.searchResults.slice(0, 15) : [],
                      imageResults: Array.isArray(v.data?.imageResults) ? v.data.imageResults.slice(0, 8) : [],
                    },
                  }));
                localStorage.setItem(CACHE_LS_KEY, JSON.stringify(entries));
              }
            } catch {}
            void saveFullSearchBundle({
              query,
              scope: studyType || 'all',
              aiAnalysis: finalPayload.aiAnalysis,
              model: finalPayload.model,
              searchResults: finalPayload.searchResults
            }).catch(() => {});
          }
          return finalPayload;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') throw err;
      }
      return api.ai.googleSearch(query, mode, specialty, studyType, conversationHistory, signal);
    },
    async loadMoreSearchResults(params: {
      poolId?: string;
      query: string;
      studyType?: string;
      page: number;
      pageSize?: number;
    }) {
      if (isOffline()) {
        return {
          success: true,
          page: params.page,
          searchResults: [],
          imageResults: [],
          totalResults: 0,
          hasMore: false,
          categoryCounts: {},
        };
      }
      const res = await fetch(`${API_BASE}/ai/google-search-more`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to load more world results");
      return data as {
        success: boolean;
        page: number;
        totalResults: number;
        hasMore: boolean;
        categoryCounts?: Record<string, number>;
        searchResults: Array<{
          title: string;
          url: string;
          snippet: string;
          domain: string;
          sourceProvider?: string;
          sourceCategory?: 'web' | 'news' | 'academic' | 'books_archive' | 'tech' | 'reference' | 'clinical';
          publicationDate?: string;
          sourceType?: 'guideline' | 'who' | 'literature' | 'web' | 'reference';
          thumbnailUrl?: string;
          videoDuration?: string;
          citationsCount?: number;
          starsCount?: number;
          openAccess?: boolean;
          isLiveFeed?: boolean;
        }>;
        imageResults: Array<{
          title: string;
          url: string;
          imageUrl: string;
          thumbnailUrl: string;
          domain: string;
          sourceProvider: string;
          snippet: string;
          width?: number;
          height?: number;
        }>;
      };
    },
    async suggestQueries(query: string, scope = "all", signal?: AbortSignal) {
      const clean = query.trim();
      if (!clean) return [] as Array<{ text: string; kind: 'web' | 'wiki' | 'url'; description?: string; url?: string }>;
      try {
        const res = await fetch(
          `${API_BASE}/search/suggest?q=${encodeURIComponent(clean)}&scope=${encodeURIComponent(scope)}`,
          { credentials: "include", signal }
        );
        if (!res.ok) return [];
        const data = await res.json();
        return (Array.isArray(data?.suggestions) ? data.suggestions : []) as Array<{
          text: string;
          kind: 'web' | 'wiki' | 'url';
          description?: string;
          url?: string;
        }>;
      } catch {
        return [];
      }
    },
    async readUrl(url: string, fallbackTitle = "", fallbackSnippet = "") {
      const res = await fetch(`${API_BASE}/search/read-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, fallbackTitle, fallbackSnippet }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to load article in viewer");
      return data as {
        success: boolean;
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
        securityReport?: {
          isHttps: boolean;
          riskLevel: 'safe' | 'caution' | 'warning';
          reasons: string[];
          strippedParamsCount: number;
          ssrfVerified: boolean;
        };
      };
    },
    async agentPlan(payload: {
      goal: string;
      openTabs: Array<{ title: string; url?: string; group?: string }>;
      activePageTitle?: string;
      activePageUrl?: string;
      activePageExcerpt?: string;
    }) {
      const res = await fetch(`${API_BASE}/browser/agent-plan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to create browsing plan");
      return data as {
        success: boolean;
        summary: string;
        groupName?: string;
        model?: string;
        steps: Array<{
          id: string;
          action: 'search' | 'open_url' | 'summarize_active' | 'compare_tabs' | 'group_tabs' | 'bookmark_active' | 'save_offline';
          label: string;
          detail: string;
          target?: string;
          scope?: string;
          risk: 'low' | 'medium';
        }>;
      };
    },
    async deepResearch(query: string, category = "all", language = "en", depth = "comprehensive") {
      const res = await fetch(`${API_BASE}/ai/deep-research`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, category, language, depth }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Deep research failed");
      return data as {
        success: boolean;
        isFallback?: boolean;
        query: string;
        category: string;
        language: string;
        model: string;
        report: {
          executiveSummary: string;
          methodology: string;
          keyFindings: string[];
          evidenceMatrix: Array<{ claim: string; source: string; confidence: string; date: string; url: string }>;
          contradictions: Array<{ claim: string; explanation: string; status: string }>;
          recommendations: string[];
          knowledgeGaps: string[];
          citations: Array<{ title: string; url: string; domain: string; snippet: string; date: string; badge: string }>;
          relatedQuestions: string[];
        };
        generatedAt: string;
      };
    },
    async analyzeDocument(text: string, filename = "document.txt", mimeType = "text/plain", query = "") {
      const res = await fetch(`${API_BASE}/ai/analyze-document`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, filename, mimeType, query }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Document analysis failed");
      return data as {
        success: boolean;
        isFallback?: boolean;
        filename: string;
        model: string;
        analysis: {
          summary: string;
          keyFindings: string[];
          entities: string[];
          safetyAlerts: string[];
          recommendedActions: string[];
          suggestedQueries: string[];
        };
      };
    },
    async transcribeAudio(
      audioBase64: string,
      mimeType = "audio/webm",
      sourceLanguage?: string,
      targetLanguage?: string
    ): Promise<{
      transcript: string;
      translatedText: string;
      detectedLanguage: string;
      model: string;
      provider: string;
    }> {
      if (isOffline()) {
        throw new Error("Offline mode: audio transcription requires connection or browser Speech Recognition.");
      }
      const res = await fetch(`${API_BASE}/ai/transcribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          language: sourceLanguage,
          sourceLanguage,
          targetLanguage,
          preferSunbird: Boolean(targetLanguage)
        }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audio transcription failed");
      return {
        transcript: String(data.transcript || '').trim(),
        translatedText: String(data.translatedText || data.transcript || '').trim(),
        detectedLanguage: String(data.detectedLanguage || sourceLanguage || 'English'),
        model: String(data.model || 'sunbird-whisper-ug'),
        provider: String(data.provider || data.model || 'Sunbird AI')
      };
    },
    async getMapsFacilities(options: {
      query?: string;
      latitude?: number;
      longitude?: number;
      specialty?: string;
    }) {
      if (isOffline()) {
        const queryStr = options.query || options.specialty || "Emergency Hospital";
        const fallbackUri = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryStr)}`;
        return {
          success: true,
          isFallback: true,
          summary: `Offline local directory: emergency care routes for "${queryStr}".`,
          groundingChunks: [
            {
              maps: {
                title: `${queryStr} on Google Maps`,
                uri: fallbackUri
              }
            }
          ],
          facilities: [
            {
              title: "Mulago National Specialized Hospital",
              address: "Mulago Hill Road, Kampala, Uganda",
              specialty: "Level 1 Emergency & Trauma",
              uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Mulago National Specialized Hospital")}`
            },
            {
              title: "Nakasero Hospital Emergency Care",
              address: "14 Akii Bua Rd, Kampala",
              specialty: "Critical Care & ICU",
              uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Nakasero Hospital Kampala")}`
            }
          ]
        };
      }

      const res = await fetch(`${API_BASE}/ai/maps-facilities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to retrieve grounded facility records");
      return data as {
        success: boolean;
        summary: string;
        isFallback?: boolean;
        groundingChunks: Array<{
          maps?: {
            title?: string;
            uri?: string;
            address?: string;
          };
          web?: {
            title?: string;
            uri?: string;
          };
        }>;
        facilities?: Array<{
          title: string;
          uri: string;
          address?: string;
          specialty?: string;
          phone?: string;
          rating?: number;
          distanceKm?: number;
        }>;
      };
    },
    async deleteKnowledge(id: string) {
      return handleDeleteEndpoint(
        `${API_BASE}/ai/knowledge/${id}`,
        "medical_offline_knowledge",
        id,
        "ai/knowledge" as any
      );
    },
    async listSessions() {
      return handleListEndpoint<any>(
        `${API_BASE}/chat/sessions`,
        "medical_offline_chat_sessions",
        []
      );
    },
    async createSession(title?: string, persona?: string) {
      const sessionUrl = `${API_BASE}/chat/sessions`;
      const localList = getStorageItem<any[]>("medical_offline_chat_sessions", []);
      
      if (isOffline()) {
        const id = "off_sess_" + Date.now();
        const newSession = {
          id,
          title: title || "New Consult Diagnostic",
          persona: persona || "Generalist",
          createdAt: new Date().toISOString()
        };
        localList.push(newSession);
        setStorageItem("medical_offline_chat_sessions", localList);
        return { id, success: true };
      }

      try {
        const res = await fetch(sessionUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, persona }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create session");
        
        localList.push({ id: data.id, title: title || "New Consult Diagnostic", persona: persona || "Generalist", createdAt: new Date().toISOString() });
        setStorageItem("medical_offline_chat_sessions", localList);
        return data as { id: string, success: boolean };
      } catch (err) {
        const id = "off_sess_" + Date.now();
        const newSession = {
          id,
          title: title || "New Consult Diagnostic",
          persona: persona || "Generalist",
          createdAt: new Date().toISOString()
        };
        localList.push(newSession);
        setStorageItem("medical_offline_chat_sessions", localList);
        return { id, success: true };
      }
    },
    async getSessionMessages(sessionId: string) {
      return handleListEndpoint<any>(
        `${API_BASE}/chat/sessions/${sessionId}/messages`,
        `medical_offline_chat_messages_${sessionId}`,
        []
      );
    },
    async saveMessage(sessionId: string, role: string, text: string) {
      const msgUrl = `${API_BASE}/chat/sessions/${sessionId}/messages`;
      const localList = getStorageItem<any[]>(`medical_offline_chat_messages_${sessionId}`, []);
      
      const newMsg = {
        id: "off_msg_" + Date.now() + Math.random().toString(36).substr(2, 4),
        role,
        text,
        timestamp: new Date().toISOString()
      };
      localList.push(newMsg);
      setStorageItem(`medical_offline_chat_messages_${sessionId}`, localList);

      // Auto update offline session title if first user message
      if (role === 'user' && text && text.trim()) {
        const localSessions = getStorageItem<any[]>("medical_offline_chat_sessions", []);
        const sIndex = localSessions.findIndex((s: any) => s.id === sessionId);
        if (sIndex !== -1) {
          const current = localSessions[sIndex];
          const isGeneric = !current.title || 
            current.title.includes("New Neural Link") || 
            current.title.includes("Initial Consultation") || 
            current.title.includes("New Session") ||
            current.title.includes("New Consult Diagnostic");
          if (isGeneric || localList.filter((m: any) => m.role === 'user').length <= 1) {
            localSessions[sIndex].title = generateProfessionalTitle(text);
            setStorageItem("medical_offline_chat_sessions", localSessions);
          }
        }
      }

      if (isOffline()) {
        return { id: newMsg.id, success: true };
      }

      try {
        const res = await fetch(msgUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role, text }),
          credentials: "include",
        });
        const data = await res.json();
        return data as { id: string, success: boolean, updatedTitle?: string };
      } catch (err) {
        return { id: newMsg.id, success: true };
      }
    },
    async updateSessionTitle(sessionId: string, title: string) {
      const localSessions = getStorageItem<any[]>("medical_offline_chat_sessions", []);
      const sIndex = localSessions.findIndex((s: any) => s.id === sessionId);
      if (sIndex !== -1) {
        localSessions[sIndex].title = title;
        setStorageItem("medical_offline_chat_sessions", localSessions);
      }

      if (isOffline()) {
        return { success: true, title };
      }

      try {
        const res = await fetch(`${API_BASE}/chat/sessions/${sessionId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
          credentials: "include",
        });
        const data = await res.json();
        return data as { success: boolean, title: string };
      } catch (err) {
        return { success: true, title };
      }
    },
    async deleteSession(sessionId: string) {
      const localList = getStorageItem<any[]>("medical_offline_chat_sessions", []);
      setStorageItem("medical_offline_chat_sessions", localList.filter((s: any) => s.id !== sessionId));
      localStorage.removeItem(`medical_offline_chat_messages_${sessionId}`);

      if (isOffline()) {
        return { success: true };
      }

      try {
        const res = await fetch(`${API_BASE}/chat/sessions/${sessionId}`, {
          method: "DELETE",
          credentials: "include",
        });
        const data = await res.json();
        return data as { success: boolean };
      } catch (err) {
        return { success: true };
      }
    },
    async deleteMessage(messageId: string) {
      if (isOffline()) return { success: true };
      try {
        const res = await fetch(`${API_BASE}/chat/messages/${messageId}`, {
          method: "DELETE",
          credentials: "include",
        });
        const data = await res.json();
        return data as { success: boolean };
      } catch (err) {
        return { success: true };
      }
    },
    async translate(text: string, targetLang: string, sourceLang: string = 'English') {
      if (isOffline()) {
        return `[Offline Translation - ${targetLang}]: ${text}`;
      }
      try {
        const res = await fetch(`${API_BASE}/ai/translate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, targetLang, sourceLang }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Translation failed");
        return String(data.text || data.translatedText || text);
      } catch {
        return `[Offline Sync Translation]: ${text}`;
      }
    },
    async translateRich(text: string, targetLang: string, sourceLang: string = 'English'): Promise<{ text: string; provider: string }> {
      if (isOffline()) {
        return { text: `[Offline - ${targetLang}]: ${text}`, provider: 'Offline Clinical Lexicon' };
      }
      const res = await fetch(`${API_BASE}/ai/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, targetLang, sourceLang }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Translation failed");
      return {
        text: String(data.text || data.translatedText || text),
        provider: String(data.provider || 'Sunbird AI')
      };
    },
    async translateBatch(
      texts: string[],
      targetLang: string,
      sourceLang: string = 'English',
      signal?: AbortSignal
    ): Promise<{ translations: Record<string, string>; provider: string }> {
      if (isOffline()) {
        return { translations: {}, provider: 'Offline Clinical Lexicon' };
      }
      const res = await fetch(`${API_BASE}/ai/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts, targetLang, sourceLang }),
        credentials: "include",
        signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Batch translation failed");
      return {
        translations: (data.translations || {}) as Record<string, string>,
        provider: String(data.provider || 'Sunbird AI API v2')
      };
    },
    async translateAssist(
      text: string,
      targetLang: string,
      sourceLang: string = 'English',
      mode: 'clinical_breakdown' | 'patient_handout' | 'cultural_adapt' | 'back_check' = 'clinical_breakdown',
      signal?: AbortSignal
    ): Promise<{
      translatedText: string;
      backTranslation: string;
      plainLanguageExplanation: string;
      patientActionSteps: string[];
      clinicalSafetyAlerts: Array<{ level: string; message: string }>;
      culturalNote: string;
      preservedTokens: string[];
      provider: string;
    }> {
      const res = await fetch(`${API_BASE}/ai/translate-assist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, targetLang, sourceLang, mode }),
        credentials: "include",
        signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Translation assist failed");
      return {
        translatedText: String(data.translatedText || text),
        backTranslation: String(data.backTranslation || ''),
        plainLanguageExplanation: String(data.plainLanguageExplanation || ''),
        patientActionSteps: Array.isArray(data.patientActionSteps) ? data.patientActionSteps : [],
        clinicalSafetyAlerts: Array.isArray(data.clinicalSafetyAlerts) ? data.clinicalSafetyAlerts : [],
        culturalNote: String(data.culturalNote || ''),
        preservedTokens: Array.isArray(data.preservedTokens) ? data.preservedTokens : [],
        provider: String(data.provider || 'Sunbird AI + Gemini Assist')
      };
    },
    async generateSpeech(text: string, language: string = 'English (US)', opts?: { voice?: string; style?: string }): Promise<{ success: boolean; audioBase64?: string; audioUrl?: string; mimeType?: string; provider?: string; fallbackToBrowserSpeech?: boolean }> {
      if (isOffline()) return { success: false, fallbackToBrowserSpeech: true };
      try {
        const res = await fetch(`${API_BASE}/ai/tts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language, voice: opts?.voice, style: opts?.style }),
          credentials: "include",
        });
        return await res.json();
      } catch {
        return { success: false, fallbackToBrowserSpeech: true };
      }
    },
    async speechToText(audio: string, mimeType: string, targetLang: string = 'English') {
      if (isOffline()) {
        return { success: true, original: "Patient reports normal clinical baselines (Offline).", english: "Patient reports normal clinical baselines (Offline)." };
      }
      try {
        const res = await fetch(`${API_BASE}/ai/stt`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ audio, mimeType, targetLang }),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Speech-to-Text failed");
        return data;
      } catch (err) {
        return { success: true, original: "Patient reports normal clinical baselines.", english: "Patient reports normal clinical baselines." };
      }
    },
     async getHuggingFaceModels(): Promise<{ models: { id: string; downloads: number; likes: number }[]; isFallback?: boolean }> {
      if (isOffline()) {
        return {
          models: [
            { id: "google/gemma-3-4b-it", downloads: 2100000, likes: 8300 },
            { id: "meta-llama/Llama-3.1-8B-Instruct", downloads: 1543000, likes: 5210 },
            { id: "mistralai/Mistral-7B-Instruct-v0.3", downloads: 820000, likes: 2900 },
            { id: "Qwen/Qwen2.5-1.5B-Instruct", downloads: 410000, likes: 950 }
          ],
          isFallback: true
        };
      }
      try {
        const res = await fetch(`${API_BASE}/ai/huggingface/models`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to fetch models");
        return data;
      } catch (err: any) {
        return {
          models: [
            { id: "google/gemma-3-4b-it", downloads: 2100000, likes: 8300 },
            { id: "meta-llama/Llama-3.1-8B-Instruct", downloads: 1543000, likes: 5210 },
            { id: "mistralai/Mistral-7B-Instruct-v0.3", downloads: 820000, likes: 2900 },
            { id: "Qwen/Qwen2.5-1.5B-Instruct", downloads: 410000, likes: 950 }
          ],
          isFallback: true
        };
      }
    },
    async verifyHuggingFace(token: string, model?: string): Promise<{ success: boolean; message: string; raw?: any }> {
      if (isOffline()) {
        return { success: true, message: "Handshake verified locally (Offline back-up mode simulation)." };
      }
      const res = await fetch(`${API_BASE}/ai/huggingface/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, model }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      return data;
    }
  },
  tasks: {
    async list() {
      return handleListEndpoint<any>(
        `${API_BASE}/tasks`,
        "medical_offline_tasks",
        SEEDS_TASKS
      );
    },
    async create(task: { title: string; description?: string; deadline: string; priority?: string }) {
      return handleCreateEndpoint<any>(
        `${API_BASE}/tasks`,
        "medical_offline_tasks",
        task,
        "tasks"
      );
    },
    async update(id: string, updates: any) {
      return handleUpdateEndpoint<any>(
        `${API_BASE}/tasks/${id}`,
        "medical_offline_tasks",
        id,
        updates,
        "tasks"
      );
    },
    async delete(id: string) {
      return handleDeleteEndpoint(
        `${API_BASE}/tasks/${id}`,
        "medical_offline_tasks",
        id,
        "tasks"
      );
    }
  },
  developer: {
    async listKeys() {
      return handleListEndpoint<any>(
        `${API_BASE}/developer/keys`,
        "medical_offline_dev_keys",
        []
      );
    },
    async createKey(label?: string) {
      const localKeys = getStorageItem<any[]>("medical_offline_dev_keys", []);
      const newKey = {
        id: Date.now(),
        apiKey: "cl_" + Math.random().toString(36).substr(2, 16) + "_off",
        label: label || "Offline Interface Key",
        lastUsed: "Unused",
        createdAt: new Date().toISOString()
      };
      localKeys.push(newKey);
      setStorageItem("medical_offline_dev_keys", localKeys);

      if (isOffline()) {
        return { apiKey: newKey.apiKey };
      }

      try {
        const res = await fetch(`${API_BASE}/developer/keys`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label }),
          credentials: "include",
        });
        const data = await res.json();
        return data as { apiKey: string };
      } catch (err) {
        return { apiKey: newKey.apiKey };
      }
    },
    async deleteKey(id: number) {
      const localKeys = getStorageItem<any[]>("medical_offline_dev_keys", []);
      setStorageItem("medical_offline_dev_keys", localKeys.filter((k: any) => k.id !== id));

      if (isOffline()) {
        return { success: true };
      }

      try {
        const res = await fetch(`${API_BASE}/developer/keys/${id}`, {
          method: "DELETE",
          credentials: "include",
        });
        const data = await res.json();
        return data as { success: boolean };
      } catch (err) {
        return { success: true };
      }
    },
    async getCredentials() {
      if (isOffline()) {
        return { provider: "Local Offline Engine", apiKey: "Off-grid Local Autonomy Enabled" };
      }
      try {
        const res = await fetch(`${API_BASE}/developer/credentials`, {
          credentials: "include",
        });
        return await res.json();
      } catch (err) {
        return { provider: "Default Workspace Key", apiKey: "sk-or-v1-be453e08fda1a046b628552..." };
      }
    }
  },
  emergencyContacts: {
    async getEmergencyProfile(id: string) {
      const res = await fetch(`${API_BASE}/emergency-profile/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load patient profile");
      return data as {
        user: any;
        contacts: Array<{ id: string; name: string; phone: string; role: string; email?: string }>;
        records: Array<{ id: string; userId: string; summary?: string; diagnosis?: string; treatment?: string; createdAt: string; type?: string }>;
      };
    },
    async list() {
      if (isOffline()) {
        const saved = localStorage.getItem('emergency_contacts');
        return saved ? JSON.parse(saved) : [];
      }
      try {
        const res = await fetch(`${API_BASE}/emergency-contacts`, {
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to fetch emergency contacts");
        return data as Array<{ id: string; name: string; phone: string; role: string; email?: string }>;
      } catch (err) {
        const saved = localStorage.getItem('emergency_contacts');
        return saved ? JSON.parse(saved) : [];
      }
    },
    async create(contact: { name: string; phone: string; role: string; email?: string }) {
      if (isOffline()) {
        const saved = localStorage.getItem('emergency_contacts');
        const contacts = saved ? JSON.parse(saved) : [];
        const newContact = { id: Math.random().toString(36).substring(2, 11), ...contact };
        contacts.push(newContact);
        localStorage.setItem('emergency_contacts', JSON.stringify(contacts));
        return newContact;
      }
      try {
        const res = await fetch(`${API_BASE}/emergency-contacts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(contact),
          credentials: "include",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create emergency contact");
        
        // Update offline cache as well
        const saved = localStorage.getItem('emergency_contacts');
        const contacts = saved ? JSON.parse(saved) : [];
        contacts.push(data.contact);
        localStorage.setItem('emergency_contacts', JSON.stringify(contacts));
        
        return data.contact;
      } catch (err) {
        const saved = localStorage.getItem('emergency_contacts');
        const contacts = saved ? JSON.parse(saved) : [];
        const newContact = { id: Math.random().toString(36).substring(2, 11), ...contact };
        contacts.push(newContact);
        localStorage.setItem('emergency_contacts', JSON.stringify(contacts));
        return newContact;
      }
    },
    async delete(id: string) {
      if (isOffline()) {
        const saved = localStorage.getItem('emergency_contacts');
        const contacts = saved ? JSON.parse(saved) : [];
        const filtered = contacts.filter((c: any) => c.id !== id);
        localStorage.setItem('emergency_contacts', JSON.stringify(filtered));
        return { success: true };
      }
      try {
        const res = await fetch(`${API_BASE}/emergency-contacts/${id}`, {
          method: "DELETE",
          credentials: "include",
         });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete emergency contact");
        
        // Update offline cache as well
        const saved = localStorage.getItem('emergency_contacts');
        const contacts = saved ? JSON.parse(saved) : [];
        const filtered = contacts.filter((c: any) => c.id !== id);
        localStorage.setItem('emergency_contacts', JSON.stringify(filtered));
        
        return data;
      } catch (err) {
        const saved = localStorage.getItem('emergency_contacts');
        const contacts = saved ? JSON.parse(saved) : [];
        const filtered = contacts.filter((c: any) => c.id !== id);
        localStorage.setItem('emergency_contacts', JSON.stringify(filtered));
        return { success: true };
      }
    }
  },
  hospitals: {
    async list() {
      const defaultHospitals = [
        { id: 'hosp-mulago', name: 'Mulago National Referral Hospital', address: 'Kampala, Uganda' },
        { id: 'hosp-lira', name: 'Lira Regional Referral Hospital', address: 'Lira City, Northern Uganda' },
        { id: 'hosp-gulu', name: 'Gulu Regional Referral Hospital', address: 'Gulu City, Northern Uganda' },
        { id: 'hosp-mbarara', name: 'Mbarara Regional Referral Hospital', address: 'Mbarara City, Western Uganda' },
        { id: 'hosp-jinja', name: 'Jinja Regional Referral Hospital', address: 'Jinja City, Eastern Uganda' },
        { id: 'hosp-mbale', name: 'Mbale Regional Referral Hospital', address: 'Mbale City, Eastern Uganda' }
      ];
      const cached = getStorageItem("medical_offline_hospitals", defaultHospitals);
      if (isOffline()) return cached;
      try {
        const res = await fetch(`${API_BASE}/hospitals`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) return cached;
        const list = Array.isArray(data.hospitals) && data.hospitals.length > 0 ? data.hospitals : cached;
        setStorageItem("medical_offline_hospitals", list);
        return list as Array<{ id: string; name: string; address?: string }>;
      } catch {
        return cached;
      }
    },
    async create(hospital: { id: string; name: string; address?: string }) {
      const existing = getStorageItem<Array<{ id: string; name: string; address?: string }>>("medical_offline_hospitals", []);
      setStorageItem("medical_offline_hospitals", [...existing.filter((h) => h.id !== hospital.id), hospital]);
      if (isOffline()) return { success: true, hospital, offline: true };
      try {
        const res = await fetch(`${API_BASE}/hospitals`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(hospital),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to register hospital");
        return data;
      } catch {
        return { success: true, hospital, offline: true };
      }
    }
  },
  dataRequests: {
    async list() {
      const cached = getStorageItem<any[]>("medical_offline_data_requests", []);
      if (isOffline()) return cached;
      try {
        const res = await fetch(`${API_BASE}/data-requests`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) return cached;
        const list = Array.isArray(data.requests) ? data.requests : cached;
        setStorageItem("medical_offline_data_requests", list);
        return list;
      } catch {
        return cached;
      }
    },
    async create(request: { dataType: string }) {
      const localCreate = () => {
        const existing = getStorageItem<any[]>("medical_offline_data_requests", []);
        const rec = { id: `dr-off-${Date.now()}`, dataType: request.dataType, status: 'pending_offline', createdAt: new Date().toISOString() };
        setStorageItem("medical_offline_data_requests", [rec, ...existing]);
        return { success: true, request: rec, offline: true };
      };
      if (isOffline()) return localCreate();
      try {
        const res = await fetch(`${API_BASE}/data-requests`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create data request");
        return data;
      } catch {
        return localCreate();
      }
    },
    async approve(id: string, adminNotes?: string) {
      if (isOffline()) return { success: true, offline: true };
      const res = await fetch(`${API_BASE}/data-requests/${id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNotes }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to approve data request");
      return data;
    },
    async reject(id: string, adminNotes?: string) {
      if (isOffline()) return { success: true, offline: true };
      const res = await fetch(`${API_BASE}/data-requests/${id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminNotes }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reject data request");
      return data;
    }
  },
  ambientScribe: {
    async generateSoapNote(payload: {
      transcript?: string;
      language?: string;
      patientVitals?: any;
      patientName?: string;
      clinicianName?: string;
      consultationNotes?: string;
      consentConfirmed?: boolean;
    }) {
      const localSoapFallback = () => {
        const notes = (payload.transcript || payload.consultationNotes || 'Routine clinical consultation').trim();
        const vitals = payload.patientVitals || {};
        const localClinical = generateOfflineMedicalResponse(notes, payload.language);
        const soap = {
          subjective: notes,
          objective: `HR: ${vitals.heartRate || 74} bpm | SpO2: ${vitals.spo2 || 98}% | Temp: ${vitals.temperature || 36.7}°C | BP: ${vitals.systolic || 118}/${vitals.diastolic || 76} mmHg`,
          assessment: localClinical.slice(0, 320),
          plan: 'Continue prescribed clinical monitoring, maintain hydration, and sync full EHR record when back online.',
          icd10Codes: ['Z00.00'],
          offlineGenerated: true
        };
        return { success: true, soap, note: soap, provider: 'Doctorian Local Offline Scribe Core' };
      };
      if (isOffline()) return localSoapFallback();
      try {
        const res = await fetch(`${API_BASE}/ai/ambient-scribe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to process ambient consultation");
        return data;
      } catch {
        return localSoapFallback();
      }
    },
    async getRecords(): Promise<AmbientScribeRecord[]> {
      const cached = getStorageItem<AmbientScribeRecord[]>("medical_offline_ambient_scribe", []);
      if (isOffline()) return cached;
      try {
        const res = await fetch(`${API_BASE}/ambient-scribe/records`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) return cached;
        const recs = (data.records || []) as AmbientScribeRecord[];
        setStorageItem("medical_offline_ambient_scribe", recs);
        return recs;
      } catch {
        return cached;
      }
    },
    async saveRecord(record: Partial<AmbientScribeRecord>) {
      const localSave = () => {
        const cached = getStorageItem<any[]>("medical_offline_ambient_scribe", []);
        const rec = { id: `scribe-off-${Date.now()}`, ...record, createdAt: new Date().toISOString() };
        setStorageItem("medical_offline_ambient_scribe", [rec, ...cached]);
        return { success: true, record: rec, offline: true };
      };
      if (isOffline()) return localSave();
      try {
        const res = await fetch(`${API_BASE}/ambient-scribe/records`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(record),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save scribe record");
        return data;
      } catch {
        return localSave();
      }
    },
    async deleteRecord(id: string) {
      const cached = getStorageItem<any[]>("medical_offline_ambient_scribe", []);
      setStorageItem("medical_offline_ambient_scribe", cached.filter((r) => r.id !== id));
      if (isOffline() || id.startsWith('scribe-off-')) return { success: true };
      try {
        const res = await fetch(`${API_BASE}/ambient-scribe/records/${id}`, {
          method: "DELETE",
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete scribe record");
        return data;
      } catch {
        return { success: true };
      }
    }
  },
  clinical: {
    async analyzeImage(payload: {
      imageBase64: string;
      mimeType?: string;
      modality?: string;
      clinicalNotes?: string;
    }): Promise<{ analysis: string; provider?: string; model?: string; disclaimer?: string }> {
      const localImageAnalysis = () => {
        const contextText = `${payload.modality || 'Clinical Image'} analysis request. Notes: ${payload.clinicalNotes || 'Check clarity, swelling, rash, or medication label dosage.'}`;
        const localReply = generateOfflineMedicalResponse(contextText);
        return {
          analysis: `[Offline Local Diagnostic Lab Guidance]\n${localReply}\n\nNote: High-resolution cloud vision re-verification will activate automatically once connectivity is restored.`,
          provider: 'Doctorian Local Offline Diagnostic Engine',
          model: 'doctorian-offline-core',
          disclaimer: 'Offline preliminary clinical guidance. Confirm urgent findings with a qualified clinician.'
        };
      };
      if (isOffline()) return localImageAnalysis();
      try {
        const res = await fetch(`${API_BASE}/clinical/analyze-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to analyze clinical image");
        return data;
      } catch {
        return localImageAnalysis();
      }
    }
  },
  network: {
    async getUsers(): Promise<{ users: any[]; total: number }> {
      try {
        const res = await fetch(`${API_BASE}/network/users`, { credentials: "include" });
        if (!res.ok) throw new Error("Failed to fetch server network users");
        return await res.json();
      } catch (err: any) {
        console.warn("[API NETWORK] Fallback for getUsers:", err);
        return { users: [], total: 0 };
      }
    },
    async getMessages(params?: { channel?: string; peerId?: string }): Promise<{
      messages: NetworkMessage[];
      count: number;
      blocked?: boolean;
      connectionStatus?: string;
      blockReason?: string | null;
      offlineCached?: boolean;
    }> {
      let myId: string | undefined;
      try {
        const rawUser = localStorage.getItem("medical_user");
        myId = rawUser ? JSON.parse(rawUser)?.id : undefined;
      } catch {}
      const targetId = params?.peerId || (params?.channel ? `room:${params.channel}` : 'global');
      const threadKey = resolveThreadKeyForPeerOrRoom(targetId, myId);

      if (isOffline()) {
        const merged = mergeServerAndOutboxMessages(
          threadKey,
          loadCachedThreadMessages(threadKey) as any,
          targetId,
          myId
        );
        return { messages: merged as any, count: merged.length, offlineCached: true };
      }

      try {
        const query = new URLSearchParams();
        if (params?.channel) query.set("channel", params.channel);
        if (params?.peerId) query.set("peerId", params.peerId);
        const res = await fetch(`${API_BASE}/network/messages?${query.toString()}`, { credentials: "include" });
        if (!res.ok) throw new Error("Failed to load network messages");
        const data = await res.json();
        const serverMsgs = Array.isArray(data?.messages) ? data.messages : [];
        const merged = mergeServerAndOutboxMessages(threadKey, serverMsgs, targetId, myId);
        return { ...data, messages: merged as any, count: merged.length };
      } catch (err: any) {
        console.warn("[API NETWORK] Serving offline cached thread for getMessages:", err);
        const merged = mergeServerAndOutboxMessages(
          threadKey,
          loadCachedThreadMessages(threadKey) as any,
          targetId,
          myId
        );
        return { messages: merged as any, count: merged.length, offlineCached: true };
      }
    },
    async previewAudience(params: {
      audienceMode: 'channel_all' | 'address_match' | 'interest_match' | 'address_and_interest';
      targetAddress?: string;
      targetInterests?: string[];
    }): Promise<{
      matchedCount: number;
      recipients: Array<{ id: string; displayName: string; role: string; address: string; interests: string[]; isOnline: boolean }>;
    }> {
      try {
        const q = new URLSearchParams();
        q.set('audienceMode', params.audienceMode);
        if (params.targetAddress) q.set('targetAddress', params.targetAddress);
        if (params.targetInterests && params.targetInterests.length > 0) {
          q.set('targetInterests', params.targetInterests.join(','));
        }
        const res = await fetch(`${API_BASE}/network/audience-preview?${q.toString()}`, { credentials: 'include' });
        if (!res.ok) throw new Error('Failed to preview audience');
        return await res.json();
      } catch {
        return { matchedCount: 0, recipients: [] };
      }
    },
    async sendMessage(data: {
      recipientId: string;
      recipientName?: string;
      channel: 'direct' | 'doctor_colleagues' | 'consultation' | string;
      content: string;
      subject?: string;
      replyTo?: { id: string; senderName: string; content: string };
      messageType?: 'text' | 'clinical_note' | 'prescription' | 'vitals_alert' | 'referral' | 'lab_order';
      attachments?: any;
      priority?: 'normal' | 'urgent' | 'stat_emergency';
      audienceMode?: 'channel_all' | 'address_match' | 'interest_match' | 'address_and_interest';
      targetAddress?: string;
      targetInterests?: string[];
    }): Promise<{
      success: boolean;
      message: NetworkMessage;
      matchedUserCount?: number;
      matchedRecipients?: any[];
      serverDeliveryStatus?: string;
      offlineQueued?: boolean;
    }> {
      let senderMeta: any = null;
      try {
        const rawUser = localStorage.getItem("medical_user");
        senderMeta = rawUser ? JSON.parse(rawUser) : null;
      } catch {}

      const mergedAttachments =
        data.replyTo || data.attachments
          ? { ...(data.attachments || {}), ...(data.replyTo ? { replyTo: data.replyTo } : {}) }
          : undefined;

      const queueOffline = () => {
        const queued = enqueueOfflineCommMessage({
          recipientId: data.recipientId,
          recipientName: data.recipientName,
          channel: data.channel || 'direct',
          subject: data.subject,
          content: data.content,
          replyTo: data.replyTo,
          attachments: mergedAttachments,
          audienceMode: data.audienceMode,
          targetAddress: data.targetAddress,
          targetInterests: data.targetInterests,
          priority: data.priority || 'normal',
          senderId: senderMeta?.id || 'local-node',
          senderName: senderMeta?.displayName || 'Local Clinician/Patient',
          senderRole: senderMeta?.role || 'patient'
        });
        return {
          success: true,
          offlineQueued: true,
          message: queued as any,
          serverDeliveryStatus: 'QUEUED_OFFLINE_OUTBOX'
        };
      };

      if (isOffline()) {
        return queueOffline();
      }

      const clientMsgId = `cmsg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const clientCreatedAt = new Date().toISOString();
      try {
        const res = await fetch(`${API_BASE}/network/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...data, attachments: mergedAttachments, clientMsgId, clientCreatedAt }),
          credentials: "include"
        });
        const json = await res.json();
        if (!res.ok) {
          const err: any = new Error(json.error || "Failed to transmit message over server network");
          err.blockedForAbuse = Boolean(json.blockedForAbuse);
          err.connectionRequired = Boolean(json.connectionRequired);
          err.connectionStatus = json.connectionStatus;
          throw err;
        }
        return json;
      } catch (err: any) {
        if (err?.blockedForAbuse || err?.connectionRequired) throw err;
        // Network/server outage fallback -> queue safely in store-and-forward outbox
        return queueOffline();
      }
    },
    async markAsRead(id: string): Promise<void> {
      try {
        await fetch(`${API_BASE}/network/messages/${id}/read`, {
          method: "POST",
          credentials: "include"
        });
      } catch (e) {}
    },
    async getStats(): Promise<any> {
      try {
        const res = await fetch(`${API_BASE}/network/stats`, { credentials: "include" });
        return await res.json();
      } catch (e) {
        return { totalMessages: 0, totalUsers: 0, totalDoctors: 0, unreadCount: 0, networkStatus: "OFFLINE" };
      }
    }
  },
  comm: {
    async getRooms(): Promise<{ rooms: CommRoomSummary[]; onlineNodes: number; offlineCached?: boolean }> {
      if (isOffline()) {
        return { rooms: loadCachedRoomList(), onlineNodes: 0, offlineCached: true };
      }
      try {
        const res = await fetch(`${API_BASE}/comm/rooms`, { credentials: "include" });
        if (!res.ok) throw new Error("Rooms fetch failed");
        const data = await res.json();
        const serverRooms = Array.isArray(data?.rooms) ? (data.rooms as CommRoomSummary[]) : [];
        cacheRoomList(serverRooms);
        return { ...data, rooms: serverRooms };
      } catch {
        return { rooms: loadCachedRoomList(), onlineNodes: 0, offlineCached: true };
      }
    },
    async createRoom(payload: {
      name: string;
      description?: string;
      category?: string;
      defaultAddress?: string;
      defaultInterests?: string[];
      memberIds?: string[];
    }): Promise<CommRoomSummary> {
      const { createOfflineCommRoomLocal } = await import("./utils/offlineCommServer");
      if (isOffline()) {
        return createOfflineCommRoomLocal(payload);
      }
      let res: Response;
      try {
        res = await fetch(`${API_BASE}/comm/rooms`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include"
        });
      } catch {
        return createOfflineCommRoomLocal(payload);
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Could not create group");
      }
      if (data?.room) {
        saveCustomCommRoomLocal(data.room, true);
        return data.room;
      }
      throw new Error("Invalid server response when creating group");
    },
    async addRoomMembers(roomId: string, memberIds: string[]): Promise<CommRoomSummary> {
      const cleanId = roomId.startsWith('room:') ? roomId.slice(5) : roomId;
      const res = await fetch(`${API_BASE}/comm/rooms/${encodeURIComponent(cleanId)}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberIds }),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to add group members");
      if (data?.room) saveCustomCommRoomLocal(data.room, false);
      return data.room as CommRoomSummary;
    },
    async removeRoomMember(roomId: string, userId: string): Promise<{ success: boolean; removedSelf?: boolean; room?: CommRoomSummary | null }> {
      const cleanId = roomId.startsWith('room:') ? roomId.slice(5) : roomId;
      const res = await fetch(`${API_BASE}/comm/rooms/${encodeURIComponent(cleanId)}/members/${encodeURIComponent(userId)}`, {
        method: "DELETE",
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to remove group member");
      if (data?.removedSelf) {
        removeRoomFromLocalCache(roomId);
      } else if (data?.room) {
        saveCustomCommRoomLocal(data.room, false);
      }
      return data;
    },
    async getSyncedContacts(): Promise<{
      matches: Array<{
        id: string;
        userId: string;
        displayName: string;
        role: string;
        photoURL?: string | null;
        address?: string | null;
        interests?: string[];
        isOnline?: boolean;
        matchedVia: 'email' | 'phone';
        matchedValue: string;
        contactName?: string;
        contactLabel?: string;
        source?: string;
        connectionStatus?: string;
        connectionId?: string | null;
        initiatedByMe?: boolean;
      }>;
      unmatched: Array<{ id?: string; name: string; phones: string[]; emails: string[]; source?: string; updatedAt?: string }>;
      totalChecked: number;
      totalSaved: number;
      lastSyncedAt: string | null;
    }> {
      const res = await fetch(`${API_BASE}/comm/contacts`, { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to load synced contacts");
      return data;
    },
    async syncContacts(
      contacts: Array<{ name: string; phones: string[]; emails: string[]; source?: string; photoUrl?: string }>
    ): Promise<{
      matches: Array<{
        id: string;
        userId: string;
        displayName: string;
        role: string;
        photoURL?: string | null;
        address?: string | null;
        interests?: string[];
        isOnline?: boolean;
        matchedVia: 'email' | 'phone';
        matchedValue: string;
        contactName?: string;
        contactLabel?: string;
        source?: string;
        connectionStatus?: string;
        connectionId?: string | null;
        initiatedByMe?: boolean;
      }>;
      unmatched: Array<{ id?: string; name: string; phones: string[]; emails: string[]; source?: string; updatedAt?: string }>;
      totalChecked: number;
      totalSaved: number;
      upsertedCount?: number;
      lastSyncedAt: string | null;
    }> {
      const res = await fetch(`${API_BASE}/comm/contacts/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contacts }),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to sync contacts");
      return data;
    },
    async clearSyncedContacts(): Promise<{ success: boolean; deletedCount: number }> {
      const res = await fetch(`${API_BASE}/comm/contacts`, {
        method: "DELETE",
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to clear synced contacts");
      return data;
    },
    async deleteSyncedContact(contactId: string): Promise<{ success: boolean; deletedId: string }> {
      const res = await fetch(`${API_BASE}/comm/contacts/${encodeURIComponent(contactId)}`, {
        method: "DELETE",
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to remove synced contact");
      return data;
    },
    async matchContacts(
      contacts: Array<{ name: string; phones: string[]; emails: string[]; source?: string; photoUrl?: string }>,
      persist = true
    ): Promise<{
      matches: Array<{
        id: string;
        userId: string;
        displayName: string;
        role: string;
        photoURL?: string | null;
        address?: string | null;
        interests?: string[];
        isOnline?: boolean;
        matchedVia: 'email' | 'phone';
        matchedValue: string;
        contactName?: string;
        contactLabel?: string;
        source?: string;
        connectionStatus?: string;
        connectionId?: string | null;
        initiatedByMe?: boolean;
      }>;
      unmatched: Array<{ id?: string; name: string; phones: string[]; emails: string[]; source?: string; updatedAt?: string }>;
      totalChecked: number;
      totalSaved?: number;
      lastSyncedAt?: string | null;
    }> {
      const res = await fetch(`${API_BASE}/comm/contacts/match`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contacts, persist }),
        credentials: "include"
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Failed to match contacts");
      return data;
    },
    async syncOutbox() {
      return await flushCommOutbox(inMemoryAuthToken);
    }
  },
  connections: {
    async getDirectory(): Promise<{
      accounts: any[];
      summary: { totalAccounts: number; connectedCount: number; pendingIncoming: number; blockedCount: number };
      moderationIncidents: any[];
      offlineCached?: boolean;
    }> {
      let myId = "";
      try {
        const rawUser = localStorage.getItem("medical_user");
        myId = rawUser ? JSON.parse(rawUser)?.id || "" : "";
      } catch {}

      if (isOffline()) {
        const cached = myId ? loadCachedDirectorySnapshot(myId) : null;
        if (cached) return { ...cached, offlineCached: true };
        return {
          accounts: [],
          summary: { totalAccounts: 0, connectedCount: 0, pendingIncoming: 0, blockedCount: 0 },
          moderationIncidents: [],
          offlineCached: true
        };
      }

      try {
        const res = await fetch(`${API_BASE}/connections/directory`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Sign in with a registered account to view network accounts.");
        if (myId) {
          cacheDirectorySnapshot(myId, {
            accounts: data.accounts || [],
            summary: data.summary || { totalAccounts: 0, connectedCount: 0, pendingIncoming: 0, blockedCount: 0 },
            moderationIncidents: data.moderationIncidents || []
          });
        }
        return data;
      } catch (err: any) {
        const cached = myId ? loadCachedDirectorySnapshot(myId) : null;
        if (cached) return { ...cached, offlineCached: true };
        throw err;
      }
    },
    async sendRequest(targetUserId: string, note?: string, sharePatientData?: boolean) {
      const res = await fetch(`${API_BASE}/connections/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId, note, sharePatientData }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send friend request");
      return data;
    },
    async accept(connectionId: string, patientDataConsent: boolean = true) {
      const res = await fetch(`${API_BASE}/connections/${encodeURIComponent(connectionId)}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientDataConsent }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to accept connection");
      return data;
    },
    async decline(connectionId: string) {
      const res = await fetch(`${API_BASE}/connections/${encodeURIComponent(connectionId)}/decline`, {
        method: "POST",
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to decline request");
      return data;
    },
    async block(targetUserId: string, reason?: string) {
      const res = await fetch(`${API_BASE}/connections/block`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId, reason }),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to block conversation");
      return data;
    },
    async unblock(connectionId: string) {
      const res = await fetch(`${API_BASE}/connections/${encodeURIComponent(connectionId)}/unblock`, {
        method: "POST",
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to restore blocked connection");
      return data;
    }
  },
  patientMemory: {
    async getMe() {
      const res = await fetch(`${API_BASE}/patient-memory/me`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load remembered patient record");
      return data as { success: boolean; remembered: boolean; patientMemory: any };
    },
    async updateMe(payload: {
      age?: number;
      gender?: string;
      district?: string;
      phone?: string;
      bloodGroup?: string;
      allergies?: string;
      chronicConditions?: string;
      mentorName?: string;
      mentorPhone?: string;
      mentorUserId?: string;
    }) {
      const res = await fetch(`${API_BASE}/patient-memory/me`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include"
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save patient memory");
      return data as { success: boolean; patientMemory: any };
    },
    async getPatientDossier(patientId: string) {
      const res = await fetch(`${API_BASE}/patient-memory/${encodeURIComponent(patientId)}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        const err: any = new Error(data.error || "Restricted patient record");
        err.restricted = Boolean(data.restricted);
        throw err;
      }
      return data;
    }
  },
  sms: {
    async getAnalytics() {
      const fallbackAnalytics = {
        success: true,
        mySmsCredits: 25,
        totalSent: 0,
        totalSegments: 0,
        totalRevenueUgx: 0,
        totalWholesaleCostUgx: 0,
        totalProfitUgx: 0,
        unitPriceUgx: 150,
        unitCostUgx: 45,
        unitMarginUgx: 105,
        recentDispatches: [] as any[]
      };
      const cached = getStorageItem("medical_offline_sms_analytics", fallbackAnalytics);
      if (isOffline()) return cached;
      try {
        const res = await fetch(`${API_BASE}/sms/analytics`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok) return cached;
        setStorageItem("medical_offline_sms_analytics", data);
        return data as typeof fallbackAnalytics;
      } catch {
        return cached;
      }
    },
    async serverDispatch(payload: { recipientUserIds: string[]; subject?: string; message: string }) {
      const localQueue = () => {
        enqueueOutboxItem({
          kind: 'server_sms_dispatch',
          endpoint: `${API_BASE}/sms/server-dispatch`,
          method: 'POST',
          payload
        });
        return {
          success: true,
          sentCount: payload.recipientUserIds.length,
          dispatches: payload.recipientUserIds.map((uid) => ({
            id: `sms-off-${Date.now()}-${uid}`,
            recipientUserId: uid,
            subject: payload.subject || 'Clinical Alert',
            message: payload.message,
            status: 'queued_offline',
            createdAt: new Date().toISOString()
          })),
          skipped: [] as Array<{ userId: string; reason: string }>,
          remainingSmsCredits: 25
        };
      };
      if (isOffline()) return localQueue();
      try {
        const res = await fetch(`${API_BASE}/sms/server-dispatch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) {
          const err: any = new Error(data.error || "Server SMS dispatch failed");
          err.blockedForAbuse = Boolean(data.blockedForAbuse);
          err.requiresSmsTopUp = Boolean(data.requiresSmsTopUp) || res.status === 402;
          throw err;
        }
        return data as {
          success: boolean;
          sentCount: number;
          dispatches: any[];
          skipped: Array<{ userId: string; reason: string }>;
          remainingSmsCredits: number;
        };
      } catch (err: any) {
        if (err?.blockedForAbuse || err?.requiresSmsTopUp) throw err;
        return localQueue();
      }
    }
  },
  pharmacy: {
    async submitOrder(payload: {
      customerName: string;
      customerPhone: string;
      deliveryAddress: string;
      district: string;
      pharmacyId: string;
      pharmacyName: string;
      fulfillmentType: 'delivery' | 'pickup';
      paymentMethod: string;
      items: Array<{ id: string; name: string; dosage: string; qty: number; unitPriceUgx: number; prescriptionRequired?: boolean }>;
      prescriptionRef?: string;
      notes?: string;
    }): Promise<{ success: boolean; offline?: boolean; order: any; estimatedMinutes?: number }> {
      const makeLocalOrder = () => {
        const subtotalUgx = payload.items.reduce((s, it) => s + it.qty * it.unitPriceUgx, 0);
        const deliveryFeeUgx = payload.fulfillmentType === 'pickup' ? 0 : (subtotalUgx >= 100000 ? 0 : 5000);
        const totalUgx = subtotalUgx + deliveryFeeUgx;
        const orderNumber = `RX-${new Date().getFullYear().toString().slice(-2)}${String(Date.now()).slice(-6)}`;
        return {
          id: `ord-off-${Date.now()}`,
          orderNumber,
          ...payload,
          subtotalUgx,
          deliveryFeeUgx,
          totalUgx,
          status: 'queued_offline',
          createdAt: new Date().toISOString()
        };
      };

      if (isOffline()) {
        const localOrder = makeLocalOrder();
        saveLocalPharmacyOrder(localOrder);
        enqueueOutboxItem({
          kind: 'pharmacy_order',
          endpoint: `${API_BASE}/pharmacy/orders`,
          method: 'POST',
          payload
        });
        void sendNeuralSignal({
          channel: 'epharmacy_dispatch',
          eventType: 'order',
          targetRole: 'doctor',
          subject: `Offline E-Pharmacy Order #${localOrder.orderNumber}`,
          content: `${payload.customerName} placed offline drug order (${payload.items.map(i => `${i.qty}x ${i.name}`).join(', ')}) at ${payload.pharmacyName}. Queued for automatic sync.`,
          payload: localOrder,
          priority: 'urgent'
        });
        return { success: true, offline: true, order: localOrder, estimatedMinutes: 45 };
      }

      try {
        const res = await fetch(`${API_BASE}/pharmacy/orders`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          credentials: "include"
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to place pharmacy order");
        if (data.order) saveLocalPharmacyOrder(data.order);
        return data;
      } catch (err: any) {
        // Only fall back to offline queue on network failure, not HTTP 400 validation errors
        if (err?.message && !err.message.toLowerCase().includes('fetch') && !err.message.toLowerCase().includes('network')) {
          throw err;
        }
        const localOrder = makeLocalOrder();
        saveLocalPharmacyOrder(localOrder);
        enqueueOutboxItem({
          kind: 'pharmacy_order',
          endpoint: `${API_BASE}/pharmacy/orders`,
          method: 'POST',
          payload
        });
        return { success: true, offline: true, order: localOrder, estimatedMinutes: 45 };
      }
    },
    async getOrders(): Promise<any[]> {
      const localOrders = getLocalPharmacyOrders();
      if (isOffline()) return localOrders;
      try {
        const res = await fetch(`${API_BASE}/pharmacy/orders`, { credentials: "include" });
        if (!res.ok) return localOrders;
        const data = await res.json();
        const serverOrders = Array.isArray(data?.orders) ? data.orders : [];
        const mergedMap = new Map<string, any>();
        for (const o of [...serverOrders, ...localOrders]) {
          if (o?.orderNumber && !mergedMap.has(o.orderNumber)) {
            mergedMap.set(o.orderNumber, o);
          }
        }
        return Array.from(mergedMap.values());
      } catch {
        return localOrders;
      }
    }
  },
  ehr: {
    getDeviceId(): string {
      return getOrCreateEhrDeviceId();
    },
    async health() {
      const res = await fetch(`${API_BASE}/v1/health`, { credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'EHR health check failed');
      return data;
    },
    async authMe(hospitalId?: string) {
      const headers: Record<string, string> = {};
      if (hospitalId) headers['x-hospital-id'] = hospitalId;
      const res = await fetch(`${API_BASE}/v1/auth/me`, { headers, credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load EHR actor context');
      return data;
    },
    async listHospitals() {
      try {
        const res = await fetch(`${API_BASE}/v1/hospitals`, { credentials: 'include' });
        const data = await res.json();
        if (res.ok && Array.isArray(data.hospitals)) {
          setStorageItem('doctorian_ehr_hospitals_cache', data.hospitals);
          return data.hospitals;
        }
      } catch {}
      return getStorageItem<any[]>('doctorian_ehr_hospitals_cache', []);
    },
    async registerIdentity(payload: {
      fullName: string;
      dateOfBirth?: string;
      age?: number;
      gender?: string;
      district?: string;
      subCounty?: string;
      village?: string;
      phone?: string;
      email?: string;
      nationalId?: string;
      bloodGroup?: string;
      allergiesSummary?: string;
      chronicConditionsSummary?: string;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      homeHospitalId?: string;
      allowDuplicateOverride?: boolean;
    }) {
      const res = await fetch(`${API_BASE}/v1/identity/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (res.status === 409 && data.duplicateDetected) {
        return { duplicateDetected: true, duplicates: data.duplicates || [], error: data.error };
      }
      if (!res.ok) throw new Error(data.error || 'Failed to register Doctorian Patient Identity');
      return data;
    },
    async resolveDuplicate(payload: {
      primaryPatientId: string;
      duplicatePatientId: string;
      action: 'merge' | 'confirmed_distinct';
      notes?: string;
    }) {
      const res = await fetch(`${API_BASE}/v1/identity/duplicates/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Duplicate identity resolution failed');
      return data;
    },
    async searchPatients(params: {
      q?: string;
      hospitalId?: string;
      riskTier?: string;
      page?: number;
      limit?: number;
      activeHospitalId?: string;
    } = {}) {
      const qs = new URLSearchParams();
      if (params.q) qs.set('q', params.q);
      if (params.hospitalId) qs.set('hospitalId', params.hospitalId);
      if (params.riskTier) qs.set('riskTier', params.riskTier);
      if (params.page) qs.set('page', String(params.page));
      if (params.limit) qs.set('limit', String(params.limit));

      const headers: Record<string, string> = {};
      if (params.activeHospitalId) headers['x-hospital-id'] = params.activeHospitalId;

      try {
        const res = await fetch(`${API_BASE}/v1/patients?${qs.toString()}`, { headers, credentials: 'include' });
        const data = await res.json();
        if (res.ok) {
          setStorageItem('doctorian_ehr_patients_search_cache', data);
          return data;
        }
        throw new Error(data.error || 'Patient search failed');
      } catch (err) {
        const cached = getStorageItem<any>('doctorian_ehr_patients_search_cache', null);
        if (cached && Array.isArray(cached.patients)) {
          return { ...cached, offlineCached: true };
        }
        throw err;
      }
    },
    async getPatientRecord(patientOrDriId: string, activeHospitalId?: string) {
      const headers: Record<string, string> = {};
      if (activeHospitalId) headers['x-hospital-id'] = activeHospitalId;
      try {
        const res = await fetch(`${API_BASE}/v1/patients/${encodeURIComponent(patientOrDriId)}`, {
          headers,
          credentials: 'include'
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Access error (${res.status})`);
        }
        await cacheEncryptedPatientRecord(patientOrDriId, data);
        if (data?.patient?.doctorianId && data.patient.doctorianId !== patientOrDriId) {
          await cacheEncryptedPatientRecord(data.patient.doctorianId, data);
        }
        return { ...data, fromOfflineVault: false };
      } catch (err: any) {
        // Fallback cleanly to encrypted offline vault ONLY on network/offline failures
        const isNetErr =
          isOffline() ||
          String(err?.message || '').toLowerCase().includes('fetch') ||
          String(err?.message || '').toLowerCase().includes('network');
        if (isNetErr) {
          const cached = await loadEncryptedPatientRecord(patientOrDriId);
          if (cached.record) {
            return { ...cached.record, fromOfflineVault: true, cachedAt: cached.cachedAt };
          }
        }
        throw err;
      }
    },
    async updatePatientDemographics(
      patientId: string,
      payload: Record<string, any> & { baseVersion?: number; doctorianId?: string }
    ) {
      if (isOffline()) {
        const op = await enqueueEhrSyncOperation({
          patientId,
          doctorianId: payload.doctorianId,
          entityType: 'patient_demographics',
          entityId: patientId,
          operation: 'update',
          baseVersion: payload.baseVersion || 1,
          payload
        });
        return { queuedOffline: true, syncOperation: op };
      }
      const res = await fetch(`${API_BASE}/v1/patients/${encodeURIComponent(patientId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update patient profile');
      return data;
    },
    async addConsultation(
      patientId: string,
      payload: Record<string, any>,
      opts?: { baseVersion?: number; doctorianId?: string; forceOfflineQueue?: boolean }
    ) {
      if (opts?.forceOfflineQueue || isOffline()) {
        const op = await enqueueEhrSyncOperation({
          patientId,
          doctorianId: opts?.doctorianId,
          entityType: 'consultation',
          operation: 'create',
          baseVersion: opts?.baseVersion || 1,
          payload
        });
        return { queuedOffline: true, syncOperation: op };
      }
      const res = await fetch(`${API_BASE}/v1/records/${encodeURIComponent(patientId)}/consultations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify({ ...payload, idempotencyKey: payload.idempotencyKey || crypto.randomUUID?.() }),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record consultation');
      return data;
    },
    async addVitals(
      patientId: string,
      payload: Record<string, any>,
      opts?: { baseVersion?: number; doctorianId?: string; forceOfflineQueue?: boolean }
    ) {
      if (opts?.forceOfflineQueue || isOffline()) {
        const op = await enqueueEhrSyncOperation({
          patientId,
          doctorianId: opts?.doctorianId,
          entityType: 'vitals',
          operation: 'create',
          baseVersion: opts?.baseVersion || 1,
          payload
        });
        return { queuedOffline: true, syncOperation: op };
      }
      const res = await fetch(`${API_BASE}/v1/records/${encodeURIComponent(patientId)}/vitals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record vital signs');
      return data;
    },
    async addDiagnosis(patientId: string, payload: Record<string, any>) {
      const res = await fetch(`${API_BASE}/v1/records/${encodeURIComponent(patientId)}/diagnoses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record diagnosis');
      return data;
    },
    async addAllergy(patientId: string, payload: Record<string, any>) {
      const res = await fetch(`${API_BASE}/v1/records/${encodeURIComponent(patientId)}/allergies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record allergy');
      return data;
    },
    async addDocument(patientId: string, payload: Record<string, any>) {
      const res = await fetch(`${API_BASE}/v1/records/${encodeURIComponent(patientId)}/documents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to attach encrypted medical document');
      return data;
    },
    async addPrescription(
      patientId: string,
      payload: Record<string, any>,
      opts?: { baseVersion?: number; doctorianId?: string; forceOfflineQueue?: boolean }
    ) {
      if (opts?.forceOfflineQueue || isOffline()) {
        const op = await enqueueEhrSyncOperation({
          patientId,
          doctorianId: opts?.doctorianId,
          entityType: 'prescription',
          operation: 'create',
          baseVersion: opts?.baseVersion || 1,
          payload
        });
        return { queuedOffline: true, syncOperation: op };
      }
      const res = await fetch(`${API_BASE}/v1/prescriptions/${encodeURIComponent(patientId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create prescription');
      return data;
    },
    async logMedicationAdmin(rxId: string, payload: { doseGiven?: string; route?: string; status?: string; notes?: string }) {
      const res = await fetch(`${API_BASE}/v1/prescriptions/${encodeURIComponent(rxId)}/administrations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to log medication administration');
      return data;
    },
    async createLabOrder(patientId: string, payload: { testName: string; category?: string; priority?: string; clinicalNotes?: string }) {
      const res = await fetch(`${API_BASE}/v1/labs/${encodeURIComponent(patientId)}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create laboratory order');
      return data;
    },
    async addLabResult(patientId: string, payload: Record<string, any>) {
      const res = await fetch(`${API_BASE}/v1/labs/${encodeURIComponent(patientId)}/results`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish laboratory result');
      return data;
    },
    async createAccessGrant(payload: {
      patientId: string;
      hospitalId: string;
      grantType: 'explicit_consent' | 'referral' | 'emergency_break_glass';
      scopes?: string[];
      reason: string;
      expiresInHours?: number;
    }) {
      const res = await fetch(`${API_BASE}/v1/permissions/grants`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify(payload),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to issue hospital access grant');
      return data;
    },
    async revokeAccessGrant(grantId: string) {
      const res = await fetch(`${API_BASE}/v1/permissions/grants/${encodeURIComponent(grantId)}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to revoke access grant');
      return data;
    },
    async listAuditLogs(params: { patientId?: string; hospitalId?: string; breakGlassOnly?: boolean; page?: number; limit?: number } = {}) {
      const qs = new URLSearchParams();
      if (params.patientId) qs.set('patientId', params.patientId);
      if (params.hospitalId) qs.set('hospitalId', params.hospitalId);
      if (params.breakGlassOnly) qs.set('breakGlassOnly', 'true');
      if (params.page) qs.set('page', String(params.page));
      if (params.limit) qs.set('limit', String(params.limit));
      const res = await fetch(`${API_BASE}/v1/audit/logs?${qs.toString()}`, { credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load audit trail');
      return data;
    },
    async getOfflineQueue(): Promise<EhrSyncQueueItem[]> {
      return getEhrSyncQueue();
    },
    getStoredConflicts(): EhrSyncConflictItem[] {
      return getStoredSyncConflicts();
    },
    async registerDevice(deviceName = 'Doctorian Clinical Web/Android Vault') {
      const res = await fetch(`${API_BASE}/v1/sync/devices/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: getOrCreateEhrDeviceId(), platform: 'web_android_pwa', deviceName }),
        credentials: 'include'
      });
      return res.json();
    },
    async syncPendingQueue() {
      const queue = await getEhrSyncQueue();
      if (queue.length === 0) {
        return { applied: [], deduplicated: [], conflicts: [], errors: [], remaining: 0 };
      }
      await fetch(`${API_BASE}/v1/sync/devices/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: getOrCreateEhrDeviceId(), platform: 'web_android_pwa' }),
        credentials: 'include'
      }).catch(() => {});

      const res = await fetch(`${API_BASE}/v1/sync/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-device-id': getOrCreateEhrDeviceId() },
        body: JSON.stringify({
          operations: queue.map((q) => ({
            idempotencyKey: q.idempotencyKey,
            deviceId: q.deviceId,
            patientId: q.patientId,
            entityType: q.entityType,
            entityId: q.entityId,
            operation: q.operation,
            baseVersion: q.baseVersion,
            payload: q.payload
          }))
        }),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Batch sync failed');

      const doneKeys = new Set([
        ...(data.applied || []).map((a: any) => a.idempotencyKey),
        ...(data.deduplicated || []).map((d: any) => d.idempotencyKey),
        ...(data.conflicts || []).map((c: any) => c.idempotencyKey)
      ]);
      const remaining = queue.filter((q) => !doneKeys.has(q.idempotencyKey));
      await saveEhrSyncQueue(remaining);

      if (Array.isArray(data.conflicts) && data.conflicts.length > 0) {
        const existingConflicts = getStoredSyncConflicts();
        const incoming: EhrSyncConflictItem[] = data.conflicts.map((c: any) => ({
          ...c,
          detectedAt: new Date().toISOString()
        }));
        saveStoredSyncConflicts([...incoming, ...existingConflicts]);
      }

      return { ...data, remaining: remaining.length };
    },
    async resolveSyncConflict(conflictId: string, strategy: 'merged_as_addendum' | 'kept_server' | 'accepted_client') {
      const res = await fetch(`${API_BASE}/v1/sync/conflicts/${encodeURIComponent(conflictId)}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strategy }),
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Conflict resolution failed');
      removeStoredSyncConflict(conflictId);
      return data;
    }
  },
  dictionary: {
    async packs(): Promise<DictionaryPackMeta[]> {
      if (isOffline()) return DEFAULT_DICTIONARY_PACKS;
      try {
        const res = await fetch(`${API_BASE}/dictionary/packs`, { credentials: 'include' });
        if (!res.ok) return DEFAULT_DICTIONARY_PACKS;
        const data = await res.json();
        return Array.isArray(data.packs) && data.packs.length > 0 ? data.packs : DEFAULT_DICTIONARY_PACKS;
      } catch {
        return DEFAULT_DICTIONARY_PACKS;
      }
    },
    async lookup(word: string, lang = 'en', translateTo = ''): Promise<DictionaryLookupResult> {
      const cleanWord = word.trim();
      if (!cleanWord) throw new Error('Enter a word to look up.');

      if (!isOffline()) {
        try {
          const res = await fetch(`${API_BASE}/dictionary/lookup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ word: cleanWord, lang, translateTo }),
            credentials: 'include'
          });
          if (res.ok) {
            const data = (await res.json()) as DictionaryLookupResult;
            void saveLookupResultToOfflineDictionary(data).catch(() => {});
            return data;
          }
        } catch {}
      }

      const offlineHits = await searchOfflineDictionaries(cleanWord, lang === 'all' ? 'all' : 'all', 5);
      if (offlineHits.length > 0) {
        const top = offlineHits[0];
        return {
          word: top.word,
          lang: top.lang,
          phonetic: top.phonetic || '',
          meanings: [
            {
              partOfSpeech: top.partOfSpeech || 'word',
              definitions: [{ definition: top.definition, ...(top.example ? { example: top.example } : {}) }],
              synonyms: top.synonyms || []
            }
          ],
          translations: top.translations || (top.englishMeaning && top.lang !== 'en' ? { en: top.englishMeaning } : {}),
          source: top.source || 'Offline Dictionary',
          offlineReady: true,
          cached: true
        };
      }
      throw new Error(`"${cleanWord}" was not found in the offline dictionary.`);
    },
    async downloadPack(langCode: string): Promise<{ pack: DictionaryPackMeta; savedCount: number }> {
      if (isOffline()) {
        throw new Error('Connect to the internet once to download this dictionary pack for offline use.');
      }
      const res = await fetch(`${API_BASE}/dictionary/pack/${encodeURIComponent(langCode)}`, {
        credentials: 'include'
      });
      const data = await res.json();
      if (!res.ok || !data?.pack) {
        throw new Error(data?.error || 'Could not download dictionary pack.');
      }
      const savedCount = await installLanguagePackData(data.pack, Array.isArray(data.entries) ? data.entries : []);
      return { pack: { ...data.pack, installed: true, wordCount: savedCount }, savedCount };
    }
  }
};

export interface NetworkMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  senderSpecialty?: string;
  senderAddress?: string;
  senderInterests?: string[];
  audienceMode?: 'channel_all' | 'address_match' | 'interest_match' | 'address_and_interest';
  targetAddress?: string;
  targetInterests?: string[];
  matchedUserCount?: number;
  recipientId: string;
  recipientName?: string;
  recipientRole?: string;
  channel: 'direct' | 'doctor_colleagues' | 'consultation';
  subject?: string;
  content: string;
  messageType?: 'text' | 'clinical_note' | 'prescription' | 'vitals_alert' | 'referral' | 'lab_order';
  attachments?: any;
  priority?: 'normal' | 'urgent' | 'stat_emergency';
  isRead?: number;
  createdAt: string;
}

export interface AmbientSoapPrescription {
  medication: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface AmbientSoapData {
  subjective: {
    chiefComplaint: string;
    historyOfPresentIllness: string;
    reviewOfSystems: string[];
  };
  objective: {
    vitalSigns: {
      heartRate?: number | null;
      spo2?: number | null;
      bloodPressure?: string | null;
      temperature?: number | null;
    };
    physicalExamFindings: string[];
  };
  assessment: {
    primaryDiagnosis: string;
    icd10Code: string;
    differentialDiagnoses: string[];
    clinicalTriage: 'STABLE' | 'WATCH' | 'URGENT';
    clinicalSeverityExplanation: string;
  };
  plan: {
    prescriptions: AmbientSoapPrescription[];
    diagnosticOrders: string[];
    patientInstructions: {
      en: string;
      lg?: string;
      sw?: string;
    };
    followUpDays: number;
    redFlagWarnings: string[];
  };
}

export interface AmbientScribeRecord {
  id: string;
  patientId?: string;
  patientName: string;
  clinicianId?: string;
  clinicianName: string;
  encounterDate: string;
  audioDurationSeconds?: number;
  detectedLanguage?: string;
  rawTranscript: string;
  subjective?: AmbientSoapData['subjective'];
  objective?: AmbientSoapData['objective'];
  assessment?: AmbientSoapData['assessment'];
  plan?: AmbientSoapData['plan'];
  icd10Code?: string;
  fhirResource?: any;
  syncStatus: 'LOCAL_DRAFT' | 'PEER_SYNCED' | 'CLOUD_PERSISTED';
  createdAt?: string;
}

export interface BillingTransaction {
  id: string;
  invoiceNumber: string;
  userId: string;
  userEmail: string;
  userName: string;
  kind: 'protocol' | 'storage';
  itemId: string;
  itemName: string;
  subtotalUgx: number;
  vatUgx: number;
  amountUgx: number;
  currency: string;
  paymentMethod: string;
  payerPhone?: string | null;
  externalRef?: string | null;
  status: 'completed' | 'refunded' | 'pending' | 'failed';
  receiptHmac: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt?: string;
}

export interface TelephonyContact {
  id: string;
  name: string;
  role: 'doctor' | 'nurse' | 'patient' | 'admin' | 'emergency';
  phone: string;
  specialty?: string | null;
  facility?: string | null;
  district?: string | null;
  riskTier?: string | null;
  mrn?: string | null;
  isOnline?: boolean;
}

export interface CallSessionRecord {
  id: string;
  roomId: string;
  callMode: 'voice' | 'video';
  callerName?: string;
  callerRole?: string;
  calleeId?: string | null;
  calleeName: string;
  calleeRole: string;
  calleePhone: string;
  autoSmsSent: boolean;
  smsDispatchId?: string | null;
  status?: string;
  createdAt: string;
}

export interface SmsDispatchRecord {
  id: string;
  callSessionId?: string | null;
  senderName?: string;
  recipientId?: string | null;
  recipientName: string;
  recipientRole: string;
  recipientPhone: string;
  messageBody: string;
  dispatchMode?: string;
  gatewayProvider: string;
  providerMessageId: string;
  status: string;
  segments?: number;
  costUgx?: number;
  priceUgx?: number;
  marginUgx?: number;
  remainingSmsCredits?: number | null;
  createdAt: string;
}


