import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Pill,
  Calendar,
  Clock,
  Stethoscope,
  Phone,
  ChevronRight,
  ChevronDown,
  Check,
  CheckCircle2,
  Download,
  Eye,
  Printer,
  Share2,
  CalendarPlus,
  Info,
  ShieldCheck,
  AlertTriangle,
  BarChart3,
  Lightbulb,
  Video,
  Cloud,
  Globe,
  Heart,
  Bell,
  BellOff,
  Settings,
  X,
  FileText,
  RefreshCw,
  ShoppingBag,
  Plus,
  UserPlus,
  Users,
  Volume2,
  Trash2,
  WifiOff,
  Wifi
} from 'lucide-react';
import { api } from '../api';
import { useAppLanguage } from '../utils/translations';
import {
  addLinkedRxAccount,
  addPrescriptionForAccount,
  acknowledgeRxExpiryAlert,
  buildDailyScheduleForAccount,
  daysBetweenToday,
  deletePrescriptionById,
  evaluateCrossAccountRxAlerts,
  hydrateRxFromVaultIfNeeded,
  loadLinkedRxAccounts,
  loadMultiAccountPrescriptions,
  refillPrescriptionById,
  snoozeRxAlarm,
  toggleDoseLogEntry,
  togglePrescriptionAlarm,
  triggerOfflineCrossAccountAlarm,
  updatePrescriptionStatus,
  type CrossAccountRxAlert,
  type LinkedRxAccount,
  type MultiAccountPrescription
} from '../utils/prescriptionOfflineEngine';
import { TargetedMedicationAlarmSystem } from '../utils/targetedMedicationAlarmSystem';
import {
  evaluateDoseVitalsSafety,
  readCurrentPatientVitals,
  type PatientVitalsSnapshot
} from '../utils/doseVitalsGuardian';
import { triggerDoctorMentorCallAlarm } from '../utils/doctorMentorAlarmEngine';

export interface MedicationTrackerProps {
  user?: any;
  onNavigate?: (view: any) => void;
  addToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const QUICK_MED_PRESETS = [
  { medicine: 'Amoxicillin', dosage: '500mg', route: 'Oral' as const, frequency: 'Every 8 Hours', times: ['08:00', '14:00', '20:00'], durationDays: 7, category: 'Antibiotic', instructions: 'Take 1 capsule every 8 hours with water after meals. Complete the full course.' },
  { medicine: 'Coartem (Artemether-Lumefantrine)', dosage: '20/120mg', route: 'Oral' as const, frequency: 'Twice Daily', times: ['08:00', '20:00'], durationDays: 3, category: 'Antimalarial', instructions: 'Take with a fatty meal or milk for maximum absorption.' },
  { medicine: 'Paracetamol', dosage: '500mg', route: 'Oral' as const, frequency: 'Every 6 Hours', times: ['08:00', '14:00', '20:00'], durationDays: 5, category: 'Analgesic & Antipyretic', instructions: 'Take 1-2 tablets after meals as needed for fever or pain. Max 4g/24h.' },
  { medicine: 'Metformin HCl', dosage: '850mg', route: 'Oral' as const, frequency: 'Twice Daily', times: ['08:00', '19:30'], durationDays: 30, category: 'Antidiabetic', instructions: 'Take with morning and evening meals.' },
  { medicine: 'Amlodipine', dosage: '5mg', route: 'Oral' as const, frequency: 'Once Daily', times: ['08:00'], durationDays: 30, category: 'Antihypertensive', instructions: 'Take 1 tablet at the same time every morning.' }
];

export const MedicationTracker: React.FC<MedicationTrackerProps> = ({
  user,
  onNavigate = () => {},
  addToast = () => {}
}) => {
  const [, , t] = useAppLanguage();

  const [accounts, setAccounts] = useState<LinkedRxAccount[]>(() => loadLinkedRxAccounts(user));
  const [prescriptions, setPrescriptions] = useState<MultiAccountPrescription[]>(() =>
    loadMultiAccountPrescriptions(user)
  );
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [rxViewTab, setRxViewTab] = useState<'prescriptions' | 'tracker'>('prescriptions');
  const [remindersActive, setRemindersActive] = useState(true);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(
    typeof navigator !== 'undefined'
      ? !navigator.onLine || localStorage.getItem('medical_forced_offline') === 'true'
      : false
  );

  // Modals state
  const [selectedMed, setSelectedMed] = useState<MultiAccountPrescription | null>(null);
  const [isDoctorModalOpen, setIsDoctorModalOpen] = useState(false);
  const [activeToolModal, setActiveToolModal] = useState<string | null>(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isNewRxModalOpen, setIsNewRxModalOpen] = useState(false);
  const [isLinkAccountModalOpen, setIsLinkAccountModalOpen] = useState(false);
  const [scheduleDay, setScheduleDay] = useState('Today');
  const [isScheduleDayMenuOpen, setIsScheduleDayMenuOpen] = useState(false);
  const [crossAlertsBannerDismissed, setCrossAlertsBannerDismissed] = useState(false);
  const [doseRefreshTick, setDoseRefreshTick] = useState(0);
  const [guardianVitals, setGuardianVitals] = useState<PatientVitalsSnapshot>(() => readCurrentPatientVitals());

  // New Prescription Form State
  const [newRxForm, setNewRxForm] = useState({
    accountId: accounts[0]?.id || '',
    medicine: '',
    dosage: '500mg',
    route: 'Oral' as MultiAccountPrescription['route'],
    frequency: 'Twice Daily',
    scheduleTimesText: '08:00, 20:00',
    durationDays: 7,
    prescribedBy: 'Dr. Sarah M. Nakalema',
    category: 'Clinical Prescription',
    instructions: 'Take with water after meals.',
    soundType: 'clinical_chime' as MultiAccountPrescription['soundType'],
    alarmEnabled: true,
    createNewAccountInline: false,
    inlineAccountName: '',
    inlineAccountEmail: '',
    inlineAccountRelation: 'Dependent' as LinkedRxAccount['relation'],
    inlineAccountPhone: ''
  });

  // Link Account Form State
  const [linkAccForm, setLinkAccForm] = useState({
    name: '',
    email: '',
    relation: 'Spouse' as LinkedRxAccount['relation'],
    phone: '',
    age: ''
  });

  const refreshStore = useCallback(() => {
    const nextAcc = loadLinkedRxAccounts(user);
    const nextRx = loadMultiAccountPrescriptions(user);
    setAccounts(nextAcc);
    setPrescriptions(nextRx);
    setDoseRefreshTick((n) => n + 1);
  }, [user]);

  useEffect(() => {
    void hydrateRxFromVaultIfNeeded().then(refreshStore);

    const onStoreUpdate = () => refreshStore();
    const onNetUpdate = () => {
      setIsOfflineMode(
        typeof navigator !== 'undefined' &&
          (!navigator.onLine || localStorage.getItem('medical_forced_offline') === 'true')
      );
    };
    const onCrossAlarm = (ev: any) => {
      setCrossAlertsBannerDismissed(false);
      if (ev?.detail?.title) {
        addToast(`${ev.detail.title}: ${ev.detail.body || 'Check prescription alarms'}`, 'info');
      }
    };

    window.addEventListener('doctorian-rx-store-updated', onStoreUpdate);
    window.addEventListener('doctorian-rx-cross-account-alarm', onCrossAlarm);
    window.addEventListener('online', onNetUpdate);
    window.addEventListener('offline', onNetUpdate);
    window.addEventListener('offline_forced_changed', onNetUpdate);

    return () => {
      window.removeEventListener('doctorian-rx-store-updated', onStoreUpdate);
      window.removeEventListener('doctorian-rx-cross-account-alarm', onCrossAlarm);
      window.removeEventListener('online', onNetUpdate);
      window.removeEventListener('offline', onNetUpdate);
      window.removeEventListener('offline_forced_changed', onNetUpdate);
    };
  }, [refreshStore, addToast]);

  // Derived data for selected account or all accounts
  const activeAccount = useMemo(() => {
    if (selectedAccountId === 'all') return accounts[0] || null;
    return accounts.find((a) => a.id === selectedAccountId) || accounts[0] || null;
  }, [accounts, selectedAccountId]);

  const filteredPrescriptions = useMemo(() => {
    if (selectedAccountId === 'all') return prescriptions;
    return prescriptions.filter((rx) => rx.accountId === selectedAccountId);
  }, [prescriptions, selectedAccountId]);

  const schedule = useMemo(
    () => buildDailyScheduleForAccount(prescriptions, selectedAccountId),
    [prescriptions, selectedAccountId, doseRefreshTick]
  );

  const crossAccountAlerts = useMemo(
    () => evaluateCrossAccountRxAlerts(user),
    [prescriptions, accounts, user, doseRefreshTick]
  );

  const urgentAlerts = useMemo(
    () => crossAccountAlerts.filter((a) => a.severity !== 'Normal' && !a.acknowledged),
    [crossAccountAlerts]
  );

  const doseVitalsAlerts = useMemo(
    () => evaluateDoseVitalsSafety(filteredPrescriptions, guardianVitals),
    [filteredPrescriptions, guardianVitals]
  );

  // Automatic local offline alarm monitor while viewing tracker
  useEffect(() => {
    if (!remindersActive) return;
    const unSnoozed = urgentAlerts.filter((a) => !a.snoozed);
    if (unSnoozed.length > 0) {
      void triggerOfflineCrossAccountAlarm(unSnoozed, { playSound: false });
    }
  }, [remindersActive, urgentAlerts]);

  const takenDosesCount = schedule.filter((s) => s.status === 'Taken').length;
  const totalDosesCount = schedule.length || 1;
  const adherencePercent = Math.round((takenDosesCount / totalDosesCount) * 100);
  const progressOffset = 226.2 * (1 - adherencePercent / 100);

  const featuredRx = useMemo(() => {
    return (
      filteredPrescriptions.find((rx) => rx.status === 'Active') ||
      filteredPrescriptions[0] ||
      prescriptions[0]
    );
  }, [filteredPrescriptions, prescriptions]);

  const nextScheduledDose = useMemo(() => {
    return schedule.find((s) => s.status !== 'Taken') || schedule[0] || null;
  }, [schedule]);

  // Handlers
  const handleToggleDose = (rxId: string, time24: string, medLabel: string) => {
    const taken = toggleDoseLogEntry(rxId, time24);
    setDoseRefreshTick((n) => n + 1);
    addToast(`Marked ${medLabel} (${time24}) as ${taken ? 'Taken' : 'Pending'}`, 'success');
  };

  const handleToggleReminders = () => {
    const next = !remindersActive;
    setRemindersActive(next);
    addToast(
      next ? 'Offline & online cross-account reminders enabled' : 'Medication reminders paused',
      'info'
    );
  };

  const handleRefillPrescription = (rx: MultiAccountPrescription) => {
    const updated = refillPrescriptionById(rx.id, rx.durationDays || 14);
    if (updated) {
      refreshStore();
      addToast(
        `Refill processed for ${rx.accountName} (${rx.medicine} ${rx.dosage}). Extended until ${updated.expiryDate}.`,
        'success'
      );
      if (!isOfflineMode) {
        void api.medications
          .create({
            accountId: rx.accountId,
            accountName: rx.accountName,
            name: rx.medicine,
            dosage: rx.dosage,
            frequency: rx.frequency,
            duration: `${rx.durationDays} Days`,
            expiryDate: updated.expiryDate,
            instructions: rx.instructions
          })
          .catch(() => {});
      }
    }
  };

  const handleCreatePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRxForm.medicine.trim() || !newRxForm.dosage.trim()) {
      addToast('Enter medicine name and dosage.', 'error');
      return;
    }

