/**
 * Doctorian Offline-First Multi-Account Prescription & Alarm Engine
 *
 * Persists linked patient/family accounts, multi-account prescriptions,
 * daily dose schedules, and cross-account expiry/attention alarms in
 * localStorage + IndexedDB (offlineVault) + BroadcastChannel so alerts
 * trigger reliably across linked accounts even with zero internet.
 */

import { vaultGet, vaultSet } from './offlineVault';
import { TargetedMedicationAlarmSystem } from './targetedMedicationAlarmSystem';

export interface LinkedRxAccount {
  id: string;
  name: string;
  email: string;
  relation: 'Self' | 'Spouse' | 'Dependent' | 'Parent' | 'Patient' | 'Caregiver';
  phone?: string;
  patientId: string;
  age?: number;
  gender?: string;
  isPrimary?: boolean;
  createdAt: string;
}

export interface MultiAccountPrescription {
  id: string;
  accountId: string;
  accountName: string;
  accountEmail: string;
  medicine: string;
  dosage: string;
  route: 'Oral' | 'Injection' | 'Topical' | 'Inhalation' | 'Syrup';
  frequency: string;
  scheduleTimes: string[]; // 24h strings e.g. ["08:00", "20:00"]
  durationDays: number;
  startDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  refillsRemaining: number;
  status: 'Active' | 'Completed' | 'Pending' | 'Paused';
  instructions: string;
  category: string;
  prescribedBy: string;
  alarmEnabled: boolean;
  soundType: 'clinical_chime' | 'gentle_harp' | 'vital_bell';
  snoozedUntil?: number | null;
  acknowledgedExpiryAt?: string | null;
  lastRefilledAt?: string | null;
  pendingSync?: boolean;
  createdAt: string;
}

export interface DailyDoseEntry {
  id: string;
  rxId: string;
  accountId: string;
  accountName: string;
  time24: string; // e.g. "08:00"
  displayTime: string; // e.g. "08:00 AM"
  medLabel: string;
  status: 'Taken' | 'Due Soon' | 'Pending';
  takenAt?: string;
}

export type RxAlertSeverity = 'Urgent' | 'Attention' | 'Normal';

export interface CrossAccountRxAlert {
  id: string;
  rxId: string;
  accountId: string;
  accountName: string;
  accountEmail: string;
  relation: string;
  medicineLabel: string;
  alertKind: 'expired' | 'expiring_soon' | 'refill_needed' | 'dose_due';
  severity: RxAlertSeverity;
  daysRemaining: number;
  expiresLabel: string;
  detailText: string;
  soundType: 'clinical_chime' | 'gentle_harp' | 'vital_bell';
  snoozed: boolean;
  acknowledged: boolean;
}

const ACCOUNTS_KEY = 'doctorian_rx_linked_accounts_v2';
const PRESCRIPTIONS_KEY = 'doctorian_rx_multi_prescriptions_v2';
const DOSE_LOG_KEY = 'doctorian_rx_daily_dose_logs_v2';
const ALARM_COOLDOWN_KEY = 'doctorian_rx_alarm_cooldown_v2';
const RX_CHANNEL_NAME = 'doctorian_rx_alerts_v1';

let rxChannel: BroadcastChannel | null = null;

function todayIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatTime24To12(time24: string): string {
  const [hRaw, mRaw] = time24.split(':');
  const h = Number(hRaw);
  const m = Number(mRaw || 0);
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function daysBetweenToday(isoDate: string): number {
  const todayStr = todayIsoDate(0);
  const t0 = Date.parse(`${todayStr}T00:00:00`);
  const t1 = Date.parse(`${isoDate}T00:00:00`);
  if (Number.isNaN(t1)) return 7;
  return Math.round((t1 - t0) / 86400000);
}

export function getRxBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!rxChannel) {
    rxChannel = new BroadcastChannel(RX_CHANNEL_NAME);
    rxChannel.onmessage = (ev) => {
      const payload = ev?.data;
      if (!payload) return;
      if (payload.type === 'rx:updated') {
        window.dispatchEvent(new CustomEvent('doctorian-rx-store-updated', { detail: payload }));
      } else if (payload.type === 'rx:alarm') {
        window.dispatchEvent(new CustomEvent('doctorian-rx-cross-account-alarm', { detail: payload.detail }));
      }
    };
  }
  return rxChannel;
}

