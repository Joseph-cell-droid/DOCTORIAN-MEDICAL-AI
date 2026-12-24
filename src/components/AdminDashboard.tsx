import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  Search,
  Shield,
  Activity,
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  HardDrive,
  Wifi,
  WifiOff,
  X,
  UserCheck,
  Zap,
  Layers,
  Check,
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
  Clock,
  Lock,
  ExternalLink
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { api, probeServerConnection } from '../api';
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
  addToast?: (msg: string, type: 'success' | 'error' | 'info') => void;
  onNavigate?: (view: string) => void;
}

type AdminTab = 'overview' | 'users' | 'monitoring' | 'controls' | 'models' | 'security';

interface ModuleControlState {
  id: string;
  name: string;
  category: string;
  route: string;
  desc: string;
  enabled: boolean;
  maintenance: boolean;
}

const ADMIN_MODULES_STORAGE_KEY = 'doctorian_admin_module_controls';

const DEFAULT_MODULE_CONTROLS: ModuleControlState[] = [
  { id: 'ai_nexus', name: 'Medical AI & Consultation', category: 'Intelligence', route: 'ai_nexus', desc: 'Clinical reasoning, guideline grounding, and voice assist.', enabled: true, maintenance: false },
  { id: 'research', name: 'Worldwide Search & Research', category: 'Search', route: 'research', desc: 'Global web search, offline cache, URL reader, and dictionaries.', enabled: true, maintenance: false },
  { id: 'monitor', name: 'Clinical Monitor & ECG', category: 'Biometrics', route: 'monitor', desc: 'Arduino, BLE, wearable, and live patient telemetry.', enabled: true, maintenance: false },
  { id: 'diagnostic_lab', name: 'Diagnostic Laboratory', category: 'Pathology', route: 'diagnostic_lab', desc: 'Lab order intake, microscopy imaging, and critical flags.', enabled: true, maintenance: false },
  { id: 'app_medics', name: 'E-Pharmacy & Medics', category: 'Dispensary', route: 'app_medics', desc: 'Prescription dispensing, stock control, and MoMo orders.', enabled: true, maintenance: false },
  { id: 'server_network', name: 'Encrypted Chat', category: 'Comms', route: 'server_network', desc: 'Team rooms, consultations, media sharing, and offline queue.', enabled: true, maintenance: false },
  { id: 'records', name: 'Health Records Vault', category: 'EHR', route: 'records', desc: 'Longitudinal patient records, uploads, and encrypted vault.', enabled: true, maintenance: false },
  { id: 'emergency', name: 'Emergency SOS & Dispatch', category: 'Triage', route: 'emergency', desc: 'Emergency dispatch, referral routing, and SMS bridge.', enabled: true, maintenance: false },
  { id: 'doctors_dashboard', name: 'Clinician Command Portal', category: 'Staff', route: 'doctors_dashboard', desc: 'Wards, beds, rounding desk, and e-prescribing.', enabled: true, maintenance: false },
  { id: 'biosecurity', name: 'Bio-Security & Audit Shield', category: 'Security', route: 'biosecurity', desc: 'Hash-chain integrity audit and session monitoring.', enabled: true, maintenance: false },
  { id: 'billing', name: 'Billing & Credits', category: 'Finance', route: 'billing', desc: 'Revenue ledger, SMS credits, and storage quotas.', enabled: true, maintenance: false }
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

function getRoleBadgeClass(role: string): string {
  switch (role) {
    case 'admin':
    case 'hospital_admin':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30';
    case 'doctor':
    case 'nurse':
      return 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30';
    case 'laboratory':
    case 'pharmacist':
      return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
}

function getStatusTextClass(status: string): string {
  if (status === 'active') return 'text-emerald-700 dark:text-emerald-400';
  if (status === 'suspended') return 'text-rose-700 dark:text-rose-400';
  return 'text-amber-700 dark:text-amber-400';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ addToast, onNavigate }) => {
  const arduino = useArduinoContext();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Real Server Overview & Connections
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof api.admin.overview>> | null>(null);
  const [connections, setConnections] = useState<any>(null);
  const [probeResult, setProbeResult] = useState<{ ok: boolean; latencyMs?: number; checkedAt: string } | null>(null);
  const [sseTest, setSseTest] = useState<{ running: boolean; ok?: boolean; events?: number; firstFrameMs?: number | null; totalMs?: number }>({ running: false });
  const [controlBusy, setControlBusy] = useState<string | null>(null);
  const [lastControlMsg, setLastControlMsg] = useState<string | null>(null);
  const [neuralState, setNeuralState] = useState(() => getNeuralConnectionState());

  // User Management State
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

  // Security & Audit
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [securityAlerts, setSecurityAlerts] = useState<any[]>([]);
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
    const [ovRes, connRes, logsRes, pendingRes, secRes] = await Promise.allSettled([
      api.admin.overview(),
      api.admin.connectionsSummary(),
      api.admin.auditLogs(),
      api.admin.pendingClinicians(),
      api.admin.getSecurityAlerts()
    ]);

    if (ovRes.status === 'fulfilled') setOverview(ovRes.value);
    if (connRes.status === 'fulfilled') setConnections(connRes.value);
    if (logsRes.status === 'fulfilled') setAuditLogs(logsRes.value);
    if (pendingRes.status === 'fulfilled') setPendingClinicians(pendingRes.value || []);
    if (secRes.status === 'fulfilled') setSecurityAlerts(secRes.value.alerts || []);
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

  // Actions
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

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter((l) =>
      `${l.action || ''} ${l.actor_email || ''} ${l.resource || ''} ${l.details || ''}`.toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const metrics = overview?.metrics;
  const sys = overview?.system;

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
    { id: 'users', label: `Users${usersGlobalTotal ? ` (${usersGlobalTotal})` : ''}`, icon: <Users className="w-4 h-4" /> },
    { id: 'monitoring', label: 'Monitoring', icon: <Server className="w-4 h-4" /> },
    { id: 'controls', label: 'Controls', icon: <Sliders className="w-4 h-4" /> },
    { id: 'models', label: 'AI Models', icon: <Cpu className="w-4 h-4" /> },
    { id: 'security', label: 'Security & Audit', icon: <Shield className="w-4 h-4" /> }
  ];

  return (
    <div className="min-h-full bg-slate-50 dark:bg-[#080d18] text-slate-900 dark:text-slate-100 pb-12">
      {/* Top Header */}
      <div className="border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0c1322] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                  Admin Console
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Live application monitoring, user management, controls, and audit history
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleRunProbe()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Zap className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                {probeResult?.ok ? `${probeResult.latencyMs} ms` : 'Ping Server'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add User
              </button>
              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={refreshing}
                title="Refresh telemetry"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar -mb-px">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {loading && !overview ? (
          <div className="py-20 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading live server telemetry...
          </div>
        ) : null}

        {/* ==================== OVERVIEW TAB ==================== */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Key Live Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'Total Accounts',
                  value: (metrics?.totalUsers ?? metrics?.activeStaffAccounts ?? 0).toLocaleString(),
                  meta: `${metrics?.onlineUsers ?? usersOnlineTotal} online · ${metrics?.pendingUsers ?? pendingClinicians.length} pending`,
                  icon: <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                },
                {
                  label: 'Patient Records',
                  value: (metrics?.totalPatients ?? 0).toLocaleString(),
                  meta: `${metrics?.activeReferrals ?? 0} referrals · ${metrics?.totalAppointments ?? 0} appointments`,
                  icon: <Database className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                },
                {
                  label: 'Prescriptions & Labs',
                  value: ((metrics?.totalPrescriptions ?? 0) + (metrics?.totalLabs ?? 0)).toLocaleString(),
                  meta: `${metrics?.pendingApprovals ?? 0} rx pending · ${metrics?.criticalLabs ?? 0} critical labs`,
                  icon: <Activity className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                },
                {
                  label: 'Server Health',
                  value: sys ? `${sys.dbPingMs} ms` : '—',
                  meta: sys ? `RAM ${sys.rssMb} MB · Up ${formatUptime(sys.uptimeSec)}` : 'Awaiting heartbeat',
                  icon: <Server className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                }
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</span>
                    {card.icon}
                  </div>
                  <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white tracking-tight">
                    {card.value}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 truncate">{card.meta}</p>
                </div>
              ))}
            </div>

            {/* Pending Clinicians Callout (only shown if there are real pending accounts) */}
            {pendingClinicians.length > 0 && (
              <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-medium text-sm">
                    <AlertTriangle className="w-4 h-4" />
                    {pendingClinicians.length} clinician account{pendingClinicians.length === 1 ? '' : 's'} waiting for verification
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('pending_verification');
                      setActiveTab('users');
                    }}
                    className="text-xs font-medium text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0"
                  >
                    Open queue
                  </button>
                </div>
                <div className="divide-y divide-amber-200/70 dark:divide-amber-500/20">
                  {pendingClinicians.slice(0, 4).map((p) => (
                    <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <span className="font-medium text-slate-900 dark:text-white">{p.display_name || p.email}</span>
                        <span className="text-xs text-slate-600 dark:text-slate-400 ml-2">
                          {p.role} · {p.facility || 'Unspecified facility'} · License: {p.license_number || 'None'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleVerifyClinician(p.id, true)}
                          className="px-2.5 py-1 text-xs font-medium rounded-md bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVerifyClinician(p.id, false)}
                          className="px-2.5 py-1 text-xs font-medium rounded-md border border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 whitespace-nowrap"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Main Analytics Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Real SQLite Table Distribution */}
              <div className="lg:col-span-2 bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Database Record Volume</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Live SQLite counts · Size {formatBytes(sys?.dbSizeBytes || connections?.database?.sizeBytes || 0)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('monitoring')}
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
                  >
                    System diagnostics
                  </button>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dbChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12px'
                        }}
                      />
                      <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* System Runtime Snapshot */}
              <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">Runtime Snapshot</h2>
                  <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {[
                      { k: 'Active Sessions', v: String(metrics?.activeSessions ?? 0) },
                      { k: 'WebSocket Nodes', v: String(sys?.connectedSockets ?? connections?.neuralMesh?.connectedSockets ?? (neuralState.connected ? 1 : 0)) },
                      { k: 'Heap Memory', v: sys ? `${sys.heapUsedMb} / ${sys.heapTotalMb} MB` : '—' },
                      { k: 'AI Engine', v: sys?.geminiConfigured ? `Live (${sys.activeGeminiModel})` : 'Fallback Mode' },
                      { k: 'Search Cache', v: sys?.caches ? `${sys.caches.googleSearchEntries} queries` : '—' },
                      { k: 'Dictionary Cache', v: sys?.caches ? `${sys.caches.dictionaryEntries} entries · ${sys.caches.dictionaryPacks} packs` : '—' },
                      { k: 'Node Runtime', v: sys ? `${sys.nodeVersion} (${sys.platform})` : '—' },
                      { k: 'GSM Gateway', v: connections?.gsmGateway?.connected ? 'Connected' : 'Standby' }
                    ].map((row) => (
                      <div key={row.k} className="py-2 flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">{row.k}</dt>
                        <dd className="font-mono font-medium text-slate-900 dark:text-slate-200 text-right truncate">
                          {row.v}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="pt-4 mt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSystemControl('optimize')}
                    disabled={controlBusy !== null}
                    className="flex-1 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                  >
                    {controlBusy === 'optimize' ? 'Optimizing...' : 'Optimize DB'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSystemControl('backup')}
                    disabled={controlBusy !== null}
                    className="flex-1 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {controlBusy === 'backup' ? 'Exporting...' : 'Export Snapshot'}
                  </button>
                </div>
              </div>
            </div>

            {/* Recent Audit Activity */}
            <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Audit Activity</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('security')}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
                >
                  View all logs
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.length === 0 ? (
                  <p className="px-5 py-8 text-center text-xs text-slate-500">No audit records yet.</p>
                ) : (
                  auditLogs.slice(0, 6).map((log) => (
                    <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono font-medium text-slate-900 dark:text-slate-100">{log.action}</span>
                        <span className="text-slate-500 dark:text-slate-400 mx-2">·</span>
                        <span className="text-slate-600 dark:text-slate-300">{log.actor_email || 'system'}</span>
                        {log.details && (
                          <span className="text-slate-500 dark:text-slate-400 ml-2 truncate">{log.details}</span>
                        )}
                      </div>
                      <span className="text-slate-400 tabular-nums shrink-0">{formatDateTime(log.created_at)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== USERS TAB ==================== */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            {/* Compact Breakdown Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Total Registered', value: usersGlobalTotal },
                { label: 'Clinicians & Staff', value: usersBreakdown.doctors },
                { label: 'Online Right Now', value: usersOnlineTotal },
                { label: 'Pending Review', value: usersBreakdown.pending }
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3"
                >
                  <div className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</div>
                  <div className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {stat.value.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>

            {/* Filter Toolbar */}
            <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name, email, facility, phone, or license..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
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
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="pending_verification">Pending Verification</option>
                  <option value="suspended">Suspended</option>
                </select>

                <button
                  type="button"
                  onClick={() => setOnlineOnly((v) => !v)}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    onlineOnly
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Online Only
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            {/* Users Data Table */}
            <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Facility / License</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Last Login</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {usersLoading && users.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-xs text-slate-500">
                          Loading users...
                        </td>
                      </tr>
                    ) : users.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-xs text-slate-500">
                          No accounts match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3 min-w-[200px]">
                              <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-semibold text-xs flex items-center justify-center shrink-0 uppercase">
                                {(u.displayName || u.email || '?').slice(0, 2)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                                  <span>{u.displayName || u.display_name || 'Unnamed User'}</span>
                                  {u.isOnline && (
                                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Online" />
                                  )}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                  {u.email}
                                  {u.phone ? ` · ${u.phone}` : ''}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-0.5 text-[11px] font-medium rounded-md border capitalize ${getRoleBadgeClass(u.role)}`}>
                              {String(u.role || 'patient').replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-xs text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                              {u.facility || '—'}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                              {u.specialty || 'General'}
                              {u.licenseNumber ? ` · ${u.licenseNumber}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`text-xs font-medium capitalize ${getStatusTextClass(u.status)}`}>
                              {String(u.status || 'active').replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatDateTime(u.lastLoginAt)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1">
                              {u.status === 'pending_verification' && (
                                <button
                                  type="button"
                                  onClick={() => void handleVerifyClinician(u.id, true)}
                                  title="Approve clinician"
                                  className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15"
                                >
                                  <UserCheck className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditUser(u)}
                                title="Edit account"
                                className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleQuickStatus(u, u.status === 'suspended' ? 'active' : 'suspended')}
                                title={u.status === 'suspended' ? 'Reactivate account' : 'Suspend account'}
                                className={`p-1.5 rounded-md ${
                                  u.status === 'suspended'
                                    ? 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15'
                                    : 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/15'
                                }`}
                              >
                                <Lock className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRevokeSessions(u)}
                                title="Revoke active sessions"
                                className="p-1.5 rounded-md text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-500/15"
                              >
                                <LogOut className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(u)}
                                title="Delete account"
                                className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="tabular-nums">
                  Showing {users.length} of {usersTotal} filtered accounts
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={usersPage <= 1 || usersLoading}
                    onClick={() => void loadUsers(usersPage - 1)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Previous
                  </button>
                  <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                    Page {usersPage} / {usersPages}
                  </span>
                  <button
                    type="button"
                    disabled={usersPage >= usersPages || usersLoading}
                    onClick={() => void loadUsers(usersPage + 1)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== MONITORING TAB ==================== */}
        {activeTab === 'monitoring' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Database */}
              <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold flex items-center gap-2">
                    <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    Database
                  </span>
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {connections?.database?.status || 'connected'}
                  </span>
                </div>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between"><dt className="text-slate-500">Ping Latency</dt><dd className="font-mono">{connections?.database?.pingMs ?? sys?.dbPingMs ?? '—'} ms</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Storage Size</dt><dd className="font-mono">{formatBytes(connections?.database?.sizeBytes || sys?.dbSizeBytes || 0)}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Engine</dt><dd className="font-mono truncate max-w-[150px]">{connections?.database?.engine || 'SQLite WAL'}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Audit Entries</dt><dd className="font-mono">{connections?.database?.auditCount ?? metrics?.totalAuditLogs ?? 0}</dd></div>
                </dl>
              </div>

              {/* AI & Search */}
              <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    AI & Search Engine
                  </span>
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {connections?.aiEngine?.status || 'ready'}
                  </span>
                </div>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between"><dt className="text-slate-500">Active Model</dt><dd className="font-mono">{connections?.aiEngine?.geminiModel || sys?.activeGeminiModel || '—'}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Fallback Model</dt><dd className="font-mono">{connections?.aiEngine?.geminiFallbackModel || '—'}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Search Cache</dt><dd className="font-mono">{sys?.caches?.googleSearchEntries ?? 0} entries</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Dict Packs Cached</dt><dd className="font-mono">{sys?.caches?.dictionaryPacks ?? 0} packs</dd></div>
                </dl>
              </div>

              {/* Live Mesh & Hardware */}
              <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold flex items-center gap-2">
                    <Radio className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    Realtime & Hardware
                  </span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {neuralState.connected ? 'Socket Open' : 'Polling'}
                  </span>
                </div>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between"><dt className="text-slate-500">Connected Sockets</dt><dd className="font-mono">{connections?.neuralMesh?.connectedSockets ?? sys?.connectedSockets ?? 0}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Watch Readings</dt><dd className="font-mono">{connections?.wearableBridge?.storedReadings ?? metrics?.watchReadings ?? 0}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Arduino Status</dt><dd className="font-mono">{arduino.connection?.connected ? 'Connected' : 'Disconnected'}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">GSM SMS Bridge</dt><dd className="font-mono">{connections?.gsmGateway?.connected ? 'Online' : 'Standby'}</dd></div>
                </dl>
              </div>
            </div>

            {/* Process Resources & Diagnostics */}
            <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Server Diagnostics & Maintenance</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Run live streaming checks, integrity verification, WAL optimization, and session cleanup.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSseTest()}
                    disabled={sseTest.running}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    {sseTest.running ? 'Testing SSE...' : 'Test Live Stream'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      reconnectNeuralMeshClient();
                      notify('Reconnecting realtime WebSocket mesh...', 'info');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Reconnect Mesh
                  </button>
                </div>
              </div>

              {sseTest.ok !== undefined && (
                <div className={`px-3.5 py-2.5 rounded-lg text-xs border ${sseTest.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-300' : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-300'}`}>
                  {sseTest.ok
                    ? `SSE check passed · ${sseTest.events} frames received · first frame ${sseTest.firstFrameMs ?? '—'} ms · total ${sseTest.totalMs} ms`
                    : 'SSE check failed. Verify network connection and admin session.'}
                </div>
              )}

              {lastControlMsg && (
                <div className="px-3.5 py-2.5 rounded-lg text-xs bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 text-indigo-800 dark:text-indigo-200">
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
                    className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors disabled:opacity-50"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {controlBusy === btn.action ? 'Running...' : btn.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{btn.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== CONTROLS TAB ==================== */}
        {activeTab === 'controls' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Platform Operation Toggles</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Changes apply immediately across this workspace.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePreloadOffline()}
                    disabled={preloadingOffline}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    {preloadingOffline ? 'Caching...' : 'Preload Offline Cache'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const reset = resetOperationsConfig();
                      setOpsConfig(reset);
                      notify('Restored default operations config.', 'info');
                    }}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Reset Defaults
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
                {TOGGLE_LABELS.map((item) => {
                  const on = Boolean(opsConfig.toggles[item.key]);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleOperation(item.key)}
                      className="text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">{item.label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</div>
                      </div>
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                          on ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                            on ? 'translate-x-4' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1.5">Operating Mode</label>
                  <select
                    value={opsConfig.operatingMode}
                    onChange={(e) => setOpsConfig(saveOperationsConfig({ operatingMode: e.target.value as any }))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="standard">Standard</option>
                    <option value="emergency">Emergency Priority</option>
                    <option value="ambulatory">Ambulatory / Field</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1.5">Telemetry Rate</label>
                  <select
                    value={opsConfig.telemetryRate}
                    onChange={(e) => setOpsConfig(saveOperationsConfig({ telemetryRate: e.target.value as any }))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="100Hz">High (100Hz)</option>
                    <option value="1Hz">Balanced (1Hz)</option>
                    <option value="0.1Hz">Low Power (0.1Hz)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1.5">Session Timeout</label>
                  <select
                    value={opsConfig.sessionTimeout}
                    onChange={(e) => setOpsConfig(saveOperationsConfig({ sessionTimeout: e.target.value as any }))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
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
            <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Application Modules</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {modules.map((mod) => (
                  <div key={mod.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900 dark:text-white">{mod.name}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">{mod.category}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{mod.desc}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleModuleField(mod.id, 'enabled')}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md ${
                            mod.enabled
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {mod.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleModuleField(mod.id, 'maintenance')}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md ${
                            mod.maintenance
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {mod.maintenance ? 'Maintenance' : 'Live'}
                        </button>
                      </div>
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate(mod.route)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          Open
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================== AI MODELS TAB ==================== */}
        {activeTab === 'models' && (
          <div className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
            <HospitalAiModelManager onShowToast={addToast} />
          </div>
        )}

        {/* ==================== SECURITY & AUDIT TAB ==================== */}
        {activeTab === 'security' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Broadcast Composer */}
            <form
              onSubmit={handleSendBroadcast}
              className="bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 h-fit"
            >
              <div className="flex items-center gap-2 mb-1">
                <Megaphone className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">System Broadcast</h2>
              </div>
              <input
                type="text"
                required
                value={broadcastForm.subject}
                onChange={(e) => setBroadcastForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="Alert subject"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <textarea
                required
                rows={4}
                value={broadcastForm.content}
                onChange={(e) => setBroadcastForm((f) => ({ ...f, content: e.target.value }))}
                placeholder="Announcement or urgent alert message..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 resize-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={broadcastForm.targetRole}
                  onChange={(e) => setBroadcastForm((f) => ({ ...f, targetRole: e.target.value as any }))}
                  className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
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
                  className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="normal">Normal</option>
                  <option value="urgent">Urgent</option>
                  <option value="stat_emergency">Emergency</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={broadcastBusy}
                className="w-full py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors disabled:opacity-50"
              >
                {broadcastBusy ? 'Sending...' : 'Send Broadcast'}
              </button>

              {securityAlerts.length > 0 && (
                <div className="pt-4 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Recent Security Alerts</h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {securityAlerts.slice(0, 8).map((a) => (
                      <div key={a.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 text-[11px]">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{a.subject || a.event_type}</div>
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{a.content}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>

            {/* Full Audit Ledger */}
            <div className="lg:col-span-2 bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Audit Log Ledger</h2>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Filter audit events..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />
                </div>
              </div>
              <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-500 uppercase">
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2.5 px-4">Time</th>
                      <th className="py-2.5 px-4">Action</th>
                      <th className="py-2.5 px-4">Actor</th>
                      <th className="py-2.5 px-4">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredAudits.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-slate-500">
                          No matching audit entries found.
                        </td>
                      </tr>
                    ) : (
                      filteredAudits.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 whitespace-nowrap text-slate-500 tabular-nums">
                            {formatDateTime(log.created_at)}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap font-mono font-medium text-slate-900 dark:text-slate-100">
                            {log.action}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {log.actor_email || 'system'}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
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
        )}
      </div>

      {/* ==================== CREATE USER MODAL ==================== */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUser}
            className="w-full max-w-lg bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">Create User Account</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Full Name" value={createForm.displayName} onChange={(e) => setCreateForm((f) => ({ ...f, displayName: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <input required type="email" placeholder="Email Address" value={createForm.email} onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <input required minLength={8} type="password" placeholder="Password (min 8 chars)" value={createForm.password} onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <select value={createForm.role} onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r.replace('_', ' ')}</option>
                ))}
              </select>
              <input placeholder="Facility / Hospital" value={createForm.facility} onChange={(e) => setCreateForm((f) => ({ ...f, facility: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <input placeholder="Specialty" value={createForm.specialty} onChange={(e) => setCreateForm((f) => ({ ...f, specialty: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <input placeholder="Phone Number" value={createForm.phone} onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <input placeholder="License Number" value={createForm.licenseNumber} onChange={(e) => setCreateForm((f) => ({ ...f, licenseNumber: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={createBusy} className="px-4 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50">
                {createBusy ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== EDIT USER MODAL ==================== */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveUserEdit}
            className="w-full max-w-lg bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Edit User Account</h3>
                <p className="text-xs text-slate-500">{editingUser.email}</p>
              </div>
              <button type="button" onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Full Name" value={editForm.displayName} onChange={(e) => setEditForm((f) => ({ ...f, displayName: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <select value={editForm.role} onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r.replace('_', ' ')}</option>
                ))}
              </select>
              <select value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="active">Active</option>
                <option value="pending_verification">Pending Verification</option>
                <option value="suspended">Suspended</option>
              </select>
              <input placeholder="Facility / Hospital" value={editForm.facility} onChange={(e) => setEditForm((f) => ({ ...f, facility: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <input placeholder="Specialty" value={editForm.specialty} onChange={(e) => setEditForm((f) => ({ ...f, specialty: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <input placeholder="Phone Number" value={editForm.phone} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
              <input placeholder="License Number" value={editForm.licenseNumber} onChange={(e) => setEditForm((f) => ({ ...f, licenseNumber: e.target.value }))} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingUser(null)} className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" disabled={editBusy} className="px-4 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50">
                {editBusy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== DELETE CONFIRM MODAL ==================== */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#0f1729] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Delete Account</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Permanently remove <span className="font-semibold text-slate-900 dark:text-white">{deleteTarget.email}</span> and revoke all active sessions? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="button" onClick={() => void handleConfirmDelete()} className="px-3.5 py-2 text-xs font-medium rounded-lg bg-rose-600 hover:bg-rose-700 text-white">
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
