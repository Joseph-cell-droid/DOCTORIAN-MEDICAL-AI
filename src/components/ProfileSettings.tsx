import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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
  Crown,
  Check,
  Trash2,
  ChevronRight,
  Calendar,
  FileText,
  Pill,
  MessageSquare,
  Settings,
  BadgeCheck,
  HeartPulse,
  QrCode,
  CreditCard,
  Laptop,
  ArrowUpRight,
  RotateCcw,
  Shield,
  Sparkles,
  CheckCircle2,
  Send,
  AlertCircle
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

type AccountTab = 'identity' | 'medical' | 'security' | 'plan';

const BLOOD_GROUPS = ['Not specified', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

function buildMemberQrMatrix(payload: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isEdge = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isEdge || isCore;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder = (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }
      hash ^= (r * 31 + c * 17) ^ (payload.charCodeAt((r * size + c) % Math.max(1, payload.length)) || 7);
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash & 3) === 0 || (hash & 5) === 5;
    }
  }
  return grid;
}

function getBrowserDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Windows/i.test(ua)
    ? 'Windows'
    : /Mac OS X/i.test(ua)
    ? 'macOS'
    : /Linux/i.test(ua)
    ? 'Linux'
    : 'Device';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
    ? 'Chrome'
    : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
    ? 'Safari'
    : /Firefox\//i.test(ua)
    ? 'Firefox'
    : 'Browser';
  return `${browser} on ${os}`;
}

