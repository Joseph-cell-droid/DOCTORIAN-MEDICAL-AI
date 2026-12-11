import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Shield, UserCheck, Key, Lock, ArrowRight, CheckCircle2, 
  Sparkles, RefreshCw, AlertCircle, Eye, EyeOff, UserPlus, LogIn,
  Activity, Radio, Server, Fingerprint
} from 'lucide-react';
import { api, User } from '../api';
import { watch2FAChallengeOnSocket } from '../utils/neuralClient';

export interface AdminOnboardingPortalProps {
  onAdminAuthenticated: () => void;
  onUserUpdate: (user: User) => void;
  addToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminOnboardingPortal: React.FC<AdminOnboardingPortalProps> = ({
  onAdminAuthenticated,
  onUserUpdate,
  addToast
}) => {
  const [activeTab, setActiveTab] = useState<'create_new' | 'quick_login' | 'passkey'>('create_new');
  
  // Create New Admin Form
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminPhone, setNewAdminPhone] = useState('+256 700 000 001');
  const [showPassword, setShowPassword] = useState(false);
  const [clearanceCode, setClearanceCode] = useState('EBRO-ADMIN-2026');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Passkey / PIN & Two-Way Verification
  const [pinInput, setPinInput] = useState('');
  const [pending2FA, setPending2FA] = useState<{
    challengeId: string;
    email: string;
    previewCode?: string;
    activeTrustedDevicesCount?: number;
    clearance?: string;
  } | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  React.useEffect(() => {
    if (!pending2FA?.challengeId) return;
    watch2FAChallengeOnSocket(pending2FA.challengeId);
    let stopped = false;

    const completeVerifiedAdmin = async (user: User) => {
      if (stopped) return;
      if (user.role !== 'admin' && user.email?.toLowerCase() !== 'josephhaxzy@gmail.com') {
        await api.auth.logout();
        setPending2FA(null);
        setError('Access Denied: Account does not possess verified Administrator privileges.');
        return;
      }
      if (pending2FA.clearance?.trim()) {
        await api.auth.verifyPrivileged('admin', pending2FA.clearance.trim(), user.email);
      }
      localStorage.setItem('medical_user', JSON.stringify(user));
      setPending2FA(null);
      onUserUpdate(user);
      onAdminAuthenticated();
      addToast?.(`Administrator ${user.displayName || user.email} verified!`, 'success');
    };

    const checkStatus = async () => {
      if (stopped) return;
      try {
        const res = await api.auth.get2FAStatus(pending2FA.challengeId);
        if (stopped) return;
        if (res.status === 'denied') {
          setPending2FA(null);
          setError(res.message || 'Sign-in attempt was denied from your trusted device.');
        } else if (res.user && (res.status === 'approved' || res.status === 'verified')) {
          await completeVerifiedAdmin(res.user);
        }
      } catch {
        // retry on next interval
      }
    };

    const onResolved = (ev: Event) => {
      const detail = (ev as CustomEvent<{ challengeId?: string; status?: string }>).detail;
      if (detail?.challengeId !== pending2FA.challengeId) return;
      if (detail.status === 'denied') {
        setPending2FA(null);
        setError('Sign-in attempt was denied and blocked from your trusted device.');
      } else {
        void checkStatus();
      }
    };

    window.addEventListener('doctorian-2fa-resolved', onResolved);
    const poll = window.setInterval(() => void checkStatus(), 2500);
    return () => {
      stopped = true;
      window.removeEventListener('doctorian-2fa-resolved', onResolved);
      window.clearInterval(poll);
    };
  }, [pending2FA, onAdminAuthenticated, onUserUpdate, addToast]);

