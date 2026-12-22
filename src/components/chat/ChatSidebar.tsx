import React from 'react';
import {
  Search,
  RefreshCw,
  Megaphone,
  UserPlus,
  Plus,
  Users,
  Pin,
  BellOff,
  X,
  Wifi,
  WifiOff,
  Link2
} from 'lucide-react';
import {
  getThreadLastMessage,
  resolveThreadKeyForPeerOrRoom,
  type CommRoomSummary,
  type CommOutboxItem
} from '../../utils/offlineCommServer';
import type { SidebarFilterMode } from './chatTypes';

interface ChatSidebarProps {
  mobileThreadOpen: boolean;
  isGuestOrLoggedOut: boolean;
  myLocalId: string;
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
  myAddress,
  myInterests,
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
    { id: 'contacts', label: 'Direct' },
    { id: 'nearby', label: 'Nearby' }
  ];

  return (
    <aside
      className={`w-full lg:w-[320px] xl:w-[348px] flex flex-col border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1629] shrink-0 min-w-0 ${
        mobileThreadOpen ? 'hidden lg:flex' : 'flex'
      }`}
    >
      {/* Top Workspace Header */}
      <div className="h-16 px-4 border-b border-slate-200/90 dark:border-slate-800/90 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h1 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
            Messages
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {myAddress
              ? `${myAddress}${myInterests.length > 0 ? ` · ${myInterests[0]}` : ''}`
              : `${summary.connectedCount} connected · ${filteredRooms.length} group(s)`}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {outboxItems.length > 0 && (
            <button
              type="button"
              disabled={isSyncingOutbox}
              onClick={onSyncOutbox}
              title="Sync pending queued messages"
              className="h-8 px-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer tabular-nums whitespace-nowrap shrink-0"
            >
              <RefreshCw size={13} className={isSyncingOutbox ? 'animate-spin' : ''} />
              <span>{outboxItems.length}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBroadcast}
            title="Targeted Broadcast by Address & Interest"
            className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            <Megaphone size={16} />
          </button>
          <button
            type="button"
            onClick={onOpenContacts}
            title="Contacts & Requests"
            className="relative w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            <UserPlus size={16} />
            {summary.pendingIncoming > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {summary.pendingIncoming}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenNewGroup}
            title="Create New Group"
            className="w-8 h-8 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <Plus size={17} />
          </button>
        </div>
      </div>

      {/* Search & Single-Line Filter Bar */}
      <div className="px-3 py-2.5 space-y-2 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search people, groups, or district..."
            className="w-full h-9 pl-8 pr-8 rounded-lg bg-slate-100 dark:bg-[#162036] border border-transparent focus:border-[#2563EB]/50 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#162036] overflow-x-auto no-scrollbar">
          {filterTabs.map((tab) => {
            const active = sidebarFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`flex-1 px-2 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#2563EB] text-[#2563EB] dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Thread List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
        {visibleRooms.map((rm) => {
          const isSelected = selectedPeerId === rm.id;
          const tKey = resolveThreadKeyForPeerOrRoom(rm.id, myLocalId);
          const lastMsg = getThreadLastMessage(tKey);
          const unread = isSelected ? 0 : Number(unreadCounts[tKey] || 0);
          const isPinned = pinnedIds.includes(rm.id);
          const isMuted = mutedIds.includes(rm.id);
          const draft = draftsMap[tKey];

          return (
            <button
              key={rm.id}
              type="button"
              onClick={() => onSelectThread(rm.id, tKey)}
              className={`w-full px-3.5 py-3 text-left cursor-pointer flex items-center gap-3 transition-colors ${
                isSelected
                  ? 'bg-[#EFF6FF] dark:bg-[#2563EB]/15'
                  : 'hover:bg-slate-50 dark:hover:bg-[#162036]/70'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-100 dark:bg-[#162036] text-[#2563EB] dark:text-blue-400 border border-slate-200/70 dark:border-slate-700/70'
                }`}
              >
                <Users size={18} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-[13.5px] font-semibold truncate ${
                      isSelected ? 'text-[#1D4ED8] dark:text-white' : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {rm.name}
                  </p>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                    {lastMsg
                      ? new Date(lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 mt-0.5">
                  {draft ? (
                    <p className="text-xs text-[#2563EB] dark:text-blue-400 truncate">
                      <span className="font-semibold">Draft:</span> {draft}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {lastMsg
                        ? `${lastMsg.senderName}: ${lastMsg.content}`
                        : `${rm.memberCount || rm.members?.length || 1} member(s) · ${rm.description || 'Private group'}`}
                    </p>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isMuted && <BellOff size={12} className="text-slate-400" />}
                    {isPinned && <Pin size={12} className="text-slate-400" />}
                    {unread > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1.5 rounded-md bg-[#2563EB] text-white text-[10.5px] font-bold flex items-center justify-center tabular-nums">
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
          <div className="px-4 py-10 text-center space-y-2.5">
            <div className="w-10 h-10 mx-auto rounded-xl bg-slate-100 dark:bg-[#162036] text-slate-500 dark:text-slate-300 flex items-center justify-center">
              <Users size={18} />
            </div>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">No groups yet</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[230px] mx-auto">
              Create a private care group and add registered contacts or colleagues.
            </p>
            {!isGuestOrLoggedOut && (
              <button
                type="button"
                onClick={onOpenNewGroup}
                className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>Create Group</span>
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
            const accSubtitle = lastMsg
              ? lastMsg.content
              : [acc.address || acc.facility, Array.isArray(acc.interests) && acc.interests[0], acc.role]
                  .filter(Boolean)
                  .join(' · ');

            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => onSelectThread(acc.id, tKey)}
                className={`w-full px-3.5 py-3 text-left cursor-pointer flex items-center gap-3 transition-colors ${
                  isSelected
                    ? 'bg-[#EFF6FF] dark:bg-[#2563EB]/15'
                    : 'hover:bg-slate-50 dark:hover:bg-[#162036]/70'
                }`}
              >
                <div className="relative w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#162036] border border-slate-200/70 dark:border-slate-700/70 text-slate-700 dark:text-slate-100 font-semibold text-xs flex items-center justify-center shrink-0 overflow-hidden">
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
                      className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0F1629]"
                    />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-[13.5px] font-semibold truncate ${
                        isSelected ? 'text-[#1D4ED8] dark:text-white' : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {acc.displayName}
                    </p>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                      {lastMsg
                        ? new Date(lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : peerLiveOnline
                        ? 'Online'
                        : ''}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    {draft ? (
                      <p className="text-xs text-[#2563EB] dark:text-blue-400 truncate">
                        <span className="font-semibold">Draft:</span> {draft}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{accSubtitle}</p>
                    )}

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isMuted && <BellOff size={12} className="text-slate-400" />}
                      {isPinned && <Pin size={12} className="text-slate-400" />}
                      {unread > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1.5 rounded-md bg-[#2563EB] text-white text-[10.5px] font-bold flex items-center justify-center tabular-nums">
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
          <div className="px-4 py-12 text-center space-y-2 text-xs text-slate-500 dark:text-slate-400">
            <p className="font-medium text-slate-700 dark:text-slate-300">
              {sidebarFilter === 'unread'
                ? 'All caught up'
                : isGuestOrLoggedOut
                ? 'Sign in to view chats'
                : 'No matching chats'}
            </p>
            <p className="text-[11px]">
              {sidebarFilter === 'unread'
                ? 'No unread messages waiting right now.'
                : 'Detect contacts or create a group to start messaging.'}
            </p>
          </div>
        )}
      </div>

      {/* Compact Connection & LAN P2P Footer Strip */}
      <div className="px-3.5 py-2.5 border-t border-slate-200/80 dark:border-slate-800/90 bg-slate-50/70 dark:bg-[#0B1120] flex items-center justify-between gap-2 text-[11px] shrink-0">
        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
          {wsConnected ? (
            <Wifi size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <WifiOff size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
          )}
          <span className="truncate">
            {wsConnected ? 'Live Mesh Connected' : 'Offline Store & Forward'}
          </span>
        </span>
        <button
          type="button"
          onClick={onOpenNetworkInspector}
          className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
        >
          <Link2 size={12} />
          <span>P2P ({connectedP2PCount})</span>
        </button>
      </div>
    </aside>
  );
};
