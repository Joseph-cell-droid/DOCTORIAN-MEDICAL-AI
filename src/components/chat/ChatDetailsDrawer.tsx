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
    <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[340px] xl:static xl:w-[330px] flex flex-col border-l border-[#d1d7db] dark:border-[#222e35] bg-[#f0f2f5] dark:bg-[#111b21] shrink-0 shadow-2xl xl:shadow-none">
      {/* Drawer Header */}
      <div className="h-16 px-4 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#e9edef] dark:border-[#222e35] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Close contact info"
          >
            <X size={18} />
          </button>
          <h3 className="text-[15.5px] font-semibold text-[#111b21] dark:text-[#e9edef] truncate">
            {selectedRoom ? 'Group info' : selectedPeer ? 'Contact info' : 'Sync & Nearby'}
          </h3>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-3 py-2 bg-white dark:bg-[#111b21] border-b border-[#e9edef] dark:border-[#222e35] shrink-0">
        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33]">
          {[
            { id: 'overview' as const, label: 'Info' },
            { id: 'media' as const, label: `Media (${sharedFiles.length})` },
            { id: 'network' as const, label: 'Sync / P2P' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`px-2 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === t.id
                  ? 'bg-white dark:bg-[#00a884] text-[#008069] dark:text-white shadow-2xs font-semibold'
                  : 'text-[#667781] dark:text-[#8696a0] hover:text-[#111b21] dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 text-xs">
        {activeTab === 'overview' && (
          <>
            {(selectedRoom || selectedPeer) ? (
              <div className="p-4 rounded-xl bg-white dark:bg-[#202c33] space-y-3.5 shadow-2xs text-center">
                <div className="w-20 h-20 mx-auto rounded-full bg-[#dfe5e7] dark:bg-[#6b7c85]/35 text-[#008069] dark:text-[#00a884] flex items-center justify-center font-bold text-xl overflow-hidden">
                  {selectedRoom ? (
                    <Users size={34} />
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
                  <p className="text-base font-bold text-[#111b21] dark:text-[#e9edef] truncate">
                    {selectedRoom ? selectedRoom.name : selectedPeer?.displayName}
                  </p>
                  <p className="text-xs text-[#667781] dark:text-[#8696a0] mt-0.5 truncate">
                    {selectedRoom
                      ? selectedRoom.description || `Group · ${selectedRoom.memberCount || 1} participants`
                      : [selectedPeer?.role, selectedPeer?.address].filter(Boolean).join(' · ') || 'WhatsApp Contact'}
                  </p>
                </div>

                {!selectedRoom && Array.isArray(selectedPeer?.interests) && selectedPeer.interests.length > 0 && (
                  <p className="text-[11px] text-[#008069] dark:text-[#00a884]">
                    {selectedPeer.interests.join(' · ')}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                  <button
                    type="button"
                    onClick={onCopyInvite}
                    className="px-3 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy size={13} />
                    <span>Invite</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMuteThread}
                    className="px-3 py-2 rounded-full bg-[#f0f2f5] dark:bg-[#2a3942] hover:bg-[#e9edef] text-[#111b21] dark:text-[#e9edef] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isMutedThread ? <Bell size={13} /> : <BellOff size={13} />}
                    <span>{isMutedThread ? 'Unmute' : 'Mute'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportTranscript}
                    className="px-3 py-2 rounded-full bg-[#f0f2f5] dark:bg-[#2a3942] hover:bg-[#e9edef] text-[#111b21] dark:text-[#e9edef] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <DownloadCloud size={13} />
                    <span>Export chat</span>
                  </button>
                  {selectedPeer?.patientId && (
                    <button
                      type="button"
                      onClick={() => onInspectDossier(selectedPeer.patientId)}
                      className="px-3 py-2 rounded-full bg-[#f0f2f5] dark:bg-[#2a3942] hover:bg-[#e9edef] text-[#111b21] dark:text-[#e9edef] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
                      className="px-3 py-2 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UserMinus size={13} />
                      <span>Exit group</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-white dark:bg-[#202c33] text-[#667781] dark:text-[#8696a0]">
                Select a chat to view contact details, shared media, or group participants.
              </div>
            )}

            {/* Group Participants */}
            {selectedRoom && !isGuestOrLoggedOut && (
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#202c33] space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#667781] dark:text-[#8696a0] flex items-center gap-1.5">
                    <Users size={14} className="text-[#00a884]" />
                    <span>{selectedRoom.members?.length || selectedRoom.memberCount || 1} participants</span>
                  </span>
                </div>

                {accounts.filter((a) => !(selectedRoom.memberIds || []).includes(a.id)).length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={addMemberUserId}
                      onChange={(e) => onAddMemberUserIdChange(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] text-[#111b21] dark:text-[#e9edef] focus:outline-none"
                    >
                      <option value="">Add participant...</option>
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
                      className="px-3.5 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-50 text-white font-semibold cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </div>
                )}

                <div className="divide-y divide-[#f0f2f5] dark:divide-[#2a3942]">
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
                          <div className="w-8 h-8 rounded-full bg-[#dfe5e7] dark:bg-[#2a3942] text-[#008069] dark:text-[#00a884] text-[11px] font-bold flex items-center justify-center shrink-0">
                            {(m.displayName || 'U').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#111b21] dark:text-[#e9edef] truncate">
                              {m.displayName}
                              {isSelf ? ' (You)' : ''}
                            </p>
                            <p className="text-[10.5px] text-[#667781] dark:text-[#8696a0] truncate">
                              {m.role}
                              {m.groupRole === 'admin' || m.id === selectedRoom.createdBy ? ' · Group Admin' : ''}
                            </p>
                          </div>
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
          <div className="space-y-3.5">
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#202c33] space-y-2 shadow-2xs">
              <h4 className="font-semibold text-[#111b21] dark:text-[#e9edef] flex items-center gap-1.5">
                <Pin size={13} className="text-[#00a884]" />
                <span>Pinned Message</span>
              </h4>
              {currentPinnedMessage ? (
                <div className="p-2.5 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] space-y-1.5">
                  <p className="font-semibold text-[#008069] dark:text-[#00a884]">
                    {currentPinnedMessage.senderName}
                  </p>
                  <p className="text-[#111b21] dark:text-[#e9edef] line-clamp-3">
                    {currentPinnedMessage.content}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => onJumpToMessage(currentPinnedMessage.id)}
                      className="text-[11px] font-semibold text-[#008069] dark:text-[#00a884] hover:underline cursor-pointer"
                    >
                      Go to message
                    </button>
                    <button
                      type="button"
                      onClick={onUnpinMessage}
                      className="text-[11px] text-[#667781] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
                    >
                      Unpin
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[#667781] dark:text-[#8696a0]">No pinned message yet.</p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-[#202c33] space-y-2 shadow-2xs">
              <h4 className="font-semibold text-[#111b21] dark:text-[#e9edef] flex items-center gap-1.5">
                <Star size={13} className="text-amber-500" />
                <span>Starred messages ({starredMsgs.length})</span>
              </h4>
              {starredMsgs.length === 0 ? (
                <p className="text-[#667781] dark:text-[#8696a0]">Star important messages to find them later.</p>
              ) : (
                <div className="space-y-2">
                  {starredMsgs.map((sm) => (
                    <button
                      key={sm.id}
                      type="button"
                      onClick={() => onJumpToMessage(sm.id)}
                      className="w-full text-left p-2.5 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] hover:bg-[#e7fce3] dark:hover:bg-[#0a332c] cursor-pointer space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#111b21] dark:text-[#e9edef] truncate">
                          {sm.senderName}
                        </span>
                        <span className="text-[10px] text-[#667781] tabular-nums">
                          {new Date(sm.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-[#54656f] dark:text-[#aebac1] line-clamp-2">{sm.content}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-[#202c33] space-y-2 shadow-2xs">
              <h4 className="font-semibold text-[#111b21] dark:text-[#e9edef] flex items-center gap-1.5">
                <FileText size={13} className="text-[#00a884]" />
                <span>Media, links and docs ({sharedFiles.length})</span>
              </h4>
              {sharedFiles.length === 0 ? (
                <p className="text-[#667781] dark:text-[#8696a0]">No media or documents shared yet.</p>
              ) : (
                <div className="space-y-2">
                  {sharedFiles.map((item) =>
                    item.file.isImage ? (
                      <button
                        key={item.msgId}
                        type="button"
                        onClick={() => onOpenImagePreview(item.file)}
                        className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] cursor-pointer text-left"
                      >
                        <img
                          src={item.file.dataUrl}
                          alt={item.file.name}
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#111b21] dark:text-[#e9edef] truncate">
                            {item.file.name}
                          </p>
                          <p className="text-[10.5px] text-[#667781] tabular-nums">
                            {item.senderName} · {formatFileSize(item.file.size)}
                          </p>
                        </div>
                      </button>
                    ) : (
                      <a
                        key={item.msgId}
                        href={item.file.dataUrl}
                        download={item.file.name}
                        className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] text-left"
                      >
                        <FileText size={16} className="text-[#00a884] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#111b21] dark:text-[#e9edef] truncate">
                            {item.file.name}
                          </p>
                          <p className="text-[10.5px] text-[#667781] tabular-nums">
                            {item.senderName} · {formatFileSize(item.file.size)}
                          </p>
                        </div>
                        <Download size={14} className="text-[#667781] shrink-0" />
                      </a>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'network' && (
          <div className="space-y-3.5">
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#202c33] space-y-2.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#111b21] dark:text-[#e9edef] flex items-center gap-1.5">
                  {wsConnected ? (
                    <Wifi size={14} className="text-[#00a884]" />
                  ) : (
                    <WifiOff size={14} className="text-amber-500" />
                  )}
                  <span>{wsConnected ? 'Connected' : 'Offline Mode'}</span>
                </span>
                {wsConnected && wsLatencyMs && (
                  <span className="text-[11px] font-mono text-[#667781] tabular-nums">{wsLatencyMs}ms</span>
                )}
              </div>
              <button
                type="button"
                disabled={isSyncingOutbox}
                onClick={onSyncOutbox}
                className="w-full py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={isSyncingOutbox ? 'animate-spin' : ''} />
                <span>Sync Pending Messages ({outboxItems.length})</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-[#202c33] space-y-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#111b21] dark:text-[#e9edef] flex items-center gap-1.5">
                  <Link2 size={14} className="text-[#00a884]" />
                  <span>Nearby Offline Chat</span>
                </span>
                <span className="text-[11px] text-[#667781] tabular-nums">{connectedP2PCount} linked</span>
              </div>

              <div className="p-3 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] space-y-2">
                <p className="font-semibold text-[#111b21] dark:text-[#e9edef]">Share Device QR</p>
                <button
                  type="button"
                  disabled={p2pBusy}
                  onClick={onCreateOffer}
                  className="w-full py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold cursor-pointer disabled:opacity-50"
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
                        className="text-[11px] font-semibold text-[#008069] cursor-pointer hover:underline"
                      >
                        Copy Pair Code
                      </button>
                    </div>
                    <input
                      type="text"
                      value={p2pRemoteAnswerInput}
                      onChange={(e) => onRemoteAnswerChange(e.target.value)}
                      placeholder="Paste peer answer code"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] font-mono"
                    />
                    <button
                      type="button"
                      disabled={!p2pHostPeerId || !p2pRemoteAnswerInput.trim() || p2pBusy}
                      onClick={onCompleteAnswer}
                      className="w-full py-1.5 rounded-full bg-[#111b21] dark:bg-white text-white dark:text-[#111b21] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Connect Device
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] space-y-2">
                <p className="font-semibold text-[#111b21] dark:text-[#e9edef]">Join Nearby Device</p>
                <textarea
                  rows={2}
                  value={p2pRemoteOfferInput}
                  onChange={(e) => onRemoteOfferChange(e.target.value)}
                  placeholder="Paste Host Code"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] font-mono"
                />
                <button
                  type="button"
                  disabled={!p2pRemoteOfferInput.trim() || p2pBusy}
                  onClick={onGenerateAnswer}
                  className="w-full py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  Generate Response
                </button>
                {p2pAnswerCode && (
                  <button
                    type="button"
                    onClick={onCopyAnswer}
                    className="w-full py-1.5 rounded-full bg-white dark:bg-[#202c33] text-[#008069] dark:text-[#00a884] font-semibold cursor-pointer"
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
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21]"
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
