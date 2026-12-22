import React, { useRef, useState } from 'react';
import {
  Send,
  Paperclip,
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
      className="relative z-20 px-3 sm:px-5 py-3 bg-white dark:bg-[#0F1629] border-t border-slate-200/90 dark:border-slate-800/90 space-y-2.5 shrink-0"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf,.txt,.csv,.json,.doc,.docx"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onSelectFileAttachment(f);
        }}
        className="hidden"
      />

      {/* Quoted Reply Banner */}
      {replyingTo && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#162036] border border-slate-200 dark:border-slate-700/80 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-[#2563EB] dark:text-blue-400 truncate">
              Replying to {replyingTo.senderName}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{replyingTo.content}</p>
          </div>
          <button
            type="button"
            onClick={onClearReply}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
            aria-label="Cancel reply"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Pending File / Image Attachment Preview */}
      {pendingAttachment && (
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#EFF6FF] dark:bg-[#162036] border border-blue-200 dark:border-slate-700 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            {pendingAttachment.isImage ? (
              <img
                src={pendingAttachment.dataUrl}
                alt={pendingAttachment.name}
                className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#0F1629] text-[#2563EB] flex items-center justify-center shrink-0">
                <FileText size={18} />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{pendingAttachment.name}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {formatFileSize(pendingAttachment.size)} · Ready to send
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearPendingAttachment}
            className="p-1.5 rounded-lg hover:bg-white/70 dark:hover:bg-slate-800 text-slate-500 cursor-pointer shrink-0"
            aria-label="Remove attachment"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Inline Poll Creator */}
      {showPollComposer && (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-slate-700/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">Create Group Poll</span>
            <button
              type="button"
              onClick={onTogglePollComposer}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
          <input
            type="text"
            value={pollQuestion}
            onChange={(e) => onPollQuestionChange(e.target.value)}
            placeholder="Ask a question..."
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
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
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => onPollOptionsChange(pollOptions.filter((_, i) => i !== idx))}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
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
                className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 inline-flex items-center gap-1 cursor-pointer"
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
              className="px-4 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Send Poll
            </button>
          </div>
        </div>
      )}

      {/* Rich Attachment & Clinical Tools Bar */}
      {attachMenuOpen && (
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#162036] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-[#2563EB]/50 whitespace-nowrap shrink-0"
          >
            <ImageIcon size={13} className="text-[#2563EB]" />
            <span>Photo / Document</span>
          </button>
          <button
            type="button"
            onClick={onQuickSharePrescription}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#162036] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-[#2563EB]/50 whitespace-nowrap shrink-0"
          >
            <Pill size={13} className="text-[#2563EB]" />
            <span>Prescription</span>
          </button>
          <button
            type="button"
            onClick={onQuickShareVitals}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#162036] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-[#2563EB]/50 whitespace-nowrap shrink-0"
          >
            <HeartPulse size={13} className="text-rose-500" />
            <span>Conditions &amp; Vitals</span>
          </button>
          <button
            type="button"
            onClick={onTogglePollComposer}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#162036] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-[#2563EB]/50 whitespace-nowrap shrink-0"
          >
            <BarChart2 size={13} className="text-[#2563EB]" />
            <span>Poll</span>
          </button>
          <button
            type="button"
            onClick={onQuickCheckIn}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#162036] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-[#2563EB]/50 whitespace-nowrap shrink-0"
          >
            <Activity size={13} className="text-emerald-600" />
            <span>Check-in</span>
          </button>
          {!isGuestOrLoggedOut && (
            <button
              type="button"
              onClick={onPrivateAlarm}
              className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <PhoneCall size={13} />
              <span>Alert Doctor &amp; Mentor</span>
            </button>
          )}
          {!selectedRoom && (
            <button
              type="button"
              onClick={onCycleDeliveryChannel}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#162036] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Smartphone size={13} />
              <span>
                {deliveryChannel === 'mesh_only'
                  ? 'Mode: Mesh Chat'
                  : deliveryChannel === 'mesh_and_sms'
                  ? `Mode: Mesh + SMS (${estSegments * 150} UGX)`
                  : 'Mode: SMS Only'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onCyclePriority}
            className={`px-3 py-1.5 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
              messagePriority === 'stat_emergency'
                ? 'bg-rose-600 text-white'
                : messagePriority === 'urgent'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-white dark:bg-[#162036] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <span>
              Priority: {messagePriority === 'stat_emergency' ? 'Urgent Alarm' : messagePriority === 'urgent' ? 'High' : 'Normal'}
            </span>
          </button>

          <input
            type="text"
            value={messageSubject}
            onChange={(e) => onMessageSubjectChange(e.target.value)}
            placeholder="Optional subject..."
            className="flex-1 min-w-[150px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0F1629] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      )}

      {/* Emoji Picker Strip */}
      {emojiOpen && (
        <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#131C31] border border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center gap-1">
          {COMPOSER_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => handleInsertEmoji(em)}
              className="w-8 h-8 rounded-lg hover:bg-white dark:hover:bg-[#162036] text-base flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* Smart Reply Chips + Voice Language Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        {smartReplyChips.length > 0 && !messageText ? (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 min-w-0">
            {smartReplyChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSelectSmartReply(chip)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#162036] hover:bg-[#EFF6FF] dark:hover:bg-[#2563EB]/20 border border-slate-200/70 dark:border-slate-700/70 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {isDictating
              ? 'Listening — tap mic to complete voice dictation'
              : isClipTranscribing
              ? 'Transcribing & translating audio clip...'
              : messageSubject
              ? `Subject: ${messageSubject}`
              : 'Enter to send · Shift+Enter for new line'}
          </span>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={chatVoiceTargetLang}
            onChange={(e) => onVoiceLangChange(e.target.value)}
            aria-label="Chat voice and translation language"
            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#162036] border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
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
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                autoTranslateVoiceInput
                  ? 'bg-[#EFF6FF] dark:bg-[#2563EB]/25 text-[#2563EB] dark:text-blue-300'
                  : 'bg-slate-100 dark:bg-[#162036] text-slate-500 dark:text-slate-400'
              }`}
              title="Automatically translate dictated voice into selected language"
            >
              <Languages size={11} />
              <span>{autoTranslateVoiceInput ? 'Translate ON' : 'Translate OFF'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Input Dock */}
      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={onToggleAttachMenu}
          title="Attach files, clinical cards, or polls"
          className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
            attachMenuOpen
              ? 'bg-[#2563EB] text-white'
              : 'bg-slate-100 dark:bg-[#162036] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Paperclip size={18} />
        </button>

        <button
          type="button"
          onClick={() => setEmojiOpen((v) => !v)}
          title="Insert emoji"
          className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
            emojiOpen
              ? 'bg-[#EFF6FF] dark:bg-[#2563EB]/25 text-[#2563EB] dark:text-blue-300'
              : 'bg-slate-100 dark:bg-[#162036] hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Smile size={18} />
        </button>

        <div className="flex-1 min-w-0 flex items-end gap-2 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#162036] border border-transparent focus-within:border-[#2563EB]/50 transition-colors">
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
            placeholder="Write a message, or click mic to dictate..."
            className="flex-1 min-w-0 max-h-28 resize-none bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none leading-snug"
          />

          <button
            type="button"
            disabled={isClipTranscribing}
            onClick={onToggleDictation}
            title={isDictating ? 'Stop voice dictation' : `Voice dictation (${chatVoiceTargetLang})`}
            className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
              isDictating
                ? 'bg-rose-500 text-white'
                : isClipTranscribing
                ? 'text-[#2563EB]'
                : 'text-slate-500 dark:text-slate-300 hover:text-[#2563EB]'
            }`}
          >
            {isClipTranscribing ? (
              <RefreshCw size={15} className="animate-spin" />
            ) : isDictating ? (
              <MicOff size={15} />
            ) : (
              <Mic size={16} />
            )}
          </button>
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          aria-label="Send message"
          className="h-10 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors whitespace-nowrap"
        >
          <Send size={15} />
          <span className="hidden sm:inline">Send</span>
        </button>
      </div>
    </form>
  );
};
