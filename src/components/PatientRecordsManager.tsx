import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CloudOff,
  Copy,
  Download,
  Edit3,
  FilePlus2,
  FileText,
  FlaskConical,
  HeartPulse,
  History,
  Languages,
  Lock,
  Pill,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Syringe,
  UserCheck,
  UserPlus,
  Wifi,
  WifiOff,
  X
} from 'lucide-react';
import { api, type User } from '../api';
import type { EhrSyncConflictItem, EhrSyncQueueItem } from '../utils/ehrOfflineVault';
import { downloadFHIRJson } from '../utils/fhirExporter';
import {
  VitalSignsTrendStrip,
  PatientCareTranslatorPanel
} from './PatientVitalsSparklineAndTranslator';

interface PatientRecordsManagerProps {
  user?: User | null;
  onNavigate?: (view: string) => void;
  onOpenLegacyStudio?: () => void;
  onOpenQrScanner?: () => void;
  addToast?: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

type RecordSection =
  | 'overview'
  | 'consultations'
  | 'prescriptions'
  | 'vitals'
  | 'labs'
  | 'permissions'
  | 'offline_sync';

const CLINICAL_SCOPES = [
  { id: 'demographics', label: 'Demographics' },
  { id: 'vitals', label: 'Vital Signs' },
  { id: 'consultations', label: 'Consultations' },
  { id: 'prescriptions', label: 'Prescriptions' },
  { id: 'labs', label: 'Laboratory' },
  { id: 'diagnoses', label: 'Diagnoses' },
  { id: 'allergies', label: 'Allergies' },
  { id: 'documents', label: 'Documents' }
];

function RiskStatusBadge({ status }: { status?: string }) {
  const s = (status || 'Stable').trim();
  if (s === 'Critical') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-red-50 text-red-700 border border-red-200">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        Critical
      </span>
    );
  }
  if (s === 'Attention') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <HeartPulse className="w-3.5 h-3.5 shrink-0" />
        Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      {s}
    </span>
  );
}

