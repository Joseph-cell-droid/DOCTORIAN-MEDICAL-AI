import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Download,
  Smartphone,
  Monitor,
  Tablet,
  CheckCircle2,
  UserCheck,
  X
} from 'lucide-react';
import { usePWAInstall, type SmartInstallUserContext } from '../hooks/usePWAInstall';

interface SmartInstallButtonProps {
  onOpenFullModal?: () => void;
  onOpenAuth?: () => void;
  onInstalledToast?: (msg: string) => void;
  user?: SmartInstallUserContext | null;
  variant?: 'compact' | 'floating';
  hidden?: boolean;
}

export const SmartInstallButton: React.FC<SmartInstallButtonProps> = ({
  onOpenFullModal,
  onOpenAuth,
  user,
  variant = 'floating',
  hidden = false
}) => {
  const {
    isInstalled,
    isAccountRegistered,
    registeredEmailHint,
    smartStatus,
    hasSeenOnce,
    platformFamily,
    recommendedPackage,
    installedPackage,
    markSeenOnce
  } = usePWAInstall(user);

  const [isDismissed, setIsDismissed] = useState<boolean>(false);

  if (hidden) return null;

  const PlatformIcon =
    platformFamily === 'windows' || platformFamily === 'desktop'
      ? Monitor
      : platformFamily === 'tablet'
      ? Tablet
      : Smartphone;

  // Compact smart button designed cleanly for the refined top bar
  if (variant === 'compact') {
    if (smartStatus === 'installed_and_registered') {
      return (
        <button
          type="button"
          onClick={() => onOpenFullModal?.()}
          title={`App Installed (${installedPackage.shortLabel}) · Registered as ${registeredEmailHint || 'Verified Account'}`}
          aria-label="App Installed and Account Registered"
          className="h-8 w-8 sm:h-9 sm:w-auto sm:px-3 rounded-xl bg-emerald-500/10 dark:bg-emerald-400/12 hover:bg-emerald-500/18 dark:hover:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/20 dark:ring-emerald-400/25 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
        >
          <CheckCircle2 size={15} strokeWidth={1.85} className="shrink-0" />
          <span className="hidden xl:inline whitespace-nowrap">Installed</span>
        </button>
      );
    }

    if (smartStatus === 'installed_guest') {
      return (
        <button
          type="button"
          onClick={() => onOpenFullModal?.()}
          title={`App Installed (${installedPackage.shortLabel}) · Offline Package Active`}
          aria-label="App Installed (Offline Active)"
          className="h-8 w-8 sm:h-9 sm:w-auto sm:px-3 rounded-xl bg-emerald-500/10 dark:bg-emerald-400/12 hover:bg-emerald-500/18 dark:hover:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/20 dark:ring-emerald-400/25 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
        >
          <CheckCircle2 size={15} strokeWidth={1.85} className="shrink-0" />
          <span className="hidden xl:inline whitespace-nowrap">Installed</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => {
          markSeenOnce(true);
          onOpenFullModal?.();
        }}
        title={
          isAccountRegistered
            ? `Account Registered (${registeredEmailHint || 'Verified'}) · Install Offline App (${recommendedPackage.sizeLabel})`
            : `Install Offline App (${recommendedPackage.shortLabel} · ${recommendedPackage.sizeLabel})`
        }
        aria-label={`Install Doctorian App (${recommendedPackage.sizeLabel})`}
        className="h-8 w-8 sm:h-9 sm:w-auto sm:px-3.5 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-[0_1px_2px_rgba(15,23,42,0.18),0_4px_12px_rgba(15,23,42,0.12)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_4px_14px_rgba(255,255,255,0.08)] active:scale-[0.98] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 dark:focus-visible:ring-cyan-400/50"
      >
        <Download size={14} strokeWidth={2} className="shrink-0" />
        <span className="hidden sm:inline whitespace-nowrap">Install</span>
      </button>
    );
  }

  // Compact floating pill on pre-auth splash page only; automatically disappears once installed+registered or dismissed
  if (smartStatus === 'installed_and_registered' || isInstalled || hasSeenOnce || isDismissed) {
    return null;
  }

  const handleOpenInstaller = () => {
    markSeenOnce(true);
    setIsDismissed(true);
    onOpenFullModal?.();
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    markSeenOnce(true);
    setIsDismissed(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92, y: 10 }}
      transition={{ duration: 0.18 }}
      className="fixed right-3 sm:right-5 bottom-4 z-40 flex items-center gap-1"
      aria-label="Install Doctorian App"
    >
      <button
        type="button"
        onClick={handleOpenInstaller}
        title={
          isAccountRegistered
            ? `Registered (${registeredEmailHint}) · Install ${recommendedPackage.shortLabel} (${recommendedPackage.sizeLabel})`
            : `Install Doctorian (${recommendedPackage.shortLabel} · ${recommendedPackage.sizeLabel})`
        }
        aria-label={`Install Doctorian (${recommendedPackage.shortLabel})`}
        className="h-9 px-3 rounded-xl bg-slate-900 dark:bg-cyan-400 text-white dark:text-slate-950 border border-slate-700/60 dark:border-cyan-300 shadow-lg flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform whitespace-nowrap shrink-0 text-xs font-bold"
      >
        <PlatformIcon className="w-3.5 h-3.5 shrink-0" />
        <span>{isAccountRegistered ? 'Get App' : 'Install'}</span>
        <span className="text-[10px] font-mono tabular-nums opacity-80 hidden sm:inline">
          {recommendedPackage.sizeLabel}
        </span>
        <Download className="w-3 h-3 shrink-0" />
      </button>

      <button
        type="button"
        onClick={handleDismiss}
        title="Dismiss install button"
        aria-label="Dismiss install button"
        className="w-8 h-9 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shadow-md cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
};
