import React from 'react';
import {
  Search,
  RefreshCw,
  Megaphone,
  UserPlus,
  Users,
  Pin,
  BellOff,
  X,
  Wifi,
  WifiOff,
  Link2,
  CheckCheck,
  MessageSquarePlus
} from 'lucide-react';
import {
  getThreadLastMessage,
  resolveThreadKeyForPeerOrRoom,
  type CommRoomSummary,
  type CommOutboxItem
} from '../../utils/offlineCommServer';
import { formatWhatsAppListTime, type SidebarFilterMode } from './chatTypes';

interface ChatSidebarProps {
  mobileThreadOpen: boolean;
  isGuestOrLoggedOut: boolean;
  myLocalId: string;
  myDisplayName?: string;
  myPhotoURL?: string;
  myAddress: string;
  myInterests: string[];
  selectedPeerId: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sidebarFilter: SidebarFilterMode;
  onFilterChange: (mode: SidebarFilterMode) => void;
  filteredRooms: CommRoomSummary[];
  filteredAccounts: any[];
  onlineUserIds: string[];
  unreadCounts: Record<string, number>;
  pinnedIds: string[];
  mutedIds: string[];
  draftsMap: Record<string, string>;
  outboxItems: CommOutboxItem[];
  isSyncingOutbox: boolean;
  summary: {
    totalAccounts: number;
    connectedCount: number;
    pendingIncoming: number;
    blockedCount: number;
  };
  wsConnected: boolean;
  connectedP2PCount: number;
  typingThreadKeys?: string[];
  onSelectThread: (id: string, threadKey: string) => void;
  onOpenBroadcast: () => void;
  onOpenContacts: () => void;
  onOpenNewGroup: () => void;
  onSyncOutbox: () => void;
  onOpenNetworkInspector: () => void;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  mobileThreadOpen,
  isGuestOrLoggedOut,
  myLocalId,
  myDisplayName,
  myPhotoURL,
  selectedPeerId,
  searchQuery,
  onSearchChange,
  sidebarFilter,
  onFilterChange,
  filteredRooms,
  filteredAccounts,
  onlineUserIds,
  unreadCounts,
  pinnedIds,
  mutedIds,
  draftsMap,
  outboxItems,
  isSyncingOutbox,
  summary,
  wsConnected,
  connectedP2PCount,
  typingThreadKeys = [],
  onSelectThread,
  onOpenBroadcast,
  onOpenContacts,
  onOpenNewGroup,
  onSyncOutbox,
  onOpenNetworkInspector
}) => {
  const totalUnread = Object.values(unreadCounts).reduce((acc, n) => acc + (Number(n) || 0), 0);

  const visibleRooms =
    sidebarFilter === 'unread'
      ? filteredRooms.filter((r) => {
          const tKey = resolveThreadKeyForPeerOrRoom(r.id, myLocalId);
          return r.id !== selectedPeerId && Number(unreadCounts[tKey] || 0) > 0;
        })
      : filteredRooms;

  const visibleAccounts =
    sidebarFilter === 'unread'
      ? filteredAccounts.filter((a) => {
          const tKey = resolveThreadKeyForPeerOrRoom(a.id, myLocalId);
          return a.id !== selectedPeerId && Number(unreadCounts[tKey] || 0) > 0;
        })
      : filteredAccounts;

  const filterTabs: Array<{ id: SidebarFilterMode; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: totalUnread > 0 ? `Unread (${totalUnread})` : 'Unread' },
    { id: 'groups', label: 'Groups' },
    { id: 'contacts', label: 'Contacts' },
    { id: 'nearby', label: 'Nearby' }
  ];

  const myInitials = (myDisplayName || 'Me').slice(0, 2).toUpperCase();

  return (
    <aside
      className={`w-full lg:w-[340px] xl:w-[380px] flex flex-col border-r border-[#d1d7db] dark:border-[#222e35] bg-white dark:bg-[#111b21] shrink-0 min-w-0 ${
        mobileThreadOpen ? 'hidden lg:flex' : 'flex'
      }`}
    >
      {/* WhatsApp Top Bar */}
      <div className="h-16 px-4 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#e9edef] dark:border-[#222e35] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-10 h-10 rounded-full bg-[#dfe5e7] dark:bg-[#2a3942] text-[#008069] dark:text-[#00a884] font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
            {myPhotoURL ? (
              <img
                src={myPhotoURL}
                alt={myDisplayName || 'Profile'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              myInitials
            )}
            <span
              title={wsConnected ? 'Online' : 'Reconnecting'}
              className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-[#f0f2f5] dark:ring-[#202c33] ${
                wsConnected ? 'bg-[#25d366]' : 'bg-amber-400'
              }`}
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-[17px] font-bold tracking-tight text-[#111b21] dark:text-[#e9edef] leading-tight">
              Chats
            </h1>
            <p className="text-[11px] text-[#667781] dark:text-[#8696a0] truncate">
              {summary.connectedCount} contacts · {filteredRooms.length} groups
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {outboxItems.length > 0 && (
            <button
              type="button"
              disabled={isSyncingOutbox}
              onClick={onSyncOutbox}
              title="Sync pending messages"
              className="h-8 px-2.5 mr-1 rounded-full bg-[#00a884]/15 text-[#008069] dark:text-[#25d366] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer tabular-nums whitespace-nowrap shrink-0"
            >
              <RefreshCw size={13} className={isSyncingOutbox ? 'animate-spin' : ''} />
              <span>{outboxItems.length}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBroadcast}
            title="New Broadcast / Status Update"
            aria-label="New Broadcast"
            className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer transition-colors"
          >
            <Megaphone size={18} />
          </button>
          <button
            type="button"
            onClick={onOpenNewGroup}
            title="New Group"
            aria-label="New Group"
            className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer transition-colors"
          >
            <Users size={18} />
          </button>
          <button
            type="button"
            onClick={onOpenContacts}
            title="New Chat & Contacts"
            aria-label="New Chat and Contacts"
            className="relative w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#54656f] dark:text-[#aebac1] flex items-center justify-center cursor-pointer transition-colors"
          >
            <MessageSquarePlus size={19} />
            {summary.pendingIncoming > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#25d366] text-[#111b21] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {summary.pendingIncoming}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* WhatsApp Search Input & Filter Chips */}
      <div className="px-3 py-2 space-y-2 border-b border-[#e9edef] dark:border-[#222e35] bg-white dark:bg-[#111b21] shrink-0">
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#54656f] dark:text-[#8696a0]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search or start new chat"
            className="w-full h-9 pl-10 pr-9 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-[13px] text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781] dark:placeholder:text-[#8696a0] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#667781] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {filterTabs.map((tab) => {
            const active = sidebarFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#e7fce3] dark:bg-[#0a332c] text-[#008069] dark:text-[#00a884] font-semibold'
                    : 'bg-[#f0f2f5] dark:bg-[#202c33] text-[#54656f] dark:text-[#8696a0] hover:bg-[#e9edef] dark:hover:bg-[#2a3942]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* WhatsApp Chat List */}
      <div className="flex-1 overflow-y-auto bg-white dark:bg-[#111b21]">
        {visibleRooms.map((rm) => {
          const isSelected = selectedPeerId === rm.id;
          const tKey = resolveThreadKeyForPeerOrRoom(rm.id, myLocalId);
          const lastMsg = getThreadLastMessage(tKey);
          const unread = isSelected ? 0 : Number(unreadCounts[tKey] || 0);
          const isPinned = pinnedIds.includes(rm.id);
          const isMuted = mutedIds.includes(rm.id);
          const draft = draftsMap[tKey];
          const isTyping = typingThreadKeys.includes(tKey);
          const sentByMe = lastMsg?.senderId === myLocalId;

          return (
            <button
              key={rm.id}
              type="button"
              onClick={() => onSelectThread(rm.id, tKey)}
              className={`w-full px-3.5 py-3 text-left cursor-pointer flex items-center gap-3 border-b border-[#f0f2f5] dark:border-[#222e35]/80 transition-colors ${
                isSelected
                  ? 'bg-[#f0f2f5] dark:bg-[#2a3942]'
                  : 'hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-[#dfe5e7] dark:bg-[#6b7c85]/35 text-[#008069] dark:text-[#aebac1] flex items-center justify-center shrink-0">
                <Users size={22} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[15.5px] font-medium text-[#111b21] dark:text-[#e9edef] truncate">
                    {rm.name}
                  </p>
                  <span
                    className={`text-[11px] shrink-0 tabular-nums ${
                      unread > 0
                        ? 'text-[#008069] dark:text-[#00a884] font-semibold'
                        : 'text-[#667781] dark:text-[#8696a0]'
                    }`}
                  >
                    {lastMsg ? formatWhatsAppListTime(lastMsg.createdAt) : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 mt-0.5">
                  {isTyping ? (
                    <p className="text-[13px] text-[#00a884] font-medium truncate">typing...</p>
                  ) : draft ? (
                    <p className="text-[13px] text-[#667781] dark:text-[#8696a0] truncate">
                      <span className="text-[#008069] dark:text-[#00a884] font-medium">Draft: </span>
                      {draft}
                    </p>
                  ) : (
                    <p className="text-[13px] text-[#667781] dark:text-[#8696a0] truncate flex items-center gap-1">
                      {sentByMe && lastMsg && (
                        <CheckCheck size={14} className="text-[#53bdeb] shrink-0" />
                      )}
                      <span className="truncate">
                        {lastMsg
                          ? `${lastMsg.senderName}: ${lastMsg.content}`
                          : `${rm.memberCount || rm.members?.length || 1} participants · ${rm.description || 'Group'}`}
                      </span>
                    </p>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isMuted && <BellOff size={13} className="text-[#8696a0]" />}
                    {isPinned && <Pin size={13} className="text-[#8696a0] rotate-45" />}
                    {unread > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#25d366] text-[#111b21] text-[11px] font-bold flex items-center justify-center tabular-nums">
                        {unread}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </button>
          );
        })}

        {sidebarFilter === 'groups' && visibleRooms.length === 0 && (
          <div className="px-4 py-12 text-center space-y-2.5">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#f0f2f5] dark:bg-[#202c33] text-[#008069] dark:text-[#00a884] flex items-center justify-center">
              <Users size={22} />
            </div>
            <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef]">No groups yet</p>
            <p className="text-xs text-[#667781] dark:text-[#8696a0] max-w-[240px] mx-auto">
              Start a WhatsApp-style group to message family, clinics, or team members together.
            </p>
            {!isGuestOrLoggedOut && (
              <button
                type="button"
                onClick={onOpenNewGroup}
                className="px-4 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Users size={14} />
                <span>New Group</span>
              </button>
            )}
          </div>
        )}

        {!isGuestOrLoggedOut &&
          visibleAccounts.map((acc) => {
            const isSelected = selectedPeerId === acc.id;
            const peerLiveOnline = Boolean(acc.isOnline || onlineUserIds.includes(acc.id));
            const tKey = resolveThreadKeyForPeerOrRoom(acc.id, myLocalId);
            const lastMsg = getThreadLastMessage(tKey);
            const unread = isSelected ? 0 : Number(unreadCounts[tKey] || 0);
            const isPinned = pinnedIds.includes(acc.id);
            const isMuted = mutedIds.includes(acc.id);
            const draft = draftsMap[tKey];
            const isTyping = typingThreadKeys.includes(tKey);
            const sentByMe = lastMsg?.senderId === myLocalId;
            const accSubtitle = lastMsg
              ? lastMsg.content
              : [acc.role, acc.address || acc.facility].filter(Boolean).join(' · ') || 'Tap to chat';

            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => onSelectThread(acc.id, tKey)}
                className={`w-full px-3.5 py-3 text-left cursor-pointer flex items-center gap-3 border-b border-[#f0f2f5] dark:border-[#222e35]/80 transition-colors ${
                  isSelected
                    ? 'bg-[#f0f2f5] dark:bg-[#2a3942]'
                    : 'hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]'
                }`}
              >
                <div className="relative w-12 h-12 rounded-full bg-[#dfe5e7] dark:bg-[#6b7c85]/35 text-[#111b21] dark:text-[#e9edef] font-semibold text-sm flex items-center justify-center shrink-0 overflow-hidden">
                  {acc.photoURL ? (
                    <img
                      src={acc.photoURL}
                      alt={acc.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (acc.displayName || 'U').slice(0, 2).toUpperCase()
                  )}
                  {peerLiveOnline && (
                    <span
                      title="Online"
                      className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#25d366] ring-2 ring-white dark:ring-[#111b21]"
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[15.5px] font-medium text-[#111b21] dark:text-[#e9edef] truncate">
                      {acc.displayName}
                    </p>
                    <span
                      className={`text-[11px] shrink-0 tabular-nums ${
                        unread > 0
                          ? 'text-[#008069] dark:text-[#00a884] font-semibold'
                          : 'text-[#667781] dark:text-[#8696a0]'
                      }`}
                    >
                      {lastMsg ? formatWhatsAppListTime(lastMsg.createdAt) : peerLiveOnline ? 'online' : ''}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    {isTyping ? (
                      <p className="text-[13px] text-[#00a884] font-medium truncate">typing...</p>
                    ) : draft ? (
                      <p className="text-[13px] text-[#667781] dark:text-[#8696a0] truncate">
                        <span className="text-[#008069] dark:text-[#00a884] font-medium">Draft: </span>
                        {draft}
                      </p>
                    ) : (
                      <p className="text-[13px] text-[#667781] dark:text-[#8696a0] truncate flex items-center gap-1">
                        {sentByMe && lastMsg && (
                          <CheckCheck size={14} className="text-[#53bdeb] shrink-0" />
                        )}
                        <span className="truncate">{accSubtitle}</span>
                      </p>
                    )}

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isMuted && <BellOff size={13} className="text-[#8696a0]" />}
                      {isPinned && <Pin size={13} className="text-[#8696a0] rotate-45" />}
                      {unread > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#25d366] text-[#111b21] text-[11px] font-bold flex items-center justify-center tabular-nums">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}

        {sidebarFilter !== 'groups' && visibleRooms.length === 0 && (isGuestOrLoggedOut || visibleAccounts.length === 0) && (
          <div className="px-4 py-12 text-center space-y-2 text-xs text-[#667781] dark:text-[#8696a0]">
            <p className="font-medium text-[#111b21] dark:text-[#e9edef]">
              {sidebarFilter === 'unread'
                ? 'No unread chats'
                : isGuestOrLoggedOut
                ? 'Sign in to view your chats'
                : 'No matching chats'}
            </p>
            <p className="text-[11px]">
              {sidebarFilter === 'unread'
                ? 'All your conversations are up to date.'
                : 'Add contacts or start a new group chat.'}
            </p>
            {!isGuestOrLoggedOut && sidebarFilter !== 'unread' && (
              <button
                type="button"
                onClick={onOpenContacts}
                className="mt-2 px-4 py-1.5 rounded-full bg-[#00a884] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus size={13} />
                <span>Find Contacts</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Subtle WhatsApp Encryption / Offline Sync Footer */}
      <div className="px-3.5 py-2 border-t border-[#e9edef] dark:border-[#222e35] bg-[#f0f2f5] dark:bg-[#202c33] flex items-center justify-between gap-2 text-[11px] shrink-0">
        <span className="text-[#667781] dark:text-[#8696a0] flex items-center gap-1.5 truncate">
          {wsConnected ? (
            <Wifi size={12} className="text-[#00a884] shrink-0" />
          ) : (
            <WifiOff size={12} className="text-amber-500 shrink-0" />
          )}
          <span className="truncate">
            {wsConnected ? 'End-to-end encrypted' : 'Offline Store & Forward'}
          </span>
        </span>
        <button
          type="button"
          onClick={onOpenNetworkInspector}
          className="inline-flex items-center gap-1 text-[#008069] dark:text-[#00a884] font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
        >
          <Link2 size={12} />
          <span>Nearby ({connectedP2PCount})</span>
        </button>
      </div>
    </aside>
  );
};
