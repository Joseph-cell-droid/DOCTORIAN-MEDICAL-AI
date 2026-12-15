import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Home,
  Folder,
  User as UserIcon,
  Sparkles,
  Bot,
  Monitor,
  Pill,
  Activity,
  Calendar,
  FlaskConical,
  ShieldCheck,
  X,
  Search,
  Layers,
  HardDrive,
  LayoutGrid,
  Mic,
  MessageSquare,
  PhoneCall,
  Bell,
  ChevronLeft,
  ChevronRight,
  Globe,
  Sun,
  Moon,
  LogOut,
  LogIn,
  Download,
  Compass,
  Languages
} from 'lucide-react';
import { AndroidAppButtons, CLINICAL_MODULES_REGISTRY } from './AndroidAppButtons';
import { useAppLanguage, SUPPORTED_LANGUAGES, normalizeLanguageCode, setAppLanguage } from '../utils/translations';
import { getInstalledPackageSummary } from '../utils/offlinePackageBuilder';
import type { User } from '../api';

interface MobileBottomNavProps {
  currentView: string;
  onNavigate: (view: string) => void;
  onOpenMenu?: () => void;
  user?: User | null;
  unreadAlertsCount?: number;
  canGoPrev?: boolean;
  canGoNext?: boolean;
  onGoPrev?: () => void;
  onGoNext?: () => void;
  onOpenSearch?: () => void;
  onOpenVoiceCall?: () => void;
  onOpenVault?: () => void;
  onOpenAlerts?: () => void;
  onOpenProfileModal?: () => void;
  onOpenInstallModal?: () => void;
  onOpenAuth?: () => void;
  onLogout?: () => void;
  isDarkMode?: boolean;
  onToggleTheme?: () => void;
  currentLanguage?: string;
  onChangeLanguage?: (lang: string) => void;
}

export interface PageItem {
  id: string;
  label: string;
  subtitle: string;
  category: 'core' | 'diag' | 'specialized';
  icon: React.ReactNode;
  badge?: string;
  badgeColor?: string;
}

export const ALL_APP_PAGES: PageItem[] = [
  {
    id: 'home',
    label: 'Clinical Dashboard',
    subtitle: 'Overview of your health',
    category: 'core',
    icon: <Home size={20} className="text-blue-600" />,
  },
  {
    id: 'ai_nexus',
    label: 'AI Consultation',
    subtitle: 'Chat with AI doctor',
    category: 'core',
    icon: <Bot size={20} className="text-purple-600" />,
    badge: 'AI',
  },
  {
    id: 'training',
    label: 'African Languages AI',
    subtitle: 'Sunbird AI translator, STT & speech',
    category: 'core',
    icon: <Languages size={20} className="text-orange-500" />,
    badge: 'UG',
  },
  {
    id: 'server_network',
    label: 'Chat',
    subtitle: 'Online & offline chats + SMS',
    category: 'core',
    icon: <MessageSquare size={20} className="text-emerald-600" />,
    badge: 'CHAT',
  },
  {
    id: 'symptoms',
    label: 'Symptom Triage',
    subtitle: 'Analyze your symptoms',
    category: 'core',
    icon: <Sparkles size={20} className="text-emerald-500" />,
  },
  {
    id: 'monitor',
    label: 'Bio-Telemetry Monitor',
    subtitle: 'Real-time health tracking',
    category: 'core',
    icon: <Monitor size={20} className="text-amber-500" />,
  },
  {
    id: 'meds',
    label: 'Medication & Prescriptions',
    subtitle: 'Prescription studio & adherence',
    category: 'core',
    icon: <Pill size={20} className="text-blue-600" />,
  },
  {
    id: 'vitality',
    label: 'Vitality Matrix',
    subtitle: 'Track your wellness score',
    category: 'core',
    icon: <Activity size={20} className="text-rose-500" />,
  },
  {
    id: 'clinical_roadmap',
    label: 'Appointments & Visits',
    subtitle: 'Manage your schedule',
    category: 'core',
    icon: <Calendar size={20} className="text-sky-500" />,
  },
  {
    id: 'storage_vault',
    label: '1GB Cloud Storage',
    subtitle: 'Encrypted files & records',
    category: 'core',
    icon: <HardDrive size={20} className="text-indigo-600" />,
  },
  {
    id: 'app_medics',
    label: 'App Medics (Uganda)',
    subtitle: 'E-pharmacy & deliveries',
    category: 'core',
    icon: <Pill size={20} className="text-emerald-500" />,
  },
  {
    id: 'ambient_scribe',
    label: 'Ambient SOAP Scribe',
    subtitle: 'Multilingual speech-to-SOAP notes',
    category: 'diag',
    icon: <Mic size={20} className="text-blue-600" />,
  },
  {
    id: 'diagnostic_lab',
    label: 'Laboratory Analyser',
    subtitle: 'Advanced lab analysis',
    category: 'diag',
    icon: <FlaskConical size={20} className="text-purple-600" />,
  },
  {
    id: 'records',
    label: 'Medical Records',
    subtitle: 'Patient charts & clinical notes',
    category: 'diag',
    icon: <Folder size={20} className="text-blue-600" />,
  },
  {
    id: 'health_trace',
    label: 'Genomic Matrix',
    subtitle: 'DNA and longevity markers',
    category: 'diag',
    icon: <Activity size={20} className="text-teal-600" />,
  },
  {
    id: 'biomatic',
    label: 'Search Hub',
    subtitle: 'Research & medical search',
    category: 'diag',
    icon: <Compass size={20} className="text-blue-600" />,
  },
  {
    id: 'profile',
    label: 'Profile & Settings',
    subtitle: 'Account & biometric parameters',
    category: 'specialized',
    icon: <UserIcon size={20} className="text-blue-600" />,
  },
  {
    id: 'features',
    label: 'Clinical Station Hub',
    subtitle: 'Telemetry alarm and simulator',
    category: 'specialized',
    icon: <Layers size={20} className="text-cyan-600" />,
  },
  {
    id: 'admin',
    label: 'Hospital Administration',
    subtitle: 'Registry and triage management',
    category: 'specialized',
    icon: <ShieldCheck size={20} className="text-slate-600" />,
  },
];

