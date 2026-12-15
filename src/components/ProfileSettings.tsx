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
  ShieldAlert,
  ChevronRight,
  Bell,
  Wifi,
  Info,
  Calendar,
  FileText,
  Pill,
  MessageSquare,
  Settings,
  Heart,
  BadgeCheck,
  Users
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

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({
  user,
  onUpdate,
  onLogout,
  onBack,
  onNavigate,
  currentLanguage = 'English (US)',
  onLanguageChange,
  addToast
}) => {
  const [displayName, setDisplayName] = useState(user?.displayName || 'Akora Joseph');
  const [photoURL, setPhotoURL] = useState(user?.photoURL || '');
  const [phone, setPhone] = useState(user?.phone || '+256 700 000000');
  const [address, setAddress] = useState(user?.address || 'Kampala, Uganda');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [offlineModeEnabled, setOfflineModeEnabled] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showTwoFactorModal, setShowTwoFactorModal] = useState(false);
  const [roleMode, setRoleMode] = useState<'Patient' | 'Clinician' | 'Admin'>('Patient');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    addToast?.(msg, type);
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoURL(String(reader.result || ''));
      notify('Profile photo updated successfully.', 'success');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-[#070d16] text-slate-900 dark:text-slate-100 flex flex-col pb-16">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-[#0f172a]/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-base font-bold text-slate-900 dark:text-white">Account &amp; Profile</h1>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold hover:bg-rose-500/20 cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Container matching exact design layout */}
      <main className="max-w-2xl mx-auto w-full px-4 pt-6 space-y-6">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoFileChange}
          className="hidden"
        />

        {/* TOP HERO CARD */}
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-r from-blue-100/95 via-cyan-50/90 to-blue-200/90 dark:from-[#0d1b32] dark:via-[#091528] dark:to-[#0a1e38] border-2 border-cyan-400/40 p-6 shadow-xl">
          <div className="absolute top-3 right-3 text-cyan-400/30 dark:text-cyan-400/20 pointer-events-none">
            <Plus size={48} strokeWidth={2.5} />
          </div>

          <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6 relative z-10">
            {/* Avatar & Name */}
            <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full p-1 bg-gradient-to-tr from-blue-600 via-cyan-400 to-blue-500 shadow-xl flex items-center justify-center">
                  <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 overflow-hidden flex items-center justify-center">
                    {photoURL ? (
                      <img src={photoURL} alt={displayName} className="w-full h-full object-cover" />
                    ) : (
                      <User size={52} className="text-blue-600 dark:text-cyan-400" />
                    )}
                  </div>
                </div>
                <div className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md ring-2 ring-white dark:ring-slate-900">
                  <Check size={14} strokeWidth={3} />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                  <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                    {displayName}
                  </h2>
                  <BadgeCheck size={20} className="text-blue-600 dark:text-cyan-400 fill-blue-600/20" />
                </div>

                {/* Role Selector Pill */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-white/10 backdrop-blur-md border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-800 dark:text-white shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                  <select
                    value={roleMode}
                    onChange={(e) => setRoleMode(e.target.value as any)}
                    className="bg-transparent border-none focus:outline-none cursor-pointer font-bold text-xs"
                  >
                    <option value="Patient" className="bg-slate-900 text-white">Patient</option>
                    <option value="Clinician" className="bg-slate-900 text-white">Clinician / Doctor</option>
                    <option value="Admin" className="bg-slate-900 text-white">Hospital Admin</option>
                  </select>
                </div>

                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center sm:justify-start gap-1.5 pt-1">
                  <span>Your health is our priority</span>
                  <Heart size={14} className="text-rose-500 fill-rose-500" />
                </p>
              </div>
            </div>

            {/* Account Status Badge Card */}
            <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-cyan-500/30 rounded-2xl p-3.5 shadow-lg text-center sm:text-right min-w-[140px]">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                Account Status
              </span>
              <div className="flex items-center justify-center sm:justify-end gap-1.5 text-emerald-600 dark:text-emerald-400 font-extrabold text-sm mb-1">
                <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs">
                  ✓
                </div>
                <span>Active</span>
              </div>
              <div className="flex items-center justify-center sm:justify-end gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                <Crown size={12} className="text-blue-600" />
                <span>Member Since Dec 2024</span>
              </div>
            </div>
          </div>
        </div>

        {/* 4 STATISTIC METRIC CHIPS */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            onClick={() => onNavigate?.('records')}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-cyan-400 transition-all flex items-center gap-3.5"
          >
            <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Users size={22} />
            </div>
            <div>
              <p className="text-xl font-black text-slate-900 dark:text-white">3</p>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Patient Records</p>
            </div>
          </div>

          <div
            onClick={() => onNavigate?.('pharmacy')}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-cyan-400 transition-all flex items-center gap-3.5"
          >
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Pill size={22} />
            </div>
            <div>
              <p className="text-xl font-black text-slate-900 dark:text-white">5</p>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Prescriptions</p>
            </div>
          </div>

          <div
            onClick={() => onNavigate?.('server_network')}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-cyan-400 transition-all flex items-center gap-3.5"
          >
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <MessageSquare size={22} />
            </div>
            <div>
              <p className="text-xl font-black text-slate-900 dark:text-white">12</p>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Chat Sessions</p>
            </div>
          </div>

          <div
            onClick={() => onNavigate?.('appointments')}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-cyan-400 transition-all flex items-center gap-3.5"
          >
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Calendar size={22} />
            </div>
            <div>
              <p className="text-xl font-black text-slate-900 dark:text-white">2</p>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Appointments</p>
            </div>
          </div>
        </div>

        {/* LIST OF INTERACTIVE NAVIGATION & SETTINGS CARDS */}
        <div className="space-y-3">
          {/* 1. My Health Records */}
          <div
            onClick={() => onNavigate?.('records')}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-blue-500 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 shadow-inner">
                <FileText size={22} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">My Health Records</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">View your medical history and reports</p>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-600 group-hover:text-white text-slate-400 flex items-center justify-center transition-all">
              <ChevronRight size={18} />
            </div>
          </div>

          {/* 2. My Prescriptions */}
          <div
            onClick={() => onNavigate?.('pharmacy')}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-emerald-500 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-inner">
                <Pill size={22} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">My Prescriptions</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Manage and track your medications</p>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-emerald-600 group-hover:text-white text-slate-400 flex items-center justify-center transition-all">
              <ChevronRight size={18} />
            </div>
          </div>

          {/* 3. Account Settings */}
          <div
            onClick={() => {
              const name = prompt('Update your display name:', displayName);
              if (name && name.trim()) {
                setDisplayName(name.trim());
                notify('Display name updated successfully.', 'success');
              }
            }}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-indigo-500 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 shadow-inner">
                <Settings size={22} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Account Settings</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Update your details, security and preferences</p>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-indigo-600 group-hover:text-white text-slate-400 flex items-center justify-center transition-all">
              <ChevronRight size={18} />
            </div>
          </div>

          {/* 4. Language & Accessibility */}
          <div
            onClick={() => {
              const lang = prompt('Choose language (English, Swahili, Luganda, French):', 'English');
              if (lang) {
                notify(`Language preference updated to ${lang}`, 'success');
              }
            }}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-cyan-500 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-cyan-50 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0 shadow-inner">
                <Globe size={22} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Language &amp; Accessibility</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Choose your language and accessibility options</p>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-cyan-600 group-hover:text-white text-slate-400 flex items-center justify-center transition-all">
              <ChevronRight size={18} />
            </div>
          </div>

          {/* 5. Notifications Toggle Card */}
          <div className="bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 shadow-inner">
                <Bell size={22} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Notifications</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Manage alerts and reminders</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setNotificationsEnabled(!notificationsEnabled);
                notify(notificationsEnabled ? 'Notifications muted' : 'Notifications enabled', 'info');
              }}
              className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                notificationsEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform ${
                  notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 6. Offline Mode Toggle Card */}
          <div className="bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 shadow-inner">
                <Wifi size={22} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Offline Mode</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Access core features without internet</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setOfflineModeEnabled(!offlineModeEnabled);
                notify(offlineModeEnabled ? 'Online sync active' : 'Offline edge mode active', 'info');
              }}
              className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                offlineModeEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform ${
                  offlineModeEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 7. Help & Support */}
          <div
            onClick={() => onNavigate?.('home')}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-blue-500 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 shadow-inner">
                <Phone size={22} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Help &amp; Support</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Get help, FAQs and contact us</p>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 group-hover:bg-sky-600 group-hover:text-white text-slate-400 flex items-center justify-center transition-all">
              <ChevronRight size={18} />
            </div>
          </div>

          {/* 8. About Doctorian AI */}
          <div
            onClick={() => onNavigate?.('about')}
            className="group cursor-pointer bg-white dark:bg-[#111c2e] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm hover:border-emerald-500 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-inner">
                <Info size={22} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">About Doctorian AI</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">App version, developers and more</p>
              </div>
            </div>
            <div className="px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-mono text-xs font-bold">
              v2.0.0
            </div>
          </div>

          {/* 9. Log Out Button Card */}
          <div
            onClick={onLogout}
            className="group cursor-pointer bg-gradient-to-r from-rose-50 to-rose-100/60 dark:from-rose-950/20 dark:to-rose-900/10 border-2 border-rose-200 dark:border-rose-900/40 rounded-2xl p-4 shadow-sm hover:border-rose-400 transition-all flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 shadow-inner">
                <LogOut size={22} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-rose-600 dark:text-rose-400">Log Out</h3>
                <p className="text-xs text-rose-500/80 dark:text-rose-400/80">Sign out from your account</p>
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-rose-500/10 group-hover:bg-rose-600 group-hover:text-white text-rose-500 flex items-center justify-center transition-all">
              <ChevronRight size={18} />
            </div>
          </div>
        </div>
      </main>

      {/* Two-Factor Modal */}
      <TwoFactorModal
        isOpen={showTwoFactorModal}
        onClose={() => setShowTwoFactorModal(false)}
        mode="setup"
        userEmail={user?.email}
        userPhone={phone}
        onVerifySuccess={() => {
          setShowTwoFactorModal(false);
          notify('Two-factor authentication verified.', 'success');
        }}
        onSetupComplete={(enabled) => {
          setShowTwoFactorModal(false);
          notify(enabled ? 'Two-factor authentication enabled.' : 'Two-factor disabled.', 'success');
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