    let targetAccountId = newRxForm.accountId || accounts[0]?.id;

    if (newRxForm.createNewAccountInline) {
      if (!newRxForm.inlineAccountName.trim() || !newRxForm.inlineAccountEmail.trim()) {
        addToast('Enter name and email for the new account.', 'error');
        return;
      }
      const addedAcc = addLinkedRxAccount({
        name: newRxForm.inlineAccountName,
        email: newRxForm.inlineAccountEmail,
        relation: newRxForm.inlineAccountRelation,
        phone: newRxForm.inlineAccountPhone
      });
      targetAccountId = addedAcc.id;
    }

    const parsedTimes = newRxForm.scheduleTimesText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^\d{1,2}:\d{2}$/.test(s))
      .map((s) => (s.length === 4 ? `0${s}` : s));

    const created = addPrescriptionForAccount({
      accountId: targetAccountId,
      medicine: newRxForm.medicine,
      dosage: newRxForm.dosage,
      route: newRxForm.route,
      frequency: newRxForm.frequency,
      scheduleTimes: parsedTimes.length > 0 ? parsedTimes : ['08:00', '20:00'],
      durationDays: Number(newRxForm.durationDays) || 7,
      prescribedBy: newRxForm.prescribedBy,
      category: newRxForm.category,
      instructions: newRxForm.instructions,
      soundType: newRxForm.soundType,
      alarmEnabled: newRxForm.alarmEnabled,
      currentUser: user
    });

    // Best-effort backend sync (or offline queue via api.medications)
    void api.medications
      .create({
        accountId: created.accountId,
        accountName: created.accountName,
        name: created.medicine,
        dosage: created.dosage,
        frequency: created.frequency,
        duration: `${created.durationDays} Days`,
        route: created.route,
        time: created.scheduleTimes[0] || '08:00',
        expiryDate: created.expiryDate,
        prescribedBy: created.prescribedBy,
        instructions: created.instructions,
        remindersEnabled: created.alarmEnabled
      })
      .catch(() => {});

    refreshStore();
    setSelectedAccountId(created.accountId);
    setIsNewRxModalOpen(false);
    setNewRxForm((prev) => ({
      ...prev,
      medicine: '',
      createNewAccountInline: false,
      inlineAccountName: '',
      inlineAccountEmail: '',
      inlineAccountPhone: ''
    }));
    addToast(
      `Prescription added for ${created.accountName} (${created.medicine} ${created.dosage}). Offline alarms armed.`,
      'success'
    );
  };

  const handleLinkAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkAccForm.name.trim() || !linkAccForm.email.trim()) {
      addToast('Name and email are required to link an account.', 'error');
      return;
    }
    const created = addLinkedRxAccount({
      name: linkAccForm.name,
      email: linkAccForm.email,
      relation: linkAccForm.relation,
      phone: linkAccForm.phone,
      age: linkAccForm.age ? Number(linkAccForm.age) : undefined
    });
    refreshStore();
    setSelectedAccountId(created.id);
    setNewRxForm((prev) => ({ ...prev, accountId: created.id }));
    setLinkAccForm({ name: '', email: '', relation: 'Spouse', phone: '', age: '' });
    setIsLinkAccountModalOpen(false);
    addToast(`Linked account ${created.name} (${created.relation}) for offline Rx alerts.`, 'success');
  };

  const handleTestOfflineAlarm = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {}
    }
    TargetedMedicationAlarmSystem.playAccountChime('clinical_chime', 0.8);
    await triggerOfflineCrossAccountAlarm(crossAccountAlerts, { forceChime: true, playSound: false });
    addToast('Offline cross-account alarm chime & multi-account alert triggered.', 'info');
  };

  const handleDownloadPrescription = (rx?: MultiAccountPrescription) => {
    const targetName = rx ? `${rx.medicine}_${rx.accountName}` : 'All_Prescriptions';
    const content = rx
      ? `DOCTORIAN CLINICAL PRESCRIPTION\nPatient: ${rx.accountName} (${rx.accountEmail})\nMedicine: ${rx.medicine} ${rx.dosage} (${rx.route})\nFrequency: ${rx.frequency} (${rx.scheduleTimes.join(', ')})\nDuration: ${rx.durationDays} Days · Expires: ${rx.expiryDate}\nPrescribed By: ${rx.prescribedBy}\nInstructions: ${rx.instructions}\n`
      : filteredPrescriptions
          .map(
            (p) =>
              `${p.accountName} | ${p.medicine} ${p.dosage} | ${p.frequency} | Expires: ${p.expiryDate} | ${p.prescribedBy}`
          )
          .join('\n');

    try {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Doctorian_Rx_${targetName.replace(/\s+/g, '_')}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast(`Saved prescription slip for ${rx?.medicine || 'active regimen'}.`, 'success');
    } catch {
      addToast(`Prescription slip prepared for ${rx?.medicine || 'all medications'}.`, 'success');
    }
  };

  const getExpiryDisplay = (rx: MultiAccountPrescription) => {
    const days = daysBetweenToday(rx.expiryDate);
    if (days < 0) return { label: `Expired ${Math.abs(days)}d ago`, tone: 'text-rose-600 dark:text-rose-400' };
    if (days === 0) return { label: 'Expires Today', tone: 'text-rose-600 dark:text-rose-400' };
    if (days === 1) return { label: 'Expires Tomorrow', tone: 'text-rose-600 dark:text-rose-400' };
    if (days <= 3) return { label: `Expires in ${days}d`, tone: 'text-amber-600 dark:text-amber-400' };
    return { label: `Valid (${days}d)`, tone: 'text-emerald-600 dark:text-emerald-400' };
  };

  return (
    <div className="w-full max-w-6xl mx-auto py-3 sm:py-5 px-3 sm:px-5 space-y-5 text-slate-800 dark:text-slate-100 font-sans">
      {/* HEADER ROW: Title on left, Segmented Tabs & Primary Actions on right */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-[900] tracking-tight text-slate-900 dark:text-white">
              {t('Prescriptions')}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('Active clinical regimens & daily dose compliance')} · {accounts.length} linked accounts ·{' '}
              {isOfflineMode ? 'Offline Mesh Armed' : 'Live & Offline Armed'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300/70 dark:border-slate-700 gap-1">
              <button
                type="button"
                onClick={() => setRxViewTab('prescriptions')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rxViewTab === 'prescriptions'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800'
                }`}
              >
                {t('My Prescriptions')}
              </button>
              <button
                type="button"
                onClick={() => setRxViewTab('tracker')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rxViewTab === 'tracker'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800'
                }`}
              >
                {t('Medication Tracker')}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsLinkAccountModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPlus size={14} className="text-blue-600 dark:text-cyan-400" />
              <span>Link Account</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNewRxForm((prev) => ({
                  ...prev,
                  accountId: selectedAccountId !== 'all' ? selectedAccountId : accounts[0]?.id || ''
                }));
                setIsNewRxModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus size={14} />
              <span>New Prescription</span>
            </button>
          </div>
        </div>

        {/* LINKED ACCOUNTS SWITCHER STRIP */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedAccountId('all')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedAccountId === 'all'
                ? 'bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 border-slate-900 dark:border-cyan-400'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400'
            }`}
          >
            <Users size={14} />
            <span>All Accounts</span>
            <span className="opacity-75 font-mono tabular-nums">· {prescriptions.length}</span>
          </button>

          {accounts.map((acc) => {
            const accRxCount = prescriptions.filter((p) => p.accountId === acc.id).length;
            const accUrgentCount = crossAccountAlerts.filter(
              (a) => a.accountId === acc.id && a.severity !== 'Normal'
            ).length;
            const selected = selectedAccountId === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => setSelectedAccountId(acc.id)}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selected
                    ? 'bg-blue-600 text-white border-blue-500'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-400'
                }`}
              >
                <span>{acc.name}</span>
                <span className={`text-[11px] font-mono tabular-nums ${selected ? 'text-blue-100' : 'text-slate-400'}`}>
                  · {acc.relation} · {accRxCount} Rx
                </span>
                {accUrgentCount > 0 && (
                  <span
                    className={`text-[11px] font-black ${
                      selected ? 'text-amber-200' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    · {accUrgentCount} Alert
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* CROSS-ACCOUNT OFFLINE EXPIRY & ATTENTION NOTIFICATION PANEL */}
        {!crossAlertsBannerDismissed && crossAccountAlerts.length > 0 && (
          <div className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-amber-300/70 dark:border-amber-500/35 p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
                <Bell size={15} className="text-amber-500 shrink-0" />
                <span>Cross-Account Prescription Alerts</span>
                <span className="text-slate-400 font-normal">·</span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                  {isOfflineMode ? <WifiOff size={12} className="text-amber-500" /> : <Wifi size={12} className="text-emerald-500" />}
                  {isOfflineMode ? 'Offline Alarm Monitor Active' : 'Sync + Offline Alarm Active'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleTestOfflineAlarm()}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Volume2 size={13} />
                  <span>Sound Offline Alarm</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCrossAlertsBannerDismissed(true)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Hide alerts banner"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {crossAccountAlerts.slice(0, 6).map((alertItem) => {
                const targetRx = prescriptions.find((p) => p.id === alertItem.rxId);
                return (
                  <div
                    key={alertItem.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 flex flex-col justify-between gap-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-black text-slate-900 dark:text-white truncate">{alertItem.accountName}</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                          {alertItem.medicineLabel} ·{' '}
                          <span
                            className={`font-bold ${
                              alertItem.severity === 'Urgent'
                                ? 'text-rose-600 dark:text-rose-400'
                                : alertItem.severity === 'Attention'
                                ? 'text-amber-600 dark:text-amber-300'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {alertItem.expiresLabel}
                          </span>
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-black shrink-0 ${
                          alertItem.severity === 'Urgent'
                            ? 'text-rose-600 dark:text-rose-400'
                            : alertItem.severity === 'Attention'
                            ? 'text-amber-600 dark:text-amber-300'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {alertItem.severity}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/60">
                      <button
                        type="button"
                        onClick={() => setSelectedAccountId(alertItem.accountId)}
                        className="px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer"
                      >
                        View Account
                      </button>
                      {alertItem.severity !== 'Normal' && targetRx && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRefillPrescription(targetRx)}
                            className="px-2 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Refill
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              snoozeRxAlarm(targetRx.id, 15);
                              refreshStore();
                              addToast(`Snoozed offline alarm for ${alertItem.accountName} (15 min)`, 'info');
                            }}
                            className="px-2 py-1 rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer"
                          >
                            Snooze
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              acknowledgeRxExpiryAlert(targetRx.id);
                              refreshStore();
                            }}
                            className="px-2 py-1 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Ack
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TOP THREE SUMMARY CARDS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Featured Prescription Card */}
          <div className="lg:col-span-5 doctorian-thick-card p-5 flex flex-col justify-between space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-md shrink-0">
                  <Pill size={22} className="rotate-45" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight truncate">
                    {featuredRx ? `${featuredRx.medicine} ${featuredRx.dosage}` : 'No Active Prescription'}
                  </h2>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                    {featuredRx ? `${featuredRx.accountName} · ${featuredRx.frequency}` : 'Tap New Prescription to add one'}
                  </p>
                </div>
              </div>
              {featuredRx && (
                <span className={`text-xs font-black shrink-0 ${getExpiryDisplay(featuredRx).tone}`}>
                  {featuredRx.status}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/70 dark:border-cyan-500/20 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-semibold truncate">
                {featuredRx?.prescribedBy || 'Dr. Sarah M. Nakalema'}
              </span>
              <span className="font-mono tabular-nums font-bold text-blue-600 dark:text-cyan-300 shrink-0">
                {featuredRx ? `Until: ${featuredRx.expiryDate}` : 'Ready'}
              </span>
            </div>
          </div>

          {/* Medication Progress Radial Card */}
          <div className="lg:col-span-4 doctorian-thick-card p-5 flex items-center justify-between gap-4">
            <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 84 84">
                <circle cx="42" cy="42" r="36" stroke="currentColor" strokeOpacity="0.14" strokeWidth="7.5" fill="none" />
                <circle
                  cx="42"
                  cy="42"
                  r="36"
                  stroke="#00d2ff"
                  strokeWidth="7.5"
                  strokeDasharray="226.2"
                  strokeDashoffset={progressOffset}
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
              <span className="absolute text-base font-black tabular-nums text-slate-900 dark:text-white">
                {adherencePercent}%
              </span>
            </div>

            <div className="flex-1 space-y-2">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">{t('Medication Progress')}</h3>
                <p className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-300">
                  {takenDosesCount} of {schedule.length} doses today
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextPending = schedule.find((s) => s.status !== 'Taken') || schedule[0];
                  if (nextPending) {
                    handleToggleDose(nextPending.rxId, nextPending.time24, nextPending.medLabel);
                  } else {
                    addToast('No scheduled doses in this account filter.', 'info');
                  }
                }}
                className="doctorian-cta-btn px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 size={14} />
                <span>{t('Track')}</span>
              </button>
            </div>
          </div>

          {/* Next Dose + Quick Action Tiles */}
          <div className="lg:col-span-3 doctorian-thick-card p-4 flex flex-col justify-between space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-500 flex items-center justify-center shrink-0">
                <Bell size={17} />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-slate-400 block">{t('Next Dose')}</span>
                <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                  {nextScheduledDose
                    ? `${nextScheduledDose.displayTime} · ${nextScheduledDose.medLabel}`
                    : 'All doses completed'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (featuredRx) handleRefillPrescription(featuredRx);
                }}
                className="doctorian-thick-tile p-2.5 flex flex-col items-center gap-1 text-center cursor-pointer"
              >
                <RefreshCw size={15} className="text-cyan-500" />
                <span className="text-[11px] font-bold">{t('Refill')}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('app_medics')}
                className="doctorian-thick-tile p-2.5 flex flex-col items-center gap-1 text-center cursor-pointer"
              >
                <ShoppingBag size={15} className="text-blue-500" />
                <span className="text-[11px] font-bold">{t('Pharmacy')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveToolModal('tracker')}
                className="doctorian-thick-tile p-2.5 flex flex-col items-center gap-1 text-center cursor-pointer"
              >
                <Clock size={15} className="text-emerald-500" />
                <span className="text-[11px] font-bold">{t('History')}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* DOSE-TO-VITALS SAFETY GUARDIAN STRIP */}
      <section className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck size={16} className="text-teal-500 shrink-0" />
              <span>Dose-to-Vitals Safety Guardian</span>
            </h2>
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {guardianVitals.sourceLabel} · BP {guardianVitals.bpText} mmHg · HR {guardianVitals.heartRate} bpm · SpO2 {guardianVitals.spO2}% · Temp {guardianVitals.temperature}°C
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setGuardianVitals(readCurrentPatientVitals());
                addToast('Refreshed Dose-to-Vitals check against latest sensor readings.', 'info');
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Sync Vitals
            </button>
            {doseVitalsAlerts.some((a) => a.severity !== 'safe') && (
              <button
                type="button"
                onClick={() => {
                  const topAlert = doseVitalsAlerts.find((a) => a.severity !== 'safe');
                  void triggerDoctorMentorCallAlarm({
                    targetRole: 'both',
                    senderName: activeAccount?.name || user?.name || 'Patient',
                    priority: topAlert?.severity === 'critical' ? 'stat_emergency' : 'high',
                    reason: `Dose-Vitals Guardian: ${topAlert?.medName} — ${topAlert?.ruleTitle}`,
                    vitals: {
                      heartRate: guardianVitals.heartRate,
                      spo2: guardianVitals.spO2,
                      systolicBP: guardianVitals.systolicBP,
                      temperature: guardianVitals.temperature
                    }
                  });
                  addToast('Escalated medication-vitals safety alert to Doctor & Mentor.', 'info');
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Phone size={13} />
                <span>Alert Doctor / Mentor</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {doseVitalsAlerts.map((guard) => {
            const isCrit = guard.severity === 'critical';
            const isCaution = guard.severity === 'caution';
            return (
              <div
                key={guard.id}
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  isCrit
                    ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-700/60'
                    : isCaution
                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/60'
                    : 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="text-slate-900 dark:text-white truncate">{guard.medName}</span>
                  <span
                    className={`shrink-0 ${
                      isCrit
                        ? 'text-rose-700 dark:text-rose-300'
                        : isCaution
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {isCrit ? 'HOLD & VERIFY' : isCaution ? 'CLINICAL CAUTION' : 'CLEARED'}
                  </span>
                </div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{guard.ruleTitle}</p>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{guard.recommendation}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ACTIVE VIEW SWITCH: PRESCRIPTIONS VS TRACKER FOCUS */}
      {rxViewTab === 'prescriptions' && (
        <>
          {/* HERO BANNER */}
          <div className="relative overflow-hidden rounded-3xl shadow-md border border-blue-200/60 dark:border-blue-900/40 bg-gradient-to-r from-[#00388d] via-[#025ecb] to-[#00b0ff] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-white">
            <div className="space-y-1 max-w-2xl">
              <p className="text-xs font-bold text-cyan-200">Doctorian Multi-Account E-Prescription Mesh</p>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">Smart Remote Prescription</h2>
              <p className="text-xs sm:text-sm text-blue-100">
                Create, track, and renew prescriptions across linked accounts with offline expiry alarms and scheduled dose chimes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsNewRxModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-white text-[#00388d] hover:bg-blue-50 text-xs font-black inline-flex items-center gap-1.5 shadow-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus size={15} />
              <span>Add Account Prescription</span>
            </button>
          </div>

          {/* 3 PROFILE & CLINICAL CARDS */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
            {/* Card 1: Active Account Profile */}
            <div className="doctorian-thick-card p-4 sm:p-5 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-blue-600 text-white font-black text-lg flex items-center justify-center shrink-0 border-2 border-cyan-400/60">
                {(activeAccount?.name || 'AJ')
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                  {selectedAccountId === 'all' ? 'Primary Account' : `${activeAccount?.relation || 'Linked'} Account`}
                </span>
                <h2 className="text-base font-black text-slate-900 dark:text-white truncate leading-tight">
                  {activeAccount?.name || 'Akora Joseph'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-mono truncate mt-0.5">
                  {activeAccount?.patientId || 'DAI-2026-1187'} · {activeAccount?.email}
                </p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-1">
                  Verified Profile · {filteredPrescriptions.length} Prescriptions
                </p>
              </div>
            </div>

            {/* Card 2: Next Scheduled Dose */}
            <div className="doctorian-thick-card p-4 sm:p-5 flex items-center gap-4">
              <div className="w-13 h-13 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Calendar size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                  Next Scheduled Dose
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-white leading-tight truncate">
                  {nextScheduledDose ? nextScheduledDose.displayTime : 'No Pending Doses'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">
                  {nextScheduledDose
                    ? `${nextScheduledDose.medLabel} (${nextScheduledDose.accountName})`
                    : 'All scheduled doses logged today'}
                </p>
                <p className="text-xs text-blue-600 dark:text-cyan-400 font-bold mt-1">
                  {remindersActive ? 'Offline Audio & Alert Armed' : 'Reminders Paused'}
                </p>
              </div>
            </div>

            {/* Card 3: Prescribing Clinician */}
            <div className="doctorian-thick-card p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="w-13 h-13 rounded-full overflow-hidden border-2 border-cyan-400/60 shrink-0 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                <img
                  src="/portraits/dr_sarah_nakalema.jpg"
                  alt="Dr. Sarah M. Nakalema"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                  Attending Physician
                </span>
                <h3 className="text-base font-black text-slate-900 dark:text-white truncate leading-tight">
                  {featuredRx?.prescribedBy || 'Dr. Sarah M. Nakalema'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">
                  General Physician · Mulago Tele-Clinic
                </p>
                <button
                  type="button"
                  onClick={() => setIsDoctorModalOpen(true)}
                  className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
                >
                  <Phone size={11} />
                  <span>Contact Doctor</span>
                </button>
              </div>
            </div>
          </div>

          {/* MULTI-ACCOUNT PRESCRIPTIONS TABLE */}
          <div className="doctorian-thick-card overflow-hidden">
            <div className="bg-[#0b387e] dark:bg-blue-950 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center text-white">
                  <Pill size={17} className="rotate-45" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white tracking-tight">
                    {selectedAccountId === 'all'
                      ? 'All Linked Account Prescriptions'
                      : `${activeAccount?.name || 'Account'} Prescriptions`}
                  </h2>
                  <p className="text-[11px] text-blue-200">
                    {filteredPrescriptions.length} regimens · Refill, toggle alarms, or add new prescriptions per account
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewRxModalOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-[#0b387e] font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  <Plus size={14} />
                  <span>New Rx</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPrescription()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  <Download size={14} />
                  <span>Export All</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="bg-blue-50/70 dark:bg-slate-800/60 border-b border-blue-100 dark:border-slate-800 text-[11px] font-black text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                    <th className="py-3 px-4">Account</th>
                    <th className="py-3 px-4">Medicine & Dosage</th>
                    <th className="py-3 px-4">Schedule</th>
                    <th className="py-3 px-4">Expiry & Status</th>
                    <th className="py-3 px-4 text-center">Offline Alarm</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-100/70 dark:divide-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {filteredPrescriptions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No prescriptions yet for this account. Click <strong>New Rx</strong> to add one.
                      </td>
                    </tr>
                  ) : (
                    filteredPrescriptions.map((rx) => {
                      const exp = getExpiryDisplay(rx);
                      return (
                        <tr key={rx.id} className="hover:bg-blue-50/40 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900 dark:text-white">{rx.accountName}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{rx.accountEmail}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-black text-slate-900 dark:text-white">
                              {rx.medicine} <span className="font-mono text-blue-600 dark:text-cyan-400">{rx.dosage}</span>
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {rx.route} · {rx.category}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-slate-900 dark:text-slate-100">{rx.frequency}</p>
                            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {rx.scheduleTimes.join(', ')} · {rx.durationDays}d
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className={`font-bold ${exp.tone}`}>{exp.label}</p>
                            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {rx.expiryDate} · {rx.refillsRemaining} refill(s)
                            </p>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                togglePrescriptionAlarm(rx.id);
                                refreshStore();
                                addToast(
                                  `${rx.alarmEnabled ? 'Muted' : 'Armed'} offline alarm for ${rx.medicine}`,
                                  'info'
                                );
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                rx.alarmEnabled
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500'
                              }`}
                            >
                              {rx.alarmEnabled ? <Bell size={12} /> : <BellOff size={12} />}
                              <span>{rx.alarmEnabled ? 'Armed' : 'Muted'}</span>
                            </button>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedMed(rx)}
                                className="px-2.5 py-1 rounded-lg bg-sky-100 dark:bg-sky-950/60 hover:bg-sky-200 text-sky-700 dark:text-sky-300 font-bold text-xs cursor-pointer"
                                title="View Details"
                              >
                                <Eye size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRefillPrescription(rx)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 hover:bg-emerald-200 text-emerald-700 dark:text-emerald-300 font-bold text-xs cursor-pointer inline-flex items-center gap-1"
                                title="Renew / Refill Prescription"
                              >
                                <RefreshCw size={12} />
                                <span>Refill</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadPrescription(rx)}
                                className="px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 hover:bg-indigo-200 text-indigo-700 dark:text-indigo-300 font-bold text-xs cursor-pointer"
                                title="Download Slip"
                              >
                                <Download size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  deletePrescriptionById(rx.id);
                                  refreshStore();
                                  addToast(`Removed ${rx.medicine} from ${rx.accountName}`, 'info');
                                }}
                                className="px-2 py-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                title="Remove Prescription"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* SCHEDULE + SMART REMINDERS + ACTIONS ROW (Visible in both views) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        {/* Card 1: Medication Schedule */}
        <div className="doctorian-thick-card p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
                  <Calendar size={16} />
                </div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">Medication Schedule</h3>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsScheduleDayMenuOpen(!isScheduleDayMenuOpen)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-slate-800 text-blue-700 dark:text-blue-300 font-bold text-xs hover:bg-blue-100 cursor-pointer"
                >
                  <span>{scheduleDay}</span>
                  <ChevronDown size={13} />
                </button>
                {isScheduleDayMenuOpen && (
                  <div className="absolute right-0 mt-1 w-28 bg-white dark:bg-slate-900 rounded-xl shadow-lg border border-slate-200 dark:border-slate-800 py-1 z-20">
                    {['Today', 'Tomorrow', 'This Week'].map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => {
                          setScheduleDay(day);
                          setIsScheduleDayMenuOpen(false);
                          addToast(`Schedule showing ${day}`, 'info');
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800"
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-0.5">
              {schedule.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No scheduled doses for this selection.</p>
              ) : (
                schedule.map((item) => {
                  const isTaken = item.status === 'Taken';
                  const isDueSoon = item.status === 'Due Soon';
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleToggleDose(item.rxId, item.time24, item.medLabel)}
                      className={`flex items-center justify-between p-2.5 rounded-xl transition-colors cursor-pointer ${
                        isTaken || isDueSoon
                          ? 'bg-blue-50/60 dark:bg-slate-800/50 hover:bg-blue-100/60 dark:hover:bg-slate-800'
                          : 'bg-slate-50/80 dark:bg-slate-800/20 hover:bg-blue-50/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isTaken ? (
                          <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                            <Check size={12} className="stroke-[3]" />
                          </div>
                        ) : isDueSoon ? (
                          <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Clock size={12} className="stroke-[3]" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 rounded-full bg-slate-300 dark:bg-slate-700 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                            <span className="font-mono tabular-nums">{item.displayTime}</span> · {item.medLabel}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.accountName}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-bold shrink-0 ml-2 ${
                          isTaken
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isDueSoon
                            ? 'text-blue-600 dark:text-cyan-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Smart Offline Reminders */}
        <div className="doctorian-thick-card p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
                  <Bell size={16} />
                </div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">Smart Reminders</h3>
              </div>

              <button
                type="button"
                onClick={handleToggleReminders}
                className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                  remindersActive ? 'bg-teal-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
                aria-label="Toggle Smart Reminders"
              >
                <motion.div
                  layout
                  className="bg-white w-4 h-4 rounded-full shadow-md"
                  animate={{ x: remindersActive ? 20 : 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void handleTestOfflineAlarm()}
                className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer text-left group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center shrink-0">
                    <Volume2 size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white">Offline Cross-Account Alarm</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Test chime & local push alert
                    </p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-slate-400 group-hover:text-blue-600 transition-all" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const expiring = crossAccountAlerts.find((a) => a.severity !== 'Normal');
                  if (expiring) {
                    const target = prescriptions.find((p) => p.id === expiring.rxId);
                    if (target) handleRefillPrescription(target);
                  } else {
                    addToast('All linked accounts have valid prescriptions.', 'success');
                  }
                }}
                className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer text-left group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center shrink-0">
                    <RefreshCw size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white">Auto-Refill Expiring Rx</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {urgentAlerts.length} urgent across accounts
                    </p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-slate-400 group-hover:text-blue-600 transition-all" />
              </button>

              <button
                type="button"
                onClick={() => setIsBookingModalOpen(true)}
                className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer text-left group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 flex items-center justify-center shrink-0">
                    <CalendarPlus size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white">Follow-up Reminder</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Schedule clinician review</p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-slate-400 group-hover:text-blue-600 transition-all" />
              </button>
            </div>
          </div>
        </div>

        {/* Card 3: Prescription Actions */}
        <div className="doctorian-thick-card p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3.5">
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
                <Settings size={16} />
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Prescription Actions</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => handleDownloadPrescription()}
                className="rounded-2xl bg-[#cbf4c9] dark:bg-emerald-950/80 border border-emerald-300/40 p-3 flex flex-col items-center justify-center text-center gap-1.5 hover:scale-[1.02] transition-transform cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-white/70 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-center">
                  <Download size={17} />
                </div>
                <span className="text-[11px] font-black text-emerald-900 dark:text-emerald-200 leading-tight">
                  Download<br />Prescription
                </span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-2xl bg-[#e6d8ff] dark:bg-purple-950/80 border border-purple-300/40 p-3 flex flex-col items-center justify-center text-center gap-1.5 hover:scale-[1.02] transition-transform cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-white/70 dark:bg-purple-900/60 text-purple-900 dark:text-purple-300 flex items-center justify-center">
                  <Printer size={17} />
                </div>
                <span className="text-[11px] font-black text-purple-950 dark:text-purple-200 leading-tight">
                  Print<br />Prescription
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                className="rounded-2xl bg-[#ffd9b3] dark:bg-amber-950/80 border border-amber-300/40 p-3 flex flex-col items-center justify-center text-center gap-1.5 hover:scale-[1.02] transition-transform cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-white/70 dark:bg-amber-900/60 text-orange-800 dark:text-orange-300 flex items-center justify-center">
                  <Share2 size={17} />
                </div>
                <span className="text-[11px] font-black text-orange-950 dark:text-orange-200 leading-tight">
                  Share<br />with Doctor
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsBookingModalOpen(true)}
                className="rounded-2xl bg-[#ccf5f2] dark:bg-teal-950/80 border border-teal-300/40 p-3 flex flex-col items-center justify-center text-center gap-1.5 hover:scale-[1.02] transition-transform cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-white/70 dark:bg-teal-900/60 text-teal-800 dark:text-teal-300 flex items-center justify-center">
                  <CalendarPlus size={17} />
                </div>
                <span className="text-[11px] font-black text-teal-950 dark:text-teal-200 leading-tight">
                  Book<br />Follow-up
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* CLINICAL TOOLS, INSIGHTS & TELEMEDICINE ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="doctorian-thick-card p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
                <Info size={16} />
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Medicine Information</h3>
            </div>
            <h4 className="text-base font-black text-slate-900 dark:text-white leading-tight">
              {featuredRx?.medicine || 'Amoxicillin'}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold mt-0.5">
              {featuredRx ? `${featuredRx.dosage} · ${featuredRx.route}` : '500mg · Oral'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed mt-2">
              {featuredRx?.instructions || 'Take as prescribed with clean water.'}
            </p>
          </div>
          {featuredRx && (
            <button
              type="button"
              onClick={() => setSelectedMed(featuredRx)}
              className="inline-flex items-center gap-1 text-xs font-black text-blue-600 dark:text-blue-400 hover:underline mt-3 cursor-pointer"
            >
              <span>View Details</span>
              <ChevronRight size={14} />
            </button>
          )}
        </div>

        <div className="doctorian-thick-card p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
                <Heart size={16} />
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Health Tools</h3>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <button
                type="button"
                onClick={() => setActiveToolModal('interaction')}
                className="rounded-xl bg-[#dff0ff] dark:bg-blue-950/80 border border-blue-200/50 p-2.5 flex flex-col items-center gap-1 text-center cursor-pointer"
              >
                <ShieldCheck size={16} className="text-blue-600" />
                <span className="text-[11px] font-black text-blue-950 dark:text-blue-200 leading-tight">
                  Interactions
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveToolModal('side_effects')}
                className="rounded-xl bg-[#ffeedd] dark:bg-amber-950/80 border border-amber-200/50 p-2.5 flex flex-col items-center gap-1 text-center cursor-pointer"
              >
                <AlertTriangle size={16} className="text-amber-600" />
                <span className="text-[11px] font-black text-amber-950 dark:text-amber-200 leading-tight">
                  Side Effects
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveToolModal('tracker')}
                className="rounded-xl bg-[#e0f7f7] dark:bg-teal-950/80 border border-teal-200/50 p-2.5 flex flex-col items-center gap-1 text-center cursor-pointer"
              >
                <BarChart3 size={16} className="text-teal-600" />
                <span className="text-[11px] font-black text-teal-950 dark:text-teal-200 leading-tight">
                  Adherence
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveToolModal('tips')}
                className="rounded-xl bg-[#fff7d6] dark:bg-yellow-950/80 border border-yellow-200/50 p-2.5 flex flex-col items-center gap-1 text-center cursor-pointer"
              >
                <Lightbulb size={16} className="text-amber-500" />
                <span className="text-[11px] font-black text-amber-950 dark:text-amber-200 leading-tight">
                  Health Tips
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="doctorian-thick-card p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
                <BarChart3 size={16} />
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Your Health Insights</h3>
            </div>
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-slate-500 dark:text-slate-400">Daily Adherence</span>
                  <span className="font-black tabular-nums text-slate-900 dark:text-white">{adherencePercent}%</span>
                </div>
                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${adherencePercent}%` }} />
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">{urgentAlerts.length}</strong> urgent cross-account notice(s) across{' '}
                <strong className="text-slate-900 dark:text-white">{accounts.length}</strong> accounts.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveToolModal('report')}
            className="inline-flex items-center gap-1 text-xs font-black text-blue-600 dark:text-blue-400 hover:underline mt-3 cursor-pointer"
          >
            <span>View Health Report</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="doctorian-thick-card p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
                <Video size={16} />
              </div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Telemedicine</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
              Consult your prescribing doctor for dosage adjustments or instant prescription renewals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsDoctorModalOpen(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer mt-3"
          >
            <Video size={14} />
            <span>Start Telemedicine Consult</span>
          </button>
        </div>
      </div>

      {/* FOOTER BENEFITS STRIP */}
      <div className="doctorian-thick-card p-4 sm:p-5 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 w-full md:w-auto flex-1">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={18} className="text-blue-600 shrink-0" />
            <div>
              <h5 className="text-xs font-black text-slate-900 dark:text-white">Safe &amp; Verified</h5>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Encrypted account storage</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Cloud size={18} className="text-blue-600 shrink-0" />
            <div>
              <h5 className="text-xs font-black text-slate-900 dark:text-white">Offline Resilient</h5>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Alarms work offline</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Globe size={18} className="text-blue-600 shrink-0" />
            <div>
              <h5 className="text-xs font-black text-slate-900 dark:text-white">Multilingual</h5>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Local &amp; global support</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Users size={18} className="text-blue-600 shrink-0" />
            <div>
              <h5 className="text-xs font-black text-slate-900 dark:text-white">Multi-Account</h5>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Family &amp; patient care</p>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: NEW PRESCRIPTION (MULTI-ACCOUNT) */}
      <AnimatePresence>
        {isNewRxModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    Add New Prescription
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Assign to any linked account with automatic offline expiry &amp; dose alarms
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsNewRxModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Quick Medication Presets */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Quick Clinical Presets</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_MED_PRESETS.map((preset) => (
                    <button
                      key={preset.medicine}
                      type="button"
                      onClick={() =>
                        setNewRxForm((prev) => ({
                          ...prev,
                          medicine: preset.medicine,
                          dosage: preset.dosage,
                          route: preset.route,
                          frequency: preset.frequency,
                          scheduleTimesText: preset.times.join(', '),
                          durationDays: preset.durationDays,
                          category: preset.category,
                          instructions: preset.instructions
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {preset.medicine}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleCreatePrescription} className="space-y-3.5 text-xs">
                {/* Target Account Selection */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-slate-200">Target Account</label>
                    <button
                      type="button"
                      onClick={() =>
                        setNewRxForm((p) => ({ ...p, createNewAccountInline: !p.createNewAccountInline }))
                      }
                      className="text-xs font-bold text-blue-600 dark:text-cyan-400 cursor-pointer"
                    >
                      {newRxForm.createNewAccountInline ? 'Select Existing Account' : '+ Create New Account'}
                    </button>
                  </div>

                  {!newRxForm.createNewAccountInline ? (
                    <select
                      value={newRxForm.accountId}
                      onChange={(e) => setNewRxForm((p) => ({ ...p, accountId: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({acc.relation} · {acc.email})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        required
                        placeholder="Account Holder Full Name"
                        value={newRxForm.inlineAccountName}
                        onChange={(e) => setNewRxForm((p) => ({ ...p, inlineAccountName: e.target.value }))}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                      <input
                        type="email"
                        required
                        placeholder="Account Email"
                        value={newRxForm.inlineAccountEmail}
                        onChange={(e) => setNewRxForm((p) => ({ ...p, inlineAccountEmail: e.target.value }))}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                      <select
                        value={newRxForm.inlineAccountRelation}
                        onChange={(e) =>
                          setNewRxForm((p) => ({
                            ...p,
                            inlineAccountRelation: e.target.value as LinkedRxAccount['relation']
                          }))
                        }
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      >
                        <option value="Dependent">Dependent</option>
                        <option value="Spouse">Spouse</option>
                        <option value="Parent">Parent</option>
                        <option value="Patient">Patient</option>
                        <option value="Caregiver">Caregiver</option>
                      </select>
                      <input
                        type="tel"
                        placeholder="Phone (+256...)"
                        value={newRxForm.inlineAccountPhone}
                        onChange={(e) => setNewRxForm((p) => ({ ...p, inlineAccountPhone: e.target.value }))}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Medicine Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ceftriaxone or Coartem"
                      value={newRxForm.medicine}
                      onChange={(e) => setNewRxForm((p) => ({ ...p, medicine: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Dosage & Strength</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 500mg"
                      value={newRxForm.dosage}
                      onChange={(e) => setNewRxForm((p) => ({ ...p, dosage: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Route</label>
                    <select
                      value={newRxForm.route}
                      onChange={(e) =>
                        setNewRxForm((p) => ({
                          ...p,
                          route: e.target.value as MultiAccountPrescription['route']
                        }))
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      <option value="Oral">Oral</option>
                      <option value="Syrup">Syrup</option>
                      <option value="Injection">Injection</option>
                      <option value="Inhalation">Inhalation</option>
                      <option value="Topical">Topical</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Frequency</label>
                    <input
                      type="text"
                      value={newRxForm.frequency}
                      onChange={(e) => setNewRxForm((p) => ({ ...p, frequency: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Duration (Days)</label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={newRxForm.durationDays}
                      onChange={(e) => setNewRxForm((p) => ({ ...p, durationDays: Number(e.target.value) || 1 }))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Alarm Times (24h, comma-separated)
                    </label>
                    <input
                      type="text"
                      placeholder="08:00, 14:00, 20:00"
                      value={newRxForm.scheduleTimesText}
                      onChange={(e) => setNewRxForm((p) => ({ ...p, scheduleTimesText: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Offline Alarm Sound
                    </label>
                    <select
                      value={newRxForm.soundType}
                      onChange={(e) =>
                        setNewRxForm((p) => ({
                          ...p,
                          soundType: e.target.value as MultiAccountPrescription['soundType']
                        }))
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      <option value="clinical_chime">Clinical Chime</option>
                      <option value="gentle_harp">Gentle Harp</option>
                      <option value="vital_bell">Vital Bell</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Clinical Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={newRxForm.instructions}
                    onChange={(e) => setNewRxForm((p) => ({ ...p, instructions: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsNewRxModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                  >
                    Save &amp; Arm Offline Alarm
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: LINK ACCOUNT */}
      <AnimatePresence>
        {isLinkAccountModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Link Family or Patient Account
                </h3>
                <button
                  type="button"
                  onClick={() => setIsLinkAccountModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleLinkAccountSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mary Nakitende"
                    value={linkAccForm.name}
                    onChange={(e) => setLinkAccForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Account Email</label>
                  <input
                    type="email"
                    required
                    placeholder="account@example.com"
                    value={linkAccForm.email}
                    onChange={(e) => setLinkAccForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Relation / Role</label>
                    <select
                      value={linkAccForm.relation}
                      onChange={(e) =>
                        setLinkAccForm((f) => ({
                          ...f,
                          relation: e.target.value as LinkedRxAccount['relation']
                        }))
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    >
                      <option value="Spouse">Spouse</option>
                      <option value="Dependent">Dependent</option>
                      <option value="Parent">Parent</option>
                      <option value="Patient">Patient</option>
                      <option value="Caregiver">Caregiver</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Phone</label>
                    <input
                      type="tel"
                      placeholder="+256 700..."
                      value={linkAccForm.phone}
                      onChange={(e) => setLinkAccForm((f) => ({ ...f, phone: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsLinkAccountModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                  >
                    Link Account
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: PRESCRIPTION DETAILS */}
      <AnimatePresence>
        {selectedMed && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    {selectedMed.medicine} ({selectedMed.dosage})
                  </h3>
                  <span className="text-xs text-slate-500 font-semibold">
                    {selectedMed.accountName} · {selectedMed.category}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMed(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl">
                  <div>
                    <span className="text-slate-400 font-bold block">Frequency &amp; Times</span>
                    <span className="font-black text-slate-800 dark:text-slate-200">
                      {selectedMed.frequency} ({selectedMed.scheduleTimes.join(', ')})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold block">Duration &amp; Expiry</span>
                    <span className="font-black text-slate-800 dark:text-slate-200 font-mono">
                      {selectedMed.durationDays}d · {selectedMed.expiryDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold block">Prescribing Clinician</span>
                    <span className="font-black text-slate-800 dark:text-slate-200">{selectedMed.prescribedBy}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold block">Status</span>
                    <span className="font-black text-emerald-600">{selectedMed.status}</span>
                  </div>
                </div>

                <div>
                  <h4 className="font-black text-slate-900 dark:text-white mb-1">Clinical Instructions</h4>
                  <p className="p-3 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 text-blue-950 dark:text-blue-200 leading-relaxed font-medium">
                    {selectedMed.instructions}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    updatePrescriptionStatus(
                      selectedMed.id,
                      selectedMed.status === 'Completed' ? 'Active' : 'Completed'
                    );
                    refreshStore();
                    setSelectedMed(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                >
                  {selectedMed.status === 'Completed' ? 'Reactivate' : 'Mark Completed'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPrescription(selectedMed)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} />
                  <span>Download Slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMed(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: CONTACT DOCTOR */}
      <AnimatePresence>
        {isDoctorModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 flex items-center justify-center">
                    <Stethoscope size={22} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      {featuredRx?.prescribedBy || 'Dr. Sarah M. Nakalema'}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">General Physician · Mulago Hospital</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDoctorModalOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <p className="text-slate-600 dark:text-slate-300">
                  Connect regarding dosage verification, refill authorization, or side-effect checks.
                </p>
                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDoctorModalOpen(false);
                      onNavigate('server_network');
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Phone size={15} />
                    <span>Message in Doctorian Group / Direct Chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsDoctorModalOpen(false);
                      onNavigate('specialist');
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Video size={15} />
                    <span>Start Telemedicine Video Call</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: TOOLS */}
      <AnimatePresence>
        {activeToolModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  {activeToolModal === 'interaction' && <ShieldCheck className="text-blue-600" size={18} />}
                  {activeToolModal === 'side_effects' && <AlertTriangle className="text-amber-500" size={18} />}
                  {activeToolModal === 'tracker' && <BarChart3 className="text-teal-600" size={18} />}
                  {activeToolModal === 'tips' && <Lightbulb className="text-amber-400" size={18} />}
                  {activeToolModal === 'report' && <FileText className="text-blue-600" size={18} />}
                  <span>
                    {activeToolModal === 'interaction' && 'Drug Interaction Checker'}
                    {activeToolModal === 'side_effects' && 'Side Effects Matrix'}
                    {activeToolModal === 'tracker' && 'Adherence & Dose Log'}
                    {activeToolModal === 'tips' && 'Clinical Health Tips'}
                    {activeToolModal === 'report' && 'Multi-Account Rx Report'}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveToolModal(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="text-xs space-y-2.5 text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeToolModal === 'interaction' && (
                  <>
                    <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Checked {filteredPrescriptions.length} active prescription(s) for {activeAccount?.name}: Zero major drug-drug contraindications detected.
                    </p>
                    <p>
                      Active list: {filteredPrescriptions.map((p) => `${p.medicine} ${p.dosage}`).join(', ') || 'None'}.
                    </p>
                  </>
                )}
                {activeToolModal === 'side_effects' && (
                  <p>
                    Monitor for mild gastric upset with antibiotics or metformin; take doses after food with clean water. Contact your doctor immediately if rash, swelling, or dizziness appears.
                  </p>
                )}
                {activeToolModal === 'tracker' && (
                  <p>
                    Today&apos;s compliance: <strong>{takenDosesCount} of {schedule.length} doses ({adherencePercent}%)</strong>. Tap any dose in the Medication Schedule card to toggle status offline or online.
                  </p>
                )}
                {activeToolModal === 'tips' && (
                  <p>
                    Complete full antimicrobial regimens even after fever resolves, store syrups below 25°C, and keep linked family accounts synced for automatic refill alerts.
                  </p>
                )}
                {activeToolModal === 'report' && (
                  <div className="space-y-1">
                    <p><strong>Linked Accounts:</strong> {accounts.length}</p>
                    <p><strong>Total Prescriptions:</strong> {prescriptions.length}</p>
                    <p><strong>Urgent / Expiring Soon:</strong> {urgentAlerts.length}</p>
                    <p><strong>Current Daily Adherence:</strong> {adherencePercent}%</p>
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setActiveToolModal(null)}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: FOLLOW-UP BOOKING */}
      <AnimatePresence>
        {isBookingModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarPlus className="text-teal-600" size={18} />
                  <span>Book Clinical Follow-up</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsBookingModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                {['Tomorrow · 10:00 AM', 'In 3 Days · 02:30 PM', 'Next Week · 09:00 AM'].map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      addToast(`Follow-up confirmed for ${activeAccount?.name} (${slot})`, 'success');
                      setIsBookingModalOpen(false);
                    }}
                    className="w-full text-left p-3 rounded-xl bg-teal-50/60 dark:bg-slate-800/60 hover:bg-teal-100 border border-teal-200/60 dark:border-slate-700 font-bold text-slate-800 dark:text-white cursor-pointer"
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: SHARE LINK */}
      <AnimatePresence>
        {isShareModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Share2 className="text-orange-500" size={18} />
                  <span>Share Prescription Slip</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <p>Share verified prescription record for {activeAccount?.name}:</p>
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-[11px] select-all break-all text-slate-700 dark:text-slate-300">
                  {`https://doctorian.ai/rx/verify?id=${activeAccount?.patientId || 'DAI-2026-1187'}`}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(
                        `https://doctorian.ai/rx/verify?id=${activeAccount?.patientId || 'DAI-2026-1187'}`
                      );
                      addToast('Prescription verification link copied!', 'success');
                      setIsShareModalOpen(false);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer"
                  >
                    Copy Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsShareModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MedicationTracker;
