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
  DownloadCloud
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { NetworkMessage } from '../../api';
import type { CommOutboxItem, CommRoomSummary } from '../../utils/offlineCommServer';
import type { PinnedMessageEntry } from '../../utils/groupChatSmartFeatures';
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
    <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[330px] xl:static xl:w-[320px] flex flex-col border-l border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1629] shrink-0 shadow-2xl xl:shadow-none">
      {/* Drawer Header */}
      <div className="h-16 px-4 border-b border-slate-200/90 dark:border-slate-800/90 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            {selectedRoom ? 'Group Details' : selectedPeer ? 'Contact Details' : 'Network & Sync'}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {selectedRoom ? selectedRoom.name : selectedPeer?.displayName || 'Mesh & P2P Relay'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 flex items-center justify-center cursor-pointer"
          aria-label="Close inspector"
        >
          <X size={16} />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#162036]">
          {[
            { id: 'overview' as const, label: 'Overview' },
            { id: 'media' as const, label: `Media (${sharedFiles.length})` },
            { id: 'network' as const, label: 'Network' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`px-2 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === t.id
                  ? 'bg-white dark:bg-[#2563EB] text-[#2563EB] dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {activeTab === 'overview' && (
          <>
            {(selectedRoom || selectedPeer) ? (
              <div className="space-y-3 pb-4 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] dark:bg-[#162036] text-[#2563EB] dark:text-blue-400 flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden">
                    {selectedRoom ? (
                      <Users size={20} />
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
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                      {selectedRoom ? selectedRoom.name : selectedPeer?.displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {selectedRoom
                        ? selectedRoom.description || 'Private care group'
                        : [selectedPeer?.role, selectedPeer?.address].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>

                {!selectedRoom && Array.isArray(selectedPeer?.interests) && selectedPeer.interests.length > 0 && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Interests: {selectedPeer.interests.join(' · ')}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onCopyInvite}
                    className="px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy size={13} />
                    <span>Copy Invite</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMuteThread}
                    className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isMutedThread ? <Bell size={13} /> : <BellOff size={13} />}
                    <span>{isMutedThread ? 'Unmute' : 'Mute'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportTranscript}
                    className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <DownloadCloud size={13} />
                    <span>Export .txt</span>
                  </button>
                  {selectedPeer?.patientId && (
                    <button
                      type="button"
                      onClick={() => onInspectDossier(selectedPeer.patientId)}
                      className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileHeart size={13} />
                      <span>Dossier</span>
                    </button>
                  )}
                  {selectedRoom && !isGuestOrLoggedOut && (
                    <button
                      type="button"
                      disabled={memberActionBusyId === myLocalId}
                      onClick={() => onLeaveOrRemoveMember(myLocalId)}
                      className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UserMinus size={13} />
                      <span>Leave Group</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-slate-500 dark:text-slate-400">
                Select a conversation to inspect profile info, members, and shared files.
              </p>
            )}

            {/* Group Members Management */}
            {selectedRoom && !isGuestOrLoggedOut && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Users size={14} className="text-[#2563EB]" />
                    <span>Members ({selectedRoom.members?.length || selectedRoom.memberCount || 1})</span>
                  </span>
                </div>

                {accounts.filter((a) => !(selectedRoom.memberIds || []).includes(a.id)).length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={addMemberUserId}
                      onChange={(e) => onAddMemberUserIdChange(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-900 dark:text-white focus:outline-none"
                    >
                      <option value="">Add registered contact...</option>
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
                      className="px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white font-semibold cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </div>
                )}

                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden">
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
                      <div key={m.id} className="px-3 py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {m.displayName}
                            {isSelf ? ' (You)' : ''}
                          </p>
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                            {m.role}
                            {m.address ? ` · ${m.address}` : ''}
                            {m.groupRole === 'admin' || m.id === selectedRoom.createdBy ? ' · Admin' : ''}
                          </p>
                        </div>
                        {canManage && !isSelf && (
                          <button
                            type="button"
                            disabled={memberActionBusyId === m.id}
                            onClick={() => onLeaveOrRemoveMember(m.id)}
                            className="text-rose-500 hover:underline text-[11px] font-semibold cursor-pointer shrink-0"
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
            {/* Pinned Message */}
            <div className="space-y-2">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Pin size={13} className="text-[#2563EB]" />
                <span>Pinned Message</span>
              </h4>
              {currentPinnedMessage ? (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#162036] border border-slate-200/80 dark:border-slate-700/70 space-y-1.5">
                  <p className="font-semibold text-[#2563EB] dark:text-blue-400">
                    {currentPinnedMessage.senderName}
                  </p>
                  <p className="text-slate-700 dark:text-slate-200 line-clamp-3">
                    {currentPinnedMessage.content}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => onJumpToMessage(currentPinnedMessage.id)}
                      className="text-[11px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Jump to message
                    </button>
                    <button
                      type="button"
                      onClick={onUnpinMessage}
                      className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      Unpin
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">No pinned message yet.</p>
              )}
            </div>

            {/* Starred Messages */}
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800/80">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Star size={13} className="text-amber-500" />
                <span>Starred ({starredMsgs.length})</span>
              </h4>
              {starredMsgs.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">Star important clinical updates to find them fast.</p>
              ) : (
                <div className="space-y-2">
                  {starredMsgs.map((sm) => (
                    <button
                      key={sm.id}
                      type="button"
                      onClick={() => onJumpToMessage(sm.id)}
                      className="w-full text-left p-2.5 rounded-xl bg-slate-50 dark:bg-[#162036] hover:bg-[#EFF6FF] dark:hover:bg-[#2563EB]/15 border border-slate-200/70 dark:border-slate-700/70 cursor-pointer space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {sm.senderName}
                        </span>
                        <span className="text-[10px] text-slate-400 tabular-nums">
                          {new Date(sm.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{sm.content}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Shared Media & Documents */}
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800/80">
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <FileText size={13} className="text-[#2563EB]" />
                <span>Shared Files &amp; Photos ({sharedFiles.length})</span>
              </h4>
              {sharedFiles.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">No files shared in this conversation yet.</p>
              ) : (
                <div className="space-y-2">
                  {sharedFiles.map((item) =>
                    item.file.isImage ? (
                      <button
                        key={item.msgId}
                        type="button"
                        onClick={() => onOpenImagePreview(item.file)}
                        className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-[#162036] border border-slate-200/70 dark:border-slate-700/70 cursor-pointer text-left"
                      >
                        <img
                          src={item.file.dataUrl}
                          alt={item.file.name}
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {item.file.name}
                          </p>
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
                        className="w-full flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 dark:bg-[#162036] border border-slate-200/70 dark:border-slate-700/70 text-left hover:border-[#2563EB]/50"
                      >
                        <FileText size={16} className="text-[#2563EB] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {item.file.name}
                          </p>
                          <p className="text-[10.5px] text-slate-500 tabular-nums">
                            {item.senderName} · {formatFileSize(item.file.size)}
                          </p>
                        </div>
                        <Download size={14} className="text-slate-400 shrink-0" />
                      </a>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'network' && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#162036] border border-slate-200/80 dark:border-slate-700/70 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  {wsConnected ? (
                    <Wifi size={14} className="text-emerald-600" />
                  ) : (
                    <WifiOff size={14} className="text-amber-500" />
                  )}
                  <span>{wsConnected ? 'Live Mesh Active' : 'Offline Mode'}</span>
                </span>
                {wsConnected && wsLatencyMs && (
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">{wsLatencyMs}ms</span>
                )}
              </div>
              <button
                type="button"
                disabled={isSyncingOutbox}
                onClick={onSyncOutbox}
                className="w-full py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={isSyncingOutbox ? 'animate-spin' : ''} />
                <span>Sync Outbox Queue ({outboxItems.length})</span>
              </button>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Link2 size={14} className="text-[#2563EB]" />
                  <span>LAN / Hotspot P2P Relay</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">{connectedP2PCount} connected</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#162036] border border-slate-200/70 dark:border-slate-700/70 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">Host Nearby Link</p>
                <button
                  type="button"
                  disabled={p2pBusy}
                  onClick={onCreateOffer}
                  className="w-full py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  Create Offer Code
                </button>
                {p2pOfferCode && (
                  <div className="space-y-2 pt-1">
                    <div className="p-2.5 rounded-lg bg-white flex flex-col items-center gap-1.5">
                      <QRCodeSVG value={p2pOfferCode.slice(0, 1200)} size={108} />
                      <button
                        type="button"
                        onClick={onCopyOffer}
                        className="text-[11px] font-semibold text-[#2563EB] cursor-pointer hover:underline"
                      >
                        Copy Offer Code
                      </button>
                    </div>
                    <input
                      type="text"
                      value={p2pRemoteAnswerInput}
                      onChange={(e) => onRemoteAnswerChange(e.target.value)}
                      placeholder="Paste peer answer code"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono"
                    />
                    <button
                      type="button"
                      disabled={!p2pHostPeerId || !p2pRemoteAnswerInput.trim() || p2pBusy}
                      onClick={onCompleteAnswer}
                      className="w-full py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Connect Device
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#162036] border border-slate-200/70 dark:border-slate-700/70 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">Join Nearby Device</p>
                <textarea
                  rows={2}
                  value={p2pRemoteOfferInput}
                  onChange={(e) => onRemoteOfferChange(e.target.value)}
                  placeholder="Paste Host Offer Code"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="button"
                  disabled={!p2pRemoteOfferInput.trim() || p2pBusy}
                  onClick={onGenerateAnswer}
                  className="w-full py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  Generate Answer
                </button>
                {p2pAnswerCode && (
                  <button
                    type="button"
                    onClick={onCopyAnswer}
                    className="w-full py-1.5 rounded-lg bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-700 text-[#2563EB] dark:text-blue-400 font-semibold cursor-pointer"
                  >
                    Copy Answer Code
                  </button>
                )}
              </div>

              {p2pPeers.length > 0 && (
                <div className="space-y-1.5">
                  {p2pPeers.map((peer) => (
                    <div
                      key={peer.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036]"
                    >
                      <span className="truncate">
                        <strong>{peer.label}</strong> · {peer.state}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDisconnectPeer(peer.id)}
                        className="text-rose-500 font-semibold cursor-pointer shrink-0"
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
