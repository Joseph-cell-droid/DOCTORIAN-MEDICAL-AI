import React, { useState, useEffect, useCallback } from 'react';
import {
  Server,
  Download,
  ShieldCheck,
  RefreshCw,
  Trash2,
  Check,
  AlertTriangle,
  Globe,
  Play,
  FileCheck,
  Wifi,
  Smartphone,
  Monitor,
  Lock
} from 'lucide-react';
import { api } from '../api';
import {
  runClinicalSafeTranslation,
  type ClinicalTranslationSafetyResult
} from '../utils/marianMT';

interface HospitalAiModelManagerProps {
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  compact?: boolean;
}

type ManagerTab = 'packages' | 'languages' | 'safety_test' | 'audit_queue';

type ModelManagerState = Awaited<ReturnType<typeof api.admin.aiModelManager.getState>>;

const SAMPLE_CLINICAL_PROMPTS = [
  {
    label: 'Malaria Prescription',
    text: 'Give Artemether-Lumefantrine 80/480 mg twice daily for 3 days with meals. Seek emergency care if fever reaches 39.0°C.'
  },
  {
    label: 'Pediatric Antibiotic',
    text: 'Amoxicillin 250 mg PO q8h for 5 days. Monitor respiratory rate and return immediately for dyspnea.'
  },
  {
    label: 'Maternal Care Alert',
    text: 'Administer Oxytocin 10 IU IM immediately if blood pressure is above 140/90 mmHg and alert the senior doctor.'
  }
];

