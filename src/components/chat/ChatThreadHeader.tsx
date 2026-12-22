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
  PanelRight,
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
  targetAddress,
  targetInterests,
  isSummarizingThread,
  threadSearchOpen,
  inspectorOpen,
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
    ? `${typingSenderName || 'Participant'} is typing...`
    : selectedRoom
    ? `${selectedRoom.memberCount || selectedRoom.members?.length || 1} member(s) · ${
        audienceMode === 'channel_all'
          ? 'All members'
          : audienceMode === 'address_match'
          ? `Address: ${targetAddress || 'Any'}`
          : audienceMode === 'interest_match'
          ? `Interest: ${targetInterests.slice(0, 2).join(', ')}`
          : `${targetAddress || 'Local'} · ${targetInterests.slice(0, 2).join(', ')}`
      }`
    : selectedPeer?.connectionStatus === 'accepted'
    ? [
        peerOnline ? 'Online' : 'Offline',
        selectedPeer.role,
        selectedPeer.address
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Connection required to message directly';

  return (
    <header className="relative z-30 h-16 px-3 sm:px-5 bg-white dark:bg-[#0F1629] border-b border-slate-200/90 dark:border-slate-800/90 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onMobileBack}
          className="lg:hidden w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Back to chats"
        >
          <ArrowLeft size={18} />
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
        >
          <div className="relative w-10 h-10 rounded-xl bg-[#EFF6FF] dark:bg-[#162036] border border-blue-200/70 dark:border-slate-700/70 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0 font-semibold text-xs overflow-hidden">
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
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0F1629]" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors">
                {selectedRoom ? selectedRoom.name : selectedPeer?.displayName}
              </h2>
              {isMutedThread && <BellOff size={13} className="text-slate-400 shrink-0" />}
            </div>
            <p
              className={`text-[11.5px] truncate ${
                isTypingInCurrentThread
                  ? 'text-[#2563EB] dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {subtitle}
            </p>
          </div>
        </button>
      </div>

      {/* Action Controls */}
      <div className="flex items-center gap-1 shrink-0 relative">
        {selectedRoom && !isGuestOrLoggedOut && (
          <button
            type="button"
            onClick={onToggleAudienceBar}
            title="Target Audience by Address & Interest"
            className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
              audienceBarOpen || audienceMode !== 'channel_all'
                ? 'bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-blue-400'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <MapPin size={17} />
          </button>
        )}

        <button
          type="button"
          onClick={onVoiceCall}
          title="Voice Call"
          className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
        >
          <Phone size={17} />
        </button>

        <button
          type="button"
          onClick={onVideoCall}
          title="Video Call"
          className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
        >
          <Video size={17} />
        </button>

        <button
          type="button"
          onClick={onSummarizeThread}
          disabled={isSummarizingThread}
          title="Smart Thread Summary"
          className="hidden sm:flex w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 items-center justify-center cursor-pointer transition-colors"
        >
          <Sparkles size={16} className={isSummarizingThread ? 'animate-pulse text-[#2563EB]' : ''} />
        </button>

        {!isGuestOrLoggedOut && (
          <button
            type="button"
            onClick={onPrivateAlarm}
            title="Privately Alert On-Duty Doctor & Mentor"
            className="w-9 h-9 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer transition-colors"
          >
            <PhoneCall size={16} />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleThreadSearch}
          title="Search messages in thread"
          className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
            threadSearchOpen
              ? 'bg-[#2563EB] text-white'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Search size={16} />
        </button>

        <button
          type="button"
          onClick={onToggleInspector}
          title={inspectorOpen ? 'Hide thread details' : 'Show thread details'}
          className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
            inspectorOpen
              ? 'bg-[#EFF6FF] dark:bg-[#2563EB]/20 text-[#2563EB] dark:text-blue-400'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <PanelRight size={17} />
        </button>

        <button
          type="button"
          onClick={onToggleMoreMenu}
          title="Thread options"
          className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
        >
          <MoreVertical size={17} />
        </button>

        {moreMenuOpen && (
          <div className="absolute right-0 top-11 w-56 rounded-xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-700/80 shadow-xl py-1.5 text-xs z-50">
            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onSummarizeThread();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2640] flex items-center gap-2.5 cursor-pointer"
            >
              <Sparkles size={14} className="text-[#2563EB]" />
              <span>Summarize chat</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onToggleInspector();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2640] flex items-center gap-2.5 cursor-pointer"
            >
              <PanelRight size={14} />
              <span>{selectedRoom ? 'Group info & sync' : 'Contact & network info'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onToggleStarredOnly();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2640] flex items-center gap-2.5 cursor-pointer"
            >
              <Star size={14} className={starredOnlyFilter ? 'text-amber-500 fill-amber-400' : ''} />
              <span>{starredOnlyFilter ? 'Show all messages' : 'Starred messages only'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onToggleMuteThread();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2640] flex items-center gap-2.5 cursor-pointer"
            >
              {isMutedThread ? <Bell size={14} /> : <BellOff size={14} />}
              <span>{isMutedThread ? 'Unmute notifications' : 'Mute notifications'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onTogglePinThread();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2640] flex items-center gap-2.5 cursor-pointer"
            >
              {isPinnedThread ? <PinOff size={14} /> : <Pin size={14} />}
              <span>{isPinnedThread ? 'Unpin chat' : 'Pin chat'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onExportTranscript();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2640] flex items-center gap-2.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Export transcript (.txt)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMoreMenu();
                onOpenContacts();
              }}
              className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1B2640] flex items-center gap-2.5 cursor-pointer"
            >
              <UserPlus size={14} />
              <span>Contacts & requests</span>
            </button>
            {selectedPeer && selectedPeer.connectionStatus === 'accepted' && (
              <button
                type="button"
                onClick={() => {
                  onCloseMoreMenu();
                  onBlockPeer();
                }}
                className="w-full px-3.5 py-2 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 cursor-pointer"
              >
                <Ban size={14} />
                <span>Block contact</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
