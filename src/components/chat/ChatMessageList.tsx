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
import {
  formatFileSize,
  WHATSAPP_WALLPAPER_SVG_URI,
  type ChatFileAttachment
} from './chatTypes';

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
  'text-[#008069] dark:text-[#25d366]',
  'text-[#027eb5] dark:text-[#53bdeb]',
  'text-[#9b4dca] dark:text-[#c78cff]',
  'text-[#d96b27] dark:text-[#ffa97a]',
  'text-[#b4236c] dark:text-[#ff7bb8]'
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
      className="relative z-10 flex-1 py-4 px-3 sm:px-6 lg:px-10 overflow-y-auto min-h-[260px] space-y-1.5 bg-[#efeae2] dark:bg-[#0b141a]"
      style={{
        backgroundImage: WHATSAPP_WALLPAPER_SVG_URI,
        backgroundRepeat: 'repeat'
      }}
    >
      {/* WhatsApp End-to-End Encryption Notice */}
      {displayedMessages.length > 0 && (
        <div className="flex justify-center pb-2">
          <div className="max-w-md px-3.5 py-1.5 rounded-lg bg-[#ffeecd]/95 dark:bg-[#182229]/95 text-[#54656f] dark:text-[#ffd279] text-[11px] text-center shadow-2xs inline-flex items-center gap-1.5">
            <Lock size={11} className="shrink-0" />
            <span>Messages and calls are end-to-end encrypted. No one outside this chat can read them.</span>
          </div>
        </div>
      )}

      {selectedPeer && (threadBlockedInfo.blocked || selectedPeer.connectionStatus.startsWith('blocked')) ? (
        <div className="p-6 rounded-2xl bg-white dark:bg-[#202c33] border border-[#e9edef] dark:border-[#2a3942] text-center space-y-2.5 my-8 max-w-sm mx-auto shadow-sm">
          <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
          <h4 className="text-sm font-bold text-[#111b21] dark:text-[#e9edef]">You blocked this contact</h4>
          <p className="text-xs text-[#667781] dark:text-[#8696a0]">
            {selectedPeer.blockReason || threadBlockedInfo.reason || 'Tap Unblock to message or call again.'}
          </p>
          {selectedPeer.canUnblock && selectedPeer.connectionId && (
            <button
              type="button"
              onClick={() => onUnblockPeer(selectedPeer.connectionId)}
              className="mt-2 px-5 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold cursor-pointer"
            >
              Unblock Contact
            </button>
          )}
        </div>
      ) : selectedPeer && selectedPeer.connectionStatus !== 'accepted' ? (
        <div className="p-6 rounded-2xl bg-white dark:bg-[#202c33] border border-[#e9edef] dark:border-[#2a3942] text-center space-y-3 my-8 max-w-sm mx-auto shadow-sm">
          <Lock className="w-8 h-8 text-[#00a884] mx-auto" />
          <h4 className="text-sm font-bold text-[#111b21] dark:text-[#e9edef]">
            {selectedPeer.connectionStatus === 'pending_outgoing' ||
            (selectedPeer.connectionStatus === 'pending' && selectedPeer.initiatedByMe)
              ? 'Request Sent'
              : selectedPeer.connectionStatus === 'pending_incoming' ||
                (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe)
              ? 'Contact Request'
              : `Add ${selectedPeer.displayName} to chat`}
          </h4>
          <p className="text-xs text-[#667781] dark:text-[#8696a0]">
            {selectedPeer.address ? `${selectedPeer.address} · ` : ''}
            Connect to start WhatsApp messaging, voice notes, and calls.
          </p>
          {selectedPeer.connectionStatus === 'pending_incoming' ||
          (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe) ? (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onAcceptRequest(selectedPeer.connectionId)}
                className="px-5 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold cursor-pointer"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => onDeclineRequest(selectedPeer.connectionId)}
                className="px-5 py-2 rounded-full bg-[#f0f2f5] dark:bg-[#2a3942] text-[#111b21] dark:text-[#e9edef] text-xs font-semibold cursor-pointer"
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
                placeholder="Say hello (optional)"
                className="w-full px-3.5 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#2a3942] text-xs text-[#111b21] dark:text-[#e9edef] focus:outline-none"
              />
              <button
                type="button"
                disabled={actionLoadingId === selectedPeer.id}
                onClick={() => onSendFriendRequest(selectedPeer.id)}
                className="px-5 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <UserPlus size={14} />
                <span>Send Chat Request</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : displayedMessages.length === 0 ? (
        <div className="max-w-md mx-auto my-10 px-5 py-3.5 rounded-xl bg-[#ffeecd]/95 dark:bg-[#182229]/95 text-center text-xs text-[#54656f] dark:text-[#ffd279] shadow-2xs space-y-1">
          <p className="inline-flex items-center gap-1.5 font-medium">
            <Lock size={12} />
            <span>
              {starredOnlyFilter
                ? 'No starred messages in this chat.'
                : threadSearchQuery
                ? `No messages matching "${threadSearchQuery}".`
                : selectedRoom
                ? `Messages in "${selectedRoom.name}" are private to participants.`
                : `Say hi to ${selectedPeer?.displayName}!`}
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
          const showTail = idx === 0 || showDayDivider || prevMsg?.senderId !== m.senderId;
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
                <div className="flex justify-center py-2.5">
                  <span className="px-3 py-1 rounded-lg bg-white/95 dark:bg-[#182229] text-[#54656f] dark:text-[#8696a0] text-[11px] font-medium shadow-2xs whitespace-nowrap">
                    {dayLabel}
                  </span>
                </div>
              )}

              <div
                id={`chat-msg-${m.id}`}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} group relative ${
                  hasReactions ? 'mb-3' : ''
                }`}
              >
                <div className={`flex items-end gap-1.5 max-w-[90%] sm:max-w-[70%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                  {/* WhatsApp Bubble */}
                  <div
                    onClick={() => onSetActiveMessageActionsId((curr) => (curr === m.id ? null : m.id))}
                    className={`px-3 pt-1.5 pb-1.5 text-[14px] leading-[1.42] relative cursor-pointer shadow-2xs ${
                      isMine
                        ? `bg-[#d9fdd3] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef] rounded-lg ${
                            showTail ? 'rounded-tr-none' : ''
                          }`
                        : `bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] rounded-lg ${
                            showTail ? 'rounded-tl-none' : ''
                          }`
                    }`}
                  >
                    {/* Classic WhatsApp Top-Corner Bubble Tail */}
                    {showTail && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-0 w-2 h-2.5 ${
                          isMine
                            ? '-right-2 text-[#d9fdd3] dark:text-[#005c4b]'
                            : '-left-2 text-white dark:text-[#202c33]'
                        }`}
                      >
                        <svg viewBox="0 0 8 13" className="w-full h-full fill-current">
                          {isMine ? (
                            <path d="M5.188 1H0v11.193l6.467-8.625C7.526 2.156 6.958 1 5.188 1z" />
                          ) : (
                            <path d="M1.533 3.568L8 12.193V1H2.812C1.042 1 .474 2.156 1.533 3.568z" />
                          )}
                        </svg>
                      </span>
                    )}

                    {/* Group Participant Name */}
                    {!isMine && selectedRoom && showTail && (
                      <p className={`text-[12.5px] font-semibold mb-0.5 ${getSenderColorClass(m.senderName || 'User')}`}>
                        {m.senderName}
                      </p>
                    )}

                    {isUrgent && (
                      <p className="text-[11px] font-bold mb-1 flex items-center gap-1 text-rose-600 dark:text-rose-400">
                        <AlertTriangle size={12} className="shrink-0" />
                        <span>{m.priority === 'stat_emergency' ? 'Urgent Alert' : 'Important'}</span>
                      </p>
                    )}

                    {isTargeted && (
                      <p className="text-[11px] mb-1 flex items-center gap-1 text-[#008069] dark:text-[#00a884]">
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

                    {/* Quoted Reply Strip */}
                    {quote && (
                      <div className="mb-1.5 px-2.5 py-1.5 rounded-md border-l-4 border-[#00a884] bg-black/[0.05] dark:bg-black/25 text-[12px]">
                        <p className="font-semibold text-[#008069] dark:text-[#00a884] truncate">
                          {quote.senderName}
                        </p>
                        <p className="line-clamp-2 text-[#54656f] dark:text-[#aebac1]">
                          {quote.content}
                        </p>
                      </div>
                    )}

                    {m.subject && !parsedPoll && (
                      <p className="font-semibold text-[12.5px] mb-0.5 text-[#008069] dark:text-[#00a884]">
                        {m.subject}
                      </p>
                    )}

                    {/* Image / Audio / File Attachment */}
                    {fileAttachment && (
                      <div className="mb-1.5" onClick={(e) => e.stopPropagation()}>
                        {fileAttachment.isImage ? (
                          <button
                            type="button"
                            onClick={() => onOpenImagePreview(fileAttachment)}
                            className="block rounded-lg overflow-hidden cursor-zoom-in"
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
                            className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-black/[0.05] dark:bg-black/25 text-xs hover:bg-black/[0.09]"
                          >
                            <FileText size={18} className="text-[#008069] dark:text-[#00a884] shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate">{fileAttachment.name}</p>
                              <p className="text-[10.5px] text-[#667781] dark:text-[#8696a0] tabular-nums">
                                {formatFileSize(fileAttachment.size)}
                              </p>
                            </div>
                            <Download size={14} className="shrink-0 text-[#54656f] dark:text-[#aebac1]" />
                          </a>
                        )}
                      </div>
                    )}

                    {/* Poll or Message Text */}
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
                                  isSelectedOpt
                                    ? 'border-[#00a884] font-semibold'
                                    : 'border-black/15 dark:border-white/15 hover:bg-black/[0.04]'
                                }`}
                              >
                                <div
                                  className="absolute inset-y-0 left-0 bg-[#00a884]/25"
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
                        <p className="text-[10.5px] text-[#667781] dark:text-[#8696a0] tabular-nums">
                          {totalVotes} vote{totalVotes === 1 ? '' : 's'}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="whitespace-pre-wrap break-words">{m.content}</p>
                        {translatedMessagesMap[m.id] && (
                          <div className="mt-1.5 pt-1.5 border-t border-black/10 dark:border-white/15 text-[12px]">
                            <p className="text-[10px] font-semibold text-[#008069] dark:text-[#00a884] mb-0.5">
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
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium underline text-[#008069] dark:text-[#00a884]"
                      >
                        <Smartphone size={11} />
                        <span>Send via SMS</span>
                      </a>
                    )}

                    {/* WhatsApp Inline Timestamp + Blue Double Checkmark Ticks */}
                    <div className="flex items-center justify-end gap-1 mt-0.5 text-[10.5px] text-[#667781] dark:text-[#ffffff99] tabular-nums">
                      {isStarred && <Star size={10} className="fill-amber-400 text-amber-500" />}
                      {isMsgPinned && <Pin size={10} className="text-[#008069] dark:text-[#00a884]" />}
                      <span>
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      {isMine &&
                        (isQueuedOffline ? (
                          <Clock size={12} className="text-[#667781] dark:text-[#8696a0]" />
                        ) : isLocalP2P ? (
                          <Check size={13} className="text-[#667781] dark:text-[#8696a0]" />
                        ) : (
                          <CheckCheck size={14} className="text-[#53bdeb]" />
                        ))}
                    </div>
                  </div>

                  {/* Quick Hover/Tap Action Bar */}
                  <div
                    className={`flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-white dark:bg-[#233138] border border-[#e9edef] dark:border-[#2a3942] shadow-md transition-opacity shrink-0 ${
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
                      className="w-6 h-6 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#182229] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer"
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
                      className="w-6 h-6 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#182229] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer"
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
                      className={`w-6 h-6 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#182229] flex items-center justify-center cursor-pointer ${
                        isStarred ? 'text-amber-500' : 'text-[#54656f] dark:text-[#aebac1]'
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
                        className={`w-6 h-6 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#182229] flex items-center justify-center cursor-pointer ${
                          translatedMessagesMap[m.id] ? 'text-[#00a884]' : 'text-[#54656f] dark:text-[#aebac1]'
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
                        className={`w-6 h-6 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#182229] flex items-center justify-center cursor-pointer ${
                          isSpeaking ? 'text-[#00a884]' : 'text-[#54656f] dark:text-[#aebac1]'
                        }`}
                        title={isSpeaking ? 'Stop listening' : 'Listen aloud'}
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
                      className="w-6 h-6 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#182229] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer"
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
                        className="w-6 h-6 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#182229] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer"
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
                      className="w-6 h-6 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[#54656f] hover:text-rose-600 flex items-center justify-center cursor-pointer"
                      title="Delete for me"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {reactionPickerMsgId === m.id && (
                  <div className="mt-1 px-1.5 py-1 rounded-full bg-white dark:bg-[#233138] border border-[#e9edef] dark:border-[#2a3942] shadow-lg inline-flex items-center gap-0.5 z-20">
                    {SMART_REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onToggleReaction(m.id, emoji)}
                        className="w-7 h-7 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#182229] flex items-center justify-center text-base cursor-pointer transition-transform hover:scale-125"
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
                        className="px-2 py-0.5 rounded-full bg-white dark:bg-[#202c33] border border-[#e9edef] dark:border-[#2a3942] shadow-2xs text-[11px] inline-flex items-center gap-1 cursor-pointer hover:border-[#00a884]"
                      >
                        <span>{emoji}</span>
                        {users.length > 1 && (
                          <span className="text-[10px] text-[#667781] dark:text-[#8696a0] tabular-nums">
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
          <div className="px-3.5 py-2 rounded-lg rounded-tl-none bg-white dark:bg-[#202c33] text-xs text-[#00a884] font-medium shadow-2xs flex items-center gap-1.5">
            <span>{typingSenderName ? `${typingSenderName} is typing` : 'typing'}</span>
            <span className="flex gap-0.5">
              <span className="w-1 h-1 rounded-full bg-[#00a884] animate-bounce" />
              <span className="w-1 h-1 rounded-full bg-[#00a884] animate-bounce [animation-delay:0.15s]" />
              <span className="w-1 h-1 rounded-full bg-[#00a884] animate-bounce [animation-delay:0.3s]" />
            </span>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />

      {/* WhatsApp Scroll-to-Bottom Floating Button */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
          aria-label="Scroll to latest messages"
          className="sticky bottom-3 left-full ml-auto w-10 h-10 rounded-full bg-white dark:bg-[#202c33] border border-[#e9edef] dark:border-[#2a3942] shadow-lg text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
        >
          <ChevronDown size={20} />
        </button>
      )}
    </div>
  );
};
