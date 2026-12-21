import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  MapPin,
  Phone,
  ShieldCheck,
  Activity,
  Heart,
  QrCode,
  Download,
  Compass,
  RefreshCw,
  Check,
  X,
  LogOut,
  HardDrive,
  Building2,
  Ambulance,
  Thermometer,
  Stethoscope,
  UserCog
} from 'lucide-react';
import { useNearestHospital } from '../hooks/useNearestHospital';

export interface ProfileModalVitals {
  heartRate?: number;
  spo2?: number;
  temperature?: number;
  systolic?: number;
  diastolic?: number;
}

export interface DoctorianProfileModalProps {
  user: any;
  vitals?: ProfileModalVitals | null;
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (view: any) => void;
  onLogout?: () => void;
  addToast?: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const DoctorianProfileModal: React.FC<DoctorianProfileModalProps> = React.memo(({
  user,
  vitals,
  isOpen,
  onClose,
  onNavigate,
  onLogout,
  addToast
}) => {
  const {
    hospital,
    distanceKm,
    estimatedArrivalMins,
    isGpsLive,
    isScanningGps,
    scanGps,
    selectDistrict,
    allDistricts
  } = useNearestHospital();

  const [activeTab, setActiveTab] = useState<'card' | 'location' | 'vitals'>('card');
  const [selectedDistrictName, setSelectedDistrictName] = useState(hospital.district || 'Kampala');
  const [isCopiedId, setIsCopiedId] = useState(false);

  const displayName = user?.displayName || user?.name || 'Clinical User';
  const patientNationalId = useMemo(
    () => (user?.id ? String(user.id).slice(0, 14).toUpperCase() : 'UNASSIGNED'),
    [user?.id]
  );
  const bloodType = user?.bloodGroup?.trim() || user?.bloodType?.trim() || 'Not set';
  const allergies = user?.allergies?.trim() || 'None recorded';
  const emergencyContact = user?.doctorPhone?.trim() || user?.emergencyPhone?.trim() || hospital.emergencyPhone;
  const twoFactorActive = Boolean(user?.twoFactorEnabled || user?.mfaEnabled);

  const handleCopyId = () => {
    navigator.clipboard?.writeText(patientNationalId);
    setIsCopiedId(true);
    addToast?.(`Medical ID ${patientNationalId} copied to clipboard`, 'success');
    window.setTimeout(() => setIsCopiedId(false), 1800);
  };

  const handleDownloadHealthCard = () => {
    const cardPayload = {
      name: displayName,
      email: user?.email || null,
      accountId: patientNationalId,
      role: user?.role || 'Patient',
      bloodGroup: bloodType,
      allergies,
      conditions: user?.conditions || null,
      primaryPhysician: user?.doctorName || null,
      emergencyPhone: emergencyContact,
      nearestHospital: {
        name: hospital.name,
        district: hospital.district,
        emergencyPhone: hospital.emergencyPhone
      },
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(cardPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Doctorian_Health_Card_${patientNationalId}.json`;
    link.click();
    URL.revokeObjectURL(url);
    addToast?.('Digital Health Card exported.', 'success');
  };

  const handleGpsScan = async () => {
    addToast?.('Scanning device location for nearest clinical facility...', 'info');
    const res = await scanGps();
    if (res.isGpsLive) {
      addToast?.(`GPS locked: Nearest facility is ${res.hospital.name} (${res.distanceKm} km)`, 'success');
    } else {
      addToast?.(`Set to ${res.hospital.name}. Select any district below if needed.`, 'info');
    }
  };

  const handleDistrictChange = (dist: string) => {
    setSelectedDistrictName(dist);
    const res = selectDistrict(dist);
    addToast?.(`Location updated to ${dist}: ${res.hospital.name} (${res.distanceKm} km)`, 'info');
  };

  if (!isOpen) return null;

  const hasLiveVitals = Boolean(vitals && (vitals.heartRate || vitals.spo2 || vitals.systolic || vitals.temperature));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-md">
      <div className="fixed inset-0" onClick={onClose} />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#0d182d] border border-slate-200/90 dark:border-white/[0.1] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-white/[0.08] flex items-center justify-between bg-slate-50/80 dark:bg-[#081326]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-400 p-0.5 shadow-sm shrink-0">
              <div className="w-full h-full rounded-[14px] bg-white dark:bg-[#0d182d] overflow-hidden flex items-center justify-center">
                {user?.photoURL ? (
                  <img src={user.photoURL} alt={displayName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  <span className="font-display font-bold text-base text-blue-600 dark:text-cyan-400">
                    {displayName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white truncate tracking-tight">
                  {displayName}
                </h3>
                <span className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400 capitalize">
                  {user?.role || 'Patient'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user?.email || 'No email linked'} · ID <span className="font-mono tabular-nums">{patientNationalId}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account summary"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-100 dark:border-white/[0.08] bg-white dark:bg-[#0d182d] px-5 pt-3 gap-3 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('card')}
            className={`pb-3 px-2 text-xs font-semibold transition-colors border-b-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'card'
                ? 'border-blue-600 dark:border-cyan-400 text-blue-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Medical ID Card
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('location')}
            className={`pb-3 px-2 text-xs font-semibold transition-colors border-b-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'location'
                ? 'border-emerald-600 dark:border-emerald-400 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MapPin size={13} />
            <span>Uganda Hospital GPS</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('vitals')}
            className={`pb-3 px-2 text-xs font-semibold transition-colors border-b-2 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'vitals'
                ? 'border-blue-600 dark:border-cyan-400 text-blue-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Vitals &amp; Security
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'card' && (
            <div className="space-y-4">
              <div className="relative rounded-2xl bg-gradient-to-br from-[#09172e] via-[#102b56] to-[#08152b] p-5 sm:p-6 text-white shadow-lg overflow-hidden border border-cyan-400/25">
                <div className="flex items-start justify-between gap-3 mb-5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
                      <img src="/logo.png" alt="Doctorian" className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <h4 className="font-display font-bold text-sm tracking-wide">Doctorian Digital Health Card</h4>
                      <p className="text-[11px] text-cyan-200/90">Uganda Emergency &amp; Clinical Identity</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-cyan-300 font-semibold">
                    {twoFactorActive ? '2FA PROTECTED' : 'STANDARD'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-5 text-xs">
                  <div>
                    <span className="text-[10px] text-cyan-200/80 uppercase font-medium block">Full Name</span>
                    <span className="font-semibold text-sm text-white truncate block mt-0.5">{displayName}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-cyan-200/80 uppercase font-medium block">Account ID</span>
                    <div className="flex items-center gap-1.5 font-mono tabular-nums font-semibold text-white mt-0.5">
                      <span className="truncate">{patientNationalId}</span>
                      <button
                        type="button"
                        onClick={handleCopyId}
                        className="text-cyan-300 hover:text-white p-0.5 rounded cursor-pointer shrink-0"
                        title="Copy ID"
                      >
                        {isCopiedId ? <Check size={12} className="text-emerald-400" /> : <QrCode size={12} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-cyan-200/80 uppercase font-medium block">Blood Group</span>
                    <span className="font-bold text-amber-300 text-sm block mt-0.5">{bloodType}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-cyan-200/80 uppercase font-medium block">Nearest Hospital</span>
                    <span className="font-semibold text-white truncate block mt-0.5">{hospital.shortName}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-cyan-200/80 uppercase font-medium block">Allergies</span>
                    <span className="font-semibold text-white truncate block mt-0.5">{allergies}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-cyan-200/80 uppercase font-medium block">Emergency Contact</span>
                    <span className="font-mono tabular-nums text-cyan-100 text-xs truncate block mt-0.5">{emergencyContact}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/15 flex items-center justify-between text-[11px] text-cyan-100/85">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
                    <span>Synced with Account Hub</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate?.('profile');
                    }}
                    className="text-cyan-300 hover:text-white font-semibold hover:underline cursor-pointer"
                  >
                    Edit Medical Info
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadHealthCard}
                  className="py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] font-semibold text-xs text-slate-800 dark:text-slate-100 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download size={15} />
                  <span>Export Health Card</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate?.('records');
                  }}
                  className="py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Activity size={15} />
                  <span>View Health Records</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'location' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Compass size={20} className={isScanningGps ? 'animate-spin' : ''} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-sm text-slate-900 dark:text-white">
                        Uganda Hospital Locator
                      </h4>
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {isGpsLive ? '· GPS Locked' : '· District Preset'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Finds the closest referral facility by live GPS or selected district.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGpsScan}
                  disabled={isScanningGps}
                  className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <RefreshCw size={13} className={isScanningGps ? 'animate-spin' : ''} />
                  <span>{isScanningGps ? 'Scanning...' : 'Scan GPS'}</span>
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200/90 dark:border-white/[0.09] space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                      <Building2 size={22} />
                    </div>
                    <div>
                      <span className="text-[11px] font-semibold text-blue-600 dark:text-cyan-400">
                        {hospital.level}
                      </span>
                      <h4 className="font-bold text-base text-slate-900 dark:text-white mt-0.5">
                        {hospital.name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                        <MapPin size={12} className="text-rose-500 shrink-0" />
                        <span>{hospital.district} · {hospital.region} Uganda</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {distanceKm} km
                    </span>
                    <span className="text-[11px] text-slate-400 block tabular-nums">
                      ~{estimatedArrivalMins} min est.
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07]">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">Capacity</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">{hospital.bedCapacity} beds</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07]">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">Occupancy</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">{hospital.currentOccupancyRate}%</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07]">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">ICU</span>
                    <span className="font-bold text-slate-900 dark:text-white">{hospital.icuAvailable ? 'Available' : 'Referral'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07]">
                    <span className="text-[10px] text-slate-500 uppercase font-semibold block">Maternal</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">24/7 Ready</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-white/[0.08] flex flex-col sm:flex-row items-center gap-2.5">
                  <a
                    href={`tel:${hospital.emergencyPhone}`}
                    className="w-full sm:flex-1 py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Phone size={14} />
                    <span>Call {hospital.emergencyPhone}</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate?.('emergency');
                    }}
                    className="w-full sm:w-auto py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] font-semibold text-xs text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Ambulance size={14} className="text-rose-500" />
                    <span>Emergency Desk</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08]">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  Select Uganda district:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {allDistricts.map((dist) => (
                    <button
                      key={dist}
                      type="button"
                      onClick={() => handleDistrictChange(dist)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors text-left truncate cursor-pointer ${
                        selectedDistrictName === dist
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-[#0d182d] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.07] border border-slate-200/80 dark:border-white/[0.08]'
                      }`}
                    >
                      {dist}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'vitals' && (
            <div className="space-y-4">
              {hasLiveVitals ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-rose-50/80 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/40 text-center">
                    <Heart size={18} className="text-rose-600 dark:text-rose-400 mx-auto mb-1" />
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Heart Rate</span>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {vitals?.heartRate ?? '—'} <span className="text-xs font-normal">BPM</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/25 border border-blue-200/70 dark:border-blue-900/40 text-center">
                    <Activity size={18} className="text-blue-600 dark:text-cyan-400 mx-auto mb-1" />
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">SpO2</span>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {vitals?.spo2 ? `${vitals.spo2}%` : '—'}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/25 border border-indigo-200/70 dark:border-indigo-900/40 text-center">
                    <Stethoscope size={18} className="text-indigo-600 dark:text-indigo-400 mx-auto mb-1" />
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Blood Pressure</span>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {vitals?.systolic && vitals?.diastolic ? `${vitals.systolic}/${vitals.diastolic}` : '—'}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900/40 text-center">
                    <Thermometer size={18} className="text-amber-600 dark:text-amber-400 mx-auto mb-1" />
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">Temperature</span>
                    <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {vitals?.temperature ? `${vitals.temperature}°C` : '—'}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white">No Live Vitals Sensor Connected</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Connect a vitals monitor or log manual measurements in the Vitals Center.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate?.('vitals');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                  >
                    Open Vitals Center
                  </button>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] divide-y divide-slate-200/70 dark:divide-white/[0.07]">
                <div className="pb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck size={18} className={twoFactorActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'} />
                    <div>
                      <span className="font-semibold text-xs text-slate-900 dark:text-white block">
                        Two-Factor Authentication
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {twoFactorActive ? 'Extra verification active on sign-in' : 'Not configured yet'}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      twoFactorActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {twoFactorActive ? 'Active' : 'Setup Recommended'}
                  </span>
                </div>

                <div className="pt-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <HardDrive size={18} className="text-blue-600 dark:text-cyan-400" />
                    <div>
                      <span className="font-semibold text-xs text-slate-900 dark:text-white block">
                        Account Hub &amp; Security
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Update password, recovery email, medical card, and 2FA
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate?.('profile');
                    }}
                    className="text-xs text-blue-600 dark:text-cyan-400 font-semibold hover:underline cursor-pointer shrink-0"
                  >
                    Manage
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#081326] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onLogout) onLogout();
              else onNavigate?.('home');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate?.('profile');
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/[0.12] hover:bg-slate-100 dark:hover:bg-white/[0.07] text-slate-700 dark:text-slate-200 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <UserCog size={14} />
              <span>Account Hub</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-semibold text-xs transition-opacity cursor-pointer hover:opacity-90"
            >
              Done
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
});

DoctorianProfileModal.displayName = 'DoctorianProfileModal';

export default DoctorianProfileModal;
