import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Mail,
  Key,
  Lock,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Eye,
  EyeOff,
  Fingerprint,
  Smartphone,
  ExternalLink,
  KeyRound,
  RotateCcw
} from 'lucide-react';
import { startRegistration, startAuthentication } from '@simplewebauthn/browser';
import { api, User } from '../api';
import { watch2FAChallengeOnSocket } from '../utils/neuralClient';

const EXCLUSIVE_ADMIN_EMAIL = 'josephhaxzy@gmail.com';
const EXCLUSIVE_ADMIN_DISPLAY = 'Josephhaxzy@gmail.com';

export interface AdminOnboardingPortalProps {
  currentUser?: User | null;
  onAdminAuthenticated: () => void;
  onUserUpdate: (user: User) => void;
  addToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type AdminSessionStatus = Awaited<ReturnType<typeof api.adminAuth.sessionStatus>>;

export const AdminOnboardingPortal: React.FC<AdminOnboardingPortalProps> = ({
  currentUser,
  onAdminAuthenticated,
  onUserUpdate,
  addToast
}) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [sessionStatus, setSessionStatus] = useState<AdminSessionStatus | null>(null);
  const [stage, setStage] = useState<1 | 2>(1);

  // Stage 1 State (Two-Way Email Code + Clickable Link)
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState<{
    challengeId: string;
    targetEmail: string;
    deviceLabel: string;
    expiresInSeconds: number;
    smtpConfigured: boolean;
    emailSentViaSmtp: boolean;
    deliveryMessage: string;
    previewCode?: string;
    previewVerifyUrl?: string;
  } | null>(null);
  const [twoWayCode, setTwoWayCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Stage 2 State (Passkey + Master Passkey)
  const [deviceLabel, setDeviceLabel] = useState(() => {
    if (typeof navigator === 'undefined') return 'Admin Workstation';
    return /android/i.test(navigator.userAgent)
      ? 'Android Biometric Passkey'
      : /iphone|ipad|mac/i.test(navigator.userAgent)
        ? 'Apple TouchID / FaceID Passkey'
        : 'Windows Hello / Browser Passkey';
  });
  const [masterPasskey, setMasterPasskey] = useState('');
  const [confirmMasterPasskey, setConfirmMasterPasskey] = useState('');
  const [showMasterPasskey, setShowMasterPasskey] = useState(false);

  // Busy & Feedback States
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const isCurrentUserExclusiveAdmin =
    Boolean(currentUser?.email) &&
    currentUser!.email.trim().toLowerCase() === EXCLUSIVE_ADMIN_EMAIL;

  const isOtherUserSignedIn =
    Boolean(currentUser?.email) &&
    !(currentUser as any)?.isGuest &&
    currentUser!.email.trim().toLowerCase() !== EXCLUSIVE_ADMIN_EMAIL;

  const loadSessionStatus = useCallback(
    async (silent = false) => {
      if (!silent) setStatusLoading(true);
      try {
        const status = await api.adminAuth.sessionStatus();
        setSessionStatus(status);
        if (status.clearanceActive && status.isExclusiveAdminEmail) {
          onAdminAuthenticated();
          return;
        }
        if (status.twoWayVerified) {
          setStage(2);
          setChallenge(null);
        } else {
          setStage(1);
        }
      } catch (err: any) {
        if (!silent) {
          setError(err?.message || 'Could not inspect admin verification state.');
        }
      } finally {
        if (!silent) setStatusLoading(false);
      }
    },
    [onAdminAuthenticated]
  );

  useEffect(() => {
    void loadSessionStatus(false);
    const onFocus = () => {
      void loadSessionStatus(true);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadSessionStatus, currentUser?.email]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendCooldown]);

  // Real-time Socket + Polling listener while waiting on Stage 1 Gmail link tap
  useEffect(() => {
    if (stage !== 1 || !challenge?.challengeId) return;
    watch2FAChallengeOnSocket(challenge.challengeId);
    let stopped = false;

    const advanceToStage2 = async () => {
      if (stopped) return;
      stopped = true;
      setChallenge(null);
      setTwoWayCode('');
      setError(null);
      setInfoBanner('Step 1 confirmed from your email link! Complete Step 2 (Admin Passkey) to unlock the console.');
      addToast?.('Step 1 email confirmation verified! Proceed to Passkey Verification.', 'success');
      await loadSessionStatus(true);
      setStage(2);
    };

    const pollStatus = async () => {
      if (stopped) return;
      try {
        const res = await api.adminAuth.get2FAStatus(challenge.challengeId);
        if (stopped) return;
        if (res.status === 'email_verified') {
          await advanceToStage2();
        } else if (res.status === 'denied' || res.status === 'expired' || res.status === 'consumed') {
          setChallenge(null);
          setError(res.error || `Verification ${res.status}. Request a fresh email code & link.`);
        }
      } catch {
        // Retry on next cycle
      }
    };

    const onSocketResolved = (ev: Event) => {
      const detail = (ev as CustomEvent<{ challengeId?: string; status?: string }>).detail;
      if (detail?.challengeId !== challenge.challengeId) return;
      if (detail.status === 'email_verified' || detail.status === 'approved' || detail.status === 'verified') {
        void pollStatus();
      } else if (detail.status === 'denied') {
        setChallenge(null);
        setError('Verification request was denied.');
      }
    };

    window.addEventListener('doctorian-2fa-resolved', onSocketResolved);
    const interval = window.setInterval(() => void pollStatus(), 2500);
    return () => {
      stopped = true;
      window.removeEventListener('doctorian-2fa-resolved', onSocketResolved);
      window.clearInterval(interval);
    };
  }, [stage, challenge?.challengeId, loadSessionStatus, addToast]);

  const handleInitiateStage1 = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setInfoBanner(null);

    if (!isCurrentUserExclusiveAdmin && !password.trim()) {
      setError(`Enter the account password for ${EXCLUSIVE_ADMIN_DISPLAY} to dispatch Two-Way Verification.`);
      return;
    }

    setBusyAction('initiate');
    try {
      const res = await api.adminAuth.initiate2FA(
        EXCLUSIVE_ADMIN_EMAIL,
        password.trim() || undefined
      );
      setChallenge(res);
      setTwoWayCode('');
      setResendCooldown(45);
      setInfoBanner(res.deliveryMessage);
      addToast?.(
        res.emailSentViaSmtp
          ? `Verification code & link dispatched to ${EXCLUSIVE_ADMIN_DISPLAY}.`
          : 'Admin verification challenge created.',
        res.emailSentViaSmtp ? 'success' : 'info'
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to initiate two-way email verification.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyStage1Code = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge?.challengeId) return;
    const cleanCode = twoWayCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit verification code sent to Josephhaxzy@gmail.com.');
      return;
    }

    setBusyAction('verify_code');
    setError(null);
    try {
      const res = await api.adminAuth.verify2FA(challenge.challengeId, cleanCode);
      if (res.ok && res.status === 'email_verified') {
        setChallenge(null);
        setTwoWayCode('');
        setInfoBanner('Step 1 confirmed! Complete Step 2 (Admin Passkey Verification) below.');
        addToast?.('Step 1 verified — now verify your Admin Passkey.', 'success');
        await loadSessionStatus(true);
        setStage(2);
      }
    } catch (err: any) {
      setError(err?.message || 'Invalid or expired 6-digit email verification code.');
    } finally {
      setBusyAction(null);
    }
  };

