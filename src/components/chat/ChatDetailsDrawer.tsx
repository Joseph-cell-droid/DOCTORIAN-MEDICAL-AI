import React from 'react';
import {
  X,
  Users,
  Copy,
  FileHeart,
  RefreshCw,
  UserMinus,
  Link2,
  Wifi,
  WifiOff,
  Pin,
  Star,
  FileText,
  Download,
  Bell,
  BellOff,
  DownloadCloud,
  Smartphone
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { NetworkMessage } from '../../api';
import type { CommOutboxItem, CommRoomSummary } from '../../utils/offlineCommServer';
import type { PinnedMessageEntry } from '../../utils/groupChatSmartFeatures';
import { formatRelativeSyncTime } from '../../utils/contactsDetector';
import { formatFileSize, type ChatFileAttachment, type InspectorTab } from './chatTypes';

interface ChatDetailsDrawerProps {
  open: boolean;
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onClose: () => void;
  selectedRoom: CommRoomSummary | null;
  selectedPeer: any | null;
  myLocalId: string;
  myDisplayName: string;
  isGuestOrLoggedOut: boolean;
  accounts: any[];
  messages: NetworkMessage[];
  starredIds: string[];
  currentPinnedMessage?: PinnedMessageEntry;
  isMutedThread: boolean;
  addMemberUserId: string;
  memberActionBusyId: string | null;
  outboxItems: CommOutboxItem[];
  isSyncingOutbox: boolean;
  wsConnected: boolean;
  wsLatencyMs: number | null;
  connectedP2PCount: number;
  p2pPeers: Array<{ id: string; label: string; state: string; connectedAt?: string }>;
  p2pHostPeerId: string | null;
  p2pOfferCode: string;
  p2pRemoteOfferInput: string;
  p2pAnswerCode: string;
  p2pRemoteAnswerInput: string;
  p2pBusy: boolean;
  syncedContactsCount?: number;
  lastContactsSyncAt?: string | null;
  autoSyncContactsEnabled?: boolean;
  onToggleAutoSyncContacts?: (enabled: boolean) => void;
  onOpenContactsManager?: () => void;
  onCopyInvite: () => void;
  onInspectDossier: (patientId: string) => void;
  onExportTranscript: () => void;
  onToggleMuteThread: () => void;
  onSyncOutbox: () => void;
  onLeaveOrRemoveMember: (userId: string) => void;
  onAddMemberUserIdChange: (id: string) => void;
  onAddMembersToGroup: (ids: string[]) => void;
  onUnpinMessage: () => void;
  onJumpToMessage: (msgId: string) => void;
  onOpenImagePreview: (att: ChatFileAttachment) => void;
  onCreateOffer: () => void;
  onCopyOffer: () => void;
  onRemoteAnswerChange: (val: string) => void;
  onCompleteAnswer: () => void;
  onRemoteOfferChange: (val: string) => void;
  onGenerateAnswer: () => void;
  onCopyAnswer: () => void;
  onDisconnectPeer: (peerId: string) => void;
}

export const ChatDetailsDrawer: React.FC<ChatDetailsDrawerProps> = ({
  open,
  activeTab,
  onTabChange,
  onClose,
  selectedRoom,
  selectedPeer,
  myLocalId,
  myDisplayName,
  isGuestOrLoggedOut,
  accounts,
  messages,
  starredIds,
  currentPinnedMessage,
  isMutedThread,
  addMemberUserId,
  memberActionBusyId,
  outboxItems,
  isSyncingOutbox,
  wsConnected,
  wsLatencyMs,
  connectedP2PCount,
  p2pPeers,
  p2pHostPeerId,
  p2pOfferCode,
  p2pRemoteOfferInput,
  p2pAnswerCode,
  p2pRemoteAnswerInput,
  p2pBusy,
  syncedContactsCount = 0,
  lastContactsSyncAt = null,
  autoSyncContactsEnabled = true,
  onToggleAutoSyncContacts,
  onOpenContactsManager,
  onCopyInvite,
  onInspectDossier,
  onExportTranscript,
  onToggleMuteThread,
  onSyncOutbox,
  onLeaveOrRemoveMember,
  onAddMemberUserIdChange,
  onAddMembersToGroup,
  onUnpinMessage,
  onJumpToMessage,
  onOpenImagePreview,
  onCreateOffer,
  onCopyOffer,
  onRemoteAnswerChange,
  onCompleteAnswer,
  onRemoteOfferChange,
  onGenerateAnswer,
  onCopyAnswer,
  onDisconnectPeer
}) => {
  if (!open) return null;

  const starredMsgs = messages.filter((m) => starredIds.includes(m.id));
  const sharedFiles = messages
    .map((m) => ({
      msgId: m.id,
      senderName: m.senderName,
      createdAt: m.createdAt,
      file: (m.attachments as any)?.fileAttachment as ChatFileAttachment | undefined
    }))
    .filter((item): item is { msgId: string; senderName: string; createdAt: string; file: ChatFileAttachment } =>
      Boolean(item.file && item.file.dataUrl)
    );

  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[340px] xl:static xl:w-[330px] flex flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 shadow-2xl xl:shadow-none">
      {/* Header */}
      <div className="h-16 px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close details panel"
          >
            <X size={18} />
          </button>
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
            {selectedRoom ? 'Group details' : selectedPeer ? 'Contact details' : 'Sync & Nearby'}
          </h3>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          {[
            { id: 'overview' as const, label: 'Info' },
            { id: 'media' as const, label: `Media ${sharedFiles.length > 0 ? sharedFiles.length : ''}`.trim() },
            { id: 'network' as const, label: 'Sync / P2P' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`px-2 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                activeTab === t.id
                  ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {activeTab === 'overview' && (
          <>
            {selectedRoom || selectedPeer ? (
              <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-3.5 text-center">
                <div
                  className={`w-18 h-18 mx-auto flex items-center justify-center font-semibold text-xl overflow-hidden ${
                    selectedRoom
                      ? 'rounded-2xl bg-teal-100/80 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300'
                      : 'rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {selectedRoom ? (
                    <Users size={30} />
                  ) : selectedPeer?.photoURL ? (
                    <img
                      src={selectedPeer.photoURL}
                      alt={selectedPeer.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (selectedPeer?.displayName || 'U').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <p className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {selectedRoom ? selectedRoom.name : selectedPeer?.displayName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {selectedRoom
                      ? selectedRoom.description || `Group · ${selectedRoom.memberCount || 1} members`
                      : [selectedPeer?.role, selectedPeer?.address].filter(Boolean).join(' · ') || 'Care contact'}
                  </p>
                </div>

                {!selectedRoom && Array.isArray(selectedPeer?.interests) && selectedPeer.interests.length > 0 && (
                  <p className="text-[11px] text-teal-700 dark:text-teal-400">
                    {selectedPeer.interests.join(' · ')}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={onCopyInvite}
                    className="px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy size={13} />
                    <span>Invite</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMuteThread}
                    className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isMutedThread ? <Bell size={13} /> : <BellOff size={13} />}
                    <span>{isMutedThread ? 'Unmute' : 'Mute'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportTranscript}
                    className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <DownloadCloud size={13} />
                    <span>Export</span>
                  </button>
                  {selectedPeer?.patientId && (
                    <button
                      type="button"
                      onClick={() => onInspectDossier(selectedPeer.patientId)}
                      className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileHeart size={13} />
                      <span>Profile</span>
                    </button>
                  )}
                  {selectedRoom && !isGuestOrLoggedOut && (
                    <button
                      type="button"
                      disabled={memberActionBusyId === myLocalId}
                      onClick={() => onLeaveOrRemoveMember(myLocalId)}
                      className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UserMinus size={13} />
                      <span>Exit group</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-slate-500 dark:text-slate-400">
                Select a conversation to view contact info, shared media, or group participants.
              </p>
            )}

            {/* Group Participants */}
            {selectedRoom && !isGuestOrLoggedOut && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 tabular-nums">
                    <Users size={14} className="text-teal-600 dark:text-teal-400" />
                    <span>{selectedRoom.members?.length || selectedRoom.memberCount || 1} members</span>
                  </span>
                </div>

                {accounts.filter((a) => !(selectedRoom.memberIds || []).includes(a.id)).length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={addMemberUserId}
                      onChange={(e) => onAddMemberUserIdChange(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none"
                    >
                      <option value="">Add member...</option>
                      {accounts
                        .filter((a) => !(selectedRoom.memberIds || []).includes(a.id))
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.displayName} ({a.role})
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      disabled={!addMemberUserId || memberActionBusyId !== null}
                      onClick={() => addMemberUserId && onAddMembersToGroup([addMemberUserId])}
                      className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-medium cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </div>
                )}

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(selectedRoom.members && selectedRoom.members.length > 0
                    ? selectedRoom.members
                    : [
                        {
                          id: myLocalId,
                          displayName: myDisplayName || 'You',
                          role: 'member',
                          groupRole: 'admin'
                        }
                      ]
                  ).map((m) => {
                    const canManage = selectedRoom.createdBy === myLocalId || selectedRoom.myRole === 'admin';
                    const isSelf = m.id === myLocalId;
                    return (
                      <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center justify-center shrink-0">
                            {(m.displayName || 'U').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                              {m.displayName}
                              {isSelf ? ' (You)' : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {m.role}
                              {m.groupRole === 'admin' || m.id === selectedRoom.createdBy ? ' · Admin' : ''}
                            </p>
                          </div>
                        </div>
                        {canManage && !isSelf && (
                          <button
                            type="button"
                            disabled={memberActionBusyId === m.id}
                            onClick={() => onLeaveOrRemoveMember(m.id)}
                            className="text-rose-600 dark:text-rose-400 hover:underline text-[11px] font-medium cursor-pointer shrink-0"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'media' && (
          <div className="space-y-5">
            <div className="space-y-2">
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Pin size={13} className="text-teal-600 dark:text-teal-400" />
                <span>Pinned message</span>
              </h4>
              {currentPinnedMessage ? (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <p className="font-semibold text-teal-700 dark:text-teal-400">{currentPinnedMessage.senderName}</p>
                  <p className="text-slate-800 dark:text-slate-200 line-clamp-3">{currentPinnedMessage.content}</p>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => onJumpToMessage(currentPinnedMessage.id)}
                      className="text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Jump to message
                    </button>
                    <button
                      type="button"
                      onClick={onUnpinMessage}
                      className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Unpin
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">No pinned message yet.</p>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 tabular-nums">
                <Star size={13} className="text-amber-500" />
                <span>Starred · {starredMsgs.length}</span>
              </h4>
              {starredMsgs.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">Star important messages to find them quickly.</p>
              ) : (
                <div className="space-y-2">
                  {starredMsgs.map((sm) => (
                    <button
                      key={sm.id}
                      type="button"
                      onClick={() => onJumpToMessage(sm.id)}
                      className="w-full text-left p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/40 cursor-pointer space-y-0.5 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {sm.senderName}
                        </span>
                        <span className="text-[10.5px] text-slate-500 tabular-nums">
                          {new Date(sm.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{sm.content}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 tabular-nums">
                <FileText size={13} className="text-teal-600 dark:text-teal-400" />
                <span>Files &amp; media · {sharedFiles.length}</span>
              </h4>
              {sharedFiles.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">No media or documents shared yet.</p>
              ) : (
                <div className="space-y-2">
                  {sharedFiles.map((item) =>
                    item.file.isImage ? (
                      <button
                        key={item.msgId}
                        type="button"
                        onClick={() => onOpenImagePreview(item.file)}
                        className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 cursor-pointer text-left hover:bg-slate-100 dark:hover:bg-slate-700/70"
                      >
                        <img
                          src={item.file.dataUrl}
                          alt={item.file.name}
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{item.file.name}</p>
                          <p className="text-[10.5px] text-slate-500 tabular-nums">
                            {item.senderName} · {formatFileSize(item.file.size)}
                          </p>
                        </div>
                      </button>
                    ) : (
                      <a
                        key={item.msgId}
                        href={item.file.dataUrl}
                        download={item.file.name}
                        className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-left hover:bg-slate-100 dark:hover:bg-slate-700/70"
                      >
                        <FileText size={16} className="text-teal-600 dark:text-teal-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{item.file.name}</p>
                          <p className="text-[10.5px] text-slate-500 tabular-nums">
                            {item.senderName} · {formatFileSize(item.file.size)}
                          </p>
                        </div>
                        <Download size={14} className="text-slate-500 shrink-0" />
                      </a>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'network' && (
          <div className="space-y-5">
            {/* Per-Account Contact Sync Control */}
            {!isGuestOrLoggedOut && (
              <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Smartphone size={14} className="text-teal-600 dark:text-teal-400" />
                    <span>Account Contacts</span>
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {syncedContactsCount} saved
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Last synced: {formatRelativeSyncTime(lastContactsSyncAt)}. Stored privately for this account only.
                </p>
                {onToggleAutoSyncContacts && (
                  <label className="flex items-center justify-between gap-2 text-[11.5px] text-slate-700 dark:text-slate-300 cursor-pointer py-1">
                    <span>Auto-sync on login</span>
                    <input
                      type="checkbox"
                      checked={autoSyncContactsEnabled}
                      onChange={(e) => onToggleAutoSyncContacts(e.target.checked)}
                      className="w-4 h-4 accent-teal-600"
                    />
                  </label>
                )}
                {onOpenContactsManager && (
                  <button
                    type="button"
                    onClick={onOpenContactsManager}
                    className="w-full py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-medium cursor-pointer"
                  >
                    Manage Synced Contacts
                  </button>
                )}
              </div>
            )}

            {/* Connection & Outbox */}
            <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  {wsConnected ? (
                    <Wifi size={14} className="text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <WifiOff size={14} className="text-amber-500" />
                  )}
                  <span>{wsConnected ? 'Connected' : 'Offline Mode'}</span>
                </span>
                {wsConnected && wsLatencyMs && (
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">{wsLatencyMs}ms</span>
                )}
              </div>
              <button
                type="button"
                disabled={isSyncingOutbox}
                onClick={onSyncOutbox}
                className="w-full py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={isSyncingOutbox ? 'animate-spin' : ''} />
                <span>Sync pending messages · {outboxItems.length}</span>
              </button>
            </div>

            {/* Nearby Offline P2P */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Link2 size={14} className="text-teal-600 dark:text-teal-400" />
                  <span>Nearby Offline Chat</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">{connectedP2PCount} linked</span>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Share Device QR</p>
                <button
                  type="button"
                  disabled={p2pBusy}
                  onClick={onCreateOffer}
                  className="w-full py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-medium cursor-pointer disabled:opacity-50"
                >
                  Generate Pair Code
                </button>
                {p2pOfferCode && (
                  <div className="space-y-2 pt-1">
                    <div className="p-2.5 rounded-lg bg-white flex flex-col items-center gap-1.5">
                      <QRCodeSVG value={p2pOfferCode.slice(0, 1200)} size={108} />
                      <button
                        type="button"
                        onClick={onCopyOffer}
                        className="text-[11px] font-medium text-teal-700 cursor-pointer hover:underline"
                      >
                        Copy Pair Code
                      </button>
                    </div>
                    <input
                      type="text"
                      value={p2pRemoteAnswerInput}
                      onChange={(e) => onRemoteAnswerChange(e.target.value)}
                      placeholder="Paste peer answer code"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                    />
                    <button
                      type="button"
                      disabled={!p2pHostPeerId || !p2pRemoteAnswerInput.trim() || p2pBusy}
                      onClick={onCompleteAnswer}
                      className="w-full py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-medium cursor-pointer disabled:opacity-50"
                    >
                      Connect Device
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Join Nearby Device</p>
                <textarea
                  rows={2}
                  value={p2pRemoteOfferInput}
                  onChange={(e) => onRemoteOfferChange(e.target.value)}
                  placeholder="Paste host code"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                />
                <button
                  type="button"
                  disabled={!p2pRemoteOfferInput.trim() || p2pBusy}
                  onClick={onGenerateAnswer}
                  className="w-full py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-medium cursor-pointer disabled:opacity-50"
                >
                  Generate Response
                </button>
                {p2pAnswerCode && (
                  <button
                    type="button"
                    onClick={onCopyAnswer}
                    className="w-full py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-teal-700 dark:text-teal-400 font-medium cursor-pointer"
                  >
                    Copy Response Code
                  </button>
                )}
              </div>

              {p2pPeers.length > 0 && (
                <div className="space-y-1.5">
                  {p2pPeers.map((peer) => (
                    <div
                      key={peer.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800"
                    >
                      <span className="truncate">
                        <strong>{peer.label}</strong> · {peer.state}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDisconnectPeer(peer.id)}
                        className="text-rose-600 dark:text-rose-400 font-medium cursor-pointer shrink-0"
                      >
                        Disconnect
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