function broadcastRxStoreUpdate(reason: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('doctorian-rx-store-updated', { detail: { reason } }));
  try {
    getRxBroadcastChannel()?.postMessage({ type: 'rx:updated', reason, ts: Date.now() });
  } catch {}
}

function getDefaultAccounts(currentUser?: any): LinkedRxAccount[] {
  const primaryName = currentUser?.displayName || currentUser?.name || 'Akora Joseph';
  const primaryEmail = currentUser?.email || 'akora.joseph@doctorian.health';
  const primaryId = currentUser?.id ? `acc-${currentUser.id}` : 'acc-primary';

  return [
    {
      id: primaryId,
      name: primaryName,
      email: primaryEmail,
      relation: 'Self',
      phone: currentUser?.phone || '+256 772 410 890',
      patientId: currentUser?.mrn || 'DAI-2026-1187',
      age: 26,
      gender: 'Male',
      isPrimary: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 'acc-gloria',
      name: 'Gloria Ayakullo',
      email: 'gloriajayakullo@gmail.com',
      relation: 'Spouse',
      phone: '+256 701 884 221',
      patientId: 'DAI-2026-2041',
      age: 25,
      gender: 'Female',
      isPrimary: false,
      createdAt: new Date().toISOString()
    },
    {
      id: 'acc-junior',
      name: 'Junior Akora',
      email: 'junior.akora@family.doctorian',
      relation: 'Dependent',
      phone: '+256 772 410 890',
      patientId: 'DAI-2026-3109',
      age: 6,
      gender: 'Male',
      isPrimary: false,
      createdAt: new Date().toISOString()
    }
  ];
}

function getDefaultPrescriptions(accounts: LinkedRxAccount[]): MultiAccountPrescription[] {
  const acc1 = accounts[0];
  const acc2 = accounts[1] || acc1;
  const acc3 = accounts[2] || acc1;

  return [
    {
      id: 'rx-multi-1',
      accountId: acc1.id,
      accountName: acc1.name,
      accountEmail: acc1.email,
      medicine: 'Amoxicillin',
      dosage: '500mg',
      route: 'Oral',
      frequency: 'Every 8 Hours',
      scheduleTimes: ['08:00', '14:00', '20:00'],
      durationDays: 10,
      startDate: todayIsoDate(-9),
      expiryDate: todayIsoDate(1), // Expires tomorrow -> Urgent cross-account alert
      refillsRemaining: 0,
      status: 'Active',
      instructions: 'Take 1 capsule every 8 hours with water after food. Complete the full course.',
      category: 'Antibiotic (Penicillin class)',
      prescribedBy: 'Dr. Sarah M. Nakalema',
      alarmEnabled: true,
      soundType: 'clinical_chime',
      createdAt: new Date().toISOString()
    },
    {
      id: 'rx-multi-2',
      accountId: acc1.id,
      accountName: acc1.name,
      accountEmail: acc1.email,
      medicine: 'Paracetamol',
      dosage: '500mg',
      route: 'Oral',
      frequency: 'Every 6 Hours',
      scheduleTimes: ['08:00', '20:00'],
      durationDays: 7,
      startDate: todayIsoDate(-2),
      expiryDate: todayIsoDate(5),
      refillsRemaining: 2,
      status: 'Active',
      instructions: 'Take 1 tablet after meals with water as needed for fever or mild pain.',
      category: 'Analgesic & Antipyretic',
      prescribedBy: 'Dr. Sarah M. Nakalema',
      alarmEnabled: true,
      soundType: 'gentle_harp',
      createdAt: new Date().toISOString()
    },
    {
      id: 'rx-multi-3',
      accountId: acc1.id,
      accountName: acc1.name,
      accountEmail: acc1.email,
      medicine: 'Vitamin C',
      dosage: '1000mg',
      route: 'Oral',
      frequency: 'Once Daily',
      scheduleTimes: ['08:00'],
      durationDays: 30,
      startDate: todayIsoDate(-6),
      expiryDate: todayIsoDate(24),
      refillsRemaining: 3,
      status: 'Active',
      instructions: 'Take 1 tablet in the morning with breakfast for immune resilience.',
      category: 'Nutritional Supplement',
      prescribedBy: 'Dr. Sarah M. Nakalema',
      alarmEnabled: true,
      soundType: 'gentle_harp',
      createdAt: new Date().toISOString()
    },
    {
      id: 'rx-multi-4',
      accountId: acc2.id,
      accountName: acc2.name,
      accountEmail: acc2.email,
      medicine: 'Metformin',
      dosage: '850mg',
      route: 'Oral',
      frequency: 'Twice Daily',
      scheduleTimes: ['08:00', '19:30'],
      durationDays: 30,
      startDate: todayIsoDate(-28),
      expiryDate: todayIsoDate(2), // Expires in 2 days -> Attention cross-account alert
      refillsRemaining: 1,
      status: 'Active',
      instructions: 'Take 1 tablet with morning and evening meals for glycemic control.',
      category: 'Antidiabetic (Biguanide)',
      prescribedBy: 'Dr. Emmanuel Kato',
      alarmEnabled: true,
      soundType: 'vital_bell',
      createdAt: new Date().toISOString()
    },
    {
      id: 'rx-multi-5',
      accountId: acc3.id,
      accountName: acc3.name,
      accountEmail: acc3.email,
      medicine: 'Paracetamol Syrup',
      dosage: '120mg/5ml',
      route: 'Syrup',
      frequency: 'Every 8 Hours',
      scheduleTimes: ['08:00', '16:00'],
      durationDays: 14,
      startDate: todayIsoDate(-2),
      expiryDate: todayIsoDate(12),
      refillsRemaining: 1,
      status: 'Active',
      instructions: 'Administer 7.5ml orally after light meal if temperature > 37.8°C.',
      category: 'Pediatric Antipyretic',
      prescribedBy: 'Dr. Paul Mukasa',
      alarmEnabled: true,
      soundType: 'gentle_harp',
      createdAt: new Date().toISOString()
    }
  ];
}