  const finishStage2Unlock = (user: User, message: string) => {
    onUserUpdate(user);
    window.dispatchEvent(new Event('doctorian-auth-updated'));
    addToast?.(message, 'success');
    onAdminAuthenticated();
  };

  const handleWebAuthnAuthenticate = async () => {
    setError(null);
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      setError('Hardware / browser WebAuthn passkeys are not supported in this browser. Use the Admin Master Passkey or switch to a supported browser.');
      return;
    }
    setBusyAction('webauthn_auth');
    try {
      const { options, authChallengeId } = await api.adminAuth.getPasskeyAuthOptions();
      const credential = await startAuthentication({ optionsJSON: options });
      const res = await api.adminAuth.verifyPasskeyAuth(authChallengeId, credential);
      if (res.verified && res.user) {
        finishStage2Unlock(res.user, 'Biometric Admin Passkey verified. Command Console unlocked.');
      }
    } catch (err: any) {
      setError(err?.message || 'Device passkey verification failed or was cancelled.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleWebAuthnRegister = async () => {
    setError(null);
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      setError('Hardware / browser WebAuthn passkeys are not supported in this browser.');
      return;
    }
    setBusyAction('webauthn_reg');
    try {
      const { options, regChallengeId } = await api.adminAuth.getPasskeyRegisterOptions();
      const credential = await startRegistration({ optionsJSON: options });
      const res = await api.adminAuth.verifyPasskeyRegister(
        regChallengeId,
        credential,
        deviceLabel.trim() || 'Super Admin Device'
      );
      if (res.verified && res.user) {
        finishStage2Unlock(res.user, 'Device Passkey registered & Admin Command Console unlocked!');
      }
    } catch (err: any) {
      setError(err?.message || 'Device passkey registration failed or was cancelled.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMasterPasskeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = masterPasskey.trim();
    if (!trimmed) {
      setError('Enter the Admin Master Passkey.');
      return;
    }

    const isSetup = !sessionStatus?.masterPasskeyConfigured;
    if (isSetup) {
      if (trimmed.length < 8) {
        setError('Admin Master Passkey must be at least 8 characters long.');
        return;
      }
      if (trimmed !== confirmMasterPasskey.trim()) {
        setError('Admin Master Passkey entries do not match.');
        return;
      }
    }

    setBusyAction('master_passkey');
    try {
      const res = isSetup
        ? await api.adminAuth.claimMasterPasskey(trimmed)
        : await api.adminAuth.verifyMasterPasskey(trimmed);
      if (res.verified && res.user) {
        setMasterPasskey('');
        setConfirmMasterPasskey('');
        finishStage2Unlock(
          res.user,
          isSetup
            ? 'Admin Master Passkey initialized & Console unlocked.'
            : 'Admin Master Passkey verified. Command Console unlocked.'
        );
      }
    } catch (err: any) {
      setError(err?.message || 'Invalid Admin Master Passkey.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetAdminSession = async () => {
    setBusyAction('lock');
    try {
      await api.adminAuth.lock();
      setChallenge(null);
      setTwoWayCode('');
      setMasterPasskey('');
      setError(null);
      setInfoBanner('Verification cleared. Start again from Step 1 (Two-Way Email Verification).');
      await loadSessionStatus(false);
    } finally {
      setBusyAction(null);
    }
  };

  const webAuthnSupported =
    typeof window !== 'undefined' && Boolean(window.PublicKeyCredential);

  return (
    <div className="max-w-4xl mx-auto py-6 sm:py-10 px-3 sm:px-6">
      <div className="bg-white dark:bg-[#0c1424] border-2 border-slate-300 dark:border-slate-700 rounded-3xl overflow-hidden shadow-xl">
        {/* Solid Architectural Header */}
        <div className="p-6 sm:p-8 bg-slate-900 dark:bg-[#070b14] text-white border-b-2 border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-indigo-600 border-2 border-indigo-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-7 h-7 text-white" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                    Exclusive Admin Security Gate
                  </h1>
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border-2 border-emerald-500/40">
                    Strict 2-Step Auth
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-1.5 font-medium">
                  Locked strictly to <span className="text-white font-bold">{EXCLUSIVE_ADMIN_DISPLAY}</span>. First complete Two-Way Email Verification, then Admin Passkey Verification.
                </p>
              </div>
            </div>

            {stage === 2 && (
              <button
                type="button"
                onClick={() => void handleResetAdminSession()}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Gate
              </button>
            )}
          </div>

          {/* Sequential 2-Step Progress Indicator */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6 pt-5 border-t-2 border-slate-800">
            <div
              className={`p-4 rounded-2xl border-2 flex items-center gap-3.5 transition-colors ${
                stage === 1
                  ? 'bg-indigo-950/80 border-indigo-400 text-white'
                  : 'bg-emerald-950/70 border-emerald-500 text-emerald-100'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center font-extrabold text-sm shrink-0 ${
                  stage === 1
                    ? 'bg-indigo-600 border-indigo-300 text-white'
                    : 'bg-emerald-600 border-emerald-300 text-white'
                }`}
              >
                {stage === 2 ? <CheckCircle2 className="w-5 h-5" /> : '1'}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Step 1 {stage === 2 ? '· Confirmed' : '· Required First'}
                </div>
                <div className="text-sm font-bold text-white truncate">
                  Two-Way Email Verification
                </div>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border-2 flex items-center gap-3.5 transition-colors ${
                stage === 2
                  ? 'bg-indigo-950/80 border-indigo-400 text-white'
                  : 'bg-slate-800/70 border-slate-700 text-slate-400'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center font-extrabold text-sm shrink-0 ${
                  stage === 2
                    ? 'bg-indigo-600 border-indigo-300 text-white'
                    : 'bg-slate-800 border-slate-600 text-slate-400'
                }`}
              >
                {stage === 2 ? <Key className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider">
                  Step 2 {stage === 2 ? '· Ready' : '· Locked Until Step 1'}
                </div>
                <div className="text-sm font-bold truncate">
                  Admin Passkey Verification
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Exclusive Identity Lock Warning when another email is currently signed in */}
          {isOtherUserSignedIn && (
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-600 flex items-start gap-3.5">
              <ShieldAlert className="w-6 h-6 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs sm:text-sm">
                <p className="font-extrabold text-amber-950 dark:text-amber-100">
                  Exclusive Identity Lock: Current session ({currentUser?.email}) is blocked
                </p>
                <p className="text-amber-900 dark:text-amber-200 font-medium">
                  Non-exclusive accounts cannot unlock the Admin Console. Only <span className="font-bold">{EXCLUSIVE_ADMIN_DISPLAY}</span> can verify and enter. If you are Joseph, authenticate below to switch into the exclusive admin session.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-400 dark:border-rose-700 text-rose-900 dark:text-rose-100 text-xs sm:text-sm font-bold flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoBanner && !error && (
            <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border-2 border-indigo-300 dark:border-indigo-700 text-indigo-950 dark:text-indigo-100 text-xs sm:text-sm font-semibold flex items-start gap-3">
              <Mail className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
              <span>{infoBanner}</span>
            </div>
          )}

          {statusLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
              <RefreshCw className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
              <span className="text-sm font-bold">Checking cryptographic verification status...</span>
            </div>
          ) : stage === 1 ? (
            /* ==================== STAGE 1: TWO-WAY EMAIL VERIFICATION ==================== */
            !challenge ? (
              <form onSubmit={handleInitiateStage1} className="space-y-5">
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border-2 border-slate-300 dark:border-slate-700 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 border-2 border-indigo-300 dark:border-indigo-700 flex items-center justify-center text-indigo-700 dark:text-indigo-300 shrink-0">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                        Step 1: Dispatch Email Code & Confirmation Link
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                        A single-use 6-digit verification code and direct one-tap confirmation link will be emailed to{' '}
                        <span className="font-bold text-slate-900 dark:text-white">{EXCLUSIVE_ADMIN_DISPLAY}</span>.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-2">
                        Exclusive Admin Account
                      </label>
                      <input
                        type="email"
                        readOnly
                        value={EXCLUSIVE_ADMIN_DISPLAY}
                        className="w-full px-4 py-3 rounded-xl bg-slate-200/70 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600 text-sm font-bold text-slate-900 dark:text-white cursor-not-allowed"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-2">
                        Account Password {isCurrentUserExclusiveAdmin ? '(Optional — Active Session)' : '(Required)'}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required={!isCurrentUserExclusiveAdmin}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={isCurrentUserExclusiveAdmin ? 'Optional (already signed in)' : 'Enter Josephhaxzy@gmail.com password'}
                          className="w-full px-4 py-3 pr-11 rounded-xl bg-white dark:bg-slate-950 border-2 border-slate-300 dark:border-slate-600 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="w-full py-4 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-2 border-indigo-700 dark:border-indigo-400 text-white font-extrabold text-sm flex items-center justify-center gap-2.5 shadow-lg transition-all cursor-pointer disabled:opacity-60"
                >
                  {busyAction === 'initiate' ? (
                    <RefreshCw className="w-5 h-5 animate-spin" />
                  ) : (
                    <Mail className="w-5 h-5" />
                  )}
                  <span>
                    {busyAction === 'initiate'
                      ? 'Sending Email Verification...'
                      : `Send Verification Code & Link to ${EXCLUSIVE_ADMIN_DISPLAY}`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              /* Waiting on Code or Gmail Link Tap */
              <form onSubmit={handleVerifyStage1Code} className="space-y-5">
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border-2 border-indigo-400 dark:border-indigo-600 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Listening for Email Link Tap or 6-Digit Code
                      </span>
                      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                        Confirm Verification Sent to {challenge.targetEmail}
                      </h2>
                    </div>
                    <span
                      className={`px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold ${
                        challenge.emailSentViaSmtp
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                          : 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 text-amber-900 dark:text-amber-200'
                      }`}
                    >
                      {challenge.emailSentViaSmtp ? 'SMTP Email Dispatched' : 'SMTP Not Configured (Dev Mode)'}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium">
                    Open your <span className="font-bold">{challenge.targetEmail}</span> inbox and either <span className="font-bold">tap the confirmation button/link</span> (this screen will automatically advance to Passkey Verification) or enter the 6-digit security code below.
                  </p>

                  {/* Non-production preview ONLY when SMTP is not configured */}
                  {!challenge.emailSentViaSmtp && (challenge.previewCode || challenge.previewVerifyUrl) && (
                    <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-600 space-y-2.5 text-xs">
                      <div className="font-extrabold text-amber-950 dark:text-amber-100">
                        Local Development Preview (SMTP server not configured in environment)
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {challenge.previewCode && (
                          <button
                            type="button"
                            onClick={() => setTwoWayCode(challenge.previewCode!)}
                            className="px-3.5 py-2 rounded-xl border-2 border-amber-500 bg-white dark:bg-slate-900 font-mono font-extrabold text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Use Dev Code: {challenge.previewCode}
                          </button>
                        )}
                        {challenge.previewVerifyUrl && (
                          <a
                            href={challenge.previewVerifyUrl}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border-2 border-indigo-500 bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Tap Dev Confirmation Link
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="pt-1">
                    <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-2">
                      Enter 6-Digit Email Verification Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={twoWayCode}
                      onChange={(e) => setTwoWayCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full px-4 py-4 rounded-2xl bg-white dark:bg-slate-950 border-2 border-slate-300 dark:border-slate-600 text-center text-3xl font-mono tracking-[0.45em] font-black text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => void handleInitiateStage1()}
                    disabled={busyAction !== null || resendCooldown > 0}
                    className="px-5 py-3.5 rounded-2xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Email Code & Link'}
                  </button>

                  <button
                    type="submit"
                    disabled={busyAction !== null || twoWayCode.length !== 6}
                    className="flex-1 py-3.5 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-2 border-indigo-700 dark:border-indigo-400 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer disabled:opacity-50"
                  >
                    {busyAction === 'verify_code' ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5" />
                    )}
                    <span>
                      {busyAction === 'verify_code'
                        ? 'Verifying Code...'
                        : 'Confirm Email Code & Proceed to Passkey'}
                    </span>
                  </button>
                </div>
              </form>
            )
          ) : (
            /* ==================== STAGE 2: PASSKEY VERIFICATION ==================== */
            <div className="space-y-6">
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-400 dark:border-emerald-600 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="text-xs sm:text-sm">
                    <span className="font-extrabold text-emerald-950 dark:text-emerald-100">
                      Step 1 Verified for {EXCLUSIVE_ADMIN_DISPLAY}
                    </span>
                    <p className="text-emerald-800 dark:text-emerald-300 font-medium">
                      Complete either your Hardware/Biometric Passkey or Admin Master Passkey below to unlock the Admin Console.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Card A: Cryptographic WebAuthn Device Passkey */}
                <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border-2 border-slate-300 dark:border-slate-700 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-11 h-11 rounded-xl bg-indigo-600 border-2 border-indigo-400 text-white flex items-center justify-center">
                        <Fingerprint className="w-6 h-6" />
                      </div>
                      <span className="px-2.5 py-1 rounded-lg border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-[11px] font-extrabold text-slate-800 dark:text-slate-200">
                        {sessionStatus?.passkeysRegisteredCount || 0} Registered
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        Biometric / Device Passkey (FIDO2)
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
                        Verify cryptographically using TouchID, FaceID, Windows Hello, Android fingerprint, or hardware security key.
                      </p>
                    </div>

                    {!webAuthnSupported && (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-700 text-xs font-bold text-amber-900 dark:text-amber-200">
                        WebAuthn is unavailable in this browser context. Use the Master Passkey card alongside.
                      </div>
                    )}

                    {(sessionStatus?.passkeysRegisteredCount || 0) === 0 && webAuthnSupported && (
                      <div>
                        <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                          Device Passkey Label
                        </label>
                        <input
                          type="text"
                          value={deviceLabel}
                          onChange={(e) => setDeviceLabel(e.target.value)}
                          placeholder="e.g. Joseph Laptop TouchID"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-950 border-2 border-slate-300 dark:border-slate-600 text-xs font-bold text-slate-900 dark:text-white"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {(sessionStatus?.passkeysRegisteredCount || 0) > 0 ? (
                      <>
                        <button
                          type="button"
                          disabled={!webAuthnSupported || busyAction !== null}
                          onClick={() => void handleWebAuthnAuthenticate()}
                          className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-2 border-indigo-700 dark:border-indigo-400 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {busyAction === 'webauthn_auth' ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                          ) : (
                            <Fingerprint className="w-4 h-4" />
                          )}
                          <span>Verify with Device Passkey</span>
                        </button>
                        <button
                          type="button"
                          disabled={!webAuthnSupported || busyAction !== null}
                          onClick={() => void handleWebAuthnRegister()}
                          className="w-full py-2.5 px-4 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>Enroll This Device & Unlock</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={!webAuthnSupported || busyAction !== null}
                        onClick={() => void handleWebAuthnRegister()}
                        className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 border-2 border-indigo-700 dark:border-indigo-400 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {busyAction === 'webauthn_reg' ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <Fingerprint className="w-4 h-4" />
                        )}
                        <span>Register Device Passkey & Unlock</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Card B: Admin Master Passkey */}
                <form
                  onSubmit={handleMasterPasskeySubmit}
                  className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border-2 border-slate-300 dark:border-slate-700 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-slate-800 border-2 border-slate-600 text-white flex items-center justify-center">
                        <KeyRound className="w-6 h-6" />
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg border-2 text-[11px] font-extrabold ${
                          sessionStatus?.masterPasskeyConfigured
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                            : 'bg-amber-50 dark:bg-amber-950/60 border-amber-400 text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        {sessionStatus?.masterPasskeyConfigured ? 'Passkey Configured' : 'First-Time Setup'}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {sessionStatus?.masterPasskeyConfigured
                          ? 'Admin Master Passkey'
                          : 'Create Admin Master Passkey'}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
                        {sessionStatus?.masterPasskeyConfigured
                          ? 'Enter your cryptographic Admin Master Passkey verified on the server.'
                          : 'Set a strong private Master Passkey (minimum 8 characters) for exclusive administrator access.'}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <div className="relative">
                        <input
                          type={showMasterPasskey ? 'text' : 'password'}
                          required
                          value={masterPasskey}
                          onChange={(e) => setMasterPasskey(e.target.value)}
                          placeholder={
                            sessionStatus?.masterPasskeyConfigured
                              ? 'Enter Admin Master Passkey'
                              : 'Choose strong passkey (8+ chars)'
                          }
                          className="w-full px-4 py-3 pr-11 rounded-xl bg-white dark:bg-slate-950 border-2 border-slate-300 dark:border-slate-600 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowMasterPasskey((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                          aria-label={showMasterPasskey ? 'Hide passkey' : 'Show passkey'}
                        >
                          {showMasterPasskey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      {!sessionStatus?.masterPasskeyConfigured && (
                        <input
                          type={showMasterPasskey ? 'text' : 'password'}
                          required
                          value={confirmMasterPasskey}
                          onChange={(e) => setConfirmMasterPasskey(e.target.value)}
                          placeholder="Confirm new Admin Master Passkey"
                          className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-950 border-2 border-slate-300 dark:border-slate-600 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                        />
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="w-full py-3.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 border-2 border-slate-900 dark:border-white text-white dark:text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {busyAction === 'master_passkey' ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Key className="w-4 h-4" />
                    )}
                    <span>
                      {sessionStatus?.masterPasskeyConfigured
                        ? 'Verify Master Passkey & Unlock'
                        : 'Set Passkey & Unlock Console'}
                    </span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminOnboardingPortal;
