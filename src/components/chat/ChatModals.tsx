import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Smartphone, Upload, UserCheck, Download } from 'lucide-react';
import type { AudienceRoutingMode, CommRoomSummary } from '../../utils/offlineCommServer';
import { COMMON_HEALTH_INTERESTS, type ChatFileAttachment, type OverlaySheet } from './chatTypes';

interface ChatModalsProps {
  overlaySheet: OverlaySheet;
  onCloseOverlay: () => void;
  isGuestOrLoggedOut: boolean;
  summary: { connectedCount: number; pendingIncoming: number };
  contactsSearch: string;
  onContactsSearchChange: (val: string) => void;
  detectedContactsLoading: 'device' | 'vcf' | 'gmail' | null;
  gmailContactsConnected: boolean;
  contactsNotice: string | null;
  matchedContactUsers: Array<{
    userId: string;
    displayName: string;
    role: string;
    address?: string | null;
    matchedVia: 'email' | 'phone';
    matchedValue: string;
    contactName?: string;
    connectionStatus?: string;
    connectionId?: string | null;
  }>;
  unmatchedContacts: Array<{ name: string; phones: string[]; emails: string[] }>;
  filteredDirectory: any[];
  selectedRoom: CommRoomSummary | null;
  actionLoadingId: string | null;
  memberActionBusyId: string | null;
  onDetectDeviceContacts: () => void;
  onImportVcfFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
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
  summary,
  contactsSearch,
  onContactsSearchChange,
  detectedContactsLoading,
  gmailContactsConnected,
  contactsNotice,
  matchedContactUsers,
  unmatchedContacts,
  filteredDirectory,
  selectedRoom,
  actionLoadingId,
  memberActionBusyId,
  onDetectDeviceContacts,
  onImportVcfFile,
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

