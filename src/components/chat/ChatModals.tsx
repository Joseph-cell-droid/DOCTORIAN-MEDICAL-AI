import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Smartphone,
  Upload,
  UserCheck,
  Download,
  UserPlus,
  Trash2,
  Share2,
  FileSpreadsheet
} from 'lucide-react';
import type { AudienceRoutingMode, CommRoomSummary } from '../../utils/offlineCommServer';
import {
  buildContactSmsInviteHref,
  formatRelativeSyncTime,
  type MatchedRegisteredContact,
  type UnmatchedContactItem
} from '../../utils/contactsDetector';
import { COMMON_HEALTH_INTERESTS, type ChatFileAttachment, type OverlaySheet } from './chatTypes';

interface ChatModalsProps {
  overlaySheet: OverlaySheet;
  onCloseOverlay: () => void;
  isGuestOrLoggedOut: boolean;
  myDisplayName?: string;
  summary: { connectedCount: number; pendingIncoming: number };
  contactsSearch: string;
  onContactsSearchChange: (val: string) => void;
  detectedContactsLoading: 'device' | 'vcf' | 'csv' | 'gmail' | 'manual' | null;
  gmailContactsConnected: boolean;
  contactsNotice: string | null;
  syncedContactsTotal?: number;
  lastContactsSyncAt?: string | null;
  autoSyncContactsEnabled?: boolean;
  onToggleAutoSyncContacts?: (enabled: boolean) => void;
  onClearAllSyncedContacts?: () => void;
  onRemoveSyncedContact?: (contactId: string) => void;
  onAddManualContact?: (contact: { name: string; phone: string; email: string }) => Promise<void> | void;
  onCopyInviteMessage?: (contactName?: string) => void;
  matchedContactUsers: MatchedRegisteredContact[];
  unmatchedContacts: UnmatchedContactItem[];
  filteredDirectory: any[];
  selectedRoom: CommRoomSummary | null;
  actionLoadingId: string | null;
  memberActionBusyId: string | null;
  onDetectDeviceContacts: () => void;
  onImportVcfFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onImportCsvFile?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onConnectGoogleContacts: () => void;
  onSelectPeerFromModal: (userId: string) => void;
  onAcceptRequest: (connId: string) => void;
  onDeclineRequest: (connId: string) => void;
  onSendFriendRequest: (userId: string) => void;
  onAddMembersToSelectedGroup: (ids: string[]) => void;

  // Broadcast modal
  myInterests: string[];
  broadcastAudienceMode: AudienceRoutingMode;
  onBroadcastAudienceModeChange: (m: AudienceRoutingMode) => void;
  broadcastAddress: string;
  onBroadcastAddressChange: (val: string) => void;
  broadcastInterests: string[];
  onToggleBroadcastInterest: (tag: string) => void;
  broadcastMessage: string;
  onBroadcastMessageChange: (val: string) => void;
  broadcastAlsoSms: boolean;
  onBroadcastAlsoSmsChange: (val: boolean) => void;
  broadcastPreviewCount: number;
  mySmsCredits: number;
  isBroadcasting: boolean;
  onSubmitBroadcast: (e: React.FormEvent) => void;

  // New group modal
  isNewGroupOpen: boolean;
  onCloseNewGroup: () => void;
  newGroupForm: {
    name: string;
    description: string;
    category: string;
    defaultAddress: string;
    defaultInterests: string[];
  };
  onNewGroupFormChange: React.Dispatch<
    React.SetStateAction<{
      name: string;
      description: string;
      category: string;
      defaultAddress: string;
      defaultInterests: string[];
    }>
  >;
  newGroupMemberIds: string[];
  onToggleNewGroupMember: (id: string) => void;
  newGroupMemberSearch: string;
  onNewGroupMemberSearchChange: (val: string) => void;
  accounts: any[];
  isCreatingGroup: boolean;
  onSubmitCreateGroup: (e: React.FormEvent) => void;
  onSwitchToContactsModal: () => void;

  // Dossier modal
  dossierModal: { open: boolean; loading: boolean; restrictedError?: string; data?: any };
  onCloseDossier: () => void;

