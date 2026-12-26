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
    ? `${selectedRoom.memberCount || selectedRoom.members?.length || 1} participants · click here for group info`
    : selectedPeer?.connectionStatus === 'accepted'
    ? peerOnline
      ? 'online'
      : selectedPeer.address || selectedPeer.role || 'tap here for contact info'
    : 'Send or accept contact request to chat';

  return (
    <header className="relative z-30 h-16 px-3 sm:px-4 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#d1d7db] dark:border-[#222e35] flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onMobileBack}
          className="lg:hidden w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Back to chats"
        >
          <ArrowLeft size={20} />
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
        >
          <div className="relative w-10 h-10 rounded-full bg-[#dfe5e7] dark:bg-[#6b7c85]/35 text-[#111b21] dark:text-[#e9edef] flex items-center justify-center shrink-0 font-semibold text-xs overflow-hidden">
            {selectedRoom ? (
              <Users size={19} className="text-[#008069] dark:text-[#aebac1]" />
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
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#25d366] ring-2 ring-[#f0f2f5] dark:ring-[#202c33]" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-[15.5px] font-semibold text-[#111b21] dark:text-[#e9edef] truncate">
                {selectedRoom ? selectedRoom.name : selectedPeer?.displayName}
              </h2>
              {isMutedThread && <BellOff size={13} className="text-[#8696a0] shrink-0" />}
            </div>
            <p
              className={`text-xs truncate ${
                isTypingInCurrentThread || (!selectedRoom && peerOnline)
                  ? 'text-[#008069] dark:text-[#00a884] font-medium'
                  : 'text-[#667781] dark:text-[#8696a0]'
              }`}
            >
              {subtitle}
            </p>
          </div>
        </button>
      </div>

      {/* WhatsApp Header Controls: Video Call · Voice Call · Search · Menu */}
      <div className="flex items-center gap-1 shrink-0 relative">
        <button
          type="button"
          onClick={onVideoCall}
          title="WhatsApp Video Call"
          aria-label="Video Call"
          className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer transition-colors"
        >
          <Video size={19} />
        </button>

        <button
          type="button"
          onClick={onVoiceCall}
          title="WhatsApp Voice Call"
          aria-label="Voice Call"
          className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer transition-colors"
        >
          <Phone size={18} />
        </button>

        <button
          type="button"
          onClick={onToggleThreadSearch}
          title="Search messages"
          aria-label="Search messages"
          className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
            threadSearchOpen
              ? 'bg-[#00a884] text-white'
              : 'hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#54656f] dark:text-[#aebac1]'
          }`}
        >
          <Search size={18} />
        </button>

        <button
          type="button"
          onClick={onToggleMoreMenu}
          title="Menu"
          aria-label="Chat menu"
          className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer transition-colors"
        >
          <MoreVertical size={19} />
        </button>

        {moreMenuOpen && (
          <div className="absolute right-0 top-12 w-56 rounded-xl bg-white dark:bg-[#233138] border border-[#e9edef] dark:border-[#2a3942] shadow-xl py-1.5 text-[13px] z-50">
            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onToggleInspector();
              }}
              className="w-full px-4 py-2.5 text-left text-[#111b21] dark:text-[#d1d7db] hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
            >
              <Info size={15} className="text-[#54656f] dark:text-[#8696a0]" />
              <span>{selectedRoom ? 'Group info' : 'Contact info'}</span>
            </button>

            {selectedRoom && !isGuestOrLoggedOut && (
              <button
                type="button"
                onClick={() => {
                  onCloseMoreMenu();
                  onToggleAudienceBar();
                }}
                className="w-full px-4 py-2.5 text-left text-[#111b21] dark:text-[#d1d7db] hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
              >
                <MapPin
                  size={15}
                  className={
                    audienceBarOpen || audienceMode !== 'channel_all'
                      ? 'text-[#00a884]'
                      : 'text-[#54656f] dark:text-[#8696a0]'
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
              className="w-full px-4 py-2.5 text-left text-[#111b21] dark:text-[#d1d7db] hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
            >
              <Star size={15} className={starredOnlyFilter ? 'text-amber-500 fill-amber-400' : 'text-[#54656f] dark:text-[#8696a0]'} />
              <span>{starredOnlyFilter ? 'Show all messages' : 'Starred messages'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onToggleMuteThread();
              }}
              className="w-full px-4 py-2.5 text-left text-[#111b21] dark:text-[#d1d7db] hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
            >
              {isMutedThread ? (
                <Bell size={15} className="text-[#54656f] dark:text-[#8696a0]" />
              ) : (
                <BellOff size={15} className="text-[#54656f] dark:text-[#8696a0]" />
              )}
              <span>{isMutedThread ? 'Unmute notifications' : 'Mute notifications'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onTogglePinThread();
              }}
              className="w-full px-4 py-2.5 text-left text-[#111b21] dark:text-[#d1d7db] hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
            >
              {isPinnedThread ? (
                <PinOff size={15} className="text-[#54656f] dark:text-[#8696a0]" />
              ) : (
                <Pin size={15} className="text-[#54656f] dark:text-[#8696a0]" />
              )}
              <span>{isPinnedThread ? 'Unpin chat' : 'Pin chat'}</span>
            </button>

            <button
              type="button"
              disabled={isSummarizingThread}
              onClick={() => {
                onCloseMoreMenu();
                onSummarizeThread();
              }}
              className="w-full px-4 py-2.5 text-left text-[#111b21] dark:text-[#d1d7db] hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
            >
              <Sparkles size={15} className="text-[#00a884]" />
              <span>Summarize chat</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onExportTranscript();
              }}
              className="w-full px-4 py-2.5 text-left text-[#111b21] dark:text-[#d1d7db] hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
            >
              <Download size={15} className="text-[#54656f] dark:text-[#8696a0]" />
              <span>Export chat (.txt)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onOpenContacts();
              }}
              className="w-full px-4 py-2.5 text-left text-[#111b21] dark:text-[#d1d7db] hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
            >
              <UserPlus size={15} className="text-[#54656f] dark:text-[#8696a0]" />
              <span>Contacts &amp; requests</span>
            </button>

            {!isGuestOrLoggedOut && (
              <button
                type="button"
                onClick={() => {
                  onCloseMoreMenu();
                  onPrivateAlarm();
                }}
                className="w-full px-4 py-2.5 text-left text-rose-600 dark:text-rose-400 hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
              >
                <PhoneCall size={15} />
                <span>Alert Doctor &amp; Mentor</span>
              </button>
            )}

            {selectedPeer && selectedPeer.connectionStatus === 'accepted' && (
              <button
                type="button"
                onClick={() => {
                  onCloseMoreMenu();
                  onBlockPeer();
                }}
                className="w-full px-4 py-2.5 text-left text-rose-600 dark:text-rose-400 hover:bg-[#f5f6f6] dark:hover:bg-[#182229] flex items-center gap-3 cursor-pointer"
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
