import React, { useRef, useState } from 'react';
import {
  Send,
  Smile,
  Mic,
  MicOff,
  RefreshCw,
  Languages,
  Pill,
  HeartPulse,
  PhoneCall,
  BarChart2,
  Activity,
  Smartphone,
  Image as ImageIcon,
  FileText,
  X,
  Plus
} from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../utils/translations';
import { COMPOSER_EMOJIS, formatFileSize, type ChatFileAttachment } from './chatTypes';

interface ChatComposerProps {
  selectedRoom: boolean;
  isGuestOrLoggedOut: boolean;
  messageText: string;
  messageSubject: string;
  replyingTo: { id: string; senderName: string; content: string } | null;
  pendingAttachment: ChatFileAttachment | null;
  attachMenuOpen: boolean;
  showPollComposer: boolean;
  pollQuestion: string;
  pollOptions: string[];
  smartReplyChips: string[];
  deliveryChannel: 'mesh_only' | 'mesh_and_sms' | 'sms_only';
  messagePriority: 'normal' | 'urgent' | 'stat_emergency';
  estSegments: number;
  isSending: boolean;
  isDictating: boolean;
  isClipTranscribing: boolean;
  chatVoiceTargetLang: string;
  autoTranslateVoiceInput: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onMessageTextChange: (val: string) => void;
  onMessageSubjectChange: (val: string) => void;
  onBlurTyping: () => void;
  onClearReply: () => void;
  onToggleAttachMenu: () => void;
  onSelectFileAttachment: (file: File) => void;
  onClearPendingAttachment: () => void;
  onQuickSharePrescription: () => void;
  onQuickShareVitals: () => void;
  onQuickCheckIn: () => void;
  onPrivateAlarm: () => void;
  onTogglePollComposer: () => void;
  onPollQuestionChange: (val: string) => void;
  onPollOptionsChange: (next: string[]) => void;
  onPublishPoll: () => void;
  onCycleDeliveryChannel: () => void;
  onCyclePriority: () => void;
  onSelectSmartReply: (chip: string) => void;
  onVoiceLangChange: (lang: string) => void;
  onToggleAutoTranslateVoice: () => void;
  onToggleDictation: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  selectedRoom,
  isGuestOrLoggedOut,
  messageText,
  messageSubject,
  replyingTo,
  pendingAttachment,
  attachMenuOpen,
  showPollComposer,
  pollQuestion,
  pollOptions,
  smartReplyChips,
  deliveryChannel,
  messagePriority,
  estSegments,
  isSending,
  isDictating,
  isClipTranscribing,
  chatVoiceTargetLang,
  autoTranslateVoiceInput,
  onSubmit,
  onMessageTextChange,
  onMessageSubjectChange,
  onBlurTyping,
  onClearReply,
  onToggleAttachMenu,
  onSelectFileAttachment,
  onClearPendingAttachment,
  onQuickSharePrescription,
  onQuickShareVitals,
  onQuickCheckIn,
  onPrivateAlarm,
  onTogglePollComposer,
  onPollQuestionChange,
  onPollOptionsChange,
  onPublishPoll,
  onCycleDeliveryChannel,
  onCyclePriority,
  onSelectSmartReply,
  onVoiceLangChange,
  onToggleAutoTranslateVoice,
  onToggleDictation
}) => {
  const [emojiOpen, setEmojiOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const canSubmit = Boolean(messageText.trim() || pendingAttachment) && !isSending;

  const handleInsertEmoji = (emoji: string) => {
    onMessageTextChange(`${messageText}${emoji}`);
    setEmojiOpen(false);
    textareaRef.current?.focus();
  };

  return (
    <form
      onSubmit={onSubmit}
      className="relative z-20 px-3 sm:px-4 py-2.5 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-[#d1d7db] dark:border-[#222e35] space-y-2 shrink-0"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,audio/*,.pdf,.txt,.csv,.json,.doc,.docx"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onSelectFileAttachment(f);
        }}
        className="hidden"
      />

      {/* Quoted Reply Banner */}
      {replyingTo && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border-l-4 border-[#00a884] bg-white dark:bg-[#111b21] text-xs shadow-2xs">
          <div className="min-w-0">
            <p className="font-semibold text-[#008069] dark:text-[#00a884] truncate">
              {replyingTo.senderName}
            </p>
            <p className="text-[11px] text-[#54656f] dark:text-[#8696a0] truncate">{replyingTo.content}</p>
          </div>
          <button
            type="button"
            onClick={onClearReply}
            className="p-1 text-[#667781] hover:text-[#111b21] dark:hover:text-white cursor-pointer shrink-0"
            aria-label="Cancel reply"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Pending File / Image Attachment Preview */}
      {pendingAttachment && (
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-white dark:bg-[#111b21] border border-[#e9edef] dark:border-[#2a3942] text-xs shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            {pendingAttachment.isImage ? (
              <img
                src={pendingAttachment.dataUrl}
                alt={pendingAttachment.name}
                className="w-11 h-11 rounded-lg object-cover shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-[#e7fce3] dark:bg-[#0a332c] text-[#008069] dark:text-[#00a884] flex items-center justify-center shrink-0">
                <FileText size={18} />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-semibold text-[#111b21] dark:text-[#e9edef] truncate">{pendingAttachment.name}</p>
              <p className="text-[11px] text-[#667781] dark:text-[#8696a0] tabular-nums">
                {formatFileSize(pendingAttachment.size)} · Ready to send
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearPendingAttachment}
            className="p-1.5 rounded-full hover:bg-[#f0f2f5] dark:hover:bg-[#2a3942] text-[#667781] cursor-pointer shrink-0"
            aria-label="Remove attachment"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Inline Poll Creator */}
      {showPollComposer && (
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#111b21] border border-[#e9edef] dark:border-[#2a3942] space-y-2.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#111b21] dark:text-[#e9edef]">Create Poll</span>
            <button
              type="button"
              onClick={onTogglePollComposer}
              className="text-[#667781] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
          <input
            type="text"
            value={pollQuestion}
            onChange={(e) => onPollQuestionChange(e.target.value)}
            placeholder="Ask question..."
            className="w-full px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-xs text-[#111b21] dark:text-[#e9edef] focus:outline-none focus:ring-1 focus:ring-[#00a884]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-1">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => {
                    const next = [...pollOptions];
                    next[idx] = e.target.value;
                    onPollOptionsChange(next);
                  }}
                  placeholder={`Option ${idx + 1}`}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-xs text-[#111b21] dark:text-[#e9edef] focus:outline-none focus:ring-1 focus:ring-[#00a884]"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => onPollOptionsChange(pollOptions.filter((_, i) => i !== idx))}
                    className="p-1 text-[#667781] hover:text-rose-500 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {pollOptions.length < 4 ? (
              <button
                type="button"
                onClick={() => onPollOptionsChange([...pollOptions, ''])}
                className="text-xs font-semibold text-[#008069] dark:text-[#00a884] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>Add Option</span>
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              disabled={isSending || !pollQuestion.trim()}
              onClick={onPublishPoll}
              className="px-4 py-1.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Send Poll
            </button>
          </div>
        </div>
      )}

      {/* WhatsApp Attach Sheet */}
      {attachMenuOpen && (
        <div className="p-3 rounded-xl bg-white dark:bg-[#233138] border border-[#e9edef] dark:border-[#2a3942] shadow-md space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#111b21] hover:bg-[#e9edef] dark:hover:bg-[#182229] text-[#111b21] dark:text-[#e9edef] inline-flex items-center gap-2 cursor-pointer font-medium"
            >
              <span className="w-6 h-6 rounded-full bg-[#7f66ff] text-white flex items-center justify-center">
                <ImageIcon size={13} />
              </span>
              <span>Photos &amp; Files</span>
            </button>

            <button
              type="button"
              onClick={onTogglePollComposer}
              className="px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#111b21] hover:bg-[#e9edef] dark:hover:bg-[#182229] text-[#111b21] dark:text-[#e9edef] inline-flex items-center gap-2 cursor-pointer font-medium"
            >
              <span className="w-6 h-6 rounded-full bg-[#ffbc38] text-slate-950 flex items-center justify-center">
                <BarChart2 size={13} />
              </span>
              <span>Poll</span>
            </button>

            <button
              type="button"
              onClick={onQuickShareVitals}
              className="px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#111b21] hover:bg-[#e9edef] dark:hover:bg-[#182229] text-[#111b21] dark:text-[#e9edef] inline-flex items-center gap-2 cursor-pointer font-medium"
            >
              <span className="w-6 h-6 rounded-full bg-[#ff2e74] text-white flex items-center justify-center">
                <HeartPulse size={13} />
              </span>
              <span>Vitals</span>
            </button>

            <button
              type="button"
              onClick={onQuickSharePrescription}
              className="px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#111b21] hover:bg-[#e9edef] dark:hover:bg-[#182229] text-[#111b21] dark:text-[#e9edef] inline-flex items-center gap-2 cursor-pointer font-medium"
            >
              <span className="w-6 h-6 rounded-full bg-[#007bfc] text-white flex items-center justify-center">
                <Pill size={13} />
              </span>
              <span>Prescription</span>
            </button>

            <button
              type="button"
              onClick={onQuickCheckIn}
              className="px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#111b21] hover:bg-[#e9edef] dark:hover:bg-[#182229] text-[#111b21] dark:text-[#e9edef] inline-flex items-center gap-2 cursor-pointer font-medium"
            >
              <span className="w-6 h-6 rounded-full bg-[#00a884] text-white flex items-center justify-center">
                <Activity size={13} />
              </span>
              <span>Check-in</span>
            </button>

            {!isGuestOrLoggedOut && (
              <button
                type="button"
                onClick={onPrivateAlarm}
                className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer font-medium"
              >
                <PhoneCall size={13} />
                <span>Urgent Alert</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e9edef] dark:border-[#2a3942]">
            {!selectedRoom && (
              <button
                type="button"
                onClick={onCycleDeliveryChannel}
                className="px-2.5 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] text-[#54656f] dark:text-[#aebac1] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Smartphone size={12} />
                <span>
                  {deliveryChannel === 'mesh_only'
                    ? 'Online Chat'
                    : deliveryChannel === 'mesh_and_sms'
                    ? `Chat + SMS (${estSegments * 150} UGX)`
                    : 'SMS Only'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onCyclePriority}
              className={`px-2.5 py-1.5 rounded-lg font-medium cursor-pointer ${
                messagePriority === 'stat_emergency'
                  ? 'bg-rose-600 text-white'
                  : messagePriority === 'urgent'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#f0f2f5] dark:bg-[#111b21] text-[#54656f] dark:text-[#aebac1]'
              }`}
            >
              Priority: {messagePriority === 'stat_emergency' ? 'Urgent' : messagePriority === 'urgent' ? 'High' : 'Normal'}
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={chatVoiceTargetLang}
                onChange={(e) => onVoiceLangChange(e.target.value)}
                aria-label="Chat voice and translation language"
                className="px-2 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] text-[#111b21] dark:text-[#e9edef] focus:outline-none cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
              {chatVoiceTargetLang !== 'English' && (
                <button
                  type="button"
                  onClick={onToggleAutoTranslateVoice}
                  className={`px-2 py-1.5 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer ${
                    autoTranslateVoiceInput
                      ? 'bg-[#e7fce3] dark:bg-[#0a332c] text-[#008069] dark:text-[#00a884]'
                      : 'bg-[#f0f2f5] dark:bg-[#111b21] text-[#667781]'
                  }`}
                >
                  <Languages size={11} />
                  <span>{autoTranslateVoiceInput ? 'Auto-Translate' : 'Translate Off'}</span>
                </button>
              )}
            </div>

            <input
              type="text"
              value={messageSubject}
              onChange={(e) => onMessageSubjectChange(e.target.value)}
              placeholder="Optional caption / subject..."
              className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#111b21] text-xs text-[#111b21] dark:text-[#e9edef] focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Emoji Picker Popover */}
      {emojiOpen && (
        <div className="p-2 rounded-xl bg-white dark:bg-[#233138] border border-[#e9edef] dark:border-[#2a3942] flex flex-wrap items-center gap-1 shadow-md">
          {COMPOSER_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => handleInsertEmoji(em)}
              className="w-8 h-8 rounded-lg hover:bg-[#f0f2f5] dark:hover:bg-[#182229] text-lg flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* Quick Replies / Dictation Status Banner (only when active) */}
      {(isDictating || isClipTranscribing || (smartReplyChips.length > 0 && !messageText)) && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {isDictating ? (
            <span className="px-3 py-1 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[11px] font-medium flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              Listening ({chatVoiceTargetLang}) — tap Mic again to finish
            </span>
          ) : isClipTranscribing ? (
            <span className="px-3 py-1 rounded-full bg-[#00a884]/15 text-[#008069] dark:text-[#00a884] text-[11px] font-medium flex items-center gap-1.5">
              <RefreshCw size={11} className="animate-spin" />
              Transcribing voice message...
            </span>
          ) : (
            smartReplyChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSelectSmartReply(chip)}
                className="px-3 py-1 rounded-full bg-white dark:bg-[#2a3942] hover:bg-[#e7fce3] dark:hover:bg-[#0a332c] text-[11.5px] text-[#54656f] dark:text-[#e9edef] border border-[#e9edef] dark:border-[#374854] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {chip}
              </button>
            ))
          )}
        </div>
      )}

      {/* WhatsApp Bottom Input Bar: Emoji · Attach (+) · Rounded Pill Input · Mic or Send Circle */}
      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => setEmojiOpen((v) => !v)}
          title="Emojis"
          aria-label="Open emojis"
          className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
            emojiOpen
              ? 'bg-[#e7fce3] dark:bg-[#0a332c] text-[#008069] dark:text-[#00a884]'
              : 'text-[#54656f] dark:text-[#8696a0] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
          }`}
        >
          <Smile size={22} />
        </button>

        <button
          type="button"
          onClick={onToggleAttachMenu}
          title="Attach"
          aria-label="Attach files or media"
          className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0 transition-transform ${
            attachMenuOpen
              ? 'bg-[#e7fce3] dark:bg-[#0a332c] text-[#008069] dark:text-[#00a884] rotate-45'
              : 'text-[#54656f] dark:text-[#8696a0] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]'
          }`}
        >
          <Plus size={23} />
        </button>

        <div className="flex-1 min-w-0 flex items-center px-4 py-2 rounded-3xl bg-white dark:bg-[#2a3942] shadow-2xs">
          <textarea
            ref={textareaRef}
            rows={1}
            value={messageText}
            onChange={(e) => onMessageTextChange(e.target.value)}
            onBlur={onBlurTyping}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (canSubmit) {
                  e.currentTarget.form?.requestSubmit();
                }
              } else if (e.key === 'Escape' && replyingTo) {
                onClearReply();
              }
            }}
            placeholder="Type a message"
            className="flex-1 min-w-0 max-h-28 resize-none bg-transparent text-[14.5px] text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781] dark:placeholder:text-[#8696a0] focus:outline-none leading-snug"
          />
        </div>

        {canSubmit ? (
          <button
            type="submit"
            aria-label="Send message"
            className="w-10 h-10 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white flex items-center justify-center cursor-pointer shrink-0 shadow-sm transition-transform active:scale-95"
          >
            <Send size={18} />
          </button>
        ) : (
          <button
            type="button"
            disabled={isClipTranscribing}
            onClick={onToggleDictation}
            title={isDictating ? 'Stop voice note' : 'Record voice message'}
            aria-label={isDictating ? 'Stop voice recording' : 'Record voice message'}
            className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0 shadow-sm transition-transform active:scale-95 ${
              isDictating
                ? 'bg-rose-500 text-white animate-pulse'
                : 'bg-[#00a884] hover:bg-[#008f6f] text-white'
            }`}
          >
            {isClipTranscribing ? (
              <RefreshCw size={18} className="animate-spin" />
            ) : isDictating ? (
              <MicOff size={18} />
            ) : (
              <Mic size={19} />
            )}
          </button>
        )}
      </div>
    </form>
  );
};