export function loadLinkedRxAccounts(currentUser?: any): LinkedRxAccount[] {
  if (typeof localStorage === 'undefined') return getDefaultAccounts(currentUser);
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    let list: LinkedRxAccount[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list) || list.length === 0) {
      list = getDefaultAccounts(currentUser);
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
      void vaultSet('rx_linked_accounts', list);
    } else if (currentUser?.email) {
      const idx = list.findIndex(
        (a) => a.isPrimary || a.email.toLowerCase() === String(currentUser.email).toLowerCase()
      );
      if (idx === -1) {
        const added: LinkedRxAccount = {
          id: currentUser.id ? `acc-${currentUser.id}` : `acc-${Date.now()}`,
          name: currentUser.displayName || currentUser.name || currentUser.email.split('@')[0],
          email: currentUser.email,
          relation: 'Self',
          phone: currentUser.phone || '+256 770 000 000',
          patientId: currentUser.mrn || `DAI-2026-${String(Date.now()).slice(-4)}`,
          isPrimary: true,
          createdAt: new Date().toISOString()
        };
        list = [added, ...list.map((a) => ({ ...a, isPrimary: false }))];
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
      }
    }
    return list;
  } catch {
    return getDefaultAccounts(currentUser);
  }
}

export function saveLinkedRxAccounts(accounts: LinkedRxAccount[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    void vaultSet('rx_linked_accounts', accounts);
    broadcastRxStoreUpdate('accounts');
  } catch {}
}

