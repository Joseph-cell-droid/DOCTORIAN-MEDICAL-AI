import React, { useRef, useState } from 'react';
import {
  ShieldAlert,
  Lock,
  UserPlus,
  Tag,
  Smartphone,
  Star,
  Pin,
  Clock,
  Check,
  CheckCheck,
  Reply,
  SmilePlus,
  Languages,
  Copy,
  Volume2,
  VolumeX,
  Trash2,
  FileText,
  Download,
  AlertTriangle,
  ChevronDown
} from 'lucide-react';
import type { NetworkMessage } from '../../api';
import {
  buildNativeSmsLink,
  type CommRoomSummary,
  type OfflineCommMessage
} from '../../utils/offlineCommServer';
import {
  SMART_REACTION_EMOJIS,
  formatChatDayDivider,
  parsePollMessage,
  type PinnedMessageEntry
} from '../../utils/groupChatSmartFeatures';
import { formatFileSize, type ChatFileAttachment } from './chatTypes';

interface ChatMessageListProps {
  selectedRoom: CommRoomSummary | null;
  selectedPeer: any | null;
  myLocalId: string;
  currentThreadKey: string;
  threadBlockedInfo: { blocked: boolean; status?: string; reason?: string | null };
  displayedMessages: NetworkMessage[];
  starredOnlyFilter: boolean;
  threadSearchQuery: string;
  currentPinnedMessage?: PinnedMessageEntry;
  reactionsMap: Record<string, Record<string, string[]>>;
  starredIds: string[];
  pollVotesMap: Record<string, Record<string, number>>;
  activeMessageActionsId: string | null;
  reactionPickerMsgId: string | null;
  translatedMessagesMap: Record<string, { translatedText: string; targetLanguage: string; preservedTerms: string[] }>;
  translatingMessageId: string | null;
  chatVoiceTargetLang: string;
  speakingMessageId: string | null;
  isTypingInCurrentThread: boolean;
  typingSenderName?: string;
  requestNoteMap: Record<string, string>;
  actionLoadingId: string | null;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  onRequestNoteChange: (peerId: string, val: string) => void;
  onSendFriendRequest: (peerId: string) => void;
  onAcceptRequest: (connId: string) => void;
  onDeclineRequest: (connId: string) => void;
  onUnblockPeer: (connId: string) => void;
  onSetActiveMessageActionsId: (fn: (curr: string | null) => string | null) => void;
  onSetReactionPickerMsgId: (fn: (curr: string | null) => string | null) => void;
  onReplyTo: (quote: { id: string; senderName: string; content: string }) => void;
  onToggleReaction: (msgId: string, emoji: string) => void;
  onToggleStar: (msgId: string) => void;
  onTranslateMessage: (msgId: string, text: string) => void;
  onTogglePinMessage: (entry: PinnedMessageEntry) => void;
  onCastPollVote: (pollId: string, optionIdx: number) => void;
  onCopyMessage: (text: string) => void;
  onSpeakMessage: (msgId: string, text: string) => void;
  onHideMessageLocally: (msgId: string) => void;
  onOpenImagePreview: (att: ChatFileAttachment) => void;
}

const SENDER_NAME_COLORS = [
  'text-teal-700 dark:text-teal-400',
  'text-sky-700 dark:text-sky-400',
  'text-indigo-700 dark:text-indigo-400',
  'text-amber-700 dark:text-amber-400',
  'text-rose-700 dark:text-rose-400'
];

function getSenderColorClass(senderName: string): string {
  let hash = 0;
  for (let i = 0; i < senderName.length; i++) {
    hash = (hash * 31 + senderName.charCodeAt(i)) | 0;
  }
  return SENDER_NAME_COLORS[Math.abs(hash) % SENDER_NAME_COLORS.length];
}

