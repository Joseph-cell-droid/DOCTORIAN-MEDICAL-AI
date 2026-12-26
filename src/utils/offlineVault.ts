/**
 * Doctorian Durable Offline Vault (IndexedDB + Encrypted localStorage Mirror)
 * Stores clinical records, pharmacy orders, remembered accounts (metadata only,
 * zero plaintext credentials), offline AI knowledge nodes, and pending sync outbox.
 */

export interface RememberedAccount {
  id: string;
  email: string;
  displayName: string;
  role: string;
  photoURL?: string;
  specialty?: string;
  facility?: string;
  bloodGroup?: string;
  hospitalPreference?: string;
  lastActiveAt: string;
}

export interface OfflineOutboxItem {
  id: string;
  kind:
    | 'neural_signal'
    | 'pharmacy_order'
    | 'clinical_mutation'
    | 'telephony_call_sms'
    | 'telephony_sms'
    | 'emergency_sms'
    | 'emergency_call'
    | 'ambulance_dispatch'
    | 'whatsapp_alert'
    | 'emergency_sos'
    | 'server_sms_dispatch';
  endpoint: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  payload: any;
  createdAt: string;
}

const DB_NAME = 'doctorian_offline_vault_v1';
const DB_VERSION = 1;
const STORE_KV = 'vault_kv';
const STORE_ORDERS = 'pharmacy_orders';
const STORE_OUTBOX = 'sync_outbox';
const STORE_SIGNALS = 'neural_signals';

const REMEMBERED_ACCOUNTS_KEY = 'doctorian_remembered_accounts_v1';
const LAST_USER_SNAPSHOT_KEY = 'doctorian_last_user_snapshot_v1';
const ORDERS_LOCAL_KEY = 'doctorian_pharmacy_orders_v1';
const OUTBOX_LOCAL_KEY = 'doctorian_offline_outbox_v1';

function openVaultDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) db.createObjectStore(STORE_KV);
        if (!db.objectStoreNames.contains(STORE_ORDERS)) db.createObjectStore(STORE_ORDERS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_OUTBOX)) db.createObjectStore(STORE_OUTBOX, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_SIGNALS)) db.createObjectStore(STORE_SIGNALS, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function vaultSet(key: string, value: any): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`dv_${key}`, JSON.stringify(value));
    }
  } catch {
    // quota fallback
  }
  const db = await openVaultDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } finally {
    db.close();
  }
}

export async function vaultGet<T>(key: string, fallback: T): Promise<T> {
  const db = await openVaultDB();
  if (db) {
    try {
      const val = await new Promise<any>((resolve) => {
        const tx = db.transaction(STORE_KV, 'readonly');
        const req = tx.objectStore(STORE_KV).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(undefined);
      });
      if (val !== undefined) return val as T;
    } finally {
      db.close();
    }
  }
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(`dv_${key}`) : null;
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore parse failure
  }
  return fallback;
}

// --- REMEMBERED ACCOUNT PROFILES (NEVER STORES PASSWORDS OR SECRET TOKENS) ---
export function saveRememberedAccount(user: any): void {
  if (!user || !user.email || user.role === 'guest' || user.isGuest) return;
  try {
    const profile: RememberedAccount = {
      id: String(user.id || user.email),
      email: String(user.email).trim().toLowerCase(),
      displayName: String(user.displayName || user.email.split('@')[0]),
      role: String(user.role || 'patient'),
      photoURL: user.photoURL || undefined,
      specialty: user.specialty || undefined,
      facility: user.facility || user.hospitalPreference || undefined,
      bloodGroup: user.bloodGroup || undefined,
      hospitalPreference: user.hospitalPreference || undefined,
      lastActiveAt: new Date().toISOString()
    };

    const existing = getRememberedAccounts();
    const filtered = existing.filter((a) => a.email !== profile.email);
    const updated = [profile, ...filtered].slice(0, 6);
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(updated));
    localStorage.setItem(LAST_USER_SNAPSHOT_KEY, JSON.stringify({ ...user, savedAt: new Date().toISOString() }));
    void vaultSet(REMEMBERED_ACCOUNTS_KEY, updated);
    void vaultSet(`account_snapshot_${profile.email}`, user);
  } catch {
    // ignore
  }
}

