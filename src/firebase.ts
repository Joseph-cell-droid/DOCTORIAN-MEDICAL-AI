import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  FacebookAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  documentId,
  writeBatch,
  serverTimestamp,
  getCountFromServer,
  QueryConstraint,
  QueryDocumentSnapshot,
  DocumentData,
} from 'firebase/firestore';
// @ts-ignore
import firebaseConfig from '../firebase-applet-config.json';
import {
  clearPrivateOfflineVaultOnLogout,
  getOutboxItems,
  purgeBrowserApiCaches,
  replaceOutboxItems,
} from './utils/offlineVault';

const config: Record<string, any> = firebaseConfig as Record<string, any>;

// Initialize Firebase SDK
const app = initializeApp(firebaseConfig);

let firestoreInstance: ReturnType<typeof getFirestore> | null = null;
try {
  if (config.firestoreDatabaseId && config.firestoreDatabaseId !== '(default)') {
    try {
      firestoreInstance = getFirestore(app, config.firestoreDatabaseId);
    } catch (e) {
      console.warn('[FIREBASE] Could not initialize named Firestore database, falling back to default instance:', e);
      firestoreInstance = getFirestore(app);
    }
  } else {
    firestoreInstance = getFirestore(app);
  }
} catch (err) {
  console.warn('[FIREBASE] Firestore client initialization bypassed or offline:', err);
  firestoreInstance = null;
}

export const db = firestoreInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Verify Firestore connectivity on startup without forcing offline errors on unauthenticated screens
async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

// In-memory cache for Google OAuth access tokens (never stored in Web Storage)
let cachedAccessToken: string | null = null;
let cachedContactsAccessToken: string | null = null;

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const setAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const getGoogleContactsAccessToken = (): string | null => {
  return cachedContactsAccessToken || cachedAccessToken;
};

// Clear tokens and private API caches on sign out
onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedAccessToken = null;
    cachedContactsAccessToken = null;
    void purgeBrowserApiCaches();
  }
});

export const githubProvider = new GithubAuthProvider();
githubProvider.addScope('user:email');

export const facebookProvider = new FacebookAuthProvider();
export const instagramProvider = new OAuthProvider('instagram.com');

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ===============================================================
// Quota-Optimized Constants & Schema Sanitizers
// ===============================================================

export const DEFAULT_FIRESTORE_PAGE_SIZE = 25;
export const MAX_FIRESTORE_PAGE_SIZE = 50;
const MAX_FIRESTORE_BATCH_OPS = 450;
const VALID_DOC_ID_RE = /^[a-zA-Z0-9_\-]+$/;

export type UserSubcollectionName = 'records' | 'workouts' | 'medications' | 'tasks';

export interface PaginatedQueryOptions {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  filterField?: string;
  filterValue?: string | boolean | number;
  sortField?: string;
  sortDirection?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

function clampPageSize(requested?: number): number {
  if (!requested || !Number.isFinite(requested) || requested < 1) {
    return DEFAULT_FIRESTORE_PAGE_SIZE;
  }
  return Math.min(Math.floor(requested), MAX_FIRESTORE_PAGE_SIZE);
}

function sanitizeId(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed || !VALID_DOC_ID_RE.test(trimmed) || trimmed.length > 128) {
    throw new Error(`Invalid Firestore document ID: "${trimmed.slice(0, 32)}"`);
  }
  return trimmed;
}

function clampString(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLength);
}

function requireVerifiedUid(requireEmailVerified = false): string {
  const currentUser = auth.currentUser;
  if (!currentUser?.uid) {
    throw new Error('Authentication required before accessing user Firestore data.');
  }
  if (requireEmailVerified && !currentUser.emailVerified) {
    throw new Error('Please verify your email address before saving cloud records.');
  }
  return sanitizeId(currentUser.uid);
}

function getOwnerField(subcollection: UserSubcollectionName): 'uid' | 'userId' {
  return subcollection === 'records' ? 'uid' : 'userId';
}