export function isAndroidOrTabletDevice(): boolean {
  return typeof window !== 'undefined';
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentView,
  onNavigate,
  user,
  unreadAlertsCount = 0,
  canGoPrev = false,
  canGoNext = false,
  onGoPrev,
  onGoNext,
  onOpenSearch,
  onOpenVoiceCall,
  onOpenVault,
  onOpenAlerts,
  onOpenProfileModal,
  onOpenInstallModal,
  onOpenAuth,
  onLogout,
  isDarkMode = true,
  onToggleTheme,
  currentLanguage = 'English',
  onChangeLanguage,
}) => {
  const [, , t] = useAppLanguage();
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [appCardMode, setAppCardMode] = useState<'grid' | 'detailed'>('grid');
  const [drawerCategory, setDrawerCategory] = useState<'all' | 'triage' | 'telemetry' | 'diagnostics' | 'records'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const installedSummary = useMemo(() => getInstalledPackageSummary(), [isSwitcherOpen]);

  useEffect(() => {
    const openAppsCard = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.mode === 'detailed' || detail?.mode === 'grid') {
        setAppCardMode(detail.mode);
      }
      setIsSwitcherOpen(true);
    };
    const closeAppsCard = () => setIsSwitcherOpen(false);
    window.addEventListener('doctorian-open-apps-card', openAppsCard);
    window.addEventListener('doctorian-close-apps-card', closeAppsCard);
    return () => {
      window.removeEventListener('doctorian-open-apps-card', openAppsCard);
      window.removeEventListener('doctorian-close-apps-card', closeAppsCard);
    };
  }, []);

  if (typeof window === 'undefined' || currentView === 'ai_nexus') {
    return null;
  }

  const isHomeActive = currentView === 'home';
  const isAiActive = currentView === 'ai_nexus' || currentView === 'symptoms';
  const isSmsActive = currentView === 'server_network' || currentView === 'gsm_sms_gateway';
  const isAccountActive = currentView === 'profile' || currentView === 'settings' || currentView === 'billing' || currentView === 'admin';

  const closeSheetAndRun = (fn?: () => void) => {
    setIsSwitcherOpen(false);
    setSearchQuery('');
    fn?.();
  };

  const filteredModules = CLINICAL_MODULES_REGISTRY.filter((btn) => {
    if (drawerCategory !== 'all' && btn.category !== drawerCategory) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      btn.label.toLowerCase().includes(q) ||
      t(btn.label).toLowerCase().includes(q) ||
      btn.subtitle.toLowerCase().includes(q) ||
      btn.categoryLabel.toLowerCase().includes(q)
    );
  });

  return (
    <>
      {/* Expandable Modern App Menu Sheet */}
      <AnimatePresence>
        {isSwitcherOpen && (
          <motion.div
            key="switcher-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setIsSwitcherOpen(false);
              setSearchQuery('');
            }}
            className="fixed inset-0 z-[135] bg-slate-900/55 backdrop-blur-xs cursor-pointer"
          />
        )}
        {isSwitcherOpen && (
          <motion.div
            key="switcher-bottom-card"
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98, transition: { duration: 0.16 } }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom,0px))] sm:bottom-[84px] z-[138] pointer-events-none flex flex-col items-center justify-end px-2 sm:px-6"
          >
            <div className="pointer-events-auto w-full max-w-4xl mx-auto rounded-3xl bg-gradient-to-b from-white/98 via-slate-50/98 to-white/98 dark:from-[#162746]/98 dark:via-[#111e38]/98 dark:to-[#0c162b]/98 border border-slate-200/90 dark:border-cyan-400/30 p-4 sm:p-5 shadow-[0_20px_60px_rgba(15,23,42,0.22)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.65),0_0_35px_-5px_rgba(6,182,212,0.2)] max-h-[80dvh] flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 backdrop-blur-2xl">
              {/* Drag Affordance */}
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-cyan-500/40 mx-auto mb-3 shrink-0" />

              {/* Tier 1: Account Summary & Window Navigation Controls */}
              <div className="flex items-center justify-between gap-3 pb-3.5 mb-3.5 border-b border-slate-200/80 dark:border-slate-700/70 shrink-0">
                <button
                  type="button"
                  onClick={() => closeSheetAndRun(onOpenProfileModal)}
                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                    {user?.displayName ? user.displayName.slice(0, 2).toUpperCase() : 'DR'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-cyan-300 transition-colors">
                      {user?.displayName || 'Doctorian Member'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {user?.role || 'guest'} · {user?.smsCredits ?? 25} SMS credits
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {onGoPrev && (
                    <button
                      type="button"
                      disabled={!canGoPrev}
                      onClick={() => closeSheetAndRun(onGoPrev)}
                      className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center transition-colors ${
                        canGoPrev
                          ? 'bg-slate-100 dark:bg-[#223456] border-slate-200 dark:border-slate-600/70 text-slate-700 dark:text-slate-100 cursor-pointer hover:border-blue-400'
                          : 'bg-slate-50 dark:bg-[#162238] border-slate-200/60 dark:border-slate-700/40 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                      }`}
                      title="Previous Page"
                      aria-label="Previous Page"
                    >
                      <ChevronLeft size={16} />
                    </button>
                  )}
                  {onGoNext && (
                    <button
                      type="button"
                      disabled={!canGoNext}
                      onClick={() => closeSheetAndRun(onGoNext)}
                      className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center transition-colors ${
                        canGoNext
                          ? 'bg-slate-100 dark:bg-[#223456] border-slate-200 dark:border-slate-600/70 text-slate-700 dark:text-slate-100 cursor-pointer hover:border-blue-400'
                          : 'bg-slate-50 dark:bg-[#162238] border-slate-200/60 dark:border-slate-700/40 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                      }`}
                      title="Next Page"
                      aria-label="Next Page"
                    >
                      <ChevronRight size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsSwitcherOpen(false);
                      setSearchQuery('');
                    }}
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-[#223456] hover:bg-slate-200 dark:hover:bg-[#2b4068] border border-slate-200 dark:border-slate-600/70 text-slate-700 dark:text-slate-100 flex items-center justify-center cursor-pointer transition-colors"
                    aria-label={t('Close')}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Tier 2: Organized Quick Actions Strip + Single-Row Preferences Toolbar */}
              <div className="space-y-2.5 mb-3.5 shrink-0">
                <div className="grid grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => closeSheetAndRun(onOpenAlerts)}
                    className="relative min-h-[56px] px-1.5 py-2 rounded-2xl bg-slate-50 dark:bg-[#213252] hover:bg-blue-50 dark:hover:bg-[#293d63] border border-slate-200/80 dark:border-slate-700/70 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <Bell size={16} className={unreadAlertsCount > 0 ? 'text-rose-500' : 'text-blue-600 dark:text-cyan-300'} />
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap truncate max-w-full">
                      Alerts
                    </span>
                    {unreadAlertsCount > 0 && (
                      <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {unreadAlertsCount > 99 ? '99+' : unreadAlertsCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => closeSheetAndRun(onOpenVoiceCall)}
                    className="min-h-[56px] px-1.5 py-2 rounded-2xl bg-slate-50 dark:bg-[#213252] hover:bg-blue-50 dark:hover:bg-[#293d63] border border-slate-200/80 dark:border-slate-700/70 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <PhoneCall size={16} className="text-emerald-600 dark:text-emerald-400" />
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap truncate max-w-full">
                      Call / SMS
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => closeSheetAndRun(onOpenVault)}
                    className="min-h-[56px] px-1.5 py-2 rounded-2xl bg-slate-50 dark:bg-[#213252] hover:bg-blue-50 dark:hover:bg-[#293d63] border border-slate-200/80 dark:border-slate-700/70 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <HardDrive size={16} className="text-indigo-600 dark:text-indigo-300" />
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap truncate max-w-full">
                      1GB Vault
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => closeSheetAndRun(onOpenSearch)}
                    className="min-h-[56px] px-1.5 py-2 rounded-2xl bg-slate-50 dark:bg-[#213252] hover:bg-blue-50 dark:hover:bg-[#293d63] border border-slate-200/80 dark:border-slate-700/70 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <Search size={16} className="text-blue-600 dark:text-blue-300" />
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap truncate max-w-full">
                      Search
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => closeSheetAndRun(onOpenInstallModal)}
                    className="min-h-[56px] px-1.5 py-2 rounded-2xl bg-blue-50/90 dark:bg-blue-500/15 hover:bg-blue-100 dark:hover:bg-blue-500/25 border border-blue-200 dark:border-blue-400/30 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <Download size={16} className="text-blue-600 dark:text-cyan-300" />
                    <span className="text-[11px] font-semibold text-blue-700 dark:text-cyan-200 whitespace-nowrap truncate max-w-full tabular-nums">
                      {installedSummary.pkg.sizeLabel}
                    </span>
                  </button>
                </div>

                {/* Preferences & Session Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-2xl bg-slate-50/90 dark:bg-[#1e2e4e]/85 border border-slate-200/70 dark:border-slate-700/60">
                  <div className="flex items-center gap-2">
                    <div className="relative flex items-center" data-no-translate>
                      <Globe size={13} className="absolute left-2.5 text-blue-600 dark:text-cyan-300 pointer-events-none" />
                      <select
                        aria-label="Language"
                        value={normalizeLanguageCode(currentLanguage)}
                        onChange={(e) => {
                          const canonical = setAppLanguage(e.target.value);
                          onChangeLanguage?.(canonical);
                        }}
                        className="pl-7 pr-2.5 py-1.5 rounded-xl bg-white dark:bg-[#192742] border border-slate-200 dark:border-slate-600/70 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer focus:outline-none focus:border-blue-500"
                      >
                        {SUPPORTED_LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.nativeLabel}
                          </option>
                        ))}
                      </select>
                    </div>

                    {onToggleTheme && (
                      <button
                        type="button"
                        onClick={onToggleTheme}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#192742] border border-slate-200 dark:border-slate-600/70 text-xs font-semibold text-slate-700 dark:text-slate-100 flex items-center gap-1.5 hover:border-blue-400 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isDarkMode ? <Sun size={13} className="text-amber-400" /> : <Moon size={13} className="text-indigo-500" />}
                        <span>{t(isDarkMode ? 'Light Mode' : 'Dark Mode')}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-200/70 dark:bg-[#162238] border border-slate-200 dark:border-slate-700/60">
                      <button
                        type="button"
                        onClick={() => setAppCardMode('grid')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          appCardMode === 'grid'
                            ? 'bg-white dark:bg-[#23365a] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {t('Grid')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAppCardMode('detailed')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          appCardMode === 'detailed'
                            ? 'bg-white dark:bg-[#23365a] text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {t('Detailed')}
                      </button>
                    </div>

                    {user && user.role !== 'guest' && onLogout ? (
                      <button
                        type="button"
                        onClick={() => closeSheetAndRun(onLogout)}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 border border-rose-500/25 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                      >
                        <LogOut size={13} />
                        <span>{t('Sign Out')}</span>
                      </button>
                    ) : onOpenAuth ? (
                      <button
                        type="button"
                        onClick={() => closeSheetAndRun(onOpenAuth)}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                      >
                        <LogIn size={13} />
                        <span>{t('Sign In')}</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Tier 3: Search & Category Filters (Grid View) */}
              {appCardMode === 'grid' && (
                <div className="space-y-2.5 mb-3 shrink-0">
                  <div className="relative">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t(`Filter all ${CLINICAL_MODULES_REGISTRY.length} clinical apps & tools...`)}
                      className="w-full pl-9 pr-9 py-2 rounded-xl bg-slate-100/90 dark:bg-[#1e2e4e] border border-slate-200 dark:border-slate-600/70 text-xs font-medium text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                        aria-label="Clear search"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {([
                      { id: 'all', label: `All (${CLINICAL_MODULES_REGISTRY.length})` },
                      { id: 'triage', label: 'Triage & Chat' },
                      { id: 'telemetry', label: 'Telemetry' },
                      { id: 'diagnostics', label: 'Diagnostics' },
                      { id: 'records', label: 'Records & Tools' }
                    ] as const).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setDrawerCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          drawerCategory === cat.id
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-[#1e2e4e] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {t(cat.label)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* App Directory Content */}
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-0.5">
                {appCardMode === 'detailed' ? (
                  <AndroidAppButtons
                    currentView={currentView}
                    onNavigate={(viewId) => onNavigate(viewId)}
                    onItemClick={() => {
                      setIsSwitcherOpen(false);
                      setSearchQuery('');
                    }}
                  />
                ) : filteredModules.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                      No matching modules for &ldquo;{searchQuery}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setDrawerCategory('all');
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 min-[430px]:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 gap-2 py-0.5">
                    {filteredModules.map((btn) => {
                      const isActive = currentView === btn.id;
                      const IconComp = btn.icon;
                      return (
                        <button
                          key={`bottom-app-${btn.id}`}
                          type="button"
                          onClick={() => {
                            onNavigate(btn.id);
                            setIsSwitcherOpen(false);
                            setSearchQuery('');
                          }}
                          className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border transition-all cursor-pointer select-none min-h-[82px] ${
                            isActive
                              ? 'bg-blue-500/12 border-blue-500 text-blue-700 dark:text-cyan-300'
                              : 'bg-slate-50/90 dark:bg-[#1e2e4e]/85 hover:bg-slate-100 dark:hover:bg-[#25385e] border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-xl bg-gradient-to-tr ${btn.theme.iconGradient} text-white flex items-center justify-center shadow-xs mb-1.5 shrink-0`}
                          >
                            <IconComp size={18} />
                          </div>
                          <span className="text-[11px] font-semibold text-center leading-tight line-clamp-2 w-full">
                            {t(btn.label)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modern Unified 5-Slot Bottom Navigation Dock */}
      <nav
        role="navigation"
        aria-label="App Navigation"
        className="fixed bottom-0 inset-x-0 sm:bottom-3.5 sm:left-1/2 sm:-translate-x-1/2 sm:inset-x-auto sm:w-full sm:max-w-[520px] z-[140] pointer-events-none select-none"
      >
        {/* Ambient Radial Cyber Glow Behind Dock */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-2 -bottom-2 -top-2 sm:rounded-3xl bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-blue-600/25 blur-xl opacity-70 dark:opacity-95"
        />

        <div className="relative pointer-events-auto w-full grid grid-cols-5 items-center rounded-none sm:rounded-2xl bg-white/92 dark:bg-gradient-to-b dark:from-[#152544]/95 dark:via-[#0f1a32]/98 dark:to-[#091224]/99 border-t sm:border border-slate-200/90 dark:border-cyan-400/35 shadow-[0_-4px_24px_rgba(15,23,42,0.08)] sm:shadow-[0_16px_40px_rgba(15,23,42,0.18)] dark:shadow-[0_-4px_30px_rgba(6,182,212,0.18),0_18px_45px_rgba(0,0,0,0.65)] backdrop-blur-2xl px-2 pt-1 pb-[calc(env(safe-area-inset-bottom,0px)+5px)] sm:py-1.5 overflow-hidden">
          {/* Top Laser Rim Highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-400/75 dark:via-cyan-400 to-transparent"
          />

          {/* 1. Home */}
          <button
            type="button"
            onClick={() => {
              setIsSwitcherOpen(false);
              onNavigate('home');
            }}
            aria-label={t('Home')}
            className="relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer active:scale-95"
          >
            {isHomeActive && (
              <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-blue-600 dark:bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.9)]" />
            )}
            <div
              className={`w-9 h-6 rounded-lg flex items-center justify-center transition-colors ${
                isHomeActive
                  ? 'bg-blue-600/12 dark:bg-cyan-400/20 text-blue-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Home size={19} strokeWidth={isHomeActive ? 2.25 : 1.85} />
            </div>
            <span
              className={`text-[10.5px] leading-none whitespace-nowrap ${
                isHomeActive ? 'font-bold text-blue-600 dark:text-cyan-300' : 'font-medium text-slate-500 dark:text-slate-400'
              }`}
            >
              {t('Home')}
            </span>
          </button>

          {/* 2. Medbot */}
          <button
            type="button"
            onClick={() => {
              setIsSwitcherOpen(false);
              onNavigate('ai_nexus');
            }}
            aria-label={t('Medbot')}
            className="relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer active:scale-95"
          >
            {isAiActive && (
              <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-blue-600 dark:bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.9)]" />
            )}
            <div
              className={`w-9 h-6 rounded-lg flex items-center justify-center transition-colors ${
                isAiActive
                  ? 'bg-blue-600/12 dark:bg-cyan-400/20 text-blue-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Bot size={19} strokeWidth={isAiActive ? 2.25 : 1.85} />
            </div>
            <span
              className={`text-[10.5px] leading-none whitespace-nowrap ${
                isAiActive ? 'font-bold text-blue-600 dark:text-cyan-300' : 'font-medium text-slate-500 dark:text-slate-400'
              }`}
            >
              {t('Medbot')}
            </span>
          </button>

          {/* 3. Center Menu / Apps Hub Trigger */}
          <button
            type="button"
            onClick={() => setIsSwitcherOpen((o) => !o)}
            aria-label={t('Menu')}
            aria-expanded={isSwitcherOpen}
            className="relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer active:scale-95"
          >
            <div
              className={`relative w-10 h-6.5 rounded-xl flex items-center justify-center transition-all ${
                isSwitcherOpen
                  ? 'bg-slate-900 dark:bg-cyan-400 text-white dark:text-slate-950 shadow-[0_0_16px_rgba(6,182,212,0.6)]'
                  : 'bg-gradient-to-tr from-cyan-500 via-sky-500 to-blue-600 hover:brightness-110 text-white shadow-[0_0_14px_rgba(6,182,212,0.45)]'
              }`}
            >
              {isSwitcherOpen ? <X size={16} strokeWidth={2.4} /> : <LayoutGrid size={16} strokeWidth={2.2} />}
              {unreadAlertsCount > 0 && !isSwitcherOpen && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#162238] tabular-nums">
                  {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
                </span>
              )}
            </div>
            <span
              className={`text-[10.5px] leading-none whitespace-nowrap ${
                isSwitcherOpen ? 'font-bold text-slate-900 dark:text-cyan-300' : 'font-semibold text-blue-600 dark:text-cyan-300'
              }`}
            >
              {t('Menu')}
            </span>
          </button>

          {/* 4. Chat */}
          <button
            type="button"
            onClick={() => {
              setIsSwitcherOpen(false);
              onNavigate('server_network');
            }}
            aria-label={t('Chat')}
            className="relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer active:scale-95"
          >
            {isSmsActive && (
              <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-blue-600 dark:bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.9)]" />
            )}
            <div
              className={`w-9 h-6 rounded-lg flex items-center justify-center transition-colors ${
                isSmsActive
                  ? 'bg-blue-600/12 dark:bg-cyan-400/20 text-blue-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <MessageSquare size={19} strokeWidth={isSmsActive ? 2.25 : 1.85} />
            </div>
            <span
              className={`text-[10.5px] leading-none whitespace-nowrap ${
                isSmsActive ? 'font-bold text-blue-600 dark:text-cyan-300' : 'font-medium text-slate-500 dark:text-slate-400'
              }`}
            >
              {t('Chat')}
            </span>
          </button>

          {/* 5. Account */}
          <button
            type="button"
            onClick={() => {
              setIsSwitcherOpen(false);
              onNavigate('settings');
            }}
            aria-label={t('Account')}
            className="relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors cursor-pointer active:scale-95"
          >
            {isAccountActive && (
              <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-blue-600 dark:bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.9)]" />
            )}
            <div
              className={`w-9 h-6 rounded-lg flex items-center justify-center transition-colors ${
                isAccountActive
                  ? 'bg-blue-600/12 dark:bg-cyan-400/20 text-blue-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <UserIcon size={19} strokeWidth={isAccountActive ? 2.25 : 1.85} />
            </div>
            <span
              className={`text-[10.5px] leading-none whitespace-nowrap ${
                isAccountActive ? 'font-bold text-blue-600 dark:text-cyan-300' : 'font-medium text-slate-500 dark:text-slate-400'
              }`}
            >
              {t('Account')}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
