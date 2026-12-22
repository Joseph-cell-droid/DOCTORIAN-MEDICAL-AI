import React from 'react';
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
  AlertTriangle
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
  return (
    <div className="relative z-10 flex-1 py-4 px-3 sm:px-6 overflow-y-auto min-h-[260px] space-y-2 bg-[#F8FAFC] dark:bg-[#090E1A]">
      {selectedPeer && (threadBlockedInfo.blocked || selectedPeer.connectionStatus.startsWith('blocked')) ? (
        <div className="p-6 rounded-2xl bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 text-center space-y-2.5 my-8 max-w-sm mx-auto">
          <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Conversation Blocked</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selectedPeer.blockReason || threadBlockedInfo.reason || 'Blocked due to safety policy.'}
          </p>
          {selectedPeer.canUnblock && selectedPeer.connectionId && (
            <button
              type="button"
              onClick={() => onUnblockPeer(selectedPeer.connectionId)}
              className="mt-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
            >
              Unblock Contact
            </button>
          )}
        </div>
      ) : selectedPeer && selectedPeer.connectionStatus !== 'accepted' ? (
        <div className="p-6 rounded-2xl bg-white dark:bg-[#101726] border border-slate-200 dark:border-slate-800 text-center space-y-3 my-8 max-w-sm mx-auto">
          <Lock className="w-8 h-8 text-[#2563EB] mx-auto" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            {selectedPeer.connectionStatus === 'pending_outgoing' ||
            (selectedPeer.connectionStatus === 'pending' && selectedPeer.initiatedByMe)
              ? 'Connection Request Sent'
              : selectedPeer.connectionStatus === 'pending_incoming' ||
                (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe)
              ? 'Incoming Contact Request'
              : `Connect with ${selectedPeer.displayName}`}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {selectedPeer.address ? `${selectedPeer.address} · ` : ''}
            Accept or send a request to unlock direct messaging and calls.
          </p>
          {selectedPeer.connectionStatus === 'pending_incoming' ||
          (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe) ? (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onAcceptRequest(selectedPeer.connectionId)}
                className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
              >
                Accept Request
              </button>
              <button
                type="button"
                onClick={() => onDeclineRequest(selectedPeer.connectionId)}
                className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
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
                placeholder="Intro message (optional)"
                className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#162036] text-xs text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                disabled={actionLoadingId === selectedPeer.id}
                onClick={() => onSendFriendRequest(selectedPeer.id)}
                className="px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <UserPlus size={14} />
                <span>Send Request</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : displayedMessages.length === 0 ? (
        <div className="max-w-sm mx-auto my-12 px-5 py-4 rounded-2xl bg-white dark:bg-[#101726] border border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
          {starredOnlyFilter
            ? 'No starred messages in this conversation yet.'
            : threadSearchQuery
            ? `No messages matching "${threadSearchQuery}".`
            : selectedRoom
            ? `Messages in ${selectedRoom.name} sync privately across group members.`
            : `Start a secure conversation with ${selectedPeer?.displayName}.`}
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
                <div className="flex items-center gap-3 py-3">
                  <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800/80" />
                  <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    {dayLabel}
                  </span>
                  <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800/80" />
                </div>
              )}

              <div id={`chat-msg-${m.id}`} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} group relative`}>
                <div className={`flex items-end gap-1.5 max-w-[90%] sm:max-w-[72%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                  {/* Message Bubble */}
                  <div
                    onClick={() => onSetActiveMessageActionsId((curr) => (curr === m.id ? null : m.id))}
                    className={`px-3.5 py-2.5 rounded-2xl text-[13.5px] leading-relaxed relative cursor-pointer transition-colors ${
                      isMine
                        ? 'bg-[#2563EB] text-white rounded-br-sm'
                        : 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {!isMine && selectedRoom && (
                      <p className="text-[12px] font-bold text-[#2563EB] dark:text-blue-400 mb-0.5">
                        {m.senderName}
                        {m.senderAddress ? (
                          <span className="font-normal text-slate-500 dark:text-slate-400"> · {m.senderAddress}</span>
                        ) : null}
                      </p>
                    )}

                    {isUrgent && (
                      <p
                        className={`text-[11px] font-bold mb-1 flex items-center gap-1 ${
                          isMine ? 'text-amber-200' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        <AlertTriangle size={12} className="shrink-0" />
                        <span>{m.priority === 'stat_emergency' ? 'Urgent STAT Alert' : 'High Priority'}</span>
                      </p>
                    )}

                    {isTargeted && (
                      <p
                        className={`text-[11px] mb-1 flex items-center gap-1 ${
                          isMine ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <Tag size={11} className="shrink-0" />
                        <span>
                          To{' '}
                          {[
                            m.targetAddress,
                            Array.isArray(m.targetInterests) && m.targetInterests.length > 0
                              ? m.targetInterests.join(', ')
                              : null
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          {typeof m.matchedUserCount === 'number' ? ` (${m.matchedUserCount})` : ''}
                        </span>
                      </p>
                    )}

                    {quote && (
                      <div
                        className={`mb-2 px-2.5 py-1.5 rounded-lg text-[11.5px] ${
                          isMine
                            ? 'bg-white/15 text-blue-50'
                            : 'bg-slate-100 dark:bg-[#0F1629] border border-slate-200/70 dark:border-slate-700/70'
                        }`}
                      >
                        <p className={`font-semibold truncate ${isMine ? 'text-white' : 'text-[#2563EB] dark:text-blue-400'}`}>
                          {quote.senderName}
                        </p>
                        <p className={`line-clamp-2 ${isMine ? 'text-blue-100' : 'text-slate-600 dark:text-slate-300'}`}>
                          {quote.content}
                        </p>
                      </div>
                    )}

                    {m.subject && !parsedPoll && (
                      <p className={`font-bold text-[12px] mb-1 ${isMine ? 'text-blue-100' : 'text-slate-800 dark:text-slate-200'}`}>
                        {m.subject}
                      </p>
                    )}

                    {/* File / Image Attachment */}
                    {fileAttachment && (
                      <div className="mb-2" onClick={(e) => e.stopPropagation()}>
                        {fileAttachment.isImage ? (
                          <button
                            type="button"
                            onClick={() => onOpenImagePreview(fileAttachment)}
                            className="block rounded-xl overflow-hidden border border-black/10 dark:border-white/10 cursor-zoom-in"
                          >
                            <img
                              src={fileAttachment.dataUrl}
                              alt={fileAttachment.name}
                              className="max-h-60 w-auto object-cover"
                            />
                          </button>
                        ) : (
                          <a
                            href={fileAttachment.dataUrl}
                            download={fileAttachment.name}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs ${
                              isMine
                                ? 'bg-white/15 border-white/25 text-white hover:bg-white/20'
                                : 'bg-slate-50 dark:bg-[#0F1629] border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            <FileText size={16} className="shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold truncate">{fileAttachment.name}</p>
                              <p className={`text-[10.5px] tabular-nums ${isMine ? 'text-blue-100' : 'text-slate-500'}`}>
                                {formatFileSize(fileAttachment.size)}
                              </p>
                            </div>
                            <Download size={14} className="shrink-0" />
                          </a>
                        )}
                      </div>
                    )}

                    {parsedPoll ? (
                      <div className="space-y-2 min-w-[220px]" onClick={(e) => e.stopPropagation()}>
                        <p className="font-bold text-[13.5px]">{parsedPoll.question}</p>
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
                                      ? 'border-white bg-white/20 font-semibold text-white'
                                      : 'border-white/35 text-white hover:bg-white/10'
                                    : isSelectedOpt
                                    ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/20 font-semibold'
                                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#162036]'
                                }`}
                              >
                                <div
                                  className={`absolute inset-y-0 left-0 ${isMine ? 'bg-white/20' : 'bg-[#2563EB]/15'}`}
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
                        <p className={`text-[10.5px] tabular-nums ${isMine ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                          {totalVotes} vote{totalVotes === 1 ? '' : 's'}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="whitespace-pre-wrap break-words">{m.content}</p>
                        {translatedMessagesMap[m.id] && (
                          <div
                            className={`mt-2 pt-2 border-t text-[12px] ${
                              isMine
                                ? 'border-white/20 text-blue-50'
                                : 'border-slate-200 dark:border-slate-700 text-[#2563EB] dark:text-blue-300'
                            }`}
                          >
                            <p className="text-[10px] font-semibold opacity-80 mb-0.5">
                              Translated to {translatedMessagesMap[m.id].targetLanguage}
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
                        className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold underline ${
                          isMine ? 'text-white' : 'text-[#2563EB] dark:text-blue-400'
                        }`}
                      >
                        <Smartphone size={11} />
                        <span>Send via phone SMS</span>
                      </a>
                    )}

                    {/* Timestamp & Read Receipts */}
                    <div
                      className={`flex items-center justify-end gap-1 mt-1 text-[10px] tabular-nums ${
                        isMine ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {isStarred && <Star size={10} className="fill-amber-400 text-amber-400" />}
                      {isMsgPinned && <Pin size={10} className={isMine ? 'text-white' : 'text-[#2563EB] dark:text-blue-400'} />}
                      <span>
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      {isMine &&
                        (isQueuedOffline ? (
                          <Clock size={11} className="text-blue-200" />
                        ) : isLocalP2P ? (
                          <Check size={12} className="text-blue-100" />
                        ) : (
                          <CheckCheck size={13} className="text-white" />
                        ))}
                    </div>
                  </div>

                  {/* Quick Hover/Tap Action Bar */}
                  <div
                    className={`flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700/80 shadow-sm transition-opacity shrink-0 ${
                      actionsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto'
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
                      className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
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
                      className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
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
                      className={`w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer ${
                        isStarred ? 'text-amber-500' : 'text-slate-600 dark:text-slate-300'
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
                        className={`w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer ${
                          translatedMessagesMap[m.id] ? 'text-[#2563EB]' : 'text-slate-600 dark:text-slate-300'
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
                        className={`w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer ${
                          isSpeaking ? 'text-[#2563EB]' : 'text-slate-600 dark:text-slate-300'
                        }`}
                        title={isSpeaking ? 'Stop reading aloud' : 'Read aloud'}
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
                      className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                      title="Copy text"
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
                        className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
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
                      title="Hide from view"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {reactionPickerMsgId === m.id && (
                  <div className="mt-1 p-1 rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700 shadow-md inline-flex items-center gap-0.5 z-20">
                    {SMART_REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onToggleReaction(m.id, emoji)}
                        className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-sm cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                {hasReactions && (
                  <div className="flex flex-wrap items-center gap-1 mt-1 px-1">
                    {Object.entries(msgReactions).map(([emoji, users]) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onToggleReaction(m.id, emoji)}
                        className="px-2 py-0.5 rounded-md bg-white dark:bg-[#131C31] border border-slate-200/80 dark:border-slate-700 text-[11px] inline-flex items-center gap-1 cursor-pointer hover:border-[#2563EB]/50"
                      >
                        <span>{emoji}</span>
                        <span className="text-[10px] text-slate-500 tabular-nums">{users.length}</span>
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
          <div className="px-3.5 py-2 rounded-2xl rounded-bl-sm bg-white dark:bg-[#131C31] border border-slate-200/80 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            {typingSenderName || 'Participant'} is typing...
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
};