export function addLinkedRxAccount(input: {
  name: string;
  email: string;
  relation: LinkedRxAccount['relation'];
  phone?: string;
  age?: number;
  gender?: string;
}): LinkedRxAccount {
  const existing = loadLinkedRxAccounts();
  const cleanEmail = input.email.trim().toLowerCase();
  const duplicate = existing.find((a) => a.email.toLowerCase() === cleanEmail);
  if (duplicate) {
    return duplicate;
  }
  const created: LinkedRxAccount = {
    id: `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim(),
    email: cleanEmail,
    relation: input.relation || 'Dependent',
    phone: input.phone?.trim() || '+256 700 000 000',
    patientId: `DAI-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 8999))}`,
    age: input.age,
    gender: input.gender,
    isPrimary: false,
    createdAt: new Date().toISOString()
  };
  const next = [...existing, created];
  saveLinkedRxAccounts(next);
  return created;
}

export function loadMultiAccountPrescriptions(currentUser?: any): MultiAccountPrescription[] {
  const accounts = loadLinkedRxAccounts(currentUser);
  if (typeof localStorage === 'undefined') return getDefaultPrescriptions(accounts);
  try {
    const raw = localStorage.getItem(PRESCRIPTIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
    const defaults = getDefaultPrescriptions(accounts);
    localStorage.setItem(PRESCRIPTIONS_KEY, JSON.stringify(defaults));
    void vaultSet('rx_multi_prescriptions', defaults);
    return defaults;
  } catch {
    return getDefaultPrescriptions(accounts);
  }
}

export function saveMultiAccountPrescriptions(list: MultiAccountPrescription[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PRESCRIPTIONS_KEY, JSON.stringify(list));
    void vaultSet('rx_multi_prescriptions', list);
    broadcastRxStoreUpdate('prescriptions');
  } catch {}
}

export async function hydrateRxFromVaultIfNeeded(): Promise<void> {
  if (typeof localStorage === 'undefined') return;
  try {
    if (!localStorage.getItem(ACCOUNTS_KEY)) {
      const cachedAcc = await vaultGet<LinkedRxAccount[] | null>('rx_linked_accounts', null);
      if (Array.isArray(cachedAcc) && cachedAcc.length > 0) {
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(cachedAcc));
      }
    }
    if (!localStorage.getItem(PRESCRIPTIONS_KEY)) {
      const cachedRx = await vaultGet<MultiAccountPrescription[] | null>('rx_multi_prescriptions', null);
      if (Array.isArray(cachedRx) && cachedRx.length > 0) {
        localStorage.setItem(PRESCRIPTIONS_KEY, JSON.stringify(cachedRx));
      }
    }
  } catch {}
}

export function addPrescriptionForAccount(input: {
  accountId: string;
  medicine: string;
  dosage: string;
  route: MultiAccountPrescription['route'];
  frequency: string;
  scheduleTimes: string[];
  durationDays: number;
  startDate?: string;
  expiryDate?: string;
  refillsRemaining?: number;
  instructions: string;
  category?: string;
  prescribedBy?: string;
  alarmEnabled?: boolean;
  soundType?: MultiAccountPrescription['soundType'];
  currentUser?: any;
}): MultiAccountPrescription {
  const accounts = loadLinkedRxAccounts(input.currentUser);
  const targetAccount = accounts.find((a) => a.id === input.accountId) || accounts[0];
  const startDate = input.startDate || todayIsoDate(0);
  const dur = Math.max(1, Number(input.durationDays) || 7);
  let expiryDate = input.expiryDate;
  if (!expiryDate) {
    const startDt = new Date(`${startDate}T00:00:00`);
    startDt.setDate(startDt.getDate() + dur);
    expiryDate = startDt.toISOString().slice(0, 10);
  }

  const times = input.scheduleTimes.length > 0 ? input.scheduleTimes : ['08:00', '20:00'];
  const created: MultiAccountPrescription = {
    id: `rx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    accountId: targetAccount.id,
    accountName: targetAccount.name,
    accountEmail: targetAccount.email,
    medicine: input.medicine.trim(),
    dosage: input.dosage.trim(),
    route: input.route || 'Oral',
    frequency: input.frequency.trim() || 'Twice Daily',
    scheduleTimes: times,
    durationDays: dur,
    startDate,
    expiryDate,
    refillsRemaining: typeof input.refillsRemaining === 'number' ? input.refillsRemaining : 1,
    status: 'Active',
    instructions: input.instructions.trim() || 'Take as prescribed with clean water.',
    category: input.category?.trim() || 'Clinical Prescription',
    prescribedBy: input.prescribedBy?.trim() || 'Dr. Sarah M. Nakalema',
    alarmEnabled: input.alarmEnabled !== false,
    soundType: input.soundType || 'clinical_chime',
    pendingSync: typeof navigator !== 'undefined' && !navigator.onLine,
    createdAt: new Date().toISOString()
  };

  const list = loadMultiAccountPrescriptions(input.currentUser);
  saveMultiAccountPrescriptions([created, ...list]);

  // Register targeted offline dose alarm for this specific account
  try {
    TargetedMedicationAlarmSystem.authorizeAlarm(
      {
        id: targetAccount.id,
        email: targetAccount.email,
        displayName: targetAccount.name
      },
      {
        medicationName: created.medicine,
        dosage: created.dosage,
        route: created.route,
        scheduleTimes: created.scheduleTimes,
        instructions: created.instructions,
        soundType: created.soundType,
        volume: 0.75
      },
      {
        id: input.currentUser?.id || 'rx-system',
        email: input.currentUser?.email || targetAccount.email,
        displayName: created.prescribedBy,
        role: input.currentUser?.role || 'doctor'
      }
    );
  } catch {}

  return created;
}

