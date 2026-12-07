/**
 * Doctorian Encrypted Offline EHR Vault & Sync Queue
 * Uses browser Web Crypto AES-256-GCM encryption at rest with IndexedDB persistence,
 * persistent device identification, idempotency keys, version tracking, and conflict queue.
 */

export interface EhrSyncQueueItem {
  id: string;
  idempotencyKey: string;
  deviceId: string;
  patientId: string;
  doctorianId?: string;
  entityType: 'consultation' | 'vitals' | 'prescription' | 'lab_result' | 'patient_demographics';
  entityId: string;
  operation: 'create' | 'update' | 'amend';
  baseVersion: number;
  payload: Record<string, any>;
  createdAt: string;
  status: 'queued' | 'syncing' | 'conflict' | 'error';
  lastError?: string;
}

export interface EhrSyncConflictItem {
  conflictId: string;
  idempotencyKey: string;
  entityType: string;
  entityId: string;
  baseVersion: number;
  serverVersion: number;
  patientId?: string;
  clientPayload?: Record<string, any>;
  serverSnapshot?: Record<string, any>;
  detectedAt: string;
}

const DB_NAME = 'doctorian_ehr_encrypted_vault_v1';
const DB_VERSION = 1;
const STORE_RECORDS = 'encrypted_patient_records';
const STORE_QUEUE = 'sync_queue';
const STORE_META = 'device_meta';

const LS_DEVICE_ID = 'doctorian_ehr_device_id_v1';
const LS_DEVICE_SALT = 'doctorian_ehr_vault_salt_v1';
const LS_QUEUE_MIRROR = 'doctorian_ehr_sync_queue_enc_v1';
const LS_CONFLICTS_MIRROR = 'doctorian_ehr_sync_conflicts_v1';
const LS_RECORD_PREFIX = 'doctorian_ehr_pat_enc_v1_';

function randomUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOrCreateEhrDeviceId(): string {
  if (typeof localStorage === 'undefined') return 'dev-server-node';
  let existing = localStorage.getItem(LS_DEVICE_ID);
  if (!existing) {
    existing = `dev-ug-${randomUuid()}`;
    localStorage.setItem(LS_DEVICE_ID, existing);
  }
  return existing;
}

function getOrCreateDeviceSalt(): Uint8Array {
  if (typeof localStorage === 'undefined') {
    return new TextEncoder().encode('doctorian-ehr-ssr-salt');
  }
  let hex = localStorage.getItem(LS_DEVICE_SALT);
  if (!hex) {
    const bytes = new Uint8Array(16);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(LS_DEVICE_SALT, hex);
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

let cachedAesKey: CryptoKey | null = null;

async function getVaultCryptoKey(): Promise<CryptoKey | null> {
  if (cachedAesKey) return cachedAesKey;
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  try {
    const deviceId = getOrCreateEhrDeviceId();
    const userScope = typeof localStorage !== 'undefined' ? (localStorage.getItem('medical_user') || '').slice(0, 64) : 'anon';
    const rawMaterial = new TextEncoder().encode(`doctorian-ug-ehr-vault::${deviceId}::${userScope}`);
    const baseKey = await window.crypto.subtle.importKey('raw', rawMaterial, 'PBKDF2', false, ['deriveKey']);
    const salt = getOrCreateDeviceSalt();
    const derived = await window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt as BufferSource,
        iterations: 50000,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
    cachedAesKey = derived;
    return derived;
  } catch {
    return null;
  }
}

export function resetVaultCryptoKeyCache(): void {
  cachedAesKey = null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encryptEhrVaultPayload(data: unknown): Promise<string> {
  const json = JSON.stringify(data);
  const key = await getVaultCryptoKey();
  if (!key || typeof window === 'undefined' || !window.crypto?.subtle) {
    return `b64v1:${bytesToBase64(new TextEncoder().encode(json))}`;
  }
  const iv = new Uint8Array(12);
  window.crypto.getRandomValues(iv);
  const plainBytes = new TextEncoder().encode(json);
  const cipherBuf = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBytes);
  return `aesgcm256:${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(cipherBuf))}`;
}

export async function decryptEhrVaultPayload<T>(envelope: string | null, fallback: T): Promise<T> {
  if (!envelope) return fallback;
  try {
    if (envelope.startsWith('b64v1:')) {
      const json = new TextDecoder().decode(base64ToBytes(envelope.slice(6)));
      return JSON.parse(json) as T;
    }
    if (envelope.startsWith('aesgcm256:')) {
      const parts = envelope.split(':');
      if (parts.length !== 3) return fallback;
      const key = await getVaultCryptoKey();
      if (!key || typeof window === 'undefined' || !window.crypto?.subtle) return fallback;
      const iv = base64ToBytes(parts[1]);
      const cipherBytes = base64ToBytes(parts[2]);
      const plainBuf = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        key,
        cipherBytes as BufferSource
      );
      return JSON.parse(new TextDecoder().decode(plainBuf)) as T;
    }
    return JSON.parse(envelope) as T;
  } catch {
    return fallback;
  }
}

function openEhrVaultDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_RECORDS)) db.createObjectStore(STORE_RECORDS);
        if (!db.objectStoreNames.contains(STORE_QUEUE)) db.createObjectStore(STORE_QUEUE);
        if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(storeName: string, key: string, value: any): Promise<void> {
  const db = await openEhrVaultDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } finally {
    db.close();
  }
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openEhrVaultDb();
  if (!db) return undefined;
  try {
    return await new Promise<T | undefined>((resolve) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    });
  } finally {
    db.close();
  }
}

