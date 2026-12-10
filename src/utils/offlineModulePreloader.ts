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
  () => import('../components/OfflinePackageManagerModal')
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
  () => import('../components/BiomaticSandbox'),
  () => import('../components/BioSimulation'),
  () => import('../components/CognisHub'),
  () => import('../components/GenomicLongevityCore'),
  () => import('../components/NeuralTrainingHub'),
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

let activePrefetchPromise: Promise<number> | null = null;

function yieldToIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as any).requestIdleCallback(() => resolve(), { timeout: 350 });
    } else {
      setTimeout(resolve, 60);
    }
  });
}

const FAST_BOOT_LOADERS: ModuleLoader[] = [
  () => import('../components/Dashboard'),
  () => import('../components/MedicalAI'),
  () => import('../components/AppServerNetwork'),
  () => import('../components/AppSettingsPage'),
  () => import('../components/UgandaPatientTriage'),
];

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
    const batchSize = options?.quickBoot ? 2 : 4;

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
      options?.onProgress?.(loaded, total);
      await yieldToIdle();
    }

    if (loaded >= CORE_MENU_LOADERS.length) {
      try {
        localStorage.setItem('doctorian_offline_modules_warmed', 'true');
        localStorage.setItem('doctorian_offline_modules_count', String(loaded));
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
