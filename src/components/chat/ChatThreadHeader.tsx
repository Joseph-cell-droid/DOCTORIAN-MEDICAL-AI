import React from 'react';
import {
  ArrowLeft,
  Users,
  MapPin,
  Phone,
  Video,
  Sparkles,
  PhoneCall,
  Search,
  MoreVertical,
  Info,
  Star,
  Pin,
  PinOff,
  UserPlus,
  Ban,
  Bell,
  BellOff,
  Download
} from 'lucide-react';
import type { AudienceRoutingMode, CommRoomSummary } from '../../utils/offlineCommServer';

interface ChatThreadHeaderProps {
  selectedRoom: CommRoomSummary | null;
  selectedPeer: any | null;
  selectedPeerId: string;
  isGuestOrLoggedOut: boolean;
  isTypingInCurrentThread: boolean;
  typingSenderName?: string;
  onlineUserIds: string[];
  audienceBarOpen: boolean;
  audienceMode: AudienceRoutingMode;
  targetAddress: string;
  targetInterests: string[];
  isSummarizingThread: boolean;
  threadSearchOpen: boolean;
  inspectorOpen: boolean;
  moreMenuOpen: boolean;
  starredOnlyFilter: boolean;
  isPinnedThread: boolean;
  isMutedThread: boolean;
  onMobileBack: () => void;
  onToggleInspector: () => void;
  onToggleAudienceBar: () => void;
  onVoiceCall: () => void;
  onVideoCall: () => void;
  onSummarizeThread: () => void;
  onPrivateAlarm: () => void;
  onToggleThreadSearch: () => void;
  onToggleMoreMenu: () => void;
  onCloseMoreMenu: () => void;
  onToggleStarredOnly: () => void;
  onTogglePinThread: () => void;
  onToggleMuteThread: () => void;
  onExportTranscript: () => void;
  onOpenContacts: () => void;
  onBlockPeer: () => void;
}

