import { useState, useEffect, useCallback } from 'react';
import {
  APP_INSTALL_PACKAGES,
  PACKAGE_BY_ID,
  detectRecommendedPackageId,
  getInstalledPackageSummary,
  getRealAppCapacity,
  persistInstalledPackageState,
  syncLiveAppCapacityFromServer,
  type AppInstallPackageSpec,
  type RealAppCapacityTelemetry
} from '../utils/offlinePackageBuilder';

export type DevicePlatformFamily = 'windows' | 'android' | 'tablet' | 'ios' | 'desktop';
export type SmartInstallAccountStatus =
  | 'installed_and_registered'
  | 'installed_guest'
  | 'registered_not_installed'
  | 'uninstalled_guest';

export interface SmartInstallUserContext {
  id?: string;
  email?: string;
  role?: string;
  isGuest?: boolean;
  displayName?: string;
}

export interface AppDownloadState {
  isInstalled: boolean;
  isAccountRegistered: boolean;
  registeredAccountCount: number;
  registeredEmailHint: string | null;
  smartStatus: SmartInstallAccountStatus;
  hasSeenOnce: boolean;
  canPromptNatively: boolean;
  isIOS: boolean;
  isInIframe: boolean;
  platformFamily: DevicePlatformFamily;
  platformLabel: string;
  recommendedPackage: AppInstallPackageSpec;
  installedPackage: AppInstallPackageSpec;
  realCapacity: RealAppCapacityTelemetry;
  markInstalled: (pkg?: AppInstallPackageSpec) => void;
  markSeenOnce: (hideImmediately?: boolean) => void;
  triggerInstall: () => Promise<'accepted' | 'dismissed' | 'manual_guide'>;
}

const INSTALLED_STORAGE_KEY = 'doctorian_pwa_installed_flag';
const INSTALL_SEEN_ONCE_KEY = 'doctorian_install_icon_seen_once_v1';
const ACCOUNT_HISTORY_KEY = 'doctorian_saved_accounts';
const INSTALL_IDB_NAME = 'doctorian_pwa_state_db';
const INSTALL_IDB_STORE = 'device_state';

function writeInstallMarkerToIdb(installed: boolean, pkgId: string) {
  if (typeof indexedDB === 'undefined') return;
  try {
    const req = indexedDB.open(INSTALL_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(INSTALL_IDB_STORE)) {
        db.createObjectStore(INSTALL_IDB_STORE);
      }
    };
    req.onsuccess = () => {
      try {
        const db = req.result;
        const tx = db.transaction(INSTALL_IDB_STORE, 'readwrite');
        tx.objectStore(INSTALL_IDB_STORE).put(
          { installed, pkgId, updatedAt: Date.now() },
          'install_status'
        );
      } catch {
        // ignore IDB write errors
      }
    };
  } catch {
    // ignore
  }
}

function readInstallMarkerFromIdb(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(INSTALL_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(INSTALL_IDB_STORE)) {
          db.createObjectStore(INSTALL_IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(INSTALL_IDB_STORE, 'readonly');
          const getReq = tx.objectStore(INSTALL_IDB_STORE).get('install_status');
          getReq.onsuccess = () => resolve(Boolean(getReq.result?.installed));
          getReq.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      };
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function detectInstalledShell(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if ((window as any).electronAPI || (window as any).__TAURI__) return true;
    if ((window as any).Capacitor?.isNativePlatform?.()) return true;
    if (window.matchMedia?.('(display-mode: standalone)')?.matches) return true;
    if (window.matchMedia?.('(display-mode: minimal-ui)')?.matches) return true;
    if (window.matchMedia?.('(display-mode: window-controls-overlay)')?.matches) return true;
    if ((window.navigator as any).standalone === true) return true;
    if (document.referrer.includes('android-app://')) return true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('source') === 'pwa' || params.get('source') === 'desktop') return true;
  } catch {
    // ignore
  }
  return false;
}

function detectPlatformFamily(): DevicePlatformFamily {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
  if (/ipad|tablet|playbook|silk/.test(ua) || (ua.includes('android') && !ua.includes('mobile')) || (width >= 768 && width <= 1180 && 'ontouchstart' in window)) {
    return 'tablet';
  }
  if (ua.includes('android')) return 'android';
  if (/iphone|ipod/.test(ua)) return 'ios';
  if (ua.includes('win')) return 'windows';
  return 'desktop';
}