export const PatientRecordsManager: React.FC<PatientRecordsManagerProps> = ({
  user,
  onNavigate,
  onOpenLegacyStudio,
  onOpenQrScanner,
  addToast
}) => {
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [activeHospitalId, setActiveHospitalId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterHospitalId, setFilterHospitalId] = useState('');
  const [filterRiskTier, setFilterRiskTier] = useState('all');
  const [page, setPage] = useState(1);
  const [patients, setPatients] = useState<any[]>([]);
  const [totalPatients, setTotalPatients] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingList, setLoadingList] = useState(true);

  const [selectedId, setSelectedId] = useState<string>('');
  const [record, setRecord] = useState<any>(null);
  const [loadingRecord, setLoadingRecord] = useState(false);
  const [isRefreshingRecord, setIsRefreshingRecord] = useState(false);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<RecordSection>('overview');

  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<EhrSyncQueueItem[]>([]);
  const [syncConflicts, setSyncConflicts] = useState<EhrSyncConflictItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Power tools: Timeline filter, Multilingual Dossier Translator & Demographics Editor
  const [timelineQuery, setTimelineQuery] = useState('');
  const [timelineKindFilter, setTimelineKindFilter] = useState<string>('all');
  const [showTranslatorPanel, setShowTranslatorPanel] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editProfileForm, setEditProfileForm] = useState({
    fullName: '',
    age: '',
    gender: 'Female',
    district: '',
    phone: '',
    email: '',
    bloodGroup: 'O+',
    allergiesSummary: '',
    chronicConditionsSummary: ''
  });

  // Modals & Form states
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<any[]>([]);

  // Performance refs: cached patient records, single-shot hospitals, race-condition guard
  const recordCacheRef = useRef<Map<string, { data: any; logs: any[]; ts: number }>>(new Map());
  const hospitalsLoadedRef = useRef(false);
  const latestRecordReqRef = useRef(0);
  const selectedIdRef = useRef('');
  selectedIdRef.current = selectedId;
  const [regForm, setRegForm] = useState({
    fullName: '',
    age: '30',
    gender: 'Female',
    district: 'Kampala',
    phone: '',
    email: '',
    nationalId: '',
    bloodGroup: 'O+',
    allergiesSummary: 'None documented',
    chronicConditionsSummary: 'None documented',
    homeHospitalId: ''
  });

  const [consultForm, setConsultForm] = useState({
    specialty: 'General Medicine',
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
    followUpDate: '',
    followUpInstructions: ''
  });

  const [vitalsForm, setVitalsForm] = useState({
    heartRate: '76',
    systolicBp: '120',
    diastolicBp: '78',
    spo2: '98',
    temperature: '36.8',
    respiratoryRate: '18',
    notes: ''
  });

  const [rxForm, setRxForm] = useState({
    medicationName: '',
    dosage: '',
    frequency: 'Twice Daily',
    route: 'Oral',
    duration: '7 Days',
    quantity: '14',
    instructions: ''
  });

  const [labForm, setLabForm] = useState({
    mode: 'result' as 'order' | 'result',
    testName: '',
    category: 'Haematology',
    resultValue: '',
    unit: '',
    referenceRange: '',
    interpretation: 'Normal',
    priority: 'routine'
  });

  const [dxAllergyForm, setDxAllergyForm] = useState({
    kind: 'diagnosis' as 'diagnosis' | 'allergy' | 'document',
    title: '',
    icd11Code: '',
    severity: 'moderate',
    notes: ''
  });

  const [grantForm, setGrantForm] = useState({
    hospitalId: 'hosp-mbarara-002',
    grantType: 'explicit_consent' as 'explicit_consent' | 'referral' | 'emergency_break_glass',
    reason: '',
    expiresInHours: '72',
    scopes: ['demographics', 'vitals', 'consultations', 'prescriptions', 'labs', 'diagnoses', 'allergies']
  });

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' | 'info' | 'warning' = 'info') => {
      if (addToast) addToast(msg, type);
    },
    [addToast]
  );

  const normalizedRole = useMemo(() => {
    const r = String(user?.role || 'patient').toLowerCase();
    return r === 'admin' ? 'system_admin' : r;
  }, [user]);

  const canRegisterPatient = ['doctor', 'nurse', 'hospital_admin', 'system_admin', 'patient'].includes(normalizedRole);
  const canPrescribe = ['doctor', 'hospital_admin', 'system_admin'].includes(normalizedRole);
  const canConsult = ['doctor', 'nurse', 'system_admin'].includes(normalizedRole);
  const canOrderOrPostLab = ['doctor', 'nurse', 'laboratory', 'system_admin'].includes(normalizedRole);
  const canAdministerMed = ['doctor', 'nurse', 'pharmacist', 'system_admin'].includes(normalizedRole);
  const canBreakGlass = ['doctor', 'nurse', 'hospital_admin', 'system_admin'].includes(normalizedRole);

  // Debounce directory search so rapid typing batches into one API call
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Clear in-memory record cache when active hospital facility context changes
  useEffect(() => {
    recordCacheRef.current.clear();
  }, [activeHospitalId]);

  const loadHospitalsOnce = useCallback(async () => {
    if (hospitalsLoadedRef.current) return;
    try {
      const hospList = await api.ehr.listHospitals();
      setHospitals(hospList);
      hospitalsLoadedRef.current = true;
      if (hospList[0]?.id) {
        setRegForm((prev) => (prev.homeHospitalId ? prev : { ...prev, homeHospitalId: hospList[0].id }));
      }
    } catch {
      // Non-fatal fallback
    }
  }, []);

  const refreshOfflineState = useCallback(async () => {
    const q = await api.ehr.getOfflineQueue();
    setOfflineQueue(q);
    setSyncConflicts(api.ehr.getStoredConflicts());
  }, []);

  const loadDirectoryAndHospitals = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await api.ehr.searchPatients({
        q: debouncedSearch,
        hospitalId: filterHospitalId || undefined,
        riskTier: filterRiskTier,
        page,
        limit: 12,
        activeHospitalId: activeHospitalId || undefined
      });
      const list = Array.isArray(res?.patients) ? res.patients : [];
      setPatients(list);
      setTotalPatients(res?.total || list.length);
      setTotalPages(res?.pages || 1);
      if (!selectedIdRef.current && list[0]?.id) {
        setSelectedId(list[0].id);
      }
    } catch (err: any) {
      notify(err?.message || 'Unable to load patient records directory', 'warning');
    } finally {
      setLoadingList(false);
    }
  }, [debouncedSearch, filterHospitalId, filterRiskTier, page, activeHospitalId, notify]);

  const loadFullRecord = useCallback(
    async (idToLoad: string, opts?: { forceRefresh?: boolean }) => {
      if (!idToLoad) return;
      const cacheKey = `${idToLoad}::${activeHospitalId || 'home'}`;
      const cached = recordCacheRef.current.get(cacheKey);
      const isFresh = cached && Date.now() - cached.ts < 15000;

      if (cached && !opts?.forceRefresh) {
        setRecord(cached.data);
        setAuditLogs(cached.logs);
        setRecordError(null);
        setLoadingRecord(false);
        if (isFresh) return;
        setIsRefreshingRecord(true);
      } else {
        setLoadingRecord(true);
        setRecordError(null);
      }

      const reqSeq = ++latestRecordReqRef.current;
      try {
        const data = await api.ehr.getPatientRecord(idToLoad, activeHospitalId || undefined);
        const logsRes = await api.ehr
          .listAuditLogs({ patientId: data?.patient?.id || idToLoad, limit: 20 })
          .catch(() => ({ logs: [] }));
        if (reqSeq !== latestRecordReqRef.current) return;

        const logsList = Array.isArray(logsRes?.logs) ? logsRes.logs : [];
        if (recordCacheRef.current.size >= 30) {
          const oldestKey = recordCacheRef.current.keys().next().value;
          if (oldestKey) recordCacheRef.current.delete(oldestKey);
        }
        recordCacheRef.current.set(cacheKey, { data, logs: logsList, ts: Date.now() });
        setRecord(data);
        setAuditLogs(logsList);
      } catch (err: any) {
        if (reqSeq !== latestRecordReqRef.current) return;
        if (!cached) {
          setRecord(null);
          setRecordError(err?.message || 'Unable to retrieve patient record under active hospital permissions.');
        }
      } finally {
        if (reqSeq === latestRecordReqRef.current) {
          setLoadingRecord(false);
          setIsRefreshingRecord(false);
        }
      }
    },
    [activeHospitalId]
  );

  const prefetchRecord = useCallback(
    (idToPrefetch: string) => {
      if (!idToPrefetch) return;
      const cacheKey = `${idToPrefetch}::${activeHospitalId || 'home'}`;
      const cached = recordCacheRef.current.get(cacheKey);
      if (cached && Date.now() - cached.ts < 30000) return;
      void api.ehr
        .getPatientRecord(idToPrefetch, activeHospitalId || undefined)
        .then((data) => {
          if (data?.patient) {
            recordCacheRef.current.set(cacheKey, { data, logs: cached?.logs || [], ts: Date.now() });
          }
        })
        .catch(() => {});
    },
    [activeHospitalId]
  );

  useEffect(() => {
    void loadHospitalsOnce();
    void refreshOfflineState();
  }, [loadHospitalsOnce, refreshOfflineState]);

  useEffect(() => {
    void loadDirectoryAndHospitals();
  }, [loadDirectoryAndHospitals]);

  useEffect(() => {
    if (selectedId) {
      void loadFullRecord(selectedId);
    }
  }, [selectedId, activeHospitalId, loadFullRecord]);

  const handleCopyDri = async (dri: string) => {
    try {
      await navigator.clipboard.writeText(dri);
      setCopiedId(true);
      notify(`Copied Doctorian ID ${dri}`, 'success');
      setTimeout(() => setCopiedId(false), 1800);
    } catch {}
  };

  const handleRegisterIdentity = async (allowOverride = false) => {
    try {
      const res = await api.ehr.registerIdentity({
        fullName: regForm.fullName,
        age: Number(regForm.age) || 30,
        gender: regForm.gender,
        district: regForm.district,
        phone: regForm.phone || undefined,
        email: regForm.email || undefined,
        nationalId: regForm.nationalId || undefined,
        bloodGroup: regForm.bloodGroup,
        allergiesSummary: regForm.allergiesSummary,
        chronicConditionsSummary: regForm.chronicConditionsSummary,
        homeHospitalId: regForm.homeHospitalId || undefined,
        allowDuplicateOverride: allowOverride
      });

      if (res.duplicateDetected) {
        setDuplicateMatches(res.duplicates || []);
        notify('Potential duplicate patient identity detected. Review matches before creating a new ID.', 'warning');
        return;
      }

      if (res.patient) {
        notify(`Assigned permanent identity ${res.patient.doctorianId}`, 'success');
        setShowRegisterModal(false);
        setDuplicateMatches([]);
        setSelectedId(res.patient.id);
        await loadDirectoryAndHospitals();
        await loadFullRecord(res.patient.id, { forceRefresh: true });
      }
    } catch (err: any) {
      notify(err?.message || 'Registration failed', 'error');
    }
  };

  const handleUseExistingIdentity = async (existingPatientId: string) => {
    setShowRegisterModal(false);
    setDuplicateMatches([]);
    setSelectedId(existingPatientId);
    notify('Switched to existing permanent Doctorian patient identity.', 'info');
  };

  const handleAddConsultation = async (e: React.FormEvent, queueOffline = false) => {
    e.preventDefault();
    if (!record?.patient?.id) return;
    try {
      const res = await api.ehr.addConsultation(record.patient.id, consultForm, {
        baseVersion: record.patient.version,
        doctorianId: record.patient.doctorianId,
        forceOfflineQueue: queueOffline
      });
      if (res.queuedOffline) {
        notify('Consultation encrypted & queued offline with UUID + idempotency key.', 'info');
        await refreshOfflineState();
      } else {
        notify('Consultation SOAP record finalized.', 'success');
        setConsultForm({ specialty: 'General Medicine', subjective: '', objective: '', assessment: '', plan: '', followUpDate: '', followUpInstructions: '' });
        await loadFullRecord(record.patient.id, { forceRefresh: true });
      }
    } catch (err: any) {
      notify(err?.message || 'Failed to save consultation', 'error');
    }
  };

  const handleAddVitals = async (e: React.FormEvent, queueOffline = false) => {
    e.preventDefault();
    if (!record?.patient?.id) return;
    try {
      const payload = {
        heartRate: Number(vitalsForm.heartRate),
        systolicBp: Number(vitalsForm.systolicBp),
        diastolicBp: Number(vitalsForm.diastolicBp),
        spo2: Number(vitalsForm.spo2),
        temperature: Number(vitalsForm.temperature),
        respiratoryRate: Number(vitalsForm.respiratoryRate),
        notes: vitalsForm.notes
      };
      const res = await api.ehr.addVitals(record.patient.id, payload, {
        baseVersion: record.patient.version,
        doctorianId: record.patient.doctorianId,
        forceOfflineQueue: queueOffline
      });
      if (res.queuedOffline) {
        notify('Vitals encrypted & queued offline for sync.', 'info');
        await refreshOfflineState();
      } else {
        notify(`Vital signs recorded (${res.vitals?.status_flag || 'Saved'}).`, 'success');
        setVitalsForm((prev) => ({ ...prev, notes: '' }));
        await loadFullRecord(record.patient.id, { forceRefresh: true });
        await loadDirectoryAndHospitals();
      }
    } catch (err: any) {
      notify(err?.message || 'Failed to record vitals', 'error');
    }
  };

  const handleAddPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record?.patient?.id) return;
    try {
      await api.ehr.addPrescription(record.patient.id, {
        ...rxForm,
        quantity: Number(rxForm.quantity) || 30
      });
      notify(`Prescription created for ${rxForm.medicationName}`, 'success');
      setRxForm({ medicationName: '', dosage: '', frequency: 'Twice Daily', route: 'Oral', duration: '7 Days', quantity: '14', instructions: '' });
      await loadFullRecord(record.patient.id, { forceRefresh: true });
    } catch (err: any) {
      notify(err?.message || 'Failed to create prescription', 'error');
    }
  };

  const handleLogDose = async (rx: any) => {
    try {
      await api.ehr.logMedicationAdmin(rx.id, { doseGiven: rx.dosage, route: rx.route || 'Oral', status: 'given' });
      notify(`Logged dose administration for ${rx.medication_name}`, 'success');
      await loadFullRecord(record.patient.id, { forceRefresh: true });
    } catch (err: any) {
      notify(err?.message || 'Failed to log medication dose', 'error');
    }
  };

  const handleSubmitLab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record?.patient?.id) return;
    try {
      if (labForm.mode === 'order') {
        await api.ehr.createLabOrder(record.patient.id, {
          testName: labForm.testName,
          category: labForm.category,
          priority: labForm.priority
        });
        notify(`Lab order submitted: ${labForm.testName}`, 'success');
      } else {
        await api.ehr.addLabResult(record.patient.id, {
          testName: labForm.testName,
          category: labForm.category,
          resultValue: labForm.resultValue,
          unit: labForm.unit,
          referenceRange: labForm.referenceRange,
          interpretation: labForm.interpretation
        });
        notify(`Lab result published: ${labForm.testName}`, 'success');
      }
      setLabForm((prev) => ({ ...prev, testName: '', resultValue: '', unit: '', referenceRange: '' }));
      await loadFullRecord(record.patient.id, { forceRefresh: true });
    } catch (err: any) {
      notify(err?.message || 'Failed to save laboratory record', 'error');
    }
  };

  const handleSubmitDxAllergyDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record?.patient?.id) return;
    try {
      if (dxAllergyForm.kind === 'diagnosis') {
        await api.ehr.addDiagnosis(record.patient.id, {
          title: dxAllergyForm.title,
          icd11Code: dxAllergyForm.icd11Code,
          severity: dxAllergyForm.severity,
          notes: dxAllergyForm.notes
        });
        notify('Diagnosis recorded.', 'success');
      } else if (dxAllergyForm.kind === 'allergy') {
        await api.ehr.addAllergy(record.patient.id, {
          allergen: dxAllergyForm.title,
          severity: dxAllergyForm.severity,
          reaction: dxAllergyForm.notes || 'Documented hypersensitivity'
        });
        notify('Allergy recorded.', 'success');
      } else {
        await api.ehr.addDocument(record.patient.id, {
          title: dxAllergyForm.title,
          documentType: 'clinical_summary',
          contentText: dxAllergyForm.notes || dxAllergyForm.title
        });
        notify('Encrypted medical document attached.', 'success');
      }
      setDxAllergyForm((prev) => ({ ...prev, title: '', icd11Code: '', notes: '' }));
      await loadFullRecord(record.patient.id, { forceRefresh: true });
    } catch (err: any) {
      notify(err?.message || 'Unable to save clinical entry', 'error');
    }
  };

  const handleGrantAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPatientId = record?.patient?.id || selectedId;
    if (!targetPatientId) return;
    try {
      await api.ehr.createAccessGrant({
        patientId: targetPatientId,
        hospitalId: grantForm.hospitalId,
        grantType: grantForm.grantType,
        scopes: grantForm.scopes,
        reason: grantForm.reason || 'Authorized cross-hospital care coordination',
        expiresInHours: Number(grantForm.expiresInHours) || 72
      });
      notify(
        grantForm.grantType === 'emergency_break_glass'
          ? 'Emergency Break-Glass access logged and Admin alerted.'
          : 'Cross-hospital access consent granted.',
        grantForm.grantType === 'emergency_break_glass' ? 'warning' : 'success'
      );
      setGrantForm((prev) => ({ ...prev, reason: '' }));
      await loadFullRecord(targetPatientId, { forceRefresh: true });
    } catch (err: any) {
      notify(err?.message || 'Permission grant rejected', 'error');
    }
  };

  const handleRevokeGrant = async (grantId: string) => {
    try {
      await api.ehr.revokeAccessGrant(grantId);
      notify('Hospital access grant revoked.', 'info');
      if (record?.patient?.id) await loadFullRecord(record.patient.id, { forceRefresh: true });
    } catch (err: any) {
      notify(err?.message || 'Failed to revoke grant', 'error');
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const res = await api.ehr.syncPendingQueue();
      await refreshOfflineState();
      notify(
        `Sync complete: ${res.applied?.length || 0} applied, ${res.deduplicated?.length || 0} deduplicated, ${res.conflicts?.length || 0} conflicts.`,
        res.conflicts?.length ? 'warning' : 'success'
      );
      if (record?.patient?.id) await loadFullRecord(record.patient.id, { forceRefresh: true });
    } catch (err: any) {
      notify(err?.message || 'Offline sync failed', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleResolveConflict = async (conflictId: string, strategy: 'merged_as_addendum' | 'kept_server' | 'accepted_client') => {
    try {
      await api.ehr.resolveSyncConflict(conflictId, strategy);
      await refreshOfflineState();
      notify(`Conflict resolved (${strategy.replace(/_/g, ' ')}) without losing history.`, 'success');
      if (record?.patient?.id) await loadFullRecord(record.patient.id, { forceRefresh: true });
    } catch (err: any) {
      notify(err?.message || 'Failed to resolve conflict', 'error');
    }
  };

  const handleQueueConflictDemo = async () => {
    if (!record?.patient?.id) return;
    await api.ehr.addVitals(
      record.patient.id,
      {
        heartRate: 80,
        systolicBp: 122,
        diastolicBp: 79,
        spo2: 98,
        temperature: 36.7,
        respiratoryRate: 17,
        notes: 'Captured in offline ward clinic'
      },
      { baseVersion: record.patient.version || 1, doctorianId: record.patient.doctorianId, forceOfflineQueue: true }
    );
    await refreshOfflineState();
    notify('Queued AES-256-GCM encrypted offline clinical observation.', 'success');
  };

  const handleExportFhir = () => {
    if (!record?.patient) return;
    const p = record.patient;
    const latestVitals = (record.vitalSigns || [])[0];
    const latestDx = (record.diagnoses || [])[0];
    downloadFHIRJson({
      patient: {
        id: p.doctorianId || p.id,
        name: p.fullName || 'Patient',
        age: Number(p.age) || 30,
        gender: p.gender || 'Unknown',
        address: p.district || 'Kampala',
        phone: p.phone,
        bloodType: p.bloodGroup,
        allergies: p.allergiesSummary
      },
      vitals: latestVitals
        ? {
            sysBP: Number(latestVitals.systolic_bp) || undefined,
            diaBP: Number(latestVitals.diastolic_bp) || undefined,
            heartRate: Number(latestVitals.heart_rate) || undefined,
            temperature: Number(latestVitals.temperature) || undefined,
            spo2: Number(latestVitals.spo2) || undefined,
            respiratoryRate: latestVitals.respiratory_rate ? Number(latestVitals.respiratory_rate) : undefined
          }
        : undefined,
      diagnosis: latestDx ? `${latestDx.icd11_code ? `[${latestDx.icd11_code}] ` : ''}${latestDx.title}` : undefined,
      medications: (record.prescriptions || []).map((rx: any) => ({
        name: rx.medication_name,
        dosage: rx.dosage,
        frequency: rx.frequency,
        duration: rx.duration,
        instructions: rx.route
      })),
      doctorName: user?.displayName || user?.doctorName || 'Attending Clinician'
    });
    notify(`Exported FHIR R4 bundle for ${p.fullName}`, 'success');
  };

  const handleOpenEditProfile = () => {
    if (!record?.patient) return;
    const p = record.patient;
    setEditProfileForm({
      fullName: p.fullName || '',
      age: String(p.age ?? '30'),
      gender: p.gender || 'Female',
      district: p.district || 'Kampala',
      phone: p.phone || '',
      email: record.account?.email || p.email || '',
      bloodGroup: p.bloodGroup || 'O+',
      allergiesSummary: p.allergiesSummary || 'None documented',
      chronicConditionsSummary: p.chronicConditionsSummary || 'None documented'
    });
    setShowEditProfileModal(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record?.patient?.id) return;
    setSavingProfile(true);
    try {
      const res = await api.ehr.updatePatientDemographics(record.patient.id, {
        fullName: editProfileForm.fullName,
        age: Number(editProfileForm.age) || 30,
        gender: editProfileForm.gender,
        district: editProfileForm.district,
        phone: editProfileForm.phone,
        email: editProfileForm.email,
        bloodGroup: editProfileForm.bloodGroup,
        allergiesSummary: editProfileForm.allergiesSummary,
        chronicConditionsSummary: editProfileForm.chronicConditionsSummary,
        baseVersion: record.patient.version,
        doctorianId: record.patient.doctorianId
      });
      if (res.queuedOffline) {
        notify('Demographics update encrypted & queued offline.', 'info');
        await refreshOfflineState();
      } else {
        notify('Patient demographics updated.', 'success');
        await loadFullRecord(record.patient.id, { forceRefresh: true });
        await loadDirectoryAndHospitals();
      }
      setShowEditProfileModal(false);
    } catch (err: any) {
      notify(err?.message || 'Failed to update patient demographics', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const stats = record?.statistics || {};
  const patient = record?.patient;

  const filteredTimeline = useMemo(() => {
    const items = Array.isArray(record?.timeline) ? record.timeline : [];
    const q = timelineQuery.trim().toLowerCase();
    return items.filter((item: any) => {
      const kindMatch =
        timelineKindFilter === 'all' ||
        String(item.kind || '').toLowerCase().includes(timelineKindFilter);
      if (!kindMatch) return false;
      if (!q) return true;
      return (
        String(item.title || '').toLowerCase().includes(q) ||
        String(item.summary || '').toLowerCase().includes(q) ||
        String(item.actor || '').toLowerCase().includes(q)
      );
    });
  }, [record?.timeline, timelineQuery, timelineKindFilter]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#060f22] text-[#0B1F3A] dark:text-slate-100 flex flex-col">
      {/* Top Clinical Header Bar (replaces bottom nav cleanly on Patient Records view) */}
      <header className="sticky top-0 z-30 bg-[#0B1F3A] text-white border-b border-[#163661]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="min-h-[44px] px-3 rounded-lg bg-[#142F54] hover:bg-[#1B3D6D] text-white flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Dashboard</span>
              </button>
            )}
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#14B8A6]" />
                <h1 className="text-base sm:text-lg font-bold tracking-tight">Doctorian Patient Records</h1>
              </div>
              <p className="text-[11px] text-slate-300">
                National Portable EHR · Role: {normalizedRole.replace('_', ' ').toUpperCase()} · UG DPPA 2019
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Multi-Hospital Active Context Switcher for authorized clinicians/admins */}
            {normalizedRole !== 'patient' && hospitals.length > 0 && (
              <div className="flex items-center gap-1.5 bg-[#142F54] border border-[#224778] rounded-lg px-2.5 min-h-[44px]">
                <Building2 className="w-4 h-4 text-[#14B8A6] shrink-0" />
                <select
                  aria-label="Active Hospital Facility"
                  value={activeHospitalId}
                  onChange={(e) => setActiveHospitalId(e.target.value)}
                  className="bg-transparent text-xs font-medium text-white focus:outline-none max-w-[190px]"
                >
                  <option value="" className="text-slate-900">Home Facility Context</option>
                  {hospitals.map((h) => (
                    <option key={h.id} value={h.id} className="text-slate-900">
                      {h.name} ({h.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {onOpenQrScanner && (
              <button
                type="button"
                onClick={onOpenQrScanner}
                className="min-h-[44px] px-3 rounded-lg bg-[#142F54] hover:bg-[#1B3D6D] text-xs font-semibold text-teal-300 border border-[#224778] cursor-pointer"
              >
                Scan Medical QR
              </button>
            )}

            {onOpenLegacyStudio && (
              <button
                type="button"
                onClick={onOpenLegacyStudio}
                className="min-h-[44px] px-3 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-xs font-semibold text-white cursor-pointer"
              >
                Rx Studio &amp; Templates
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Responsive Workstation */}
      <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Patient Directory & Search */}
        <aside className="lg:col-span-4 xl:col-span-3 flex flex-col gap-3">
          <div className="bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Patient Directory</h2>
              {canRegisterPatient && (
                <button
                  type="button"
                  onClick={() => {
                    setDuplicateMatches([]);
                    setShowRegisterModal(true);
                  }}
                  className="min-h-[40px] px-3 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  New ID
                </button>
              )}
            </div>

            {/* Search by Name or DRI-UG ID */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, phone, or DRI-UG-..."
                className="w-full min-h-[44px] pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0B1F3A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0D9488]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Filter by Hospital"
                value={filterHospitalId}
                onChange={(e) => {
                  setFilterHospitalId(e.target.value);
                  setPage(1);
                }}
                className="min-h-[40px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900"
              >
                <option value="">All Hospitals</option>
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>{h.district}</option>
                ))}
              </select>
              <select
                aria-label="Filter by Risk Status"
                value={filterRiskTier}
                onChange={(e) => {
                  setFilterRiskTier(e.target.value);
                  setPage(1);
                }}
                className="min-h-[40px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900"
              >
                <option value="all">All Risk Tiers</option>
                <option value="Stable">Stable</option>
                <option value="Attention">Attention</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            {/* Directory List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              {loadingList ? (
                <div className="p-3 space-y-2.5">
                  {[0, 1, 2, 3].map((sk) => (
                    <div key={sk} className="animate-pulse space-y-1.5 py-1">
                      <div className="h-3.5 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
                      <div className="h-2.5 w-1/2 bg-slate-100 dark:bg-slate-800/60 rounded" />
                    </div>
                  ))}
                </div>
              ) : patients.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                  No accessible records matched your search or active hospital scope.
                </div>
              ) : (
                patients.map((p) => {
                  const isSelected = selectedId === p.id || record?.patient?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onMouseEnter={() => prefetchRecord(p.id)}
                      onClick={() => setSelectedId(p.id)}
                      className={`w-full text-left p-3 min-h-[56px] transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#0B1F3A] dark:bg-blue-600 text-white'
                          : 'bg-white dark:bg-[#0b1730] hover:bg-slate-50 dark:hover:bg-slate-900/70 text-[#0B1F3A] dark:text-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold truncate">{p.fullName}</span>
                        <span
                          className={`text-[11px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                            p.riskTier === 'Critical'
                              ? 'bg-red-600 text-white'
                              : p.riskTier === 'Attention'
                              ? 'bg-amber-500 text-white'
                              : isSelected
                              ? 'bg-[#0D9488] text-white'
                              : 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                          }`}
                        >
                          {p.riskTier}
                        </span>
                      </div>
                      <div className={`mt-1 text-xs font-mono tabular-nums ${isSelected ? 'text-teal-300' : 'text-[#0D9488] dark:text-cyan-400'}`}>
                        {p.doctorianId}
                      </div>
                      <div className={`mt-0.5 text-[11px] truncate ${isSelected ? 'text-slate-200' : 'text-slate-500 dark:text-slate-400'}`}>
                        {p.hospitalName} · {p.district}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 pt-1">
              <span className="tabular-nums">{totalPatients} matching record(s)</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="px-2 font-mono tabular-nums">{page}/{totalPages}</span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          {/* Encrypted Sync Status Box */}
          <div className="bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0B1F3A] dark:text-white">
                {typeof navigator !== 'undefined' && navigator.onLine ? (
                  <Wifi className="w-4 h-4 text-[#0D9488]" />
                ) : (
                  <WifiOff className="w-4 h-4 text-amber-600" />
                )}
                AES-256-GCM Offline Vault
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">{offlineQueue.length} queued</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Device ID: <span className="font-mono text-slate-700 dark:text-slate-300">{api.ehr.getDeviceId().slice(0, 16)}...</span>
            </p>
            {syncConflicts.length > 0 && (
              <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 font-medium">
                {syncConflicts.length} version conflict(s) require clinical review
              </div>
            )}
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={syncing}
              className="w-full min-h-[44px] rounded-lg bg-[#0B1F3A] dark:bg-slate-800 hover:bg-[#13325C] dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Synchronizing...' : 'Sync Encrypted Queue'}
            </button>
          </div>
        </aside>

        {/* Right Column: Detailed Patient Dossier */}
        <section className="lg:col-span-8 xl:col-span-9 space-y-4">
          {loadingRecord && !record ? (
            <div className="bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 animate-pulse">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-6 w-56 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-4 w-80 bg-slate-100 dark:bg-slate-800/70 rounded" />
                </div>
                <div className="h-16 w-56 bg-slate-100 dark:bg-slate-800/60 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {[0, 1, 2, 3].map((k) => (
                  <div key={k} className="h-16 rounded-lg bg-slate-100 dark:bg-slate-900" />
                ))}
              </div>
            </div>
          ) : recordError ? (
            <div className="bg-white dark:bg-[#0b1730] border border-red-200 dark:border-red-900 rounded-xl p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Lock className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">Cross-Hospital Access Restricted</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{recordError}</p>
                </div>
              </div>
              {canBreakGlass && selectedId && (
                <form onSubmit={handleGrantAccess} className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                    <ShieldAlert className="w-4 h-4 text-red-600" />
                    Emergency Break-Glass Override (Mandatory Audit &amp; Admin Alert)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={grantForm.reason}
                      onChange={(e) => setGrantForm((prev) => ({ ...prev, grantType: 'emergency_break_glass', hospitalId: activeHospitalId || prev.hospitalId, reason: e.target.value }))}
                      placeholder="Enter emergency clinical justification (min 8 chars)..."
                      className="min-h-[44px] px-3 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      onClick={() => setGrantForm((prev) => ({ ...prev, grantType: 'emergency_break_glass', hospitalId: activeHospitalId || prev.hospitalId }))}
                      className="min-h-[44px] px-4 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Trigger Break-Glass Emergency Access
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : !patient ? (
            <div className="bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a patient from the directory or register a permanent Doctorian ID to view clinical records.
            </div>
          ) : (
            <>
              {/* Patient Identity & Account Header Card */}
              <div className="bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] dark:text-white">{patient.fullName}</h2>
                      <RiskStatusBadge status={patient.riskTier} />
                      {isRefreshingRecord && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0D9488] dark:text-cyan-400">
                          <RefreshCw className="w-3 h-3 animate-spin" /> Syncing
                        </span>
                      )}
                      {record.fromOfflineVault && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium">
                          <CloudOff className="w-3.5 h-3.5" /> Offline Vault Cache
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                      <button
                        type="button"
                        onClick={() => handleCopyDri(patient.doctorianId)}
                        className="inline-flex items-center gap-1.5 font-mono font-bold text-[#0D9488] dark:text-cyan-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 px-2.5 py-1 rounded cursor-pointer"
                        title="Copy permanent Doctorian ID"
                      >
                        <span>{patient.doctorianId}</span>
                        <Copy className="w-3.5 h-3.5" />
                        {copiedId && <span className="text-[10px]">Copied</span>}
                      </button>
                      <span>{patient.age ? `${patient.age} yrs` : 'Age N/A'} · {patient.gender} · Blood {patient.bloodGroup}</span>
                      <span>Verification: <strong className="text-[#0B1F3A] dark:text-white">{patient.identityVerificationStatus}</strong></span>
                      <span className="font-mono tabular-nums">Record v{patient.version || 1}</span>
                    </div>
                  </div>

                  {/* Hospital Affiliation & Access Mode */}
                  <div className="bg-[#F8FAFC] dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-xs space-y-1 min-w-[240px]">
                    <div className="font-bold text-[#0B1F3A] dark:text-white flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#0D9488]" />
                      {record.hospital?.name || 'Mulago National Referral Hospital'}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">
                      Facility Code: <span className="font-mono">{record.hospital?.code || 'MULAGO-NRH'}</span> · {patient.district}
                    </div>
                    <div className="text-[#0D9488] dark:text-cyan-400 font-medium">
                      Access Mode: {String(record.access?.mode || 'home_hospital').replace(/_/g, ' ')}
                    </div>
                  </div>
                </div>

                {/* Linked Account & Safety Banner */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Account &amp; Contact</span>
                    <span className="font-semibold text-[#0B1F3A] dark:text-slate-100">
                      {record.account?.email || patient.email || 'Unlinked clinical dossier'} · {patient.phone || 'No phone'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Documented Allergies</span>
                    <span className="font-semibold text-red-700 dark:text-rose-400">{patient.allergiesSummary || 'None documented'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Chronic Conditions &amp; Follow-up</span>
                    <span className="font-semibold text-[#0B1F3A] dark:text-slate-100">
                      {patient.chronicConditionsSummary || 'None documented'}
                      {stats.nextFollowUpDate ? ` · Next visit ${stats.nextFollowUpDate}` : ''}
                    </span>
                  </div>
                </div>

                {/* Clinical Dossier Action Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 print:hidden">
                  <button
                    type="button"
                    onClick={() => setShowTranslatorPanel((v) => !v)}
                    className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      showTranslatorPanel
                        ? 'bg-[#0D9488] border-[#0D9488] text-white'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0D9488]'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5" />
                    <span>Translate Care Plan</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportFhir}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export FHIR R4</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Summary</span>
                  </button>
                  {canConsult && (
                    <button
                      type="button"
                      onClick={handleOpenEditProfile}
                      className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Profile</span>
                    </button>
                  )}
                </div>

                {/* 4 Clinical Statistics Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-[#F8FAFC] dark:bg-slate-900/60">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Active Prescriptions</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#0B1F3A] dark:text-white mt-0.5">{stats.activePrescriptions ?? 0}</div>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-[#F8FAFC] dark:bg-slate-900/60">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Consultations</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#0B1F3A] dark:text-white mt-0.5">{stats.consultationsCount ?? 0}</div>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-[#F8FAFC] dark:bg-slate-900/60">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Vital Signs Logs</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#0B1F3A] dark:text-white mt-0.5">{stats.vitalsCount ?? 0}</div>
                  </div>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-[#F8FAFC] dark:bg-slate-900/60">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Laboratory Results</div>
                    <div className="text-xl font-bold font-mono tabular-nums text-[#0D9488] dark:text-cyan-400 mt-0.5">{stats.labResultsCount ?? 0}</div>
                  </div>
                </div>

                {stats.nextFollowUpPlan && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-xs text-teal-950 dark:text-teal-200">
                    <CalendarClock className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Follow-Up Care Plan ({stats.nextFollowUpDate || 'Scheduled'}): </span>
                      <span>{stats.nextFollowUpPlan}</span>
                    </div>
                  </div>
                )}
              </div>

              {showTranslatorPanel && (
                <PatientCareTranslatorPanel
                  record={record}
                  onClose={() => setShowTranslatorPanel(false)}
                />
              )}

              {/* Section Navigation Tabs (Android-friendly horizontal scroll, 44px height) */}
              <nav aria-label="Patient record sections" className="flex overflow-x-auto gap-1.5 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-1.5">
                {[
                  { id: 'overview', label: 'History & Diagnoses', icon: History },
                  { id: 'consultations', label: 'Consultations', icon: Stethoscope },
                  { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
                  { id: 'vitals', label: 'Vital Signs', icon: Activity },
                  { id: 'labs', label: 'Laboratory', icon: FlaskConical },
                  { id: 'permissions', label: 'Consent & Audit', icon: ShieldCheck },
                  { id: 'offline_sync', label: `Offline Sync (${offlineQueue.length + syncConflicts.length})`, icon: RefreshCw }
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeSection === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveSection(tab.id as RecordSection)}
                      className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-2 shrink-0 whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0B1F3A] dark:bg-blue-600 text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${active ? 'text-[#14B8A6] dark:text-cyan-200' : 'text-slate-500 dark:text-slate-400'}`} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* SECTION 1: CHRONOLOGICAL HISTORY, DIAGNOSES, ALLERGIES & DOCUMENTS */}
              {activeSection === 'overview' && (
                <div className="space-y-4">
                  <VitalSignsTrendStrip vitalSigns={record.vitalSigns || []} />
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    <div className="xl:col-span-7 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Chronological Clinical Timeline</h3>
                        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {filteredTimeline.length} event{filteredTimeline.length !== 1 ? 's' : ''}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[180px]">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={timelineQuery}
                            onChange={(e) => setTimelineQuery(e.target.value)}
                            placeholder="Filter timeline events..."
                            className="w-full min-h-[36px] pl-8 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                        <select
                          aria-label="Filter timeline category"
                          value={timelineKindFilter}
                          onChange={(e) => setTimelineKindFilter(e.target.value)}
                          className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-200"
                        >
                          <option value="all">All Types</option>
                          <option value="consultation">Consultations</option>
                          <option value="vitals">Vitals</option>
                          <option value="prescription">Prescriptions</option>
                          <option value="lab">Labs</option>
                        </select>
                      </div>

                      {filteredTimeline.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400 py-4">No clinical events matched your filter.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {filteredTimeline.map((item: any) => (
                            <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                              <div>
                                <div className="text-xs font-bold text-[#0B1F3A] dark:text-white">{item.title}</div>
                                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{item.summary}</div>
                                <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                                  Recorded by {item.actor} · <span className="font-mono tabular-nums">{String(item.timestamp || '').slice(0, 16).replace('T', ' ')}</span>
                                </div>
                              </div>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                                  item.severity === 'critical'
                                    ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-rose-300 border border-red-200 dark:border-red-800'
                                    : item.severity === 'warning'
                                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {item.kind}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="xl:col-span-5 space-y-4">
                      <div className="bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                        <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Active Diagnoses &amp; Allergies</h3>
                        <div className="space-y-2 text-xs">
                          {(record.diagnoses || []).map((d: any) => (
                            <div key={d.id} className="p-2.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                              <div className="font-bold text-[#0B1F3A] dark:text-white">
                                {d.icd11_code ? `[${d.icd11_code}] ` : ''}{d.title}
                              </div>
                              <div className="text-slate-500 dark:text-slate-400 mt-0.5">Status: {d.clinical_status} · Severity: {d.severity}</div>
                            </div>
                          ))}
                          {(record.allergies || []).map((a: any) => (
                            <div key={a.id} className="p-2.5 rounded-lg bg-red-50 dark:bg-rose-950/35 border border-red-200 dark:border-rose-800">
                              <div className="font-bold text-red-800 dark:text-rose-300">Allergy: {a.allergen}</div>
                              <div className="text-red-700 dark:text-rose-200 mt-0.5">{a.reaction} ({a.severity})</div>
                            </div>
                          ))}
                          {(record.documents || []).map((doc: any) => (
                            <div key={doc.id} className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/35 border border-teal-200 dark:border-teal-800">
                              <div className="font-bold text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5" /> {doc.title}
                              </div>
                              <div className="text-[11px] font-mono text-teal-700 dark:text-teal-400 mt-0.5">
                                {doc.encryption_alg} · SHA256 {String(doc.checksum_sha256 || '').slice(0, 12)}
                              </div>
                            </div>
                          ))}
                        </div>

                        {canConsult && (
                          <form onSubmit={handleSubmitDxAllergyDoc} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                            <div className="text-xs font-bold text-[#0B1F3A] dark:text-white">Add Diagnosis, Allergy or Document</div>
                            <select
                              value={dxAllergyForm.kind}
                              onChange={(e) => setDxAllergyForm((p) => ({ ...p, kind: e.target.value as any }))}
                              className="w-full min-h-[40px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            >
                              <option value="diagnosis">Diagnosis (ICD-11)</option>
                              <option value="allergy">Allergy Alert</option>
                              <option value="document">Encrypted Medical Document</option>
                            </select>
                            <input
                              required
                              value={dxAllergyForm.title}
                              onChange={(e) => setDxAllergyForm((p) => ({ ...p, title: e.target.value }))}
                              placeholder={dxAllergyForm.kind === 'allergy' ? 'Allergen (e.g. Penicillin)' : 'Title'}
                              className="w-full min-h-[40px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                            />
                            {dxAllergyForm.kind === 'diagnosis' && (
                              <input
                                value={dxAllergyForm.icd11Code}
                                onChange={(e) => setDxAllergyForm((p) => ({ ...p, icd11Code: e.target.value }))}
                                placeholder="ICD-11 code (optional, e.g. 1F40)"
                                className="w-full min-h-[40px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                              />
                            )}
                            <textarea
                              rows={2}
                              value={dxAllergyForm.notes}
                              onChange={(e) => setDxAllergyForm((p) => ({ ...p, notes: e.target.value }))}
                              placeholder="Clinical notes / reaction / document text"
                              className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                            />
                            <button
                              type="submit"
                              className="w-full min-h-[44px] rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
                            >
                              Save Entry
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 2: CONSULTATIONS */}
              {activeSection === 'consultations' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <div className="xl:col-span-7 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Consultation History (SOAP)</h3>
                    {(record.consultations || []).length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">No consultations recorded yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {record.consultations.map((c: any) => (
                          <div key={c.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 bg-[#F8FAFC] dark:bg-slate-900/70 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#0B1F3A] dark:text-white">{c.clinician_name} · {c.specialty}</span>
                              <span className="font-mono text-slate-500 dark:text-slate-400">{String(c.created_at || '').slice(0, 16)}</span>
                            </div>
                            {c.subjective && <p><strong>S:</strong> {c.subjective}</p>}
                            {c.objective && <p><strong>O:</strong> {c.objective}</p>}
                            {c.assessment && <p><strong>A:</strong> {c.assessment}</p>}
                            {c.plan && <p><strong>P:</strong> {c.plan}</p>}
                            {c.follow_up_date && (
                              <div className="text-[#0D9488] dark:text-teal-400 font-semibold">
                                Follow-Up: {c.follow_up_date} {c.follow_up_instructions ? `— ${c.follow_up_instructions}` : ''}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {canConsult && (
                    <form onSubmit={(e) => handleAddConsultation(e, false)} className="xl:col-span-5 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                      <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Record Clinical Consultation</h3>
                      <input
                        value={consultForm.specialty}
                        onChange={(e) => setConsultForm((p) => ({ ...p, specialty: e.target.value }))}
                        placeholder="Specialty / Department"
                        className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <textarea
                        rows={2}
                        required
                        value={consultForm.subjective}
                        onChange={(e) => setConsultForm((p) => ({ ...p, subjective: e.target.value }))}
                        placeholder="Subjective (Chief complaint & history)"
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <textarea
                        rows={2}
                        value={consultForm.objective}
                        onChange={(e) => setConsultForm((p) => ({ ...p, objective: e.target.value }))}
                        placeholder="Objective (Physical exam findings)"
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <textarea
                        rows={2}
                        required
                        value={consultForm.assessment}
                        onChange={(e) => setConsultForm((p) => ({ ...p, assessment: e.target.value }))}
                        placeholder="Assessment & clinical impression"
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <textarea
                        rows={2}
                        required
                        value={consultForm.plan}
                        onChange={(e) => setConsultForm((p) => ({ ...p, plan: e.target.value }))}
                        placeholder="Treatment & follow-up plan"
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          value={consultForm.followUpDate}
                          onChange={(e) => setConsultForm((p) => ({ ...p, followUpDate: e.target.value }))}
                          className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          value={consultForm.followUpInstructions}
                          onChange={(e) => setConsultForm((p) => ({ ...p, followUpInstructions: e.target.value }))}
                          placeholder="Follow-up note"
                          className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="submit" className="min-h-[44px] rounded-lg bg-[#0B1F3A] dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                          Save Consultation
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleAddConsultation(e, true)}
                          className="min-h-[44px] rounded-lg border border-[#0D9488] text-[#0D9488] dark:text-teal-400 text-xs font-semibold cursor-pointer"
                        >
                          Queue Offline
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* SECTION 3: PRESCRIPTIONS & MAR */}
              {activeSection === 'prescriptions' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <div className="xl:col-span-7 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Prescriptions &amp; Medication Administration</h3>
                    {(record.prescriptions || []).length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">No prescriptions found.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {record.prescriptions.map((rx: any) => (
                          <div key={rx.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-[#F8FAFC] dark:bg-slate-900/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="text-xs space-y-0.5">
                              <div className="font-bold text-[#0B1F3A] dark:text-white text-sm">
                                {rx.medication_name} · <span className="font-mono text-[#0D9488] dark:text-teal-400">{rx.dosage}</span>
                              </div>
                              <div className="text-slate-600 dark:text-slate-300">
                                {rx.frequency} · {rx.route} · {rx.duration} · Prescriber: {rx.prescriber_name}
                              </div>
                              {rx.instructions && <div className="text-slate-500 dark:text-slate-400">{rx.instructions}</div>}
                            </div>
                            {canAdministerMed && (
                              <button
                                type="button"
                                onClick={() => handleLogDose(rx)}
                                className="min-h-[40px] px-3 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                              >
                                <Syringe className="w-3.5 h-3.5" />
                                Log Dose
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {canPrescribe && (
                    <form onSubmit={handleAddPrescription} className="xl:col-span-5 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                      <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Issue New Prescription</h3>
                      <input
                        required
                        value={rxForm.medicationName}
                        onChange={(e) => setRxForm((p) => ({ ...p, medicationName: e.target.value }))}
                        placeholder="Medication name (e.g. Artemether-Lumefantrine)"
                        className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          required
                          value={rxForm.dosage}
                          onChange={(e) => setRxForm((p) => ({ ...p, dosage: e.target.value }))}
                          placeholder="Dosage (e.g. 500mg)"
                          className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          required
                          value={rxForm.frequency}
                          onChange={(e) => setRxForm((p) => ({ ...p, frequency: e.target.value }))}
                          placeholder="Frequency"
                          className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={rxForm.route}
                          onChange={(e) => setRxForm((p) => ({ ...p, route: e.target.value }))}
                          placeholder="Route"
                          className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          required
                          value={rxForm.duration}
                          onChange={(e) => setRxForm((p) => ({ ...p, duration: e.target.value }))}
                          placeholder="Duration"
                          className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          type="number"
                          value={rxForm.quantity}
                          onChange={(e) => setRxForm((p) => ({ ...p, quantity: e.target.value }))}
                          placeholder="Qty"
                          className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={rxForm.instructions}
                        onChange={(e) => setRxForm((p) => ({ ...p, instructions: e.target.value }))}
                        placeholder="Clinical administration instructions"
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <button type="submit" className="w-full min-h-[44px] rounded-lg bg-[#0B1F3A] dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                        Authorize &amp; Save Prescription
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* SECTION 4: VITAL SIGNS */}
              {activeSection === 'vitals' && (
                <div className="space-y-4">
                  <VitalSignsTrendStrip vitalSigns={record.vitalSigns || []} />
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    <div className="xl:col-span-7 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 overflow-x-auto">
                      <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Vital Signs Telemetry</h3>
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#F8FAFC] dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="p-2.5">BP (mmHg)</th>
                            <th className="p-2.5">HR</th>
                            <th className="p-2.5">SpO2</th>
                            <th className="p-2.5">Temp</th>
                            <th className="p-2.5">Status</th>
                            <th className="p-2.5">Recorded</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                          {(record.vitalSigns || []).map((v: any) => (
                            <tr key={v.id}>
                              <td className="p-2.5 font-bold text-[#0B1F3A] dark:text-white">{v.systolic_bp}/{v.diastolic_bp}</td>
                              <td className="p-2.5">{v.heart_rate} bpm</td>
                              <td className="p-2.5">{v.spo2}%</td>
                              <td className="p-2.5">{v.temperature}°C</td>
                              <td className="p-2.5 font-sans"><RiskStatusBadge status={v.status_flag} /></td>
                              <td className="p-2.5 text-slate-500 dark:text-slate-400">{String(v.recorded_at || '').slice(0, 16)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <form onSubmit={(e) => handleAddVitals(e, false)} className="xl:col-span-5 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                      <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Record Vital Observations</h3>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <label className="space-y-1">
                          <span className="text-slate-600 dark:text-slate-300">Systolic BP</span>
                          <input type="number" required value={vitalsForm.systolicBp} onChange={(e) => setVitalsForm((p) => ({ ...p, systolicBp: e.target.value }))} className="w-full min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-600 dark:text-slate-300">Diastolic BP</span>
                          <input type="number" required value={vitalsForm.diastolicBp} onChange={(e) => setVitalsForm((p) => ({ ...p, diastolicBp: e.target.value }))} className="w-full min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-600 dark:text-slate-300">Heart Rate (bpm)</span>
                          <input type="number" required value={vitalsForm.heartRate} onChange={(e) => setVitalsForm((p) => ({ ...p, heartRate: e.target.value }))} className="w-full min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-600 dark:text-slate-300">SpO2 (%)</span>
                          <input type="number" required value={vitalsForm.spo2} onChange={(e) => setVitalsForm((p) => ({ ...p, spo2: e.target.value }))} className="w-full min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-600 dark:text-slate-300">Temperature (°C)</span>
                          <input type="number" step="0.1" required value={vitalsForm.temperature} onChange={(e) => setVitalsForm((p) => ({ ...p, temperature: e.target.value }))} className="w-full min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-slate-600 dark:text-slate-300">Resp Rate</span>
                          <input type="number" value={vitalsForm.respiratoryRate} onChange={(e) => setVitalsForm((p) => ({ ...p, respiratoryRate: e.target.value }))} className="w-full min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white" />
                        </label>
                      </div>
                      <input
                        value={vitalsForm.notes}
                        onChange={(e) => setVitalsForm((p) => ({ ...p, notes: e.target.value }))}
                        placeholder="Clinical observation notes"
                        className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button type="submit" className="min-h-[44px] rounded-lg bg-[#0B1F3A] dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                          Save Vitals
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleAddVitals(e, true)}
                          className="min-h-[44px] rounded-lg border border-[#0D9488] text-[#0D9488] dark:text-cyan-400 text-xs font-semibold cursor-pointer"
                        >
                          Queue Offline
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* SECTION 5: LABORATORY */}
              {activeSection === 'labs' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <div className="xl:col-span-7 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Laboratory Orders &amp; Results</h3>
                    {(record.labResults || []).map((lb: any) => (
                      <div key={lb.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-[#F8FAFC] dark:bg-slate-900/70 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-bold text-[#0B1F3A] dark:text-white">{lb.test_name} ({lb.category})</div>
                          <div className="font-mono mt-0.5 text-[#0D9488] dark:text-teal-400">
                            Result: {lb.result_value} {lb.unit} · Ref: {lb.reference_range}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 mt-0.5">By {lb.performed_by} · {String(lb.reported_at || '').slice(0, 16)}</div>
                        </div>
                        <RiskStatusBadge status={lb.interpretation === 'Normal' ? 'Stable' : lb.interpretation} />
                      </div>
                    ))}
                    {(record.labOrders || []).map((ord: any) => (
                      <div key={ord.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 text-xs flex items-center justify-between">
                        <div>
                          <span className="font-bold text-[#0B1F3A] dark:text-white">Order: {ord.test_name}</span>
                          <span className="text-slate-500 dark:text-slate-400 ml-2">({ord.priority}) · Ordered by {ord.ordered_by_name}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium">{ord.status}</span>
                      </div>
                    ))}
                  </div>

                  {canOrderOrPostLab && (
                    <form onSubmit={handleSubmitLab} className="xl:col-span-5 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                      <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Lab Order / Result Entry</h3>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setLabForm((p) => ({ ...p, mode: 'result' }))}
                          className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer ${labForm.mode === 'result' ? 'bg-[#0B1F3A] dark:bg-blue-600 text-white' : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}
                        >
                          Publish Result
                        </button>
                        <button
                          type="button"
                          onClick={() => setLabForm((p) => ({ ...p, mode: 'order' }))}
                          className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer ${labForm.mode === 'order' ? 'bg-[#0B1F3A] dark:bg-blue-600 text-white' : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}
                        >
                          Create Order
                        </button>
                      </div>
                      <input
                        required
                        value={labForm.testName}
                        onChange={(e) => setLabForm((p) => ({ ...p, testName: e.target.value }))}
                        placeholder="Test name (e.g. Complete Blood Count)"
                        className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <input
                        value={labForm.category}
                        onChange={(e) => setLabForm((p) => ({ ...p, category: e.target.value }))}
                        placeholder="Category"
                        className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      {labForm.mode === 'result' && (
                        <>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              required
                              value={labForm.resultValue}
                              onChange={(e) => setLabForm((p) => ({ ...p, resultValue: e.target.value }))}
                              placeholder="Result value"
                              className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                            />
                            <input
                              value={labForm.unit}
                              onChange={(e) => setLabForm((p) => ({ ...p, unit: e.target.value }))}
                              placeholder="Unit (e.g. g/dL)"
                              className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={labForm.referenceRange}
                              onChange={(e) => setLabForm((p) => ({ ...p, referenceRange: e.target.value }))}
                              placeholder="Reference range"
                              className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                            />
                            <select
                              value={labForm.interpretation}
                              onChange={(e) => setLabForm((p) => ({ ...p, interpretation: e.target.value }))}
                              className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                            >
                              <option value="Normal">Normal</option>
                              <option value="Attention">Attention</option>
                              <option value="Critical">Critical</option>
                            </select>
                          </div>
                        </>
                      )}
                      <button type="submit" className="w-full min-h-[44px] rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold cursor-pointer">
                        {labForm.mode === 'order' ? 'Submit Lab Order' : 'Publish Lab Result'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* SECTION 6: MULTI-HOSPITAL CONSENT, BREAK-GLASS & IMMUTABLE AUDIT */}
              {activeSection === 'permissions' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <div className="xl:col-span-6 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
                    <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Cross-Hospital Access Grants &amp; Consent</h3>
                    <div className="space-y-2">
                      {(record.accessGrants || []).length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">No external hospital access grants active. Home hospital isolation enforced.</p>
                      ) : (
                        record.accessGrants.map((g: any) => (
                          <div key={g.id} className="border border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-[#F8FAFC] dark:bg-slate-900/70 flex items-start justify-between gap-2 text-xs">
                            <div>
                              <div className="font-bold text-[#0B1F3A] dark:text-white">
                                {g.hospital_name || g.hospital_id} · {g.grant_type}
                              </div>
                              <div className="text-slate-600 dark:text-slate-300 mt-0.5">{g.reason}</div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                                Expires: {g.expires_at ? String(g.expires_at).slice(0, 16) : 'Indefinite'} {g.revoked_at ? '· REVOKED' : ''}
                              </div>
                            </div>
                            {!g.revoked_at && (
                              <button
                                type="button"
                                onClick={() => handleRevokeGrant(g.id)}
                                className="min-h-[36px] px-2.5 rounded border border-red-200 dark:border-rose-800 text-red-700 dark:text-rose-300 hover:bg-red-50 dark:hover:bg-rose-950/40 text-xs font-semibold cursor-pointer"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    <form onSubmit={handleGrantAccess} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                      <div className="text-xs font-bold text-[#0B1F3A] dark:text-white">Authorize Cross-Hospital Sharing / Break-Glass</div>
                      <select
                        value={grantForm.hospitalId}
                        onChange={(e) => setGrantForm((p) => ({ ...p, hospitalId: e.target.value }))}
                        className="w-full min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                      >
                        {hospitals.map((h) => (
                          <option key={h.id} value={h.id}>{h.name} ({h.district})</option>
                        ))}
                      </select>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={grantForm.grantType}
                          onChange={(e) => setGrantForm((p) => ({ ...p, grantType: e.target.value as any }))}
                          className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        >
                          <option value="explicit_consent">Explicit Patient Consent</option>
                          <option value="referral">Inter-Hospital Referral</option>
                          {canBreakGlass && <option value="emergency_break_glass">Emergency Break-Glass</option>}
                        </select>
                        <input
                          type="number"
                          value={grantForm.expiresInHours}
                          onChange={(e) => setGrantForm((p) => ({ ...p, expiresInHours: e.target.value }))}
                          placeholder="Hours (e.g. 72)"
                          className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CLINICAL_SCOPES.map((sc) => {
                          const checked = grantForm.scopes.includes(sc.id);
                          return (
                            <label key={sc.id} className="inline-flex items-center gap-1 text-[11px] bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 px-2 py-1 rounded cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setGrantForm((p) => ({
                                    ...p,
                                    scopes: e.target.checked ? [...p.scopes, sc.id] : p.scopes.filter((x) => x !== sc.id)
                                  }))
                                }
                              />
                              <span>{sc.label}</span>
                            </label>
                          );
                        })}
                      </div>
                      <input
                        required
                        value={grantForm.reason}
                        onChange={(e) => setGrantForm((p) => ({ ...p, reason: e.target.value }))}
                        placeholder="Consent or emergency justification..."
                        className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        className={`w-full min-h-[44px] rounded-lg text-white text-xs font-semibold cursor-pointer ${
                          grantForm.grantType === 'emergency_break_glass' ? 'bg-red-700 hover:bg-red-800' : 'bg-[#0B1F3A] dark:bg-blue-600 hover:bg-[#13325C] dark:hover:bg-blue-500'
                        }`}
                      >
                        {grantForm.grantType === 'emergency_break_glass' ? 'Log Emergency Break-Glass Override' : 'Issue Hospital Access Grant'}
                      </button>
                    </form>
                  </div>

                  <div className="xl:col-span-6 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Tamper-Evident Immutable Audit Log</h3>
                    <div className="space-y-2 max-h-[480px] overflow-y-auto">
                      {auditLogs.map((a) => (
                        <div key={a.id} className={`p-2.5 rounded-lg border text-xs ${a.break_glass ? 'bg-red-50 dark:bg-rose-950/35 border-red-200 dark:border-rose-800' : 'bg-[#F8FAFC] dark:bg-slate-900/70 border-slate-200 dark:border-slate-800'}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#0B1F3A] dark:text-white">{a.action}</span>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{String(a.created_at || '').slice(0, 19)}</span>
                          </div>
                          <div className="text-slate-600 dark:text-slate-300 mt-0.5">{a.details}</div>
                          <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-1">
                            {a.actor_email} ({a.actor_role}) · Hash {String(a.entry_hash || '').slice(0, 14)}...
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 7: ENCRYPTED OFFLINE SYNC & CONFLICT RESOLUTION */}
              {activeSection === 'offline_sync' && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <div className="xl:col-span-6 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Encrypted Offline Outbox ({offlineQueue.length})</h3>
                      <button
                        type="button"
                        onClick={handleQueueConflictDemo}
                        className="min-h-[38px] px-3 rounded-lg border border-[#0D9488] text-[#0D9488] dark:text-teal-400 text-xs font-semibold cursor-pointer"
                      >
                        Queue Encrypted Sample
                      </button>
                    </div>
                    {offlineQueue.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">All clinical updates are synchronized with the central EHR cluster.</p>
                    ) : (
                      <div className="space-y-2">
                        {offlineQueue.map((item) => (
                          <div key={item.id} className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-[#0B1F3A] dark:text-white">{item.entityType} · {item.operation}</span>
                              <span className="font-mono text-[11px] text-[#0D9488] dark:text-teal-400">base v{item.baseVersion}</span>
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                              UUID: {item.id.slice(0, 16)} · Idem: {item.idempotencyKey.slice(0, 14)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleSyncNow}
                      disabled={syncing || offlineQueue.length === 0}
                      className="w-full min-h-[44px] rounded-lg bg-[#0B1F3A] dark:bg-blue-600 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                    >
                      {syncing ? 'Synchronizing Batch...' : 'Flush Encrypted Sync Queue to Server'}
                    </button>
                  </div>

                  <div className="xl:col-span-6 bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">Non-Destructive Conflict Resolution</h3>
                    {[...(record.syncConflicts || []), ...syncConflicts].length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">No version conflicts detected. Historical clinical records remain intact.</p>
                    ) : (
                      <div className="space-y-3">
                        {[...(record.syncConflicts || []), ...syncConflicts].map((c: any) => {
                          const cid = c.id || c.conflictId;
                          return (
                            <div key={cid} className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-xs space-y-2">
                              <div className="font-bold text-amber-950 dark:text-amber-200">
                                {c.entity_type || c.entityType} Version Mismatch (Client v{c.base_version ?? c.baseVersion} vs Server v{c.server_version ?? c.serverVersion})
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleResolveConflict(cid, 'merged_as_addendum')}
                                  className="min-h-[38px] px-3 rounded bg-[#0D9488] text-white font-semibold cursor-pointer"
                                >
                                  Merge as Clinical Addendum
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResolveConflict(cid, 'kept_server')}
                                  className="min-h-[38px] px-3 rounded bg-[#0B1F3A] dark:bg-blue-600 text-white font-semibold cursor-pointer"
                                >
                                  Keep Server Record
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResolveConflict(cid, 'accepted_client')}
                                  className="min-h-[38px] px-3 rounded border border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-800 text-[#0B1F3A] dark:text-white font-semibold cursor-pointer"
                                >
                                  Apply Client Update
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Edit Patient Demographics Modal */}
      {showEditProfileModal && patient && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-700 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">Edit Patient Profile &amp; Safety Flags</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{patient.doctorianId}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditProfileModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                required
                value={editProfileForm.fullName}
                onChange={(e) => setEditProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Full Name *"
                className="sm:col-span-2 min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                type="number"
                value={editProfileForm.age}
                onChange={(e) => setEditProfileForm((p) => ({ ...p, age: e.target.value }))}
                placeholder="Age"
                className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white"
              />
              <select
                value={editProfileForm.gender}
                onChange={(e) => setEditProfileForm((p) => ({ ...p, gender: e.target.value }))}
                className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
              <input
                value={editProfileForm.district}
                onChange={(e) => setEditProfileForm((p) => ({ ...p, district: e.target.value }))}
                placeholder="District"
                className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                value={editProfileForm.phone}
                onChange={(e) => setEditProfileForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="Phone"
                className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                value={editProfileForm.email}
                onChange={(e) => setEditProfileForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Email address"
                className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <select
                value={editProfileForm.bloodGroup}
                onChange={(e) => setEditProfileForm((p) => ({ ...p, bloodGroup: e.target.value }))}
                className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Unknown'].map((bg) => (
                  <option key={bg} value={bg}>Blood {bg}</option>
                ))}
              </select>
              <input
                value={editProfileForm.allergiesSummary}
                onChange={(e) => setEditProfileForm((p) => ({ ...p, allergiesSummary: e.target.value }))}
                placeholder="Known Allergies"
                className="sm:col-span-2 min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                value={editProfileForm.chronicConditionsSummary}
                onChange={(e) => setEditProfileForm((p) => ({ ...p, chronicConditionsSummary: e.target.value }))}
                placeholder="Chronic Conditions"
                className="sm:col-span-2 min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowEditProfileModal(false)}
                className="min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="min-h-[44px] px-5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Register Permanent Doctorian Patient Identity Modal */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0b1730] border border-slate-200 dark:border-slate-700 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">Register Permanent Doctorian ID</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Generates immutable DRI-UG-XXXXXXX portable across Ugandan hospitals</p>
              </div>
              <button type="button" onClick={() => setShowRegisterModal(false)} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {duplicateMatches.length > 0 && (
              <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 space-y-2 text-xs">
                <div className="font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                  Duplicate Identity Guard: Matching patient found!
                </div>
                {duplicateMatches.map((m) => (
                  <div key={m.patient.id} className="p-2.5 bg-white dark:bg-slate-900 rounded border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#0B1F3A] dark:text-white">{m.patient.fullName} ({m.patient.doctorianId})</div>
                      <div className="text-slate-500 dark:text-slate-400">{m.reasons.join(' · ')} · Confidence {Math.round(m.score * 100)}%</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUseExistingIdentity(m.patient.id)}
                      className="min-h-[36px] px-2.5 rounded bg-[#0D9488] text-white font-semibold shrink-0 cursor-pointer"
                    >
                      Use Existing
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => handleRegisterIdentity(true)}
                  className="w-full min-h-[40px] rounded border border-amber-700 text-amber-900 dark:text-amber-200 font-semibold cursor-pointer"
                >
                  Confirm Distinct Patient &amp; Create Separate ID
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                required
                value={regForm.fullName}
                onChange={(e) => setRegForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Full Name *"
                className="sm:col-span-2 min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                type="number"
                value={regForm.age}
                onChange={(e) => setRegForm((p) => ({ ...p, age: e.target.value }))}
                placeholder="Age"
                className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white"
              />
              <select
                value={regForm.gender}
                onChange={(e) => setRegForm((p) => ({ ...p, gender: e.target.value }))}
                className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
              <input
                value={regForm.district}
                onChange={(e) => setRegForm((p) => ({ ...p, district: e.target.value }))}
                placeholder="District (e.g. Kampala)"
                className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                value={regForm.phone}
                onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="Phone (+256 7XX...)"
                className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                value={regForm.email}
                onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Email address"
                className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                value={regForm.nationalId}
                onChange={(e) => setRegForm((p) => ({ ...p, nationalId: e.target.value }))}
                placeholder="Uganda NIN (AES-256 encrypted)"
                className="min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white"
              />
              <select
                value={regForm.bloodGroup}
                onChange={(e) => setRegForm((p) => ({ ...p, bloodGroup: e.target.value }))}
                className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Unknown'].map((bg) => (
                  <option key={bg} value={bg}>Blood {bg}</option>
                ))}
              </select>
              <select
                value={regForm.homeHospitalId}
                onChange={(e) => setRegForm((p) => ({ ...p, homeHospitalId: e.target.value }))}
                className="min-h-[42px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                {hospitals.map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
              <input
                value={regForm.allergiesSummary}
                onChange={(e) => setRegForm((p) => ({ ...p, allergiesSummary: e.target.value }))}
                placeholder="Known Allergies"
                className="sm:col-span-2 min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
              <input
                value={regForm.chronicConditionsSummary}
                onChange={(e) => setRegForm((p) => ({ ...p, chronicConditionsSummary: e.target.value }))}
                placeholder="Chronic Conditions"
                className="sm:col-span-2 min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowRegisterModal(false)} className="min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleRegisterIdentity(false)}
                className="min-h-[44px] px-5 rounded-lg bg-[#0B1F3A] dark:bg-blue-600 hover:bg-[#13325C] text-white text-xs font-semibold cursor-pointer"
              >
                Verify &amp; Assign DRI-UG ID
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