export const ChatThreadHeader: React.FC<ChatThreadHeaderProps> = ({
  selectedRoom,
  selectedPeer,
  isGuestOrLoggedOut,
  isTypingInCurrentThread,
  typingSenderName,
  onlineUserIds,
  audienceBarOpen,
  audienceMode,
  isSummarizingThread,
  threadSearchOpen,
  moreMenuOpen,
  starredOnlyFilter,
  isPinnedThread,
  isMutedThread,
  onMobileBack,
  onToggleInspector,
  onToggleAudienceBar,
  onVoiceCall,
  onVideoCall,
  onSummarizeThread,
  onPrivateAlarm,
  onToggleThreadSearch,
  onToggleMoreMenu,
  onCloseMoreMenu,
  onToggleStarredOnly,
  onTogglePinThread,
  onToggleMuteThread,
  onExportTranscript,
  onOpenContacts,
  onBlockPeer
}) => {
  const peerOnline = Boolean(selectedPeer && (selectedPeer.isOnline || onlineUserIds.includes(selectedPeer.id)));

  const subtitle = isTypingInCurrentThread
    ? selectedRoom
      ? `${typingSenderName || 'Participant'} is typing...`
      : 'typing...'
    : selectedRoom
    ? `${selectedRoom.memberCount || selectedRoom.members?.length || 1} members · Group details`
    : selectedPeer?.connectionStatus === 'accepted'
    ? peerOnline
      ? [selectedPeer.role, 'Online'].filter(Boolean).join(' · ')
      : [selectedPeer.role, selectedPeer.address].filter(Boolean).join(' · ') || 'Contact info'
    : 'Connect to start messaging';

  return (
    <header className="relative z-30 h-16 px-3 sm:px-5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onMobileBack}
          className="lg:hidden w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Back to messages"
        >
          <ArrowLeft size={19} />
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
        >
          <div
            className={`relative w-10 h-10 flex items-center justify-center shrink-0 font-semibold text-xs overflow-hidden ${
              selectedRoom
                ? 'rounded-xl bg-teal-100/80 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300'
                : 'rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            {selectedRoom ? (
              <Users size={18} />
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
            {!selectedRoom && peerOnline && (
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                {selectedRoom ? selectedRoom.name : selectedPeer?.displayName}
              </h2>
              {isMutedThread && <BellOff size={13} className="text-slate-400 shrink-0" />}
            </div>
            <p
              className={`text-xs truncate ${
                isTypingInCurrentThread || (!selectedRoom && peerOnline)
                  ? 'text-teal-600 dark:text-teal-400 font-medium'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {subtitle}
            </p>
          </div>
        </button>
      </div>

      {/* Header Controls */}
      <div className="flex items-center gap-1 shrink-0 relative">
        <button
          type="button"
          onClick={onVideoCall}
          title="Video call"
          aria-label="Video call"
          className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
        >
          <Video size={18} />
        </button>

        <button
          type="button"
          onClick={onVoiceCall}
          title="Voice call"
          aria-label="Voice call"
          className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
        >
          <Phone size={17} />
        </button>

        <button
          type="button"
          onClick={onToggleThreadSearch}
          title="Search messages"
          aria-label="Search messages"
          className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
            threadSearchOpen
              ? 'bg-teal-600 text-white'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Search size={17} />
        </button>

        <button
          type="button"
          onClick={onToggleMoreMenu}
          title="More options"
          aria-label="More options"
          className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
        >
          <MoreVertical size={18} />
        </button>

        {moreMenuOpen && (
          <div className="absolute right-0 top-12 w-56 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg py-1.5 text-[13px] z-50">
            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onToggleInspector();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 flex items-center gap-2.5 cursor-pointer"
            >
              <Info size={15} className="text-slate-400" />
              <span>{selectedRoom ? 'Group details' : 'Contact details'}</span>
            </button>

            {selectedRoom && !isGuestOrLoggedOut && (
              <button
                type="button"
                onClick={() => {
                  onCloseMoreMenu();
                  onToggleAudienceBar();
                }}
                className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 flex items-center gap-2.5 cursor-pointer"
              >
                <MapPin
                  size={15}
                  className={
                    audienceBarOpen || audienceMode !== 'channel_all' ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'
                  }
                />
                <span>Audience filter</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onToggleStarredOnly();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 flex items-center gap-2.5 cursor-pointer"
            >
              <Star size={15} className={starredOnlyFilter ? 'text-amber-500 fill-amber-400' : 'text-slate-400'} />
              <span>{starredOnlyFilter ? 'Show all messages' : 'Starred messages'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onToggleMuteThread();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 flex items-center gap-2.5 cursor-pointer"
            >
              {isMutedThread ? <Bell size={15} className="text-slate-400" /> : <BellOff size={15} className="text-slate-400" />}
              <span>{isMutedThread ? 'Unmute chat' : 'Mute chat'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onTogglePinThread();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 flex items-center gap-2.5 cursor-pointer"
            >
              {isPinnedThread ? <PinOff size={15} className="text-slate-400" /> : <Pin size={15} className="text-slate-400" />}
              <span>{isPinnedThread ? 'Unpin chat' : 'Pin chat'}</span>
            </button>

            <button
              type="button"
              disabled={isSummarizingThread}
              onClick={() => {
                onCloseMoreMenu();
                onSummarizeThread();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 flex items-center gap-2.5 cursor-pointer"
            >
              <Sparkles size={15} className="text-teal-600 dark:text-teal-400" />
              <span>Summarize thread</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onExportTranscript();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 flex items-center gap-2.5 cursor-pointer"
            >
              <Download size={15} className="text-slate-400" />
              <span>Export transcript</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onOpenContacts();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60 flex items-center gap-2.5 cursor-pointer"
            >
              <UserPlus size={15} className="text-slate-400" />
              <span>Sync contacts</span>
            </button>

            {!isGuestOrLoggedOut && (
              <button
                type="button"
                onClick={() => {
                  onCloseMoreMenu();
                  onPrivateAlarm();
                }}
                className="w-full px-3.5 py-2 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 cursor-pointer"
              >
                <PhoneCall size={15} />
                <span>Alert doctor &amp; mentor</span>
              </button>
            )}

            {selectedPeer && selectedPeer.connectionStatus === 'accepted' && (
              <button
                type="button"
                onClick={() => {
                  onCloseMoreMenu();
                  onBlockPeer();
                }}
                className="w-full px-3.5 py-2 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 cursor-pointer"
              >
                <Ban size={15} />
                <span>Block contact</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