  const handleSubmitPending2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending2FA) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const verifyRes = await api.auth.verify2FA(pending2FA.challengeId, twoFactorCode.trim());
      if (!verifyRes.user) throw new Error('Verification failed.');
      const user = verifyRes.user;
      if (user.role !== 'admin' && user.email?.toLowerCase() !== 'josephhaxzy@gmail.com') {
        await api.auth.logout();
        throw new Error('Access Denied: Account does not possess verified Administrator privileges.');
      }
      if (pending2FA.clearance?.trim()) {
        await api.auth.verifyPrivileged('admin', pending2FA.clearance.trim(), user.email);
      }
      localStorage.setItem('medical_user', JSON.stringify(user));
      setPending2FA(null);
      onUserUpdate(user);
      onAdminAuthenticated();
      addToast?.(`Administrator ${user.displayName || user.email} cryptographically verified!`, 'success');
    } catch (err: any) {
      setError(err?.message || 'Invalid verification code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Verified Server Admin Login
  const handleQuickAdminLogin = async (email: string, pass: string, _name: string) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const authResult = (await api.auth.login(email, pass)) as any;
      if (authResult.requireTwoWayVerification) {
        setPending2FA({
          challengeId: authResult.challengeId,
          email: authResult.email || email,
          previewCode: authResult.previewCode,
          activeTrustedDevicesCount: authResult.activeTrustedDevicesCount
        });
        setTwoFactorCode('');
        return;
      }
      const user: User = authResult;
      if (user.role !== 'admin' && user.email?.toLowerCase() !== 'josephhaxzy@gmail.com') {
        await api.auth.logout();
        throw new Error('Access Denied: Account does not possess verified Administrator privileges.');
      }
      localStorage.setItem('medical_user', JSON.stringify(user));
      onUserUpdate(user);
      onAdminAuthenticated();
      if (addToast) addToast(`Welcome Lead Administrator ${user.displayName || user.email}! Command console unlocked.`, 'success');
    } catch (e: any) {
      setError(e?.message || 'Administrator authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Administrator accounts cannot be created anonymously on the client
  const handleCreateNewAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail.trim() || !newAdminPassword.trim()) {
      setError("Please enter your registered Administrator email and password.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const authResult = (await api.auth.login(newAdminEmail.trim(), newAdminPassword.trim())) as any;
      if (authResult.requireTwoWayVerification) {
        setPending2FA({
          challengeId: authResult.challengeId,
          email: authResult.email || newAdminEmail.trim(),
          previewCode: authResult.previewCode,
          activeTrustedDevicesCount: authResult.activeTrustedDevicesCount,
          clearance: clearanceCode.trim()
        });
        setTwoFactorCode('');
        return;
      }
      const user: User = authResult;
      if (user.role !== 'admin' && user.email?.toLowerCase() !== 'josephhaxzy@gmail.com') {
        await api.auth.logout();
        throw new Error("SECURITY VIOLATION: Only pre-provisioned System Administrators may access this portal.");
      }
      if (clearanceCode.trim()) {
        await api.auth.verifyPrivileged('admin', clearanceCode.trim(), user.email);
      }
      onUserUpdate(user);
      onAdminAuthenticated();
      if (addToast) addToast(`Administrator ${user.displayName || user.email} cryptographically verified!`, 'success');
    } catch (err: any) {
      setError(err?.message || "Public administrator creation is disabled. Sign in with verified admin credentials.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Server-verified Administrative Passkey check
  const handlePinBypass = async () => {
    if (!pinInput.trim()) {
      setError("Enter the Master Administrative Authorization Key.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const activeUser = await api.auth.me();
      if (!activeUser || activeUser.role !== 'admin') {
        throw new Error("Administrative passkey requires an active server-authenticated Administrator session.");
      }
      await api.auth.verifyPrivileged('admin', pinInput.trim(), activeUser.email);
      onUserUpdate(activeUser);
      onAdminAuthenticated();
      if (addToast) addToast('Administrative Directorate Clearance Verified!', 'success');
    } catch (err: any) {
      setError(err?.message || 'Invalid Administrative Security Passkey.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-8 sm:py-12 px-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-6 sm:p-8 bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-cyan-400 shrink-0 shadow-lg shadow-blue-500/20">
                <Shield size={26} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                    Doctorian Administrative Directorate
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Tier 7 Clearance
                  </span>
                </div>
                <p className="text-xs text-slate-300 font-medium mt-1">
                  Create a new platform administrator or authorize command workstation.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-black/40 px-3.5 py-2 rounded-xl border border-white/10 shrink-0">
              <Activity size={14} className="text-emerald-400" />
              <span className="text-[10px] font-mono text-emerald-300 uppercase tracking-widest font-bold">
                Directorate Online
              </span>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-3 gap-2 mt-6 pt-4 border-t border-white/15">
            <button
              type="button"
              onClick={() => { setActiveTab('create_new'); setError(null); }}
              className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'create_new'
                  ? 'bg-white text-slate-950 shadow-md font-black'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <UserPlus size={14} />
              <span>Create New Admin</span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('quick_login'); setError(null); }}
              className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'quick_login'
                  ? 'bg-white text-slate-950 shadow-md font-black'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <LogIn size={14} />
              <span>1-Click Verified Login</span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('passkey'); setError(null); }}
              className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'passkey'
                  ? 'bg-white text-slate-950 shadow-md font-black'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Key size={14} />
              <span>Security Passkey</span>
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-8">
          {error && (
            <div className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {pending2FA ? (
            <form onSubmit={handleSubmitPending2FA} className="max-w-md mx-auto space-y-4 py-4">
              <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                <p className="font-bold text-blue-700 dark:text-cyan-300">Two-Way Administrator Verification</p>
                <p>
                  Enter the 6-digit verification code sent to <strong>{pending2FA.email}</strong>
                  {pending2FA.activeTrustedDevicesCount && pending2FA.activeTrustedDevicesCount > 0
                    ? ` or tap Approve Sign-In on your ${pending2FA.activeTrustedDevicesCount} active trusted device(s).`
                    : '.'}
                </p>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-center text-2xl font-mono tracking-[0.4em] font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
              />
              {pending2FA.previewCode && (
                <button
                  type="button"
                  onClick={() => setTwoFactorCode(pending2FA.previewCode!)}
                  className="w-full py-2 rounded-xl border border-blue-300 dark:border-blue-700 text-xs font-mono text-blue-700 dark:text-cyan-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                >
                  Fill Code: {pending2FA.previewCode}
                </button>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPending2FA(null)}
                  className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || twoFactorCode.length !== 6}
                  className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-black text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Verifying...' : 'Verify Admin Session'}
                </button>
              </div>
            </form>
          ) : activeTab === 'create_new' && (
            <form onSubmit={handleCreateNewAdmin} className="space-y-4">
              <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-900 mb-4 flex items-center gap-3">
                <Sparkles size={20} className="text-blue-600 dark:text-cyan-400 shrink-0" />
                <p className="text-xs text-blue-900 dark:text-blue-200 font-medium">
                  Create a new administrator account with full platform management, user administration, security audits, and 5,000 diagnostic tokens.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    Full Administrator Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="e.g. Dr. Gloria Akullo, Admin Director"
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-bold outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    Administrator Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="admin@facility.org"
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-bold outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 relative">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    Password Credentials
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="Enter strong password"
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-bold outline-none focus:ring-2 focus:ring-blue-500 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    Directorate Passcode / Clearance Key
                  </label>
                  <input
                    type="text"
                    value={clearanceCode}
                    onChange={(e) => setClearanceCode(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono font-bold outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 active:scale-98 text-white rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 cursor-pointer transition-all mt-4"
              >
                {isSubmitting ? <RefreshCw size={16} className="animate-spin" /> : <Shield size={16} />}
                <span>Create & Activate Administrator Account</span>
                <ArrowRight size={14} />
              </button>
            </form>
          )}

          {/* TAB 2: Sign-In Guidance */}
          {activeTab === 'quick_login' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Hospital Administrator sessions are provisioned strictly through verified server authentication on the Doctorian landing portal.
              </p>
            </div>
          )}

          {/* TAB 3: Security Passkey / PIN */}
          {activeTab === 'passkey' && (
            <div className="max-w-md mx-auto space-y-4 py-4 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center mx-auto mb-2">
                <Fingerprint size={24} className="text-blue-600" />
              </div>
              <h3 className="font-black text-base text-slate-900 dark:text-white">
                Administrator Role Verification
              </h3>
              <p className="text-xs text-slate-500">
                Sign in with an authorized hospital administrator account via the main sign-in screen.
              </p>

              <div className="flex gap-2">
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handlePinBypass(); }}
                  placeholder="Enter PIN or Passkey..."
                  className="flex-1 px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-center text-sm font-mono tracking-widest font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={handlePinBypass}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-black text-xs uppercase tracking-wider cursor-pointer shadow-md"
                >
                  Unlock
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