export const ChatMessageList: React.FC<ChatMessageListProps> = ({
  selectedRoom,
  selectedPeer,
  myLocalId,
  currentThreadKey,
  threadBlockedInfo,
  displayedMessages,
  starredOnlyFilter,
  threadSearchQuery,
  currentPinnedMessage,
  reactionsMap,
  starredIds,
  pollVotesMap,
  activeMessageActionsId,
  reactionPickerMsgId,
  translatedMessagesMap,
  translatingMessageId,
  chatVoiceTargetLang,
  speakingMessageId,
  isTypingInCurrentThread,
  typingSenderName,
  requestNoteMap,
  actionLoadingId,
  messagesEndRef,
  onRequestNoteChange,
  onSendFriendRequest,
  onAcceptRequest,
  onDeclineRequest,
  onUnblockPeer,
  onSetActiveMessageActionsId,
  onSetReactionPickerMsgId,
  onReplyTo,
  onToggleReaction,
  onToggleStar,
  onTranslateMessage,
  onTogglePinMessage,
  onCastPollVote,
  onCopyMessage,
  onSpeakMessage,
  onHideMessageLocally,
  onOpenImagePreview
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 180);
  };

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className="relative z-10 flex-1 py-5 px-3 sm:px-6 lg:px-10 overflow-y-auto min-h-[260px] space-y-2 bg-slate-50 dark:bg-slate-950"
    >
      {/* Privacy Notice */}
      {displayedMessages.length > 0 && (
        <div className="flex justify-center pb-2">
          <div className="max-w-md px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-[11px] text-center inline-flex items-center gap-1.5">
            <Lock size={11} className="text-teal-600 dark:text-teal-400 shrink-0" />
            <span>Messages in this thread are private to participants.</span>
          </div>
        </div>
      )}

      {selectedPeer && (threadBlockedInfo.blocked || selectedPeer.connectionStatus.startsWith('blocked')) ? (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2.5 my-8 max-w-sm mx-auto">
          <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Contact blocked</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selectedPeer.blockReason || threadBlockedInfo.reason || 'Unblock to resume messaging or calling.'}
          </p>
          {selectedPeer.canUnblock && selectedPeer.connectionId && (
            <button
              type="button"
              onClick={() => onUnblockPeer(selectedPeer.connectionId)}
              className="mt-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer"
            >
              Unblock Contact
            </button>
          )}
        </div>
      ) : selectedPeer && selectedPeer.connectionStatus !== 'accepted' ? (
        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3 my-8 max-w-sm mx-auto">
          <Lock className="w-8 h-8 text-teal-600 dark:text-teal-400 mx-auto" />
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {selectedPeer.connectionStatus === 'pending_outgoing' ||
            (selectedPeer.connectionStatus === 'pending' && selectedPeer.initiatedByMe)
              ? 'Request Sent'
              : selectedPeer.connectionStatus === 'pending_incoming' ||
                (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe)
              ? 'Contact Request'
              : `Connect with ${selectedPeer.displayName}`}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {selectedPeer.address ? `${selectedPeer.address} · ` : ''}
            Accept or send a request to start secure messages, voice notes, and calls.
          </p>
          {selectedPeer.connectionStatus === 'pending_incoming' ||
          (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe) ? (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onAcceptRequest(selectedPeer.connectionId)}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => onDeclineRequest(selectedPeer.connectionId)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer"
              >
                Decline
              </button>
            </div>
          ) : selectedPeer.connectionStatus === 'none' || selectedPeer.connectionStatus === 'declined' ? (
            <div className="space-y-2.5 pt-1">
              <input
                type="text"
                value={requestNoteMap[selectedPeer.id] || ''}
                onChange={(e) => onRequestNoteChange(selectedPeer.id, e.target.value)}
                placeholder="Add a short note (optional)"
                className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
              />
              <button
                type="button"
                disabled={actionLoadingId === selectedPeer.id}
                onClick={() => onSendFriendRequest(selectedPeer.id)}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
              >
                <UserPlus size={14} />
                <span>Send Request</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : displayedMessages.length === 0 ? (
        <div className="max-w-md mx-auto my-10 px-5 py-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
          <p className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
            <Lock size={12} className="text-teal-600 dark:text-teal-400" />
            <span>
              {starredOnlyFilter
                ? 'No starred messages in this conversation.'
                : threadSearchQuery
                ? `No messages matching "${threadSearchQuery}".`
                : selectedRoom
                ? `Start the conversation in "${selectedRoom.name}".`
                : `Send your first message to ${selectedPeer?.displayName}.`}
            </span>
          </p>
        </div>
      ) : (
        displayedMessages.map((m, idx) => {
          const msgAny = m as OfflineCommMessage;
          const isMine = m.senderId === myLocalId;
          const isQueuedOffline = Boolean(msgAny.offlineQueued || msgAny.deliveryStatus === 'QUEUED_OFFLINE');
          const isLocalP2P = msgAny.deliveryMode === 'lan_p2p' || msgAny.deliveryStatus === 'DELIVERED_LOCAL_P2P';
          const quote = msgAny.replyTo || (msgAny.attachments as any)?.replyTo;
          const fileAttachment = (msgAny.attachments as any)?.fileAttachment as ChatFileAttachment | undefined;
          const prevMsg = idx > 0 ? displayedMessages[idx - 1] : null;
          const dayLabel = formatChatDayDivider(m.createdAt);
          const prevDayLabel = prevMsg ? formatChatDayDivider(prevMsg.createdAt) : '';
          const showDayDivider = idx === 0 || dayLabel !== prevDayLabel;
          const isFirstInRun = idx === 0 || showDayDivider || prevMsg?.senderId !== m.senderId;
          const parsedPoll = parsePollMessage(m.content);
          const msgReactions = reactionsMap[m.id] || {};
          const hasReactions = Object.keys(msgReactions).length > 0;
          const isStarred = starredIds.includes(m.id);
          const isMsgPinned = currentPinnedMessage?.id === m.id;
          const pollVoteRecord = parsedPoll ? pollVotesMap[parsedPoll.pollId] || {} : {};
          const myVoteIndex = parsedPoll ? pollVoteRecord[myLocalId] : undefined;
          const totalVotes = Object.keys(pollVoteRecord).length;
          const actionsVisible = activeMessageActionsId === m.id || reactionPickerMsgId === m.id;
          const isTargeted =
            Boolean(m.audienceMode && m.audienceMode !== 'channel_all') &&
            (Boolean(m.targetAddress) || Boolean(m.targetInterests && m.targetInterests.length > 0));
          const isUrgent = m.priority === 'urgent' || m.priority === 'stat_emergency';
          const isSpeaking = speakingMessageId === m.id;

          return (
            <React.Fragment key={m.id}>
              {showDayDivider && (
                <div className="flex justify-center py-3">
                  <span className="px-3 py-1 rounded-md bg-slate-200/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[11px] font-medium whitespace-nowrap">
                    {dayLabel}
                  </span>
                </div>
              )}

              <div
                id={`chat-msg-${m.id}`}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} group relative ${
                  hasReactions ? 'mb-3' : isFirstInRun ? 'pt-1' : ''
                }`}
              >
                <div className={`flex items-end gap-1.5 max-w-[90%] sm:max-w-[72%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                  {/* Modern Message Bubble */}
                  <div
                    onClick={() => onSetActiveMessageActionsId((curr) => (curr === m.id ? null : m.id))}
                    className={`px-3.5 py-2 text-[14px] leading-[1.45] relative cursor-pointer ${
                      isMine
                        ? `bg-teal-700 text-white rounded-2xl ${isFirstInRun ? 'rounded-tr-sm' : ''}`
                        : `bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-2xl ${
                            isFirstInRun ? 'rounded-tl-sm' : ''
                          }`
                    }`}
                  >
                    {/* Group Sender Name */}
                    {!isMine && selectedRoom && isFirstInRun && (
                      <p className={`text-[12px] font-semibold mb-0.5 ${getSenderColorClass(m.senderName || 'User')}`}>
                        {m.senderName}
                      </p>
                    )}

                    {isUrgent && (
                      <p
                        className={`text-[11px] font-semibold mb-1 flex items-center gap-1 ${
                          isMine ? 'text-amber-200' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        <AlertTriangle size={12} className="shrink-0" />
                        <span>{m.priority === 'stat_emergency' ? 'Urgent Alert' : 'Important'}</span>
                      </p>
                    )}

                    {isTargeted && (
                      <p
                        className={`text-[11px] mb-1 flex items-center gap-1 ${
                          isMine ? 'text-teal-100' : 'text-teal-700 dark:text-teal-400'
                        }`}
                      >
                        <Tag size={11} className="shrink-0" />
                        <span>
                          Broadcast ·{' '}
                          {[
                            m.targetAddress,
                            Array.isArray(m.targetInterests) && m.targetInterests.length > 0
                              ? m.targetInterests.join(', ')
                              : null
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </p>
                    )}

                    {/* Quoted Reply Box (hairline border, no thick left bar) */}
                    {quote && (
                      <div
                        className={`mb-1.5 px-2.5 py-1.5 rounded-lg text-[12px] border ${
                          isMine
                            ? 'bg-teal-800/60 border-teal-500/40 text-teal-50'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <p className={`font-semibold truncate ${isMine ? 'text-teal-200' : 'text-teal-700 dark:text-teal-400'}`}>
                          {quote.senderName}
                        </p>
                        <p className="line-clamp-2">{quote.content}</p>
                      </div>
                    )}

                    {m.subject && !parsedPoll && (
                      <p
                        className={`font-semibold text-[12.5px] mb-0.5 ${
                          isMine ? 'text-teal-100' : 'text-teal-700 dark:text-teal-400'
                        }`}
                      >
                        {m.subject}
                      </p>
                    )}

                    {/* Attachments */}
                    {fileAttachment && (
                      <div className="mb-1.5" onClick={(e) => e.stopPropagation()}>
                        {fileAttachment.isImage ? (
                          <button
                            type="button"
                            onClick={() => onOpenImagePreview(fileAttachment)}
                            className="block rounded-xl overflow-hidden cursor-zoom-in"
                          >
                            <img
                              src={fileAttachment.dataUrl}
                              alt={fileAttachment.name}
                              className="max-h-64 w-auto object-cover"
                            />
                          </button>
                        ) : fileAttachment.isAudio ? (
                          <div className="py-1 min-w-[210px]">
                            <audio controls src={fileAttachment.dataUrl} className="w-full h-9" />
                          </div>
                        ) : (
                          <a
                            href={fileAttachment.dataUrl}
                            download={fileAttachment.name}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors ${
                              isMine
                                ? 'bg-teal-800/60 hover:bg-teal-800 text-white'
                                : 'bg-slate-100 dark:bg-slate-900 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            <FileText size={18} className={isMine ? 'text-teal-200 shrink-0' : 'text-teal-600 dark:text-teal-400 shrink-0'} />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate">{fileAttachment.name}</p>
                              <p className={`text-[10.5px] tabular-nums ${isMine ? 'text-teal-200' : 'text-slate-500 dark:text-slate-400'}`}>
                                {formatFileSize(fileAttachment.size)}
                              </p>
                            </div>
                            <Download size={14} className="shrink-0 opacity-80" />
                          </a>
                        )}
                      </div>
                    )}

                    {/* Poll or Text Body */}
                    {parsedPoll ? (
                      <div className="space-y-2 min-w-[220px] py-0.5" onClick={(e) => e.stopPropagation()}>
                        <p className="font-semibold text-[14px]">{parsedPoll.question}</p>
                        <div className="space-y-1.5">
                          {parsedPoll.options.map((opt, optIdx) => {
                            const count = Object.values(pollVoteRecord).filter((v) => v === optIdx).length;
                            const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                            const isSelectedOpt = myVoteIndex === optIdx;
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                onClick={() => onCastPollVote(parsedPoll.pollId, optIdx)}
                                className={`w-full relative overflow-hidden rounded-lg border px-3 py-1.5 text-left text-xs cursor-pointer ${
                                  isMine
                                    ? isSelectedOpt
                                      ? 'border-white font-semibold'
                                      : 'border-teal-400/50 hover:bg-teal-800/50'
                                    : isSelectedOpt
                                    ? 'border-teal-600 font-semibold'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                                }`}
                              >
                                <div
                                  className={`absolute inset-y-0 left-0 ${isMine ? 'bg-white/20' : 'bg-teal-500/20'}`}
                                  style={{ width: `${pct}%` }}
                                />
                                <div className="relative flex items-center justify-between gap-2">
                                  <span>{opt}</span>
                                  <span className="text-[10.5px] tabular-nums">{pct}%</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        <p className={`text-[10.5px] tabular-nums ${isMine ? 'text-teal-200' : 'text-slate-500 dark:text-slate-400'}`}>
                          {totalVotes} vote{totalVotes === 1 ? '' : 's'}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="whitespace-pre-wrap break-words">{m.content}</p>
                        {translatedMessagesMap[m.id] && (
                          <div
                            className={`mt-1.5 pt-1.5 border-t text-[12px] ${
                              isMine ? 'border-teal-500/40' : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <p className={`text-[10px] font-semibold mb-0.5 ${isMine ? 'text-teal-200' : 'text-teal-700 dark:text-teal-400'}`}>
                              Translated ({translatedMessagesMap[m.id].targetLanguage})
                            </p>
                            <p className="whitespace-pre-wrap break-words">
                              {translatedMessagesMap[m.id].translatedText}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {isQueuedOffline && selectedPeer?.phone && (
                      <a
                        href={buildNativeSmsLink(selectedPeer.phone, m.content)}
                        onClick={(e) => e.stopPropagation()}
                        className={`mt-1 inline-flex items-center gap-1 text-[11px] font-medium underline ${
                          isMine ? 'text-teal-100' : 'text-teal-700 dark:text-teal-400'
                        }`}
                      >
                        <Smartphone size={11} />
                        <span>Send via SMS</span>
                      </a>
                    )}

                    {/* Timestamp & Read Receipts */}
                    <div
                      className={`flex items-center justify-end gap-1 mt-1 text-[10.5px] tabular-nums ${
                        isMine ? 'text-teal-100/85' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {isStarred && <Star size={10} className="fill-amber-400 text-amber-400" />}
                      {isMsgPinned && <Pin size={10} className={isMine ? 'text-teal-200' : 'text-teal-600 dark:text-teal-400'} />}
                      <span>
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      {isMine &&
                        (isQueuedOffline ? (
                          <Clock size={12} className="text-teal-200" />
                        ) : isLocalP2P ? (
                          <Check size={13} className="text-teal-200" />
                        ) : (
                          <CheckCheck size={14} className="text-sky-200" />
                        ))}
                    </div>
                  </div>

                  {/* Quick Hover/Tap Action Bar */}
                  <div
                    className={`flex items-center gap-0.5 px-1 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm transition-opacity shrink-0 ${
                      actionsVisible
                        ? 'opacity-100'
                        : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReplyTo({
                          id: m.id,
                          senderName: m.senderName,
                          content: m.content.slice(0, 120)
                        });
                      }}
                      className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                      title="Reply"
                    >
                      <Reply size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSetReactionPickerMsgId((curr) => (curr === m.id ? null : m.id));
                      }}
                      className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                      title="React"
                    >
                      <SmilePlus size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleStar(m.id);
                      }}
                      className={`w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer ${
                        isStarred ? 'text-amber-500' : 'text-slate-500 dark:text-slate-300'
                      }`}
                      title={isStarred ? 'Unstar' : 'Star'}
                    >
                      <Star size={12} className={isStarred ? 'fill-amber-400' : ''} />
                    </button>
                    {!parsedPoll && (
                      <button
                        type="button"
                        disabled={translatingMessageId === m.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTranslateMessage(m.id, m.content);
                        }}
                        className={`w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer ${
                          translatedMessagesMap[m.id] ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-300'
                        }`}
                        title={`Translate to ${chatVoiceTargetLang}`}
                      >
                        <Languages size={12} />
                      </button>
                    )}
                    {!parsedPoll && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSpeakMessage(m.id, translatedMessagesMap[m.id]?.translatedText || m.content);
                        }}
                        className={`w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer ${
                          isSpeaking ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-slate-300'
                        }`}
                        title={isSpeaking ? 'Stop audio' : 'Read aloud'}
                      >
                        {isSpeaking ? <VolumeX size={12} /> : <Volume2 size={12} />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCopyMessage(m.content);
                      }}
                      className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                      title="Copy"
                    >
                      <Copy size={12} />
                    </button>
                    {currentThreadKey && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePinMessage({
                            id: m.id,
                            senderName: m.senderName,
                            content: m.content.slice(0, 140),
                            pinnedAt: new Date().toISOString()
                          });
                        }}
                        className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                        title={isMsgPinned ? 'Unpin' : 'Pin'}
                      >
                        <Pin size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onHideMessageLocally(m.id);
                      }}
                      className="w-6 h-6 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                      title="Hide for me"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {reactionPickerMsgId === m.id && (
                  <div className="mt-1 px-1.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg inline-flex items-center gap-0.5 z-20">
                    {SMART_REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onToggleReaction(m.id, emoji)}
                        className="w-7 h-7 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-base cursor-pointer transition-transform hover:scale-125"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                {hasReactions && (
                  <div className="flex flex-wrap items-center gap-1 -mt-1 px-2 relative z-10">
                    {Object.entries(msgReactions).map(([emoji, users]) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onToggleReaction(m.id, emoji)}
                        className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] inline-flex items-center gap-1 cursor-pointer hover:border-teal-500"
                      >
                        <span>{emoji}</span>
                        {users.length > 1 && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {users.length}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </React.Fragment>
          );
        })
      )}

      {isTypingInCurrentThread && (
        <div className="flex items-start pt-1">
          <div className="px-3.5 py-2 rounded-2xl rounded-tl-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-teal-600 dark:text-teal-400 font-medium flex items-center gap-1.5">
            <span>{typingSenderName ? `${typingSenderName} is typing` : 'typing'}</span>
            <span className="flex gap-0.5">
              <span className="w-1 h-1 rounded-full bg-teal-500 animate-bounce" />
              <span className="w-1 h-1 rounded-full bg-teal-500 animate-bounce [animation-delay:0.15s]" />
              <span className="w-1 h-1 rounded-full bg-teal-500 animate-bounce [animation-delay:0.3s]" />
            </span>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />

      {/* Scroll to Bottom Button */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
          aria-label="Scroll to latest messages"
          className="sticky bottom-3 left-full ml-auto w-9 h-9 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-400 flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
        >
          <ChevronDown size={19} />
        </button>
      )}
    </div>
  );
};