export function getRememberedAccounts(): RememberedAccount[] {
  try {
    const raw = localStorage.getItem(REMEMBERED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function removeRememberedAccount(email: string): RememberedAccount[] {
  const norm = email.trim().toLowerCase();
  const next = getRememberedAccounts().filter((a) => a.email !== norm);
  try {
    localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(next));
    void vaultSet(REMEMBERED_ACCOUNTS_KEY, next);
  } catch {
    // ignore
  }
  return next;
}

// --- PERSISTENT PHARMACY ORDERS (OFFLINE + ONLINE MIRROR) ---
export function saveLocalPharmacyOrder(order: any): void {
  if (!order || !order.orderNumber) return;
  try {
    const list = getLocalPharmacyOrders();
    const filtered = list.filter((o: any) => o.orderNumber !== order.orderNumber);
    const updated = [order, ...filtered].slice(0, 50);
    localStorage.setItem(ORDERS_LOCAL_KEY, JSON.stringify(updated));
    void vaultSet(ORDERS_LOCAL_KEY, updated);
  } catch {
    // ignore
  }
}

export function getLocalPharmacyOrders(): any[] {
  try {
    const raw = localStorage.getItem(ORDERS_LOCAL_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// --- OFFLINE SYNC OUTBOX ---
export function enqueueOutboxItem(item: Omit<OfflineOutboxItem, 'id' | 'createdAt'>): OfflineOutboxItem {
  const full: OfflineOutboxItem = {
    ...item,
    id: `outbox-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString()
  };
  try {
    const existing = getOutboxItems();
    const next = [...existing, full].slice(-100);
    localStorage.setItem(OUTBOX_LOCAL_KEY, JSON.stringify(next));
    void vaultSet(OUTBOX_LOCAL_KEY, next);
  } catch {
    // ignore
  }
  return full;
}

export function getOutboxItems(): OfflineOutboxItem[] {
  try {
    const raw = localStorage.getItem(OUTBOX_LOCAL_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function replaceOutboxItems(items: OfflineOutboxItem[]): void {
  try {
    localStorage.setItem(OUTBOX_LOCAL_KEY, JSON.stringify(items));
    void vaultSet(OUTBOX_LOCAL_KEY, items);
  } catch {
    // ignore
  }
}

// Persist clinical snapshot on demand so logged-in users retain offline data instantaneously
export function persistClinicalStateSnapshot(key: string, data: any): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const userRaw = localStorage.getItem('medical_user');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const scope = user?.id || 'default';
    localStorage.setItem(`doctorian_snapshot_${scope}_${key}`, JSON.stringify(data));
    void vaultSet(`snapshot_${scope}_${key}`, data);
  } catch {
    // ignore
  }
}

export function loadClinicalStateSnapshot<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const userRaw = localStorage.getItem('medical_user');
    const user = userRaw ? JSON.parse(userRaw) : null;
    const scope = user?.id || 'default';
    const raw = localStorage.getItem(`doctorian_snapshot_${scope}_${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// --- PER-USER ENCRYPTED INDEXEDDB SNAPSHOTS (AES-GCM 256-bit, non-extractable CryptoKey) ---
const STORE_KEYS = 'vault_keys';

function openEncryptedVaultDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('doctorian_encrypted_vault_v1', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KEYS)) db.createObjectStore(STORE_KEYS);
        if (!db.objectStoreNames.contains('encrypted_records')) db.createObjectStore('encrypted_records');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getOrCreateScopeKey(scope: string): Promise<CryptoKey | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const db = await openEncryptedVaultDB();
  if (!db) return null;
  try {
    const existing = await new Promise<CryptoKey | undefined>((resolve) => {
      const tx = db.transaction(STORE_KEYS, 'readonly');
      const req = tx.objectStore(STORE_KEYS).get(scope);
      req.onsuccess = () => resolve(req.result as CryptoKey | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (existing) return existing;

    const generated = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false, // non-extractable key stays inside browser crypto boundary
      ['encrypt', 'decrypt']
    );
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_KEYS, 'readwrite');
      tx.objectStore(STORE_KEYS).put(generated, scope);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    return generated;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

function getActiveUserScope(): string {
  if (typeof localStorage === 'undefined') return 'default';
  try {
    const raw = localStorage.getItem('medical_user');
    const parsed = raw ? JSON.parse(raw) : null;
    const id = String(parsed?.uid || parsed?.id || '').trim();
    return id || 'default';
  } catch {
    return 'default';
  }
}

export async function persistEncryptedClinicalSnapshot(
  key: string,
  data: unknown,
  explicitScope?: string
): Promise<boolean> {
  const scope = explicitScope || getActiveUserScope();
  const cryptoKey = await getOrCreateScopeKey(scope);
  if (!cryptoKey) return false;

  const db = await openEncryptedVaultDB();
  if (!db) return false;
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(JSON.stringify(data));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cryptoKey, encoded);
    await new Promise<void>((resolve) => {
      const tx = db.transaction('encrypted_records', 'readwrite');
      tx.objectStore('encrypted_records').put({ iv: Array.from(iv), data: ciphertext, updatedAt: Date.now() }, `${scope}:${key}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    return true;
  } catch {
    return false;
  } finally {
    db.close();
  }
}

export async function loadEncryptedClinicalSnapshot<T>(
  key: string,
  fallback: T,
  explicitScope?: string
): Promise<T> {
  const scope = explicitScope || getActiveUserScope();
  const cryptoKey = await getOrCreateScopeKey(scope);
  if (!cryptoKey) return fallback;

  const db = await openEncryptedVaultDB();
  if (!db) return fallback;
  try {
    const entry = await new Promise<{ iv: number[]; data: ArrayBuffer } | undefined>((resolve) => {
      const tx = db.transaction('encrypted_records', 'readonly');
      const req = tx.objectStore('encrypted_records').get(`${scope}:${key}`);
      req.onsuccess = () => resolve(req.result as { iv: number[]; data: ArrayBuffer } | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (!entry || !entry.iv || !entry.data) return fallback;
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(entry.iv) },
      cryptoKey,
      entry.data
    );
    return JSON.parse(new TextDecoder().decode(decrypted)) as T;
  } catch {
    return fallback;
  } finally {
    db.close();
  }
}

export async function purgeBrowserApiCaches(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const controller = navigator.serviceWorker.controller;
      if (controller) {
        controller.postMessage({ type: 'CLEAR_PRIVATE_CACHES' });
      }
      const reg = await navigator.serviceWorker.getRegistration();
      reg?.active?.postMessage({ type: 'CLEAR_PRIVATE_CACHES' });
    }
  } catch {
    // ignore SW messaging errors
  }

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.includes('-api-'))
          .map((name) => caches.delete(name))
      );
    }
  } catch {
    // ignore Cache API errors
  }
}

export async function clearPrivateOfflineVaultOnLogout(explicitScope?: string): Promise<void> {
  const scope = explicitScope || getActiveUserScope();
  try {
    if (typeof localStorage !== 'undefined') {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (
          k === LAST_USER_SNAPSHOT_KEY ||
          k === 'doctorian_call_history_v1' ||
          k === 'doctorian_soap_notes_v1' ||
          k.startsWith(`doctorian_snapshot_${scope}_`) ||
          k.startsWith(`dv_snapshot_${scope}_`)
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    }
  } catch {
    // ignore storage errors
  }

  // Delete per-user encryption key so prior encrypted snapshots are cryptographically unreadable
  const encDb = await openEncryptedVaultDB();
  if (encDb) {
    try {
      await new Promise<void>((resolve) => {
        const tx = encDb.transaction([STORE_KEYS, 'encrypted_records'], 'readwrite');
        tx.objectStore(STORE_KEYS).delete(scope);
        const recStore = tx.objectStore('encrypted_records');
        const range = IDBKeyRange.bound(`${scope}:`, `${scope}:\uffff`);
        const cursorReq = recStore.openCursor(range);
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore IndexedDB errors
    } finally {
      encDb.close();
    }
  }

  await purgeBrowserApiCaches();
}