function sanitizeSubcollectionPayload(
  subcollection: UserSubcollectionName,
  uid: string,
  raw: Record<string, any>,
  isCreate: boolean
): { id: string; payload: Record<string, any> } {
  const id = sanitizeId(raw.id);

  if (subcollection === 'records') {
    const type = clampString(raw.type, 100);
    const value = clampString(raw.value, 120);
    const date = clampString(raw.date, 64) || new Date().toISOString();
    if (!type || !value) throw new Error('Health record requires valid type and value.');
    const payload: Record<string, any> = {
      id,
      uid,
      type,
      value,
      date,
      updatedAt: serverTimestamp(),
    };
    const unit = clampString(raw.unit, 32);
    const notes = clampString(raw.notes, 1000);
    if (unit) payload.unit = unit;
    if (notes) payload.notes = notes;
    return { id, payload };
  }

  if (subcollection === 'workouts') {
    const type = clampString(raw.type, 100);
    const duration = Number(raw.duration);
    const date = clampString(raw.date, 64) || new Date().toISOString();
    if (!type || !Number.isFinite(duration) || duration <= 0 || duration > 1440) {
      throw new Error('Workout requires valid type and duration (1-1440 mins).');
    }
    const payload: Record<string, any> = {
      id,
      userId: uid,
      type,
      duration,
      date,
      updatedAt: serverTimestamp(),
    };
    if (raw.calories !== undefined && Number.isFinite(Number(raw.calories))) {
      payload.calories = Math.max(0, Math.min(10000, Number(raw.calories)));
    }
    if (raw.intensity === 'Low' || raw.intensity === 'Moderate' || raw.intensity === 'High') {
      payload.intensity = raw.intensity;
    }
    const notes = clampString(raw.notes, 1000);
    if (notes) payload.notes = notes;
    return { id, payload };
  }

  if (subcollection === 'medications') {
    const name = clampString(raw.name, 160);
    if (!name) throw new Error('Medication requires a name.');
    const payload: Record<string, any> = {
      id,
      userId: uid,
      name,
      updatedAt: serverTimestamp(),
    };
    if (isCreate) {
      payload.createdAt = serverTimestamp();
    }
    const dosage = clampString(raw.dosage, 100);
    const frequency = clampString(raw.frequency, 100);
    const time = clampString(raw.time, 64);
    const category = clampString(raw.category, 64);
    if (dosage) payload.dosage = dosage;
    if (frequency) payload.frequency = frequency;
    if (time) payload.time = time;
    if (category) payload.category = category;
    if (typeof raw.remindersEnabled === 'boolean') {
      payload.remindersEnabled = raw.remindersEnabled;
    }
    return { id, payload };
  }

  // tasks
  const title = clampString(raw.title, 200);
  const deadline = clampString(raw.deadline, 64) || new Date().toISOString();
  if (!title) throw new Error('Task requires a title.');
  const payload: Record<string, any> = {
    id,
    userId: uid,
    title,
    deadline,
    completed: Boolean(raw.completed),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  const description = clampString(raw.description, 1000);
  if (description) payload.description = description;
  if (raw.priority === 'low' || raw.priority === 'medium' || raw.priority === 'high') {
    payload.priority = raw.priority;
  }
  return { id, payload };
}

// ===============================================================
// User Profile Sync (Quota-Optimized & Schema-Compliant)
// ===============================================================

const syncUserProfile = async (user: User) => {
  if (!db) {
    console.warn('Firestore instance unavailable. Bypassing cloud profile sync.');
    return;
  }
  // Strict verified-email guard matches firestore.rules (isVerifiedOwner)
  if (!user?.uid || !user.email || !user.emailVerified) {
    return;
  }

  const path = `users/${user.uid}`;
  try {
    const uid = sanitizeId(user.uid);
    const userRef = doc(db, 'users', uid);
    const userDoc = await getDoc(userRef);
    if (!userDoc.exists()) {
      const profilePayload: Record<string, any> = {
        uid,
        email: clampString(user.email, 254) || user.email,
        role: 'user',
        subscriptionTier: 'free',
        subscriptionStatus: 'none',
        createdAt: serverTimestamp(),
      };
      const displayName = clampString(user.displayName, 120);
      const photoURL = clampString(user.photoURL, 1024);
      if (displayName) profilePayload.displayName = displayName;
      if (photoURL) profilePayload.photoURL = photoURL;

      await setDoc(userRef, profilePayload);
    }
  } catch (error) {
    console.warn('Firestore profile sync skipped due to permissions or connectivity:', error);
    // Surface structured diagnostics in console without locking out baseline authentication
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Logged structured FirestoreErrorInfo cleanly
      }
    }
  }
};

