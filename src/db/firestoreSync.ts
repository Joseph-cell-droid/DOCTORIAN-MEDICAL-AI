import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getFirestore, Firestore, FieldPath } from 'firebase-admin/firestore';
import fs from 'fs';
import path from 'path';

let firestore: Firestore | null = null;
// Server-side firebase-admin Firestore access requires IAM permissions (unavailable on Starter Tier projects).
// Keep Admin SDK Firestore sync disabled by default unless explicitly opted in on a user-owned GCP project.
let bypassFirestoreSync = process.env.FIREBASE_ADMIN_FIRESTORE_SYNC !== 'true';

const ADMIN_SYNC_PAGE_SIZE = 200;
const ADMIN_MAX_BATCH_OPS = 450;

export function initFirestoreSync(): Firestore | null {
  if (bypassFirestoreSync) return null;
  if (firestore) return firestore;

  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) {
      bypassFirestoreSync = true;
      return null;
    }

    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (!firebaseConfig.projectId || firebaseConfig.projectId === 'remixed-project-id') {
      bypassFirestoreSync = true;
      return null;
    }

    const app = getApps().length === 0 ? initializeApp({ projectId: firebaseConfig.projectId }) : getApp();

    if (firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)') {
      firestore = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    } else {
      firestore = getFirestore(app);
    }

    return firestore;
  } catch (err: any) {
    console.info('[FIRESTORE-SYNC] Admin SDK sync disabled:', err.message);
    bypassFirestoreSync = true;
    return null;
  }
}

export function setBypassFirestoreSync(val: boolean) {
  bypassFirestoreSync = val || process.env.FIREBASE_ADMIN_FIRESTORE_SYNC !== 'true';
}

function sanitizeSyncId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128 || !/^[a-zA-Z0-9_\-]+$/.test(trimmed)) return null;
  return trimmed;
}