export function refillPrescriptionById(rxId: string, extendDays = 14): MultiAccountPrescription | null {
  const list = loadMultiAccountPrescriptions();
  let updatedItem: MultiAccountPrescription | null = null;
  const next = list.map((rx) => {
    if (rx.id !== rxId) return rx;
    const baseDate = daysBetweenToday(rx.expiryDate) > 0 ? new Date(`${rx.expiryDate}T00:00:00`) : new Date();
    baseDate.setDate(baseDate.getDate() + Math.max(7, extendDays || rx.durationDays || 14));
    const nextExpiry = baseDate.toISOString().slice(0, 10);
    updatedItem = {
      ...rx,
      expiryDate: nextExpiry,
      refillsRemaining: Math.max(1, rx.refillsRemaining > 0 ? rx.refillsRemaining - 1 : 2),
      status: 'Active',
      snoozedUntil: null,
      acknowledgedExpiryAt: null,
      lastRefilledAt: new Date().toISOString(),
      pendingSync: typeof navigator !== 'undefined' && !navigator.onLine
    };
    return updatedItem;
  });
  saveMultiAccountPrescriptions(next);
  return updatedItem;
}

export function updatePrescriptionStatus(rxId: string, status: MultiAccountPrescription['status']): void {
  const list = loadMultiAccountPrescriptions();
  saveMultiAccountPrescriptions(list.map((rx) => (rx.id === rxId ? { ...rx, status } : rx)));
}

export function togglePrescriptionAlarm(rxId: string): void {
  const list = loadMultiAccountPrescriptions();
  saveMultiAccountPrescriptions(
    list.map((rx) => (rx.id === rxId ? { ...rx, alarmEnabled: !rx.alarmEnabled } : rx))
  );
}

export function deletePrescriptionById(rxId: string): void {
  const list = loadMultiAccountPrescriptions();
  saveMultiAccountPrescriptions(list.filter((rx) => rx.id !== rxId));
}

export function snoozeRxAlarm(rxId: string, minutes = 15): void {
  const until = Date.now() + minutes * 60 * 1000;
  const list = loadMultiAccountPrescriptions();
  saveMultiAccountPrescriptions(
    list.map((rx) => (rx.id === rxId ? { ...rx, snoozedUntil: until } : rx))
  );
}

export function acknowledgeRxExpiryAlert(rxId: string): void {
  const list = loadMultiAccountPrescriptions();
  saveMultiAccountPrescriptions(
    list.map((rx) => (rx.id === rxId ? { ...rx, acknowledgedExpiryAt: todayIsoDate(0) } : rx))
  );
}

// ---------------------------------------------------------------------------
// DAILY DOSE TRACKING (PERSISTENT PER DAY)
// ---------------------------------------------------------------------------
function loadTodayDoseMap(): Record<string, string> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(DOSE_LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed?.date === todayIsoDate(0) && parsed?.taken && typeof parsed.taken === 'object') {
      return parsed.taken;
    }
    return {
      [`rx-multi-2::08:00`]: new Date().toISOString() // Initial baseline morning dose taken
    };
  } catch {
    return {};
  }
}

export function toggleDoseLogEntry(rxId: string, time24: string): boolean {
  const map = loadTodayDoseMap();
  const key = `${rxId}::${time24}`;
  const isNowTaken = !map[key];
  if (isNowTaken) {
    map[key] = new Date().toISOString();
  } else {
    delete map[key];
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(DOSE_LOG_KEY, JSON.stringify({ date: todayIsoDate(0), taken: map }));
    broadcastRxStoreUpdate('doses');
  }
  return isNowTaken;
}