  return (
    <>
      {/* SHEET 1: CONTACTS & REQUESTS */}
      <AnimatePresence>
        {overlaySheet === 'contacts' && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Contacts &amp; Requests
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {summary.connectedCount} connected · {summary.pendingIncoming} pending request(s)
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

              <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
                <input
                  type="text"
                  value={contactsSearch}
                  onChange={(e) => onContactsSearchChange(e.target.value)}
                  placeholder="Filter by name, address, or interest..."
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                />

                {!isGuestOrLoggedOut && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={vcfInputRef}
                      type="file"
                      accept=".vcf,text/vcard"
                      onChange={onImportVcfFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={detectedContactsLoading !== null}
                      onClick={onDetectDeviceContacts}
                      className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Smartphone size={13} />
                      <span>
                        {detectedContactsLoading === 'device' ? 'Reading Device...' : 'Detect Device Contacts'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={detectedContactsLoading !== null}
                      onClick={() => vcfInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#162036] hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-60 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload size={13} />
                      <span>{detectedContactsLoading === 'vcf' ? 'Importing...' : 'Import .VCF'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={detectedContactsLoading !== null}
                      onClick={onConnectGoogleContacts}
                      className="h-8 px-3 rounded-lg bg-white text-[#1f1f1f] border border-[#747775] hover:bg-[#f8f9fa] disabled:opacity-60 text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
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
                          ? 'Sync Gmail Contacts'
                          : 'Sign in with Google · Gmail Contacts'}
                      </span>
                    </button>
                  </div>
                )}

                {contactsNotice && (
                  <p className="text-[11px] text-[#2563EB] dark:text-blue-400 font-medium">{contactsNotice}</p>
                )}
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {isGuestOrLoggedOut ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Sign in with a registered account to connect with contacts.
                  </div>
                ) : (
                  <>
                    {matchedContactUsers.length > 0 && (
                      <div className="bg-[#EFF6FF]/60 dark:bg-blue-950/20 divide-y divide-blue-100 dark:divide-blue-900/40">
                        <div className="px-5 py-2 text-[11px] font-bold text-[#2563EB] dark:text-blue-300 flex items-center gap-1.5">
                          <UserCheck size={13} />
                          <span>Matched Registered Contacts ({matchedContactUsers.length})</span>
                        </div>
                        {matchedContactUsers.map((m) => (
                          <div key={`match-${m.userId}`} className="px-5 py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {m.displayName}
                                {m.contactName && m.contactName.toLowerCase() !== m.displayName.toLowerCase()
                                  ? ` (${m.contactName})`
                                  : ''}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                Matched via {m.matchedVia} · {m.matchedValue}
                                {m.address ? ` · ${m.address}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {m.connectionStatus === 'accepted' ? (
                                <button
                                  type="button"
                                  onClick={() => onSelectPeerFromModal(m.userId)}
                                  className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Message
                                </button>
                              ) : m.connectionStatus === 'pending_incoming' && m.connectionId ? (
                                <button
                                  type="button"
                                  onClick={() => onAcceptRequest(m.connectionId!)}
                                  className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Accept
                                </button>
                              ) : m.connectionStatus === 'pending_outgoing' || m.connectionStatus === 'pending' ? (
                                <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold">Pending</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={actionLoadingId === m.userId}
                                  onClick={() => onSendFriendRequest(m.userId)}
                                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                                >
                                  Connect
                                </button>
                              )}
                              {selectedRoom && !selectedRoom.memberIds?.includes(m.userId) && (
                                <button
                                  type="button"
                                  disabled={memberActionBusyId === m.userId}
                                  onClick={() => onAddMembersToSelectedGroup([m.userId])}
                                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#162036] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                                >
                                  + Group
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {unmatchedContacts.length > 0 && (
                      <div className="px-5 py-2.5 bg-slate-50 dark:bg-[#0B1120] text-[11px] text-slate-500 dark:text-slate-400">
                        {unmatchedContacts.length} contact(s) are not registered yet (
                        {unmatchedContacts
                          .slice(0, 4)
                          .map((c) => c.name || c.emails[0] || c.phones[0])
                          .filter(Boolean)
                          .join(', ')}
                        {unmatchedContacts.length > 4 ? ` +${unmatchedContacts.length - 4} more` : ''}).
                      </div>
                    )}

                    {filteredDirectory.map((acc) => (
                      <div key={acc.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{acc.displayName}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {acc.role}
                            {acc.address ? ` · ${acc.address}` : ''}
                            {Array.isArray(acc.interests) && acc.interests.length > 0
                              ? ` · ${acc.interests.slice(0, 2).join(', ')}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {acc.connectionStatus === 'pending_incoming' ||
                          (acc.connectionStatus === 'pending' && !acc.initiatedByMe) ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onAcceptRequest(acc.connectionId)}
                                className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeclineRequest(acc.connectionId)}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                              >
                                Decline
                              </button>
                            </>
                          ) : acc.connectionStatus === 'accepted' ? (
                            <button
                              type="button"
                              onClick={() => onSelectPeerFromModal(acc.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                            >
                              Message
                            </button>
                          ) : acc.connectionStatus === 'pending_outgoing' || acc.connectionStatus === 'pending' ? (
                            <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold">Pending</span>
                          ) : !acc.connectionStatus.startsWith('blocked') ? (
                            <button
                              type="button"
                              disabled={actionLoadingId === acc.id}
                              onClick={() => onSendFriendRequest(acc.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                            >
                              Connect
                            </button>
                          ) : (
                            <span className="text-xs text-rose-500 font-semibold">Blocked</span>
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

      {/* SHEET 2: TARGETED BROADCAST */}
      <AnimatePresence>
        {overlaySheet === 'targeted_broadcast' && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Send by Address &amp; Interest
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Reach registered users matching a location district and clinical interest.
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

              <form onSubmit={onSubmitBroadcast} className="space-y-3.5 text-xs">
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
                      className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                        broadcastAudienceMode === m.id
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-slate-100 dark:bg-[#162036] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {(broadcastAudienceMode === 'address_match' || broadcastAudienceMode === 'address_and_interest') && (
                  <div>
                    <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Target Address / District
                    </label>
                    <input
                      type="text"
                      value={broadcastAddress}
                      onChange={(e) => onBroadcastAddressChange(e.target.value)}
                      placeholder="e.g. Kampala, Mbale, Mbarara, Gulu"
                      className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                )}

                {(broadcastAudienceMode === 'interest_match' || broadcastAudienceMode === 'address_and_interest') && (
                  <div className="space-y-1.5">
                    <label className="block font-semibold text-slate-600 dark:text-slate-300">Interests</label>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set([...myInterests, ...COMMON_HEALTH_INTERESTS])).map((tag) => {
                        const active = broadcastInterests.some((i) => i.toLowerCase() === tag.toLowerCase());
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => onToggleBroadcastInterest(tag)}
                            className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                              active
                                ? 'bg-[#2563EB] text-white font-semibold'
                                : 'bg-slate-100 dark:bg-[#162036] text-slate-600 dark:text-slate-300'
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
                  placeholder="Write your targeted update..."
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-900 dark:text-white focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums">
                    Matches {broadcastPreviewCount} user(s)
                  </span>

                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={broadcastAlsoSms}
                      onChange={(e) => onBroadcastAlsoSmsChange(e.target.checked)}
                    />
                    <span>Also send SMS ({mySmsCredits} credits)</span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onCloseOverlay}
                    className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isBroadcasting || !broadcastMessage.trim()}
                    className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white font-semibold cursor-pointer"
                  >
                    {isBroadcasting ? 'Sending...' : 'Send to Matching Users'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: CREATE NEW GROUP */}
      <AnimatePresence>
        {isNewGroupOpen && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4 overflow-hidden"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">Create New Group</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Private workspace visible only to members you add.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCloseNewGroup}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={onSubmitCreateGroup} className="space-y-3 text-xs overflow-y-auto pr-1 flex-1">
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Group Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Maternal Support Circle"
                    value={newGroupForm.name}
                    onChange={(e) => onNewGroupFormChange((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Category</label>
                    <select
                      value={newGroupForm.category}
                      onChange={(e) => onNewGroupFormChange((f) => ({ ...f, category: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-900 dark:text-white focus:outline-none"
                    >
                      <option value="Community Care">Community Care</option>
                      <option value="Clinical Team">Clinical Team</option>
                      <option value="Family Health">Family Health</option>
                      <option value="Rural VHT Mesh">Rural VHT Mesh</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                      Default Address / District
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Kampala, Gulu"
                      value={newGroupForm.defaultAddress}
                      onChange={(e) => onNewGroupFormChange((f) => ({ ...f, defaultAddress: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Interest Tags</label>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_HEALTH_INTERESTS.slice(0, 8).map((tag) => {
                      const active = newGroupForm.defaultInterests.some((t) => t.toLowerCase() === tag.toLowerCase());
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            onNewGroupFormChange((f) => ({
                              ...f,
                              defaultInterests: active
                                ? f.defaultInterests.filter((t) => t.toLowerCase() !== tag.toLowerCase())
                                : [...f.defaultInterests, tag]
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] cursor-pointer ${
                            active
                              ? 'bg-[#2563EB] text-white font-semibold'
                              : 'bg-slate-100 dark:bg-[#162036] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block mb-1">Description</label>
                  <input
                    type="text"
                    placeholder="Group topic or care area"
                    value={newGroupForm.description}
                    onChange={(e) => onNewGroupFormChange((f) => ({ ...f, description: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-600 dark:text-slate-300">
                      Add Registered People ({newGroupMemberIds.length} selected)
                    </label>
                    <button
                      type="button"
                      onClick={onSwitchToContactsModal}
                      className="text-[11px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Detect Device / Gmail Contacts
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newGroupMemberSearch}
                    onChange={(e) => onNewGroupMemberSearchChange(e.target.value)}
                    placeholder="Search registered contacts to add..."
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-900 dark:text-white focus:outline-none"
                  />
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {accounts.length === 0 ? (
                      <p className="p-3 text-center text-slate-500">No registered contacts loaded yet.</p>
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
                          const isMatched = matchedContactUsers.some((m) => m.userId === acc.id);
                          return (
                            <label
                              key={acc.id}
                              className="px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-[#162036]"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                  {acc.displayName}
                                  {isMatched ? ' · From Contacts' : ''}
                                </p>
                                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                                  {acc.role}
                                  {acc.address ? ` · ${acc.address}` : ''}
                                </p>
                              </div>
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() => onToggleNewGroupMember(acc.id)}
                                className="w-4 h-4 accent-[#2563EB] shrink-0"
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
                    className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingGroup}
                    className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-semibold cursor-pointer"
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
              className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Shared Clinical Summary
                </h3>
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
                  <p className="font-semibold text-sm text-slate-900 dark:text-white">
                    {dossierModal.data.patient.full_name} ({dossierModal.data.patient.mrn})
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {dossierModal.data.patient.district} · Blood {dossierModal.data.patient.blood_group}
                  </p>
                  <p className="text-slate-700 dark:text-slate-200">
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
            className="fixed inset-0 z-[160] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl w-full rounded-2xl bg-[#0F1629] border border-slate-800 overflow-hidden shadow-2xl"
            >
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-200">
                <span className="font-semibold truncate">{imagePreview.name}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={imagePreview.dataUrl}
                    download={imagePreview.name}
                    className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold inline-flex items-center gap-1"
                  >
                    <Download size={13} />
                    <span>Download</span>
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