function clamp(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function buildAllowlistedPayload(tableName: string, row: Record<string, any>): Record<string, any> | null {
  const id = sanitizeSyncId(row.id || row.uid);
  if (!id) return null;

  if (tableName === 'users') {
    const email = clamp(row.email, 254);
    if (!email) return null;
    const doc: Record<string, any> = {
      uid: id,
      email,
      role: typeof row.role === 'string' ? row.role : 'user',
      subscriptionTier: typeof row.subscriptionTier === 'string' ? row.subscriptionTier : 'free',
      createdAt: clamp(row.createdAt, 64) || new Date().toISOString(),
    };
    const displayName = clamp(row.displayName, 120);
    const photoURL = clamp(row.photoURL, 1024);
    const allergies = clamp(row.allergies, 500);
    const conditions = clamp(row.conditions, 500);
    const bloodGroup = clamp(row.bloodGroup, 16);
    const hospitalPreference = clamp(row.hospitalPreference, 160);
    if (displayName) doc.displayName = displayName;
    if (photoURL) doc.photoURL = photoURL;
    if (allergies) doc.allergies = allergies;
    if (conditions) doc.conditions = conditions;
    if (bloodGroup) doc.bloodGroup = bloodGroup;
    if (hospitalPreference) doc.hospitalPreference = hospitalPreference;
    return doc;
  }

  if (tableName === 'doctors') {
    const name = clamp(row.name, 200);
    const whatsappNumber = clamp(row.whatsappNumber, 32);
    const specialization = clamp(row.specialization, 160);
    const location = clamp(row.location, 256);
    if (!name || !whatsappNumber || !specialization || !location) return null;
    return {
      id,
      name,
      whatsappNumber,
      specialization,
      location,
      active: Boolean(row.active),
      createdAt: clamp(row.createdAt, 64) || new Date().toISOString(),
    };
  }

  const userId = sanitizeSyncId(row.userId || row.uid);
  if (!userId) return null;

  if (tableName === 'records') {
    const type = clamp(row.type, 100);
    const value = clamp(row.value, 120);
    if (!type || !value) return null;
    const doc: Record<string, any> = {
      id,
      uid: userId,
      type,
      value,
      date: clamp(row.date, 64) || new Date().toISOString(),
    };
    const unit = clamp(row.unit, 32);
    const notes = clamp(row.notes, 1000);
    if (unit) doc.unit = unit;
    if (notes) doc.notes = notes;
    return doc;
  }

  if (tableName === 'workouts') {
    const type = clamp(row.type, 100);
    const duration = Number(row.duration);
    if (!type || !Number.isFinite(duration) || duration <= 0) return null;
    return {
      id,
      userId,
      type,
      duration: Math.min(1440, duration),
      date: clamp(row.date, 64) || new Date().toISOString(),
    };
  }

  if (tableName === 'medications') {
    const name = clamp(row.name, 160);
    if (!name) return null;
    return {
      id,
      userId,
      name,
      createdAt: clamp(row.createdAt, 64) || new Date().toISOString(),
    };
  }

  if (tableName === 'tasks') {
    const title = clamp(row.title, 200);
    if (!title) return null;
    return {
      id,
      userId,
      title,
      deadline: clamp(row.deadline, 64) || new Date().toISOString(),
      completed: Boolean(row.completed),
      createdAt: clamp(row.createdAt, 64) || new Date().toISOString(),
    };
  }

  return null;
}

// Replicate a direct delete when parent userId is supplied (avoids collectionGroup scans)
export async function deleteFirestoreDocByPath(
  tableName: 'users' | 'doctors' | 'records' | 'workouts' | 'medications' | 'tasks',
  docId: string,
  userId?: string
): Promise<void> {
  if (bypassFirestoreSync) return;
  const dbInstance = firestore || initFirestoreSync();
  if (!dbInstance) return;

  const safeId = sanitizeSyncId(docId);
  if (!safeId) return;

  try {
    if (tableName === 'users' || tableName === 'doctors') {
      await dbInstance.collection(tableName).doc(safeId).delete();
      return;
    }
    const safeUid = sanitizeSyncId(userId);
    if (!safeUid) return;
    await dbInstance.collection('users').doc(safeUid).collection(tableName).doc(safeId).delete();
  } catch (err: any) {
    if (err.message?.includes('PERMISSION_DENIED')) {
      bypassFirestoreSync = true;
    }
  }
}

export async function syncToFirestore(_sqliteSql: string, _params: any[]): Promise<void> {
  // No-op by default on Starter Tier; explicit batched methods handle targeted replication.
  return;
}

// Paginated cursor-based convergence (replaces unbounded .collection(...).get() scans)
export async function syncFromFirestoreToSqlite(sqliteDb: any): Promise<void> {
  if (bypassFirestoreSync) return;
  const dbInstance = firestore || initFirestoreSync();
  if (!dbInstance) return;

  try {
    let lastDoctorDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;
    while (true) {
      let q = dbInstance
        .collection('doctors')
        .where('active', '==', true)
        .orderBy(FieldPath.documentId())
        .limit(ADMIN_SYNC_PAGE_SIZE);
      if (lastDoctorDoc) q = q.startAfter(lastDoctorDoc);

      const snapshot = await q.get();
      if (snapshot.empty) break;

      sqliteDb.transaction(() => {
        for (const dDoc of snapshot.docs) {
          const d = dDoc.data();
          if (!d.id || !d.name) continue;
          sqliteDb
            .prepare(
              `INSERT OR REPLACE INTO doctors (id, name, whatsappNumber, specialization, location, active, createdAt)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .run(d.id, d.name, d.whatsappNumber, d.specialization, d.location, d.active ? 1 : 0, d.createdAt || new Date().toISOString());
        }
      })();

      if (snapshot.size < ADMIN_SYNC_PAGE_SIZE) break;
      lastDoctorDoc = snapshot.docs[snapshot.docs.length - 1];
    }
  } catch (err: any) {
    if (err.message?.includes('PERMISSION_DENIED') || err.message?.includes('permissions')) {
      bypassFirestoreSync = true;
    }
  }
}

// Batch-replicate multiple allowlisted rows in chunks <= 450 ops
export async function syncRowsBatchToFirestore(
  tableName: 'users' | 'doctors' | 'records' | 'workouts' | 'medications' | 'tasks',
  rows: Record<string, any>[]
): Promise<number> {
  if (bypassFirestoreSync || !rows.length) return 0;
  const dbInstance = firestore || initFirestoreSync();
  if (!dbInstance) return 0;

  let committed = 0;
  try {
    for (let i = 0; i < rows.length; i += ADMIN_MAX_BATCH_OPS) {
      const chunk = rows.slice(i, i + ADMIN_MAX_BATCH_OPS);
      const batch = dbInstance.batch();
      let ops = 0;

      for (const row of chunk) {
        const payload = buildAllowlistedPayload(tableName, row);
        if (!payload) continue;

        if (tableName === 'users' || tableName === 'doctors') {
          const docId = tableName === 'users' ? payload.uid : payload.id;
          batch.set(dbInstance.collection(tableName).doc(docId), payload, { merge: true });
          ops++;
        } else {
          const ownerUid = payload.uid || payload.userId;
          batch.set(dbInstance.collection('users').doc(ownerUid).collection(tableName).doc(payload.id), payload, {
            merge: true,
          });
          ops++;
        }
      }

      if (ops > 0) {
        await batch.commit();
        committed += ops;
      }
    }
    return committed;
  } catch (err: any) {
    if (err.message?.includes('PERMISSION_DENIED') || err.message?.includes('permissions')) {
      bypassFirestoreSync = true;
    }
    return committed;
  }
}

export async function syncRowToFirestore(
  tableName: 'users' | 'doctors' | 'records' | 'workouts' | 'medications' | 'tasks',
  row: Record<string, any>
): Promise<void> {
  await syncRowsBatchToFirestore(tableName, [row]);
}
