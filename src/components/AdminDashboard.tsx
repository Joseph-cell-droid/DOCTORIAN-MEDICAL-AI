import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  Search,
  Shield,
  Activity,
  Database,
  RefreshCw,
  AlertTriangle,
  Sliders,
  HardDrive,
  Wifi,
  X,
  UserCheck,
  Zap,
  Layers,
  ShieldCheck,
  Server,
  UserPlus,
  Radio,
  Download,
  Trash2,
  LogOut,
  Megaphone,
  Edit3,
  Cpu,
  Lock,
  ExternalLink,
  BarChart3,
  LayoutGrid,
  Fingerprint,
  Smartphone,
  Stethoscope,
  Pill,
  FileText,
  Ambulance,
  MessageSquare,
  Compass,
  Brain,
  Dna,
  CreditCard,
  Code2,
  CalendarClock,
  CheckCircle2,
  Mic,
  Watch,
  KeyRound
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { startRegistration } from '@simplewebauthn/browser';
import { api, probeServerConnection, User } from '../api';
import { useArduinoContext } from '../ArduinoContext';
import {
  getOperationsConfig,
  saveOperationsConfig,
  resetOperationsConfig,
  AppOperationsConfig,
  OPERATIONS_CONFIG_EVENT
} from '../utils/appOperationsConfig';
import { prefetchAllAppModules } from '../utils/offlineModulePreloader';
import {
  getNeuralConnectionState,
  reconnectNeuralMeshClient
} from '../utils/neuralClient';
import { HospitalAiModelManager } from './HospitalAiModelManager';

interface AdminDashboardProps {
  addToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onNavigate?: (view: string) => void;
  currentUser?: User | null;
  onLockConsole?: () => void;
}

type AdminTab =
  | 'overview'
  | 'subsystems'
  | 'analytics'
  | 'users'
  | 'controls'
  | 'models'
  | 'security';

interface ModuleControlState {
  id: string;
  name: string;
  category: string;
  route: string;
  desc: string;
  enabled: boolean;
  maintenance: boolean;
}

const EXCLUSIVE_ADMIN_EMAIL = 'josephhaxzy@gmail.com';
const ADMIN_MODULES_STORAGE_KEY = 'doctorian_admin_module_controls';

const DEFAULT_MODULE_CONTROLS: ModuleControlState[] = [
  { id: 'ai_nexus', name: 'Medical AI & Consultation', category: 'Intelligence', route: 'ai_nexus', desc: 'Clinical reasoning, guideline grounding, and voice assist.', enabled: true, maintenance: false },
  { id: 'biomatic', name: 'Marathon Search & Research Hub', category: 'Search', route: 'biomatic', desc: 'Deep multi-source web research, offline pools, and dictionaries.', enabled: true, maintenance: false },
  { id: 'monitor', name: 'Bio-Telemetry & ECG Monitor', category: 'Biometrics', route: 'monitor', desc: 'Arduino, BLE, wearable, and live patient telemetry.', enabled: true, maintenance: false },
  { id: 'smart_watch', name: 'Wearable Biometric Bridge', category: 'Wearables', route: 'smart_watch', desc: 'Continuous SpO2, heart rate, and ambulatory vitals sync.', enabled: true, maintenance: false },
  { id: 'diagnostic_lab', name: 'Diagnostic Laboratory', category: 'Pathology', route: 'diagnostic_lab', desc: 'Lab order intake, microscopy imaging, and critical flags.', enabled: true, maintenance: false },
  { id: 'ambient_scribe', name: 'Ambient Clinical Scribe', category: 'Clinical AI', route: 'ambient_scribe', desc: 'Automated clinical encounter transcription & SOAP drafting.', enabled: true, maintenance: false },
  { id: 'app_medics', name: 'E-Pharmacy & Medics', category: 'Dispensary', route: 'app_medics', desc: 'Prescription dispensing, stock control, and MoMo orders.', enabled: true, maintenance: false },
  { id: 'meds', name: 'Medication & Dosage Engine', category: 'Pharmacy', route: 'meds', desc: 'Adherence tracking, contraindication checks, and schedules.', enabled: true, maintenance: false },
  { id: 'server_network', name: 'WhatsApp-Style Clinical Chat', category: 'Comms', route: 'server_network', desc: 'Real-time team messaging, voice calls, media, and offline queue.', enabled: true, maintenance: false },
  { id: 'records', name: 'Electronic Health Records Vault', category: 'EHR', route: 'records', desc: 'Longitudinal patient records, uploads, and encrypted vault.', enabled: true, maintenance: false },
  { id: 'emergency', name: 'Emergency SOS & Dispatch', category: 'Triage', route: 'emergency', desc: 'Emergency dispatch, referral routing, and triage escalation.', enabled: true, maintenance: false },
  { id: 'gsm_sms_gateway', name: 'GSM Hardware SMS Gateway', category: 'Telecom', route: 'gsm_sms_gateway', desc: 'USB GSM modem alerts & rural SMS delivery pipeline.', enabled: true, maintenance: false },
  { id: 'doctors_dashboard', name: 'Physician Clinical Workstation', category: 'Staff', route: 'doctors_dashboard', desc: 'Wards, beds, rounding desk, and e-prescribing.', enabled: true, maintenance: false },
  { id: 'clinical_roadmap', name: 'Appointments & Clinical Roadmap', category: 'Scheduling', route: 'clinical_roadmap', desc: 'Patient booking timelines, referrals, and follow-up tracking.', enabled: true, maintenance: false },
  { id: 'biosecurity', name: 'Bio-Security & Audit Shield', category: 'Security', route: 'biosecurity', desc: 'Hash-chain integrity audit and session monitoring.', enabled: true, maintenance: false },
  { id: 'billing', name: 'Billing, MoMo & Credits Ledger', category: 'Finance', route: 'billing', desc: 'Revenue ledger, SMS credits, and storage quotas.', enabled: true, maintenance: false }
];

const ROLE_OPTIONS = [
  'patient',
  'doctor',
  'nurse',
  'laboratory',
  'pharmacist',
  'hospital_admin',
  'admin'
] as const;

const TOGGLE_LABELS: Array<{ key: keyof AppOperationsConfig['toggles']; label: string; desc: string }> = [
  { key: 'arduinoTelemetry', label: 'Hardware Telemetry Bridge', desc: 'Stream live Arduino/USB vital sensors into monitors.' },
  { key: 'aiVoiceConsultation', label: 'AI Voice Consultation', desc: 'Enable speech capture and spoken clinical responses.' },
  { key: 'hourlyHealthTips', label: 'Periodic Wellness Tips', desc: 'Show timed daily health guidance notifications.' },
  { key: 'biometricSafeAlerts', label: 'Biometric Threshold Alerts', desc: 'Trigger visual alerts when vitals cross safe limits.' },
  { key: 'vitalAudioSonifier', label: 'Vital Audio Sonifier', desc: 'Play subtle pulse tones during active telemetry.' },
  { key: 'offlineVaultSync', label: 'Offline Vault Sync', desc: 'Queue updates locally when offline and auto-sync.' },
  { key: 'strict2FA', label: 'Strict MFA Policy', desc: 'Require extra verification on sensitive admin actions.' },
  { key: 'hapticFeedback', label: 'Haptic Touch Feedback', desc: 'Vibrate softly on supported mobile devices.' },
  { key: 'ugandaMOHGuidelines', label: 'Uganda MOH Guidelines', desc: 'Prioritize UCG & MOH references for clinical queries.' },
  { key: 'deviceAutoRecognition', label: 'Device Auto-Recognition', desc: 'Identify returning trusted browser/device profiles.' },
  { key: 'heavyIntelligenceSuiteCached', label: 'Cache Offline Modules', desc: 'Keep core scripts and knowledge assets cached locally.' }
];

const PIE_COLORS = ['#4f46e5', '#0d9488', '#f59e0b', '#e11d48', '#0284c7', '#8b5cf6'];

function formatUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatDateTime(value?: string | number | null): string {
  if (!value) return 'Never';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatUgx(amount: number): string {
  return `UGX ${Math.round(amount || 0).toLocaleString()}`;
}

function getRoleBadgeClass(role: string): string {
  switch (role) {
    case 'admin':
    case 'hospital_admin':
      return 'bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-500/20 dark:text-indigo-200 dark:border-indigo-500/50';
    case 'doctor':
    case 'nurse':
      return 'bg-teal-100 text-teal-800 border-teal-300 dark:bg-teal-500/20 dark:text-teal-200 dark:border-teal-500/50';
    case 'laboratory':
    case 'pharmacist':
      return 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-500/50';
    default:
      return 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600';
  }
}

function getStatusTextClass(status: string): string {
  if (status === 'active') return 'text-emerald-700 dark:text-emerald-300';
  if (status === 'suspended') return 'text-rose-700 dark:text-rose-300';
  return 'text-amber-700 dark:text-amber-300';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  addToast,
  onNavigate,
  currentUser,
  onLockConsole
}) => {
  const arduino = useArduinoContext();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Live Overview, Connections & Deep Analytics
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof api.admin.overview>> | null>(null);
  const [analytics, setAnalytics] = useState<Awaited<ReturnType<typeof api.admin.analytics>> | null>(null);
  const [connections, setConnections] = useState<any>(null);
  const [adminSession, setAdminSession] = useState<Awaited<ReturnType<typeof api.adminAuth.sessionStatus>> | null>(null);
  const [probeResult, setProbeResult] = useState<{ ok: boolean; latencyMs?: number; checkedAt: string } | null>(null);
  const [sseTest, setSseTest] = useState<{ running: boolean; ok?: boolean; events?: number; firstFrameMs?: number | null; totalMs?: number }>({ running: false });
  const [controlBusy, setControlBusy] = useState<string | null>(null);
  const [lastControlMsg, setLastControlMsg] = useState<string | null>(null);
  const [neuralState, setNeuralState] = useState(() => getNeuralConnectionState());

  // User Management
  const [users, setUsers] = useState<any[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersGlobalTotal, setUsersGlobalTotal] = useState(0);
  const [usersOnlineTotal, setUsersOnlineTotal] = useState(0);
  const [usersPage, setUsersPage] = useState(1);
  const [usersPages, setUsersPages] = useState(1);
  const [usersBreakdown, setUsersBreakdown] = useState({ patients: 0, doctors: 0, admins: 0, pending: 0 });
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [pendingClinicians, setPendingClinicians] = useState<any[]>([]);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    displayName: '',
    email: '',
    password: '',
    role: 'patient',
    facility: 'Doctorian Network',
    specialty: '',
    phone: '',
    licenseNumber: ''
  });
  const [createBusy, setCreateBusy] = useState(false);

  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    displayName: '',
    role: 'patient',
    status: 'active',
    facility: '',
    specialty: '',
    phone: '',
    licenseNumber: ''
  });
  const [editBusy, setEditBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  // Operations Controls & Modules
  const [opsConfig, setOpsConfig] = useState<AppOperationsConfig>(() => getOperationsConfig());
  const [modules, setModules] = useState<ModuleControlState[]>(() => {
    try {
      const saved = localStorage.getItem(ADMIN_MODULES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_MODULE_CONTROLS;
  });
  const [preloadingOffline, setPreloadingOffline] = useState(false);
  const [subsystemCategoryFilter, setSubsystemCategoryFilter] = useState<string>('all');

  // Security, Passkeys, Broadcasts & Audits
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [securityAlerts, setSecurityAlerts] = useState<any[]>([]);
  const [auditCheckResult, setAuditCheckResult] = useState<any | null>(null);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [newPasskeyLabel, setNewPasskeyLabel] = useState('Secondary Admin Device');
  const [broadcastForm, setBroadcastForm] = useState({
    subject: '',
    content: '',
    priority: 'normal' as 'normal' | 'urgent' | 'stat_emergency',
    targetRole: 'all' as 'all' | 'patient' | 'doctor' | 'nurse' | 'admin',
    channel: 'clinical_alerts' as 'clinical_alerts' | 'neural_mesh' | 'security_alerts'
  });
  const [broadcastBusy, setBroadcastBusy] = useState(false);

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
      addToast?.(msg, type);
    },
    [addToast]
  );

  const loadOverviewAndTelemetry = useCallback(async () => {
    const [ovRes, anRes, connRes, logsRes, pendingRes, secRes, sessRes] = await Promise.allSettled([
      api.admin.overview(),
      api.admin.analytics(),
      api.admin.connectionsSummary(),
      api.admin.auditLogs(),
      api.admin.pendingClinicians(),
      api.admin.getSecurityAlerts(),
      api.adminAuth.sessionStatus()
    ]);

    if (ovRes.status === 'fulfilled') setOverview(ovRes.value);
    if (anRes.status === 'fulfilled') setAnalytics(anRes.value);
    if (connRes.status === 'fulfilled') setConnections(connRes.value);
    if (logsRes.status === 'fulfilled') setAuditLogs(logsRes.value);
    if (pendingRes.status === 'fulfilled') setPendingClinicians(pendingRes.value || []);
    if (secRes.status === 'fulfilled') setSecurityAlerts(secRes.value.alerts || []);
    if (sessRes.status === 'fulfilled') setAdminSession(sessRes.value);
    setNeuralState(getNeuralConnectionState());
  }, []);

  const loadUsers = useCallback(
    async (page = usersPage) => {
      setUsersLoading(true);
      try {
        const res = await api.admin.listUsers(page, 20, userSearch, '', {
          role: roleFilter === 'all' ? '' : roleFilter,
          status: statusFilter === 'all' ? '' : statusFilter,
          onlineOnly
        });
        setUsers(res.users || []);
        setUsersTotal(res.total || 0);
        setUsersGlobalTotal(res.globalTotal || 0);
        setUsersOnlineTotal(res.totalOnline || 0);
        setUsersPage(res.page || 1);
        setUsersPages(res.pages || 1);
        if (res.breakdown) setUsersBreakdown(res.breakdown);
      } catch (err: any) {
        notify(err?.message || 'Could not load user directory.', 'error');
      } finally {
        setUsersLoading(false);
      }
    },
    [usersPage, userSearch, roleFilter, statusFilter, onlineOnly, notify]
  );

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadOverviewAndTelemetry(), loadUsers(usersPage)]);
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, [loadOverviewAndTelemetry, loadUsers, usersPage]);

  useEffect(() => {
    void refreshAll();
    const timer = window.setInterval(() => {
      void loadOverviewAndTelemetry();
    }, 20000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadUsers(1);
    }, 200);
    return () => window.clearTimeout(t);
  }, [userSearch, roleFilter, statusFilter, onlineOnly, loadUsers]);

  useEffect(() => {
    const onOpsUpdate = () => setOpsConfig(getOperationsConfig());
    window.addEventListener(OPERATIONS_CONFIG_EVENT, onOpsUpdate);
    return () => window.removeEventListener(OPERATIONS_CONFIG_EVENT, onOpsUpdate);
  }, []);

  // Live Actions
  const handleRunProbe = async () => {
    const t0 = performance.now();
    try {
      const res = await probeServerConnection();
      const latencyMs = Math.max(1, Math.round(res.latencyMs || (performance.now() - t0)));
      setProbeResult({ ok: res.reachable, latencyMs, checkedAt: new Date().toLocaleTimeString() });
      notify(res.reachable ? `Server reachable in ${latencyMs} ms.` : 'Server connection probe failed.', res.reachable ? 'success' : 'error');
    } catch {
      setProbeResult({ ok: false, checkedAt: new Date().toLocaleTimeString() });
      notify('Could not reach backend server.', 'error');
    }
  };

  const handleSseTest = async () => {
    setSseTest({ running: true });
    try {
      const res = await api.admin.testSseStream();
      setSseTest({ running: false, ok: res.ok, events: res.events, firstFrameMs: res.firstFrameMs, totalMs: res.totalMs });
      notify(`SSE stream verified: ${res.events} frames in ${res.totalMs} ms.`, 'success');
    } catch (err: any) {
      setSseTest({ running: false, ok: false });
      notify(err?.message || 'SSE stream test failed.', 'error');
    }
  };

  const handleSystemControl = async (action: 'backup' | 'optimize' | 'integrity_check' | 'prune_sessions' | 'refresh_telemetry') => {
    setControlBusy(action);
    try {
      const res = await api.admin.runSystemControl(action);
      setLastControlMsg(res.message || `Action "${action}" completed.`);
      if (action === 'backup' && res.snapshot) {
        const blob = new Blob([JSON.stringify(res.snapshot, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `doctorian-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }
      notify(res.message || 'System action completed.', 'success');
      await loadOverviewAndTelemetry();
    } catch (err: any) {
      notify(err?.message || 'System control action failed.', 'error');
    } finally {
      setControlBusy(null);
    }
  };

  const handleSecurityAudit = async () => {
    setControlBusy('security_audit');
    try {
      const res = await api.security.runAudit();
      setAuditCheckResult(res);
      notify(
        res?.hashChainIntegrity?.valid
          ? 'Cryptographic HMAC hash-chain audit passed.'
          : 'Audit completed with integrity warnings.',
        res?.hashChainIntegrity?.valid ? 'success' : 'error'
      );
      await loadOverviewAndTelemetry();
    } catch (err: any) {
      notify(err?.message || 'Security audit failed.', 'error');
    } finally {
      setControlBusy(null);
    }
  };

  const handleEnrollPasskey = async () => {
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      notify('WebAuthn hardware passkeys are unavailable in this browser.', 'error');
      return;
    }
    setPasskeyBusy(true);
    try {
      const { options, regChallengeId } = await api.adminAuth.getPasskeyRegisterOptions();
      const credential = await startRegistration({ optionsJSON: options });
      const res = await api.adminAuth.verifyPasskeyRegister(
        regChallengeId,
        credential,
        newPasskeyLabel.trim() || 'Super Admin Device'
      );
      if (res.verified) {
        notify('New hardware passkey enrolled for Josephhaxzy@gmail.com.', 'success');
        await loadOverviewAndTelemetry();
      }
    } catch (err: any) {
      notify(err?.message || 'Passkey enrollment cancelled or failed.', 'error');
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleDeletePasskey = async (id: string) => {
    setPasskeyBusy(true);
    try {
      await api.adminAuth.deletePasskey(id);
      notify('Passkey removed from exclusive administrator vault.', 'info');
      await loadOverviewAndTelemetry();
    } catch (err: any) {
      notify(err?.message || 'Could not remove passkey.', 'error');
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleLock = async () => {
    try {
      await api.adminAuth.lock();
      notify('Admin Console locked. Re-authentication required on next entry.', 'info');
      onLockConsole?.();
    } catch {
      onLockConsole?.();
    }
  };

  // User CRUD Handlers
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateBusy(true);
    try {
      await api.admin.createUser(createForm);
      notify(`Created account for ${createForm.email}.`, 'success');
      setShowCreateModal(false);
      setCreateForm({
        displayName: '',
        email: '',
        password: '',
        role: 'patient',
        facility: 'Doctorian Network',
        specialty: '',
        phone: '',
        licenseNumber: ''
      });
      await Promise.all([loadUsers(1), loadOverviewAndTelemetry()]);
    } catch (err: any) {
      notify(err?.message || 'Could not create user.', 'error');
    } finally {
      setCreateBusy(false);
    }
  };

  const openEditUser = (u: any) => {
    setEditingUser(u);
    setEditForm({
      displayName: u.displayName || u.display_name || '',
      role: u.role || 'patient',
      status: u.status || 'active',
      facility: u.facility || '',
      specialty: u.specialty || '',
      phone: u.phone || '',
      licenseNumber: u.licenseNumber || u.license_number || ''
    });
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditBusy(true);
    try {
      await api.admin.updateUser(editingUser.id, {
        ...editForm,
        role: editForm.role as any,
        status: editForm.status as 'active' | 'suspended' | 'pending_verification'
      });
      notify(`Updated ${editForm.displayName || editingUser.email}.`, 'success');
      setEditingUser(null);
      await Promise.all([loadUsers(usersPage), loadOverviewAndTelemetry()]);
    } catch (err: any) {
      notify(err?.message || 'Could not save user changes.', 'error');
    } finally {
      setEditBusy(false);
    }
  };

  const handleVerifyClinician = async (id: string, approve: boolean) => {
    try {
      await api.admin.verifyClinician(id, approve);
      notify(approve ? 'Clinician approved and activated.' : 'Clinician application rejected.', approve ? 'success' : 'info');
      await Promise.all([loadOverviewAndTelemetry(), loadUsers(usersPage)]);
    } catch (err: any) {
      notify(err?.message || 'Verification action failed.', 'error');
    }
  };

  const handleRevokeSessions = async (u: any) => {
    try {
      await api.admin.revokeUserSession(u.id);
      notify(`Revoked active sessions for ${u.email}.`, 'success');
      await Promise.all([loadUsers(usersPage), loadOverviewAndTelemetry()]);
    } catch (err: any) {
      notify(err?.message || 'Could not revoke sessions.', 'error');
    }
  };

  const handleQuickStatus = async (u: any, status: 'active' | 'suspended') => {
    if (String(u.email || '').toLowerCase() === EXCLUSIVE_ADMIN_EMAIL) {
      notify('Exclusive Super Admin account cannot be suspended.', 'error');
      return;
    }
    try {
      await api.admin.updateUserStatus(u.id, status);
      notify(`${u.email} set to ${status}.`, 'success');
      await Promise.all([loadUsers(usersPage), loadOverviewAndTelemetry()]);
    } catch (err: any) {
      notify(err?.message || 'Status update failed.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (String(deleteTarget.email || '').toLowerCase() === EXCLUSIVE_ADMIN_EMAIL) {
      notify('Exclusive Super Admin account is protected from deletion.', 'error');
      setDeleteTarget(null);
      return;
    }
    try {
      await api.admin.deleteUser(deleteTarget.id);
      notify(`Deleted account ${deleteTarget.email}.`, 'success');
      setDeleteTarget(null);
      await Promise.all([loadUsers(usersPage), loadOverviewAndTelemetry()]);
    } catch (err: any) {
      notify(err?.message || 'Could not delete account.', 'error');
    }
  };

  const handleExportCsv = () => {
    const headers = ['Name', 'Email', 'Role', 'Status', 'Facility', 'Specialty', 'Phone', 'License', 'Online', 'Last Login'];
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = users.map((u) => [
      u.displayName || u.display_name || '',
      u.email || '',
      u.role || '',
      u.status || '',
      u.facility || '',
      u.specialty || '',
      u.phone || '',
      u.licenseNumber || u.license_number || '',
      u.isOnline ? 'Yes' : 'No',
      u.lastLoginAt || ''
    ]);
    const csv = [headers, ...rows].map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `doctorian-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${users.length} users to CSV.`, 'success');
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setBroadcastBusy(true);
    try {
      await api.admin.broadcast(broadcastForm);
      notify('Broadcast dispatched to target recipients.', 'success');
      setBroadcastForm({ subject: '', content: '', priority: 'normal', targetRole: 'all', channel: 'clinical_alerts' });
      await loadOverviewAndTelemetry();
    } catch (err: any) {
      notify(err?.message || 'Broadcast failed.', 'error');
    } finally {
      setBroadcastBusy(false);
    }
  };

  const toggleOperation = (key: keyof AppOperationsConfig['toggles']) => {
    const next = saveOperationsConfig({
      toggles: { ...opsConfig.toggles, [key]: !opsConfig.toggles[key] }
    });
    setOpsConfig(next);
    notify(`Updated ${key}.`, 'info');
  };

  const toggleModuleField = (id: string, field: 'enabled' | 'maintenance') => {
    setModules((prev) => {
      const updated = prev.map((m) => (m.id === id ? { ...m, [field]: !m[field] } : m));
      try {
        localStorage.setItem(ADMIN_MODULES_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handlePreloadOffline = async () => {
    setPreloadingOffline(true);
    try {
      await prefetchAllAppModules();
      notify('App modules cached for offline access.', 'success');
    } catch {
      notify('Offline preload finished with partial cache.', 'info');
    } finally {
      setPreloadingOffline(false);
    }
  };

  const metrics = overview?.metrics;
  const sys = overview?.system;

  const dbChartData = useMemo(() => {
    const m = overview?.metrics;
    if (!m) return [];
    return [
      { name: 'Users', count: m.totalUsers ?? m.activeStaffAccounts ?? 0 },
      { name: 'Patients', count: m.totalPatients ?? 0 },
      { name: 'Rx', count: m.totalPrescriptions ?? 0 },
      { name: 'Labs', count: m.totalLabs ?? 0 },
      { name: 'Appts', count: m.totalAppointments ?? 0 },
      { name: 'Referrals', count: m.activeReferrals ?? 0 },
      { name: 'Audits', count: m.totalAuditLogs ?? 0 },
      { name: 'Messages', count: m.neuralMessages ?? 0 }
    ];
  }, [overview]);

  // Integrated Intelligent Management Systems Directory mapped cleanly to real telemetry
  const intelligentSystems = useMemo(() => {
    const getMod = (id: string) => modules.find((m) => m.id === id);
    const rev = analytics?.revenueSummary;

    return [
      {
        id: 'ai_nexus',
        title: 'Medical AI & Consultation Nexus',
        category: 'AI & Research',
        route: 'ai_nexus',
        icon: <Brain className="w-5 h-5" />,
        accent: 'border-indigo-400 dark:border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300',
        metricLabel: 'Engine',
        metricValue: sys?.geminiConfigured ? sys.activeGeminiModel : 'Local / Fallback',
        secondary: `${metrics?.neuralMessages ?? 0} clinical messages stored`,
        desc: 'Primary clinical reasoning, differential synthesis, guideline grounding, and voice consultation.',
        modState: getMod('ai_nexus')
      },
      {
        id: 'models_tab',
        title: 'Offline Hospital AI Model Hub',
        category: 'AI & Research',
        route: '__tab_models__',
        icon: <Cpu className="w-5 h-5" />,
        accent: 'border-violet-400 dark:border-violet-600 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300',
        metricLabel: 'Dictionaries',
        metricValue: `${sys?.caches?.dictionaryPacks ?? 0} packs`,
        secondary: `${sys?.caches?.dictionaryEntries ?? 0} local entries cached`,
        desc: 'Manage MarianMT multilingual clinical models, offline symptom weights, and translation safety checks.',
        modState: undefined
      },
      {
        id: 'biomatic',
        title: 'Marathon Search & Research Hub',
        category: 'AI & Research',
        route: 'biomatic',
        icon: <Compass className="w-5 h-5" />,
        accent: 'border-sky-400 dark:border-sky-600 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300',
        metricLabel: 'Search Cache',
        metricValue: `${sys?.caches?.googleSearchEntries ?? 0} queries`,
        secondary: `${sys?.caches?.inAppReaderEntries ?? 0} reader pages cached`,
        desc: 'Deep marathon multi-source academic, WHO/PubMed, and live web research engine.',
        modState: getMod('biomatic')
      },
      {
        id: 'genomic_longevity',
        title: 'Genomic & Longevity Core',
        category: 'AI & Research',
        route: 'genomic_longevity',
        icon: <Dna className="w-5 h-5" />,
        accent: 'border-cyan-400 dark:border-cyan-600 bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300',
        metricLabel: 'Mode',
        metricValue: opsConfig.operatingMode,
        secondary: `UG Guidelines: ${opsConfig.toggles.ugandaMOHGuidelines ? 'Active' : 'Standard'}`,
        desc: 'Precision preventative risk modeling, pharmacogenomics, and biological aging indices.',
        modState: undefined
      },
      {
        id: 'doctors_dashboard',
        title: 'Physician Clinical Workstation',
        category: 'Clinical Care',
        route: 'doctors_dashboard',
        icon: <Stethoscope className="w-5 h-5" />,
        accent: 'border-teal-400 dark:border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300',
        metricLabel: 'Clinicians',
        metricValue: `${usersBreakdown.doctors} verified`,
        secondary: `${pendingClinicians.length} awaiting review · ${metrics?.activeReferrals ?? 0} referrals`,
        desc: 'Inpatient wards, bed occupancy control, rounding desk, and instant clinical prescribing.',
        modState: getMod('doctors_dashboard')
      },
      {
        id: 'ambient_scribe',
        title: 'Ambient Clinical Scribe & SOAP',
        category: 'Clinical Care',
        route: 'ambient_scribe',
        icon: <Mic className="w-5 h-5" />,
        accent: 'border-emerald-400 dark:border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300',
        metricLabel: 'Encounters',
        metricValue: `${analytics?.dailyActivity?.reduce((a, d) => a + d.encounters, 0) ?? 0} (7d)`,
        secondary: 'ICD-10 coding & FHIR-structured SOAP notes',
        desc: 'Automatic voice-to-SOAP encounter documentation synced across clinician rooms.',
        modState: getMod('ambient_scribe')
      },
      {
        id: 'diagnostic_lab',
        title: 'Diagnostic Laboratory & Pathology',
        category: 'Clinical Care',
        route: 'diagnostic_lab',
        icon: <Activity className="w-5 h-5" />,
        accent: 'border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300',
        metricLabel: 'Lab Results',
        metricValue: `${metrics?.totalLabs ?? 0} total`,
        secondary: `${metrics?.criticalLabs ?? 0} critical flags active`,
        desc: 'Blood panels, microscopy analysis, reference flag monitoring, and clinician alert dispatch.',
        modState: getMod('diagnostic_lab')
      },
      {
        id: 'monitor',
        title: 'Bio-Telemetry & ECG Monitor',
        category: 'Biometrics',
        route: 'monitor',
        icon: <Server className="w-5 h-5" />,
        accent: 'border-rose-400 dark:border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300',
        metricLabel: 'Hardware',
        metricValue: arduino.connection?.connected ? 'USB Live' : 'Standby',
        secondary: `Rate: ${opsConfig.telemetryRate} · ${metrics?.watchReadings ?? 0} readings`,
        desc: 'Real-time waveform telemetry, Arduino pulse oximetry, and automated threshold alarms.',
        modState: getMod('monitor')
      },
      {
        id: 'smart_watch',
        title: 'Wearable Biometric Bridge',
        category: 'Biometrics',
        route: 'smart_watch',
        icon: <Watch className="w-5 h-5" />,
        accent: 'border-pink-400 dark:border-pink-600 bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300',
        metricLabel: 'Synced Points',
        metricValue: `${connections?.wearableBridge?.storedReadings ?? metrics?.watchReadings ?? 0}`,
        secondary: 'Continuous HR, SpO2, Temp & ambulatory sync',
        desc: 'Pair BLE wrist sensors and sync patient ambulatory vitals straight into the clinical chart.',
        modState: getMod('smart_watch')
      },
      {
        id: 'app_medics',
        title: 'E-Pharmacy & Medics Dispensary',
        category: 'Clinical Care',
        route: 'app_medics',
        icon: <Pill className="w-5 h-5" />,
        accent: 'border-emerald-400 dark:border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300',
        metricLabel: 'Orders / Rx',
        metricValue: `${rev?.pharmacyOrdersCount ?? 0} orders`,
        secondary: `${metrics?.totalPrescriptions ?? 0} Rx · ${metrics?.pendingApprovals ?? 0} pending`,
        desc: 'Regional Uganda pharmacy fulfillment, dispensary stock verification, and Mobile Money checkout.',
        modState: getMod('app_medics')
      },
      {
        id: 'records',
        title: 'Electronic Health Records Vault',
        category: 'Clinical Care',
        route: 'records',
        icon: <FileText className="w-5 h-5" />,
        accent: 'border-blue-400 dark:border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300',
        metricLabel: 'Patient Vaults',
        metricValue: `${metrics?.totalPatients ?? 0} files`,
        secondary: `Offline Vault Sync: ${opsConfig.toggles.offlineVaultSync ? 'Enabled' : 'Off'}`,
        desc: 'Encrypted patient longitudinal vault, lab PDFs, discharge notes, and hospital consent grants.',
        modState: getMod('records')
      },
      {
        id: 'clinical_roadmap',
        title: 'Appointments & Clinical Roadmap',
        category: 'Clinical Care',
        route: 'clinical_roadmap',
        icon: <CalendarClock className="w-5 h-5" />,
        accent: 'border-indigo-400 dark:border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300',
        metricLabel: 'Appointments',
        metricValue: `${metrics?.totalAppointments ?? 0} scheduled`,
        secondary: `${rev?.appointmentsCompleted ?? 0} completed visits`,
        desc: 'Patient booking workflows, triage prioritization, and longitudinal care milestones.',
        modState: getMod('clinical_roadmap')
      },
      {
        id: 'server_network',
        title: 'WhatsApp-Style Clinical Comms',
        category: 'Comms & Dispatch',
        route: 'server_network',
        icon: <MessageSquare className="w-5 h-5" />,
        accent: 'border-green-400 dark:border-green-600 bg-green-50 dark:bg-green-950/50 text-green-700 dark:text-green-300',
        metricLabel: 'Live Mesh',
        metricValue: `${sys?.connectedSockets ?? 0} sockets`,
        secondary: neuralState.connected ? 'WebSocket connected' : 'Auto-reconnect active',
        desc: 'Real-time multi-room chat, voice calling interface, encrypted file sharing, and offline delivery.',
        modState: getMod('server_network')
      },
      {
        id: 'emergency',
        title: 'Emergency SOS & Dispatch Grid',
        category: 'Comms & Dispatch',
        route: 'emergency',
        icon: <Ambulance className="w-5 h-5" />,
        accent: 'border-rose-400 dark:border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300',
        metricLabel: 'Active Alerts',
        metricValue: `${securityAlerts.length} logs`,
        secondary: 'Rapid trauma triage & ambulance routing',
        desc: 'Live SOS panic triggers, GPS triage escalation, and direct hospital emergency coordination.',
        modState: getMod('emergency')
      },
      {
        id: 'gsm_sms_gateway',
        title: 'GSM Hardware SMS Gateway',
        category: 'Comms & Dispatch',
        route: 'gsm_sms_gateway',
        icon: <Smartphone className="w-5 h-5" />,
        accent: 'border-teal-400 dark:border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300',
        metricLabel: 'SMS Sent',
        metricValue: `${rev?.smsDispatchesCount ?? 0} dispatches`,
        secondary: connections?.gsmGateway?.connected ? 'Modem online' : 'Gateway standby',
        desc: 'Hardware GSM modem & offline SMS relay for rural patient alerts and clinician paging.',
        modState: getMod('gsm_sms_gateway')
      },
      {
        id: 'biosecurity',
        title: 'Bio-Security & Integrity Shield',
        category: 'Security & Finance',
        route: 'biosecurity',
        icon: <ShieldCheck className="w-5 h-5" />,
        accent: 'border-indigo-400 dark:border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300',
        metricLabel: 'Hash Chain',
        metricValue: analytics?.chainIntegrity?.valid === false ? 'Warning' : 'Verified',
        secondary: `${metrics?.totalAuditLogs ?? 0} immutable audit logs`,
        desc: 'Zero-trust RBAC verification, tamper-evident HMAC audit logs, and emergency break-glass oversight.',
        modState: getMod('biosecurity')
      },
      {
        id: 'billing',
        title: 'Billing, MoMo & Revenue Ledger',
        category: 'Security & Finance',
        route: 'billing',
        icon: <CreditCard className="w-5 h-5" />,
        accent: 'border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300',
        metricLabel: 'Revenue',
        metricValue: formatUgx(rev?.totalRevenueUgx ?? 0),
        secondary: `${rev?.transactionCount ?? 0} completed transactions`,
        desc: 'MTN/Airtel MoMo invoice reconciliation, VAT ledgers, SMS credit packs, and storage tiers.',
        modState: getMod('billing')
      },
      {
        id: 'dev_portal',
        title: 'Developer Mesh & API Portal',
        category: 'Security & Finance',
        route: 'dev_portal',
        icon: <Code2 className="w-5 h-5" />,
        accent: 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200',
        metricLabel: 'Node Runtime',
        metricValue: sys ? sys.nodeVersion : 'Node.js',
        secondary: `SQLite WAL · ${formatBytes(sys?.dbSizeBytes || 0)}`,
        desc: 'Inspect API schemas, FHIR integration endpoints, WebSocket health, and node diagnostics.',
        modState: undefined
      }
    ];
  }, [modules, analytics, sys, metrics, usersBreakdown, pendingClinicians, opsConfig, arduino, connections, neuralState, securityAlerts]);

  const subsystemCategories = ['all', 'AI & Research', 'Clinical Care', 'Biometrics', 'Comms & Dispatch', 'Security & Finance'];

  const filteredSubsystems = useMemo(() => {
    if (subsystemCategoryFilter === 'all') return intelligentSystems;
    return intelligentSystems.filter((s) => s.category === subsystemCategoryFilter);
  }, [intelligentSystems, subsystemCategoryFilter]);

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter((l) =>
      `${l.action || ''} ${l.actor_email || ''} ${l.resource || ''} ${l.details || ''}`.toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
    { id: 'subsystems', label: `Systems Hub (${intelligentSystems.length})`, icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics & Telemetry', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'users', label: `Users${usersGlobalTotal ? ` (${usersGlobalTotal})` : ''}`, icon: <Users className="w-4 h-4" /> },
    { id: 'controls', label: 'Feature Controls', icon: <Sliders className="w-4 h-4" /> },
    { id: 'models', label: 'AI Models', icon: <Cpu className="w-4 h-4" /> },
    { id: 'security', label: 'Security & Passkeys', icon: <Shield className="w-4 h-4" /> }
  ];

  return (
    <div className="min-h-full bg-slate-100/80 dark:bg-[#070b14] text-slate-900 dark:text-slate-100 pb-14">
      {/* Sticky Architectural Command Header */}
      <div className="border-b-2 border-slate-300 dark:border-slate-800 bg-white dark:bg-[#0c1424] sticky top-0 z-20 shadow-sm">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600 border-2 border-indigo-400 text-white flex items-center justify-center shrink-0 shadow-md">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white truncate">
                    Executive Command Console
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-lg border-2 border-emerald-400 dark:border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 text-[11px] font-extrabold tracking-wide">
                    Verified: {currentUser?.email || 'Josephhaxzy@gmail.com'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium truncate mt-0.5">
                  Unified clinical operations, intelligent subsystem links, SQLite analytics, and strict two-step administration
                </p>
              </div>
            </div>

            {/* Thicker Command Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleRunProbe()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Zap className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                {probeResult?.ok ? `${probeResult.latencyMs} ms Ping` : 'Ping Server'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-indigo-700 dark:border-indigo-400 bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                <UserPlus className="w-4 h-4" />
                Add User
              </button>
              <button
                type="button"
                onClick={() => void handleLock()}
                title="Lock Admin Console & require 2-step verification again"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-rose-400 dark:border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                Lock Console
              </button>
              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={refreshing}
                title="Refresh telemetry"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Thicker Navigation Tab Bar */}
          <nav className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-xl border-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-indigo-600 border-indigo-700 dark:border-indigo-400 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {loading && !overview ? (
          <div className="py-20 text-center text-sm font-bold text-slate-600 dark:text-slate-300">
            Loading live server telemetry and analytics...
          </div>
        ) : null}

        {/* ==================== 1. OVERVIEW TAB ==================== */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* 4 Solid Thick KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'Total Accounts & Online',
                  value: (metrics?.totalUsers ?? metrics?.activeStaffAccounts ?? 0).toLocaleString(),
                  meta: `${metrics?.onlineUsers ?? usersOnlineTotal} online now · ${metrics?.pendingUsers ?? pendingClinicians.length} awaiting approval`,
                  icon: <Users className="w-5 h-5 text-indigo-700 dark:text-indigo-300" />,
                  badgeClass: 'bg-indigo-100 dark:bg-indigo-950 border-indigo-300 dark:border-indigo-700'
                },
                {
                  label: 'Patient Vaults & Visits',
                  value: (metrics?.totalPatients ?? 0).toLocaleString(),
                  meta: `${metrics?.activeReferrals ?? 0} referrals · ${metrics?.totalAppointments ?? 0} appointments`,
                  icon: <Database className="w-5 h-5 text-teal-700 dark:text-teal-300" />,
                  badgeClass: 'bg-teal-100 dark:bg-teal-950 border-teal-300 dark:border-teal-700'
                },
                {
                  label: 'Clinical Rx & Lab Intake',
                  value: ((metrics?.totalPrescriptions ?? 0) + (metrics?.totalLabs ?? 0)).toLocaleString(),
                  meta: `${metrics?.pendingApprovals ?? 0} rx pending · ${metrics?.criticalLabs ?? 0} critical lab flags`,
                  icon: <Activity className="w-5 h-5 text-amber-700 dark:text-amber-300" />,
                  badgeClass: 'bg-amber-100 dark:bg-amber-950 border-amber-300 dark:border-amber-700'
                },
                {
                  label: 'Server Latency & Audit Chain',
                  value: sys ? `${sys.dbPingMs} ms` : '—',
                  meta: sys
                    ? `RAM ${sys.rssMb} MB · Up ${formatUptime(sys.uptimeSec)} · Chain ${analytics?.chainIntegrity?.valid === false ? 'Warn' : 'Valid'}`
                    : 'Awaiting heartbeat',
                  icon: <Server className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />,
                  badgeClass: 'bg-emerald-100 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-700'
                }
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      {card.label}
                    </span>
                    <div className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0 ${card.badgeClass}`}>
                      {card.icon}
                    </div>
                  </div>
                  <div className="text-3xl font-black tabular-nums text-slate-950 dark:text-white tracking-tight">
                    {card.value}
                  </div>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-2 truncate">
                    {card.meta}
                  </p>
                </div>
              ))}
            </div>

            {/* Pending Clinicians Verification Queue */}
            {pendingClinicians.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-950/35 border-2 border-amber-400 dark:border-amber-600 rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2.5 text-amber-950 dark:text-amber-100 font-extrabold text-sm sm:text-base">
                    <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-300" />
                    <span>
                      {pendingClinicians.length} clinician account{pendingClinicians.length === 1 ? '' : 's'} awaiting license verification
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('pending_verification');
                      setActiveTab('users');
                    }}
                    className="px-4 py-2 rounded-xl border-2 border-amber-500 bg-white dark:bg-slate-900 text-xs font-extrabold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Manage All Pending
                  </button>
                </div>
                <div className="divide-y-2 divide-amber-200 dark:divide-amber-700/40">
                  {pendingClinicians.slice(0, 5).map((p) => (
                    <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <span className="font-extrabold text-slate-950 dark:text-white">{p.display_name || p.email}</span>
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 ml-2.5">
                          {p.role} · {p.facility || 'Unspecified facility'} · License: {p.license_number || 'None'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleVerifyClinician(p.id, true)}
                          className="px-4 py-2 text-xs font-extrabold rounded-xl border-2 border-emerald-700 bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVerifyClinician(p.id, false)}
                          className="px-4 py-2 text-xs font-extrabold rounded-xl border-2 border-rose-400 dark:border-rose-600 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 whitespace-nowrap cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Primary Analytics Row: 7-Day Multi-Series Clinical Activity + Runtime Snapshot */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
                      7-Day Clinical & Operational Activity
                    </h2>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Real daily SQLite counts across Encounters, Prescriptions, Labs, Messages & Audits
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('analytics')}
                    className="px-3.5 py-2 rounded-xl border-2 border-slate-300 dark:border-slate-600 text-xs font-extrabold text-indigo-700 dark:text-indigo-300 hover:border-indigo-500 cursor-pointer whitespace-nowrap"
                  >
                    Deep Analytics
                  </button>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics?.dailyActivity || []} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '2px solid #94a3b8',
                          fontSize: '12px',
                          fontWeight: 700
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700 }} />
                      <Area type="monotone" dataKey="encounters" name="Encounters" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.18} strokeWidth={2.5} />
                      <Area type="monotone" dataKey="prescriptions" name="Prescriptions" stroke="#0d9488" fill="#0d9488" fillOpacity={0.18} strokeWidth={2.5} />
                      <Area type="monotone" dataKey="labs" name="Lab Results" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.15} strokeWidth={2.5} />
                      <Area type="monotone" dataKey="messages" name="Messages" stroke="#0284c7" fill="#0284c7" fillOpacity={0.12} strokeWidth={2} />
                      <Area type="monotone" dataKey="audits" name="Audit Events" stroke="#e11d48" fill="#e11d48" fillOpacity={0.1} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* System Runtime Snapshot + Thick Quick Actions */}
              <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-950 dark:text-white mb-4">
                    Runtime & Infrastructure Snapshot
                  </h2>
                  <dl className="divide-y-2 divide-slate-100 dark:divide-slate-800 text-xs">
                    {[
                      { k: 'Active Sessions', v: String(metrics?.activeSessions ?? 0) },
                      { k: 'WebSocket Nodes', v: String(sys?.connectedSockets ?? connections?.neuralMesh?.connectedSockets ?? (neuralState.connected ? 1 : 0)) },
                      { k: 'SQLite Size', v: formatBytes(sys?.dbSizeBytes || connections?.database?.sizeBytes || 0) },
                      { k: 'Heap Memory', v: sys ? `${sys.heapUsedMb} / ${sys.heapTotalMb} MB` : '—' },
                      { k: 'AI Engine', v: sys?.geminiConfigured ? sys.activeGeminiModel : 'Local Fallback' },
                      { k: 'Search Pool', v: sys?.caches ? `${sys.caches.googleSearchEntries} queries` : '—' },
                      { k: 'Registered Passkeys', v: `${adminSession?.passkeysRegisteredCount ?? 0} keys` },
                      { k: 'GSM Gateway', v: connections?.gsmGateway?.connected ? 'Connected' : 'Standby' }
                    ].map((row) => (
                      <div key={row.k} className="py-2.5 flex items-center justify-between gap-2">
                        <dt className="font-bold text-slate-600 dark:text-slate-300">{row.k}</dt>
                        <dd className="font-mono font-extrabold text-slate-950 dark:text-white text-right truncate">
                          {row.v}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="pt-4 mt-3 border-t-2 border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleSystemControl('optimize')}
                    disabled={controlBusy !== null}
                    className="py-2.5 px-3 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 hover:border-indigo-500 text-slate-900 dark:text-white transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {controlBusy === 'optimize' ? 'Optimizing...' : 'Optimize SQLite'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSystemControl('backup')}
                    disabled={controlBusy !== null}
                    className="py-2.5 px-3 text-xs font-extrabold rounded-xl border-2 border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
                  >
                    {controlBusy === 'backup' ? 'Exporting...' : 'Export Backup'}
                  </button>
                </div>
              </div>
            </div>

            {/* Database Volume Bar Chart + Quick Subsystem Launch Strip */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-950 dark:text-white">Database Record Volume</h2>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Live row counts across SQLite clinical tables</p>
                  </div>
                </div>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dbChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '2px solid #94a3b8',
                          fontSize: '12px',
                          fontWeight: 700
                        }}
                      />
                      <Bar dataKey="count" fill="#4f46e5" radius={[8, 8, 0, 0]} maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Quick Intelligent System Links */}
              <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-950 dark:text-white">Connected Intelligent Systems</h2>
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Direct administrative jump links to every platform system</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('subsystems')}
                      className="px-3.5 py-2 rounded-xl border-2 border-slate-300 dark:border-slate-600 text-xs font-extrabold text-indigo-700 dark:text-indigo-300 hover:border-indigo-500 cursor-pointer whitespace-nowrap"
                    >
                      All {intelligentSystems.length} Systems
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {intelligentSystems.slice(0, 6).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          if (sub.route === '__tab_models__') setActiveTab('models');
                          else onNavigate?.(sub.route);
                        }}
                        className="p-3 rounded-xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-indigo-500 dark:hover:border-indigo-400 text-left transition-all cursor-pointer flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-indigo-600 dark:text-indigo-400">{sub.icon}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                        </div>
                        <div className="text-xs font-extrabold text-slate-950 dark:text-white line-clamp-1">
                          {sub.title}
                        </div>
                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
                          {sub.metricValue}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Audit Activity */}
            <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b-2 border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-950 dark:text-white">Recent Immutable Audit Activity</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('security')}
                  className="px-3.5 py-1.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 text-xs font-extrabold text-indigo-700 dark:text-indigo-300 hover:border-indigo-500 cursor-pointer whitespace-nowrap"
                >
                  Open Security Ledger
                </button>
              </div>
              <div className="divide-y-2 divide-slate-100 dark:divide-slate-800">
                {auditLogs.length === 0 ? (
                  <p className="px-6 py-8 text-center text-xs font-bold text-slate-500">No audit records yet.</p>
                ) : (
                  auditLogs.slice(0, 6).map((log) => (
                    <div key={log.id} className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono font-extrabold text-slate-950 dark:text-white">{log.action}</span>
                        <span className="text-slate-400 mx-2">·</span>
                        <span className="font-bold text-slate-700 dark:text-slate-200">{log.actor_email || 'system'}</span>
                        {log.details && (
                          <span className="text-slate-600 dark:text-slate-300 ml-2 truncate">{log.details}</span>
                        )}
                      </div>
                      <span className="text-slate-500 dark:text-slate-400 font-bold tabular-nums shrink-0">{formatDateTime(log.created_at)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 2. SYSTEMS HUB TAB ==================== */}
        {activeTab === 'subsystems' && (
          <div className="space-y-5">
            <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-950 dark:text-white">
                  Integrated Management Systems Hub
                </h2>
                <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                  Every intelligent module across Doctorian linked with live server status, operational toggles, and instant launch controls.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {subsystemCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSubsystemCategoryFilter(cat)}
                    className={`px-3.5 py-2 rounded-xl border-2 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                      subsystemCategoryFilter === cat
                        ? 'bg-indigo-600 border-indigo-700 text-white'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-500'
                    }`}
                  >
                    {cat === 'all' ? 'All Systems' : cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredSubsystems.map((sub) => {
                const modEnabled = sub.modState ? sub.modState.enabled : true;
                const modMaint = sub.modState ? sub.modState.maintenance : false;

                return (
                  <div
                    key={sub.id}
                    className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-sm hover:border-indigo-500 dark:hover:border-indigo-400 transition-colors"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center shrink-0 ${sub.accent}`}>
                          {sub.icon}
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <span className="px-2.5 py-1 rounded-lg border-2 border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-[11px] font-extrabold text-slate-800 dark:text-slate-200">
                            {sub.category}
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-lg border-2 text-[11px] font-extrabold ${
                              !modEnabled
                                ? 'bg-slate-200 dark:bg-slate-800 border-slate-400 text-slate-700 dark:text-slate-300'
                                : modMaint
                                  ? 'bg-amber-100 dark:bg-amber-950 border-amber-400 text-amber-900 dark:text-amber-200'
                                  : 'bg-emerald-100 dark:bg-emerald-950 border-emerald-400 text-emerald-900 dark:text-emerald-200'
                            }`}
                          >
                            {!modEnabled ? 'Disabled' : modMaint ? 'Maintenance' : 'Operational'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-base font-extrabold text-slate-950 dark:text-white">{sub.title}</h3>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">{sub.desc}</p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border-2 border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {sub.metricLabel}
                          </div>
                          <div className="text-sm font-black text-slate-950 dark:text-white truncate">
                            {sub.metricValue}
                          </div>
                        </div>
                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 text-right truncate max-w-[160px]">
                          {sub.secondary}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t-2 border-slate-200 dark:border-slate-800">
                      {sub.modState ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleModuleField(sub.modState!.id, 'enabled')}
                            className={`px-3 py-2 text-xs font-extrabold rounded-xl border-2 cursor-pointer ${
                              sub.modState.enabled
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-800 dark:bg-emerald-950/60 dark:border-emerald-600 dark:text-emerald-200'
                                : 'bg-slate-100 border-slate-300 text-slate-600 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {sub.modState.enabled ? 'Enabled' : 'Disabled'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleModuleField(sub.modState!.id, 'maintenance')}
                            className={`px-3 py-2 text-xs font-extrabold rounded-xl border-2 cursor-pointer ${
                              sub.modState.maintenance
                                ? 'bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-950/60 dark:border-amber-600 dark:text-amber-200'
                                : 'bg-white border-slate-300 text-slate-700 dark:bg-slate-900 dark:border-slate-600 dark:text-slate-200'
                            }`}
                          >
                            {sub.modState.maintenance ? 'Maint.' : 'Live'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
                          Core Subsystem
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (sub.route === '__tab_models__') {
                            setActiveTab('models');
                          } else if (onNavigate) {
                            onNavigate(sub.route);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl border-2 border-indigo-700 dark:border-indigo-400 bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer whitespace-nowrap ml-auto"
                      >
                        <span>Open System</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== 3. ANALYTICS & TELEMETRY TAB ==================== */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {/* Financial & Throughput KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Billing & Revenue Ledger', value: formatUgx(analytics?.revenueSummary?.totalRevenueUgx ?? 0), sub: `${analytics?.revenueSummary?.transactionCount ?? 0} verified payments` },
                { label: 'E-Pharmacy Orders', value: String(analytics?.revenueSummary?.pharmacyOrdersCount ?? 0), sub: `${metrics?.totalPrescriptions ?? 0} clinical prescriptions` },
                { label: 'GSM SMS Dispatches', value: String(analytics?.revenueSummary?.smsDispatchesCount ?? 0), sub: connections?.gsmGateway?.connected ? 'Gateway online' : 'Gateway standby' },
                { label: 'Completed Consultations', value: String(analytics?.revenueSummary?.appointmentsCompleted ?? 0), sub: `${metrics?.totalAppointments ?? 0} total appointments` }
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">{kpi.label}</div>
                  <div className="text-2xl font-black tabular-nums text-slate-950 dark:text-white mt-2">{kpi.value}</div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">{kpi.sub}</div>
                </div>
              ))}
            </div>

            {/* Process Memory + DB Latency Live LineChart & Bed Occupancy PieChart */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6">
                <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
                  Server Memory & SQLite Latency History
                </h2>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-4">
                  Rolling Node.js RSS MB, Heap MB & SQLite Ping Latency sampled directly from the backend
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics?.telemetryHistory || []} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
                      <XAxis dataKey="ts" tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '2px solid #94a3b8', fontSize: '12px', fontWeight: 700 }} />
                      <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700 }} />
                      <Line type="monotone" dataKey="rssMb" name="RSS Memory (MB)" stroke="#4f46e5" strokeWidth={2.5} dot={false} />
                      <Line type="monotone" dataKey="heapUsedMb" name="Heap Used (MB)" stroke="#0d9488" strokeWidth={2.5} dot={false} />
                      <Line type="monotone" dataKey="dbPingMs" name="DB Ping (ms)" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6">
                <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
                  Hospital Bed Occupancy
                </h2>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Live ward bed states in SQLite
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={(analytics?.bedOccupancy && analytics.bedOccupancy.length > 0) ? analytics.bedOccupancy : [{ name: 'No Beds Seeded', count: 1 }]}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="48%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {((analytics?.bedOccupancy && analytics.bedOccupancy.length > 0) ? analytics.bedOccupancy : [{ name: 'No Beds Seeded', count: 1 }]).map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: '12px', border: '2px solid #94a3b8', fontSize: '12px', fontWeight: 700 }} />
                      <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Role Distribution, Lab Interpretations, Security Severity */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5">
                <h3 className="text-sm font-extrabold text-slate-950 dark:text-white mb-3">Accounts by Role</h3>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics?.roleDistribution || []} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', border: '2px solid #94a3b8', fontSize: '12px', fontWeight: 700 }} />
                      <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5">
                <h3 className="text-sm font-extrabold text-slate-950 dark:text-white mb-3">Lab Interpretations</h3>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics?.labInterpretations || []} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', border: '2px solid #94a3b8', fontSize: '12px', fontWeight: 700 }} />
                      <Bar dataKey="count" fill="#0d9488" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5">
                <h3 className="text-sm font-extrabold text-slate-950 dark:text-white mb-3">Security Event Severity</h3>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics?.securitySeverity || []} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={{ borderRadius: '10px', border: '2px solid #94a3b8', fontSize: '12px', fontWeight: 700 }} />
                      <Bar dataKey="count" fill="#e11d48" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Hardware & Server Diagnostics Runner */}
            <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
                    Live Diagnostics, Hardware & SQLite Maintenance
                  </h2>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    SSE real-time stream verification, WebSocket mesh reconnect, Arduino bridge: {arduino.connection?.connected ? 'Connected' : 'Disconnected'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleSseTest()}
                    disabled={sseTest.running}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 hover:border-indigo-500 disabled:opacity-50 cursor-pointer"
                  >
                    <Wifi className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    {sseTest.running ? 'Testing SSE...' : 'Test SSE Stream'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      reconnectNeuralMeshClient();
                      notify('Reconnecting realtime WebSocket mesh...', 'info');
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 hover:border-indigo-500 cursor-pointer"
                  >
                    <Radio className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    Reconnect Neural Mesh
                  </button>
                </div>
              </div>

              {sseTest.ok !== undefined && (
                <div className={`px-4 py-3 rounded-xl text-xs font-bold border-2 ${sseTest.ok ? 'bg-emerald-50 border-emerald-400 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-600 dark:text-emerald-200' : 'bg-rose-50 border-rose-400 text-rose-900 dark:bg-rose-950/50 dark:border-rose-600 dark:text-rose-200'}`}>
                  {sseTest.ok
                    ? `SSE stream check passed · ${sseTest.events} frames received · first frame ${sseTest.firstFrameMs ?? '—'} ms · total ${sseTest.totalMs} ms`
                    : 'SSE check failed. Verify network connection and admin clearance.'}
                </div>
              )}

              {lastControlMsg && (
                <div className="px-4 py-3 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 border-2 border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-200">
                  {lastControlMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  { action: 'backup' as const, label: 'Export Snapshot', desc: 'Sanitized JSON backup' },
                  { action: 'optimize' as const, label: 'Optimize SQLite', desc: 'WAL checkpoint & vacuum' },
                  { action: 'integrity_check' as const, label: 'Integrity Audit', desc: 'DB + HMAC hash chain' },
                  { action: 'prune_sessions' as const, label: 'Prune Sessions', desc: 'Clear expired tokens' },
                  { action: 'refresh_telemetry' as const, label: 'Sync Telemetry', desc: 'Refresh socket workers' }
                ].map((btn) => (
                  <button
                    key={btn.action}
                    type="button"
                    disabled={controlBusy !== null}
                    onClick={() => void handleSystemControl(btn.action)}
                    className="text-left p-4 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-indigo-500 dark:hover:border-indigo-400 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <div className="text-xs font-extrabold text-slate-950 dark:text-white">
                      {controlBusy === btn.action ? 'Running...' : btn.label}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-1">{btn.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 4. USERS TAB ==================== */}
        {activeTab === 'users' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Registered', value: usersGlobalTotal },
                { label: 'Clinicians & Staff', value: usersBreakdown.doctors },
                { label: 'Online Right Now', value: usersOnlineTotal },
                { label: 'Pending Review', value: usersBreakdown.pending }
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl px-5 py-4"
                >
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">{stat.label}</div>
                  <div className="text-2xl font-black tabular-nums text-slate-950 dark:text-white mt-1">
                    {stat.value.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>

            {/* Filter Toolbar */}
            <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name, email, facility, phone, or license..."
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm font-semibold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-slate-950 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-3.5 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                >
                  <option value="all">All Roles</option>
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r.replace('_', ' ')}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3.5 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="pending_verification">Pending Verification</option>
                  <option value="suspended">Suspended</option>
                </select>

                <button
                  type="button"
                  onClick={() => setOnlineOnly((v) => !v)}
                  className={`px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    onlineOnly
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-indigo-500'
                  }`}
                >
                  Online Only
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-indigo-500 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export CSV
                </button>
              </div>
            </div>

            {/* Users Data Table */}
            <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      <th className="py-3.5 px-4">User</th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Facility / License</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Last Login</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-slate-100 dark:divide-slate-800 text-sm">
                    {usersLoading && users.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-xs font-bold text-slate-500">
                          Loading users...
                        </td>
                      </tr>
                    ) : users.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-xs font-bold text-slate-500">
                          No accounts match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => {
                        const isProtectedExclusiveAdmin =
                          String(u.email || '').toLowerCase() === EXCLUSIVE_ADMIN_EMAIL;

                        return (
                          <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3 min-w-[210px]">
                                <div className="w-9 h-9 rounded-xl border-2 border-indigo-300 dark:border-indigo-700 bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 font-extrabold text-xs flex items-center justify-center shrink-0 uppercase">
                                  {(u.displayName || u.email || '?').slice(0, 2)}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-extrabold text-slate-950 dark:text-white truncate flex items-center gap-1.5">
                                    <span>{u.displayName || u.display_name || 'Unnamed User'}</span>
                                    {u.isOnline && (
                                      <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" title="Online" />
                                    )}
                                    {isProtectedExclusiveAdmin && (
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-black">
                                        EXCLUSIVE
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                                    {u.email}
                                    {u.phone ? ` · ${u.phone}` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className={`inline-flex px-2.5 py-1 text-[11px] font-extrabold rounded-lg border-2 capitalize ${getRoleBadgeClass(u.role)}`}>
                                {String(u.role || 'patient').replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate max-w-[180px]">
                                {u.facility || '—'}
                              </div>
                              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate max-w-[180px]">
                                {u.specialty || 'General'}
                                {u.licenseNumber ? ` · ${u.licenseNumber}` : ''}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className={`text-xs font-extrabold capitalize ${getStatusTextClass(u.status)}`}>
                                {String(u.status || 'active').replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                              {formatDateTime(u.lastLoginAt)}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {u.status === 'pending_verification' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleVerifyClinician(u.id, true)}
                                    title="Approve clinician"
                                    className="p-2 rounded-xl border-2 border-emerald-400 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                                  >
                                    <UserCheck className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEditUser(u)}
                                  title="Edit account"
                                  className="p-2 rounded-xl border-2 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:border-indigo-500 cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                {!isProtectedExclusiveAdmin && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void handleQuickStatus(u, u.status === 'suspended' ? 'active' : 'suspended')}
                                      title={u.status === 'suspended' ? 'Reactivate account' : 'Suspend account'}
                                      className={`p-2 rounded-xl border-2 cursor-pointer ${
                                        u.status === 'suspended'
                                          ? 'border-emerald-400 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                                          : 'border-amber-400 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50'
                                      }`}
                                    >
                                      <Lock className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleRevokeSessions(u)}
                                      title="Revoke active sessions"
                                      className="p-2 rounded-xl border-2 border-sky-400 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/50 cursor-pointer"
                                    >
                                      <LogOut className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteTarget(u)}
                                      title="Delete account"
                                      className="p-2 rounded-xl border-2 border-rose-400 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-5 py-3.5 border-t-2 border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                <span className="tabular-nums">
                  Showing {users.length} of {usersTotal} filtered accounts
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={usersPage <= 1 || usersLoading}
                    onClick={() => void loadUsers(usersPage - 1)}
                    className="px-3.5 py-2 rounded-xl border-2 border-slate-300 dark:border-slate-600 disabled:opacity-40 hover:border-indigo-500 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="tabular-nums font-extrabold text-slate-900 dark:text-white px-2">
                    Page {usersPage} / {usersPages}
                  </span>
                  <button
                    type="button"
                    disabled={usersPage >= usersPages || usersLoading}
                    onClick={() => void loadUsers(usersPage + 1)}
                    className="px-3.5 py-2 rounded-xl border-2 border-slate-300 dark:border-slate-600 disabled:opacity-40 hover:border-indigo-500 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 5. FEATURE CONTROLS TAB ==================== */}
        {activeTab === 'controls' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base font-extrabold text-slate-950 dark:text-white">Platform Operation Toggles</h2>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Changes apply immediately across the workspace.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handlePreloadOffline()}
                    disabled={preloadingOffline}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 hover:border-indigo-500 disabled:opacity-50 cursor-pointer"
                  >
                    <HardDrive className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    {preloadingOffline ? 'Caching...' : 'Preload Offline Cache'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const reset = resetOperationsConfig();
                      setOpsConfig(reset);
                      notify('Restored default operations config.', 'info');
                    }}
                    className="px-4 py-2.5 text-xs font-extrabold rounded-xl text-slate-800 dark:text-slate-100 border-2 border-slate-300 dark:border-slate-600 hover:border-indigo-500 cursor-pointer"
                  >
                    Reset Defaults
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 mb-6">
                {TOGGLE_LABELS.map((item) => {
                  const on = Boolean(opsConfig.toggles[item.key]);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleOperation(item.key)}
                      className={`text-left p-4 rounded-2xl border-2 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                        on
                          ? 'border-indigo-400 dark:border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/30'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-extrabold text-slate-950 dark:text-white">{item.label}</div>
                        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">{item.desc}</div>
                      </div>
                      <span
                        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 transition-colors ${
                          on ? 'bg-indigo-600 border-indigo-700' : 'bg-slate-300 dark:bg-slate-700 border-slate-400 dark:border-slate-600'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                            on ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t-2 border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Operating Mode</label>
                  <select
                    value={opsConfig.operatingMode}
                    onChange={(e) => setOpsConfig(saveOperationsConfig({ operatingMode: e.target.value as any }))}
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                  >
                    <option value="standard">Standard</option>
                    <option value="emergency">Emergency Priority</option>
                    <option value="ambulatory">Ambulatory / Field</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Telemetry Rate</label>
                  <select
                    value={opsConfig.telemetryRate}
                    onChange={(e) => setOpsConfig(saveOperationsConfig({ telemetryRate: e.target.value as any }))}
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                  >
                    <option value="100Hz">High (100Hz)</option>
                    <option value="1Hz">Balanced (1Hz)</option>
                    <option value="0.1Hz">Low Power (0.1Hz)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">Session Timeout</label>
                  <select
                    value={opsConfig.sessionTimeout}
                    onChange={(e) => setOpsConfig(saveOperationsConfig({ sessionTimeout: e.target.value as any }))}
                    className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                  >
                    <option value="15m">15 Minutes</option>
                    <option value="1h">1 Hour</option>
                    <option value="8h">8 Hours</option>
                    <option value="30d">30 Days</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Module Deck */}
            <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6">
              <div className="flex items-center gap-2.5 mb-4">
                <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-base font-extrabold text-slate-950 dark:text-white">Application Module Gateways</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {modules.map((mod) => (
                  <div key={mod.id} className="p-4 rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-slate-950 dark:text-white">{mod.name}</span>
                        <span className="px-2 py-0.5 rounded-md border border-slate-300 dark:border-slate-600 text-[11px] font-bold text-slate-700 dark:text-slate-300">{mod.category}</span>
                      </div>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1.5">{mod.desc}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-3 border-t-2 border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleModuleField(mod.id, 'enabled')}
                          className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border-2 cursor-pointer ${
                            mod.enabled
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-600 dark:text-emerald-200'
                              : 'bg-slate-100 border-slate-300 text-slate-600 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {mod.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleModuleField(mod.id, 'maintenance')}
                          className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border-2 cursor-pointer ${
                            mod.maintenance
                              ? 'bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-950/50 dark:border-amber-600 dark:text-amber-200'
                              : 'bg-white border-slate-300 text-slate-700 dark:bg-slate-900 dark:border-slate-600 dark:text-slate-200'
                          }`}
                        >
                          {mod.maintenance ? 'Maintenance' : 'Live'}
                        </button>
                      </div>
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate(mod.route)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border-2 border-indigo-600 text-xs font-extrabold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
                        >
                          Open
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 6. AI MODELS TAB ==================== */}
        {activeTab === 'models' && (
          <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-4 sm:p-6">
            <HospitalAiModelManager onShowToast={addToast} />
          </div>
        )}

        {/* ==================== 7. SECURITY, PASSKEYS & AUDIT TAB ==================== */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            {/* Exclusive Identity + Passkey Vault + HMAC Audit */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-indigo-600 border-2 border-indigo-400 text-white flex items-center justify-center shrink-0">
                      <Fingerprint className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
                        Exclusive Admin Passkey Vault
                      </h2>
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Hardware FIDO2 passkeys enrolled strictly for Josephhaxzy@gmail.com
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-xl border-2 border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-xs font-extrabold text-emerald-800 dark:text-emerald-200 whitespace-nowrap">
                    {adminSession?.passkeysRegisteredCount ?? 0} Active Keys
                  </span>
                </div>

                {/* Registered Passkeys List */}
                <div className="space-y-2.5">
                  {(adminSession?.passkeys || []).length === 0 ? (
                    <div className="p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      No WebAuthn hardware passkeys enrolled yet. Master Passkey configured: {adminSession?.masterPasskeyConfigured ? 'Yes' : 'No'}.
                    </div>
                  ) : (
                    (adminSession?.passkeys || []).map((pk) => (
                      <div
                        key={pk.id}
                        className="p-3.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-extrabold text-slate-950 dark:text-white truncate flex items-center gap-2">
                            <KeyRound className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                            <span>{pk.device_name || 'Registered Admin Device'}</span>
                          </div>
                          <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-0.5">
                            Added {formatDateTime(pk.created_at)} · Last used {formatDateTime(pk.last_used_at)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={passkeyBusy}
                          onClick={() => void handleDeletePasskey(pk.id)}
                          className="p-2 rounded-xl border-2 border-rose-400 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer disabled:opacity-50"
                          title="Remove Passkey"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Enroll Additional Device Passkey */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t-2 border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    value={newPasskeyLabel}
                    onChange={(e) => setNewPasskeyLabel(e.target.value)}
                    placeholder="Device label (e.g. Office Workstation)"
                    className="flex-1 px-3.5 py-2.5 text-xs font-bold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    disabled={passkeyBusy}
                    onClick={() => void handleEnrollPasskey()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-indigo-700 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Fingerprint className="w-4 h-4" />
                    <span>{passkeyBusy ? 'Waiting...' : 'Enroll Device Passkey'}</span>
                  </button>
                </div>
              </div>

              {/* Hash-Chain Audit & Security Hardening Check */}
              <div className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-emerald-600 border-2 border-emerald-400 text-white flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="text-base font-extrabold text-slate-950 dark:text-white">
                          HMAC Hash-Chain & Gate Integrity
                        </h2>
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Verify sequential audit log cryptography & exclusive admin guardrails
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                      <div className="font-bold text-slate-500 dark:text-slate-400">Hash Chain Status</div>
                      <div className="text-sm font-black text-emerald-700 dark:text-emerald-300 mt-1 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        {analytics?.chainIntegrity?.valid === false ? 'Integrity Warning' : 'Cryptographically Valid'}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900">
                      <div className="font-bold text-slate-500 dark:text-slate-400">Audited Ledger Rows</div>
                      <div className="text-sm font-black text-slate-950 dark:text-white mt-1 tabular-nums">
                        {analytics?.chainIntegrity?.totalEvents ?? metrics?.totalAuditLogs ?? 0} verified events
                      </div>
                    </div>
                  </div>

                  {auditCheckResult && (
                    <div className="p-3.5 rounded-xl border-2 border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-xs font-bold text-indigo-950 dark:text-indigo-100">
                      Live Audit Executed · Hash Chain: {auditCheckResult?.hashChainIntegrity?.valid ? 'PASSED' : 'FAILED'} · Total Audits Checked: {auditCheckResult?.hashChainIntegrity?.totalEvents ?? 0}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={controlBusy !== null}
                    onClick={() => void handleSecurityAudit()}
                    className="flex-1 py-3 px-4 rounded-xl border-2 border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {controlBusy === 'security_audit' ? 'Auditing Hash Chain...' : 'Run Cryptographic Hash-Chain Audit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLock()}
                    className="py-3 px-4 rounded-xl border-2 border-rose-400 dark:border-rose-600 text-rose-700 dark:text-rose-200 text-xs font-extrabold hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                  >
                    Lock Admin Gate
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Broadcast Composer */}
              <form
                onSubmit={handleSendBroadcast}
                className="bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-5 sm:p-6 space-y-3.5 h-fit"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Megaphone className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <h2 className="text-base font-extrabold text-slate-950 dark:text-white">System Neural Broadcast</h2>
                </div>
                <input
                  type="text"
                  required
                  value={broadcastForm.subject}
                  onChange={(e) => setBroadcastForm((f) => ({ ...f, subject: e.target.value }))}
                  placeholder="Alert subject"
                  className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900"
                />
                <textarea
                  required
                  rows={4}
                  value={broadcastForm.content}
                  onChange={(e) => setBroadcastForm((f) => ({ ...f, content: e.target.value }))}
                  placeholder="Announcement or urgent operational alert message..."
                  className="w-full px-3.5 py-2.5 text-xs font-medium rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 resize-none"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={broadcastForm.targetRole}
                    onChange={(e) => setBroadcastForm((f) => ({ ...f, targetRole: e.target.value as any }))}
                    className="px-3 py-2.5 text-xs font-bold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                  >
                    <option value="all">All Users</option>
                    <option value="doctor">Doctors</option>
                    <option value="nurse">Nurses</option>
                    <option value="patient">Patients</option>
                    <option value="admin">Admins</option>
                  </select>
                  <select
                    value={broadcastForm.priority}
                    onChange={(e) => setBroadcastForm((f) => ({ ...f, priority: e.target.value as any }))}
                    className="px-3 py-2.5 text-xs font-bold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                    <option value="stat_emergency">Emergency</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={broadcastBusy}
                  className="w-full py-3 text-xs font-extrabold rounded-xl border-2 border-indigo-700 bg-indigo-600 hover:bg-indigo-700 text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {broadcastBusy ? 'Sending...' : 'Dispatch Broadcast'}
                </button>

                {securityAlerts.length > 0 && (
                  <div className="pt-4 mt-2 border-t-2 border-slate-200 dark:border-slate-800 space-y-2.5">
                    <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-200">Recent Security Alerts</h3>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {securityAlerts.slice(0, 8).map((a) => (
                        <div key={a.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 text-[11px]">
                          <div className="font-extrabold text-slate-950 dark:text-white truncate">{a.subject || a.event_type}</div>
                          <div className="text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">{a.content}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </form>

              {/* Full Audit Ledger */}
              <div className="lg:col-span-2 bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-700 rounded-2xl overflow-hidden flex flex-col">
                <div className="p-5 border-b-2 border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-extrabold text-slate-950 dark:text-white">Immutable Audit Log Ledger</h2>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder="Filter audit events..."
                      className="w-full pl-9 pr-3 py-2 text-xs font-bold rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                      <tr className="border-b-2 border-slate-200 dark:border-slate-800">
                        <th className="py-3 px-4">Time</th>
                        <th className="py-3 px-4">Action</th>
                        <th className="py-3 px-4">Actor</th>
                        <th className="py-3 px-4">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-slate-100 dark:divide-slate-800">
                      {filteredAudits.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-10 text-center font-bold text-slate-500">
                            No matching audit entries found.
                          </td>
                        </tr>
                      ) : (
                        filteredAudits.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="py-3 px-4 whitespace-nowrap font-bold text-slate-500 tabular-nums">
                              {formatDateTime(log.created_at)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-mono font-extrabold text-slate-950 dark:text-white">
                              {log.action}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-bold text-slate-700 dark:text-slate-200">
                              {log.actor_email || 'system'}
                            </td>
                            <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">
                              {log.details || log.resource || '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================== CREATE USER MODAL ==================== */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUser}
            className="w-full max-w-lg bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-600 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-950 dark:text-white">Create User Account</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Full Name" value={createForm.displayName} onChange={(e) => setCreateForm((f) => ({ ...f, displayName: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <input required type="email" placeholder="Email Address" value={createForm.email} onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <input required minLength={8} type="password" placeholder="Password (min 8 chars)" value={createForm.password} onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <select value={createForm.role} onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-bold">
                {ROLE_OPTIONS.filter((r) => r !== 'admin').map((r) => (
                  <option key={r} value={r}>{r.replace('_', ' ')}</option>
                ))}
              </select>
              <input placeholder="Facility / Hospital" value={createForm.facility} onChange={(e) => setCreateForm((f) => ({ ...f, facility: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <input placeholder="Specialty" value={createForm.specialty} onChange={(e) => setCreateForm((f) => ({ ...f, specialty: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <input placeholder="Phone Number" value={createForm.phone} onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <input placeholder="License Number" value={createForm.licenseNumber} onChange={(e) => setCreateForm((f) => ({ ...f, licenseNumber: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={createBusy} className="px-5 py-2.5 text-xs font-extrabold rounded-xl border-2 border-indigo-700 bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 cursor-pointer">
                {createBusy ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== EDIT USER MODAL ==================== */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveUserEdit}
            className="w-full max-w-lg bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-600 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-950 dark:text-white">Edit User Account</h3>
                <p className="text-xs font-semibold text-slate-500">{editingUser.email}</p>
              </div>
              <button type="button" onClick={() => setEditingUser(null)} className="text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Full Name" value={editForm.displayName} onChange={(e) => setEditForm((f) => ({ ...f, displayName: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <select
                disabled={String(editingUser.email || '').toLowerCase() === EXCLUSIVE_ADMIN_EMAIL}
                value={editForm.role}
                onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))}
                className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-bold disabled:opacity-60"
              >
                {ROLE_OPTIONS.filter(
                  (r) => r !== 'admin' || String(editingUser.email || '').toLowerCase() === EXCLUSIVE_ADMIN_EMAIL
                ).map((r) => (
                  <option key={r} value={r}>{r.replace('_', ' ')}</option>
                ))}
              </select>
              <select
                disabled={String(editingUser.email || '').toLowerCase() === EXCLUSIVE_ADMIN_EMAIL}
                value={editForm.status}
                onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}
                className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-bold disabled:opacity-60"
              >
                <option value="active">Active</option>
                <option value="pending_verification">Pending Verification</option>
                <option value="suspended">Suspended</option>
              </select>
              <input placeholder="Facility / Hospital" value={editForm.facility} onChange={(e) => setEditForm((f) => ({ ...f, facility: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <input placeholder="Specialty" value={editForm.specialty} onChange={(e) => setEditForm((f) => ({ ...f, specialty: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <input placeholder="Phone Number" value={editForm.phone} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))} className="px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
              <input placeholder="License Number" value={editForm.licenseNumber} onChange={(e) => setEditForm((f) => ({ ...f, licenseNumber: e.target.value }))} className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 font-semibold" />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setEditingUser(null)} className="px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={editBusy} className="px-5 py-2.5 text-xs font-extrabold rounded-xl border-2 border-indigo-700 bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 cursor-pointer">
                {editBusy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== DELETE CONFIRM MODAL ==================== */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#0e1628] border-2 border-slate-300 dark:border-slate-600 rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-extrabold text-slate-950 dark:text-white">Delete Account</h3>
            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
              Permanently remove <span className="font-extrabold text-slate-950 dark:text-white">{deleteTarget.email}</span> and revoke all active sessions? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2.5">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-slate-300 dark:border-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={() => void handleConfirmDelete()} className="px-4 py-2.5 text-xs font-extrabold rounded-xl border-2 border-rose-700 bg-rose-600 hover:bg-rose-700 text-white cursor-pointer">
                Delete Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
