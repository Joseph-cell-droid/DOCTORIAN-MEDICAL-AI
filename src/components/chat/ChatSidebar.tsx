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
  MessageSquarePlus,
  Smartphone,
  ShieldCheck,
  Share2
} from 'lucide-react';
import {
  getThreadLastMessage,
  resolveThreadKeyForPeerOrRoom,
  type CommRoomSummary,
  type CommOutboxItem
} from '../../utils/offlineCommServer';
import {
  buildContactSmsInviteHref,
  formatRelativeSyncTime,
  type MatchedRegisteredContact,
  type UnmatchedContactItem
} from '../../utils/contactsDetector';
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
  syncedContactsCount?: number;
  lastContactsSyncAt?: string | null;
  matchedContactUsers?: MatchedRegisteredContact[];
  unmatchedContacts?: UnmatchedContactItem[];
  autoSyncEnabled?: boolean;
  contactsSyncBusy?: boolean;
  showSyncBanner?: boolean;
  onDismissSyncBanner?: () => void;
  onQuickSyncDeviceContacts?: () => void;
  onSendFriendRequest?: (userId: string) => void;
  onAcceptRequest?: (connId: string) => void;
  onCopyInviteMessage?: (contactName?: string) => void;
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
  syncedContactsCount = 0,
  lastContactsSyncAt = null,
  matchedContactUsers = [],
  unmatchedContacts = [],
  contactsSyncBusy = false,
  showSyncBanner = false,
  onDismissSyncBanner,
  onQuickSyncDeviceContacts,
  onSendFriendRequest,
  onAcceptRequest,
  onCopyInviteMessage,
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

  const qLower = searchQuery.toLowerCase().trim();
  const visibleMatchedContacts =
    sidebarFilter === 'contacts'
      ? matchedContactUsers.filter(
          (m) =>
            !qLower ||
            m.displayName.toLowerCase().includes(qLower) ||
            (m.contactName || '').toLowerCase().includes(qLower) ||
            (m.matchedValue || '').toLowerCase().includes(qLower)
        )
      : [];

  const visibleUnmatchedContacts =
    sidebarFilter === 'contacts'
      ? unmatchedContacts.filter(
          (c) =>
            !qLower ||
            c.name.toLowerCase().includes(qLower) ||
            c.phones.some((p) => p.toLowerCase().includes(qLower)) ||
            c.emails.some((e) => e.toLowerCase().includes(qLower))
        )
      : [];

  const matchedUserIdSet = new Set(matchedContactUsers.map((m) => m.userId || m.id));

  const filterTabs: Array<{ id: SidebarFilterMode; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: totalUnread > 0 ? `Unread ${totalUnread}` : 'Unread' },
    { id: 'groups', label: 'Groups' },
    { id: 'contacts', label: syncedContactsCount > 0 ? `Contacts ${syncedContactsCount}` : 'Contacts' },
    { id: 'nearby', label: 'Nearby' }
  ];

  const myInitials = (myDisplayName || 'Me').slice(0, 2).toUpperCase();

  return (
    <aside
      className={`w-full lg:w-[348px] xl:w-[388px] flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 min-w-0 ${
        mobileThreadOpen ? 'hidden lg:flex' : 'flex'
      }`}
    >
      {/* Top Bar */}
      <div className="h-16 px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-10 h-10 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 font-semibold text-xs flex items-center justify-center shrink-0 overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700">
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
              title={wsConnected ? 'Connected' : 'Reconnecting'}
              className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                wsConnected ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-[16px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
              Messages
            </h1>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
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
              className="h-8 px-2.5 mr-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer tabular-nums whitespace-nowrap shrink-0 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
            >
              <RefreshCw size={13} className={isSyncingOutbox ? 'animate-spin' : ''} />
              <span>{outboxItems.length}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenBroadcast}
            title="New Broadcast"
            aria-label="New Broadcast"
            className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            <Megaphone size={17} />
          </button>
          <button
            type="button"
            onClick={onOpenNewGroup}
            title="New Group"
            aria-label="New Group"
            className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
          >
            <Users size={17} />
          </button>
          <button
            type="button"
            onClick={onOpenContacts}
            title="New Chat & Sync Contacts"
            aria-label="New Chat and Sync Contacts"
            className="relative w-9 h-9 rounded-lg bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center cursor-pointer transition-colors ml-0.5"
          >
            <MessageSquarePlus size={17} />
            {summary.pendingIncoming > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums ring-2 ring-white dark:ring-slate-900">
                {summary.pendingIncoming}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Search & Segmented Filter Tabs */}
      <div className="px-3.5 py-2.5 space-y-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search chats, contacts, or groups"
            className="w-full h-9 pl-9 pr-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-[13px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500/40 transition-shadow"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-x-auto no-scrollbar">
          {filterTabs.map((tab) => {
            const active = sidebarFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors tabular-nums ${
                  active
                    ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Per-Account Auto Contact Sync Banner */}
      {!isGuestOrLoggedOut && showSyncBanner && (
        <div className="px-3.5 py-2.5 bg-teal-50/70 dark:bg-teal-950/30 border-b border-teal-200/70 dark:border-teal-900/60 flex items-start justify-between gap-2.5 shrink-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <Smartphone size={16} className="text-teal-700 dark:text-teal-400 mt-0.5 shrink-0" />
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                Sync device contacts for this account
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                {syncedContactsCount > 0
                  ? `${syncedContactsCount} synced · ${formatRelativeSyncTime(lastContactsSyncAt)}.`
                  : 'Upload your phonebook to find care contacts on Doctorian.'}
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={contactsSyncBusy}
                  onClick={onQuickSyncDeviceContacts || onOpenContacts}
                  className="px-2.5 py-1 rounded-md bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap"
                >
                  {contactsSyncBusy ? 'Syncing...' : 'Sync now'}
                </button>
                <button
                  type="button"
                  onClick={onOpenContacts}
                  className="text-[11px] font-medium text-teal-700 dark:text-teal-300 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Import file
                </button>
              </div>
            </div>
          </div>
          {onDismissSyncBanner && (
            <button
              type="button"
              onClick={onDismissSyncBanner}
              aria-label="Dismiss contact sync prompt"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* Conversations & Synced Contacts List */}
      <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-900">
        {/* Synced Contacts Header Bar when viewing Contacts tab */}
        {!isGuestOrLoggedOut && sidebarFilter === 'contacts' && (
          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 dark:text-slate-300 truncate tabular-nums">
              {syncedContactsCount} saved · {formatRelativeSyncTime(lastContactsSyncAt)}
            </span>
            <button
              type="button"
              onClick={onOpenContacts}
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Manage sync
            </button>
          </div>
        )}

        {/* Group Rooms */}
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
              className={`w-full px-3.5 py-3 text-left cursor-pointer flex items-center gap-3 border-b border-slate-100 dark:border-slate-800/80 transition-colors ${
                isSelected
                  ? 'bg-teal-50/80 dark:bg-teal-950/35'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-teal-100/80 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                <Users size={20} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {rm.name}
                  </p>
                  <span
                    className={`text-[11px] shrink-0 tabular-nums ${
                      unread > 0 ? 'text-teal-700 dark:text-teal-400 font-semibold' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {lastMsg ? formatWhatsAppListTime(lastMsg.createdAt) : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 mt-0.5">
                  {isTyping ? (
                    <p className="text-[12.5px] text-teal-600 dark:text-teal-400 font-medium truncate">typing...</p>
                  ) : draft ? (
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400 truncate">
                      <span className="text-teal-700 dark:text-teal-400 font-medium">Draft: </span>
                      {draft}
                    </p>
                  ) : (
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                      {sentByMe && lastMsg && <CheckCheck size={14} className="text-sky-500 shrink-0" />}
                      <span className="truncate">
                        {lastMsg
                          ? `${lastMsg.senderName}: ${lastMsg.content}`
                          : `${rm.memberCount || rm.members?.length || 1} members · ${rm.description || 'Group chat'}`}
                      </span>
                    </p>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isMuted && <BellOff size={12} className="text-slate-400" />}
                    {isPinned && <Pin size={12} className="text-slate-400 rotate-45" />}
                    {unread > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-teal-600 text-white text-[10.5px] font-semibold flex items-center justify-center tabular-nums">
                        {unread}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </button>
          );
        })}

        {/* Empty state for Groups tab */}
        {sidebarFilter === 'groups' && visibleRooms.length === 0 && (
          <div className="px-5 py-12 text-center space-y-2.5">
            <div className="w-11 h-11 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Users size={20} />
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">No groups yet</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[240px] mx-auto leading-relaxed">
              Create a care team, family, or community group to coordinate messages together.
            </p>
            {!isGuestOrLoggedOut && (
              <button
                type="button"
                onClick={onOpenNewGroup}
                className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
              >
                <Users size={14} />
                <span>Create Group</span>
              </button>
            )}
          </div>
        )}

        {/* Synced Matches Section inside Contacts Tab */}
        {!isGuestOrLoggedOut && sidebarFilter === 'contacts' && visibleMatchedContacts.length > 0 && (
          <div>
            <div className="px-3.5 py-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
              From Your Contacts · {visibleMatchedContacts.length}
            </div>
            {visibleMatchedContacts.map((m) => {
              const uid = m.userId || m.id;
              return (
                <div
                  key={`sc-${uid}`}
                  className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectThread(uid, resolveThreadKeyForPeerOrRoom(uid, myLocalId))}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer flex-1"
                  >
                    <div className="w-10 h-10 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-800 dark:text-teal-200 font-semibold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                      {m.photoURL ? (
                        <img src={m.photoURL} alt={m.displayName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      ) : (
                        (m.displayName || 'U').slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {m.contactName || m.displayName}
                      </p>
                      <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                        {m.role} · via {m.matchedVia}
                      </p>
                    </div>
                  </button>
                  <div className="shrink-0">
                    {m.connectionStatus === 'accepted' ? (
                      <button
                        type="button"
                        onClick={() => onSelectThread(uid, resolveThreadKeyForPeerOrRoom(uid, myLocalId))}
                        className="px-3 py-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-medium cursor-pointer"
                      >
                        Chat
                      </button>
                    ) : m.connectionStatus === 'pending_incoming' && m.connectionId && onAcceptRequest ? (
                      <button
                        type="button"
                        onClick={() => onAcceptRequest(m.connectionId!)}
                        className="px-3 py-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-medium cursor-pointer"
                      >
                        Accept
                      </button>
                    ) : m.connectionStatus === 'pending_outgoing' || m.connectionStatus === 'pending' ? (
                      <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">Pending</span>
                    ) : onSendFriendRequest ? (
                      <button
                        type="button"
                        onClick={() => onSendFriendRequest(uid)}
                        className="px-3 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-medium cursor-pointer"
                      >
                        Add
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Direct Accounts */}
        {!isGuestOrLoggedOut &&
          visibleAccounts
            .filter((acc) => !(sidebarFilter === 'contacts' && matchedUserIdSet.has(acc.id)))
            .map((acc) => {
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
                : [acc.role, acc.address || acc.facility].filter(Boolean).join(' · ') || 'Start a conversation';

              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onSelectThread(acc.id, tKey)}
                  className={`w-full px-3.5 py-3 text-left cursor-pointer flex items-center gap-3 border-b border-slate-100 dark:border-slate-800/80 transition-colors ${
                    isSelected
                      ? 'bg-teal-50/80 dark:bg-teal-950/35'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="relative w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center justify-center shrink-0 overflow-hidden">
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
                        className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {acc.displayName}
                      </p>
                      <span
                        className={`text-[11px] shrink-0 tabular-nums ${
                          unread > 0 ? 'text-teal-700 dark:text-teal-400 font-semibold' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {lastMsg ? formatWhatsAppListTime(lastMsg.createdAt) : peerLiveOnline ? 'Online' : ''}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      {isTyping ? (
                        <p className="text-[12.5px] text-teal-600 dark:text-teal-400 font-medium truncate">typing...</p>
                      ) : draft ? (
                        <p className="text-[12.5px] text-slate-500 dark:text-slate-400 truncate">
                          <span className="text-teal-700 dark:text-teal-400 font-medium">Draft: </span>
                          {draft}
                        </p>
                      ) : (
                        <p className="text-[12.5px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                          {sentByMe && lastMsg && <CheckCheck size={14} className="text-sky-500 shrink-0" />}
                          <span className="truncate">{accSubtitle}</span>
                        </p>
                      )}

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isMuted && <BellOff size={12} className="text-slate-400" />}
                        {isPinned && <Pin size={12} className="text-slate-400 rotate-45" />}
                        {unread > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-teal-600 text-white text-[10.5px] font-semibold flex items-center justify-center tabular-nums">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}

        {/* Invite Unmatched Device Contacts inside Contacts Tab */}
        {!isGuestOrLoggedOut && sidebarFilter === 'contacts' && visibleUnmatchedContacts.length > 0 && (
          <div>
            <div className="px-3.5 py-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800">
              Invite to Doctorian · {visibleUnmatchedContacts.length}
            </div>
            {visibleUnmatchedContacts.slice(0, 40).map((c, idx) => {
              const primaryPhone = c.phones[0] || '';
              const primaryEmail = c.emails[0] || '';
              return (
                <div
                  key={c.id || `unm-${idx}-${c.name}`}
                  className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold text-xs flex items-center justify-center shrink-0">
                      {(c.name || '?').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-slate-900 dark:text-slate-100 truncate">{c.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {primaryPhone || primaryEmail}
                      </p>
                    </div>
                  </div>
                  {primaryPhone ? (
                    <a
                      href={buildContactSmsInviteHref(primaryPhone, c.name, myDisplayName)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300 whitespace-nowrap shrink-0"
                    >
                      Invite
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onCopyInviteMessage?.(c.name)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Share2 size={11} />
                      <span>Invite</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Empty State */}
        {sidebarFilter !== 'groups' &&
          visibleRooms.length === 0 &&
          visibleMatchedContacts.length === 0 &&
          visibleUnmatchedContacts.length === 0 &&
          (isGuestOrLoggedOut || visibleAccounts.length === 0) && (
            <div className="px-5 py-12 text-center space-y-2.5 text-xs text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                {sidebarFilter === 'unread'
                  ? 'All caught up'
                  : isGuestOrLoggedOut
                  ? 'Sign in to view your messages'
                  : 'No matching conversations'}
              </p>
              <p className="text-xs leading-relaxed">
                {sidebarFilter === 'unread'
                  ? 'No unread messages in your inbox.'
                  : 'Sync your device contacts or start a new group chat.'}
              </p>
              {!isGuestOrLoggedOut && sidebarFilter !== 'unread' && (
                <button
                  type="button"
                  onClick={onOpenContacts}
                  className="mt-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus size={14} />
                  <span>Sync Contacts</span>
                </button>
              )}
            </div>
          )}
      </div>

      {/* Footer Status & Offline Mesh Link */}
      <div className="px-3.5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center justify-between gap-2 text-[11px] shrink-0">
        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
          {wsConnected ? (
            <ShieldCheck size={13} className="text-teal-600 dark:text-teal-400 shrink-0" />
          ) : (
            <WifiOff size={13} className="text-amber-500 shrink-0" />
          )}
          <span className="truncate flex items-center gap-1">
            {wsConnected ? (
              <>
                <Wifi size={11} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Private &amp; encrypted</span>
              </>
            ) : (
              'Offline queue active'
            )}
          </span>
        </span>
        <button
          type="button"
          onClick={onOpenNetworkInspector}
          className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium hover:underline cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
        >
          <Link2 size={12} />
          <span>Nearby · {connectedP2PCount}</span>
        </button>
      </div>
    </aside>
  );
};
