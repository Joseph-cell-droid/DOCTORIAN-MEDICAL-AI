import React, { useEffect, useState, useCallback } from 'react';
import { ShieldAlert, ShieldCheck, Smartphone, CheckCircle2, XCircle, Clock, MapPin } from 'lucide-react';
import { api, User } from '../api';

export interface PendingTwoFactorAlert {
  challengeId: string;
  email: string;
  deviceLabel: string;
  ipAddress: string;
  ip?: string;
  code?: string;
  createdAt?: string;
  issuedAt?: number;
  expiresAt?: string;
}

interface TwoFactorAlertModalProps {
  user: User | null;
  onToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const TwoFactorAlertModal: React.FC<TwoFactorAlertModalProps> = ({ user, onToast }) => {
  const [alerts, setAlerts] = useState<PendingTwoFactorAlert[]>([]);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isTrustedSession = Boolean(user && user.role !== 'guest' && !(user as any).isGuest);

  const upsertAlert = useCallback((incoming: PendingTwoFactorAlert) => {
    if (!incoming?.challengeId) return;
    const normalized: PendingTwoFactorAlert = {
      ...incoming,
      ipAddress: incoming.ipAddress || incoming.ip || 'Local Network',
      createdAt:
        incoming.createdAt ||
        (typeof incoming.issuedAt === 'number' ? new Date(incoming.issuedAt).toISOString() : new Date().toISOString())
    };
    setAlerts((prev) => {
      const exists = prev.some((a) => a.challengeId === normalized.challengeId);
      if (exists) {
        return prev.map((a) => (a.challengeId === normalized.challengeId ? { ...a, ...normalized } : a));
      }
      return [normalized, ...prev];
    });
  }, []);

  const removeAlert = useCallback((challengeId: string) => {
    setAlerts((prev) => prev.filter((a) => a.challengeId !== challengeId));
  }, []);

  const refreshPending = useCallback(async () => {
    if (!isTrustedSession) {
      setAlerts([]);
      return;
    }
    try {
      const res = await api.auth.getPending2FAAlerts();
      if (Array.isArray(res?.pending)) {
        setAlerts(res.pending);
      }
    } catch {
      // ignore transient offline checks
    }
  }, [isTrustedSession]);

  useEffect(() => {
    if (!isTrustedSession) {
      setAlerts([]);
      return;
    }

    void refreshPending();

    const onChallenge = (ev: Event) => {
      const detail = (ev as CustomEvent<PendingTwoFactorAlert>).detail;
      if (detail?.challengeId) {
        upsertAlert(detail);
        onToast?.(
          `Security Alert: Sign-in verification requested on ${detail.deviceLabel || 'another device'}.`,
          'info'
        );
      }
    };

    const onResolved = (ev: Event) => {
      const detail = (ev as CustomEvent<{ challengeId?: string }>).detail;
      if (detail?.challengeId) {
        removeAlert(detail.challengeId);
      }
    };

    const onAuthSynced = () => {
      void refreshPending();
    };

    const onFocus = () => {
      void refreshPending();
    };

    window.addEventListener('doctorian-2fa-alert', onChallenge);
    window.addEventListener('doctorian-2fa-resolved', onResolved);
    window.addEventListener('doctorian-neural-auth-synced', onAuthSynced);
    window.addEventListener('doctorian-auth-updated', onAuthSynced);
    window.addEventListener('focus', onFocus);

    const pollInterval = window.setInterval(() => {
      void refreshPending();
    }, 18000);

    return () => {
      window.removeEventListener('doctorian-2fa-alert', onChallenge);
      window.removeEventListener('doctorian-2fa-resolved', onResolved);
      window.removeEventListener('doctorian-neural-auth-synced', onAuthSynced);
      window.removeEventListener('doctorian-auth-updated', onAuthSynced);
      window.removeEventListener('focus', onFocus);
      window.clearInterval(pollInterval);
    };
  }, [isTrustedSession, refreshPending, upsertAlert, removeAlert, onToast]);

  const activeAlert = alerts[0];
  if (!isTrustedSession || !activeAlert) return null;

  const handleRespond = async (action: 'approve' | 'deny') => {
    setRespondingId(activeAlert.challengeId);
    setErrorMsg(null);
    try {
      const res = await api.auth.respondTo2FAAlert(activeAlert.challengeId, action);
      removeAlert(activeAlert.challengeId);
      if (action === 'approve') {
        onToast?.('Sign-in approved securely for your other device.', 'success');
      } else {
        onToast?.('Sign-in attempt blocked and flagged.', 'error');
      }
      if (res?.status) {
        window.dispatchEvent(
          new CustomEvent('doctorian-2fa-resolved', {
            detail: { challengeId: activeAlert.challengeId, status: res.status }
          })
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not submit verification response.');
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="two-factor-alert-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        {/* Top Security Header */}
        <div className="px-5 py-4 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200/80 dark:border-amber-800/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <ShieldAlert size={20} />
            </div>
            <div>
              <h3 id="two-factor-alert-title" className="text-sm font-bold text-slate-900 dark:text-white">
                Are you trying to sign in?
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Two-Way Account Protection Alert
              </p>
            </div>
          </div>
          {alerts.length > 1 && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200">
              {alerts.length} pending
            </span>
          )}
        </div>

        {/* Details */}
        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Account</span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">{activeAlert.email}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Smartphone size={13} /> Device
              </span>
              <span className="font-medium text-slate-800 dark:text-slate-200 text-right">{activeAlert.deviceLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <MapPin size={13} /> Network IP
              </span>
              <span className="font-mono text-slate-700 dark:text-slate-300">{activeAlert.ipAddress || 'Local Network'}</span>
            </div>
            {activeAlert.createdAt && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Clock size={13} /> Time
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  {new Date(activeAlert.createdAt).toLocaleTimeString()}
                </span>
              </div>
            )}
          </div>

          {/* 6-Digit Verification Code Display (when delivered over live WebSocket push) */}
          {activeAlert.code ? (
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800/60 text-center space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300 block">
                Verification Code for New Device
              </span>
              <p className="text-2xl font-mono font-black tracking-[0.3em] text-slate-900 dark:text-white select-all">
                {activeAlert.code}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Approve directly below or enter this code on your other device.
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-600 dark:text-slate-300 text-center">
              Tap Approve Sign-In to authorize this device immediately, or Deny &amp; Block if this wasn&apos;t you.
            </p>
          )}

          {errorMsg && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{errorMsg}</p>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={respondingId === activeAlert.challengeId}
              onClick={() => void handleRespond('deny')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <XCircle size={16} />
              <span>Deny & Block</span>
            </button>

            <button
              type="button"
              disabled={respondingId === activeAlert.challengeId}
              onClick={() => void handleRespond('approve')}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              {respondingId === activeAlert.challengeId ? (
                <ShieldCheck size={16} />
              ) : (
                <CheckCircle2 size={16} />
              )}
              <span>Approve Sign-In</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