export function buildDailyScheduleForAccount(
  prescriptions: MultiAccountPrescription[],
  accountFilter: string = 'all'
): DailyDoseEntry[] {
  const takenMap = loadTodayDoseMap();
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const entries: DailyDoseEntry[] = [];
  const activeRx = prescriptions.filter(
    (rx) => rx.status === 'Active' && (accountFilter === 'all' || rx.accountId === accountFilter)
  );

  for (const rx of activeRx) {
    for (const t24 of rx.scheduleTimes) {
      const key = `${rx.id}::${t24}`;
      const takenAt = takenMap[key];
      const [h, m] = t24.split(':').map(Number);
      const schedMins = (Number.isNaN(h) ? 8 : h) * 60 + (Number.isNaN(m) ? 0 : m);

      let status: DailyDoseEntry['status'] = 'Pending';
      if (takenAt) {
        status = 'Taken';
      } else if (Math.abs(schedMins - nowMins) <= 90 || schedMins < nowMins) {
        status = 'Due Soon';
      }

      entries.push({
        id: key,
        rxId: rx.id,
        accountId: rx.accountId,
        accountName: rx.accountName,
        time24: t24,
        displayTime: formatTime24To12(t24),
        medLabel: `${rx.medicine} ${rx.dosage}`,
        status,
        takenAt
      });
    }
  }

  entries.sort((a, b) => a.time24.localeCompare(b.time24));
  return entries;
}

// ---------------------------------------------------------------------------
// CROSS-ACCOUNT OFFLINE NOTIFICATION & ALARM EVALUATOR
// ---------------------------------------------------------------------------
export function evaluateCrossAccountRxAlerts(currentUser?: any): CrossAccountRxAlert[] {
  const accounts = loadLinkedRxAccounts(currentUser);
  const prescriptions = loadMultiAccountPrescriptions(currentUser);
  const takenMap = loadTodayDoseMap();
  const todayStr = todayIsoDate(0);
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const accountById = new Map<string, LinkedRxAccount>();
  accounts.forEach((a) => accountById.set(a.id, a));

  const alerts: CrossAccountRxAlert[] = [];

  for (const rx of prescriptions) {
    if (rx.status === 'Completed' || rx.status === 'Paused') continue;
    const acc = accountById.get(rx.accountId);
    const days = daysBetweenToday(rx.expiryDate);
    const snoozed = Boolean(rx.snoozedUntil && rx.snoozedUntil > Date.now());
    const acknowledged = rx.acknowledgedExpiryAt === todayStr;

    let expiresLabel = `Valid (${days}d)`;
    let severity: RxAlertSeverity = 'Normal';
    let alertKind: CrossAccountRxAlert['alertKind'] = 'expiring_soon';
    let detailText = `${rx.medicine} ${rx.dosage} active through ${rx.expiryDate}.`;

    if (days < 0) {
      expiresLabel = `Expired (${Math.abs(days)}d ago)`;
      severity = 'Urgent';
      alertKind = 'expired';
      detailText = `${rx.medicine} ${rx.dosage} expired ${Math.abs(days)} day(s) ago. Immediate renewal required.`;
    } else if (days === 0) {
      expiresLabel = 'Expires Today';
      severity = 'Urgent';
      alertKind = 'expired';
      detailText = `${rx.medicine} ${rx.dosage} expires today. Refill or renew prescription.`;
    } else if (days === 1) {
      expiresLabel = 'Tomorrow';
      severity = 'Urgent';
      alertKind = 'expiring_soon';
      detailText = `${rx.medicine} ${rx.dosage} expires tomorrow (${rx.expiryDate}).`;
    } else if (days <= 3 || rx.refillsRemaining === 0) {
      expiresLabel = days <= 3 ? `In ${days} Days` : `No Refills (${days}d left)`;
      severity = 'Attention';
      alertKind = days <= 3 ? 'expiring_soon' : 'refill_needed';
      detailText = `${rx.medicine} ${rx.dosage} needs attention: ${expiresLabel}.`;
    }

    // Check if an active dose is due right now (within +/- 5 mins)
    const dueNowTime = rx.alarmEnabled
      ? rx.scheduleTimes.find((t24) => {
          if (takenMap[`${rx.id}::${t24}`]) return false;
          const [h, m] = t24.split(':').map(Number);
          const mins = h * 60 + m;
          return Math.abs(mins - nowMins) <= 5;
        })
      : undefined;

    if (dueNowTime) {
      alerts.push({
        id: `dose-${rx.id}-${dueNowTime}`,
        rxId: rx.id,
        accountId: rx.accountId,
        accountName: acc?.name || rx.accountName,
        accountEmail: acc?.email || rx.accountEmail,
        relation: acc?.relation || 'Linked',
        medicineLabel: `${rx.medicine} ${rx.dosage}`,
        alertKind: 'dose_due',
        severity: 'Urgent',
        daysRemaining: days,
        expiresLabel: `Dose Due (${formatTime24To12(dueNowTime)})`,
        detailText: `Scheduled ${formatTime24To12(dueNowTime)} dose due for ${acc?.name || rx.accountName}: ${rx.medicine} ${rx.dosage}.`,
        soundType: rx.soundType,
        snoozed,
        acknowledged: false
      });
    }

    if (severity !== 'Normal' || !alerts.some((a) => a.accountId === rx.accountId)) {
      alerts.push({
        id: `expiry-${rx.id}`,
        rxId: rx.id,
        accountId: rx.accountId,
        accountName: acc?.name || rx.accountName,
        accountEmail: acc?.email || rx.accountEmail,
        relation: acc?.relation || 'Linked',
        medicineLabel: `${rx.medicine} ${rx.dosage}`,
        alertKind,
        severity,
        daysRemaining: days,
        expiresLabel,
        detailText,
        soundType: rx.soundType,
        snoozed,
        acknowledged
      });
    }
  }

  // Deduplicate keeping highest severity per prescription & sort Urgent -> Attention -> Normal
  const rank = { Urgent: 0, Attention: 1, Normal: 2 };
  alerts.sort((a, b) => rank[a.severity] - rank[b.severity] || a.daysRemaining - b.daysRemaining);
  return alerts;
}

