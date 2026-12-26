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
      className="relative z-20 px-3 sm:px-5 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0"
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

      {/* Quoted Reply Preview */}
      {replyingTo && (
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-teal-700 dark:text-teal-400 truncate">
              Replying to {replyingTo.senderName}
            </p>
            <p className="text-[11.5px] text-slate-600 dark:text-slate-300 truncate">{replyingTo.content}</p>
          </div>
          <button
            type="button"
            onClick={onClearReply}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
            aria-label="Cancel reply"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Pending Attachment Preview */}
      {pendingAttachment && (
        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            {pendingAttachment.isImage ? (
              <img
                src={pendingAttachment.dataUrl}
                alt={pendingAttachment.name}
                className="w-11 h-11 rounded-lg object-cover shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                <FileText size={18} />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{pendingAttachment.name}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {formatFileSize(pendingAttachment.size)} · Ready to send
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearPendingAttachment}
            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 cursor-pointer shrink-0"
            aria-label="Remove attachment"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Inline Poll Creator */}
      {showPollComposer && (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">Create Poll</span>
            <button
              type="button"
              onClick={onTogglePollComposer}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
          <input
            type="text"
            value={pollQuestion}
            onChange={(e) => onPollQuestionChange(e.target.value)}
            placeholder="Ask a question..."
            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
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
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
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
                className="text-xs font-medium text-teal-700 dark:text-teal-400 inline-flex items-center gap-1 cursor-pointer"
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
              className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Send Poll
            </button>
          </div>
        </div>
      )}

      {/* Expandable Attachment & Clinical Templates Sheet */}
      {attachMenuOpen && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 cursor-pointer font-medium transition-colors"
            >
              <ImageIcon size={14} className="text-indigo-500" />
              <span>Photos &amp; Files</span>
            </button>

            <button
              type="button"
              onClick={onTogglePollComposer}
              className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 cursor-pointer font-medium transition-colors"
            >
              <BarChart2 size={14} className="text-amber-500" />
              <span>Poll</span>
            </button>

            <button
              type="button"
              onClick={onQuickShareVitals}
              className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 cursor-pointer font-medium transition-colors"
            >
              <HeartPulse size={14} className="text-rose-500" />
              <span>Vitals</span>
            </button>

            <button
              type="button"
              onClick={onQuickSharePrescription}
              className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 cursor-pointer font-medium transition-colors"
            >
              <Pill size={14} className="text-sky-500" />
              <span>Prescription</span>
            </button>

            <button
              type="button"
              onClick={onQuickCheckIn}
              className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 cursor-pointer font-medium transition-colors"
            >
              <Activity size={14} className="text-teal-600" />
              <span>Check-in</span>
            </button>

            {!isGuestOrLoggedOut && (
              <button
                type="button"
                onClick={onPrivateAlarm}
                className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer font-medium"
              >
                <PhoneCall size={13} />
                <span>Urgent Alert</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            {!selectedRoom && (
              <button
                type="button"
                onClick={onCycleDeliveryChannel}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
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
              className={`px-2.5 py-1.5 rounded-lg font-medium cursor-pointer border ${
                messagePriority === 'stat_emergency'
                  ? 'bg-rose-600 border-rose-600 text-white'
                  : messagePriority === 'urgent'
                  ? 'bg-amber-500 border-amber-500 text-slate-950'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Priority: {messagePriority === 'stat_emergency' ? 'Urgent' : messagePriority === 'urgent' ? 'High' : 'Normal'}
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={chatVoiceTargetLang}
                onChange={(e) => onVoiceLangChange(e.target.value)}
                aria-label="Chat voice and translation language"
                className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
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
                  className={`px-2 py-1.5 rounded-lg font-medium inline-flex items-center gap-1 cursor-pointer border ${
                    autoTranslateVoiceInput
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'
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
              placeholder="Optional subject or caption..."
              className="flex-1 min-w-[150px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
            />
          </div>
        </div>
      )}

      {/* Emoji Picker */}
      {emojiOpen && (
        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-1">
          {COMPOSER_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => handleInsertEmoji(em)}
              className="w-8 h-8 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-lg flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* Quick Replies / Dictation Indicator */}
      {(isDictating || isClipTranscribing || (smartReplyChips.length > 0 && !messageText)) && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {isDictating ? (
            <span className="px-3 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11.5px] font-medium flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              Listening ({chatVoiceTargetLang}) — tap microphone again to stop
            </span>
          ) : isClipTranscribing ? (
            <span className="px-3 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[11.5px] font-medium flex items-center gap-1.5">
              <RefreshCw size={11} className="animate-spin" />
              Transcribing voice message...
            </span>
          ) : (
            smartReplyChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => onSelectSmartReply(chip)}
                className="px-3 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 text-[11.5px] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-teal-300 dark:hover:border-teal-700 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {chip}
              </button>
            ))
          )}
        </div>
      )}

      {/* Composer Row */}
      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => setEmojiOpen((v) => !v)}
          title="Emojis"
          aria-label="Open emojis"
          className={`w-10 h-10 rounded-lg flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
            emojiOpen
              ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Smile size={20} />
        </button>

        <button
          type="button"
          onClick={onToggleAttachMenu}
          title="Attach"
          aria-label="Attach files or templates"
          className={`w-10 h-10 rounded-lg flex items-center justify-center cursor-pointer shrink-0 transition-all ${
            attachMenuOpen
              ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 rotate-45'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Plus size={21} />
        </button>

        <div className="flex-1 min-w-0 flex items-center px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 focus-within:ring-2 focus-within:ring-teal-500/35 transition-shadow">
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
            placeholder="Write a message..."
            className="flex-1 min-w-0 max-h-28 resize-none bg-transparent text-[14px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none leading-snug"
          />
        </div>

        {canSubmit ? (
          <button
            type="submit"
            aria-label="Send message"
            className="w-10 h-10 rounded-xl bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors active:scale-95"
          >
            <Send size={17} />
          </button>
        ) : (
          <button
            type="button"
            disabled={isClipTranscribing}
            onClick={onToggleDictation}
            title={isDictating ? 'Stop recording' : 'Record voice note'}
            aria-label={isDictating ? 'Stop recording' : 'Record voice note'}
            className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors active:scale-95 ${
              isDictating
                ? 'bg-rose-600 text-white animate-pulse'
                : 'bg-teal-600 hover:bg-teal-700 text-white'
            }`}
          >
            {isClipTranscribing ? (
              <RefreshCw size={17} className="animate-spin" />
            ) : isDictating ? (
              <MicOff size={17} />
            ) : (
              <Mic size={18} />
            )}
          </button>
        )}
      </div>
    </form>
  );
};
