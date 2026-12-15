type ModuleLoader = () => Promise<unknown>;

const CORE_MENU_LOADERS: ModuleLoader[] = [
  () => import('../components/Dashboard'),
  () => import('../components/MedicalAI'),
  () => import('../components/UgandaPatientTriage'),
  () => import('../components/MedicationTracker'),
  () => import('../components/VitalityMatrix'),
  () => import('../components/AppointmentsView'),
  () => import('../components/AppMedics'),
  () => import('../components/EPharmacyAndMedics'),
  () => import('../components/DiagnosticLab'),
  () => import('../components/HealthRecords'),
  () => import('../components/HealthProgressTracker'),
  () => import('../components/EmergencyRegistry'),
  () => import('../components/EmergencySmsChat'),
  () => import('../components/DoctorianVoiceCallModal'),
  () => import('../components/DoctorianVideoConsultationModal'),
  () => import('../components/AppSettingsPage'),
  () => import('../components/ProfileSettings'),
  () => import('../components/DoctorianSmartWatchOS'),
  () => import('../components/PatientsDashboard'),
  () => import('../components/DoctorsDashboard'),
  () => import('../components/ModernAuthPage'),
  () => import('../components/MobileBottomNav'),
  () => import('../components/DownloadAppModal'),
  () => import('../components/NextGenTechSuiteModal'),
  () => import('../components/OfflinePackageManagerModal'),
  () => import('../components/NeuralTrainingHub')
];

const SECONDARY_MODULE_LOADERS: ModuleLoader[] = [
  () => import('../components/Features'),
  () => import('../components/About'),
  () => import('../components/LearnMore'),
  () => import('../components/WorkoutTracker'),
  () => import('../components/BMICalculator'),
  () => import('../components/Tasks'),
  () => import('../components/AmbientClinicalScribe'),
  () => import('../components/TelehealthScribeHub'),
  () => import('../components/ClinicalReportExporter'),
  () => import('../components/SpecialistFinder'),
  () => import('../components/Billing'),
  () => import('../components/AppServerNetwork'),
  () => import('../components/GsmSmsGateway'),
  () => import('../components/DeveloperPortal'),
  () => import('../components/BioSecurity'),
  () => import('../components/ResearchEngine'),
  () => import('../components/BioSimulation'),
  () => import('../components/GenomicLongevityCore'),
  () => import('../components/MedicalIllustrator'),
  () => import('../components/ImageGenerator'),
  () => import('../components/SystemsHubViews'),
  () => import('../components/WindowsSystemsHubModal'),
  () => import('../components/AndroidAppButtons'),
  () => import('../components/LocalBackupModal'),
  () => import('../components/StorageVaultModal'),
  () => import('../components/ThemeSchedulerModal'),
  () => import('../components/TargetedDoseAlarmModal'),
  () => import('../components/AppOperationsSettingsModal'),
  () => import('../components/PageTutorialModal'),
  () => import('../components/DoctorianProfileModal'),
  () => import('../components/AuthModal'),
  () => import('../components/AdminInfoModal'),
  () => import('../components/AdminDashboard'),
  () => import('../components/AdminOnboardingPortal'),
  () => import('../components/AccessRestriction'),
  () => import('../components/PatientProfileViewer'),
  () => import('../components/AuditTrailModal'),
  () => import('../components/HealthTipModal'),
  () => import('../components/TerminalSecureGate'),
  () => import('../components/MarianConsole'),
  () => import('../components/SubscriptionModal'),
  () => import('../components/DoctorVerificationModal')
];

export const TOTAL_OFFLINE_FEATURE_MODULES = CORE_MENU_LOADERS.length + SECONDARY_MODULE_LOADERS.length;

export interface OfflineReadinessSnapshot {
  warmed: boolean;
  loadedModules: number;
  totalModules: number;
  percent: number;
  syncedAt: string | null;
}

export function getOfflineReadinessSnapshot(): OfflineReadinessSnapshot {
  const total = TOTAL_OFFLINE_FEATURE_MODULES;
  if (typeof window === 'undefined') {
    return { warmed: false, loadedModules: 0, totalModules: total, percent: 0, syncedAt: null };
  }
  try {
    const count = Math.min(total, Number(localStorage.getItem('doctorian_offline_modules_count') || 0));
    const warmed = localStorage.getItem('doctorian_offline_modules_warmed') === 'true' || count >= total;
    const syncedAt = localStorage.getItem('doctorian_offline_synced_at') || localStorage.getItem('doctorian_offline_last_synced_at');
    return {
      warmed,
      loadedModules: count,
      totalModules: total,
      percent: total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 100,
      syncedAt
    };
  } catch {
    return { warmed: false, loadedModules: 0, totalModules: total, percent: 0, syncedAt: null };
  }
}

let activePrefetchPromise: Promise<number> | null = null;
let loadedModulesRunningTotal = 0;

function yieldToIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as any).requestIdleCallback(() => resolve(), { timeout: 300 });
    } else {
      setTimeout(resolve, 45);
    }
  });
}

const FAST_BOOT_LOADERS: ModuleLoader[] = [
  () => import('../components/Dashboard'),
  () => import('../components/MedicalAI'),
  () => import('../components/AppServerNetwork'),
  () => import('../components/AppSettingsPage'),
  () => import('../components/UgandaPatientTriage'),
  () => import('../components/NeuralTrainingHub'),
  () => import('../components/ResearchEngine')
];

async function warmServiceWorkerResourceCache(): Promise<void> {
  if (typeof window === 'undefined' || !navigator.onLine) return;
  try {
    const urlSet = new Set<string>([
      '/',
      '/manifest.webmanifest',
      '/api/guidelines',
      '/api/dashboard/live-summary',
      '/api/hospitals',
      '/api/billing/plans',
      '/api/offline-assets',
      '/api/ai/status'
    ]);

    try {
      const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      for (const entry of entries) {
        if (!entry?.name) continue;
        try {
          const parsed = new URL(entry.name, window.location.origin);
          if (parsed.origin === window.location.origin && !parsed.pathname.startsWith('/src/') && !parsed.pathname.startsWith('/@')) {
            urlSet.add(parsed.pathname + parsed.search);
          }
        } catch {
          // ignore malformed entry URL
        }
      }
    } catch {
      // ignore Performance API unsupported
    }

    try {
      const manifestRes = await fetch('/api/offline-assets', { cache: 'no-store' });
      if (manifestRes.ok) {
        const data = await manifestRes.json();
        [
          ...(Array.isArray(data?.shell) ? data.shell : []),
          ...(Array.isArray(data?.media) ? data.media : []),
          ...(Array.isArray(data?.assets) ? data.assets : []),
          ...(Array.isArray(data?.apis) ? data.apis : [])
        ].forEach((u) => {
          if (typeof u === 'string' && u.startsWith('/')) urlSet.add(u);
        });
      }
    } catch {
      // continue with static shell urls
    }

    const urls = Array.from(urlSet);
    if ('serviceWorker' in navigator) {
      const controller = navigator.serviceWorker.controller || (await navigator.serviceWorker.ready).active;
      controller?.postMessage({ type: 'PRECACHE_URLS', urls });
    }
  } catch {
    // non-fatal offline warm step
  }
}

export async function prefetchAllAppModules(options?: {
  includeSecondary?: boolean;
  quickBoot?: boolean;
  onProgress?: (loadedCount: number, totalCount: number) => void;
}): Promise<number> {
  if (typeof window === 'undefined') return 0;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  if (localStorage.getItem('medical_forced_offline') === 'true') return 0;

  if (activePrefetchPromise && !options?.onProgress && !options?.includeSecondary) {
    return activePrefetchPromise;
  }

  const run = async () => {
    const queue = options?.quickBoot
      ? FAST_BOOT_LOADERS
      : options?.includeSecondary === false
      ? CORE_MENU_LOADERS
      : [...CORE_MENU_LOADERS, ...SECONDARY_MODULE_LOADERS];

    const total = queue.length;
    let loaded = 0;
    const batchSize = options?.quickBoot ? 3 : 5;

    for (let i = 0; i < total; i += batchSize) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) break;
      const batch = queue.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (loader) => {
          try {
            await loader();
            loaded += 1;
          } catch {
            // Keep preloading remaining menu modules cleanly
          }
        })
      );
      loadedModulesRunningTotal = Math.max(loadedModulesRunningTotal, loaded);
      options?.onProgress?.(loaded, total);
      try {
        localStorage.setItem('doctorian_offline_modules_count', String(loadedModulesRunningTotal));
        window.dispatchEvent(
          new CustomEvent('doctorian-offline-readiness-changed', {
            detail: { loaded, total }
          })
        );
      } catch {
        // ignore storage restrictions
      }
      await yieldToIdle();
    }

    if (!options?.quickBoot) {
      await warmServiceWorkerResourceCache();
    }

    if (loaded >= CORE_MENU_LOADERS.length) {
      try {
        localStorage.setItem('doctorian_offline_modules_warmed', 'true');
        localStorage.setItem('doctorian_offline_modules_count', String(Math.max(loaded, loadedModulesRunningTotal)));
        localStorage.setItem('doctorian_offline_synced_at', new Date().toISOString());
        window.dispatchEvent(
          new CustomEvent('doctorian-offline-readiness-changed', {
            detail: { loaded, total, warmed: true }
          })
        );
      } catch {
        // ignore storage quota limits
      }
    }

    return loaded;
  };

  const promise = run();
  if (!options?.quickBoot) {
    activePrefetchPromise = promise;
  }
  return promise;
}