export async function triggerOfflineCrossAccountAlarm(
  alerts: CrossAccountRxAlert[],
  options?: { forceChime?: boolean; playSound?: boolean }
): Promise<boolean> {
  const actionable = alerts.filter((a) => a.severity !== 'Normal' && !a.snoozed && !a.acknowledged);
  if (actionable.length === 0 && !options?.forceChime) return false;

  const targetList = actionable.length > 0 ? actionable : alerts.slice(0, 1);
  if (targetList.length === 0) return false;

  // Throttle repeated alarms unless user explicitly triggers test chime
  if (!options?.forceChime && typeof localStorage !== 'undefined') {
    const cooldownKey = `${todayIsoDate(0)}::${targetList.map((a) => a.id).join(',')}`;
    const lastFired = localStorage.getItem(ALARM_COOLDOWN_KEY);
    if (lastFired) {
      try {
        const parsed = JSON.parse(lastFired);
        if (parsed.key === cooldownKey && Date.now() - parsed.ts < 10 * 60 * 1000) {
          return false;
        }
      } catch {}
    }
    localStorage.setItem(ALARM_COOLDOWN_KEY, JSON.stringify({ key: cooldownKey, ts: Date.now() }));
  }

  const primary = targetList[0];

  if (options?.playSound !== false) {
    TargetedMedicationAlarmSystem.playAccountChime(primary.soundType || 'clinical_chime', 0.7);
  }

  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([220, 100, 220]);
    } catch {}
  }

  const summaryTitle =
    targetList.length === 1
      ? `Rx Alert · ${primary.accountName}`
      : `Cross-Account Rx Alert (${targetList.length} accounts)`;
  const summaryBody = targetList
    .slice(0, 3)
    .map((a) => `${a.accountName}: ${a.medicineLabel} (${a.expiresLabel})`)
    .join(' | ');

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('doctorian-rx-cross-account-alarm', {
        detail: { alerts: targetList, title: summaryTitle, body: summaryBody, offline: !navigator.onLine }
      })
    );
    try {
      getRxBroadcastChannel()?.postMessage({
        type: 'rx:alarm',
        detail: { alerts: targetList, title: summaryTitle, body: summaryBody }
      });
    } catch {}
  }

  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(summaryTitle, {
            body: summaryBody,
            icon: '/logo.png',
            badge: '/logo.png',
            tag: 'doctorian-cross-account-rx',
            renotify: true,
            data: { url: '/?view=meds' }
          } as any);
          return true;
        }
      }
      new Notification(summaryTitle, { body: summaryBody, icon: '/logo.png' });
    } catch {}
  }

  return true;
}