  // Image lightbox
  imagePreview: ChatFileAttachment | null;
  onCloseImagePreview: () => void;
}

export const ChatModals: React.FC<ChatModalsProps> = ({
  overlaySheet,
  onCloseOverlay,
  isGuestOrLoggedOut,
  myDisplayName,
  summary,
  contactsSearch,
  onContactsSearchChange,
  detectedContactsLoading,
  gmailContactsConnected,
  contactsNotice,
  syncedContactsTotal = 0,
  lastContactsSyncAt = null,
  autoSyncContactsEnabled = true,
  onToggleAutoSyncContacts,
  onClearAllSyncedContacts,
  onRemoveSyncedContact,
  onAddManualContact,
  onCopyInviteMessage,
  matchedContactUsers,
  unmatchedContacts,
  filteredDirectory,
  selectedRoom,
  actionLoadingId,
  memberActionBusyId,
  onDetectDeviceContacts,
  onImportVcfFile,
  onImportCsvFile,
  onConnectGoogleContacts,
  onSelectPeerFromModal,
  onAcceptRequest,
  onDeclineRequest,
  onSendFriendRequest,
  onAddMembersToSelectedGroup,
  myInterests,
  broadcastAudienceMode,
  onBroadcastAudienceModeChange,
  broadcastAddress,
  onBroadcastAddressChange,
  broadcastInterests,
  onToggleBroadcastInterest,
  broadcastMessage,
  onBroadcastMessageChange,
  broadcastAlsoSms,
  onBroadcastAlsoSmsChange,
  broadcastPreviewCount,
  mySmsCredits,
  isBroadcasting,
  onSubmitBroadcast,
  isNewGroupOpen,
  onCloseNewGroup,
  newGroupForm,
  onNewGroupFormChange,
  newGroupMemberIds,
  onToggleNewGroupMember,
  newGroupMemberSearch,
  onNewGroupMemberSearchChange,
  accounts,
  isCreatingGroup,
  onSubmitCreateGroup,
  onSwitchToContactsModal,
  dossierModal,
  onCloseDossier,
  imagePreview,
  onCloseImagePreview
}) => {
  const vcfInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const [showManualAdd, setShowManualAdd] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualEmail, setManualEmail] = useState('');

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddManualContact) return;
    if (!manualPhone.trim() && !manualEmail.trim()) return;
    await onAddManualContact({
      name: manualName.trim() || manualEmail.trim() || manualPhone.trim(),
      phone: manualPhone.trim(),
      email: manualEmail.trim()
    });
    setManualName('');
    setManualPhone('');
    setManualEmail('');
    setShowManualAdd(false);
  };

  const qLower = contactsSearch.toLowerCase().trim();
  const visibleMatched = matchedContactUsers.filter(
    (m) =>
      !qLower ||
      m.displayName.toLowerCase().includes(qLower) ||
      (m.contactName || '').toLowerCase().includes(qLower) ||
      (m.matchedValue || '').toLowerCase().includes(qLower)
  );
  const visibleUnmatched = unmatchedContacts.filter(
    (c) =>
      !qLower ||
      c.name.toLowerCase().includes(qLower) ||
      c.phones.some((p) => p.toLowerCase().includes(qLower)) ||
      c.emails.some((e) => e.toLowerCase().includes(qLower))
  );

  return (
    <>
      {/* CONTACTS & DEVICE SYNC HUB */}
      <AnimatePresence>
        {overlaySheet === 'contacts' && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Contacts &amp; Device Sync</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {summary.connectedCount} connected · {syncedContactsTotal} synced · {formatRelativeSyncTime(lastContactsSyncAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseOverlay}
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/60 dark:bg-slate-900">
                <input
                  type="text"
                  value={contactsSearch}
                  onChange={(e) => onContactsSearchChange(e.target.value)}
                  placeholder="Search contacts by name, phone, email, or location..."
                  className="w-full px-3.5 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                />

                {!isGuestOrLoggedOut && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={vcfInputRef}
                        type="file"
                        accept=".vcf,text/vcard"
                        onChange={onImportVcfFile}
                        className="hidden"
                      />
                      {onImportCsvFile && (
                        <input
                          ref={csvInputRef}
                          type="file"
                          accept=".csv,text/csv"
                          onChange={onImportCsvFile}
                          className="hidden"
                        />
                      )}

                      <button
                        type="button"
                        disabled={detectedContactsLoading !== null}
                        onClick={onDetectDeviceContacts}
                        className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Smartphone size={13} />
                        <span>{detectedContactsLoading === 'device' ? 'Reading...' : 'Sync Device Contacts'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={detectedContactsLoading !== null}
                        onClick={() => vcfInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-500 disabled:opacity-60 text-slate-800 dark:text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload size={13} />
                        <span>{detectedContactsLoading === 'vcf' ? 'Importing...' : 'Import .VCF'}</span>
                      </button>

                      {onImportCsvFile && (
                        <button
                          type="button"
                          disabled={detectedContactsLoading !== null}
                          onClick={() => csvInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-500 disabled:opacity-60 text-slate-800 dark:text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileSpreadsheet size={13} />
                          <span>{detectedContactsLoading === 'csv' ? 'Importing...' : 'Import .CSV'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={detectedContactsLoading !== null}
                        onClick={onConnectGoogleContacts}
                        className="h-8 px-3 rounded-lg bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 disabled:opacity-60 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                          />
                        </svg>
                        <span>
                          {detectedContactsLoading === 'gmail'
                            ? 'Syncing...'
                            : gmailContactsConnected
                            ? 'Refresh Google'
                            : 'Google Contacts'}
                        </span>
                      </button>

                      {onAddManualContact && (
                        <button
                          type="button"
                          onClick={() => setShowManualAdd((v) => !v)}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-slate-800 dark:text-slate-100 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus size={13} />
                          <span>Add Contact</span>
                        </button>
                      )}
                    </div>

                    {/* Per-account auto-sync consent + clear */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {onToggleAutoSyncContacts ? (
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={autoSyncContactsEnabled}
                            onChange={(e) => onToggleAutoSyncContacts(e.target.checked)}
                            className="w-3.5 h-3.5 accent-teal-600"
                          />
                          <span>Automatically sync device contacts when signing into this account</span>
                        </label>
                      ) : (
                        <span>Contacts stay private to this signed-in account.</span>
                      )}

                      {syncedContactsTotal > 0 && onClearAllSyncedContacts && (
                        <button
                          type="button"
                          onClick={onClearAllSyncedContacts}
                          className="text-rose-600 dark:text-rose-400 hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={11} />
                          <span>Clear synced</span>
                        </button>
                      )}
                    </div>

                    {showManualAdd && onAddManualContact && (
                      <form
                        onSubmit={handleManualSubmit}
                        className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"
                      >
                        <input
                          type="text"
                          value={manualName}
                          onChange={(e) => setManualName(e.target.value)}
                          placeholder="Full name"
                          className="px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                        <input
                          type="tel"
                          value={manualPhone}
                          onChange={(e) => setManualPhone(e.target.value)}
                          placeholder="Phone number"
                          className="px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                        <div className="flex gap-1.5">
                          <input
                            type="email"
                            value={manualEmail}
                            onChange={(e) => setManualEmail(e.target.value)}
                            placeholder="Email"
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={detectedContactsLoading === 'manual' || (!manualPhone.trim() && !manualEmail.trim())}
                            className="px-3 py-1.5 rounded-md bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-medium cursor-pointer shrink-0"
                          >
                            Save
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}

                {contactsNotice && (
                  <p className="text-[11.5px] text-teal-700 dark:text-teal-400 font-medium">{contactsNotice}</p>
                )}
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {isGuestOrLoggedOut ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Sign in with your account to sync and message contacts.
                  </div>
                ) : (
                  <>
                    {/* Matched Doctorian Accounts */}
                    {visibleMatched.length > 0 && (
                      <div className="bg-teal-50/40 dark:bg-teal-950/20 divide-y divide-teal-100/80 dark:divide-slate-800">
                        <div className="px-5 py-2 text-[11px] font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1.5 tabular-nums">
                          <UserCheck size={13} />
                          <span>On Doctorian · {visibleMatched.length}</span>
                        </div>
                        {visibleMatched.map((m) => {
                          const uid = m.userId || m.id;
                          return (
                            <div key={`match-${uid}`} className="px-5 py-3 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-200 font-semibold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                                  {m.photoURL ? (
                                    <img
                                      src={m.photoURL}
                                      alt={m.displayName}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    (m.displayName || 'U').slice(0, 2).toUpperCase()
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {m.displayName}
                                    {m.contactName && m.contactName.toLowerCase() !== m.displayName.toLowerCase()
                                      ? ` (${m.contactName})`
                                      : ''}
                                  </p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                    {m.matchedVia}: {m.matchedValue}
                                    {m.address ? ` · ${m.address}` : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {m.connectionStatus === 'accepted' ? (
                                  <button
                                    type="button"
                                    onClick={() => onSelectPeerFromModal(uid)}
                                    className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer"
                                  >
                                    Chat
                                  </button>
                                ) : m.connectionStatus === 'pending_incoming' && m.connectionId ? (
                                  <button
                                    type="button"
                                    onClick={() => onAcceptRequest(m.connectionId!)}
                                    className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer"
                                  >
                                    Accept
                                  </button>
                                ) : m.connectionStatus === 'pending_outgoing' || m.connectionStatus === 'pending' ? (
                                  <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Pending</span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={actionLoadingId === uid}
                                    onClick={() => onSendFriendRequest(uid)}
                                    className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
                                  >
                                    Add
                                  </button>
                                )}
                                {selectedRoom && !selectedRoom.memberIds?.includes(uid) && (
                                  <button
                                    type="button"
                                    disabled={memberActionBusyId === uid}
                                    onClick={() => onAddMembersToSelectedGroup([uid])}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                                  >
                                    + Group
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Unmatched Synced Contacts (with Invite & Delete) */}
                    {visibleUnmatched.length > 0 && (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        <div className="px-5 py-2 bg-slate-50 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                          Invite from your device · {visibleUnmatched.length}
                        </div>
                        {visibleUnmatched.slice(0, 60).map((c, idx) => {
                          const primaryPhone = c.phones[0] || '';
                          const primaryEmail = c.emails[0] || '';
                          return (
                            <div
                              key={c.id || `unmatched-${idx}-${c.name}`}
                              className="px-5 py-2.5 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {c.name}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                  {[primaryPhone, primaryEmail].filter(Boolean).join(' · ')}
                                  {c.source ? ` · ${c.source}` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {primaryPhone ? (
                                  <a
                                    href={buildContactSmsInviteHref(primaryPhone, c.name, myDisplayName)}
                                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300"
                                  >
                                    SMS Invite
                                  </a>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onCopyInviteMessage?.(c.name)}
                                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Share2 size={11} />
                                    <span>Invite</span>
                                  </button>
                                )}
                                {c.id && onRemoveSyncedContact && (
                                  <button
                                    type="button"
                                    onClick={() => onRemoveSyncedContact(c.id!)}
                                    title="Remove synced contact"
                                    aria-label={`Remove ${c.name}`}
                                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Care Network Directory */}
                    <div className="px-5 py-2 bg-slate-50 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      Care Directory · {filteredDirectory.length}
                    </div>
                    {filteredDirectory.map((acc) => (
                      <div key={acc.id} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                            {acc.photoURL ? (
                              <img
                                src={acc.photoURL}
                                alt={acc.displayName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (acc.displayName || 'U').slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {acc.displayName}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {acc.role}
                              {acc.address ? ` · ${acc.address}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {acc.connectionStatus === 'pending_incoming' ||
                          (acc.connectionStatus === 'pending' && !acc.initiatedByMe) ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onAcceptRequest(acc.connectionId)}
                                className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium cursor-pointer"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeclineRequest(acc.connectionId)}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer"
                              >
                                Decline
                              </button>
                            </>
                          ) : acc.connectionStatus === 'accepted' ? (
                            <button
                              type="button"
                              onClick={() => onSelectPeerFromModal(acc.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer"
                            >
                              Chat
                            </button>
                          ) : acc.connectionStatus === 'pending_outgoing' || acc.connectionStatus === 'pending' ? (
                            <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Pending</span>
                          ) : !acc.connectionStatus.startsWith('blocked') ? (
                            <button
                              type="button"
                              disabled={actionLoadingId === acc.id}
                              onClick={() => onSendFriendRequest(acc.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
                            >
                              Connect
                            </button>
                          ) : (
                            <span className="text-xs text-rose-500 font-medium">Blocked</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* BROADCAST MODAL */}
      <AnimatePresence>
        {overlaySheet === 'targeted_broadcast' && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">New Broadcast</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Send one update to matching contacts by location or interest.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseOverlay}
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={onSubmitBroadcast} className="p-5 space-y-3.5 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'address_and_interest' as const, label: 'Address + Interest' },
                    { id: 'address_match' as const, label: 'Address Only' },
                    { id: 'interest_match' as const, label: 'Interest Only' }
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onBroadcastAudienceModeChange(m.id)}
                      className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer border ${
                        broadcastAudienceMode === m.id
                          ? 'bg-teal-600 border-teal-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {(broadcastAudienceMode === 'address_match' || broadcastAudienceMode === 'address_and_interest') && (
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Target District / Location
                    </label>
                    <input
                      type="text"
                      value={broadcastAddress}
                      onChange={(e) => onBroadcastAddressChange(e.target.value)}
                      placeholder="e.g. Kampala, Mbale, Mbarara, Gulu"
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                    />
                  </div>
                )}

                {(broadcastAudienceMode === 'interest_match' || broadcastAudienceMode === 'address_and_interest') && (
                  <div className="space-y-1.5">
                    <label className="block font-medium text-slate-700 dark:text-slate-300">Interests</label>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set([...myInterests, ...COMMON_HEALTH_INTERESTS])).map((tag) => {
                        const active = broadcastInterests.some((i) => i.toLowerCase() === tag.toLowerCase());
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => onToggleBroadcastInterest(tag)}
                            className={`px-2.5 py-1 rounded-md cursor-pointer border ${
                              active
                                ? 'bg-teal-600 border-teal-600 text-white font-medium'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <textarea
                  rows={3}
                  required
                  value={broadcastMessage}
                  onChange={(e) => onBroadcastMessageChange(e.target.value)}
                  placeholder="Write your broadcast update..."
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400 tabular-nums">
                    Will reach {broadcastPreviewCount} contact(s)
                  </span>

                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={broadcastAlsoSms}
                      onChange={(e) => onBroadcastAlsoSmsChange(e.target.checked)}
                      className="accent-teal-600"
                    />
                    <span className="tabular-nums">Also send SMS ({mySmsCredits} credits)</span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onCloseOverlay}
                    className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isBroadcasting || !broadcastMessage.trim()}
                    className="px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-medium cursor-pointer"
                  >
                    {isBroadcasting ? 'Sending...' : 'Send Broadcast'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* NEW GROUP MODAL */}
      <AnimatePresence>
        {isNewGroupOpen && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">New group</h3>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                    Add participants from your care network or synced contacts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseNewGroup}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={onSubmitCreateGroup} className="p-5 space-y-3 text-xs overflow-y-auto flex-1">
                <div>
                  <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">Group Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Family Care Group"
                    value={newGroupForm.name}
                    onChange={(e) => onNewGroupFormChange((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">Category</label>
                    <select
                      value={newGroupForm.category}
                      onChange={(e) => onNewGroupFormChange((f) => ({ ...f, category: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                    >
                      <option value="Community Care">Community Care</option>
                      <option value="Clinical Team">Clinical Team</option>
                      <option value="Family Health">Family Health</option>
                      <option value="Rural VHT Mesh">General Group</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">Location / District</label>
                    <input
                      type="text"
                      placeholder="e.g. Kampala, Gulu"
                      value={newGroupForm.defaultAddress}
                      onChange={(e) => onNewGroupFormChange((f) => ({ ...f, defaultAddress: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-medium text-slate-700 dark:text-slate-300 block mb-1">Description</label>
                  <input
                    type="text"
                    placeholder="Optional description"
                    value={newGroupForm.description}
                    onChange={(e) => onNewGroupFormChange((f) => ({ ...f, description: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                      Participants · {newGroupMemberIds.length} selected
                    </label>
                    <button
                      type="button"
                      onClick={onSwitchToContactsModal}
                      className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Sync Device Contacts
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newGroupMemberSearch}
                    onChange={(e) => onNewGroupMemberSearchChange(e.target.value)}
                    placeholder="Search contacts..."
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                    {accounts.length === 0 ? (
                      <p className="p-3 text-center text-slate-500">No contacts available yet.</p>
                    ) : (
                      accounts
                        .filter((acc) => {
                          const q = newGroupMemberSearch.toLowerCase().trim();
                          if (!q) return true;
                          return (
                            acc.displayName?.toLowerCase().includes(q) ||
                            acc.role?.toLowerCase().includes(q) ||
                            String(acc.address || '').toLowerCase().includes(q)
                          );
                        })
                        .map((acc) => {
                          const selected = newGroupMemberIds.includes(acc.id);
                          const isMatched = matchedContactUsers.some((m) => (m.userId || m.id) === acc.id);
                          return (
                            <label
                              key={acc.id}
                              className="px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                  {acc.displayName}
                                  {isMatched ? ' · From Contacts' : ''}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {acc.role}
                                  {acc.address ? ` · ${acc.address}` : ''}
                                </p>
                              </div>
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() => onToggleNewGroupMember(acc.id)}
                                className="w-4 h-4 accent-teal-600 shrink-0"
                              />
                            </label>
                          );
                        })
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onCloseNewGroup}
                    className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingGroup}
                    className="px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-medium cursor-pointer"
                  >
                    {isCreatingGroup ? 'Creating...' : 'Create Group'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* RESTRICTED PATIENT DOSSIER MODAL */}
      <AnimatePresence>
        {dossierModal.open && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Shared Profile Summary</h3>
                <button type="button" onClick={onCloseDossier} className="p-1 text-slate-500 cursor-pointer">
                  <X size={16} />
                </button>
              </div>
              {dossierModal.loading ? (
                <p className="text-xs text-slate-500 py-4 text-center">Loading...</p>
              ) : dossierModal.restrictedError ? (
                <p className="text-xs text-rose-500">{dossierModal.restrictedError}</p>
              ) : dossierModal.data?.patient ? (
                <div className="space-y-2 text-xs">
                  <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {dossierModal.data.patient.full_name} ({dossierModal.data.patient.mrn})
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {dossierModal.data.patient.district} · Blood {dossierModal.data.patient.blood_group}
                  </p>
                  <p className="text-slate-800 dark:text-slate-200">
                    Allergies: <strong>{dossierModal.data.patient.allergies}</strong>
                  </p>
                </div>
              ) : null}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* IMAGE ATTACHMENT LIGHTBOX */}
      <AnimatePresence>
        {imagePreview && (
          <div
            onClick={onCloseImagePreview}
            className="fixed inset-0 z-[160] bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl w-full rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-2xl"
            >
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-100">
                <span className="font-medium truncate">{imagePreview.name}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={imagePreview.dataUrl}
                    download={imagePreview.name}
                    className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-medium inline-flex items-center gap-1"
                  >
                    <Download size={13} />
                    <span>Save</span>
                  </a>
                  <button
                    type="button"
                    onClick={onCloseImagePreview}
                    className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
              <div className="p-4 flex items-center justify-center bg-slate-950">
                <img
                  src={imagePreview.dataUrl}
                  alt={imagePreview.name}
                  className="max-h-[75vh] w-auto object-contain rounded-lg"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