export async function cacheEncryptedPatientRecord(patientKey: string, record: any): Promise<{ encrypted: boolean; bytes: number }> {
  const payload = { cachedAt: new Date().toISOString(), record };
  const envelope = await encryptEhrVaultPayload(payload);
  await idbPut(STORE_RECORDS, patientKey, envelope);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${LS_RECORD_PREFIX}${patientKey}`, envelope);
    }
  } catch {
    // ignore storage quota errors
  }
  return { encrypted: envelope.startsWith('aesgcm256:'), bytes: envelope.length };
}

export async function loadEncryptedPatientRecord<T = any>(patientKey: string): Promise<{ record: T | null; cachedAt: string | null }> {
  let envelope = await idbGet<string>(STORE_RECORDS, patientKey);
  if (!envelope && typeof localStorage !== 'undefined') {
    envelope = localStorage.getItem(`${LS_RECORD_PREFIX}${patientKey}`) || undefined;
  }
  if (!envelope) return { record: null, cachedAt: null };
  const decoded = await decryptEhrVaultPayload<{ cachedAt?: string; record?: T } | null>(envelope, null);
  return {
    record: decoded?.record ?? null,
    cachedAt: decoded?.cachedAt ?? null
  };
}

export async function getEhrSyncQueue(): Promise<EhrSyncQueueItem[]> {
  let envelope = await idbGet<string>(STORE_QUEUE, 'pending');
  if (!envelope && typeof localStorage !== 'undefined') {
    envelope = localStorage.getItem(LS_QUEUE_MIRROR) || undefined;
  }
  return decryptEhrVaultPayload<EhrSyncQueueItem[]>(envelope || null, []);
}

export async function saveEhrSyncQueue(items: EhrSyncQueueItem[]): Promise<void> {
  const envelope = await encryptEhrVaultPayload(items.slice(-200));
  await idbPut(STORE_QUEUE, 'pending', envelope);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_QUEUE_MIRROR, envelope);
    }
  } catch {
    // ignore quota errors
  }
}

export async function enqueueEhrSyncOperation(input: {
  patientId: string;
  doctorianId?: string;
  entityType: EhrSyncQueueItem['entityType'];
  entityId?: string;
  operation: EhrSyncQueueItem['operation'];
  baseVersion: number;
  payload: Record<string, any>;
}): Promise<EhrSyncQueueItem> {
  const queue = await getEhrSyncQueue();
  const deviceId = getOrCreateEhrDeviceId();
  const item: EhrSyncQueueItem = {
    id: randomUuid(),
    idempotencyKey: randomUuid(),
    deviceId,
    patientId: input.patientId,
    doctorianId: input.doctorianId,
    entityType: input.entityType,
    entityId: input.entityId || randomUuid(),
    operation: input.operation,
    baseVersion: input.baseVersion || 1,
    payload: input.payload,
    createdAt: new Date().toISOString(),
    status: 'queued'
  };
  await saveEhrSyncQueue([...queue, item]);
  return item;
}

export function getStoredSyncConflicts(): EhrSyncConflictItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LS_CONFLICTS_MIRROR);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredSyncConflicts(items: EhrSyncConflictItem[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LS_CONFLICTS_MIRROR, JSON.stringify(items.slice(0, 100)));
  } catch {}
}

export function removeStoredSyncConflict(conflictId: string): EhrSyncConflictItem[] {
  const next = getStoredSyncConflicts().filter((c) => c.conflictId !== conflictId);
  saveStoredSyncConflicts(next);
  return next;
}
