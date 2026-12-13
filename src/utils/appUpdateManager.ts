import { useState, useEffect, useCallback, useRef } from 'react';

export const CURRENT_CLIENT_VERSION = '3.5.0';
export const CLIENT_BUILD_TIMESTAMP = Date.now();

export interface AppVersionPayload {
  version: string;
  buildHash: string;
  builtAt: number;
  environment: string;
  host?: string;
  uptime?: number;
  serverTime: number;
}

export interface AppUpdateState {
  hasUpdate: boolean;
  checking: boolean;
  lastChecked: number | null;
  serverVersion: string | null;
  currentVersion: string;
  isOnline: boolean;
  updateDetails?: string | null;
  checkForUpdate: () => Promise<boolean>;
  applyUpdate: () => void;
  dismissUpdate: () => void;
}

let globalUpdateFound = false;
let globalWaitingWorker: ServiceWorker | null = null;
const listeners = new Set<(state: boolean) => void>();

function notifyListeners(hasUpdate: boolean) {
  globalUpdateFound = hasUpdate;
  listeners.forEach((fn) => {
    try {
      fn(hasUpdate);
    } catch {
      // ignore
    }
  });
}

/**
 * Initializes service worker lifecycle hooks for live hot-swapping and update notifications.
 */
export function initServiceWorkerUpdateMonitor() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  navigator.serviceWorker.getRegistration().then((reg) => {
    if (!reg) return;

    if (reg.waiting) {
      globalWaitingWorker = reg.waiting;
      notifyListeners(true);
    }

    reg.addEventListener('updatefound', () => {
      const newWorker = reg.installing;
      if (!newWorker) return;

      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          globalWaitingWorker = newWorker;
          notifyListeners(true);
        }
      });
    });
  }).catch(() => {
    // ignore SW registration lookup errors
  });

  // Listen for controller changes (when new SW takes over, reload to apply)
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!refreshing) {
      refreshing = true;
      window.location.reload();
    }
  });
}

// Auto-initialize on module import in browser
if (typeof window !== 'undefined') {
  initServiceWorkerUpdateMonitor();
}

/**
 * Proactively checks for app updates from the current host or multi-hosted mirrors.
 */
export async function checkServerForUpdate(): Promise<{ hasUpdate: boolean; serverVersion?: string }> {
  if (typeof window === 'undefined') return { hasUpdate: false };

  // 1. First check Service Worker registration for waiting workers
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        // Proactively ask SW to check for byte diffs on hosted server
        await reg.update().catch(() => {});
        if (reg.waiting) {
          globalWaitingWorker = reg.waiting;
          notifyListeners(true);
          return { hasUpdate: true, serverVersion: CURRENT_CLIENT_VERSION };
        }
      }
    }
  } catch {
    // ignore SW lookup error
  }

  // 2. Query /api/app-version with cache-busting timestamp
  try {
    const res = await fetch(`/api/app-version?_t=${Date.now()}`, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache'
      }
    });

    if (res.ok) {
      const data = (await res.json()) as AppVersionPayload;
      if (data && data.version) {
        // Compare version strings or build hashes
        const versionMismatch = data.version !== CURRENT_CLIENT_VERSION;
        const storedHash = sessionStorage.getItem('doctorian_live_build_hash');
        
        if (!storedHash && data.buildHash) {
          sessionStorage.setItem('doctorian_live_build_hash', data.buildHash);
        } else if (storedHash && data.buildHash && storedHash !== data.buildHash) {
          notifyListeners(true);
          return { hasUpdate: true, serverVersion: data.version };
        }

        if (versionMismatch) {
          notifyListeners(true);
          return { hasUpdate: true, serverVersion: data.version };
        }
      }
    }
  } catch {
    // Server query failed (e.g. offline or network blip), fallback quietly
  }

  return { hasUpdate: globalUpdateFound, serverVersion: CURRENT_CLIENT_VERSION };
}

/**
 * Applies the available update instantly:
 * - Signals the waiting service worker to skipWaiting
 * - Flushes runtime cache if necessary
 * - Reloads the page with fresh scripts and styles
 */
export function applyAppUpdate() {
  if (typeof window === 'undefined') return;

  if (globalWaitingWorker) {
    globalWaitingWorker.postMessage({ type: 'SKIP_WAITING' });
  }

  // Fallback direct reload with cache-bust in case SW took over or is absent
  window.setTimeout(() => {
    try {
      window.location.reload();
    } catch {
      window.location.href = window.location.href;
    }
  }, 180);
}

/**
 * React hook to manage live update detection and UI notification states.
 */
export function useAppUpdate(): AppUpdateState {
  const [hasUpdate, setHasUpdate] = useState<boolean>(globalUpdateFound);
  const [checking, setChecking] = useState<boolean>(false);
  const [lastChecked, setLastChecked] = useState<number | null>(null);
  const [serverVersion, setServerVersion] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [dismissed, setDismissed] = useState<boolean>(false);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const handleUpdate = (updated: boolean) => {
      if (mountedRef.current && !dismissed) {
        setHasUpdate(updated);
      }
    };

    listeners.add(handleUpdate);

    const onOnline = () => {
      setIsOnline(true);
      checkServerForUpdate();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    // Initial check on mount after short idle delay
    const initialTimer = window.setTimeout(() => {
      checkServerForUpdate().then((res) => {
        if (mountedRef.current) {
          setLastChecked(Date.now());
          if (res.serverVersion) setServerVersion(res.serverVersion);
        }
      });
    }, 4000);

    // Periodic polling every 3.5 minutes (smart, passive, low overhead)
    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        checkServerForUpdate().then((res) => {
          if (mountedRef.current) {
            setLastChecked(Date.now());
            if (res.serverVersion) setServerVersion(res.serverVersion);
          }
        });
      }
    }, 3.5 * 60 * 1000);

    // Window focus trigger
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        checkServerForUpdate().then((res) => {
          if (mountedRef.current) {
            setLastChecked(Date.now());
            if (res.serverVersion) setServerVersion(res.serverVersion);
          }
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      mountedRef.current = false;
      listeners.delete(handleUpdate);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearTimeout(initialTimer);
      window.clearInterval(pollInterval);
    };
  }, [dismissed]);

  const checkForUpdate = useCallback(async (): Promise<boolean> => {
    setChecking(true);
    try {
      const res = await checkServerForUpdate();
      setLastChecked(Date.now());
      if (res.serverVersion) setServerVersion(res.serverVersion);
      if (res.hasUpdate && !dismissed) {
        setHasUpdate(true);
        return true;
      }
      return false;
    } finally {
      setChecking(false);
    }
  }, [dismissed]);

  const applyUpdate = useCallback(() => {
    applyAppUpdate();
  }, []);

  const dismissUpdate = useCallback(() => {
    setDismissed(true);
    setHasUpdate(false);
  }, []);

  return {
    hasUpdate: hasUpdate && !dismissed,
    checking,
    lastChecked,
    serverVersion,
    currentVersion: CURRENT_CLIENT_VERSION,
    isOnline,
    checkForUpdate,
    applyUpdate,
    dismissUpdate
  };
}