export const HospitalAiModelManager: React.FC<HospitalAiModelManagerProps> = ({
  onShowToast,
  compact = false
}) => {
  const [activeTab, setActiveTab] = useState<ManagerTab>('packages');
  const [state, setState] = useState<ModelManagerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Clinical Safety Translator State
  const [sourceText, setSourceText] = useState(SAMPLE_CLINICAL_PROMPTS[0].text);
  const [targetLanguage, setTargetLanguage] = useState('Luganda');
  const [translating, setTranslating] = useState(false);
  const [safetyResult, setSafetyResult] = useState<ClinicalTranslationSafetyResult | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await api.admin.aiModelManager.getState();
      setState(data);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load Hospital AI Model Manager.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handlePackageAction = async (
    pkgId: string,
    action: 'download' | 'verify_checksum' | 'enable' | 'disable' | 'update' | 'remove'
  ) => {
    setBusyKey(`${pkgId}:${action}`);
    try {
      await api.admin.aiModelManager.packageAction(pkgId, action);
      onShowToast?.(`Package ${action.replace('_', ' ')} completed.`, 'success');
      await loadState();
    } catch (err: any) {
      onShowToast?.(err?.message || 'Action blocked by policy.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleLanguagePolicyUpdate = async (
    languageCode: string,
    updates: {
      enabled?: boolean;
      primaryPackageId?: string;
      clinicalApprovalStatus?: 'approved' | 'clinician_review_required' | 'evaluation_only';
    }
  ) => {
    setBusyKey(`lang:${languageCode}`);
    try {
      await api.admin.aiModelManager.updateLanguagePolicy(languageCode, updates);
      onShowToast?.(`Policy updated for ${languageCode}.`, 'success');
      await loadState();
    } catch (err: any) {
      onShowToast?.(err?.message || 'Unable to update language policy.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRunSafetyTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceText.trim()) return;
    setTranslating(true);
    try {
      const policy = state?.languages.find((l) => l.languageCode === targetLanguage);
      const forcedEngine =
        policy?.primaryPackageId === 'afrislm-4b-int4'
          ? 'afrislm'
          : policy?.primaryPackageId === 'sunflower-gemma4-e2b'
          ? 'sunflower_gemma4'
          : 'hybrid';

      const res = await runClinicalSafeTranslation(sourceText, targetLanguage, forcedEngine);
      setSafetyResult(res);

      await api.admin.aiModelManager.logTranslation({
        language: targetLanguage,
        packageId: res.packageId,
        packageVersion: res.packageVersion,
        sourceExcerpt: sourceText,
        translatedExcerpt: res.translatedText,
        preservedTokens: res.preservedTokens,
        safetyStatus: res.safetyStatus,
        flaggedReason: res.flaggedReason
      });
      await loadState();
    } catch (err: any) {
      onShowToast?.(err?.message || 'Clinical translation failed.', 'error');
    } finally {
      setTranslating(false);
    }
  };

  const handleReviewDecision = async (
    id: string,
    decision: 'clinician_approved' | 'blocked_dosage_mismatch'
  ) => {
    setBusyKey(`review:${id}`);
    try {
      await api.admin.aiModelManager.reviewTranslation(id, decision);
      onShowToast?.(
        decision === 'clinician_approved'
          ? 'Translation signed off by clinician.'
          : 'Translation flagged for dosage/terminology review.',
        'info'
      );
      await loadState();
    } catch (err: any) {
      onShowToast?.(err?.message || 'Review submission failed.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  if (loading && !state) {
    return (
      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="h-5 w-64 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-24 w-full rounded bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
        <div className="h-40 w-full rounded bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
      </div>
    );
  }

  if (errorMsg && !state) {
    return (
      <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{errorMsg}</p>
        <button
          type="button"
          onClick={() => void loadState()}
          className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-xs font-medium cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const installedCount = state?.packages.filter((p) => p.status === 'installed').length ?? 0;
  const enabledLanguagesCount = state?.languages.filter((l) => l.enabled).length ?? 0;
  const pendingReviewCount =
    state?.auditLogs.filter((a) => a.safetyStatus === 'flagged_for_review').length ?? 0;

  return (
    <div className={`space-y-6 text-slate-900 dark:text-slate-100 ${compact ? '' : 'max-w-6xl mx-auto'}`}>
      {/* Header & Deployment Topology Summary */}
      <section className="p-5 sm:p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              Doctorian AI Model Manager
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Hospital-managed modular offline translation packs under 4.0 GB per package · Local AI Server + Android &amp; Windows LAN delivery
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadState()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh Status</span>
            </button>
          </div>
        </div>

        {/* Clean 4-column Architectural KPI Strip (Single elevation, unboxed tabular metrics) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Server size={13} />
              <span>Hospital AI Server</span>
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              Offline Ready · LAN Active
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Download size={13} />
              <span>Active Model Packs</span>
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {installedCount} Installed · Max 4.0 GB
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Globe size={13} />
              <span>Enabled Languages</span>
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {enabledLanguagesCount} / {state?.languages.length ?? 10} Languages
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <FileCheck size={13} />
              <span>Clinical Review Queue</span>
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
              {pendingReviewCount} Pending Sign-off
            </p>
          </div>
        </div>

        {/* Network Client Topology Strip */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Wifi size={14} className="text-emerald-600 dark:text-emerald-400" />
            Hospital Wi-Fi / LAN inference (works without internet)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Smartphone size={14} />
            Android phones connect over LAN or run AfriSLM / Cactus pack
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Monitor size={14} />
            Windows workstations run local server &amp; clinical terminology guardrails
          </span>
        </div>
      </section>

      {/* Segmented Workspace Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
        {(
          [
            { id: 'packages', label: 'Model Packages' },
            { id: 'languages', label: 'Language Coverage' },
            { id: 'safety_test', label: 'Dosage & Safety Layer' },
            { id: 'audit_queue', label: `Clinical Review (${pendingReviewCount})` }
          ] as Array<{ id: ManagerTab; label: string }>
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MODULAR LANGUAGE PACK CATALOG */}
      {activeTab === 'packages' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Downloadable Offline Packages
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {state?.canManageModels
                  ? 'Administrator access active: install, verify integrity, update, or disable model weights.'
                  : 'Read-only view: Hospital AI Administrator role is required to modify installed model packages.'}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {(state?.packages || []).map((pkg) => {
              const isCommercialBlocked = !pkg.commercialEligible;
              const isInstalled = pkg.status === 'installed';
              const isBusy = busyKey?.startsWith(`${pkg.id}:`);

              return (
                <div
                  key={pkg.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {pkg.name}
                      </h4>
                      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {pkg.sizeGB.toFixed(2)} GB
                      </span>
                      <span className="text-xs text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          pkg.commercialEligible
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {pkg.license}
                      </span>
                      {pkg.isPreview && (
                        <>
                          <span className="text-xs text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                            Preview (Review Required)
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {pkg.provider} · Target: {pkg.deploymentTarget} · Version{' '}
                      <span className="font-mono tabular-nums">{pkg.version}</span>
                    </p>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Languages: {pkg.languages.join(', ')}
                    </p>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {pkg.notes}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5 font-mono tabular-nums">
                      <span>
                        State: {pkg.status === 'installed' ? 'Installed' : pkg.status === 'disabled' ? 'Disabled' : 'Not Installed'}
                      </span>
                      <span>·</span>
                      <span>
                        SHA-256: {pkg.sha256Checksum.slice(0, 14)}… (
                        {pkg.checksumVerified ? 'Verified' : 'Unverified'})
                      </span>
                      <span>·</span>
                      <span>Updated by {pkg.updatedBy}</span>
                    </div>
                  </div>

                  {/* Package Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isCommercialBlocked ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                        <Lock size={13} />
                        Blocked for Commercial Hospital Use
                      </span>
                    ) : !state?.canManageModels ? (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Admin controlled
                      </span>
                    ) : (
                      <>
                        {!isInstalled ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handlePackageAction(pkg.id, 'download')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                          >
                            <Download size={14} />
                            <span>Download &amp; Verify</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePackageAction(pkg.id, 'verify_checksum')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                            >
                              <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
                              <span>Verify Hash</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePackageAction(pkg.id, 'update')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap"
                            >
                              <RefreshCw size={13} />
                              <span>Check Update</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePackageAction(pkg.id, 'remove')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-medium text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                            >
                              <Trash2 size={13} />
                              <span>Remove</span>
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: LANGUAGE COVERAGE & GOVERNANCE MATRIX */}
      {activeTab === 'languages' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Hospital Language Policy &amp; Routing Plan
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Assign validated offline models per language and track clinician sign-off before enabling prescription auto-translation.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                  <th className="py-3 px-4">Language</th>
                  <th className="py-3 px-4">Assigned Model Package</th>
                  <th className="py-3 px-4">Clinical Validation</th>
                  <th className="py-3 px-4 text-right">Hospital Availability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {(state?.languages || []).map((lang) => {
                  const commercialPackages = (state?.packages || []).filter((p) => p.commercialEligible);
                  const isBusy = busyKey === `lang:${lang.languageCode}`;

                  return (
                    <tr
                      key={lang.languageCode}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-4 align-top">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {lang.languageCode}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-xs">
                          {lang.notes}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        {state?.canManageModels ? (
                          <select
                            disabled={isBusy}
                            value={lang.primaryPackageId}
                            onChange={(e) =>
                              void handleLanguagePolicyUpdate(lang.languageCode, {
                                primaryPackageId: e.target.value
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                          >
                            {commercialPackages.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.sizeGB} GB)
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {commercialPackages.find((p) => p.id === lang.primaryPackageId)?.name ||
                              lang.primaryPackageId}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        {state?.canManageModels ? (
                          <select
                            disabled={isBusy}
                            value={lang.clinicalApprovalStatus}
                            onChange={(e) =>
                              void handleLanguagePolicyUpdate(lang.languageCode, {
                                clinicalApprovalStatus: e.target.value as any
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                          >
                            <option value="approved">Clinician Approved</option>
                            <option value="clinician_review_required">Review Required</option>
                            <option value="evaluation_only">Evaluation Only</option>
                          </select>
                        ) : (
                          <span
                            className={`font-medium ${
                              lang.clinicalApprovalStatus === 'approved'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {lang.clinicalApprovalStatus === 'approved'
                              ? 'Clinician Approved'
                              : lang.clinicalApprovalStatus === 'evaluation_only'
                              ? 'Evaluation Only'
                              : 'Review Required'}
                          </span>
                        )}
                        {lang.approvedBy && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            Signed off by {lang.approvedBy}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-top text-right">
                        {state?.canManageModels ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleLanguagePolicyUpdate(lang.languageCode, {
                                enabled: !lang.enabled
                              })
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                              lang.enabled
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {lang.enabled ? 'Enabled' : 'Disabled'}
                          </button>
                        ) : (
                          <span className="font-medium">
                            {lang.enabled ? 'Enabled' : 'Disabled'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: CLINICAL TERMINOLOGY & DOSAGE SAFETY LAYER */}
      {activeTab === 'safety_test' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Clinical Terminology &amp; Dosage Preservation Layer
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Locks medicine names, numeric dosages, and vital thresholds before offline translation so models never silently alter clinical instructions.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SAMPLE_CLINICAL_PROMPTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setSourceText(preset.text)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleRunSafetyTranslation} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Clinical Instruction / Prescription Source
                </label>
                <textarea
                  rows={3}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Target Language
                  </label>
                  <select
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  >
                    {(state?.languages || []).map((l) => (
                      <option key={l.languageCode} value={l.languageCode}>
                        {l.languageCode}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={translating}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Play size={14} />
                  <span>{translating ? 'Validating & Translating...' : 'Translate with Safety Guard'}</span>
                </button>
              </div>
            </div>
          </form>

          {safetyResult && (
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Engine: <strong className="text-slate-900 dark:text-white">{safetyResult.packageName}</strong> · Version{' '}
                  <span className="font-mono tabular-nums">{safetyResult.packageVersion}</span>
                </p>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    safetyResult.safetyStatus === 'verified_safe'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {safetyResult.safetyStatus === 'verified_safe' ? (
                    <Check size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}
                  {safetyResult.safetyStatus === 'verified_safe'
                    ? 'Verified Safe'
                    : 'Flagged for Clinician Review'}
                </span>
              </div>

              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {safetyResult.translatedText}
              </p>

              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <p>
                  Locked Dosages &amp; Medicine Names ({safetyResult.preservedTokens.length}):{' '}
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {safetyResult.preservedTokens.length > 0
                      ? safetyResult.preservedTokens.join(' · ')
                      : 'None detected'}
                  </span>
                </p>
                {safetyResult.flaggedReason && (
                  <p className="text-amber-700 dark:text-amber-400">{safetyResult.flaggedReason}</p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: USAGE MONITORING & CLINICAL REVIEW AUDIT LOG */}
      {activeTab === 'audit_queue' && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Translation Activity &amp; Clinical Review Queue
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tracks model versions, preserved clinical tokens, and human clinician sign-offs.
            </p>
          </div>

          {!state?.auditLogs || state.auditLogs.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No translation activity logged yet.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('safety_test')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
              >
                Run First Clinical Safety Check
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {state.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {log.language}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        {log.packageId} ({log.packageVersion})
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`font-medium ${
                          log.safetyStatus === 'verified_safe' || log.safetyStatus === 'clinician_approved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : log.safetyStatus === 'blocked_dosage_mismatch'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {log.safetyStatus.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Source: {log.sourceExcerpt}
                    </p>
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      Output: {log.translatedExcerpt}
                    </p>

                    {log.preservedTokens.length > 0 && (
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Locked tokens: {log.preservedTokens.join(' · ')}
                      </p>
                    )}

                    {log.flaggedReason && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400">
                        {log.flaggedReason}
                      </p>
                    )}
                  </div>

                  {log.safetyStatus === 'flagged_for_review' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyKey === `review:${log.id}`}
                        onClick={() => void handleReviewDecision(log.id, 'clinician_approved')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                      >
                        Approve Translation
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `review:${log.id}`}
                        onClick={() => void handleReviewDecision(log.id, 'blocked_dosage_mismatch')}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-medium text-rose-600 dark:text-rose-400 cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
