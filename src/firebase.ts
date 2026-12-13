import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, GithubAuthProvider, FacebookAuthProvider, OAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, collection, query, where, onSnapshot, Timestamp } from 'firebase/firestore';
// @ts-ignore
import firebaseConfig from '../firebase-applet-config.json';

const config: any = firebaseConfig;

// Initialize Firebase SDK
const app = initializeApp(firebaseConfig);

let firestoreInstance: any = null;
try {
  if (config.firestoreDatabaseId) {
    try {
      firestoreInstance = getFirestore(app, config.firestoreDatabaseId);
    } catch (e) {
      console.warn("[FIREBASE] Could not initialize named Firestore database, falling back to default instance:", e);
      firestoreInstance = getFirestore(app);
    }
  } else {
    firestoreInstance = getFirestore(app);
  }
} catch (err) {
  console.warn("[FIREBASE] Firestore client initialization bypassed or offline:", err);
  firestoreInstance = null;
}

export const db = firestoreInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

// Clear tokens on sign out
onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedAccessToken = null;
    cachedContactsAccessToken = null;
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
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const syncUserProfile = async (user: User) => {
  if (!db) {
    console.warn("Firestore instance unavailable. Bypassing cloud profile sync.");
    return;
  }
  // We wrap the Firestore sync in a global try-catch to ensure login works 
  // even if the Firebase Project Database API has expired or is disabled.
  try {
    const userRef = doc(db, 'users', user.uid);
    const userDoc = await getDoc(userRef);
    if (!userDoc.exists()) {
      console.log("Creating new user profile for:", user.uid);
      await setDoc(userRef, {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
        role: 'user',
        createdAt: new Date().toISOString()
      });
    }
  } catch (e) {
    console.warn("Firestore sync bypassed due to API or permission error. Baseline authentication still functional.", e);
  }
};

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
        console.warn("[FIREBASE] Could not extract OAuth credential:", tokenErr);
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
      displayName: result.user?.displayName || null
    };
  } catch (error) {
    throw buildFriendlyAuthError(error, 'Google Contacts');
  }
};

export const logout = async () => {
  cachedAccessToken = null;
  cachedContactsAccessToken = null;
  return signOut(auth);
};