function inspectRegisteredAccounts(user?: SmartInstallUserContext | null): {
  isAccountRegistered: boolean;
  registeredAccountCount: number;
  registeredEmailHint: string | null;
} {
  if (typeof window === 'undefined') {
    return { isAccountRegistered: false, registeredAccountCount: 0, registeredEmailHint: null };
  }

  let savedAccounts: any[] = [];
  try {
    const raw = localStorage.getItem(ACCOUNT_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      savedAccounts = parsed.filter((a) => a && a.email && !a.isGuest && a.role !== 'guest');
    }
  } catch {
    savedAccounts = [];
  }

  let storedUser: SmartInstallUserContext | null = user || null;
  if (!storedUser) {
    try {
      const rawUser = localStorage.getItem('medical_user');
      if (rawUser) storedUser = JSON.parse(rawUser);
    } catch {
      storedUser = null;
    }
  }

  const activeIsRegistered = Boolean(
    storedUser &&
      storedUser.email &&
      !storedUser.isGuest &&
      storedUser.role !== 'guest' &&
      storedUser.email !== 'guest.clinical@doctorian.org'
  );

  const count = savedAccounts.length > 0 ? savedAccounts.length : activeIsRegistered ? 1 : 0;
  const emailHint =
    (activeIsRegistered ? storedUser?.email : savedAccounts[0]?.email) || null;

  return {
    isAccountRegistered: activeIsRegistered || savedAccounts.length > 0,
    registeredAccountCount: count,
    registeredEmailHint: emailHint
  };
}

