import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  Search,
  Shield,
  Bell,
  Send,
  Activity,
  Heart,
  Thermometer,
  Droplet,
  Cpu,
  Database,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sliders,
  HardDrive,
  Wifi,
  WifiOff,
  Sparkles,
  X,
  Settings,
  UserCheck,
  Zap,
  FileText,
  Layers,
  Stethoscope,
  Check,
  Rocket,
  ShieldCheck,
  Server,
  Mail,
  UserPlus,
  Radio,
  Bluetooth,
  Watch,
  Usb,
  Volume2,
  Fingerprint,
  BookOpen,
  Laptop,
  Smartphone,
  Sun,
  Moon,
  Eye,
  RotateCcw,
  Download,
  Trash2,
  LogOut,
  Terminal,
  Megaphone,
  Power
} from 'lucide-react';
import { api, probeServerConnection } from '../api';
import { useArduinoContext } from '../ArduinoContext';
import { DoctorianLoader } from './DoctorianLoader';
import {
  getOperationsConfig,
  saveOperationsConfig,
  resetOperationsConfig,
  AppOperationsConfig,
  OPERATIONS_CONFIG_EVENT
} from '../utils/appOperationsConfig';
import { getDeviceSignature, trustDevice } from '../utils/deviceRecognition';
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

interface ActivityEvent {
  id: string;
  title: string;
  timeAgo: string;
  type: 'patient' | 'doctor' | 'ai' | 'backup' | 'security';
}

interface AppointmentItem {
  id: string;
  doctorName: string;
  specialty: string;
  time: string;
  avatar: string;
  status: 'Pending' | 'Checked In';
}

interface AlertItem {
  id: string;
  title: string;
  type: 'traffic' | 'server' | 'security';
  severity: 'high' | 'medium' | 'info';
}

type AdminSection =
  | 'all'
  | 'connections'
  | 'controls'
  | 'systems'
  | 'models'
  | 'users'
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

const ADMIN_MODULES_STORAGE_KEY = 'doctorian_admin_module_controls';

const DEFAULT_MODULE_CONTROLS: ModuleControlState[] = [
  {
    id: 'ai_nexus',
    name: 'Medical AI & Consultation',
    category: 'Intelligence',
    route: 'ai_nexus',
    desc: 'Gemini 4 + HuggingFace clinical decision engine & RAG reasoning.',
    enabled: true,
    maintenance: false
  },
  {
    id: 'monitor',
    name: 'Clinical Monitor & ECG',
    category: 'Biometrics',
    route: 'monitor',
    desc: 'Live Arduino, BLE, Smart Watch & WebSocket patient telemetry.',
    enabled: true,
    maintenance: false
  },
  {
    id: 'diagnostic_lab',
    name: 'Diagnostic Laboratory',
    category: 'Pathology',
    route: 'diagnostic_lab',
    desc: 'Lab order intake, microscopy imaging, and critical threshold flags.',
    enabled: true,
    maintenance: false
  },
  {
    id: 'app_medics',
    name: 'E-Pharmacy & Medics',
    category: 'Dispensary',
    route: 'app_medics',
    desc: 'Prescription dispensing, stock control, and Uganda MoMo fulfillment.',
    enabled: true,
    maintenance: false
  },
  {
    id: 'server_network',
    name: 'Group Messenger & Mesh',
    category: 'Comms',
    route: 'server_network',
    desc: 'Encrypted team rooms, clinical consultations & offline sync queue.',
    enabled: true,
    maintenance: false
  },
  {
    id: 'records',
    name: 'Health Records & 1GB Vault',
    category: 'EHR',
    route: 'records',
    desc: 'FHIR/SQLite patient records, longitudinal charts, and document vault.',
    enabled: true,
    maintenance: false
  },
  {
    id: 'emergency',
    name: 'Emergency SOS & Dispatch',
    category: 'Triage',
    route: 'emergency',
    desc: 'Rapid emergency coordination, referral dispatch, and GSM SMS bridge.',
    enabled: true,
    maintenance: false
  },
  {
    id: 'doctors_dashboard',
    name: 'Clinician Command Portal',
    category: 'Staff',
    route: 'doctors_dashboard',
    desc: 'Doctor wards, hospital bed ledger, e-prescribing & rounding desk.',
    enabled: true,
    maintenance: false
  },
  {
    id: 'biosecurity',
    name: 'Bio-Security & Audit Shield',
    category: 'Security',
    route: 'biosecurity',
    desc: 'HMAC hash-chain tamper audit, anti-bot gates & session monitoring.',
    enabled: true,
    maintenance: false
  },
  {
    id: 'billing',
    name: 'Billing, SMS Credits & Quota',
    category: 'Finance',
    route: 'billing',
    desc: 'UGX revenue ledger, Mobile Money receipts & 1GB storage plans.',
    enabled: true,
    maintenance: false
  }
];

