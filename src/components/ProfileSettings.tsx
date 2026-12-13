import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  Camera,
  Mail,
  Phone,
  MapPin,
  Building2,
  Stethoscope,
  Globe,
  Save,
  LogOut,
  ArrowLeft,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  KeyRound,
  Copy,
  Download,
  RefreshCw,
  Crown,
  Plus,
  Check,
  Trash2,
  Upload,
  Sparkles,
  Zap,
  CheckCircle2,
  ShieldAlert
} from 'lucide-react';
import { api, User as UserType } from '../api';
import { SUPPORTED_LANGUAGES } from '../utils/translations';
import { TwoFactorModal } from './TwoFactorModal';
import { UpgradeModal } from './UpgradeModal';

export interface ProfileSettingsProps {
  user: UserType | null;
  onUpdate: (user: UserType) => void;
  onLogout: () => void;
  onBack: () => void;
  onNavigate?: (view: any) => void;
  currentLanguage?: string;
  onLanguageChange?: (lang: string) => void;
  addToast?: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const SUGGESTED_INTERESTS = [
  'General Medicine',
  'Maternal & Family',
  'Pediatrics',
  'Community Health',
  'Internal Medicine',
  'Infectious Diseases',
  'Malaria & Fever',
  'Respiratory Care',
  'Emergency Care',
  'Pharmacy & Medication',
  'Diagnostics & Lab',
  'Nutrition & Wellness'
];

function formatStorageQuota(bytes?: number): string {
  const value = typeof bytes === 'number' && bytes > 0 ? bytes : 1073741824;
  if (value >= 1073741824) return `${(value / 1073741824).toFixed(1)} GB`;
  return `${Math.round(value / (1024 * 1024))} MB`;
}

function formatPlanLabel(tier?: string): string {
  switch ((tier || 'free').toLowerCase()) {
    case 'pro':
    case 'silver':
      return 'Medical Pro';
    case 'business':
    case 'enterprise':
    case 'gold':
      return 'Clinic Matrix';
    default:
      return 'Standard';
  }
}

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({
  user,
  onUpdate,
  onLogout,
  onBack,
  currentLanguage = 'English (US)',
  onLanguageChange,
  addToast
}) => {
  // Profile fields
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [photoURL, setPhotoURL] = useState(user?.photoURL || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [recoveryEmail, setRecoveryEmail] = useState(user?.recoveryEmail || '');
  const [address, setAddress] = useState(user?.address || '');
  const [facility, setFacility] = useState(
    user?.facility || (user as any)?.hospitalAffiliation || ''
  );
  const [specialty, setSpecialty] = useState(
    user?.specialty || (user as any)?.doctorDetails?.specialty || ''
  );
  const [interests, setInterests] = useState<string[]>(() =>
    Array.isArray(user?.interests) ? user.interests : []
  );
  const [customInterest, setCustomInterest] = useState('');
  const [mentorName, setMentorName] = useState(user?.mentorName || '');
  const [mentorPhone, setMentorPhone] = useState(user?.mentorPhone || '');
  const [onDuty, setOnDuty] = useState<boolean>(user?.onDuty !== false);
  const [selectedLanguage, setSelectedLanguage] = useState(
    user?.preferredLanguage || currentLanguage || 'English (US)'
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Avatar upload & webcam
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  // Security: Change password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Security: 2FA & Backup recovery codes
  const [mfaEnabled, setMfaEnabled] = useState<boolean>(
    () => Boolean(user?.mfaEnabled) || localStorage.getItem('doctorian_2fa_enabled') === 'true'
  );
  const [showTwoFactorModal, setShowTwoFactorModal] = useState(false);
  const [remainingCodesCount, setRemainingCodesCount] = useState<number | null>(null);
  const [regenPassword, setRegenPassword] = useState('');
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([]);
  const [isRegeneratingCodes, setIsRegeneratingCodes] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Subscription modal
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const notify = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    addToast?.(msg, type);
  };

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName || '');
    setPhotoURL(user.photoURL || '');
    setPhone(user.phone || '');
    setRecoveryEmail(user.recoveryEmail || '');
    setAddress(user.address || '');
    setFacility(user.facility || (user as any).hospitalAffiliation || '');
    setSpecialty(user.specialty || (user as any).doctorDetails?.specialty || '');
    setInterests(Array.isArray(user.interests) ? user.interests : []);
    setMentorName(user.mentorName || '');
    setMentorPhone(user.mentorPhone || '');
    setOnDuty(user.onDuty !== false);
    if (user.preferredLanguage) {
      setSelectedLanguage(user.preferredLanguage);
    }
    if (typeof user.mfaEnabled === 'boolean') {
      setMfaEnabled(user.mfaEnabled);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    if (user && !String(user.id).startsWith('guest-')) {
      api.auth
        .getRecoveryCodesStatus()
        .then((res) => {
          if (active) setRemainingCodesCount(res.remainingCount);
        })
        .catch(() => {
          if (active) setRemainingCodesCount(null);
        });
    }
    return () => {
      active = false;
    };
  }, [user]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } }
      });
      streamRef.current = stream;
      setIsCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      notify('Unable to access camera. Check browser permissions.', 'error');
    }
  };

  const captureCameraPhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const size = Math.min(video.videoWidth || 320, video.videoHeight || 320, 320);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sx = Math.max(0, ((video.videoWidth || size) - size) / 2);
    const sy = Math.max(0, ((video.videoHeight || size) - size) / 2);
    ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    setPhotoURL(dataUrl);
    stopCamera();
    notify('Profile snapshot captured. Save changes to apply.', 'info');
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, width, height);
        setPhotoURL(canvas.toDataURL('image/jpeg', 0.82));
        notify('Photo loaded. Click Save Changes to update your account.', 'info');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleInterest = (tag: string) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomInterest = () => {
    const clean = customInterest.trim();
    if (!clean) return;
    if (!interests.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setInterests((prev) => [...prev, clean].slice(0, 20));
    }
    setCustomInterest('');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      notify('Display name is required.', 'error');
      return;
    }
    setIsSavingProfile(true);
    try {
      const isClinician = Boolean(user?.role && ['doctor', 'nurse', 'hospital_admin', 'admin'].includes(user.role));
      const updated = await api.auth.updateProfile({
        displayName: displayName.trim(),
        photoURL: photoURL || undefined,
        phone: phone.trim(),
        recoveryEmail: recoveryEmail.trim(),
        address: address.trim(),
        facility: facility.trim(),
        specialty: specialty.trim(),
        interests,
        mentorName: mentorName.trim(),
        mentorPhone: mentorPhone.trim(),
        ...(isClinician ? { onDuty } : {}),
        preferredLanguage: selectedLanguage
      });

      if (onLanguageChange && selectedLanguage !== currentLanguage) {
        onLanguageChange(selectedLanguage);
      }

      onUpdate({
        ...(user || ({} as UserType)),
        ...updated,
        displayName: updated.displayName || displayName.trim(),
        photoURL: updated.photoURL ?? photoURL,
        phone: updated.phone ?? phone.trim(),
        recoveryEmail: updated.recoveryEmail ?? recoveryEmail.trim(),
        address: updated.address ?? address.trim(),
        facility: updated.facility ?? facility.trim(),
        specialty: updated.specialty ?? specialty.trim(),
        mentorName: updated.mentorName ?? mentorName.trim(),
        mentorPhone: updated.mentorPhone ?? mentorPhone.trim(),
        onDuty: typeof updated.onDuty === 'boolean' ? updated.onDuty : onDuty,
        interests: Array.isArray(updated.interests) ? updated.interests : interests,
        preferredLanguage: updated.preferredLanguage || selectedLanguage
      });

      notify('Account profile, mentor & routing preferences synchronized successfully!', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to save account profile.', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      notify('Enter your current and new password.', 'error');
      return;
    }
    if (newPassword.length < 8) {
      notify('New password must be at least 8 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('New passwords do not match.', 'error');
      return;
    }

    setIsChangingPassword(true);
    try {
      await api.auth.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Password updated securely.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Password update failed.', 'error');
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleRegenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regenPassword) {
      notify('Enter your current password to rotate recovery keys.', 'error');
      return;
    }
    setIsRegeneratingCodes(true);
    try {
      const res = await api.auth.regenerateRecoveryCodes(regenPassword);
      setGeneratedCodes(res.recoveryCodes || []);
      setRemainingCodesCount(res.remainingCount ?? res.recoveryCodes?.length ?? 0);
      setRegenPassword('');
      notify('New backup recovery keys generated.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Failed to generate recovery keys.', 'error');
    } finally {
      setIsRegeneratingCodes(false);
    }
  };

  const handleCopyCodes = async () => {
    if (generatedCodes.length === 0) return;
    try {
      await navigator.clipboard.writeText(generatedCodes.join('\n'));
      setCopiedCodes(true);
      setTimeout(() => setCopiedCodes(false), 2000);
      notify('Recovery keys copied to clipboard.', 'success');
    } catch {
      notify('Could not copy keys.', 'error');
    }
  };

  const handleDownloadCodes = () => {
    if (generatedCodes.length === 0) return;
    const text = [
      'Doctorian Account Recovery Keys',
      `Account: ${user?.email || ''}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      ...generatedCodes
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'doctorian-recovery-keys.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  const isGuest = !user || String(user.id).startsWith('guest-');
  const allInterestOptions = Array.from(
    new Set([...SUGGESTED_INTERESTS, ...interests])
  );

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-[#070d16] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#0f172a]/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate flex items-center gap-2">
                <span>Account Management</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono font-semibold uppercase tracking-wider">
                  Secure Workspace
                </span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Unified profile, geographic routing, security enclaves & plan
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-950/20 text-xs sm:text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors cursor-pointer"
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Profile Identity & Status Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white to-slate-50 dark:from-[#111c2e] dark:to-[#0d1522] border border-slate-200 dark:border-slate-800/80 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              <div className="relative group shrink-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-white dark:border-slate-700 shadow-md flex items-center justify-center">
                  {photoURL ? (
                    <img
                      src={photoURL}
                      alt={displayName || 'Avatar'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={36} className="text-slate-400" />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 p-2 rounded-xl bg-emerald-600 text-white shadow-lg hover:bg-emerald-700 transition-colors cursor-pointer"
                  title="Change photo"
                >
                  <Camera size={14} />
                </button>
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                    {displayName || user?.displayName || 'Account User'}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-semibold uppercase tracking-wider">
                    {user?.role || 'member'}
                  </span>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                  {user?.email || 'No email linked'}
                </p>
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 pt-1 flex-wrap">
                  {address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} className="text-emerald-500" />
                      {address}
                    </span>
                  )}
                  {facility && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 size={13} className="text-blue-500" />
                      {facility}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Plan & Status Card */}
            <div className="w-full sm:w-auto p-4 rounded-xl bg-slate-100/80 dark:bg-[#182438] border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between sm:justify-start gap-4">
              <div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Subscription Tier
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Crown size={15} className="text-amber-500" />
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {formatPlanLabel(user?.subscriptionTier)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(true)}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
              >
                Manage
              </button>
            </div>
          </div>
        </div>

        {/* UNIFIED SINGLE-INTERFACE FORM */}
        <form onSubmit={handleSaveProfile} className="space-y-6">
          {/* SECTION 1: Personal & Geographic Group Routing */}
          <section className="bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <User size={18} className="text-emerald-500" />
                  <span>Profile &amp; Chat Routing</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Your address, recovery email, and interests configure account recovery and chat routing.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoFileChange}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Display Name
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    readOnly
                    value={user?.email || ''}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 text-sm text-slate-500 dark:text-slate-400 cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Recovery Email (Backup Gmail for Account Recovery)
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="backup@gmail.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+256 700 000000"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Address / District (Group Delivery)
                </label>
                <div className="relative">
                  <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Kampala, Mbale, Mbarara"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Facility / Affiliation
                </label>
                <div className="relative">
                  <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={facility}
                    onChange={(e) => setFacility(e.target.value)}
                    placeholder="Clinic or hospital"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Specialty / Clinical Focus
                </label>
                <div className="relative">
                  <Stethoscope size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="e.g. Internal Medicine, Pediatrics"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Registered Patient Mentor Name
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={mentorName}
                    onChange={(e) => setMentorName(e.target.value)}
                    placeholder="e.g. Sr. Beatrice Achieng"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Patient Mentor Phone (Private Sensor Alarms)
                </label>
                <div className="relative">
                  <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    value={mentorPhone}
                    onChange={(e) => setMentorPhone(e.target.value)}
                    placeholder="+256 752 309411"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                </div>
              </div>

              {user?.role && ['doctor', 'nurse', 'hospital_admin', 'admin'].includes(user.role) && (
                <div className="sm:col-span-2 flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320]">
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">Clinician Duty Roster Status</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      When On Duty, worsening sensor alerts from patients may randomly route private call alarms to you.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOnDuty((prev) => !prev)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      onDuty
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {onDuty ? 'On Duty (Active)' : 'Off Duty'}
                  </button>
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Preferred Language
                </label>
                <div className="relative">
                  <Globe size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.nativeLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Interests Tag Selector */}
            <div className="space-y-3 pt-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Interests &amp; Topics (Powers Chat Interest Delivery)
              </label>
              <div className="flex flex-wrap gap-2">
                {allInterestOptions.map((tag) => {
                  const selected = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                          : 'bg-slate-50 dark:bg-[#0b1320] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {selected && <Check size={12} />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 max-w-md pt-1">
                <input
                  type="text"
                  value={customInterest}
                  onChange={(e) => setCustomInterest(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomInterest();
                    }
                  }}
                  placeholder="Add custom interest tag..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomInterest}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Add</span>
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 shadow-md"
              >
                <Save size={16} />
                <span>{isSavingProfile ? 'Saving Changes...' : 'Save Profile Changes'}</span>
              </button>
            </div>
          </section>
        </form>

        {/* SECTION 2: Security & Enclave Vault */}
        <section className="bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-6 shadow-sm">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck size={18} className="text-blue-500" />
              <span>Security & Enclave Vault</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Protect your clinical sign-in with password controls, multi-factor authentication, and emergency recovery keys.
            </p>
          </div>

          {/* Change Password Form */}
          <div className="space-y-4 max-w-lg">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Change Password
            </h4>
            {isGuest ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Guest exploration accounts do not require password management.
              </p>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0b1320] text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isChangingPassword}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  {isChangingPassword ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            )}
          </div>

          {/* 2FA & Backup Keys Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0b1320] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Two-Factor Authentication
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Status: <strong className={mfaEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}>{mfaEnabled ? 'Active' : 'Disabled'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTwoFactorModal(true)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                {mfaEnabled ? 'Configure 2FA' : 'Enable 2FA'}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0b1320] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Backup Recovery Keys
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {remainingCodesCount !== null ? `${remainingCodesCount} keys active` : 'Emergency access codes'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('recovery_keys_section');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                View Keys
              </button>
            </div>
          </div>

          {/* Recovery Keys Section */}
          {!isGuest && (
            <div id="recovery_keys_section" className="p-4 rounded-xl bg-slate-50 dark:bg-[#0b1320] border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <KeyRound size={14} className="text-amber-500" />
                    <span>Rotate Emergency Recovery Keys</span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Generate brand new one-time emergency backup keys (invalidates previous keys).
                  </p>
                </div>
              </div>

              <form onSubmit={handleRegenerateCodes} className="flex flex-wrap items-center gap-2 max-w-md">
                <input
                  type="password"
                  value={regenPassword}
                  onChange={(e) => setRegenPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isRegeneratingCodes}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw size={14} className={isRegeneratingCodes ? 'animate-spin' : ''} />
                  <span>{isRegeneratingCodes ? 'Rotating...' : 'Rotate Keys'}</span>
                </button>
              </form>

              {generatedCodes.length > 0 && (
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs text-slate-800 dark:text-slate-200">
                    {generatedCodes.map((code) => (
                      <div
                        key={code}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center"
                      >
                        {code}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCopyCodes}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                    >
                      {copiedCodes ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedCodes ? 'Copied' : 'Copy Keys'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCodes}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                    >
                      <Download size={14} />
                      <span>Download (.txt)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* SECTION 3: Plan & Storage Quota Summary */}
        <section className="bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Crown size={18} className="text-amber-500" />
                <span>Subscription & Storage Quota</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Current active plan and remaining consultation credits.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowUpgradeModal(true)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
            >
              Upgrade Plan
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0b1320] border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Account ID</p>
              <p className="text-xs font-mono font-semibold text-slate-900 dark:text-white mt-1 truncate">
                {user?.id || '—'}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0b1320] border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">SMS Credits Balance</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                {user?.smsCredits ?? 25} Credits
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0b1320] border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Secure Storage Quota</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                {formatStorageQuota(user?.storageQuotaBytes)}
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Two-Factor Modal */}
      <TwoFactorModal
        isOpen={showTwoFactorModal}
        onClose={() => setShowTwoFactorModal(false)}
        mode={mfaEnabled ? 'verify' : 'setup'}
        userEmail={user?.email}
        userPhone={phone || user?.phone}
        onVerifySuccess={() => {
          setShowTwoFactorModal(false);
          notify('Two-factor authentication verified.', 'success');
        }}
        onSetupComplete={(enabled, _secret, codes) => {
          setMfaEnabled(enabled);
          if (enabled) {
            localStorage.setItem('doctorian_2fa_enabled', 'true');
            if (Array.isArray(codes) && codes.length > 0) {
              setGeneratedCodes(codes);
            }
          } else {
            localStorage.removeItem('doctorian_2fa_enabled');
          }
          if (user) {
            onUpdate({ ...user, mfaEnabled: enabled });
          }
          setShowTwoFactorModal(false);
          notify(
            enabled ? 'Two-factor authentication enabled successfully.' : 'Two-factor authentication disabled.',
            'success'
          );
        }}
      />

      {/* Upgrade / Plan Modal */}
      {showUpgradeModal && (
        <UpgradeModal
          user={user}
          onClose={() => setShowUpgradeModal(false)}
          onUpdate={(updated) => {
            onUpdate(updated);
            setShowUpgradeModal(false);
          }}
        />
      )}
    </div>
  );
};