export function usePWAInstall(user?: SmartInstallUserContext | null): AppDownloadState {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(() =>
    typeof window !== 'undefined' ? (window as any).deferredPWAInstallPrompt || null : null
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return detectInstalledShell() || localStorage.getItem(INSTALLED_STORAGE_KEY) === 'true';
  });
  const [hasSeenOnce, setHasSeenOnce] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      localStorage.getItem(INSTALL_SEEN_ONCE_KEY) === 'true' ||
      localStorage.getItem(INSTALLED_STORAGE_KEY) === 'true' ||
      detectInstalledShell()
    );
  });
  const [installedPackage, setInstalledPackage] = useState<AppInstallPackageSpec>(
    () => getInstalledPackageSummary().pkg
  );
  const [realCapacity, setRealCapacity] = useState<RealAppCapacityTelemetry>(
    () => getRealAppCapacity()
  );
  const [accountMeta, setAccountMeta] = useState(() => inspectRegisteredAccounts(user));

  const recommendedPackage = PACKAGE_BY_ID[detectRecommendedPackageId()] || APP_INSTALL_PACKAGES[0];

  const isIOS =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as any).MSStream;

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const platformFamily = detectPlatformFamily();
  const platformLabel = `${recommendedPackage.shortLabel} · ${recommendedPackage.sizeLabel}`;

  useEffect(() => {
    setAccountMeta(inspectRegisteredAccounts(user));
  }, [user?.id, user?.email, user?.role, user?.isGuest]);

  useEffect(() => {
    let mounted = true;

    const evaluateInstallStatus = async () => {
      if (detectInstalledShell()) {
        persistInstalledPackageState(recommendedPackage);
        writeInstallMarkerToIdb(true, recommendedPackage.id);
        if (mounted) {
          setIsInstalled(true);
          setHasSeenOnce(true);
          setInstalledPackage(getInstalledPackageSummary().pkg);
        }
        return;
      }

      const idbInstalled = await readInstallMarkerFromIdb();
      if (idbInstalled && mounted) {
        persistInstalledPackageState(recommendedPackage);
        setIsInstalled(true);
        setHasSeenOnce(true);
        setInstalledPackage(getInstalledPackageSummary().pkg);
      }

      try {
        const getRelated = (navigator as any).getInstalledRelatedApps;
        if (typeof getRelated === 'function') {
          const apps = await getRelated.call(navigator);
          if (Array.isArray(apps) && apps.length > 0) {
            persistInstalledPackageState(recommendedPackage);
            writeInstallMarkerToIdb(true, recommendedPackage.id);
            if (mounted) {
              setIsInstalled(true);
              setHasSeenOnce(true);
              setInstalledPackage(getInstalledPackageSummary().pkg);
            }
          }
        }
      } catch {
        // unsupported context
      }
    };

    void evaluateInstallStatus();
    void syncLiveAppCapacityFromServer().then((cap) => {
      if (mounted) {
        setRealCapacity(cap);
        setInstalledPackage(getInstalledPackageSummary().pkg);
      }
    });

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).deferredPWAInstallPrompt = e;
      if (mounted) {
        setDeferredPrompt(e);
      }
    };

    const onAppInstalled = () => {
      persistInstalledPackageState(recommendedPackage);
      writeInstallMarkerToIdb(true, recommendedPackage.id);
      (window as any).deferredPWAInstallPrompt = null;
      if (mounted) {
        setIsInstalled(true);
        setHasSeenOnce(true);
        setDeferredPrompt(null);
        setInstalledPackage(getInstalledPackageSummary().pkg);
      }
    };

    const onInstallMetaUpdated = () => {
      if (mounted) {
        const summary = getInstalledPackageSummary();
        setIsInstalled(summary.isInstalled);
        setInstalledPackage(summary.pkg);
        setRealCapacity(summary.capacity);
        setAccountMeta(inspectRegisteredAccounts(user));
      }
    };

    const onAuthOrStorageUpdated = () => {
      if (mounted) {
        setAccountMeta(inspectRegisteredAccounts(user));
        const summary = getInstalledPackageSummary();
        if (summary.isInstalled) setIsInstalled(true);
      }
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    window.addEventListener('doctorian-install-updated', onInstallMetaUpdated);
    window.addEventListener('doctorian-auth-updated', onAuthOrStorageUpdated);
    window.addEventListener('storage', onAuthOrStorageUpdated);

    return () => {
      mounted = false;
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.removeEventListener('doctorian-install-updated', onInstallMetaUpdated);
      window.removeEventListener('doctorian-auth-updated', onAuthOrStorageUpdated);
      window.removeEventListener('storage', onAuthOrStorageUpdated);
    };
  }, [recommendedPackage, user]);

  const markSeenOnce = useCallback((hideImmediately = false) => {
    try {
      localStorage.setItem(INSTALL_SEEN_ONCE_KEY, 'true');
    } catch {}
    if (hideImmediately) {
      setHasSeenOnce(true);
    }
  }, []);

  const markInstalled = useCallback((pkg?: AppInstallPackageSpec) => {
    const targetPkg = pkg || recommendedPackage;
    persistInstalledPackageState(targetPkg);
    writeInstallMarkerToIdb(true, targetPkg.id);
    setInstalledPackage(targetPkg);
    setIsInstalled(true);
    setHasSeenOnce(true);
  }, [recommendedPackage]);

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'manual_guide'> => {
    const promptObj = deferredPrompt || (typeof window !== 'undefined' ? (window as any).deferredPWAInstallPrompt : null);
    if (promptObj && !isInIframe) {
      try {
        await promptObj.prompt();
        const choice = await promptObj.userChoice;
        if (choice?.outcome === 'accepted') {
          markInstalled(recommendedPackage);
          setDeferredPrompt(null);
          (window as any).deferredPWAInstallPrompt = null;
          return 'accepted';
        }
        markSeenOnce(true);
        return 'dismissed';
      } catch {
        return 'manual_guide';
      }
    }
    return 'manual_guide';
  }, [deferredPrompt, isInIframe, markInstalled, markSeenOnce, recommendedPackage]);

  const smartStatus: SmartInstallAccountStatus =
    isInstalled && accountMeta.isAccountRegistered
      ? 'installed_and_registered'
      : isInstalled
      ? 'installed_guest'
      : accountMeta.isAccountRegistered
      ? 'registered_not_installed'
      : 'uninstalled_guest';

  return {
    isInstalled,
    isAccountRegistered: accountMeta.isAccountRegistered,
    registeredAccountCount: accountMeta.registeredAccountCount,
    registeredEmailHint: accountMeta.registeredEmailHint,
    smartStatus,
    hasSeenOnce,
    canPromptNatively: Boolean(deferredPrompt && !isInIframe),
    isIOS,
    isInIframe,
    platformFamily,
    platformLabel,
    recommendedPackage,
    installedPackage,
    realCapacity,
    markInstalled,
    markSeenOnce,
    triggerInstall
  };
}