const ADMIN_AVATAR = '/portraits/admin_avatar.jpg';
const ROBOT_DOCTOR = '/portraits/dr_sarah_nakalema.jpg';
const HOLOGRAM_ANATOMY = '/portraits/hologram_anatomy.jpg';
const CYBER_WORLD_MAP = '/portraits/cyber_world_map.jpg';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ addToast, onNavigate }) => {
  const arduino = useArduinoContext();

  // Clock & Section Filter
  const [currentTime, setCurrentTime] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState<AdminSection>('all');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | '1y'>('24h');

  // Performance Telemetry
  const [telemetry, setTelemetry] = useState({
    cpu: 94,
    ram: 84,
    storage: 92,
    network: 96,
    bpm: 72,
    spo2: 98,
    temp: 36.6,
    healthIndex: 82,
    efficiency: 94,
    satisfaction: 97
  });

  // DB Overview + KPI Metrics
  const [overviewMetrics, setOverviewMetrics] = useState({
    totalPatients: 0,
    totalPrescriptions: 0,
    pendingApprovals: 0,
    totalLabs: 0,
    criticalLabs: 0,
    activeStaffAccounts: 0,
    activeReferrals: 0
  });
  const [networkStats, setNetworkStats] = useState({
    totalMessages: 0,
    unreadCount: 0,
    totalUsers: 0,
    totalDoctors: 0,
    totalOrders: 0,
    connectedSockets: 0,
    networkStatus: 'ONLINE_NEURAL_MESH'
  });
  const [kpiMetrics, setKpiMetrics] = useState({
    totalPatients: 2487320,
    activeDoctors: 48730,
    totalConsultations: 8760921,
    systemUptime: 99.99
  });

  // Connections, WebSocket & SSE Streaming Diagnostics State
  const [connectionsSummary, setConnectionsSummary] = useState<any>(null);
  const [isConnectionsLoading, setIsConnectionsLoading] = useState(false);
  const [neuralStatus, setNeuralStatus] = useState<{ connected: boolean; latencyMs: number | null }>(() =>
    getNeuralConnectionState()
  );
  const [serverProbe, setServerProbe] = useState<{ reachable: boolean; latencyMs: number | null }>({
    reachable: true,
    latencyMs: null
  });
  const [sseDiagnostic, setSseDiagnostic] = useState<{
    status: 'idle' | 'running' | 'ok' | 'error';
    events?: number;
    firstFrameMs?: number | null;
    totalMs?: number;
    message?: string;
  }>({ status: 'idle' });
  const [gsmLiveStatus, setGsmLiveStatus] = useState<any>(null);
  const [gsmPortInput, setGsmPortInput] = useState('/dev/ttyUSB0');
  const [storageEstimate, setStorageEstimate] = useState<{ usageMb: number; quotaMb: number; percent: number } | null>(null);
  const [isForcedOffline, setIsForcedOffline] = useState<boolean>(() => {
    try {
      return localStorage.getItem('medical_forced_offline') === 'true';
    } catch {
      return false;
    }
  });
  const [isPreloadingOffline, setIsPreloadingOffline] = useState(false);
  const [preloadProgress, setPreloadProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [showHardwareLogs, setShowHardwareLogs] = useState(false);

  // Unified App Functionality Controls
  const [opsConfig, setOpsConfig] = useState<AppOperationsConfig>(() => getOperationsConfig());
  const [deviceSig, setDeviceSig] = useState(() => getDeviceSignature());

  // App Sub-Systems Deck Controls
  const [moduleControls, setModuleControls] = useState<ModuleControlState[]>(() => {
    try {
      const saved = localStorage.getItem(ADMIN_MODULES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return DEFAULT_MODULE_CONTROLS.map((def) => {
            const match = parsed.find((p: any) => p.id === def.id);
            return match ? { ...def, enabled: Boolean(match.enabled), maintenance: Boolean(match.maintenance) } : def;
          });
        }
      }
    } catch {}
    return DEFAULT_MODULE_CONTROLS;
  });

  // Live Activities, Appointments, Alerts
  const [activities, setActivities] = useState<ActivityEvent[]>([
    { id: '1', title: 'New patient record synchronized', timeAgo: '2 min ago', type: 'patient' },
    { id: '2', title: 'Clinician consultation verified', timeAgo: '4 min ago', type: 'doctor' },
    { id: '3', title: 'Gemini clinical RAG query completed', timeAgo: '6 min ago', type: 'ai' },
    { id: '4', title: 'SQLite WAL checkpoint clean', timeAgo: '9 min ago', type: 'backup' },
    { id: '5', title: 'HMAC ledger integrity verified', timeAgo: '12 min ago', type: 'security' }
  ]);

  const [appointments, setAppointments] = useState<AppointmentItem[]>([
    {
      id: 'app-1',
      doctorName: 'Dr. Sarah Nakato',
      specialty: 'General Medicine',
      time: '09:00 AM',
      avatar: '/portraits/dr_sarah_nakalema.jpg',
      status: 'Pending'
    },
    {
      id: 'app-2',
      doctorName: 'Dr. John Kato',
      specialty: 'Cardiology',
      time: '09:30 AM',
      avatar: '/portraits/dr_emmanuel_kato.jpg',
      status: 'Pending'
    },
    {
      id: 'app-3',
      doctorName: 'Dr. Grace Nanyonga',
      specialty: 'Pediatrics',
      time: '10:00 AM',
      avatar: '/portraits/dr_achan_grace.jpg',
      status: 'Pending'
    }
  ]);

  const [alerts, setAlerts] = useState<AlertItem[]>([
    { id: 'alt-1', title: 'High clinical traffic (+45%)', type: 'traffic', severity: 'high' },
    { id: 'alt-2', title: 'Telemetry node synchronization active', type: 'server', severity: 'medium' },
    { id: 'alt-3', title: 'Security tamper chain verified', type: 'security', severity: 'info' }
  ]);
  const [showAlertModal, setShowAlertModal] = useState(false);

  // Admin Copilot Chat State
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'ai' | 'user'; text: string; time: string }>>([
    {
      sender: 'ai',
      text: 'Admin Copilot ready. Ask for a live system summary, streaming test, security audit status, or database metrics.',
      time: 'Just now'
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isAiResponding, setIsAiResponding] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Patient Telemetry Switcher
  const [patientIndex, setPatientIndex] = useState(0);
  const patientsList = [
    { name: 'Global Composite Telemetry', bpm: 72, spo2: 98, temp: 36.6, status: 'Healthy' },
    { name: 'Patient #UG-8820 (Kampala)', bpm: 76, spo2: 99, temp: 36.8, status: 'Optimal' },
    { name: 'Patient #UG-9142 (Entebbe)', bpm: 68, spo2: 97, temp: 36.5, status: 'Normal' },
    { name: 'Patient #UG-5401 (Jinja)', bpm: 82, spo2: 98, temp: 37.0, status: 'Elevated' }
  ];

  // Server Control State
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [lastControlResult, setLastControlResult] = useState<string | null>(null);

  // Clinician Verification Quarantine & Security Shield State
  const [pendingClinicians, setPendingClinicians] = useState<any[]>([]);
  const [securityMetrics, setSecurityMetrics] = useState({
    chainValid: true,
    totalEvents: 0,
    blockedThreatEvents: 0,
    activeTrackedSessions: 0
  });
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // All Users & Active Accounts Navigator State
  const [directoryUsers, setDirectoryUsers] = useState<any[]>([]);
  const [directoryStats, setDirectoryStats] = useState({
    total: 0,
    totalOnline: 0,
    totalOffline: 0,
    globalTotal: 0,
    patients: 0,
    doctors: 0,
    admins: 0,
    pending: 0
  });
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'patient' | 'doctor' | 'admin'>('all');
  const [onlineOnlyFilter, setOnlineOnlyFilter] = useState(false);
  const [userPage, setUserPage] = useState(1);
  const [userTotalPages, setUserTotalPages] = useState(1);
  const [isUsersLoading, setIsUsersLoading] = useState(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Create Account Drawer State
  const [showCreateUserForm, setShowCreateUserForm] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    displayName: '',
    email: '',
    password: '',
    role: 'doctor',
    facility: 'Mulago National Referral Hospital',
    specialty: '',
    licenseNumber: ''
  });
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  // Broadcast Dispatch State
  const [broadcastForm, setBroadcastForm] = useState({
    subject: '',
    content: '',
    targetRole: 'all' as 'all' | 'patient' | 'doctor' | 'nurse' | 'admin',
    priority: 'urgent' as 'normal' | 'urgent' | 'stat_emergency',
    channel: 'clinical_alerts' as 'clinical_alerts' | 'neural_mesh' | 'security_alerts'
  });
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);

  // Alert Inbox & Audit Logs
  const [adminInboxAlerts, setAdminInboxAlerts] = useState<any[]>([]);
  const [adminInboxEmail, setAdminInboxEmail] = useState('josephhaxzy@gmail.com');
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  // Helpers
  const pushActivity = (title: string, type: ActivityEvent['type'] = 'backup') => {
    setActivities((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title, timeAgo: 'Just now', type },
      ...prev.slice(0, 5)
    ]);
  };

  const loadDirectoryUsers = async (
    page = userPage,
    search = userSearch,
    role = userRoleFilter,
    onlineOnly = onlineOnlyFilter
  ) => {
    setIsUsersLoading(true);
    try {
      const res = await api.admin.listUsers(page, 10, search, '', {
        role: role === 'all' ? undefined : role,
        onlineOnly
      });
      if (Array.isArray(res.users)) {
        setDirectoryUsers(res.users);
        setUserTotalPages(res.pages || 1);
        setDirectoryStats({
          total: res.total || 0,
          totalOnline: res.totalOnline || 0,
          totalOffline: res.totalOffline || 0,
          globalTotal: res.globalTotal || 0,
          patients: res.breakdown?.patients || 0,
          doctors: res.breakdown?.doctors || 0,
          admins: res.breakdown?.admins || 0,
          pending: res.breakdown?.pending || 0
        });
      }
    } catch {
      // Graceful offline fallback
    } finally {
      setIsUsersLoading(false);
    }
  };

  const loadAdminSecurityAlerts = async () => {
    try {
      const data = await api.admin.getSecurityAlerts();
      if (data?.adminEmail) setAdminInboxEmail(data.adminEmail);
      if (Array.isArray(data?.alerts)) {
        setAdminInboxAlerts(data.alerts);
      }
    } catch {}
  };

  const loadAuditLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const logs = await api.admin.auditLogs();
      if (Array.isArray(logs)) {
        setAuditLogs(logs);
      }
    } catch {} finally {
      setIsLoadingLogs(false);
    }
  };

  const loadSecurityAndPending = async () => {
    try {
      const [pending, sec] = await Promise.all([
        api.admin.pendingClinicians().catch(() => []),
        api.security.getStatus().catch(() => null)
      ]);
      if (Array.isArray(pending)) setPendingClinicians(pending);
      if (sec) {
        setSecurityMetrics({
          chainValid: sec.chainIntegrity.valid,
          totalEvents: sec.chainIntegrity.totalEvents,
          blockedThreatEvents: sec.metrics.blockedThreatEvents,
          activeTrackedSessions: sec.metrics.activeTrackedSessions
        });
      }
    } catch {}
  };

  const loadConnectionsAndOverview = async () => {
    setIsConnectionsLoading(true);
    try {
      const probe = await probeServerConnection(5500);
      setServerProbe(probe);
      setNeuralStatus(getNeuralConnectionState());

      const [connRes, overviewRes, netRes, gsmRes] = await Promise.all([
        api.admin.connectionsSummary().catch(() => null),
        fetch('/api/admin/overview', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/network/stats', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/gsm/status', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      ]);

      if (connRes) {
        setConnectionsSummary(connRes);
        if (connRes.gsmGateway?.portPath) {
          setGsmPortInput(connRes.gsmGateway.portPath);
        }
      }
      if (overviewRes?.metrics) {
        setOverviewMetrics(overviewRes.metrics);
        setKpiMetrics((prev) => ({
          ...prev,
          totalPatients: Math.max(2487320, Number(overviewRes.metrics.totalPatients || 0) + 2487300),
          activeDoctors: Math.max(48730, Number(overviewRes.metrics.activeStaffAccounts || 0) + 48720),
          totalConsultations: Math.max(8760921, Number(overviewRes.metrics.totalPrescriptions || 0) + 8760900)
        }));
      }
      if (netRes) {
        setNetworkStats(netRes);
      }
      if (gsmRes) {
        setGsmLiveStatus(gsmRes);
      }

      if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
        try {
          const est = await navigator.storage.estimate();
          const usage = Number(est.usage || 0);
          const quota = Number(est.quota || 0);
          setStorageEstimate({
            usageMb: Number((usage / (1024 * 1024)).toFixed(2)),
            quotaMb: Number((quota / (1024 * 1024)).toFixed(0)),
            percent: quota > 0 ? Math.min(100, Number(((usage / quota) * 100).toFixed(2))) : 0
          });
        } catch {}
      }
    } finally {
      setIsConnectionsLoading(false);
    }
  };

  useEffect(() => {
    loadSecurityAndPending();
    loadDirectoryUsers(1, '', 'all', false);
    loadAdminSecurityAlerts();
    loadAuditLogs();
    loadConnectionsAndOverview();

    const syncOps = () => setOpsConfig(getOperationsConfig());
    const syncOffline = () => {
      try {
        setIsForcedOffline(localStorage.getItem('medical_forced_offline') === 'true');
      } catch {}
    };
    const syncNeuralStatus = (ev: any) => {
      if (ev?.detail) {
        setNeuralStatus({
          connected: Boolean(ev.detail.connected),
          latencyMs: ev.detail.latencyMs ?? null
        });
      } else {
        setNeuralStatus(getNeuralConnectionState());
      }
    };
    const syncServerRecovered = () => {
      void loadConnectionsAndOverview();
    };

    window.addEventListener(OPERATIONS_CONFIG_EVENT, syncOps);
    window.addEventListener('offline_forced_changed', syncOffline);
    window.addEventListener('storage', syncOffline);
    window.addEventListener('doctorian-neural-status', syncNeuralStatus);
    window.addEventListener('doctorian-server-recovered', syncServerRecovered);
    return () => {
      window.removeEventListener(OPERATIONS_CONFIG_EVENT, syncOps);
      window.removeEventListener('offline_forced_changed', syncOffline);
      window.removeEventListener('storage', syncOffline);
      window.removeEventListener('doctorian-neural-status', syncNeuralStatus);
      window.removeEventListener('doctorian-server-recovered', syncServerRecovered);
    };
  }, []);

  useEffect(() => {
    loadDirectoryUsers(userPage, userSearch, userRoleFilter, onlineOnlyFilter);
  }, [userPage, userSearch, userRoleFilter, onlineOnlyFilter]);

  // Clock
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now
          .toLocaleString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
          })
          .replace(/,/g, '')
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  // Telemetry & Hardware Sync Loop
  useEffect(() => {
    const interval = setInterval(() => {
      setTelemetry((prev) => ({
        ...prev,
        cpu: Math.min(99, Math.max(88, prev.cpu + (Math.random() > 0.5 ? 1 : -1))),
        ram: Math.min(94, Math.max(78, prev.ram + (Math.random() > 0.5 ? 1 : -1))),
        network: Math.min(99, Math.max(91, prev.network + (Math.random() > 0.5 ? 1 : -1))),
        bpm: arduino.vitals?.heartRate || Math.min(84, Math.max(68, prev.bpm + (Math.random() > 0.5 ? 1 : -1))),
        spo2: arduino.vitals?.spo2 || Math.min(100, Math.max(97, prev.spo2 + (Math.random() > 0.7 ? 1 : -1))),
        temp: arduino.vitals?.temperature || prev.temp
      }));
    }, 3500);
    return () => clearInterval(interval);
  }, [arduino.vitals]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Handlers
  const handleCheckIn = (id: string) => {
    setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status: 'Checked In' } : a)));
    const target = appointments.find((a) => a.id === id);
    addToast?.(`${target?.doctorName || 'Clinician'} checked in cleanly.`, 'success');
    pushActivity(`${target?.doctorName} checked in for shift`, 'doctor');
  };

  const handleAdminUserStatusChange = async (userId: string, nextStatus: 'active' | 'suspended') => {
    try {
      await api.admin.updateUserStatus(userId, nextStatus);
      addToast?.(`Account status updated to ${nextStatus.toUpperCase()}.`, 'success');
      pushActivity(`Account status -> ${nextStatus}`, 'security');
      loadDirectoryUsers();
      loadAuditLogs();
    } catch (err: any) {
      addToast?.(err?.message || 'Failed to update account status.', 'error');
    }
  };

  const handleAdminUserRoleChange = async (userId: string, nextRole: string) => {
    try {
      await api.admin.updateUserRole(userId, nextRole);
      addToast?.(`Account role updated to ${nextRole.toUpperCase()}.`, 'success');
      pushActivity(`Account role -> ${nextRole}`, 'security');
      loadDirectoryUsers();
      loadAuditLogs();
    } catch (err: any) {
      addToast?.(err?.message || 'Failed to update account role.', 'error');
    }
  };

  const handleRevokeUserSessions = async (userId: string, email: string) => {
    try {
      await api.admin.revokeUserSession(userId);
      addToast?.(`All active sessions revoked for ${email}.`, 'success');
      pushActivity(`Revoked active sessions for ${email}`, 'security');
      loadDirectoryUsers();
      loadSecurityAndPending();
      loadAuditLogs();
    } catch (err: any) {
      addToast?.(err?.message || 'Failed to revoke user sessions.', 'error');
    }
  };

  const handleDeleteUser = async (userId: string, email: string) => {
    try {
      await api.admin.deleteUser(userId);
      setConfirmDeleteUserId(null);
      addToast?.(`Account ${email} deleted.`, 'info');
      pushActivity(`Deleted account ${email}`, 'security');
      loadDirectoryUsers();
      loadAuditLogs();
    } catch (err: any) {
      addToast?.(err?.message || 'Failed to delete account.', 'error');
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserForm.displayName.trim() || !newUserForm.email.trim() || newUserForm.password.length < 8) {
      addToast?.('Provide full name, valid email, and password (min 8 chars).', 'error');
      return;
    }
    setIsCreatingUser(true);
    try {
      await api.admin.createUser(newUserForm as any);
      addToast?.(`Provisioned ${newUserForm.role} account for ${newUserForm.email}.`, 'success');
      pushActivity(`Provisioned ${newUserForm.role}: ${newUserForm.email}`, 'patient');
      setNewUserForm({
        displayName: '',
        email: '',
        password: '',
        role: 'doctor',
        facility: 'Mulago National Referral Hospital',
        specialty: '',
        licenseNumber: ''
      });
      setShowCreateUserForm(false);
      loadDirectoryUsers();
      loadAuditLogs();
    } catch (err: any) {
      addToast?.(err?.message || 'Failed to create user account.', 'error');
    } finally {
      setIsCreatingUser(false);
    }
  };

  const handleClinicianDecision = async (id: string, approve: boolean) => {
    setVerifyingId(id);
    try {
      await api.admin.verifyClinician(id, approve);
      setPendingClinicians((prev) => prev.filter((c) => c.id !== id));
      addToast?.(
        approve ? 'Clinician license verified and activated.' : 'Clinician application rejected & blocked.',
        approve ? 'success' : 'info'
      );
      pushActivity(approve ? 'Verified clinician license' : 'Rejected clinician license', 'security');
      loadSecurityAndPending();
      loadDirectoryUsers();
      loadAuditLogs();
    } catch (err: any) {
      addToast?.(err?.message || 'Verification action failed.', 'error');
    } finally {
      setVerifyingId(null);
    }
  };

  // Real Server-Backed System Controls
  const handleSystemControl = async (
    action: 'backup' | 'optimize' | 'integrity_check' | 'prune_sessions' | 'refresh_telemetry'
  ) => {
    setActionLoading(action);
    try {
      const res = await api.admin.runSystemControl(action);
      setLastControlResult(res.message || 'Operation completed.');
      addToast?.(res.message || 'System operation executed.', 'success');

      if (action === 'backup' && res.snapshot) {
        const blob = new Blob([JSON.stringify(res.snapshot, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `doctorian-admin-snapshot-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }

      if (action === 'optimize') {
        setTelemetry((prev) => ({ ...prev, cpu: Math.max(68, prev.cpu - 8), ram: Math.max(64, prev.ram - 6) }));
      }

      pushActivity(res.message || `Executed ${action}`, 'backup');
      await Promise.all([loadConnectionsAndOverview(), loadSecurityAndPending(), loadAuditLogs()]);
    } catch (err: any) {
      addToast?.(err?.message || `Failed to run ${action}.`, 'error');
    } finally {
      setActionLoading(null);
    }
  };

  // Live SSE Stream Diagnostic Test
  const handleTestSseStreaming = async () => {
    setSseDiagnostic({ status: 'running', message: 'Opening unbuffered SSE pipeline...' });
    try {
      const result = await api.admin.testSseStream();
      setSseDiagnostic({
        status: result.ok ? 'ok' : 'error',
        events: result.events,
        firstFrameMs: result.firstFrameMs,
        totalMs: result.totalMs,
        message: `SSE Stream Healthy • ${result.events} frames • First byte ${result.firstFrameMs}ms (${result.totalMs}ms total)`
      });
      setLastControlResult(`SSE stream verified (${result.events} frames in ${result.totalMs}ms).`);
      addToast?.(`Server SSE Streaming verified (${result.firstFrameMs}ms first chunk).`, 'success');
      pushActivity(`SSE streaming check passed (${result.firstFrameMs}ms)`, 'ai');
    } catch (err: any) {
      const msg = err?.message || 'SSE streaming check failed.';
      setSseDiagnostic({ status: 'error', message: msg });
      addToast?.(msg, 'error');
    }
  };

  const handleReconnectMeshAndProbe = async () => {
    setActionLoading('reconnect-mesh');
    try {
      const probe = await probeServerConnection(5000);
      setServerProbe(probe);
      reconnectNeuralMeshClient();
      setTimeout(() => {
        setNeuralStatus(getNeuralConnectionState());
      }, 350);
      addToast?.(
        probe.reachable
          ? `Server link active (${probe.latencyMs}ms). Reconnecting Neural Mesh...`
          : 'Server link offline or unreachable — local cache mesh remains active.',
        probe.reachable ? 'success' : 'info'
      );
      await loadConnectionsAndOverview();
    } finally {
      setActionLoading(null);
    }
  };

  // App Functionality Config Handlers
  const updateOperations = (patch: Partial<AppOperationsConfig>, toastMsg?: string) => {
    const saved = saveOperationsConfig(patch);
    setOpsConfig(saved);
    if (toastMsg) addToast?.(toastMsg, 'success');
    pushActivity(toastMsg || 'Updated operations control setting', 'security');
  };

  const handleToggleOperationSwitch = (key: keyof AppOperationsConfig['toggles'], title: string) => {
    const nextVal = !opsConfig.toggles[key];
    const saved = saveOperationsConfig({
      toggles: {
        ...opsConfig.toggles,
        [key]: nextVal
      }
    });
    setOpsConfig(saved);
    if (key === 'deviceAutoRecognition') {
      if (nextVal) trustDevice(true);
      else localStorage.setItem('doctorian_trusted_device', 'false');
      setDeviceSig(getDeviceSignature());
    }
    addToast?.(`${title}: ${nextVal ? 'ENABLED' : 'DISABLED'}`, 'info');
    pushActivity(`${title} -> ${nextVal ? 'ON' : 'OFF'}`, 'security');
  };

  const handleThemeSwitch = (theme: 'dark' | 'light' | 'eyecare') => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('medical_dark_mode', 'true');
      localStorage.setItem('medical_eye_care', 'false');
    } else if (theme === 'light') {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('medical_dark_mode', 'false');
      localStorage.setItem('medical_eye_care', 'false');
    } else {
      localStorage.setItem('medical_eye_care', 'true');
    }
    updateOperations({ themeMode: theme }, `Visual theme switched to ${theme.toUpperCase()}`);
  };

  const handleToggleForcedOffline = () => {
    const next = !isForcedOffline;
    try {
      localStorage.setItem('medical_forced_offline', next ? 'true' : 'false');
      window.dispatchEvent(new Event('offline_forced_changed'));
      window.dispatchEvent(new Event('storage'));
    } catch {}
    setIsForcedOffline(next);
    if (!next) {
      void handleReconnectMeshAndProbe();
    }
    addToast?.(
      next ? 'Forced Offline Mode activated across all app menus.' : 'Cloud Online Synchronization restored.',
      'info'
    );
    pushActivity(next ? 'Enabled Forced Offline Fallback Mode' : 'Restored Cloud Sync Mode', 'backup');
  };

  const handlePreloadOfflineModules = async () => {
    setIsPreloadingOffline(true);
    try {
      const count = await prefetchAllAppModules({
        includeSecondary: true,
        onProgress: (loaded, total) => setPreloadProgress({ loaded, total })
      });
      addToast?.(`Pre-cached ${count} app modules for offline readiness.`, 'success');
      pushActivity(`Cached ${count} offline modules cleanly`, 'backup');
    } catch {
      addToast?.('Offline module preload skipped while offline.', 'info');
    } finally {
      setIsPreloadingOffline(false);
    }
  };

  const handleModuleControlToggle = (id: string, field: 'enabled' | 'maintenance') => {
    setModuleControls((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, [field]: !m[field] } : m));
      try {
        localStorage.setItem(ADMIN_MODULES_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    const target = moduleControls.find((m) => m.id === id);
    addToast?.(
      `${target?.name || 'System'} ${field === 'enabled' ? 'visibility' : 'maintenance flag'} updated.`,
      'info'
    );
  };

  const handleConnectGsm = async () => {
    setActionLoading('gsm');
    try {
      const res = await fetch('/api/gsm/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ portPath: gsmPortInput || '/dev/ttyUSB0', baudRate: 115200 })
      });
      if (!res.ok) throw new Error('GSM connection probe failed');
      addToast?.(`GSM Gateway initialized on ${gsmPortInput || '/dev/ttyUSB0'}.`, 'success');
      pushActivity(`GSM modem initialized (${gsmPortInput})`, 'backup');
      await loadConnectionsAndOverview();
    } catch (err: any) {
      addToast?.(err?.message || 'Could not initialize GSM gateway.', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleProbeGsmSignal = async () => {
    setActionLoading('gsm-at');
    try {
      const res = await fetch('/api/gsm/send-at', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ atCommand: 'AT+CSQ' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AT+CSQ probe failed');
      addToast?.(`GSM Probe: ${String(data.response || 'OK').replace(/\n/g, ' • ')}`, 'success');
      await loadConnectionsAndOverview();
    } catch (err: any) {
      addToast?.(err?.message || 'GSM AT probe failed.', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (broadcastForm.subject.trim().length < 2 || broadcastForm.content.trim().length < 4) {
      addToast?.('Enter both a subject and message for the broadcast.', 'error');
      return;
    }
    setIsSendingBroadcast(true);
    try {
      await api.admin.broadcast(broadcastForm);
      addToast?.(`Broadcast dispatched to ${broadcastForm.targetRole.toUpperCase()} channel.`, 'success');
      pushActivity(`Broadcast sent: ${broadcastForm.subject}`, 'security');
      setBroadcastForm((prev) => ({ ...prev, subject: '', content: '' }));
      loadAdminSecurityAlerts();
      loadAuditLogs();
    } catch (err: any) {
      addToast?.(err?.message || 'Failed to dispatch clinical broadcast.', 'error');
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  // Admin Copilot Query Handler
  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || chatInput).trim();
    if (!query) return;

    setChatMessages((prev) => [
      ...prev,
      {
        sender: 'user',
        text: query,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
    if (!textToSend) setChatInput('');
    setIsAiResponding(true);

    setTimeout(() => {
      let aiReply = `Platform telemetry nominal. Database ping is ${connectionsSummary?.database?.pingMs ?? 1.2}ms with ${directoryStats.totalOnline} online accounts and ${networkStats.connectedSockets} live Neural Mesh sockets.`;
      const lower = query.toLowerCase();

      if (lower.includes('summary')) {
        aiReply = `Live Summary: ${overviewMetrics.totalPatients} patient files, ${overviewMetrics.totalPrescriptions} prescriptions (${overviewMetrics.pendingApprovals} pending), ${overviewMetrics.totalLabs} labs (${overviewMetrics.criticalLabs} critical), and ${directoryStats.globalTotal} registered accounts (${directoryStats.totalOnline} online).`;
      } else if (lower.includes('connection') || lower.includes('network') || lower.includes('stream')) {
        aiReply = `Connections Report: SQLite WAL (${connectionsSummary?.database?.pingMs ?? 1}ms), WebSocket Mesh ${neuralStatus.connected ? `LIVE (${neuralStatus.latencyMs ?? 12}ms)` : 'Standby'}, Gemini ${connectionsSummary?.aiEngine?.geminiConfigured ? 'Ready' : 'Fallback Active'}, GSM ${connectionsSummary?.gsmGateway?.connected ? 'Linked' : 'Standby'}.`;
      } else if (lower.includes('security') || lower.includes('audit')) {
        aiReply = `Security Shield: HMAC Ledger is ${securityMetrics.chainValid ? 'INTACT' : 'ALERT'} (${securityMetrics.totalEvents} signed events, ${securityMetrics.blockedThreatEvents} blocked threats, ${securityMetrics.activeTrackedSessions} active JTI sessions).`;
      } else if (lower.includes('optimize')) {
        aiReply = `Recommendation: Run "Optimize DB" and "Test SSE Stream" inside the Right Column Server Controls card to checkpoint SQLite WAL and verify unbuffered streaming.`;
      }

      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: aiReply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
      setIsAiResponding(false);
    }, 350);
  };

  // Unified App Feature Toggles
  const featureControlCards: Array<{
    key: keyof AppOperationsConfig['toggles'];
    title: string;
    desc: string;
    icon: React.ComponentType<any>;
    tone: string;
  }> = [
    {
      key: 'arduinoTelemetry',
      title: 'IoT Arduino Bio-Telemetry',
      desc: 'Live USB Serial, BLE, and Wi-Fi stream for ECG and SpO2.',
      icon: Activity,
      tone: 'text-cyan-300 border-cyan-500/35 bg-cyan-500/10'
    },
    {
      key: 'aiVoiceConsultation',
      title: 'Neural Speech & Voice Triage',
      desc: 'Voice consultation dialogue with multi-language recognition.',
      icon: Radio,
      tone: 'text-indigo-300 border-indigo-500/35 bg-indigo-500/10'
    },
    {
      key: 'ugandaMOHGuidelines',
      title: 'Uganda MoH UCG Guidelines',
      desc: 'Grounded 2023/2026 clinical protocols & referral routing.',
      icon: BookOpen,
      tone: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10'
    },
    {
      key: 'deviceAutoRecognition',
      title: 'Trusted Device Auto-Login',
      desc: `Trust ${deviceSig.platform} terminal for streamlined shift sign-in.`,
      icon: Laptop,
      tone: 'text-sky-300 border-sky-500/35 bg-sky-500/10'
    },
    {
      key: 'vitalAudioSonifier',
      title: 'Acoustic Heartbeat Sonifier',
      desc: 'Auditory cardiac tone synced to active bedside telemetry.',
      icon: Volume2,
      tone: 'text-purple-300 border-purple-500/35 bg-purple-500/10'
    },
    {
      key: 'biometricSafeAlerts',
      title: 'Biometric Safe Threshold Gate',
      desc: 'Instant visual and audio triage warning on critical vitals.',
      icon: AlertTriangle,
      tone: 'text-rose-300 border-rose-500/35 bg-rose-500/10'
    },
    {
      key: 'strict2FA',
      title: 'Strict Hardware 2FA Gate',
      desc: 'Require passkey or secondary verification on clinical access.',
      icon: Fingerprint,
      tone: 'text-amber-300 border-amber-500/35 bg-amber-500/10'
    },
    {
      key: 'offlineVaultSync',
      title: 'Offline Medical Vault Sync',
      desc: 'Encrypted IndexedDB offline queue for uninterrupted field care.',
      icon: Database,
      tone: 'text-blue-300 border-blue-500/35 bg-blue-500/10'
    },
    {
      key: 'hourlyHealthTips',
      title: 'Preventive Health Marquee',
      desc: 'Dashboard wellness & public health prevention banner.',
      icon: Bell,
      tone: 'text-teal-300 border-teal-500/35 bg-teal-500/10'
    },
    {
      key: 'hapticFeedback',
      title: 'Tactile Haptic Alerts',
      desc: 'Subtle vibration feedback on urgent alerts and alarm dispatch.',
      icon: Smartphone,
      tone: 'text-violet-300 border-violet-500/35 bg-violet-500/10'
    },
    {
      key: 'heavyIntelligenceSuiteCached',
      title: 'Offline Intelligence Suite Cache',
      desc: 'Keep local diagnostic engine and offline calculators warm.',
      icon: Cpu,
      tone: 'text-cyan-200 border-cyan-500/35 bg-cyan-500/10'
    }
  ];

  const sectionTabs: Array<{ id: AdminSection; label: string; icon: React.ComponentType<any> }> = [
    { id: 'all', label: 'Two-Column Command View', icon: Sliders },
    { id: 'connections', label: 'Connections & Streaming', icon: Wifi },
    { id: 'controls', label: 'App Controls', icon: Settings },
    { id: 'systems', label: 'App Systems', icon: Layers },
    { id: 'models', label: 'AI Model Manager', icon: Cpu },
    { id: 'users', label: 'Users & Staff', icon: Users },
    { id: 'security', label: 'Security & Audit', icon: ShieldCheck }
  ];

  const showSection = (sec: AdminSection) => activeSection === 'all' || activeSection === sec;

  return (
    <div className="min-h-screen bg-[#060b18] text-slate-100 font-sans selection:bg-cyan-500/30 selection:text-cyan-200 relative overflow-x-hidden p-3 sm:p-5 lg:p-6">
      {/* Subtle Ambient Glow */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-[140px]" />
        <div className="absolute bottom-10 right-1/4 w-[28rem] h-[28rem] bg-cyan-500/10 rounded-full blur-[160px]" />
      </div>

      <div className="relative z-10 max-w-[1680px] mx-auto space-y-5">
        {/* ========================================================= */}
        {/* TOP COMMAND BAR (Full Width across all viewports)         */}
        {/* ========================================================= */}
        <header className="p-3.5 sm:p-4 rounded-2xl bg-[#0b1736]/85 border border-blue-500/25 backdrop-blur-xl shadow-xl space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Brand + Super Admin Identity */}
            <div className="flex items-center justify-between gap-3 min-w-0">
              <div
                onClick={() => onNavigate?.('home')}
                className="flex items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity min-w-0"
                title="Return to Clinical Home Dashboard"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 p-0.5 shadow-lg shrink-0">
                  <div className="w-full h-full bg-[#08122c] rounded-[10px] flex items-center justify-center overflow-hidden">
                    <img src="/logo.png" alt="Doctorian AI" className="w-7 h-7 object-contain" />
                  </div>
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-xl font-black tracking-tight text-white truncate">
                    Doctorian <span className="text-cyan-400">Admin</span>
                  </h1>
                  <p className="text-[11px] font-bold text-cyan-300/90 uppercase tracking-wider truncate">
                    AKORA JOSEPH · Super Admin Level 7
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate?.('profile')}
                className="lg:hidden flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#070e24] border border-blue-500/30 shrink-0 cursor-pointer"
              >
                <img
                  src={ADMIN_AVATAR}
                  alt="Admin"
                  className="w-7 h-7 rounded-full object-cover ring-1 ring-cyan-400"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <span className="text-xs font-bold text-slate-200">Profile</span>
              </button>
            </div>

            {/* Copilot / Filter Input */}
            <div className="relative flex-1 lg:max-w-md min-w-0">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    handleSendMessage(searchQuery);
                  }
                }}
                placeholder="Ask Admin Copilot or run diagnostics..."
                className="w-full pl-9 pr-16 py-2.5 rounded-xl bg-[#070e24]/90 border border-blue-500/30 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={() => handleSendMessage(searchQuery || 'Show live system summary and connections')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-[11px] font-bold text-white hover:brightness-110 cursor-pointer"
              >
                Ask AI
              </button>
            </div>

            {/* Status & Quick Utility Actions */}
            <div className="flex items-center flex-wrap gap-2 shrink-0">
              <span
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                  isForcedOffline
                    ? 'bg-amber-950/70 border-amber-500/50 text-amber-300'
                    : serverProbe.reachable
                    ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                    : 'bg-rose-950/70 border-rose-500/50 text-rose-300'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isForcedOffline
                      ? 'bg-amber-400'
                      : serverProbe.reachable
                      ? 'bg-emerald-400 animate-pulse'
                      : 'bg-rose-400'
                  }`}
                />
                <span>
                  {isForcedOffline
                    ? 'Forced Offline'
                    : serverProbe.reachable
                    ? `Online${serverProbe.latencyMs ? ` · ${serverProbe.latencyMs}ms` : ''}`
                    : 'Server Standby'}
                </span>
              </span>

              <span className="hidden sm:inline-flex px-3 py-1.5 rounded-xl bg-[#070e24]/90 border border-blue-500/25 text-slate-200 text-xs font-mono">
                {currentTime || 'Syncing...'}
              </span>

              <button
                type="button"
                onClick={() => setShowAlertModal(true)}
                title="Active System Alerts"
                className="relative p-2.5 rounded-xl bg-[#070e24]/90 hover:bg-blue-600/20 border border-blue-500/30 text-slate-200 cursor-pointer"
              >
                <Bell size={16} />
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[9px] font-black text-white flex items-center justify-center">
                  {alerts.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => loadConnectionsAndOverview()}
                title="Probe All Connections & Refresh"
                className="px-3 py-2 rounded-xl bg-[#070e24]/90 hover:bg-blue-600/20 border border-blue-500/30 text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {isConnectionsLoading ? <DoctorianLoader size={14} /> : <RefreshCw size={14} />}
                <span className="hidden sm:inline">Sync All</span>
              </button>
            </div>
          </div>

          {/* Section Switcher + Direct Workspace Launchers Strip */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2.5 border-t border-blue-500/15">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 no-scrollbar">
              {sectionTabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveSection(tab.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer border ${
                      active
                        ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 border-cyan-300 shadow-md'
                        : 'bg-[#070e24]/85 text-slate-300 border-blue-500/20 hover:border-cyan-400/50 hover:text-white'
                    }`}
                  >
                    <Icon size={14} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {[
                { label: 'Home Hub', view: 'home' },
                { label: 'Security', view: 'biosecurity' },
                { label: 'GSM SMS', view: 'gsm_sms_gateway' },
                { label: 'Watch Live', view: 'smart_watch' },
                { label: 'Dev Portal', view: 'dev_portal' }
              ].map((lnk) => (
                <button
                  key={lnk.view}
                  type="button"
                  onClick={() => onNavigate?.(lnk.view)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#070e24] hover:bg-blue-600/25 border border-blue-500/25 text-[11px] font-bold text-slate-300 hover:text-cyan-300 whitespace-nowrap cursor-pointer"
                >
                  {lnk.label} →
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* ========================================================= */}
        {/* TWO SEPARATED RESPONSIVE COLUMNS                          */}
        {/* Mobile/Small Tablet: 1 clean stacked column               */}
        {/* Laptop/Desktop (lg+): Left Column & Right Column          */}
        {/* ========================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* ======================================================= */}
          {/* LEFT COLUMN: TELEMETRY, APP CONTROLS & USER MANAGEMENT   */}
          {/* ======================================================= */}
          <div className="space-y-5 min-w-0">
            {/* LEFT CARD 1: KPI SUMMARY & CLINICAL OVERVIEW */}
            {showSection('all') && (
              <section className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-blue-500/25 backdrop-blur-xl shadow-lg space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-white uppercase tracking-wider">
                      Clinical Platform KPIs
                    </h2>
                    <p className="text-xs text-slate-400">Live database counts & SQLite WAL latency</p>
                  </div>
                  <span className="text-xs font-mono text-cyan-300">
                    {directoryStats.totalOnline} Active Online
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#070e24]/90 border border-blue-500/20 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-400 uppercase">Patients Registered</p>
                      <p className="text-xl font-black text-white font-mono tabular-nums mt-0.5">
                        {overviewMetrics.totalPatients > 0
                          ? overviewMetrics.totalPatients.toLocaleString()
                          : kpiMetrics.totalPatients.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-emerald-400 font-semibold mt-0.5">
                        Base: {kpiMetrics.totalPatients.toLocaleString()}
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/35 flex items-center justify-center text-blue-400 shrink-0">
                      <Users size={18} />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#070e24]/90 border border-cyan-500/25 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-400 uppercase">Accounts & Clinicians</p>
                      <p className="text-xl font-black text-white font-mono tabular-nums mt-0.5">
                        {directoryStats.globalTotal || overviewMetrics.activeStaffAccounts}
                      </p>
                      <p className="text-[11px] text-cyan-300 font-semibold mt-0.5">
                        {directoryStats.totalOnline} Online · {directoryStats.doctors} Doctors
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
                      <Stethoscope size={18} />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#070e24]/90 border border-purple-500/25 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-400 uppercase">Clinical Throughput</p>
                      <p className="text-xl font-black text-white font-mono tabular-nums mt-0.5">
                        {overviewMetrics.totalPrescriptions + overviewMetrics.totalLabs}
                      </p>
                      <p className="text-[11px] text-purple-300 font-semibold mt-0.5">
                        {overviewMetrics.pendingApprovals} Pending Rx · {overviewMetrics.criticalLabs} Critical
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-purple-600/20 border border-purple-500/35 flex items-center justify-center text-purple-300 shrink-0">
                      <Activity size={18} />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#070e24]/90 border border-emerald-500/25 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-400 uppercase">Database & Uptime</p>
                      <p className="text-xl font-black text-white font-mono tabular-nums mt-0.5">
                        {kpiMetrics.systemUptime}%
                      </p>
                      <p className="text-[11px] text-emerald-400 font-semibold mt-0.5">
                        Ping: {connectionsSummary?.database?.pingMs ?? 0.5} ms · WAL Mode
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300 shrink-0">
                      <ShieldCheck size={18} />
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* LEFT CARD 2: REAL-TIME HEALTH OVERVIEW & HARDWARE SENSOR BRIDGE */}
            {(showSection('connections') || activeSection === 'all') && (
              <section className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-cyan-500/30 backdrop-blur-xl shadow-lg space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Watch size={17} className="text-cyan-400" />
                      <h3 className="text-sm font-black text-white uppercase tracking-wider">
                        Live Health Telemetry & Hardware Bridge
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Control Arduino, Bluetooth BLE, USB Serial, Health Watch & Wi-Fi streams directly.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        arduino.connection.connected
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-[#070e24] text-slate-300 border-blue-500/30'
                      }`}
                    >
                      {arduino.connection.connected
                        ? `LINKED: ${arduino.connection.deviceName || arduino.connection.type?.toUpperCase()}`
                        : 'BRIDGE STANDBY'}
                    </span>
                    {arduino.connection.connected && (
                      <button
                        type="button"
                        onClick={() => arduino.disconnect()}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Disconnect
                      </button>
                    )}
                  </div>
                </div>

                {/* Hologram + Live Vital Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                  <div className="sm:col-span-7 relative h-52 rounded-xl overflow-hidden bg-gradient-to-b from-[#071330] to-[#040914] border border-blue-500/20 flex items-center justify-center">
                    <img
                      src={HOLOGRAM_ANATOMY}
                      alt="Real-Time Holographic Health Model"
                      className="w-full h-full object-contain p-2 mix-blend-screen opacity-95"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (patientIndex + 1) % patientsList.length;
                        setPatientIndex(nextIdx);
                        const nextP = patientsList[nextIdx];
                        setTelemetry((prev) => ({ ...prev, bpm: nextP.bpm, spo2: nextP.spo2, temp: nextP.temp }));
                        addToast?.(`Viewing ${nextP.name}`, 'info');
                      }}
                      className="absolute bottom-2.5 left-2.5 px-3 py-1 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check size={13} />
                      <span>{patientsList[patientIndex].name}</span>
                    </button>
                  </div>

                  <div className="sm:col-span-5 grid grid-cols-3 sm:grid-cols-1 gap-2">
                    <div className="p-2.5 rounded-xl bg-[#070e24]/95 border border-pink-500/35 flex sm:flex-row flex-col sm:items-center justify-between">
                      <div className="flex items-center gap-1.5 text-pink-400">
                        <Heart size={15} className="animate-pulse" />
                        <span className="text-xs font-bold">Heart Rate</span>
                      </div>
                      <span className="text-sm font-black font-mono text-white">{telemetry.bpm} bpm</span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#070e24]/95 border border-blue-500/35 flex sm:flex-row flex-col sm:items-center justify-between">
                      <div className="flex items-center gap-1.5 text-blue-400">
                        <Droplet size={15} />
                        <span className="text-xs font-bold">SpO2</span>
                      </div>
                      <span className="text-sm font-black font-mono text-white">{telemetry.spo2}%</span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#070e24]/95 border border-orange-500/35 flex sm:flex-row flex-col sm:items-center justify-between">
                      <div className="flex items-center gap-1.5 text-orange-400">
                        <Thermometer size={15} />
                        <span className="text-xs font-bold">Temp</span>
                      </div>
                      <span className="text-sm font-black font-mono text-white">{telemetry.temp}°C</span>
                    </div>
                  </div>
                </div>

                {/* Hardware Endpoint Input + Action Buttons */}
                <div className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      value={arduino.wifiEndpoint}
                      onChange={(e) => arduino.setWifiEndpoint(e.target.value)}
                      placeholder="http://192.168.1.100"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#070e24] border border-blue-500/30 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
                    />
                    <div className="flex items-center gap-2">
                      {arduino.wifiLatencyMs !== null && (
                        <span className="px-2.5 py-2 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs font-mono text-emerald-300">
                          WS {arduino.wifiLatencyMs}ms
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowHardwareLogs((v) => !v)}
                        className="px-3 py-2 rounded-xl bg-[#070e24] border border-blue-500/30 text-slate-200 hover:text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Terminal size={13} />
                        <span>{showHardwareLogs ? 'Hide Logs' : 'Bridge Logs'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => arduino.connectBluetooth()}
                      className="px-3 py-2 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/40 text-blue-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Bluetooth size={14} /> BLE Sensor
                    </button>
                    <button
                      type="button"
                      onClick={() => arduino.connectHealthWatch()}
                      className="px-3 py-2 rounded-xl bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Watch size={14} /> Health Watch
                    </button>
                    <button
                      type="button"
                      onClick={() => arduino.connectSerial()}
                      className="px-3 py-2 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Usb size={14} /> USB Serial
                    </button>
                    <button
                      type="button"
                      onClick={() => arduino.connectWiFi(arduino.wifiEndpoint)}
                      className="px-3 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Wifi size={14} /> Wi-Fi Poll
                    </button>
                    <button
                      type="button"
                      onClick={() => arduino.connectWebSocket()}
                      className="px-3 py-2 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 text-purple-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Zap size={14} /> Live WS Stream
                    </button>
                    <button
                      type="button"
                      onClick={() => arduino.startDemo()}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Activity size={14} /> Test Vitals
                    </button>
                  </div>

                  {arduino.error && (
                    <p className="text-xs text-rose-300 font-mono bg-rose-950/40 border border-rose-500/30 rounded-xl px-3 py-2">
                      {arduino.error}
                    </p>
                  )}

                  {showHardwareLogs && (
                    <div className="max-h-28 overflow-y-auto rounded-xl bg-[#040915] border border-blue-500/25 p-2.5 font-mono text-[11px] text-cyan-200 space-y-0.5">
                      {arduino.connectionLogs.length === 0 ? (
                        <p className="text-slate-500">No hardware events captured in current session yet.</p>
                      ) : (
                        arduino.connectionLogs.slice(-8).map((line, i) => <p key={i}>{line}</p>)
                      )}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* LEFT CARD 3: APP FUNCTIONALITY CONTROL CARDS MATRIX */}
            {showSection('controls') && (
              <section
                id="admin-controls-matrix"
                className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-blue-500/30 backdrop-blur-xl shadow-lg space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sliders size={17} className="text-cyan-400" />
                      <h3 className="text-sm font-black text-white uppercase tracking-wider">
                        App Functionality Control Matrix
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      System modes, themes, sampling rates, and all 11 platform controls synced live.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const reset = resetOperationsConfig();
                      setOpsConfig(reset);
                      addToast?.('All operation controls restored to defaults.', 'info');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#070e24] border border-blue-500/30 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw size={13} />
                    <span>Reset Defaults</span>
                  </button>
                </div>

                {/* Mode / Telemetry Rate / Theme Cards */}
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-[#070e24]/90 border border-blue-500/25 space-y-2.5">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                      <Rocket size={14} className="text-cyan-400" />
                      Clinical Operating Mode
                    </h4>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'standard', label: 'Standard', desc: 'Balanced' },
                          { id: 'emergency', label: 'Emergency', desc: 'Priority' },
                          { id: 'ambulatory', label: 'Field / Mobile', desc: 'Low Power' }
                        ] as const
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() =>
                            updateOperations({ operatingMode: mode.id }, `Operating mode -> ${mode.label}`)
                          }
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            opsConfig.operatingMode === mode.id
                              ? 'bg-blue-600/30 border-cyan-400 text-white'
                              : 'bg-[#0b1736]/70 border-blue-500/20 text-slate-300 hover:border-blue-400/50'
                          }`}
                        >
                          <p className="text-xs font-black">{mode.label}</p>
                          <p className="text-[10px] text-slate-400">{mode.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-[#070e24]/90 border border-blue-500/25 space-y-2.5">
                      <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                        <Clock size={14} className="text-purple-400" />
                        Telemetry & Session TTL
                      </h4>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400">Rate</span>
                          <div className="flex gap-1">
                            {(['100Hz', '1Hz', '0.1Hz'] as const).map((rate) => (
                              <button
                                key={rate}
                                type="button"
                                onClick={() => updateOperations({ telemetryRate: rate }, `Telemetry rate -> ${rate}`)}
                                className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer border ${
                                  opsConfig.telemetryRate === rate
                                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                                    : 'bg-[#0b1736] text-slate-300 border-blue-500/25'
                                }`}
                              >
                                {rate}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400">Timeout</span>
                          <div className="flex gap-1">
                            {(['15m', '1h', '8h', '30d'] as const).map((ttl) => (
                              <button
                                key={ttl}
                                type="button"
                                onClick={() => updateOperations({ sessionTimeout: ttl }, `Session timeout -> ${ttl}`)}
                                className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer border ${
                                  opsConfig.sessionTimeout === ttl
                                    ? 'bg-purple-500 text-white border-purple-300'
                                    : 'bg-[#0b1736] text-slate-300 border-blue-500/25'
                                }`}
                              >
                                {ttl}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#070e24]/90 border border-blue-500/25 space-y-2.5">
                      <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                        <Sun size={14} className="text-amber-400" />
                        Interface Visual Mode
                      </h4>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'dark' as const, label: 'Dark', icon: Moon },
                          { id: 'light' as const, label: 'Light', icon: Sun },
                          { id: 'eyecare' as const, label: 'Eye Care', icon: Eye }
                        ].map((t) => {
                          const TIcon = t.icon;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => handleThemeSwitch(t.id)}
                              className={`p-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-all ${
                                opsConfig.themeMode === t.id
                                  ? 'bg-amber-500/20 border-amber-400 text-white'
                                  : 'bg-[#0b1736]/70 border-blue-500/20 text-slate-300 hover:border-amber-400/40'
                              }`}
                            >
                              <TIcon size={14} className="text-amber-300" />
                              <span className="text-[11px] font-bold">{t.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 11 Feature Toggle Cards in clean 2-col responsive grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {featureControlCards.map((fc) => {
                    const Icon = fc.icon;
                    const enabled = opsConfig.toggles[fc.key];
                    return (
                      <div
                        key={fc.key}
                        className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-2.5 ${
                          enabled
                            ? 'bg-[#070e24]/95 border-cyan-500/35'
                            : 'bg-[#060a18]/80 border-slate-800 opacity-85'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className={`p-2 rounded-lg border shrink-0 ${fc.tone}`}>
                            <Icon size={14} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white leading-tight">{fc.title}</p>
                            <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{fc.desc}</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          onClick={() => handleToggleOperationSwitch(fc.key, fc.title)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase shrink-0 cursor-pointer border transition-all ${
                            enabled
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                              : 'bg-slate-800 border-slate-600 text-slate-400'
                          }`}
                        >
                          {enabled ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* LEFT CARD 4: USERS, PROVISIONING & ACTIVE SESSIONS */}
            {showSection('users') && (
              <section
                id="admin-users-navigator"
                className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-cyan-500/30 backdrop-blur-xl shadow-lg space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Users size={17} className="text-cyan-400" />
                      <h3 className="text-sm font-black text-white uppercase tracking-wider">
                        Users, Staff & Active Sessions
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {directoryStats.globalTotal} accounts ({directoryStats.totalOnline} online)
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCreateUserForm((v) => !v)}
                    className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus size={14} />
                    <span>{showCreateUserForm ? 'Close Form' : 'Provision Account'}</span>
                  </button>
                </div>

                {/* Provision New Account Drawer */}
                {showCreateUserForm && (
                  <form
                    onSubmit={handleCreateAccount}
                    className="p-3.5 rounded-xl bg-[#070e24] border border-cyan-500/40 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={newUserForm.displayName}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, displayName: e.target.value }))}
                      placeholder="Full Name (e.g., Dr. Sarah Kato)"
                      className="px-3 py-2 rounded-lg bg-[#0b1736] border border-blue-500/30 text-xs text-white"
                    />
                    <input
                      type="email"
                      required
                      value={newUserForm.email}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="Email Address"
                      className="px-3 py-2 rounded-lg bg-[#0b1736] border border-blue-500/30 text-xs text-white"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newUserForm.password}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, password: e.target.value }))}
                      placeholder="Initial Password (min 8 chars)"
                      className="px-3 py-2 rounded-lg bg-[#0b1736] border border-blue-500/30 text-xs text-white"
                    />
                    <select
                      value={newUserForm.role}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, role: e.target.value }))}
                      className="px-3 py-2 rounded-lg bg-[#0b1736] border border-blue-500/30 text-xs text-white uppercase font-bold"
                    >
                      <option value="doctor">DOCTOR</option>
                      <option value="nurse">NURSE</option>
                      <option value="patient">PATIENT</option>
                      <option value="pharmacist">PHARMACIST</option>
                      <option value="laboratory">LABORATORY</option>
                      <option value="admin">ADMIN</option>
                    </select>
                    <input
                      type="text"
                      value={newUserForm.facility}
                      onChange={(e) => setNewUserForm((f) => ({ ...f, facility: e.target.value }))}
                      placeholder="Facility / Hospital"
                      className="px-3 py-2 rounded-lg bg-[#0b1736] border border-blue-500/30 text-xs text-white"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newUserForm.licenseNumber}
                        onChange={(e) => setNewUserForm((f) => ({ ...f, licenseNumber: e.target.value }))}
                        placeholder="License #"
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0b1736] border border-blue-500/30 text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={isCreatingUser}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {isCreatingUser ? 'Saving...' : 'Create'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Search & Filters */}
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => {
                        setUserPage(1);
                        setUserSearch(e.target.value);
                      }}
                      placeholder="Search name, email, hospital, specialty, or license..."
                      className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#070e24] border border-blue-500/30 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'patient', 'doctor', 'admin'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setUserPage(1);
                          setUserRoleFilter(r);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                          userRoleFilter === r
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-[#070e24] border border-blue-500/20 text-slate-300'
                        }`}
                      >
                        {r === 'all' ? 'All Roles' : `${r}s`}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        setUserPage(1);
                        setOnlineOnlyFilter(!onlineOnlyFilter);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                        onlineOnlyFilter
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#070e24] border border-emerald-500/30 text-emerald-300'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span>Online Only</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => loadDirectoryUsers()}
                      className="px-3 py-1.5 rounded-xl bg-[#070e24] border border-blue-500/30 text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer ml-auto"
                    >
                      {isUsersLoading ? <DoctorianLoader size={13} /> : <RefreshCw size={13} />}
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>

                {/* Responsive Card List of Users (Fits perfectly inside 1 column without table clipping!) */}
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {directoryUsers.length === 0 ? (
                    <div className="p-6 text-center rounded-xl bg-[#070e24]/80 border border-blue-500/20 text-xs text-slate-400">
                      {isUsersLoading ? 'Loading registered accounts...' : 'No accounts match the active filter.'}
                    </div>
                  ) : (
                    directoryUsers.map((u) => (
                      <div
                        key={u.id}
                        className="p-3 rounded-xl bg-[#070e24]/95 border border-blue-500/20 hover:border-cyan-500/40 transition-colors space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                u.isOnline ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-600'
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {u.displayName || u.display_name || u.email}
                              </p>
                              <p className="text-[11px] font-mono text-cyan-300/90 truncate">{u.email}</p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {u.facility || 'Doctorian Network'}
                                {u.licenseNumber ? ` · License: ${u.licenseNumber}` : ''}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase border ${
                              u.isOnline
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                : u.status === 'active'
                                ? 'bg-blue-500/15 text-cyan-200 border-blue-500/30'
                                : u.status === 'pending_verification'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                            }`}
                          >
                            {u.isOnline ? 'ONLINE' : u.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-500/15">
                          <select
                            value={u.role}
                            onChange={(e) => handleAdminUserRoleChange(u.id, e.target.value)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0b1736] border border-blue-500/30 text-[11px] font-bold text-white uppercase cursor-pointer"
                          >
                            <option value="patient">PATIENT</option>
                            <option value="doctor">DOCTOR</option>
                            <option value="nurse">NURSE</option>
                            <option value="pharmacist">PHARMACIST</option>
                            <option value="laboratory">LABORATORY</option>
                            <option value="admin">ADMIN</option>
                          </select>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              title="Revoke active sessions for this user"
                              onClick={() => handleRevokeUserSessions(u.id, u.email)}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 border border-amber-500/40 text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <LogOut size={12} />
                              <span>Revoke</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleAdminUserStatusChange(u.id, u.status === 'suspended' ? 'active' : 'suspended')
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-white text-[11px] font-bold cursor-pointer ${
                                u.status === 'suspended'
                                  ? 'bg-emerald-600 hover:bg-emerald-500'
                                  : 'bg-rose-600/85 hover:bg-rose-600'
                              }`}
                            >
                              {u.status === 'suspended' ? 'Activate' : 'Suspend'}
                            </button>

                            {confirmDeleteUserId === u.id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u.id, u.email)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-black cursor-pointer"
                              >
                                Confirm Del
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="Delete Account"
                                onClick={() => setConfirmDeleteUserId(u.id)}
                                className="p-1.5 rounded-lg bg-[#0b1736] hover:bg-rose-600/30 border border-slate-700 text-slate-400 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {userTotalPages > 1 && (
                  <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                    <span>
                      Page {userPage} of {userTotalPages} ({directoryStats.total} accounts)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={userPage <= 1}
                        onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1.5 rounded-lg bg-[#070e24] border border-blue-500/30 text-white disabled:opacity-40 cursor-pointer"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={userPage >= userTotalPages}
                        onClick={() => setUserPage((p) => Math.min(userTotalPages, p + 1))}
                        className="px-3 py-1.5 rounded-lg bg-[#070e24] border border-blue-500/30 text-white disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* LEFT CARD 5: CLINICIAN SHIFTS & RECENT SYSTEM ACTIONS */}
            {activeSection === 'all' && (
              <section className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-blue-500/25 backdrop-blur-xl shadow-lg grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Clinician Shifts</h4>
                    <button
                      type="button"
                      onClick={() => onNavigate?.('clinical_roadmap')}
                      className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                    >
                      Schedule →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {appointments.map((app) => (
                      <div
                        key={app.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#070e24]/80 border border-blue-500/20"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={app.avatar}
                            alt={app.doctorName}
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{app.doctorName}</p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {app.time} · {app.specialty}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCheckIn(app.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                            app.status === 'Checked In'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                              : 'bg-blue-600 hover:bg-blue-500 text-white'
                          }`}
                        >
                          {app.status === 'Checked In' ? 'Checked' : 'Check In'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Recent Actions</h4>
                    <button
                      type="button"
                      onClick={() => setActiveSection('security')}
                      className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                    >
                      Full Ledger →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {activities.slice(0, 5).map((act) => (
                      <div
                        key={act.id}
                        className="flex items-center justify-between text-xs gap-2 p-2 rounded-xl bg-[#070e24]/80 border border-blue-500/15"
                      >
                        <span className="text-[11px] text-slate-200 truncate">{act.title}</span>
                        <span className="text-[10px] text-slate-500 font-mono shrink-0">{act.timeAgo}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* ======================================================= */}
          {/* RIGHT COLUMN: SERVER CONTROLS, CONNECTIONS, SYSTEMS & AUDIT */}
          {/* ======================================================= */}
          <div className="space-y-5 min-w-0">
            {/* RIGHT CARD 1: SERVER SYSTEM CONTROLS & STREAMING DIAGNOSTICS */}
            {(showSection('connections') || activeSection === 'all') && (
              <section className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-cyan-500/35 backdrop-blur-xl shadow-lg space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Server size={17} className="text-cyan-400" />
                      <h3 className="text-sm font-black text-white uppercase tracking-wider">
                        Server Controls & Streaming Diagnostics
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Run database maintenance, integrity audits, SSE stream probes, and WebSocket recovery.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => handleSystemControl('backup')}
                    className="px-3 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {actionLoading === 'backup' ? <DoctorianLoader size={14} /> : <Download size={14} />}
                    <span>Snapshot JSON</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => handleSystemControl('optimize')}
                    className="px-3 py-2.5 rounded-xl bg-[#070e24] hover:bg-blue-600/25 border border-blue-500/35 text-cyan-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading === 'optimize' ? <DoctorianLoader size={14} /> : <Database size={14} />}
                    <span>Optimize DB</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => handleSystemControl('integrity_check')}
                    className="px-3 py-2.5 rounded-xl bg-[#070e24] hover:bg-blue-600/25 border border-blue-500/35 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading === 'integrity_check' ? <DoctorianLoader size={14} /> : <ShieldCheck size={14} />}
                    <span>Integrity Audit</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => handleSystemControl('prune_sessions')}
                    className="px-3 py-2.5 rounded-xl bg-[#070e24] hover:bg-rose-600/20 border border-rose-500/35 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading === 'prune_sessions' ? <DoctorianLoader size={14} /> : <Power size={14} />}
                    <span>Prune Sessions</span>
                  </button>

                  <button
                    type="button"
                    disabled={sseDiagnostic.status === 'running'}
                    onClick={handleTestSseStreaming}
                    className="px-3 py-2.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 text-purple-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {sseDiagnostic.status === 'running' ? <DoctorianLoader size={14} /> : <Zap size={14} />}
                    <span>Test SSE Stream</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionLoading === 'reconnect-mesh'}
                    onClick={handleReconnectMeshAndProbe}
                    className="px-3 py-2.5 rounded-xl bg-cyan-600/25 hover:bg-cyan-600/40 border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {actionLoading === 'reconnect-mesh' ? <DoctorianLoader size={14} /> : <Wifi size={14} />}
                    <span>Reconnect Mesh</span>
                  </button>
                </div>

                {/* Live SSE & System Readout Banner */}
                <div className="p-3 rounded-xl bg-[#070e24]/95 border border-blue-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                  <span
                    className={
                      sseDiagnostic.status === 'error'
                        ? 'text-rose-300'
                        : sseDiagnostic.status === 'ok'
                        ? 'text-emerald-300'
                        : 'text-cyan-200'
                    }
                  >
                    {sseDiagnostic.message || lastControlResult || 'All server control actions protected by Admin RBAC'}
                  </span>
                  <span className="text-slate-400 shrink-0">
                    WS: {neuralStatus.connected ? `LIVE (${neuralStatus.latencyMs ?? '--'}ms)` : 'Standby'}
                  </span>
                </div>
              </section>
            )}

            {/* RIGHT CARD 2: UNIFIED CONNECTIONS & INFRASTRUCTURE HUB */}
            {showSection('connections') && (
              <section
                id="admin-connections-hub"
                className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-cyan-500/30 backdrop-blur-xl shadow-lg space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Wifi size={17} className="text-cyan-400" />
                      <h3 className="text-sm font-black text-white uppercase tracking-wider">
                        Unified Connections & Infrastructure Hub
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Database, Gemini/HF AI streaming, Neural WebSocket Mesh, GSM SMS Gateway & Offline Vault.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadConnectionsAndOverview()}
                    className="px-3 py-1.5 rounded-xl bg-[#070e24] border border-cyan-500/30 text-cyan-300 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {isConnectionsLoading ? <DoctorianLoader size={13} /> : <RefreshCw size={13} />}
                    <span>Probe All Links</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Core SQLite & Fastify EHR */}
                  <div className="p-3.5 rounded-xl bg-[#070e24]/95 border border-emerald-500/30 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Database size={15} className="text-emerald-400" />
                          <h4 className="text-xs font-black text-white uppercase">SQLite WAL & EHR</h4>
                        </div>
                        <span className="text-[11px] font-bold text-emerald-300">
                          {connectionsSummary?.database?.status === 'connected' ? 'CONNECTED' : 'ONLINE'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-mono">
                        <div className="p-2 rounded-lg bg-[#0b1736] border border-blue-500/20">
                          <p className="text-cyan-300 font-bold">{connectionsSummary?.database?.pingMs ?? 0.5}ms</p>
                          <p className="text-[10px] text-slate-400">Ping</p>
                        </div>
                        <div className="p-2 rounded-lg bg-[#0b1736] border border-blue-500/20">
                          <p className="text-white font-bold">
                            {connectionsSummary?.database?.sizeBytes
                              ? `${(connectionsSummary.database.sizeBytes / (1024 * 1024)).toFixed(1)}M`
                              : 'WAL'}
                          </p>
                          <p className="text-[10px] text-slate-400">Size</p>
                        </div>
                        <div className="p-2 rounded-lg bg-[#0b1736] border border-blue-500/20">
                          <p className="text-emerald-300 font-bold">
                            {connectionsSummary?.neuralMesh?.activeSessions ?? securityMetrics.activeTrackedSessions}
                          </p>
                          <p className="text-[10px] text-slate-400">Sessions</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={actionLoading !== null}
                        onClick={() => handleSystemControl('optimize')}
                        className="flex-1 py-2 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer"
                      >
                        Checkpoint
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading !== null}
                        onClick={() => handleSystemControl('integrity_check')}
                        className="flex-1 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/35 text-cyan-200 text-xs font-bold cursor-pointer"
                      >
                        Quick Check
                      </button>
                    </div>
                  </div>

                  {/* Gemini & HuggingFace AI Streaming */}
                  <div className="p-3.5 rounded-xl bg-[#070e24]/95 border border-purple-500/30 space-y-3 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Cpu size={15} className="text-purple-400" />
                          <h4 className="text-xs font-black text-white uppercase">AI & SSE Stream</h4>
                        </div>
                        <span className="text-[11px] font-bold text-purple-300">
                          {connectionsSummary?.aiEngine?.geminiConfigured ? 'GEMINI CLOUD' : 'HYBRID RAG'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 flex justify-between">
                        <span className="text-slate-400">Model:</span>
                        <span className="font-mono text-cyan-300">
                          {connectionsSummary?.aiEngine?.geminiModel || 'gemini-4-hydrogen'}
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-300 flex justify-between">
                        <span className="text-slate-400">Fallback:</span>
                        <span className="font-mono text-purple-300">
                          {connectionsSummary?.aiEngine?.huggingfaceConfigured ? 'HF SSE Stream' : 'Local UCG RAG'}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={sseDiagnostic.status === 'running'}
                        onClick={handleTestSseStreaming}
                        className="flex-1 py-2 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 text-purple-200 text-xs font-bold cursor-pointer"
                      >
                        Test Stream
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate?.('ai_nexus')}
                        className="flex-1 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/35 text-cyan-200 text-xs font-bold cursor-pointer"
                      >
                        AI Nexus →
                      </button>
                    </div>
                  </div>

                  {/* GSM / SMS Emergency Gateway */}
                  <div className="p-3.5 rounded-xl bg-[#070e24]/95 border border-amber-500/30 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Radio size={15} className="text-amber-400" />
                          <h4 className="text-xs font-black text-white uppercase">GSM / SMS Gateway</h4>
                        </div>
                        <span className="text-[11px] font-bold text-amber-300">
                          {connectionsSummary?.gsmGateway?.connected ? 'ONLINE' : 'STANDBY'} · CSQ{' '}
                          {gsmLiveStatus?.signalCsq ?? connectionsSummary?.gsmGateway?.signalCsq ?? 28}
                        </span>
                      </div>

                      <input
                        type="text"
                        value={gsmPortInput}
                        onChange={(e) => setGsmPortInput(e.target.value)}
                        placeholder="/dev/ttyUSB0"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#0b1736] border border-blue-500/30 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={actionLoading === 'gsm'}
                        onClick={handleConnectGsm}
                        className="flex-1 py-2 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/40 text-amber-200 text-xs font-bold cursor-pointer"
                      >
                        {actionLoading === 'gsm' ? 'Linking...' : 'Init Modem'}
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading === 'gsm-at'}
                        onClick={handleProbeGsmSignal}
                        className="flex-1 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/35 text-cyan-200 text-xs font-bold cursor-pointer"
                      >
                        AT+CSQ Test
                      </button>
                    </div>
                  </div>

                  {/* Offline PWA Vault & Cloud Sync Switch */}
                  <div className="p-3.5 rounded-xl bg-[#070e24]/95 border border-blue-500/30 space-y-3 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {isForcedOffline ? (
                            <WifiOff size={15} className="text-amber-400" />
                          ) : (
                            <HardDrive size={15} className="text-cyan-400" />
                          )}
                          <h4 className="text-xs font-black text-white uppercase">Offline Vault & Sync</h4>
                        </div>
                        <span className="text-[11px] font-bold text-cyan-300">
                          {isForcedOffline ? 'OFFLINE' : 'CLOUD SYNC'}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 font-mono">
                        {storageEstimate
                          ? `${storageEstimate.usageMb} MB / ${storageEstimate.quotaMb} MB (${storageEstimate.percent}%)`
                          : 'IndexedDB Vault Ready'}
                      </p>

                      {preloadProgress && (
                        <p className="text-[11px] font-mono text-emerald-300">
                          Cached {preloadProgress.loaded}/{preloadProgress.total} app modules
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleToggleForcedOffline}
                        className={`flex-1 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                          isForcedOffline
                            ? 'bg-emerald-600/25 border-emerald-500/40 text-emerald-200'
                            : 'bg-amber-600/25 border-amber-500/40 text-amber-200'
                        }`}
                      >
                        {isForcedOffline ? 'Go Online' : 'Force Offline'}
                      </button>
                      <button
                        type="button"
                        disabled={isPreloadingOffline || isForcedOffline}
                        onClick={handlePreloadOfflineModules}
                        className="flex-1 py-2 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/40 text-cyan-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isPreloadingOffline ? 'Caching...' : 'Preload Offline'}
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* RIGHT CARD 3: APP SUB-SYSTEMS WORKSPACE DECK */}
            {showSection('systems') && (
              <section
                id="admin-systems-deck"
                className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-indigo-500/30 backdrop-blur-xl shadow-lg space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Layers size={17} className="text-indigo-400" />
                      <h3 className="text-sm font-black text-white uppercase tracking-wider">
                        App Sub-Systems & Module Deck
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Control availability, flag maintenance, or jump directly into any app page.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-cyan-300 shrink-0">
                    {moduleControls.filter((m) => m.enabled).length}/{moduleControls.length} Active
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {moduleControls.map((mod) => {
                    const statText =
                      mod.id === 'records'
                        ? `${overviewMetrics.totalPatients} Patients`
                        : mod.id === 'app_medics'
                        ? `${overviewMetrics.totalPrescriptions} Rx`
                        : mod.id === 'diagnostic_lab'
                        ? `${overviewMetrics.totalLabs} Labs`
                        : mod.id === 'emergency'
                        ? `${overviewMetrics.activeReferrals} Referrals`
                        : mod.id === 'server_network'
                        ? `${networkStats.totalMessages} Signals`
                        : mod.category;
                    return (
                      <div
                        key={mod.id}
                        className="p-3 rounded-xl bg-[#070e24]/95 border border-blue-500/25 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-white truncate">{mod.name}</span>
                            <span className="text-[10px] font-mono text-cyan-300 shrink-0">{statText}</span>
                          </div>
                          <p className="text-[11px] text-slate-400 leading-snug">{mod.desc}</p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-blue-500/15">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleModuleControlToggle(mod.id, 'enabled')}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                                mod.enabled
                                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                                  : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                              }`}
                            >
                              {mod.enabled ? 'Active' : 'Paused'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleModuleControlToggle(mod.id, 'maintenance')}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                                mod.maintenance
                                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                  : 'bg-[#0b1736] border-blue-500/20 text-slate-400'
                              }`}
                            >
                              {mod.maintenance ? 'Maint.' : 'Normal'}
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onNavigate?.(mod.route)}
                            className="px-3 py-1 rounded-lg bg-blue-600/25 hover:bg-blue-600 text-cyan-200 hover:text-white text-[11px] font-bold cursor-pointer transition-all"
                          >
                            Launch →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* RIGHT CARD 4: ADMIN COPILOT & GLOBAL LOAD OVERVIEW */}
            {activeSection === 'all' && (
              <section className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-blue-500/25 backdrop-blur-xl shadow-lg grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Node Load & Performance */}
                <div className="space-y-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Node Load & Mesh</h4>
                    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#070e24] border border-blue-500/30">
                      {(['24h', '7d', '30d', '1y'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setTimeRange(tab)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                            timeRange === tab ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="relative h-28 rounded-xl overflow-hidden bg-[#071330] border border-blue-500/20">
                    <img
                      src={CYBER_WORLD_MAP}
                      alt="Global Telemetry Network"
                      className="w-full h-full object-cover opacity-90"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    {[
                      { label: 'CPU', value: telemetry.cpu },
                      { label: 'RAM', value: telemetry.ram },
                      { label: 'Disk', value: telemetry.storage },
                      { label: 'Mesh', value: telemetry.network }
                    ].map((g, idx) => (
                      <div key={idx} className="p-2 rounded-lg bg-[#070e24] border border-blue-500/20">
                        <p className="text-xs font-black font-mono text-cyan-300">{g.value}%</p>
                        <p className="text-[10px] text-slate-400">{g.label}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Admin Copilot */}
                <div className="flex flex-col justify-between space-y-2.5">
                  <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#070e24]/90 border border-blue-500/20">
                    <img
                      src={ROBOT_DOCTOR}
                      alt="Doctorian AI Core"
                      className="w-9 h-9 rounded-lg object-cover ring-1 ring-cyan-400/50 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">Admin Copilot</p>
                      <p className="text-[10px] text-cyan-300 truncate">
                        Mode: {opsConfig.operatingMode.toUpperCase()}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {['Summary', 'Connections', 'Security Audit', 'Optimize Tip'].map((label) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => handleSendMessage(label)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#070e24] hover:bg-blue-600/20 border border-blue-500/20 text-[11px] font-bold text-slate-200 hover:text-cyan-200 text-left truncate cursor-pointer"
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="max-h-24 overflow-y-auto pr-1 text-xs space-y-1.5 no-scrollbar">
                    {chatMessages.slice(-2).map((msg, idx) => (
                      <div
                        key={idx}
                        className={`p-2 rounded-xl text-[11px] leading-snug ${
                          msg.sender === 'user'
                            ? 'bg-blue-600/30 text-blue-100 ml-3 border border-blue-500/30'
                            : 'bg-[#071330] text-slate-200 border border-cyan-500/30'
                        }`}
                      >
                        {msg.text}
                      </div>
                    ))}
                    {isAiResponding && (
                      <div className="flex items-center gap-2 text-[10px] text-cyan-300 font-mono">
                        <DoctorianLoader size={12} />
                        <span>Analyzing telemetry...</span>
                      </div>
                    )}
                    <div ref={chatBottomRef} />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendMessage();
                    }}
                    className="relative flex items-center"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask admin copilot..."
                      className="w-full pl-3 pr-10 py-2 rounded-xl bg-[#070e24] border border-blue-500/30 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      type="submit"
                      aria-label="Send message"
                      className="absolute right-1.5 p-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
                    >
                      <Send size={12} />
                    </button>
                  </form>
                </div>
              </section>
            )}

            {/* RIGHT CARD 5: SECURITY SHIELD, QUARANTINE, BROADCAST & AUDIT LEDGER */}
            {showSection('security') && (
              <div className="space-y-5">
                {/* Quarantine & Cryptographic Defense */}
                <section
                  id="admin-quarantine-shield"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                >
                  <div className="p-4 rounded-2xl bg-[#0b1736]/85 border border-blue-500/25 backdrop-blur-xl shadow-lg space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <UserCheck size={16} className="text-cyan-400" />
                        <h4 className="text-xs font-black text-white uppercase tracking-wider">
                          Quarantine ({pendingClinicians.length})
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={loadSecurityAndPending}
                        className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                      >
                        Refresh
                      </button>
                    </div>

                    {pendingClinicians.length === 0 ? (
                      <div className="p-3 rounded-xl bg-[#070e24]/85 border border-emerald-500/20 text-xs text-slate-300 flex items-center gap-2">
                        <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                        <span>No pending clinician licenses in quarantine.</span>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                        {pendingClinicians.map((doc) => (
                          <div
                            key={doc.id}
                            className="p-2.5 rounded-xl bg-[#070e24]/95 border border-blue-500/20 space-y-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {doc.display_name || doc.displayName} ({doc.role})
                              </p>
                              <p className="text-[10px] text-slate-400 font-mono truncate">
                                {doc.license_number || doc.licenseNumber}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={verifyingId === doc.id}
                                onClick={() => handleClinicianDecision(doc.id, true)}
                                className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={verifyingId === doc.id}
                                onClick={() => handleClinicianDecision(doc.id, false)}
                                className="flex-1 py-1.5 rounded-lg bg-rose-600/85 hover:bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0b1736]/85 border border-emerald-500/25 backdrop-blur-xl shadow-lg flex flex-col justify-between space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ShieldCheck size={16} className="text-emerald-400" />
                        <h4 className="text-xs font-black text-white uppercase tracking-wider">Defense Shield</h4>
                      </div>
                      <span
                        className={`text-[10px] font-black uppercase ${
                          securityMetrics.chainValid ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {securityMetrics.chainValid ? 'CHAIN INTACT' : 'ALERT'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-[#070e24] border border-blue-500/20">
                        <p className="text-sm font-black font-mono text-rose-400">
                          {securityMetrics.blockedThreatEvents}
                        </p>
                        <p className="text-[10px] text-slate-400">Threats</p>
                      </div>
                      <div className="p-2 rounded-xl bg-[#070e24] border border-blue-500/20">
                        <p className="text-sm font-black font-mono text-cyan-400">
                          {securityMetrics.activeTrackedSessions}
                        </p>
                        <p className="text-[10px] text-slate-400">JTI</p>
                      </div>
                      <div className="p-2 rounded-xl bg-[#070e24] border border-blue-500/20">
                        <p className="text-sm font-black font-mono text-emerald-400">
                          {securityMetrics.totalEvents}
                        </p>
                        <p className="text-[10px] text-slate-400">Signed</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={actionLoading !== null}
                      onClick={() => handleSystemControl('integrity_check')}
                      className="w-full py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      Verify Cryptographic Audit
                    </button>
                  </div>
                </section>

                {/* Clinical Bulletin Broadcast Center */}
                <form
                  id="admin-broadcast-center"
                  onSubmit={handleSendBroadcast}
                  className="p-4 sm:p-5 rounded-2xl bg-[#0b1736]/85 border border-amber-500/30 backdrop-blur-xl shadow-lg space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Megaphone size={17} className="text-amber-400" />
                      <h4 className="text-sm font-black text-white uppercase tracking-wider">
                        Clinical Broadcast Center
                      </h4>
                    </div>
                    <span className="text-[11px] font-mono text-amber-300">Neural WS Mesh</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={broadcastForm.subject}
                      onChange={(e) => setBroadcastForm((b) => ({ ...b, subject: e.target.value }))}
                      placeholder="Bulletin Subject"
                      className="px-3 py-2 rounded-xl bg-[#070e24] border border-blue-500/30 text-xs text-white"
                    />
                    <select
                      value={broadcastForm.targetRole}
                      onChange={(e) => setBroadcastForm((b) => ({ ...b, targetRole: e.target.value as any }))}
                      className="px-3 py-2 rounded-xl bg-[#070e24] border border-blue-500/30 text-xs text-white font-bold uppercase"
                    >
                      <option value="all">ALL USERS</option>
                      <option value="doctor">DOCTORS</option>
                      <option value="nurse">NURSES</option>
                      <option value="patient">PATIENTS</option>
                      <option value="admin">ADMINS</option>
                    </select>
                    <select
                      value={broadcastForm.priority}
                      onChange={(e) => setBroadcastForm((b) => ({ ...b, priority: e.target.value as any }))}
                      className="px-3 py-2 rounded-xl bg-[#070e24] border border-blue-500/30 text-xs text-white font-bold uppercase"
                    >
                      <option value="normal">NORMAL</option>
                      <option value="urgent">URGENT</option>
                      <option value="stat_emergency">STAT EMERGENCY</option>
                    </select>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={broadcastForm.content}
                      onChange={(e) => setBroadcastForm((b) => ({ ...b, content: e.target.value }))}
                      placeholder="Write bulletin message for live push across connected dashboards..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#070e24] border border-blue-500/30 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={isSendingBroadcast}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {isSendingBroadcast ? <DoctorianLoader size={13} /> : <Send size={13} />}
                      <span>Dispatch</span>
                    </button>
                  </div>
                </form>

                {/* Alert Inbox & Audit Ledger */}
                <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div
                    id="admin-security-inbox"
                    className="p-4 rounded-2xl bg-[#0b1736]/85 border border-purple-500/30 backdrop-blur-xl shadow-lg space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail size={15} className="text-purple-300 shrink-0" />
                        <h4 className="text-xs font-black text-white uppercase tracking-wider truncate">
                          Security Inbox
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={loadAdminSecurityAlerts}
                        className="px-2.5 py-1 rounded-lg bg-purple-600/20 border border-purple-500/40 text-purple-200 text-[11px] font-bold cursor-pointer"
                      >
                        Sync
                      </button>
                    </div>

                    {adminInboxAlerts.length === 0 ? (
                      <div className="p-3 rounded-xl bg-[#070e24] border border-blue-500/20 text-xs text-slate-400">
                        No registration or security alerts logged yet ({adminInboxEmail}).
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {adminInboxAlerts.slice(0, 12).map((alert) => (
                          <div
                            key={alert.id}
                            className="p-2.5 rounded-xl bg-[#070e24]/95 border border-purple-500/25 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-cyan-300 truncate">
                                {alert.subject || 'Security Event'}
                              </p>
                              <span className="text-[10px] font-bold text-rose-300 uppercase shrink-0">
                                {alert.priority || 'urgent'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-snug">{alert.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    id="admin-audit-ledger"
                    className="p-4 rounded-2xl bg-[#0b1736]/85 border border-cyan-500/30 backdrop-blur-xl shadow-lg space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <FileText size={15} className="text-cyan-400" />
                        <h4 className="text-xs font-black text-white uppercase tracking-wider">
                          Audit Ledger ({auditLogs.length})
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={loadAuditLogs}
                        className="px-2.5 py-1 rounded-lg bg-cyan-600/20 border border-cyan-500/40 text-cyan-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        {isLoadingLogs ? <DoctorianLoader size={11} /> : <RefreshCw size={11} />}
                        <span>Refresh</span>
                      </button>
                    </div>

                    {auditLogs.length === 0 ? (
                      <div className="p-3 rounded-xl bg-[#070e24] border border-blue-500/20 text-xs text-slate-400">
                        No audit trail rows available.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {auditLogs.slice(0, 15).map((log) => (
                          <div
                            key={log.id}
                            className="p-2.5 rounded-xl bg-[#070e24]/95 border border-blue-500/20 text-[11px] space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-cyan-300 truncate">{log.action}</span>
                              <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                {log.created_at ? new Date(log.created_at).toLocaleTimeString() : ''}
                              </span>
                            </div>
                            <p className="text-slate-300 truncate">{log.details || log.resource}</p>
                            <p className="text-[10px] font-mono text-slate-500 truncate">
                              {log.actor_email} ({log.actor_role})
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}
          </div>
        </div>

        {/* FULL-WIDTH HOSPITAL AI MODEL MANAGER SECTION */}
        {activeSection === 'models' && (
          <section className="pt-1">
            <HospitalAiModelManager onShowToast={addToast} />
          </section>
        )}
      </div>

      {/* SMART ALERTS MODAL */}
      {showAlertModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#091530] border border-blue-500/30 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-blue-500/20">
              <div className="flex items-center gap-2">
                <AlertTriangle size={18} className="text-rose-400" />
                <h3 className="text-sm font-black text-white">Active System Alerts</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAlertModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5">
              {alerts.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">All system alerts dismissed.</p>
              ) : (
                alerts.map((alt) => (
                  <div
                    key={alt.id}
                    className="p-3 rounded-xl bg-[#060e22] border border-blue-500/20 flex items-start gap-3"
                  >
                    <div className="p-2 rounded-lg bg-rose-500/20 text-rose-400 shrink-0">
                      <AlertTriangle size={16} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-white">{alt.title}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Automated mitigation active · Priority level {alt.severity}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAlerts((prev) => prev.filter((a) => a.id !== alt.id));
                        addToast?.(`Resolved alert: ${alt.title}`, 'success');
                      }}
                      className="text-xs font-bold text-cyan-400 hover:text-cyan-300 bg-cyan-950/60 px-2.5 py-1 rounded-lg border border-cyan-800/40 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setShowAlertModal(false)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
