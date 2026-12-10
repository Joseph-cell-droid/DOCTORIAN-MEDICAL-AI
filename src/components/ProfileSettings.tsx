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
  Upload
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

type AccountTab = 'profile' | 'security' | 'subscription';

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
  const [activeTab, setActiveTab] = useState<AccountTab>('profile');

  // Profile fields
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [photoURL, setPhotoURL] = useState(user?.photoURL || '');
  const [phone, setPhone] = useState(user?.phone || '');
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
    setAddress(user.address || '');
    setFacility(user.facility || (user as any).hospitalAffiliation || '');
    setSpecialty(user.specialty || (user as any).doctorDetails?.specialty || '');
    setInterests(Array.isArray(user.interests) ? user.interests : []);
    if (user.preferredLanguage) {
      setSelectedLanguage(user.preferredLanguage);
    }
    if (typeof user.mfaEnabled === 'boolean') {
      setMfaEnabled(user.mfaEnabled);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    if (activeTab === 'security' && user && !String(user.id).startsWith('guest-')) {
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
  }, [activeTab, user]);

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
    notify('Profile photo captured. Save changes to update your account.', 'info');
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
        notify('Photo ready. Click Save Changes to update your account.', 'info');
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
      const updated = await api.auth.updateProfile({
        displayName: displayName.trim(),
        photoURL: photoURL || undefined,
        phone: phone.trim(),
        address: address.trim(),
        facility: facility.trim(),
        specialty: specialty.trim(),
        interests,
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
        address: updated.address ?? address.trim(),
        facility: updated.facility ?? facility.trim(),
        specialty: updated.specialty ?? specialty.trim(),
        interests: Array.isArray(updated.interests) ? updated.interests : interests,
        preferredLanguage: updated.preferredLanguage || selectedLanguage
      });

      notify('Account details updated.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to save account details.', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      notify('Enter both your current and new password.', 'error');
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
      notify('Password updated successfully.', 'success');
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
      notify('New recovery keys generated. Store them somewhere safe.', 'success');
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
      notify('Recovery keys copied.', 'success');
    } catch {
      notify('Could not copy keys.', 'error');
    }
  };

  const handleDownloadCodes = () => {
    if (generatedCodes.length === 0) return;
    const text = [
      'Account Recovery Keys',
      `Account: ${user?.email || ''}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      ...generatedCodes
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'account-recovery-keys.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  const isGuest = !user || String(user.id).startsWith('guest-');
  const allInterestOptions = Array.from(
    new Set([...SUGGESTED_INTERESTS, ...interests])
  );

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-[#0b1320] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#111b2b]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
                Account
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Profile, address & interests, security, and subscription
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Account Summary Header */}
        <section className="bg-white dark:bg-[#111b2b] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center">
              {photoURL ? (
                <img
                  src={photoURL}
                  alt={displayName || 'Account avatar'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User size={26} className="text-slate-400" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                {displayName || user?.displayName || 'Account User'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                {user?.email || 'No email linked'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 capitalize">
                Role: {user?.role || 'member'}
                {address ? ` · ${address}` : ''}
              </p>
            </div>
          </div>

          {/* Account Tab Switcher */}
          <nav
            aria-label="Account sections"
            className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1 w-full sm:w-auto"
          >
            {(
              [
                { id: 'profile', label: 'Profile' },
                { id: 'security', label: 'Security' },
                { id: 'subscription', label: 'Plan & Usage' }
              ] as Array<{ id: AccountTab; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#1c2940] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </section>

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-6">
            {/* Avatar Controls */}
            <section className="bg-white dark:bg-[#111b2b] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Profile Photo
              </h3>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs sm:text-sm font-medium cursor-pointer"
                >
                  <Upload size={15} />
                  <span>Upload Photo</span>
                </button>
                <button
                  type="button"
                  onClick={isCameraOpen ? stopCamera : startCamera}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs sm:text-sm font-medium cursor-pointer"
                >
                  <Camera size={15} />
                  <span>{isCameraOpen ? 'Cancel Camera' : 'Take Photo'}</span>
                </button>
                {photoURL && (
                  <button
                    type="button"
                    onClick={() => setPhotoURL('')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              {isCameraOpen && (
                <div className="pt-2 space-y-3 max-w-xs">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full aspect-square object-cover rounded-lg bg-slate-900 border border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={captureCameraPhoto}
                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
                  >
                    Capture Snapshot
                  </button>
                </div>
              )}
            </section>

            {/* Personal & Contact Details */}
            <section className="bg-white dark:bg-[#111b2b] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Personal & Contact Details
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Your address and interests determine which local and topic-based group messages reach your account.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      readOnly
                      value={user?.email || ''}
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/60 text-sm text-slate-500 dark:text-slate-400 cursor-not-allowed"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+256 700 000000"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Address / District
                  </label>
                  <div className="relative">
                    <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g. Kampala, Wakiso, Mbale"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Facility / Affiliation
                  </label>
                  <div className="relative">
                    <Building2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={facility}
                      onChange={(e) => setFacility(e.target.value)}
                      placeholder="Clinic, hospital, or community"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Specialty / Role Focus
                  </label>
                  <div className="relative">
                    <Stethoscope size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="e.g. General Practice, Community Care"
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Preferred Language
                  </label>
                  <div className="relative">
                    <Globe size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <select
                      value={selectedLanguage}
                      onChange={(e) => setSelectedLanguage(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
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
            </section>

            {/* Interests */}
            <section className="bg-white dark:bg-[#111b2b] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Interests & Group Topics
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Select topics you follow so targeted group messages reach you.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {allInterestOptions.map((tag) => {
                  const selected = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {selected && <Check size={12} />}
                      <span>{tag}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 max-w-md">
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
                  placeholder="Add custom interest..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
                <button
                  type="button"
                  onClick={handleAddCustomInterest}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white text-xs sm:text-sm font-medium cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Add</span>
                </button>
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                <Save size={16} />
                <span>{isSavingProfile ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        )}

        {/* SECURITY TAB */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            {/* Password Change */}
            <section className="bg-white dark:bg-[#111b2b] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Lock size={16} className="text-slate-500" />
                  <span>Change Password</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Update the password used to sign in to your account.
                </p>
              </div>

              {isGuest ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sign in with a registered account to manage passwords and recovery keys.
                </p>
              ) : (
                <form onSubmit={handleChangePassword} className="space-y-3 max-w-md">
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
                        className="w-full px-3 py-2 pr-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label="Toggle current password visibility"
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
                        placeholder="Minimum 8 characters"
                        className="w-full px-3 py-2 pr-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        aria-label="Toggle new password visibility"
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
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-60"
                  >
                    {isChangingPassword ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              )}
            </section>

            {/* Two-Factor Authentication */}
            <section className="bg-white dark:bg-[#111b2b] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck size={16} className="text-emerald-600" />
                  <span>Two-Factor Authentication</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Status: <strong className="text-slate-700 dark:text-slate-200">{mfaEnabled ? 'Enabled' : 'Not configured'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTwoFactorModal(true)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium cursor-pointer self-start sm:self-auto"
              >
                {mfaEnabled ? 'Manage 2FA' : 'Set Up 2FA'}
              </button>
            </section>

            {/* Emergency Backup Recovery Keys */}
            {!isGuest && (
              <section className="bg-white dark:bg-[#111b2b] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <KeyRound size={16} className="text-slate-500" />
                      <span>Backup Recovery Keys</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {remainingCodesCount !== null
                        ? `${remainingCodesCount} unused recovery key${remainingCodesCount === 1 ? '' : 's'} remaining on your account.`
                        : 'One-time recovery keys in case you lose access to your authenticator.'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleRegenerateCodes} className="flex flex-wrap items-center gap-2 max-w-md">
                  <input
                    type="password"
                    value={regenPassword}
                    onChange={(e) => setRegenPassword(e.target.value)}
                    placeholder="Enter current password to rotate keys"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isRegeneratingCodes}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw size={14} className={isRegeneratingCodes ? 'animate-spin' : ''} />
                    <span>{isRegeneratingCodes ? 'Generating...' : 'Rotate Keys'}</span>
                  </button>
                </form>

                {generatedCodes.length > 0 && (
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs text-slate-800 dark:text-slate-200">
                      {generatedCodes.map((code) => (
                        <div
                          key={code}
                          className="px-2.5 py-1.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center"
                        >
                          {code}
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleCopyCodes}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                      >
                        {copiedCodes ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedCodes ? 'Copied' : 'Copy All'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadCodes}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                      >
                        <Download size={13} />
                        <span>Download (.txt)</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* SUBSCRIPTION & ACCOUNT USAGE TAB */}
        {activeTab === 'subscription' && (
          <section className="bg-white dark:bg-[#111b2b] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <Crown size={18} className="text-amber-500" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {formatPlanLabel(user?.subscriptionTier)} Plan
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Manage your account tier, consultation credits, and SMS balance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(true)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-medium cursor-pointer self-start sm:self-auto"
              >
                Manage Plan
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Account ID</p>
                <p className="text-sm font-mono font-medium text-slate-900 dark:text-white mt-1 truncate">
                  {user?.id || '—'}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">SMS Credits</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {user?.smsCredits ?? 25}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Account Storage</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {formatStorageQuota(user?.storageQuotaBytes)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span>Account Status: {user?.status || 'active'}</span>
              {user?.createdAt && (
                <span>Member since {new Date(user.createdAt).toLocaleDateString()}</span>
              )}
            </div>
          </section>
        )}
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
            enabled ? 'Two-factor authentication enabled.' : 'Two-factor authentication disabled.',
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