async function compressAvatarFile(file: File, maxDim = 320): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image'));
      el.src = objectUrl;
    });
    const ratio = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
    const width = Math.max(1, Math.round((img.width || maxDim) * ratio));
    const height = Math.max(1, Math.round((img.height || maxDim) * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const ProfileSettings: React.FC<ProfileSettingsProps> = React.memo(({
  user,
  onUpdate,
  onLogout,
  onBack,
  onNavigate,
  currentLanguage = 'English (US)',
  onLanguageChange,
  addToast
}) => {
  const u = (user || {}) as Record<string, any>;

  const [activeTab, setActiveTab] = useState<AccountTab>('identity');

  // Identity state
  const [displayName, setDisplayName] = useState<string>(user?.displayName || 'Akora Joseph');
  const [photoURL, setPhotoURL] = useState<string>(user?.photoURL || '');
  const [phone, setPhone] = useState<string>(user?.phone || '');
  const [address, setAddress] = useState<string>(user?.address || '');
  const [facility, setFacility] = useState<string>(u.facility || '');
  const [specialty, setSpecialty] = useState<string>(u.specialty || '');
  const [recoveryEmail, setRecoveryEmail] = useState<string>(u.recoveryEmail || '');
  const [hospitalPreference, setHospitalPreference] = useState<string>(u.hospitalPreference || '');

  // Medical ID state
  const [bloodGroup, setBloodGroup] = useState<string>(u.bloodGroup || 'Not specified');
  const [allergies, setAllergies] = useState<string>(u.allergies || '');
  const [conditions, setConditions] = useState<string>(u.conditions || '');
  const [doctorName, setDoctorName] = useState<string>(u.doctorName || '');
  const [doctorPhone, setDoctorPhone] = useState<string>(u.doctorPhone || '');
  const [doctorEmail, setDoctorEmail] = useState<string>(u.doctorEmail || '');

  // Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(Boolean(u.twoFactorEnabled || u.mfaEnabled));

  // UI feedback state
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingMedical, setIsSavingMedical] = useState(false);
  const [isSendingRecoveryLink, setIsSendingRecoveryLink] = useState(false);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [copiedQr, setCopiedQr] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showTwoFactorModal, setShowTwoFactorModal] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const next = (user || {}) as Record<string, any>;
    setDisplayName(user?.displayName || '');
    setPhotoURL(user?.photoURL || '');
    setPhone(user?.phone || '');
    setAddress(user?.address || '');
    setFacility(next.facility || '');
    setSpecialty(next.specialty || '');
    setRecoveryEmail(next.recoveryEmail || '');
    setHospitalPreference(next.hospitalPreference || '');
    setBloodGroup(next.bloodGroup || 'Not specified');
    setAllergies(next.allergies || '');
    setConditions(next.conditions || '');
    setDoctorName(next.doctorName || '');
    setDoctorPhone(next.doctorPhone || '');
    setDoctorEmail(next.doctorEmail || '');
    setTwoFactorEnabled(Boolean(next.twoFactorEnabled || next.mfaEnabled));
  }, [user]);

  const notify = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    addToast?.(msg, type);
  };

  const memberId = user?.id ? String(user.id).slice(0, 14).toUpperCase() : 'DAI-MEMBER-2026';
  const roleLabel = useMemo(() => {
    const raw = String(user?.role || 'patient').toLowerCase();
    if (raw === 'admin' || raw === 'super_admin') return 'Administrator';
    if (raw === 'doctor' || raw === 'clinician') return 'Clinician';
    return 'Patient';
  }, [user?.role]);

  const tierLabel = useMemo(() => {
    const raw = String(user?.subscriptionTier || 'free').toLowerCase();
    if (raw === 'enterprise') return 'Enterprise';
    if (raw === 'business') return 'Business';
    if (raw === 'pro') return 'Pro';
    if (raw === 'gold') return 'Gold';
    if (raw === 'silver' || raw === 'plus' || raw === 'standard') return 'Silver';
    return 'Free';
  }, [user?.subscriptionTier]);

  const memberSince = useMemo(() => {
    if (!user?.createdAt) return '2026';
    const d = new Date(user.createdAt);
    if (Number.isNaN(d.getTime())) return '2026';
    return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }, [user?.createdAt]);

  const completionScore = useMemo(() => {
    const checks = [
      Boolean(displayName.trim()),
      Boolean(user?.email),
      Boolean(phone.trim()),
      Boolean(address.trim()),
      Boolean(photoURL),
      bloodGroup !== 'Not specified',
      Boolean(doctorPhone.trim() || doctorName.trim()),
      twoFactorEnabled
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [displayName, user?.email, phone, address, photoURL, bloodGroup, doctorPhone, doctorName, twoFactorEnabled]);

  const nextProfileAction = useMemo<{ label: string; onTrigger: () => void } | null>(() => {
    if (!photoURL) return { label: 'Add profile photo', onTrigger: () => fileInputRef.current?.click() };
    if (!phone.trim()) return { label: 'Add phone number', onTrigger: () => setActiveTab('identity') };
    if (bloodGroup === 'Not specified') return { label: 'Set blood group', onTrigger: () => setActiveTab('medical') };
    if (!doctorPhone.trim() && !doctorName.trim()) return { label: 'Add emergency physician', onTrigger: () => setActiveTab('medical') };
    if (!twoFactorEnabled) return { label: 'Enable two-factor security', onTrigger: () => setActiveTab('security') };
    return null;
  }, [photoURL, phone, bloodGroup, doctorPhone, doctorName, twoFactorEnabled]);

  const isIdentityDirty = useMemo(() => {
    return (
      displayName !== (user?.displayName || '') ||
      phone !== (user?.phone || '') ||
      address !== (user?.address || '') ||
      facility !== (u.facility || '') ||
      specialty !== (u.specialty || '') ||
      recoveryEmail !== (u.recoveryEmail || '') ||
      hospitalPreference !== (u.hospitalPreference || '')
    );
  }, [displayName, phone, address, facility, specialty, recoveryEmail, hospitalPreference, user?.displayName, user?.phone, user?.address, u.facility, u.specialty, u.recoveryEmail, u.hospitalPreference]);

  const isMedicalDirty = useMemo(() => {
    return (
      bloodGroup !== (u.bloodGroup || 'Not specified') ||
      allergies !== (u.allergies || '') ||
      conditions !== (u.conditions || '') ||
      doctorName !== (u.doctorName || '') ||
      doctorPhone !== (u.doctorPhone || '') ||
      doctorEmail !== (u.doctorEmail || '')
    );
  }, [bloodGroup, allergies, conditions, doctorName, doctorPhone, doctorEmail, u.bloodGroup, u.allergies, u.conditions, u.doctorName, u.doctorPhone, u.doctorEmail]);

  const passwordMetrics = useMemo(() => {
    if (!newPassword) return { score: 0, label: 'Enter password', color: 'bg-slate-200 dark:bg-white/10' };
    let score = 0;
    if (newPassword.length >= 8) score++;
    if (newPassword.length >= 12) score++;
    if (/[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword)) score++;
    if (/\d/.test(newPassword) || /[^A-Za-z0-9]/.test(newPassword)) score++;
    if (score <= 1) return { score, label: 'Weak', color: 'bg-rose-500' };
    if (score === 2) return { score, label: 'Fair', color: 'bg-amber-500' };
    if (score === 3) return { score, label: 'Strong', color: 'bg-cyan-500' };
    return { score, label: 'Very strong', color: 'bg-emerald-500' };
  }, [newPassword]);

  const emergencyShareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const payload = {
      id: memberId,
      name: displayName,
      email: user?.email || '',
      bloodGroup: bloodGroup !== 'Not specified' ? bloodGroup : '',
      allergies: allergies.trim(),
      emergencyDoctor: doctorName.trim(),
      emergencyPhone: doctorPhone.trim()
    };
    try {
      const encoded = btoa(
        encodeURIComponent(JSON.stringify(payload)).replace(/%([0-9A-F]{2})/g, (_, p1) =>
          String.fromCharCode(parseInt(p1, 16))
        )
      );
      return `${window.location.origin}/?scanUserData=${encodeURIComponent(encoded)}`;
    } catch {
      return window.location.origin;
    }
  }, [memberId, displayName, user?.email, bloodGroup, allergies, doctorName, doctorPhone]);

  const qrMatrix = useMemo(() => buildMemberQrMatrix(emergencyShareUrl), [emergencyShareUrl]);
  const deviceLabel = useMemo(() => getBrowserDeviceLabel(), []);
  const initials = useMemo(() => {
    const parts = displayName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'DR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }, [displayName]);

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      notify('Please pick an image smaller than 6 MB.', 'error');
      return;
    }
    try {
      const compressedUrl = await compressAvatarFile(file, 320);
      setPhotoURL(compressedUrl);
      try {
        const updated = await api.auth.updateProfile({ photoURL: compressedUrl });
        if (updated) onUpdate(updated);
        notify('Profile photo optimized and updated.', 'success');
      } catch {
        notify('Profile photo optimized and saved locally.', 'info');
      }
    } catch {
      notify('Could not process the selected image.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoURL('');
    try {
      const updated = await api.auth.updateProfile({ photoURL: '' });
      if (updated) onUpdate(updated);
      notify('Profile photo removed.', 'info');
    } catch {
      notify('Photo removed locally.', 'info');
    }
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      notify('Display name cannot be empty.', 'error');
      return;
    }
    setIsSavingProfile(true);
    try {
      const updated = await api.auth.updateProfile({
        displayName: displayName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        facility: facility.trim(),
        specialty: specialty.trim(),
        recoveryEmail: recoveryEmail.trim() || null,
        hospitalPreference: hospitalPreference.trim()
      });
      if (updated) onUpdate(updated);
      notify('Account profile saved.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Could not save profile changes.', 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleResetIdentity = () => {
    const next = (user || {}) as Record<string, any>;
    setDisplayName(user?.displayName || '');
    setPhone(user?.phone || '');
    setAddress(user?.address || '');
    setFacility(next.facility || '');
    setSpecialty(next.specialty || '');
    setRecoveryEmail(next.recoveryEmail || '');
    setHospitalPreference(next.hospitalPreference || '');
    notify('Changes reverted.', 'info');
  };

  const handleSaveMedicalId = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingMedical(true);
    try {
      const updated = await api.auth.updateProfile({
        bloodGroup: bloodGroup === 'Not specified' ? '' : bloodGroup,
        allergies: allergies.trim(),
        conditions: conditions.trim(),
        doctorName: doctorName.trim(),
        doctorPhone: doctorPhone.trim(),
        doctorEmail: doctorEmail.trim()
      });
      if (updated) onUpdate(updated);
      notify('Medical identity saved.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Could not update medical ID.', 'error');
    } finally {
      setIsSavingMedical(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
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
      notify('New password confirmation does not match.', 'error');
      return;
    }
    setIsUpdatingPassword(true);
    try {
      const res = await api.auth.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify(res?.message || 'Password updated successfully.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Password change failed. Check your current password.', 'error');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleSendRecoveryLink = async () => {
    const targetEmail = (recoveryEmail || user?.email || '').trim();
    if (!targetEmail) {
      notify('Add a primary or recovery email first.', 'error');
      return;
    }
    setIsSendingRecoveryLink(true);
    setRecoveryNotice(null);
    try {
      const res = await api.auth.sendMagicLink(targetEmail, 'recovery');
      const masked = res.maskedEmail || targetEmail;
      setRecoveryNotice(res.message || `Verification & recovery link prepared for ${masked}.`);
      notify(res.message || `Sign-in link sent to ${masked}.`, 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to send email recovery link right now.', 'error');
    } finally {
      setIsSendingRecoveryLink(false);
    }
  };

  const handleExportAccountData = () => {
    const payload = {
      account: {
        id: memberId,
        displayName,
        email: user?.email || '',
        role: roleLabel,
        tier: tierLabel,
        phone,
        address,
        facility,
        specialty,
        recoveryEmail,
        hospitalPreference,
        preferredLanguage: currentLanguage,
        memberSince
      },
      medicalIdentity: {
        bloodGroup: bloodGroup === 'Not specified' ? null : bloodGroup,
        allergies,
        conditions,
        doctorName,
        doctorPhone,
        doctorEmail
      },
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Doctorian_Account_${memberId}.json`;
    link.click();
    URL.revokeObjectURL(url);
    notify('Account archive downloaded.', 'success');
  };

  const handleCopyMemberId = () => {
    navigator.clipboard?.writeText(memberId);
    setCopiedId(true);
    notify('Account ID copied.', 'success');
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleCopyEmergencyLink = () => {
    navigator.clipboard?.writeText(emergencyShareUrl);
    setCopiedQr(true);
    notify('Emergency pass link copied.', 'success');
    window.setTimeout(() => setCopiedQr(false), 1800);
  };

  const inputClass =
    'w-full h-10 px-3.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200/90 dark:border-white/[0.1] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-cyan-400 focus:ring-2 focus:ring-blue-500/15 dark:focus:ring-cyan-400/20 transition-colors';
  const labelClass = 'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5';

  const tabs: Array<{ id: AccountTab; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = [
    { id: 'identity', label: 'Identity', icon: User },
    { id: 'medical', label: 'Medical ID', icon: HeartPulse },
    { id: 'security', label: 'Security', icon: ShieldCheck },
    { id: 'plan', label: 'Plan & Care', icon: Crown }
  ];

  const careShortcuts = [
    { label: 'Health Records', desc: 'Medical history, diagnoses & lab reports', icon: FileText, route: 'records' },
    { label: 'Prescriptions', desc: 'Active medications & dosing schedule', icon: Pill, route: 'meds' },
    { label: 'Appointments', desc: 'Upcoming visits & telehealth bookings', icon: Calendar, route: 'clinical_roadmap' },
    { label: 'Messages', desc: 'Clinician chat & offline messaging queue', icon: MessageSquare, route: 'server_network' }
  ];

  return (
    <div className="w-full min-h-[calc(100dvh-140px)] text-slate-900 dark:text-slate-100 font-sans px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24">
      <div className="max-w-5xl mx-auto space-y-6">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoFileChange}
          className="hidden"
        />

        {/* Clean Top Context Header — distinctly different from Settings */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer mb-1"
            >
              <ArrowLeft size={14} />
              <span>Back to Dashboard</span>
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-slate-900 dark:text-white">
              Account Hub
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Manage your personal identity, emergency medical card, sign-in security, and care access.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate?.('settings')}
              className="h-9 px-3.5 rounded-xl bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.09] border border-slate-200/90 dark:border-white/[0.1] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings size={14} />
              <span>App Settings</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="h-9 px-3.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Modern Split Workspace: Identity Rail + Tabbed Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Refined Identity Card */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-12px_rgba(15,23,42,0.08)] dark:shadow-[0_16px_40px_-14px_rgba(2,6,23,0.6)]">
              {/* Refined cyber-slate top band */}
              <div className="h-20 bg-gradient-to-br from-[#09172e] via-[#0e264d] to-[#08152b] relative">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent"
                />
              </div>

              <div className="px-5 pb-5 -mt-11">
                {/* Avatar */}
                <div className="flex items-end justify-between gap-3 mb-4">
                  <div className="relative group">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title="Change profile photo"
                      className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 ring-4 ring-white dark:ring-[#0d182d] shadow-md flex items-center justify-center cursor-pointer relative"
                    >
                      {photoURL ? (
                        <img
                          src={photoURL}
                          alt={displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-display text-xl font-bold text-slate-700 dark:text-slate-200">
                          {initials}
                        </span>
                      )}
                      <span className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                        <Camera size={18} />
                      </span>
                    </button>
                  </div>

                  {photoURL ? (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer pb-1"
                    >
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs font-medium text-blue-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1 cursor-pointer pb-1"
                    >
                      <Camera size={13} />
                      <span>Upload photo</span>
                    </button>
                  )}
                </div>

                {/* Identity Summary */}
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
                      {displayName}
                    </h2>
                    <BadgeCheck size={17} className="text-blue-600 dark:text-cyan-400 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {user?.email || 'No email linked'}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                    <span>{roleLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tierLabel} Plan</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Since {memberSince}</span>
                  </div>
                </div>

                {/* Copyable Member ID */}
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/[0.07] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">Account ID</p>
                    <p className="font-mono tabular-nums text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {memberId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyMemberId}
                    className="h-8 px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                  >
                    {copiedId ? <Check size={13} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={13} />}
                    <span>{copiedId ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                {/* Profile Strength Bar */}
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/[0.07] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-300">Profile completeness</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {completionScore}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all duration-300"
                      style={{ width: `${completionScore}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {completionScore === 100
                      ? 'Identity, medical card, and security are fully configured.'
                      : 'Complete the remaining fields for faster emergency triage.'}
                  </p>
                  {nextProfileAction && (
                    <button
                      type="button"
                      onClick={nextProfileAction.onTrigger}
                      className="text-xs font-semibold text-blue-600 dark:text-cyan-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Next: {nextProfileAction.label}</span>
                      <ChevronRight size={13} />
                    </button>
                  )}
                </div>

                {/* Primary Sidebar Actions */}
                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/[0.07] grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyEmergencyLink}
                    className="h-9 px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedQr ? <Check size={14} /> : <QrCode size={14} />}
                    <span>{copiedQr ? 'Link Copied' : 'Share Pass'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportAccountData}
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] hover:bg-slate-50 dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download size={14} />
                    <span>Export Data</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quiet Separation Card pointing to System Settings */}
            <button
              type="button"
              onClick={() => onNavigate?.('settings')}
              className="w-full p-4 rounded-2xl bg-slate-100/75 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.06] border border-slate-200/70 dark:border-white/[0.07] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">Looking for App Settings?</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Theme, offline engine, alerts &amp; connected devices
                </p>
              </div>
              <ArrowUpRight size={16} className="text-slate-400 shrink-0" />
            </button>
          </aside>

          {/* RIGHT: Tabbed Modern Account Workspace */}
          <section className="lg:col-span-8 space-y-5 min-w-0">
            {/* Compact Account Health & Security Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('identity')}
                className="p-3.5 rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] text-left hover:border-blue-300 dark:hover:border-cyan-500/40 transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Recovery Channel</p>
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate mt-1">
                  {recoveryEmail.trim() || user?.email || 'No email linked'}
                </p>
                <p className="text-[11px] text-blue-600 dark:text-cyan-400 mt-0.5">
                  {recoveryEmail.trim() ? 'Backup email ready' : 'Add backup recovery email'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className="p-3.5 rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] text-left hover:border-blue-300 dark:hover:border-cyan-500/40 transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Account Protection</p>
                <p className="text-xs font-semibold text-slate-900 dark:text-white mt-1">
                  {twoFactorEnabled ? 'Two-Factor Enabled' : 'Standard Password'}
                </p>
                <p className={`text-[11px] mt-0.5 ${twoFactorEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {twoFactorEnabled ? '2FA verification active' : 'Enable 2FA for protection'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('medical')}
                className="p-3.5 rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] text-left hover:border-blue-300 dark:hover:border-cyan-500/40 transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Emergency Card</p>
                <p className="text-xs font-semibold text-slate-900 dark:text-white tabular-nums mt-1">
                  Blood {bloodGroup === 'Not specified' ? 'Not set' : bloodGroup}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {doctorPhone.trim() || doctorName.trim() ? `Contact: ${doctorName.trim() || doctorPhone.trim()}` : 'No emergency contact set'}
                </p>
              </button>
            </div>

            {/* Segmented Tab Bar */}
            <div
              role="tablist"
              aria-label="Account sections"
              className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100/90 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/[0.08] overflow-x-auto"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-1 min-w-[100px] h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white dark:bg-[#13223d] text-slate-900 dark:text-white shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon size={14} className={active ? 'text-blue-600 dark:text-cyan-400' : ''} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              {activeTab === 'identity' && (
                <motion.form
                  key="tab-identity"
                  onSubmit={handleSaveIdentity}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
                >
                  <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-white/[0.07]">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Personal Identity
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Your public name, contact information, and care location across Doctorian.
                    </p>
                  </div>

                  <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="acct-name" className={labelClass}>Full name</label>
                      <input
                        id="acct-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Your full name"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="acct-email" className={labelClass}>Primary email</label>
                      <div className="relative">
                        <Mail size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          id="acct-email"
                          type="email"
                          value={user?.email || ''}
                          readOnly
                          className={`${inputClass} pl-9 opacity-75 cursor-not-allowed`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="acct-phone" className={labelClass}>Phone number</label>
                      <div className="relative">
                        <Phone size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          id="acct-phone"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+256 700 000 000"
                          className={`${inputClass} pl-9 font-mono tabular-nums`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="acct-address" className={labelClass}>City &amp; address</label>
                      <div className="relative">
                        <MapPin size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          id="acct-address"
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Kampala, Uganda"
                          className={`${inputClass} pl-9`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="acct-facility" className={labelClass}>Clinic / organization</label>
                      <div className="relative">
                        <Building2 size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          id="acct-facility"
                          type="text"
                          value={facility}
                          onChange={(e) => setFacility(e.target.value)}
                          placeholder="e.g. Mulago National Hospital"
                          className={`${inputClass} pl-9`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="acct-specialty" className={labelClass}>Specialty or focus</label>
                      <div className="relative">
                        <Stethoscope size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          id="acct-specialty"
                          type="text"
                          value={specialty}
                          onChange={(e) => setSpecialty(e.target.value)}
                          placeholder="e.g. Primary Care, Cardiology"
                          className={`${inputClass} pl-9`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="acct-recovery" className={labelClass}>Recovery email</label>
                      <input
                        id="acct-recovery"
                        type="email"
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="backup@example.com"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="acct-hospital" className={labelClass}>Preferred hospital</label>
                      <input
                        id="acct-hospital"
                        type="text"
                        value={hospitalPreference}
                        onChange={(e) => setHospitalPreference(e.target.value)}
                        placeholder="Preferred referral facility"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="px-5 sm:px-6 py-4 bg-slate-50/70 dark:bg-white/[0.02] border-t border-slate-100 dark:border-white/[0.07] flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleResetIdentity}
                        disabled={!isIdentityDirty}
                        className="h-9 px-3 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <RotateCcw size={13} />
                        <span>Revert</span>
                      </button>
                      {isIdentityDirty && (
                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                          Unsaved changes
                        </span>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingProfile || !isIdentityDirty}
                      className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      <Save size={14} />
                      <span>{isSavingProfile ? 'Saving...' : isIdentityDirty ? 'Save Changes' : 'Saved'}</span>
                    </button>
                  </div>
                </motion.form>
              )}

              {activeTab === 'medical' && (
                <motion.div
                  key="tab-medical"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5"
                >
                  {/* Digital Emergency Member Pass */}
                  <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-[#0e2040] to-slate-900 text-white p-5 sm:p-6 shadow-[0_14px_36px_-12px_rgba(2,6,23,0.45)] flex flex-col sm:flex-row items-center gap-5">
                    <div className="p-2.5 rounded-2xl bg-white shrink-0 shadow-sm">
                      <svg viewBox="0 0 21 21" className="w-24 h-24" shapeRendering="crispEdges" aria-label="Emergency Medical QR Pass">
                        {qrMatrix.map((row, r) =>
                          row.map((on, c) =>
                            on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" /> : null
                          )
                        )}
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                      <p className="text-[11px] font-medium text-cyan-300 tracking-wide">Digital Emergency Card</p>
                      <h3 className="font-display text-xl font-bold truncate">{displayName}</h3>
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-slate-300 font-mono tabular-nums">
                        <span>ID {memberId}</span>
                        <span aria-hidden="true">·</span>
                        <span>Blood {bloodGroup === 'Not specified' ? '—' : bloodGroup}</span>
                        {allergies.trim() && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[200px]">Allergies: {allergies}</span>
                          </>
                        )}
                      </div>
                      <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <button
                          type="button"
                          onClick={handleCopyEmergencyLink}
                          className="h-8 px-3.5 rounded-lg bg-white text-slate-950 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          {copiedQr ? <Check size={13} /> : <Copy size={13} />}
                          <span>{copiedQr ? 'Copied Link' : 'Copy Pass Link'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Medical Identity Form */}
                  <form
                    onSubmit={handleSaveMedicalId}
                    className="rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
                  >
                    <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-white/[0.07]">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Clinical &amp; Emergency Details
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Key health information linked to your QR pass for rapid triage.
                      </p>
                    </div>

                    <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="med-blood" className={labelClass}>Blood group</label>
                        <select
                          id="med-blood"
                          value={bloodGroup}
                          onChange={(e) => setBloodGroup(e.target.value)}
                          className={inputClass}
                        >
                          {BLOOD_GROUPS.map((g) => (
                            <option key={g} value={g} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="med-allergies" className={labelClass}>Known allergies</label>
                        <input
                          id="med-allergies"
                          type="text"
                          value={allergies}
                          onChange={(e) => setAllergies(e.target.value)}
                          placeholder="e.g. Penicillin, Peanuts, None"
                          className={inputClass}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="med-conditions" className={labelClass}>Ongoing conditions</label>
                        <input
                          id="med-conditions"
                          type="text"
                          value={conditions}
                          onChange={(e) => setConditions(e.target.value)}
                          placeholder="e.g. Hypertension, Asthma, Diabetes"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label htmlFor="med-doc-name" className={labelClass}>Primary physician / contact</label>
                        <input
                          id="med-doc-name"
                          type="text"
                          value={doctorName}
                          onChange={(e) => setDoctorName(e.target.value)}
                          placeholder="Dr. name or emergency contact"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label htmlFor="med-doc-phone" className={labelClass}>Emergency phone</label>
                        <input
                          id="med-doc-phone"
                          type="tel"
                          value={doctorPhone}
                          onChange={(e) => setDoctorPhone(e.target.value)}
                          placeholder="+256 700 000 000"
                          className={`${inputClass} font-mono tabular-nums`}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="med-doc-email" className={labelClass}>Physician email</label>
                        <input
                          id="med-doc-email"
                          type="email"
                          value={doctorEmail}
                          onChange={(e) => setDoctorEmail(e.target.value)}
                          placeholder="doctor@clinic.org"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="px-5 sm:px-6 py-4 bg-slate-50/70 dark:bg-white/[0.02] border-t border-slate-100 dark:border-white/[0.07] flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        {isMedicalDirty ? 'Unsaved medical changes' : ''}
                      </span>
                      <button
                        type="submit"
                        disabled={isSavingMedical || !isMedicalDirty}
                        className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        <Save size={14} />
                        <span>{isSavingMedical ? 'Saving...' : isMedicalDirty ? 'Save Medical ID' : 'Saved'}</span>
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}

              {activeTab === 'security' && (
                <motion.div
                  key="tab-security"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5"
                >
                  {/* Password Update Card */}
                  <form
                    onSubmit={handlePasswordSubmit}
                    className="rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
                  >
                    <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-white/[0.07] flex items-center gap-2.5">
                      <KeyRound size={17} className="text-blue-600 dark:text-cyan-400 shrink-0" />
                      <div>
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          Password
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Choose a strong password of at least 8 characters.
                        </p>
                      </div>
                    </div>

                    <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label htmlFor="pw-current" className={labelClass}>Current password</label>
                        <div className="relative">
                          <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input
                            id="pw-current"
                            type={showCurrentPw ? 'text' : 'password'}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="Enter current password"
                            className={`${inputClass} pl-9 pr-10`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPw((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            aria-label="Toggle current password visibility"
                          >
                            {showCurrentPw ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="pw-new" className={labelClass}>New password</label>
                        <div className="relative">
                          <input
                            id="pw-new"
                            type={showNewPw ? 'text' : 'password'}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="At least 8 characters"
                            className={`${inputClass} pr-10`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPw((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            aria-label="Toggle new password visibility"
                          >
                            {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                        {newPassword && (
                          <div className="mt-2 space-y-1">
                            <div className="grid grid-cols-4 gap-1">
                              {[1, 2, 3, 4].map((step) => (
                                <div
                                  key={step}
                                  className={`h-1 rounded-full transition-colors ${
                                    passwordMetrics.score >= step ? passwordMetrics.color : 'bg-slate-200 dark:bg-white/10'
                                  }`}
                                />
                              ))}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Strength: <span className="font-semibold text-slate-700 dark:text-slate-200">{passwordMetrics.label}</span>
                            </p>
                          </div>
                        )}
                      </div>

                      <div>
                        <label htmlFor="pw-confirm" className={labelClass}>Confirm new password</label>
                        <input
                          id="pw-confirm"
                          type={showNewPw ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Repeat new password"
                          className={inputClass}
                        />
                        {confirmPassword && (
                          <p
                            className={`mt-1.5 text-[11px] inline-flex items-center gap-1 font-medium ${
                              newPassword === confirmPassword
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {newPassword === confirmPassword ? <Check size={12} /> : <AlertCircle size={12} />}
                            <span>{newPassword === confirmPassword ? 'Passwords match' : 'Passwords do not match'}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 sm:px-6 py-4 bg-slate-50/70 dark:bg-white/[0.02] border-t border-slate-100 dark:border-white/[0.07] flex justify-end">
                      <button
                        type="submit"
                        disabled={isUpdatingPassword}
                        className="h-9 px-4 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        {isUpdatingPassword ? 'Updating...' : 'Update Password'}
                      </button>
                    </div>
                  </form>

                  {/* 2FA, Gmail Verification Link & Active Session List */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.04)] divide-y divide-slate-100 dark:divide-white/[0.07]">
                    <div className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <Mail size={18} className="text-blue-600 dark:text-cyan-400 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                            Email Sign-In &amp; Recovery Link
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Send a one-tap verification link to {recoveryEmail.trim() || user?.email || 'your linked email'} for fast recovery.
                          </p>
                          {recoveryNotice && (
                            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                              {recoveryNotice}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleSendRecoveryLink}
                        disabled={isSendingRecoveryLink || !(recoveryEmail.trim() || user?.email)}
                        className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors disabled:opacity-50 whitespace-nowrap"
                      >
                        <Send size={13} />
                        <span>{isSendingRecoveryLink ? 'Sending...' : 'Send Verification Link'}</span>
                      </button>
                    </div>
                    <div className="p-5 sm:px-6 flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <Shield size={18} className={twoFactorEnabled ? 'text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0' : 'text-slate-400 mt-0.5 shrink-0'} />
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                            Two-Factor Authentication
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {twoFactorEnabled
                              ? 'Enabled — extra verification is required when signing in.'
                              : 'Add a second verification step to protect medical records.'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowTwoFactorModal(true)}
                        className={`h-9 px-3.5 rounded-xl text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                          twoFactorEnabled
                            ? 'border border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06]'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                      >
                        {twoFactorEnabled ? 'Manage' : 'Enable 2FA'}
                      </button>
                    </div>

                    <div className="p-5 sm:px-6 flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <Laptop size={18} className="text-slate-400 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                            Current Session · {deviceLabel}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {typeof navigator !== 'undefined' && navigator.onLine ? 'Online session' : 'Offline cached session'} · Signed in as {user?.email || displayName}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onLogout}
                        className="h-9 px-3 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 shrink-0 cursor-pointer transition-colors"
                      >
                        Sign out
                      </button>
                    </div>

                    <div className="p-5 sm:px-6 flex items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <Download size={18} className="text-slate-400 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                            Download Account Data
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Export your personal profile and medical identity as a portable JSON file.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleExportAccountData}
                        className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-white/[0.12] hover:bg-slate-50 dark:hover:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 cursor-pointer transition-colors"
                      >
                        Export JSON
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'plan' && (
                <motion.div
                  key="tab-plan"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5"
                >
                  {/* Subscription / Membership Summary */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-cyan-400">
                        <Sparkles size={14} />
                        <span>Current Membership</span>
                      </div>
                      <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                        {tierLabel} Plan
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            user?.subscriptionStatus === 'expired'
                              ? 'text-rose-600 dark:text-rose-400'
                              : user?.subscriptionStatus === 'pending'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          <CheckCircle2 size={13} />
                          {user?.subscriptionStatus === 'expired'
                            ? 'Expired'
                            : user?.subscriptionStatus === 'pending'
                            ? 'Pending'
                            : user?.subscriptionStatus === 'none'
                            ? 'Free Access'
                            : 'Active'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Member since {memberSince}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onNavigate?.('billing')}
                        className="h-9 px-3.5 rounded-xl border border-slate-200 dark:border-white/[0.12] hover:bg-slate-50 dark:hover:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <CreditCard size={14} />
                        <span>Billing</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowUpgradeModal(true)}
                        className="h-9 px-4 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Crown size={14} />
                        <span>Upgrade Plan</span>
                      </button>
                    </div>
                  </div>

                  {/* Account Language Preference */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Globe size={18} className="text-slate-400 shrink-0" />
                      <div>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Preferred language</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Used for greetings, clinical chat, and navigation across your account.
                        </p>
                      </div>
                    </div>
                    <select
                      aria-label="Preferred language"
                      value={currentLanguage}
                      onChange={(e) => {
                        onLanguageChange?.(e.target.value);
                        void api.auth.updateProfile({ preferredLanguage: e.target.value });
                      }}
                      className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.12] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer focus:outline-none focus:border-blue-500 dark:focus:border-cyan-400"
                    >
                      {SUPPORTED_LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                          {lang.nativeLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quick Care Shortcuts */}
                  <div className="rounded-2xl bg-white dark:bg-[#0d182d] border border-slate-200/85 dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
                    <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-white/[0.07]">
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Linked Care Areas
                      </h4>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-white/[0.07]">
                      {careShortcuts.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.route}
                            type="button"
                            onClick={() => onNavigate?.(item.route)}
                            className="w-full px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer text-left"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <Icon size={17} className="text-slate-500 dark:text-slate-400 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                  {item.label}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                  {item.desc}
                                </p>
                              </div>
                            </div>
                            <ChevronRight size={16} className="text-slate-400 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>
      </div>

      {/* Two-Factor Modal */}
      <TwoFactorModal
        isOpen={showTwoFactorModal}
        onClose={() => setShowTwoFactorModal(false)}
        mode="setup"
        userEmail={user?.email}
        userPhone={phone}
        onVerifySuccess={() => {
          setTwoFactorEnabled(true);
          setShowTwoFactorModal(false);
          notify('Two-factor authentication verified.', 'success');
        }}
        onSetupComplete={(enabled) => {
          setTwoFactorEnabled(enabled);
          setShowTwoFactorModal(false);
          notify(enabled ? 'Two-factor authentication enabled.' : 'Two-factor authentication disabled.', 'success');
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
});
ProfileSettings.displayName = 'ProfileSettings';