export async function updateOwnUserProfileFields(updates: {
  displayName?: string;
  photoURL?: string;
  allergies?: string;
  conditions?: string;
  bloodGroup?: string;
  hospitalPreference?: string;
}): Promise<void> {
  if (!db) return;
  const uid = requireVerifiedUid(true);
  const path = `users/${uid}`;
  const cleanUpdates: Record<string, any> = {};

  const displayName = clampString(updates.displayName, 120);
  const photoURL = clampString(updates.photoURL, 1024);
  const allergies = clampString(updates.allergies, 500);
  const conditions = clampString(updates.conditions, 500);
  const bloodGroup = clampString(updates.bloodGroup, 16);
  const hospitalPreference = clampString(updates.hospitalPreference, 160);

  if (displayName !== undefined) cleanUpdates.displayName = displayName;
  if (photoURL !== undefined) cleanUpdates.photoURL = photoURL;
  if (allergies !== undefined) cleanUpdates.allergies = allergies;
  if (conditions !== undefined) cleanUpdates.conditions = conditions;
  if (bloodGroup !== undefined) cleanUpdates.bloodGroup = bloodGroup;
  if (hospitalPreference !== undefined) cleanUpdates.hospitalPreference = hospitalPreference;

  if (Object.keys(cleanUpdates).length === 0) {
    return; // Skip no-op write to preserve quota
  }
  cleanUpdates.updatedAt = serverTimestamp();

  try {
    await updateDoc(doc(db, 'users', uid), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ===============================================================
// Paginated Queries & Aggregate Counts (No Unbounded Reads)
// ===============================================================

export async function fetchUserCollectionPage<T = DocumentData>(
  subcollection: UserSubcollectionName,
  options: PaginatedQueryOptions = {}
): Promise<PaginatedResult<T>> {
  if (!db) return { items: [], lastDoc: null, hasMore: false };
  const uid = requireVerifiedUid();
  const path = `users/${uid}/${subcollection}`;
  const pageSize = clampPageSize(options.pageSize);
  const ownerField = getOwnerField(subcollection);
  const sortDirection = options.sortDirection === 'asc' ? 'asc' : 'desc';
  const defaultSortField = subcollection === 'medications' ? 'createdAt' : subcollection === 'tasks' ? 'deadline' : 'date';
  const sortField = options.sortField || defaultSortField;

  const constraints: QueryConstraint[] = [where(ownerField, '==', uid)];

  if (options.filterField && options.filterValue !== undefined && options.filterValue !== '') {
    constraints.push(where(options.filterField, '==', options.filterValue));
  }

  constraints.push(orderBy(sortField, sortDirection));
  constraints.push(orderBy(documentId(), sortDirection));

  if (options.cursor) {
    constraints.push(startAfter(options.cursor));
  }

  // Fetch +1 item to determine hasMore without an extra count query
  constraints.push(limit(pageSize + 1));

  try {
    const snapshot = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snapshot.docs.length > pageSize;
    const docs = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;
    const items = docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }) as T);
    return {
      items,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getUserCollectionCount(
  subcollection: UserSubcollectionName,
  filter?: { field: string; value: string | boolean | number }
): Promise<number> {
  if (!db) return 0;
  const uid = requireVerifiedUid();
  const path = `users/${uid}/${subcollection}`;
  const ownerField = getOwnerField(subcollection);

  const constraints: QueryConstraint[] = [where(ownerField, '==', uid)];
  if (filter && filter.value !== '') {
    constraints.push(where(filter.field, '==', filter.value));
  }

  try {
    const snap = await getCountFromServer(query(collection(db, path), ...constraints));
    return snap.data().count;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchActiveDoctorsPage(options: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  specialization?: string;
  location?: string;
} = {}): Promise<PaginatedResult<DocumentData>> {
  if (!db || !auth.currentUser?.uid) return { items: [], lastDoc: null, hasMore: false };
  const path = 'doctors';
  const pageSize = clampPageSize(options.pageSize);
  const constraints: QueryConstraint[] = [where('active', '==', true)];

  if (options.specialization) {
    constraints.push(where('specialization', '==', options.specialization));
    constraints.push(orderBy('specialization', 'asc'));
  } else if (options.location) {
    constraints.push(where('location', '==', options.location));
    constraints.push(orderBy('location', 'asc'));
  }

  constraints.push(orderBy(documentId(), 'asc'));
  if (options.cursor) {
    constraints.push(startAfter(options.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const snapshot = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snapshot.docs.length > pageSize;
    const docs = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;
    return {
      items: docs.map((d) => ({ id: d.id, ...d.data() })),
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ===============================================================
// Batched Writes (Chunked <= 450 Ops / Batch)
// ===============================================================

export async function batchUpsertUserDocs(
  subcollection: UserSubcollectionName,
  items: Record<string, any>[],
  mode: 'create' | 'merge' = 'create'
): Promise<number> {
  if (!db || !items.length) return 0;
  const uid = requireVerifiedUid(true);
  const basePath = `users/${uid}/${subcollection}`;
  let committed = 0;

  try {
    for (let i = 0; i < items.length; i += MAX_FIRESTORE_BATCH_OPS) {
      const chunk = items.slice(i, i + MAX_FIRESTORE_BATCH_OPS);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const { id, payload } = sanitizeSubcollectionPayload(subcollection, uid, item, mode === 'create');
        const ref = doc(db, basePath, id);
        if (mode === 'merge') {
          batch.set(ref, payload, { merge: true });
        } else {
          batch.set(ref, payload);
        }
      }
      await batch.commit();
      committed += chunk.length;
    }
    return committed;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, basePath);
  }
}

export async function batchDeleteUserDocs(
  subcollection: UserSubcollectionName,
  docIds: string[]
): Promise<number> {
  if (!db || !docIds.length) return 0;
  const uid = requireVerifiedUid(true);
  const basePath = `users/${uid}/${subcollection}`;
  let deleted = 0;

  try {
    for (let i = 0; i < docIds.length; i += MAX_FIRESTORE_BATCH_OPS) {
      const chunk = docIds.slice(i, i + MAX_FIRESTORE_BATCH_OPS);
      const batch = writeBatch(db);
      for (const rawId of chunk) {
        const id = sanitizeId(rawId);
        batch.delete(doc(db, basePath, id));
      }
      await batch.commit();
      deleted += chunk.length;
    }
    return deleted;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, basePath);
  }
}

// ===============================================================
// Revocable Time-Limited QR Clinician Share Grants
// ===============================================================

export type ShareGrantScope = 'summary' | 'medications' | 'vitals' | 'full_readonly';

export interface ShareGrantRecord {
  id: string;
  userId: string;
  recipientLabel: string;
  scope: ShareGrantScope;
  tokenHash: string;
  revoked: boolean;
  expiresAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function createClinicianShareGrant(options: {
  recipientLabel: string;
  scope: ShareGrantScope;
  expiresInHours?: number;
}): Promise<{ grantId: string; rawToken: string; expiresAt: string }> {
  if (!db) throw new Error('Cloud database is currently unavailable.');
  const uid = requireVerifiedUid(true);
  const recipientLabel = clampString(options.recipientLabel, 120);
  if (!recipientLabel) throw new Error('Recipient label is required.');

  const grantId = sanitizeId(`grant_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const rawBytes = crypto.getRandomValues(new Uint8Array(24));
  const rawToken = Array.from(rawBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const tokenHash = await sha256Hex(rawToken);
  const hours = Math.max(1, Math.min(168, Number(options.expiresInHours) || 24));
  const expiresAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
  const path = `users/${uid}/shareGrants/${grantId}`;

  try {
    await setDoc(doc(db, path), {
      id: grantId,
      userId: uid,
      recipientLabel,
      scope: options.scope,
      tokenHash,
      revoked: false,
      expiresAt,
      createdAt: serverTimestamp(),
    });
    return { grantId, rawToken, expiresAt };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeClinicianShareGrant(grantId: string): Promise<void> {
  if (!db) return;
  const uid = requireVerifiedUid(true);
  const cleanId = sanitizeId(grantId);
  const path = `users/${uid}/shareGrants/${cleanId}`;
  try {
    await updateDoc(doc(db, path), {
      revoked: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchShareGrantsPage(options: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  activeOnly?: boolean;
} = {}): Promise<PaginatedResult<ShareGrantRecord>> {
  if (!db) return { items: [], lastDoc: null, hasMore: false };
  const uid = requireVerifiedUid();
  const path = `users/${uid}/shareGrants`;
  const pageSize = clampPageSize(options.pageSize);
  const constraints: QueryConstraint[] = [where('userId', '==', uid)];

  if (options.activeOnly) {
    constraints.push(where('revoked', '==', false));
  }
  constraints.push(orderBy('expiresAt', 'desc'));
  constraints.push(orderBy(documentId(), 'desc'));
  if (options.cursor) {
    constraints.push(startAfter(options.cursor));
  }
  constraints.push(limit(pageSize + 1));

  try {
    const snapshot = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snapshot.docs.length > pageSize;
    const docs = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;
    return {
      items: docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, any>) }) as ShareGrantRecord),
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Drains queued offline clinical mutations (`records`, `workouts`, `medications`, `tasks`)
 * atomically into Firestore when the user reconnects with a verified session.
 */
export async function flushClinicalOutboxToFirestore(): Promise<{ synced: number; remaining: number }> {
  if (!db || !auth.currentUser?.uid || !auth.currentUser.emailVerified) {
    return { synced: 0, remaining: getOutboxItems().length };
  }
  const items = getOutboxItems();
  if (!items.length) return { synced: 0, remaining: 0 };

  const groupedUpserts: Record<UserSubcollectionName, Record<string, any>[]> = {
    records: [],
    workouts: [],
    medications: [],
    tasks: [],
  };
  const syncedIds = new Set<string>();

  for (const item of items) {
    if (item.kind !== 'clinical_mutation' || item.method === 'DELETE' || !item.payload) continue;
    const match = item.endpoint.match(/^\/api\/(records|workouts|medications|tasks)(?:\/|$)/);
    if (!match) continue;
    const sub = match[1] as UserSubcollectionName;
    if (item.payload.id && typeof item.payload.id === 'string' && VALID_DOC_ID_RE.test(item.payload.id)) {
      groupedUpserts[sub].push(item.payload);
      syncedIds.add(item.id);
    }
  }

  let synced = 0;
  for (const sub of Object.keys(groupedUpserts) as UserSubcollectionName[]) {
    if (groupedUpserts[sub].length > 0) {
      synced += await batchUpsertUserDocs(sub, groupedUpserts[sub], 'merge');
    }
  }

  if (syncedIds.size > 0) {
    const remaining = items.filter((item) => !syncedIds.has(item.id));
    replaceOutboxItems(remaining);
    return { synced, remaining: remaining.length };
  }

  return { synced: 0, remaining: items.length };
}

// ===============================================================
// Social Authentication & Google Contacts Helpers
// ===============================================================

export interface SocialAuthError extends Error {
  code?: string;
  isCancelled?: boolean;
}

let activePopupSignInPromise: Promise<User> | null = null;

function buildFriendlyAuthError(error: unknown, providerLabel: string): SocialAuthError {
  const rawCode = (error as { code?: string } | null)?.code || '';
  const rawMessage = error instanceof Error ? error.message : String(error || '');
  const normalizedCode =
    rawCode ||
    (rawMessage.includes('popup-closed-by-user')
      ? 'auth/popup-closed-by-user'
      : rawMessage.includes('cancelled-popup-request')
      ? 'auth/cancelled-popup-request'
      : rawMessage.includes('popup-blocked')
      ? 'auth/popup-blocked'
      : rawMessage.includes('unauthorized-domain')
      ? 'auth/unauthorized-domain'
      : rawMessage.includes('network-request-failed')
      ? 'auth/network-request-failed'
      : '');

  let friendlyMessage = rawMessage || `Unable to complete sign-in with ${providerLabel}.`;
  let isCancelled = false;

  if (normalizedCode === 'auth/popup-closed-by-user' || normalizedCode === 'auth/cancelled-popup-request') {
    isCancelled = true;
    friendlyMessage = `${providerLabel} sign-in window was closed before completing authentication. Please keep the popup open until sign-in finishes, or continue with your email and password.`;
    console.info(`[FIREBASE] ${providerLabel} sign-in cancelled by user (${normalizedCode}).`);
  } else if (normalizedCode === 'auth/popup-blocked') {
    friendlyMessage = `Your browser blocked the ${providerLabel} sign-in popup. Please allow popups for this site (or open the app in a new tab) and try again.`;
    console.warn(`[FIREBASE] ${providerLabel} popup blocked by browser.`);
  } else if (normalizedCode === 'auth/unauthorized-domain') {
    friendlyMessage = `This app domain is not yet authorized in Firebase Authentication for ${providerLabel} popup login. You can sign in directly with email and password or guest access.`;
    console.warn(`[FIREBASE] Unauthorized domain for ${providerLabel} OAuth popup.`);
  } else if (normalizedCode === 'auth/network-request-failed') {
    friendlyMessage = `Network connection interrupted during ${providerLabel} sign-in. Check your connection or use offline sign-in.`;
    console.warn(`[FIREBASE] Network error during ${providerLabel} sign-in.`);
  } else {
    console.warn(`[FIREBASE] Sign-in notice (${providerLabel}):`, normalizedCode || rawMessage);
  }

  const err: SocialAuthError = new Error(friendlyMessage);
  err.code = normalizedCode || undefined;
  err.isCancelled = isCancelled;
  return err;
}

export const signInWithGoogle = async () => {
  return signInWithSocial(googleProvider);
};

export const signInWithSocial = async (
  provider: GoogleAuthProvider | GithubAuthProvider | FacebookAuthProvider | OAuthProvider
): Promise<User> => {
  if (activePopupSignInPromise) {
    return activePopupSignInPromise;
  }

  const providerLabel =
    provider.providerId === 'google.com'
      ? 'Google'
      : provider.providerId === 'github.com'
      ? 'GitHub'
      : provider.providerId === 'facebook.com'
      ? 'Facebook'
      : provider.providerId;

  const run = async (): Promise<User> => {
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      try {
        if (provider instanceof GoogleAuthProvider || provider.providerId === 'google.com') {
          const credential = GoogleAuthProvider.credentialFromResult(result);
          if (credential?.accessToken) {
            cachedAccessToken = credential.accessToken;
          }
        }
      } catch (tokenErr) {
        console.warn('[FIREBASE] Could not extract OAuth credential:', tokenErr);
      }

      await syncUserProfile(user);
      return user;
    } catch (error) {
      throw buildFriendlyAuthError(error, providerLabel);
    } finally {
      activePopupSignInPromise = null;
    }
  };

  activePopupSignInPromise = run();
  return activePopupSignInPromise;
};

export const connectGoogleContacts = async (): Promise<{
  accessToken: string;
  email: string | null;
  displayName: string | null;
}> => {
  const contactsProvider = new GoogleAuthProvider();
  contactsProvider.addScope('https://www.googleapis.com/auth/contacts.readonly');
  contactsProvider.addScope('https://www.googleapis.com/auth/contacts.other.readonly');
  contactsProvider.setCustomParameters({ prompt: 'consent select_account' });

  try {
    const result = await signInWithPopup(auth, contactsProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    if (!accessToken) {
      throw new Error('Google did not grant a Contacts access token. Please allow Contacts permission and try again.');
    }
    cachedContactsAccessToken = accessToken;
    cachedAccessToken = accessToken;
    return {
      accessToken,
      email: result.user?.email || null,
      displayName: result.user?.displayName || null,
    };
  } catch (error) {
    throw buildFriendlyAuthError(error, 'Google Contacts');
  }
};

export const logout = async () => {
  const scope = auth.currentUser?.uid;
  cachedAccessToken = null;
  cachedContactsAccessToken = null;
  await clearPrivateOfflineVaultOnLogout(scope);
  return signOut(auth);
};
