import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  MessageSquare,
  Lock,
  Search,
  X,
  MapPin,
  Sparkles,
  Pin,
  UserPlus,
  Plus,
  PanelRight
} from 'lucide-react';
import { getAppLanguage, normalizeLanguageCode } from '../utils/translations';
import {
  getSpeechLocaleForLanguage,
  isWebSpeechRecognitionAvailable,
  startAudioClipRecorder,
  translateClinicalSpeechText,
  type RecorderSessionHandle
} from '../utils/voiceTranslator';
import { api, User, NetworkMessage } from '../api';
import { connectGoogleContacts, getGoogleContactsAccessToken } from '../firebase';
import {
  isDeviceContactPickerSupported,
  pickDeviceContacts,
  parseVcardContacts,
  parseCsvContacts,
  fetchGoogleContactsWithToken,
  tryAutoSyncNativeDeviceContacts,
  isNativeContactsBridgeAvailable,
  getContactAutoSyncPreference,
  setContactAutoSyncPreference,
  isContactSyncBannerDismissed,
  dismissContactSyncBanner,
  buildContactInviteMessage,
  type DetectedContact,
  type MatchedRegisteredContact,
  type UnmatchedContactItem
} from '../utils/contactsDetector';
import { triggerDoctorMentorCallAlarm } from '../utils/doctorMentorAlarmEngine';
import { useArduinoContext } from '../ArduinoContext';
import {
  reconnectNeuralMeshClient,
  getLiveOnlineUserIds,
  getNeuralConnectionState,
  sendChatTyping,
  sendChatReadReceipt
} from '../utils/neuralClient';
import {
  getCommOutbox,
  getOfflineP2PPeers,
  createOfflinePeerOffer,
  acceptOfflinePeerOfferAndCreateAnswer,
  completeOfflinePeerAnswer,
  disconnectOfflinePeer,
  loadCachedRoomList,
  removeRoomFromLocalCache,
  resolveThreadKeyForPeerOrRoom,
  getThreadUnreadCounts,
  markThreadAsRead,
  getPinnedThreadIds,
  togglePinThread,
  sendP2PTypingIndicator,
  type AudienceRoutingMode,
  type CommRoomSummary,
  type CommOutboxItem
} from '../utils/offlineCommServer';
import { loadMultiAccountPrescriptions } from '../utils/prescriptionOfflineEngine';
import {
  loadMessageReactions,
  toggleMessageReaction,
  loadPinnedThreadMessages,
  togglePinnedThreadMessage,
  loadStarredMessageIds,
  toggleStarredMessageId,
  loadPollVotes,
  castPollVote,
  encodePollMessage,
  computeSmartReplyChips,
  buildLocalThreadSummary,
  formatConditionVitalsSnapshot,
  type PinnedMessageEntry
} from '../utils/groupChatSmartFeatures';
import {
  COMMON_HEALTH_INTERESTS,
  loadAllChatDrafts,
  saveChatDraft,
  loadMutedThreadIds,
  toggleMutedThreadId,
  loadHiddenMessageIds,
  hideMessageLocally,
  prepareChatFileAttachment,
  type ChatFileAttachment,
  type SidebarFilterMode,
  type OverlaySheet,
  type InspectorTab
} from './chat/chatTypes';
import { ChatSidebar } from './chat/ChatSidebar';
import { ChatThreadHeader } from './chat/ChatThreadHeader';
import { ChatMessageList } from './chat/ChatMessageList';
import { ChatComposer } from './chat/ChatComposer';
import { ChatDetailsDrawer } from './chat/ChatDetailsDrawer';
import { ChatModals } from './chat/ChatModals';
import { WhatsAppChatCallModal } from './chat/WhatsAppChatCallModal';

interface AppServerNetworkProps {
  currentUser: User | null;
  onUpdateUser?: (user: User) => void;
  onNavigate?: (view: string, opts?: { billingTab?: 'protocols' | 'storage' | 'sms' | 'ledger' }) => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AppServerNetwork: React.FC<AppServerNetworkProps> = ({
  currentUser,
  onUpdateUser,
  onNavigate,
  onShowToast
}) => {
  const [overlaySheet, setOverlaySheet] = useState<OverlaySheet>('none');
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('overview');
  const [accounts, setAccounts] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    totalAccounts: 0,
    connectedCount: 0,
    pendingIncoming: 0,
    blockedCount: 0
  });
  const [smsStats, setSmsStats] = useState<{ mySmsCredits: number }>({
    mySmsCredits: currentUser?.smsCredits ?? 25
  });

  const [selectedPeerId, setSelectedPeerId] = useState<string>('');
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarFilter, setSidebarFilter] = useState<SidebarFilterMode>('all');
  const [contactsSearch, setContactsSearch] = useState('');

  // Conversation + Delivery State
  const [messages, setMessages] = useState<NetworkMessage[]>([]);
  const [threadBlockedInfo, setThreadBlockedInfo] = useState<{
    blocked: boolean;
    status?: string;
    reason?: string | null;
  }>({ blocked: false });
  const [messageText, setMessageText] = useState('');
  const [messageSubject, setMessageSubject] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<ChatFileAttachment | null>(null);
  const [imagePreview, setImagePreview] = useState<ChatFileAttachment | null>(null);
  const [deliveryChannel, setDeliveryChannel] = useState<'mesh_only' | 'mesh_and_sms' | 'sms_only'>('mesh_only');
  const [messagePriority, setMessagePriority] = useState<'normal' | 'urgent' | 'stat_emergency'>('normal');
  const [isSending, setIsSending] = useState(false);

  // Per-thread local state (drafts, muted threads, hidden messages, TTS)
  const [draftsMap, setDraftsMap] = useState<Record<string, string>>(() => loadAllChatDrafts());
  const [mutedIds, setMutedIds] = useState<string[]>(() => loadMutedThreadIds());
  const [hiddenMessageIds, setHiddenMessageIds] = useState<string[]>(() => loadHiddenMessageIds());
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  // Address & Sender Interest Targeting State
  const [audienceBarOpen, setAudienceBarOpen] = useState(false);
  const [audienceMode, setAudienceMode] = useState<AudienceRoutingMode>('channel_all');
  const [targetAddress, setTargetAddress] = useState<string>(() => currentUser?.address || currentUser?.facility || '');
  const [targetInterests, setTargetInterests] = useState<string[]>(() =>
    Array.isArray(currentUser?.interests) && currentUser.interests.length > 0
      ? currentUser.interests
      : currentUser?.specialty
      ? [currentUser.specialty]
      : ['General Medicine']
  );
  const [customInterestInput, setCustomInterestInput] = useState('');
  const [audiencePreview, setAudiencePreview] = useState<{
    matchedCount: number;
    recipients: Array<{ id: string; displayName: string; role: string; address: string; interests: string[]; isOnline: boolean }>;
  }>({ matchedCount: 0, recipients: [] });

  // Targeted Community Broadcast Modal State
  const [broadcastAudienceMode, setBroadcastAudienceMode] = useState<AudienceRoutingMode>('address_and_interest');
  const [broadcastAddress, setBroadcastAddress] = useState<string>(() => currentUser?.address || currentUser?.facility || '');
  const [broadcastInterests, setBroadcastInterests] = useState<string[]>(() =>
    Array.isArray(currentUser?.interests) && currentUser.interests.length > 0
      ? currentUser.interests
      : ['General Medicine']
  );
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastAlsoSms, setBroadcastAlsoSms] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastPreviewCount, setBroadcastPreviewCount] = useState(0);

  // Create Group Modal State
  const [isNewGroupOpen, setIsNewGroupOpen] = useState(false);
  const [newGroupForm, setNewGroupForm] = useState<{
    name: string;
    description: string;
    category: string;
    defaultAddress: string;
    defaultInterests: string[];
  }>({
    name: '',
    description: '',
    category: 'Community Care',
    defaultAddress: currentUser?.address || currentUser?.facility || '',
    defaultInterests:
      Array.isArray(currentUser?.interests) && currentUser.interests.length > 0
        ? currentUser.interests
        : ['General Medicine']
  });
  const [newGroupMemberIds, setNewGroupMemberIds] = useState<string[]>([]);
  const [newGroupMemberSearch, setNewGroupMemberSearch] = useState('');
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [addMemberUserId, setAddMemberUserId] = useState('');
  const [memberActionBusyId, setMemberActionBusyId] = useState<string | null>(null);

  // Device & Gmail Contacts Detection State (strictly scoped per logged-in account)
  const [detectedContactsLoading, setDetectedContactsLoading] = useState<'device' | 'vcf' | 'csv' | 'gmail' | 'manual' | null>(null);
  const [matchedContactUsers, setMatchedContactUsers] = useState<MatchedRegisteredContact[]>([]);
  const [unmatchedContacts, setUnmatchedContacts] = useState<UnmatchedContactItem[]>([]);
  const [syncedContactsTotal, setSyncedContactsTotal] = useState<number>(0);
  const [lastContactsSyncAt, setLastContactsSyncAt] = useState<string | null>(null);
  const [autoSyncContactsEnabled, setAutoSyncContactsEnabled] = useState<boolean>(() =>
    getContactAutoSyncPreference(currentUser?.id || '')
  );
  const [syncBannerDismissed, setSyncBannerDismissed] = useState<boolean>(() =>
    isContactSyncBannerDismissed(currentUser?.id || '')
  );
  const [contactsNotice, setContactsNotice] = useState<string | null>(null);
  const [gmailContactsConnected, setGmailContactsConnected] = useState<boolean>(() => Boolean(getGoogleContactsAccessToken()));
  const autoSyncedForAccountRef = useRef<string>('');

  // Friend Request Note & Loading
  const [requestNoteMap, setRequestNoteMap] = useState<Record<string, string>>({});
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Patient Dossier Preview Modal
  const [dossierModal, setDossierModal] = useState<{
    open: boolean;
    loading: boolean;
    restrictedError?: string;
    data?: any;
  }>({ open: false, loading: false });

  const { vitals: liveVitals, connection: sensorConnection } = useArduinoContext();
  const [rooms, setRooms] = useState<CommRoomSummary[]>(() => loadCachedRoomList());
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>(() => getLiveOnlineUserIds());
  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(
    typeof navigator !== 'undefined'
      ? navigator.onLine && localStorage.getItem('medical_forced_offline') !== 'true'
      : true
  );
  const [wsConnected, setWsConnected] = useState<boolean>(() => getNeuralConnectionState().connected);
  const [wsLatencyMs, setWsLatencyMs] = useState<number | null>(() => getNeuralConnectionState().latencyMs);
  const [outboxItems, setOutboxItems] = useState<CommOutboxItem[]>(() => getCommOutbox());
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>(() => getThreadUnreadCounts());
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => getPinnedThreadIds());
  const [isSyncingOutbox, setIsSyncingOutbox] = useState(false);

  // Interactive Thread Controls
  const [replyingTo, setReplyingTo] = useState<{ id: string; senderName: string; content: string } | null>(null);
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState('');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [activeMessageActionsId, setActiveMessageActionsId] = useState<string | null>(null);
  const [typingBanner, setTypingBanner] = useState<{
    senderId?: string;
    senderName: string;
    channel: string;
    targetUserId?: string | null;
    ts: number;
  } | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

  // Dedicated WhatsApp Chat Voice / Video Call Modal State
  const [chatCallSession, setChatCallSession] = useState<{
    open: boolean;
    mode: 'voice' | 'video';
    roomId: string;
    peerId?: string;
    peerName: string;
    peerSubtitle?: string;
    peerAvatar?: string;
    isGroup?: boolean;
    isIncomingAccept?: boolean;
  } | null>(null);

  // Reactions, Pinned Message, Starred Filter, Polls, Dictation
  const [reactionsMap, setReactionsMap] = useState<Record<string, Record<string, string[]>>>(() => loadMessageReactions());
  const [pinnedMsgMap, setPinnedMsgMap] = useState<Record<string, PinnedMessageEntry>>(() => loadPinnedThreadMessages());
  const [starredIds, setStarredIds] = useState<string[]>(() => loadStarredMessageIds());
  const [pollVotesMap, setPollVotesMap] = useState<Record<string, Record<string, number>>>(() => loadPollVotes());
  const [starredOnlyFilter, setStarredOnlyFilter] = useState(false);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<string | null>(null);
  const [showPollComposer, setShowPollComposer] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['Yes — Ready', 'Needs Review', 'Follow-up Required']);
  const [isDictating, setIsDictating] = useState(false);
  const [isClipTranscribing, setIsClipTranscribing] = useState(false);
  const [chatVoiceTargetLang, setChatVoiceTargetLang] = useState<string>(() => normalizeLanguageCode(getAppLanguage()));
  const [autoTranslateVoiceInput, setAutoTranslateVoiceInput] = useState<boolean>(true);
  const [translatedMessagesMap, setTranslatedMessagesMap] = useState<
    Record<string, { translatedText: string; targetLanguage: string; preservedTerms: string[] }>
  >({});
  const [translatingMessageId, setTranslatingMessageId] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const voiceClipRecorderRef = useRef<RecorderSessionHandle | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {}
      voiceClipRecorderRef.current?.cancel();
      voiceClipRecorderRef.current = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
    };
  }, []);

  // Registered patient conditions & quick onboarding bar
  const [myConditions, setMyConditions] = useState<string[]>(() =>
    currentUser?.conditions
      ? String(currentUser.conditions)
          .split(/[,;|]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : []
  );
  const [setupAddress, setSetupAddress] = useState<string>(() => currentUser?.address || currentUser?.facility || '');
  const [setupMentorName, setSetupMentorName] = useState<string>(() => currentUser?.mentorName || '');
  const [setupMentorPhone, setSetupMentorPhone] = useState<string>(() => currentUser?.mentorPhone || '');
  const [isSavingSetup, setIsSavingSetup] = useState(false);
  const [setupDismissed, setSetupDismissed] = useState(false);
  const [threadSummaryText, setThreadSummaryText] = useState<string | null>(null);
  const [isSummarizingThread, setIsSummarizingThread] = useState(false);
  const prevUserIdRef = useRef<string | null>(currentUser?.id || null);

  // Zero-Internet Direct LAN P2P WebRTC state
  const [p2pPeers, setP2pPeers] = useState<Array<{ id: string; label: string; state: string; connectedAt?: string }>>(() =>
    getOfflineP2PPeers()
  );
  const [p2pHostPeerId, setP2pHostPeerId] = useState<string | null>(null);
  const [p2pOfferCode, setP2pOfferCode] = useState('');
  const [p2pRemoteOfferInput, setP2pRemoteOfferInput] = useState('');
  const [p2pAnswerCode, setP2pAnswerCode] = useState('');
  const [p2pRemoteAnswerInput, setP2pRemoteAnswerInput] = useState('');
  const [p2pBusy, setP2pBusy] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isGuestOrLoggedOut = !currentUser || currentUser.role === 'guest';
  const myLocalId = currentUser?.id || 'local-node';

  const myAddress = (currentUser?.address || currentUser?.facility || '').trim();
  const myInterests = useMemo(() => {
    if (Array.isArray(currentUser?.interests) && currentUser.interests.length > 0) {
      return currentUser.interests;
    }
    return currentUser?.specialty ? [currentUser.specialty] : [];
  }, [currentUser?.interests, currentUser?.specialty]);

  useEffect(() => {
    const nextId = currentUser?.id || null;
    const prevId = prevUserIdRef.current;
    if (nextId !== prevId) {
      prevUserIdRef.current = nextId;
      setSelectedPeerId('');
      setRooms(loadCachedRoomList());
      setMessages([]);
      setMessageText('');
      setMessageSubject('');
      setPendingAttachment(null);
      setReplyingTo(null);
      setThreadSearchQuery('');
      setThreadSummaryText(null);
      setTranslatedMessagesMap({});
      setMatchedContactUsers([]);
      setUnmatchedContacts([]);
      setContactsNotice(null);
      setNewGroupMemberIds([]);
      setNewGroupMemberSearch('');
      setGmailContactsConnected(Boolean(getGoogleContactsAccessToken()));
      setSetupDismissed(false);
      setMobileThreadOpen(false);
      setInspectorOpen(false);
      setTargetAddress(currentUser?.address || currentUser?.facility || '');
      setBroadcastAddress(currentUser?.address || currentUser?.facility || '');
      setTargetInterests(
        Array.isArray(currentUser?.interests) && currentUser.interests.length > 0
          ? currentUser.interests
          : currentUser?.specialty
          ? [currentUser.specialty]
          : ['General Medicine']
      );
      setBroadcastInterests(
        Array.isArray(currentUser?.interests) && currentUser.interests.length > 0
          ? currentUser.interests
          : ['General Medicine']
      );
    } else {
      if (currentUser?.address || currentUser?.facility) {
        setTargetAddress((prev) => prev || currentUser.address || currentUser.facility || '');
        setBroadcastAddress((prev) => prev || currentUser.address || currentUser.facility || '');
      }
      if (Array.isArray(currentUser?.interests) && currentUser.interests.length > 0) {
        setTargetInterests(currentUser.interests);
        setBroadcastInterests(currentUser.interests);
      }
    }

    setSetupAddress(currentUser?.address || currentUser?.facility || '');
    setSetupMentorName(currentUser?.mentorName || '');
    setSetupMentorPhone(currentUser?.mentorPhone || '');

    if (currentUser && currentUser.role !== 'guest') {
      api.patientMemory
        .getMe()
        .then((res) => {
          const pm = res?.patientMemory;
          if (!pm) return;
          let parsedConds: string[] = [];
          if (pm.chronic_conditions) {
            try {
              const p = JSON.parse(pm.chronic_conditions);
              if (Array.isArray(p)) parsedConds = p.map(String).filter(Boolean);
            } catch {
              parsedConds = String(pm.chronic_conditions)
                .split(/[,;|]+/)
                .map((s) => s.trim())
                .filter(Boolean);
            }
          }
          if (parsedConds.length > 0) setMyConditions(parsedConds);
          if (pm.mentor_name) setSetupMentorName((prev) => prev || pm.mentor_name);
          if (pm.mentor_phone) setSetupMentorPhone((prev) => prev || pm.mentor_phone);
          if (pm.district) setSetupAddress((prev) => prev || pm.district);
        })
        .catch(() => {});
    } else {
      setMyConditions([]);
    }
  }, [
    currentUser?.id,
    currentUser?.address,
    currentUser?.facility,
    currentUser?.interests,
    currentUser?.specialty,
    currentUser?.mentorName,
    currentUser?.mentorPhone,
    currentUser?.conditions,
    currentUser?.role
  ]);

  const refreshOfflineTelemetry = useCallback(() => {
    const netOk =
      typeof navigator !== 'undefined' &&
      navigator.onLine &&
      localStorage.getItem('medical_forced_offline') !== 'true';
    setIsNetworkOnline(netOk);
    setOutboxItems(getCommOutbox());
    setUnreadCounts(getThreadUnreadCounts());
    setPinnedIds(getPinnedThreadIds());
    setP2pPeers(getOfflineP2PPeers());
    setRooms(loadCachedRoomList());
  }, []);

  const loadDirectoryAndAnalytics = useCallback(async () => {
    if (isGuestOrLoggedOut) {
      setRooms([]);
      setAccounts([]);
      return;
    }
    setRooms(loadCachedRoomList());
    try {
      const [dirRes, roomsRes, analyticsRes] = await Promise.all([
        api.connections.getDirectory(),
        api.comm.getRooms(),
        api.sms.getAnalytics().catch(() => null)
      ]);

      const nextAccounts = dirRes.accounts || [];
      setAccounts(nextAccounts);
      if (dirRes.summary) {
        const s: any = dirRes.summary;
        setSummary({
          totalAccounts: s.totalAccounts ?? s.totalRegistered ?? nextAccounts.length,
          connectedCount: s.connectedCount ?? s.accepted ?? 0,
          pendingIncoming: s.pendingIncoming ?? 0,
          blockedCount: s.blockedCount ?? s.blocked ?? 0
        });
      }
      const nextRooms = Array.isArray(roomsRes?.rooms) ? roomsRes.rooms : [];
      setRooms(nextRooms);

      if (analyticsRes && typeof analyticsRes.mySmsCredits === 'number') {
        setSmsStats({ mySmsCredits: analyticsRes.mySmsCredits });
        if (currentUser && onUpdateUser && analyticsRes.mySmsCredits !== currentUser.smsCredits) {
          onUpdateUser({ ...currentUser, smsCredits: analyticsRes.mySmsCredits });
        }
      }
      if (selectedPeerId.startsWith('room:')) {
        const stillMember = nextRooms.some((r) => r.id === selectedPeerId);
        if (!stillMember) {
          setSelectedPeerId('');
          setMessages([]);
        }
      }
    } catch {
      // Preserve cached offline directory/rooms
    }
  }, [isGuestOrLoggedOut, selectedPeerId, currentUser, onUpdateUser]);

  const handleManualSyncOutbox = useCallback(async () => {
    if (!isNetworkOnline) {
      onShowToast?.(
        `Offline mode: ${getCommOutbox().length} message(s) remain queued safely and will sync on reconnect.`,
        'info'
      );
      return;
    }
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to sync queued messages.', 'info');
      return;
    }
    setIsSyncingOutbox(true);
    try {
      const res = await api.comm.syncOutbox();
      refreshOfflineTelemetry();
      if (res.synced > 0) {
        onShowToast?.(`Synced ${res.synced} queued message(s).`, 'success');
      } else if (res.rejected > 0) {
        onShowToast?.(`${res.rejected} message(s) rejected by connection/safety policy.`, 'error');
      } else {
        onShowToast?.('All chats are synced.', 'info');
      }
      await loadDirectoryAndAnalytics();
    } finally {
      setIsSyncingOutbox(false);
    }
  }, [isNetworkOnline, isGuestOrLoggedOut, onShowToast, refreshOfflineTelemetry, loadDirectoryAndAnalytics]);

  const loadMessages = useCallback(async () => {
    if (!selectedPeerId) return;
    const isRoom = selectedPeerId.startsWith('room:');
    if (isGuestOrLoggedOut && !isRoom) return;
    try {
      const res = isRoom
        ? await api.network.getMessages({ channel: selectedPeerId.slice(5) })
        : await api.network.getMessages({ peerId: selectedPeerId });
      setMessages(res.messages || []);
      setThreadBlockedInfo({
        blocked: Boolean(res.blocked),
        status: res.connectionStatus,
        reason: res.blockReason
      });
    } catch {
      // Preserve cached messages
    }
  }, [isGuestOrLoggedOut, selectedPeerId]);

  useEffect(() => {
    void loadDirectoryAndAnalytics();
    refreshOfflineTelemetry();
  }, [loadDirectoryAndAnalytics, refreshOfflineTelemetry]);

  useEffect(() => {
    if (isGuestOrLoggedOut || audienceMode === 'channel_all') {
      setAudiencePreview({ matchedCount: 0, recipients: [] });
      return;
    }
    const timer = window.setTimeout(async () => {
      const res = await api.network.previewAudience({
        audienceMode,
        targetAddress,
        targetInterests
      });
      setAudiencePreview(res);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [isGuestOrLoggedOut, audienceMode, targetAddress, targetInterests]);

  useEffect(() => {
    if (isGuestOrLoggedOut || overlaySheet !== 'targeted_broadcast') return;
    const timer = window.setTimeout(async () => {
      const res = await api.network.previewAudience({
        audienceMode: broadcastAudienceMode,
        targetAddress: broadcastAddress,
        targetInterests: broadcastInterests
      });
      setBroadcastPreviewCount(res.matchedCount);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [isGuestOrLoggedOut, overlaySheet, broadcastAudienceMode, broadcastAddress, broadcastInterests]);

  useEffect(() => {
    const onPresence = (ev: any) => {
      if (Array.isArray(ev?.detail)) setOnlineUserIds(ev.detail);
    };
    const onWsStatus = (ev: any) => {
      setWsConnected(Boolean(ev?.detail?.connected));
      setWsLatencyMs(typeof ev?.detail?.latencyMs === 'number' ? ev.detail.latencyMs : null);
    };
    const onCommActivity = () => {
      if (selectedPeerId) {
        markThreadAsRead(resolveThreadKeyForPeerOrRoom(selectedPeerId, myLocalId));
      }
      refreshOfflineTelemetry();
      void loadMessages();
    };
    const onTyping = (ev: any) => {
      const detail = ev?.detail;
      if (!detail || !detail.isTyping) {
        setTypingBanner(null);
        return;
      }
      if (detail.senderId === myLocalId) return;
      setTypingBanner({
        senderId: detail.senderId || undefined,
        senderName: detail.senderName || 'Participant',
        channel: detail.channel || 'direct',
        targetUserId: detail.targetUserId || null,
        ts: Date.now()
      });
    };
    const onRoomsChanged = (ev: any) => {
      const detail = ev?.detail;
      if (detail?.type === 'comm:room_removed') {
        const removedId = detail.roomId || (detail.channel ? `room:${detail.channel}` : '');
        if (removedId) {
          removeRoomFromLocalCache(removedId);
          if (selectedPeerId === removedId) {
            setSelectedPeerId('');
            setMessages([]);
            setOverlaySheet('none');
          }
        }
      }
      void loadDirectoryAndAnalytics();
      refreshOfflineTelemetry();
    };
    const onUnreadChanged = () => setUnreadCounts(getThreadUnreadCounts());
    const onPinsChanged = () => setPinnedIds(getPinnedThreadIds());
    const onNetChange = () => {
      refreshOfflineTelemetry();
      if (navigator.onLine && localStorage.getItem('medical_forced_offline') !== 'true' && !isGuestOrLoggedOut) {
        void handleManualSyncOutbox();
      }
    };

    window.addEventListener('doctorian-presence-update', onPresence);
    window.addEventListener('doctorian-neural-status', onWsStatus);
    window.addEventListener('doctorian-comm-message', onCommActivity);
    window.addEventListener('doctorian-comm-synced', onCommActivity);
    window.addEventListener('doctorian-comm-typing', onTyping);
    window.addEventListener('doctorian-comm-rooms-changed', onRoomsChanged);
    window.addEventListener('doctorian-comm-unread-changed', onUnreadChanged);
    window.addEventListener('doctorian-comm-pins-changed', onPinsChanged);
    window.addEventListener('doctorian-comm-outbox-changed', refreshOfflineTelemetry);
    window.addEventListener('doctorian-p2p-changed', refreshOfflineTelemetry);
    window.addEventListener('online', onNetChange);
    window.addEventListener('offline', onNetChange);
    window.addEventListener('offline_forced_changed', onNetChange);

    return () => {
      window.removeEventListener('doctorian-presence-update', onPresence);
      window.removeEventListener('doctorian-neural-status', onWsStatus);
      window.removeEventListener('doctorian-comm-message', onCommActivity);
      window.removeEventListener('doctorian-comm-synced', onCommActivity);
      window.removeEventListener('doctorian-comm-typing', onTyping);
      window.removeEventListener('doctorian-comm-rooms-changed', onRoomsChanged);
      window.removeEventListener('doctorian-comm-unread-changed', onUnreadChanged);
      window.removeEventListener('doctorian-comm-pins-changed', onPinsChanged);
      window.removeEventListener('doctorian-comm-outbox-changed', refreshOfflineTelemetry);
      window.removeEventListener('doctorian-p2p-changed', refreshOfflineTelemetry);
      window.removeEventListener('online', onNetChange);
      window.removeEventListener('offline', onNetChange);
      window.removeEventListener('offline_forced_changed', onNetChange);
    };
  }, [isGuestOrLoggedOut, selectedPeerId, myLocalId, loadMessages, loadDirectoryAndAnalytics, refreshOfflineTelemetry, handleManualSyncOutbox]);

  useEffect(() => {
    if (!typingBanner) return;
    const t = window.setTimeout(() => setTypingBanner(null), 3200);
    return () => window.clearTimeout(t);
  }, [typingBanner]);

  useEffect(() => {
    const acceptFromDetail = (detail: any) => {
      if (!detail?.roomId) return;
      setChatCallSession({
        open: true,
        mode: detail.mode === 'video' ? 'video' : 'voice',
        roomId: detail.roomId,
        peerId: detail.peerId,
        peerName: detail.peerName || 'WhatsApp Call',
        peerSubtitle: detail.mode === 'video' ? 'WhatsApp Video Call' : 'WhatsApp Voice Call',
        peerAvatar: detail.peerAvatar,
        isGroup: Boolean(detail.isGroup),
        isIncomingAccept: true
      });
    };
    const pending = (window as any).__pendingWaChatCall;
    if (pending?.roomId) {
      delete (window as any).__pendingWaChatCall;
      acceptFromDetail(pending);
    }
    const onAcceptIncomingChatCall = (ev: any) => acceptFromDetail(ev?.detail);
    window.addEventListener('doctorian-chat-accept-call', onAcceptIncomingChatCall);
    return () => window.removeEventListener('doctorian-chat-accept-call', onAcceptIncomingChatCall);
  }, []);

  const currentThreadKey = selectedPeerId ? resolveThreadKeyForPeerOrRoom(selectedPeerId, myLocalId) : '';

  useEffect(() => {
    if (!selectedPeerId) return;
    const tKey = resolveThreadKeyForPeerOrRoom(selectedPeerId, myLocalId);
    markThreadAsRead(tKey);
    setUnreadCounts(getThreadUnreadCounts());
    setReplyingTo(null);
    setPendingAttachment(null);
    setMoreMenuOpen(false);
    setReactionPickerMsgId(null);
    setStarredOnlyFilter(false);
    setThreadSummaryText(null);
    setMessageText(draftsMap[tKey] || '');
    void loadMessages();
    const interval = setInterval(() => {
      if (navigator.onLine && localStorage.getItem('medical_forced_offline') !== 'true' && !isGuestOrLoggedOut) {
        void loadMessages();
        void loadDirectoryAndAnalytics();
      }
    }, 6500);

    const onSignal = () => {
      void loadMessages();
      void loadDirectoryAndAnalytics();
    };
    window.addEventListener('doctorian-neural-signal', onSignal);
    window.addEventListener('doctorian-neural-hydrated', onSignal);
    if (!isGuestOrLoggedOut) reconnectNeuralMeshClient();

    return () => {
      clearInterval(interval);
      window.removeEventListener('doctorian-neural-signal', onSignal);
      window.removeEventListener('doctorian-neural-hydrated', onSignal);
    };
  }, [selectedPeerId, myLocalId, isGuestOrLoggedOut, loadMessages, loadDirectoryAndAnalytics]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!selectedPeerId || messages.length === 0 || isGuestOrLoggedOut) return;
    const unreadIds = messages
      .filter((m) => m.senderId !== myLocalId && !m.isRead)
      .slice(-20)
      .map((m) => m.id);
    if (unreadIds.length > 0) {
      const isRoom = selectedPeerId.startsWith('room:');
      sendChatReadReceipt(
        isRoom ? selectedPeerId.slice(5) : 'direct',
        isRoom ? null : selectedPeerId,
        unreadIds
      );
    }
  }, [messages, selectedPeerId, myLocalId, isGuestOrLoggedOut]);

  const selectedRoom = rooms.find((r) => r.id === selectedPeerId) || null;
  const selectedPeer = !selectedRoom ? accounts.find((a) => a.id === selectedPeerId) || null : null;

  useEffect(() => {
    if (!selectedRoom) return;
    const hasDefAddr = Boolean(selectedRoom.defaultAddress && selectedRoom.defaultAddress.trim());
    const hasDefInts = Array.isArray(selectedRoom.defaultInterests) && selectedRoom.defaultInterests.length > 0;
    if (hasDefAddr && selectedRoom.defaultAddress) setTargetAddress(selectedRoom.defaultAddress);
    if (hasDefInts && selectedRoom.defaultInterests) setTargetInterests(selectedRoom.defaultInterests);
    if (hasDefAddr && hasDefInts) setAudienceMode('address_and_interest');
    else if (hasDefAddr) setAudienceMode('address_match');
    else if (hasDefInts) setAudienceMode('interest_match');
  }, [selectedRoom?.id]);

  const doesAccountMatchMyAddressOrInterests = useCallback(
    (acc: any) => {
      const accAddr = String(acc.address || acc.facility || '').toLowerCase();
      const myAddr = myAddress.toLowerCase();
      const addrHit =
        Boolean(myAddr) &&
        Boolean(accAddr) &&
        (accAddr.includes(myAddr) || myAddr.includes(accAddr));

      const accInts: string[] = Array.isArray(acc.interests)
        ? acc.interests.map((x: string) => x.toLowerCase())
        : [];
      const interestHit =
        myInterests.length > 0 &&
        accInts.some((ai) =>
          myInterests.some((mi) => {
            const m = mi.toLowerCase();
            return ai === m || (m.length >= 3 && ai.includes(m)) || (ai.length >= 3 && m.includes(ai));
          })
        );
      return addrHit || interestHit;
    },
    [myAddress, myInterests]
  );

  const handleCreateGroupRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to create a group.', 'error');
      return;
    }
    if (!newGroupForm.name.trim()) {
      onShowToast?.('Enter a group name.', 'error');
      return;
    }
    setIsCreatingGroup(true);
    try {
      const created = await api.comm.createRoom({
        name: newGroupForm.name,
        description: newGroupForm.description,
        category: newGroupForm.category,
        defaultAddress: newGroupForm.defaultAddress.trim() || undefined,
        defaultInterests: newGroupForm.defaultInterests.length > 0 ? newGroupForm.defaultInterests : undefined,
        memberIds: newGroupMemberIds
      });
      const nextRooms = [created, ...rooms.filter((r) => r.id !== created.id)];
      setRooms(nextRooms);
      setSelectedPeerId(created.id);
      if (created.defaultAddress) setTargetAddress(created.defaultAddress);
      if (created.defaultInterests?.length) setTargetInterests(created.defaultInterests);
      if (created.defaultAddress && created.defaultInterests?.length) setAudienceMode('address_and_interest');
      setMobileThreadOpen(true);
      setNewGroupForm({
        name: '',
        description: '',
        category: 'Community Care',
        defaultAddress: currentUser?.address || currentUser?.facility || '',
        defaultInterests:
          Array.isArray(currentUser?.interests) && currentUser.interests.length > 0
            ? currentUser.interests
            : ['General Medicine']
      });
      setNewGroupMemberIds([]);
      setNewGroupMemberSearch('');
      setIsNewGroupOpen(false);
      onShowToast?.(
        `Group "${created.name}" created for ${created.memberCount || newGroupMemberIds.length + 1} member(s).`,
        'success'
      );
    } catch (err: any) {
      onShowToast?.(err?.message || 'Could not create group.', 'error');
    } finally {
      setIsCreatingGroup(false);
    }
  };

  const handleAddMembersToSelectedGroup = async (memberIdsToAdd: string[]) => {
    if (!selectedRoom || memberIdsToAdd.length === 0) return;
    setMemberActionBusyId(memberIdsToAdd[0]);
    try {
      const updatedRoom = await api.comm.addRoomMembers(selectedRoom.id, memberIdsToAdd);
      setRooms((prev) => prev.map((r) => (r.id === updatedRoom.id ? updatedRoom : r)));
      setAddMemberUserId('');
      onShowToast?.('Registered member(s) added to group.', 'success');
    } catch (err: any) {
      onShowToast?.(err?.message || 'Could not add members to group.', 'error');
    } finally {
      setMemberActionBusyId(null);
    }
  };

  const handleRemoveOrLeaveGroupMember = async (targetUserId: string) => {
    if (!selectedRoom) return;
    setMemberActionBusyId(targetUserId);
    try {
      const res = await api.comm.removeRoomMember(selectedRoom.id, targetUserId);
      if (res.removedSelf || targetUserId === myLocalId) {
        setRooms((prev) => prev.filter((r) => r.id !== selectedRoom.id));
        setSelectedPeerId('');
        setMessages([]);
        setOverlaySheet('none');
        setInspectorOpen(false);
        onShowToast?.(`You left "${selectedRoom.name}".`, 'info');
      } else if (res.room) {
        setRooms((prev) => prev.map((r) => (r.id === res.room!.id ? res.room! : r)));
        onShowToast?.('Member removed from group.', 'success');
      }
    } catch (err: any) {
      onShowToast?.(err?.message || 'Could not update group membership.', 'error');
    } finally {
      setMemberActionBusyId(null);
    }
  };

  const applySyncedContactsResponse = useCallback(
    (res: {
      matches?: MatchedRegisteredContact[];
      unmatched?: UnmatchedContactItem[];
      totalSaved?: number;
      lastSyncedAt?: string | null;
    }) => {
      setMatchedContactUsers(Array.isArray(res.matches) ? res.matches : []);
      setUnmatchedContacts(Array.isArray(res.unmatched) ? res.unmatched : []);
      if (typeof res.totalSaved === 'number') setSyncedContactsTotal(res.totalSaved);
      if (res.lastSyncedAt !== undefined) setLastContactsSyncAt(res.lastSyncedAt || null);
    },
    []
  );

  // Automatically load & re-sync persisted device contacts for each account logged in
  useEffect(() => {
    const uid = currentUser?.id || '';
    if (!uid || isGuestOrLoggedOut) {
      setMatchedContactUsers([]);
      setUnmatchedContacts([]);
      setSyncedContactsTotal(0);
      setLastContactsSyncAt(null);
      autoSyncedForAccountRef.current = '';
      return;
    }

    const pref = getContactAutoSyncPreference(uid);
    setAutoSyncContactsEnabled(pref);
    setSyncBannerDismissed(isContactSyncBannerDismissed(uid));

    let cancelled = false;
    // Clear previous account data immediately on account switch
    setMatchedContactUsers([]);
    setUnmatchedContacts([]);
    setSyncedContactsTotal(0);
    setLastContactsSyncAt(null);
    setContactsNotice(null);

    const runInitialAccountContactSync = async () => {
      try {
        const saved = await api.comm.getSyncedContacts();
        if (cancelled) return;
        applySyncedContactsResponse(saved);
      } catch {
        // Offline or server unavailable; keep empty gracefully
      }

      if (!pref || autoSyncedForAccountRef.current === uid) return;
      autoSyncedForAccountRef.current = uid;

      // On native Android/iOS builds with Capacitor Contacts bridge, silently auto-upload granted contacts
      if (isNativeContactsBridgeAvailable()) {
        try {
          const nativeContacts = await tryAutoSyncNativeDeviceContacts(false);
          if (!cancelled && nativeContacts && nativeContacts.length > 0) {
            const synced = await api.comm.syncContacts(nativeContacts);
            if (!cancelled) {
              applySyncedContactsResponse(synced);
              onShowToast?.(
                `Synced ${nativeContacts.length} device contact(s) for ${currentUser?.displayName || 'your account'}.`,
                'success'
              );
            }
          }
        } catch {}
      }
    };

    void runInitialAccountContactSync();
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, isGuestOrLoggedOut, applySyncedContactsResponse, onShowToast, currentUser?.displayName]);

  const runContactMatch = async (detected: DetectedContact[], sourceLabel: string) => {
    if (detected.length === 0) {
      setContactsNotice(`No contacts with phone numbers or emails were found from ${sourceLabel}.`);
      return;
    }
    const res = await api.comm.syncContacts(detected);
    applySyncedContactsResponse(res);
    const msg = `Synced ${res.totalChecked} contact(s) from ${sourceLabel} · ${res.matches.length} found on Doctorian.`;
    setContactsNotice(msg);
    onShowToast?.(msg, res.matches.length > 0 ? 'success' : 'info');
  };

  const handleDetectDeviceContacts = async () => {
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to sync contacts.', 'info');
      return;
    }
    if (!isNativeContactsBridgeAvailable() && !isDeviceContactPickerSupported()) {
      setContactsNotice(
        'Direct phonebook picker is available on supported mobile browsers. Import a .VCF or .CSV file, or sync Google Contacts instead.'
      );
      setOverlaySheet('contacts');
      return;
    }
    setDetectedContactsLoading('device');
    setContactsNotice(null);
    try {
      const picked = await pickDeviceContacts();
      await runContactMatch(picked, 'Device Contacts');
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setContactsNotice(err?.message || 'Could not read device contacts.');
        onShowToast?.(err?.message || 'Device contacts sync cancelled or unavailable.', 'error');
      }
    } finally {
      setDetectedContactsLoading(null);
    }
  };

  const handleImportVcfFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to sync contacts.', 'info');
      return;
    }
    setDetectedContactsLoading('vcf');
    setContactsNotice(null);
    try {
      const text = await file.text();
      const parsed = parseVcardContacts(text);
      await runContactMatch(parsed, `vCard (${file.name})`);
    } catch (err: any) {
      setContactsNotice(err?.message || 'Failed to parse .vcf file.');
      onShowToast?.(err?.message || 'Invalid vCard contact file.', 'error');
    } finally {
      setDetectedContactsLoading(null);
    }
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to sync contacts.', 'info');
      return;
    }
    setDetectedContactsLoading('csv');
    setContactsNotice(null);
    try {
      const text = await file.text();
      const parsed = parseCsvContacts(text);
      await runContactMatch(parsed, `CSV (${file.name})`);
    } catch (err: any) {
      setContactsNotice(err?.message || 'Failed to parse .csv file.');
      onShowToast?.(err?.message || 'Invalid CSV contact file.', 'error');
    } finally {
      setDetectedContactsLoading(null);
    }
  };

  const handleAddManualContact = async (entry: { name: string; phone: string; email: string }) => {
    if (isGuestOrLoggedOut) return;
    setDetectedContactsLoading('manual');
    setContactsNotice(null);
    try {
      const contact: DetectedContact = {
        id: `manual_${Date.now()}`,
        name: entry.name || entry.email || entry.phone,
        phones: entry.phone ? [entry.phone] : [],
        emails: entry.email ? [entry.email.toLowerCase()] : [],
        source: 'manual'
      };
      await runContactMatch([contact], 'Manual entry');
    } catch (err: any) {
      setContactsNotice(err?.message || 'Could not save contact.');
      onShowToast?.(err?.message || 'Could not save contact.', 'error');
    } finally {
      setDetectedContactsLoading(null);
    }
  };

  const handleClearAllSyncedContacts = async () => {
    if (isGuestOrLoggedOut) return;
    try {
      await api.comm.clearSyncedContacts();
      setMatchedContactUsers([]);
      setUnmatchedContacts([]);
      setSyncedContactsTotal(0);
      setLastContactsSyncAt(null);
      setContactsNotice('Cleared all synced contacts for this account.');
      onShowToast?.('Synced contacts removed for this account.', 'info');
    } catch (err: any) {
      onShowToast?.(err?.message || 'Could not clear synced contacts.', 'error');
    }
  };

  const handleRemoveSyncedContact = async (contactId: string) => {
    if (isGuestOrLoggedOut) return;
    try {
      await api.comm.deleteSyncedContact(contactId);
      setUnmatchedContacts((prev) => prev.filter((c) => c.id !== contactId));
      setSyncedContactsTotal((prev) => Math.max(0, prev - 1));
    } catch (err: any) {
      onShowToast?.(err?.message || 'Could not remove contact.', 'error');
    }
  };

  const handleToggleAutoSyncContacts = (enabled: boolean) => {
    setAutoSyncContactsEnabled(enabled);
    if (currentUser?.id) {
      setContactAutoSyncPreference(currentUser.id, enabled);
    }
    onShowToast?.(
      enabled
        ? 'Automatic contact sync enabled for this account.'
        : 'Automatic contact sync paused for this account.',
      'info'
    );
  };

  const handleCopyInviteMessage = (contactName?: string) => {
    const msg = buildContactInviteMessage(contactName, currentUser?.displayName);
    void navigator.clipboard.writeText(msg);
    onShowToast?.('Invite message copied to clipboard.', 'success');
  };

  const handleConnectGoogleContacts = async () => {
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to sync Google Contacts.', 'info');
      return;
    }
    setDetectedContactsLoading('gmail');
    setContactsNotice(null);
    try {
      let token = getGoogleContactsAccessToken();
      if (!token) {
        const res = await connectGoogleContacts();
        token = res.accessToken;
      }
      setGmailContactsConnected(true);
      const googleContacts = await fetchGoogleContactsWithToken(token);
      await runContactMatch(googleContacts, 'Google Contacts');
    } catch (err: any) {
      const errMsg = err?.message || 'Could not sync Google Contacts.';
      setContactsNotice(errMsg);
      onShowToast?.(errMsg, 'error');
    } finally {
      setDetectedContactsLoading(null);
    }
  };

  const handleSendFriendRequest = async (targetUserId: string) => {
    setActionLoadingId(targetUserId);
    try {
      const note = requestNoteMap[targetUserId] || '';
      await api.connections.sendRequest(targetUserId, note, true);
      onShowToast?.('Contact request sent.', 'success');
      await loadDirectoryAndAnalytics();
    } catch (err: any) {
      onShowToast?.(err.message || 'Could not send request', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAcceptRequest = async (connectionId: string) => {
    setActionLoadingId(connectionId);
    try {
      await api.connections.accept(connectionId, true);
      onShowToast?.('Contact added to your network.', 'success');
      await loadDirectoryAndAnalytics();
      await loadMessages();
    } catch (err: any) {
      onShowToast?.(err.message || 'Could not accept request', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeclineRequest = async (connectionId: string) => {
    setActionLoadingId(connectionId);
    try {
      await api.connections.decline(connectionId);
      onShowToast?.('Request declined.', 'info');
      await loadDirectoryAndAnalytics();
    } catch (err: any) {
      onShowToast?.(err.message || 'Failed to decline request', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleManualBlock = async (targetUserId: string) => {
    setActionLoadingId(targetUserId);
    try {
      await api.connections.block(targetUserId, 'Blocked by user');
      onShowToast?.('Contact blocked.', 'info');
      await loadDirectoryAndAnalytics();
      await loadMessages();
    } catch (err: any) {
      onShowToast?.(err.message || 'Failed to block contact', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleQuickSharePrescriptionCard = () => {
    const rxs = loadMultiAccountPrescriptions(currentUser);
    if (rxs.length === 0) {
      onShowToast?.('No saved prescriptions available.', 'info');
      return;
    }
    const summaryLines = rxs
      .slice(0, 3)
      .map((rx) => `• ${rx.accountName}: ${rx.medicine} ${rx.dosage} (${rx.frequency}, expires ${rx.expiryDate})`)
      .join('\n');
    setMessageSubject('Prescription Summary');
    updateMessageTextWithDraft(summaryLines);
  };

  const handleQuickShareVitalsCard = () => {
    const v = liveVitals || {
      heartRate: 74,
      spo2: 98,
      temperature: 36.6,
      systolicBP: 120,
      diastolicBP: 80,
      respiratoryRate: 16
    };
    const sourceLabel = sensorConnection.connected
      ? `${sensorConnection.deviceName || sensorConnection.type?.toUpperCase()} (Live)`
      : 'Watch / Sensor Baseline';
    setMessageSubject('Condition & Sensor Check-In');
    updateMessageTextWithDraft(
      formatConditionVitalsSnapshot({
        patientName: currentUser?.displayName,
        conditions: myConditions,
        vitals: v,
        sourceLabel
      })
    );
  };

  const handleSaveQuickSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || isGuestOrLoggedOut) return;
    setIsSavingSetup(true);
    try {
      const updatedUser = await api.auth.updateProfile({
        address: setupAddress.trim() || undefined,
        mentorName: setupMentorName.trim() || undefined,
        mentorPhone: setupMentorPhone.trim() || undefined
      });
      await api.patientMemory
        .updateMe({
          district: setupAddress.trim() || undefined,
          mentorName: setupMentorName.trim() || undefined,
          mentorPhone: setupMentorPhone.trim() || undefined
        })
        .catch(() => {});
      if (onUpdateUser && updatedUser) onUpdateUser(updatedUser);
      if (setupAddress.trim()) setTargetAddress(setupAddress.trim());
      setSetupDismissed(true);
      onShowToast?.('Profile district and patient mentor saved.', 'success');
    } catch (err: any) {
      onShowToast?.(err?.message || 'Could not save setup details.', 'error');
    } finally {
      setIsSavingSetup(false);
    }
  };

  const handleSummarizeThread = async () => {
    const roomOrPeerName = selectedRoom ? selectedRoom.name : selectedPeer?.displayName || 'Chat';
    setIsSummarizingThread(true);
    try {
      const localSummary = buildLocalThreadSummary(messages, roomOrPeerName, myConditions);
      if (messages.length < 2 || api.isOffline()) {
        setThreadSummaryText(localSummary);
        return;
      }
      const recentSnippet = messages
        .slice(-10)
        .map((m) => `${m.senderName}: ${m.content.slice(0, 140)}`)
        .join('\n');
      const res = await api.ai.aiChat(
        `Summarize this medical chat thread cleanly in 2 plain sentences focusing on key patient updates and next steps:\n${recentSnippet}`,
        'You are a concise medical communication summarizer. Plain text only.',
        'gemini-3.5-flash-lite',
        0.2,
        false
      );
      setThreadSummaryText(res?.text?.trim() || localSummary);
    } catch {
      setThreadSummaryText(buildLocalThreadSummary(messages, roomOrPeerName, myConditions));
    } finally {
      setIsSummarizingThread(false);
    }
  };

  const handlePrivateDoctorMentorEscalation = async () => {
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to send a private clinician & mentor alarm.', 'info');
      return;
    }
    try {
      const res = await triggerDoctorMentorCallAlarm({
        targetRole: 'both',
        mentorName: setupMentorName || currentUser?.mentorName || undefined,
        mentorPhone: setupMentorPhone || currentUser?.mentorPhone || undefined,
        mentorUserId: currentUser?.mentorUserId || undefined,
        senderName: currentUser?.displayName || 'Patient',
        priority: 'stat_emergency',
        reason: `Private escalation from ${selectedRoom?.name || selectedPeer?.displayName || 'Chat'}${
          myConditions.length > 0 ? ` (${myConditions.join(', ')})` : ''
        }`,
        vitals: liveVitals
          ? {
              heartRate: Math.round(liveVitals.heartRate),
              spo2: Math.round(liveVitals.spo2),
              temperature: Number(liveVitals.temperature.toFixed(1)),
              systolicBP: Math.round(liveVitals.systolicBP)
            }
          : undefined,
        autoEscalateSeconds: 25
      });
      onShowToast?.(
        `Private alarm sent ONLY to ${res.alarm.doctorName} (on-duty) & ${res.alarm.mentorName}. Not broadcast to group.`,
        'success'
      );
    } catch (err: any) {
      onShowToast?.(err?.message || 'Unable to send private alarm', 'error');
    }
  };

  const emitComposerTyping = (active: boolean) => {
    const now = Date.now();
    if (active && now - lastTypingEmitRef.current < 1200) return;
    lastTypingEmitRef.current = now;
    const senderName = currentUser?.displayName || 'Participant';
    if (selectedRoom) {
      sendChatTyping(selectedRoom.channel, null, active, senderName);
      sendP2PTypingIndicator(selectedRoom.channel, selectedRoom.id, senderName, active);
    } else if (selectedPeer) {
      sendChatTyping('direct', selectedPeer.id, active, senderName);
      sendP2PTypingIndicator('direct', selectedPeer.id, senderName, active);
    }
  };

  const updateMessageTextWithDraft = (nextVal: string) => {
    setMessageText(nextVal);
    if (currentThreadKey) {
      setDraftsMap(saveChatDraft(currentThreadKey, nextVal));
    }
    emitComposerTyping(Boolean(nextVal.trim()));
  };

  const handleTranslateChatMessage = async (msgId: string, sourceText: string) => {
    if (translatedMessagesMap[msgId] && translatedMessagesMap[msgId].targetLanguage === chatVoiceTargetLang) {
      setTranslatedMessagesMap((prev) => {
        const next = { ...prev };
        delete next[msgId];
        return next;
      });
      return;
    }
    setTranslatingMessageId(msgId);
    try {
      const result = await translateClinicalSpeechText(sourceText, chatVoiceTargetLang);
      setTranslatedMessagesMap((prev) => ({
        ...prev,
        [msgId]: {
          translatedText: result.translatedText,
          targetLanguage: result.targetLanguage,
          preservedTerms: result.preservedTokens
        }
      }));
    } catch {
      onShowToast?.('Could not translate message right now.', 'error');
    } finally {
      setTranslatingMessageId(null);
    }
  };

  const handleSpeakMessage = (msgId: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onShowToast?.('Speech playback unavailable in this browser.', 'info');
      return;
    }
    if (speakingMessageId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = getSpeechLocaleForLanguage(chatVoiceTargetLang);
      utter.onend = () => setSpeakingMessageId(null);
      utter.onerror = () => setSpeakingMessageId(null);
      setSpeakingMessageId(msgId);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingMessageId(null);
    }
  };

  const handleSelectFileAttachment = async (file: File) => {
    try {
      const prepared = await prepareChatFileAttachment(file);
      setPendingAttachment(prepared);
      setAttachMenuOpen(false);
    } catch (err: any) {
      onShowToast?.(err?.message || 'Unable to attach file.', 'error');
    }
  };

  const handleToggleDictation = async () => {
    if (isDictating) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
        recognitionRef.current = null;
        setIsDictating(false);
        return;
      }
      if (voiceClipRecorderRef.current) {
        setIsDictating(false);
        setIsClipTranscribing(true);
        try {
          const result = await voiceClipRecorderRef.current.stopAndTranscribe(chatVoiceTargetLang);
          voiceClipRecorderRef.current = null;
          let outputText = result.transcript;
          if (outputText && autoTranslateVoiceInput && chatVoiceTargetLang !== 'English') {
            const tr = await translateClinicalSpeechText(outputText, chatVoiceTargetLang).catch(() => null);
            if (tr?.translatedText) outputText = tr.translatedText;
          }
          if (outputText) {
            updateMessageTextWithDraft(messageText ? `${messageText.trim()} ${outputText}` : outputText);
          } else {
            onShowToast?.('No clear speech detected in clip.', 'info');
          }
        } catch (err: any) {
          onShowToast?.(err?.message || 'Voice transcription failed.', 'error');
        } finally {
          setIsClipTranscribing(false);
        }
        return;
      }
    }

    if (isWebSpeechRecognitionAvailable()) {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      try {
        const rec = new SpeechRec();
        rec.lang =
          autoTranslateVoiceInput && chatVoiceTargetLang !== 'English'
            ? 'en-US'
            : getSpeechLocaleForLanguage(chatVoiceTargetLang);
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = async (event: any) => {
          const transcript = event?.results?.[0]?.[0]?.transcript?.trim();
          if (!transcript) return;
          let inserted = transcript;
          if (autoTranslateVoiceInput && chatVoiceTargetLang !== 'English') {
            const tr = await translateClinicalSpeechText(transcript, chatVoiceTargetLang).catch(() => null);
            if (tr?.translatedText) inserted = tr.translatedText;
          }
          setMessageText((prev) => {
            const next = prev ? `${prev.trim()} ${inserted}` : inserted;
            if (currentThreadKey) setDraftsMap(saveChatDraft(currentThreadKey, next));
            return next;
          });
          emitComposerTyping(true);
        };
        rec.onerror = () => {
          setIsDictating(false);
          onShowToast?.('Could not capture microphone speech.', 'error');
        };
        rec.onend = () => {
          recognitionRef.current = null;
          setIsDictating(false);
        };
        recognitionRef.current = rec;
        rec.start();
        setIsDictating(true);
        return;
      } catch {
        setIsDictating(false);
      }
    }

    try {
      const session = await startAudioClipRecorder();
      voiceClipRecorderRef.current = session;
      setIsDictating(true);
    } catch {
      setIsDictating(false);
      onShowToast?.('Microphone unavailable for voice input.', 'error');
    }
  };

  const handlePublishPoll = async () => {
    const cleanQ = pollQuestion.trim();
    const cleanOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!cleanQ || cleanOpts.length < 2 || (!selectedRoom && !selectedPeer)) {
      onShowToast?.('Enter a poll question and at least 2 options.', 'error');
      return;
    }
    const payload = encodePollMessage({
      pollId: `poll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      question: cleanQ,
      options: cleanOpts.slice(0, 4),
      createdBy: currentUser?.displayName || 'Participant'
    });
    setIsSending(true);
    try {
      await api.network.sendMessage({
        recipientId: selectedRoom ? selectedRoom.id : selectedPeer!.id,
        recipientName: selectedRoom ? selectedRoom.name : selectedPeer!.displayName,
        channel: selectedRoom ? selectedRoom.channel : 'direct',
        content: payload,
        subject: 'Group Poll',
        messageType: 'text',
        priority: 'normal',
        audienceMode: selectedRoom ? audienceMode : 'channel_all',
        targetAddress: selectedRoom && audienceMode !== 'channel_all' ? targetAddress : undefined,
        targetInterests: selectedRoom && audienceMode !== 'channel_all' ? targetInterests : undefined
      });
      setPollQuestion('');
      setPollOptions(['Yes — Ready', 'Needs Review', 'Follow-up Required']);
      setShowPollComposer(false);
      refreshOfflineTelemetry();
      await loadMessages();
      onShowToast?.('Poll sent.', 'success');
    } catch (err: any) {
      onShowToast?.(err?.message || 'Failed to publish poll', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendChatOrSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!messageText.trim() && !pendingAttachment) || (!selectedPeer && !selectedRoom)) return;
    setIsSending(true);
    emitComposerTyping(false);
    const cleanText = messageText.trim() || (pendingAttachment ? `[Attachment: ${pendingAttachment.name}]` : '');
    const quotePayload = replyingTo ? { ...replyingTo } : undefined;
    const attachmentPayload = pendingAttachment ? { fileAttachment: pendingAttachment } : undefined;

    try {
      const resolvedPriority =
        messagePriority !== 'normal'
          ? messagePriority
          : selectedRoom?.channel === 'emergency_dispatch'
          ? 'stat_emergency'
          : 'normal';

      if (selectedRoom) {
        const roomRes = await api.network.sendMessage({
          recipientId: selectedRoom.id,
          recipientName: selectedRoom.name,
          channel: selectedRoom.channel,
          content: cleanText,
          subject: messageSubject.trim() || undefined,
          replyTo: quotePayload,
          attachments: attachmentPayload,
          messageType: 'text',
          priority: resolvedPriority,
          audienceMode,
          targetAddress:
            audienceMode === 'address_match' || audienceMode === 'address_and_interest' ? targetAddress : undefined,
          targetInterests:
            audienceMode === 'interest_match' || audienceMode === 'address_and_interest' ? targetInterests : undefined
        });
        if (resolvedPriority === 'stat_emergency') {
          void triggerDoctorMentorCallAlarm({
            targetRole: 'both',
            mentorName: setupMentorName || currentUser?.mentorName || undefined,
            mentorPhone: setupMentorPhone || currentUser?.mentorPhone || undefined,
            mentorUserId: currentUser?.mentorUserId || undefined,
            senderName: currentUser?.displayName || 'Chat',
            priority: 'stat_emergency',
            reason: `Urgent (${selectedRoom.name}): ${cleanText.slice(0, 120)}`,
            autoEscalateSeconds: 25
          });
        }
        updateMessageTextWithDraft('');
        setMessageSubject('');
        setReplyingTo(null);
        setPendingAttachment(null);
        setMessagePriority('normal');
        refreshOfflineTelemetry();
        await loadMessages();
        if (roomRes.offlineQueued) {
          onShowToast?.('Queued offline — will deliver when back online.', 'info');
        } else if (audienceMode !== 'channel_all' && typeof roomRes.matchedUserCount === 'number') {
          onShowToast?.(`Delivered to ${roomRes.matchedUserCount} matching user(s).`, 'success');
        }
        return;
      }

      if (!selectedPeer) return;

      if (deliveryChannel !== 'sms_only') {
        const msgRes = await api.network.sendMessage({
          recipientId: selectedPeer.id,
          recipientName: selectedPeer.displayName,
          channel: 'direct',
          content: cleanText,
          subject: messageSubject.trim() || undefined,
          replyTo: quotePayload,
          attachments: attachmentPayload,
          messageType: 'text',
          priority: resolvedPriority
        });
        if (resolvedPriority === 'stat_emergency') {
          void triggerDoctorMentorCallAlarm({
            targetRole: selectedPeer.role === 'doctor' ? 'doctor' : 'both',
            doctorName: selectedPeer.displayName,
            doctorPhone: selectedPeer.phone,
            senderName: currentUser?.displayName || 'Chat',
            priority: 'stat_emergency',
            reason: `Urgent message to ${selectedPeer.displayName}: ${cleanText.slice(0, 120)}`,
            autoEscalateSeconds: 25
          });
        }
        if (msgRes.offlineQueued) {
          updateMessageTextWithDraft('');
          setMessageSubject('');
          setReplyingTo(null);
          setPendingAttachment(null);
          setMessagePriority('normal');
          refreshOfflineTelemetry();
          await loadMessages();
          onShowToast?.(`Queued offline for ${selectedPeer.displayName}.`, 'info');
          return;
        }
      }

      if (deliveryChannel === 'mesh_and_sms' || deliveryChannel === 'sms_only') {
        const smsRes = await api.telephony.sendSms({
          recipientId: selectedPeer.id,
          recipientName: selectedPeer.displayName,
          recipientRole: selectedPeer.role,
          recipientPhone: selectedPeer.phone,
          message: cleanText
        });
        if (typeof smsRes.sms?.remainingSmsCredits === 'number' && currentUser && onUpdateUser) {
          onUpdateUser({ ...currentUser, smsCredits: smsRes.sms.remainingSmsCredits });
        }
        onShowToast?.(`SMS sent to ${selectedPeer.displayName}.`, 'success');
      }

      updateMessageTextWithDraft('');
      setMessageSubject('');
      setReplyingTo(null);
      setPendingAttachment(null);
      setMessagePriority('normal');
      refreshOfflineTelemetry();
      await Promise.all([loadMessages(), loadDirectoryAndAnalytics()]);
    } catch (err: any) {
      if (err?.blockedForAbuse) {
        onShowToast?.(err.message || 'Conversation blocked by safety filter.', 'error');
        await Promise.all([loadDirectoryAndAnalytics(), loadMessages()]);
      } else if (err?.requiresSmsTopUp) {
        onShowToast?.(err.message || 'Not enough SMS credits.', 'error');
      } else {
        onShowToast?.(err.message || 'Unable to send message', 'error');
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleSendTargetedBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMessage.trim()) return;
    if (
      (broadcastAudienceMode === 'address_match' || broadcastAudienceMode === 'address_and_interest') &&
      !broadcastAddress.trim()
    ) {
      onShowToast?.('Enter a target address or district.', 'error');
      return;
    }
    if (
      (broadcastAudienceMode === 'interest_match' || broadcastAudienceMode === 'address_and_interest') &&
      broadcastInterests.length === 0
    ) {
      onShowToast?.('Select at least one sender interest.', 'error');
      return;
    }

    setIsBroadcasting(true);
    try {
      const activeChannel = selectedRoom ? selectedRoom.channel : 'community_broadcast';
      const res = await api.network.sendMessage({
        recipientId: selectedRoom ? selectedRoom.id : 'all',
        recipientName: selectedRoom?.name || 'Community Address & Interest',
        channel: activeChannel,
        content: broadcastMessage.trim(),
        messageType: 'text',
        priority: 'normal',
        audienceMode: broadcastAudienceMode,
        targetAddress: broadcastAddress.trim() || undefined,
        targetInterests: broadcastInterests
      });

      if (broadcastAlsoSms && Array.isArray(res.matchedRecipients) && res.matchedRecipients.length > 0) {
        const connectedIds = res.matchedRecipients.filter((r) => r.id !== myLocalId).map((r) => r.id);
        if (connectedIds.length > 0) {
          await api.sms
            .serverDispatch({
              recipientUserIds: connectedIds,
              subject: 'Group Update',
              message: broadcastMessage.trim()
            })
            .catch(() => {});
        }
      }

      onShowToast?.(
        `Message delivered to ${res.matchedUserCount ?? broadcastPreviewCount} user(s) matching address & interests.`,
        'success'
      );
      setBroadcastMessage('');
      setOverlaySheet('none');
      await loadMessages();
    } catch (err: any) {
      onShowToast?.(err?.message || 'Broadcast failed', 'error');
    } finally {
      setIsBroadcasting(false);
    }
  };

  const handleInspectPatientDossier = async (patientId: string) => {
    setDossierModal({ open: true, loading: true });
    try {
      const res = await api.patientMemory.getPatientDossier(patientId);
      setDossierModal({ open: true, loading: false, data: res.dossier });
    } catch (err: any) {
      setDossierModal({
        open: true,
        loading: false,
        restrictedError: err?.message || 'Connect with this patient first to view shared details.'
      });
    }
  };

  const handleExportTranscript = () => {
    if (messages.length === 0) {
      onShowToast?.('No messages to export yet.', 'info');
      return;
    }
    const title = selectedRoom ? selectedRoom.name : selectedPeer?.displayName || 'Chat';
    const lines = [
      `Doctorian Transcript — ${title}`,
      `Exported: ${new Date().toLocaleString()}`,
      '----------------------------------------',
      ...messages.map(
        (m) =>
          `[${new Date(m.createdAt).toLocaleString()}] ${m.senderName}${m.subject ? ` (${m.subject})` : ''}: ${m.content}`
      )
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-transcript.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast?.('Transcript downloaded.', 'success');
  };

  const toggleTargetInterest = (tag: string, targetList: string[], setter: (next: string[]) => void) => {
    const clean = tag.trim();
    if (!clean) return;
    if (targetList.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      setter(targetList.filter((x) => x.toLowerCase() !== clean.toLowerCase()));
    } else {
      setter([...targetList, clean]);
    }
  };

  const filteredRooms = rooms
    .filter((r) => {
      if (sidebarFilter === 'contacts' || sidebarFilter === 'nearby') return false;
      const q = searchQuery.toLowerCase().trim();
      return !q || r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q);
    })
    .sort((a, b) => Number(pinnedIds.includes(b.id)) - Number(pinnedIds.includes(a.id)));

  const filteredAccounts = accounts
    .filter((a) => {
      if (sidebarFilter === 'groups') return false;
      if (sidebarFilter === 'nearby' && !doesAccountMatchMyAddressOrInterests(a)) return false;
      const q = searchQuery.toLowerCase().trim();
      const addr = String(a.address || a.facility || '').toLowerCase();
      const ints = Array.isArray(a.interests) ? a.interests.join(' ').toLowerCase() : '';
      return (
        !q ||
        a.displayName?.toLowerCase().includes(q) ||
        a.specialty?.toLowerCase().includes(q) ||
        addr.includes(q) ||
        ints.includes(q) ||
        a.role?.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => Number(pinnedIds.includes(b.id)) - Number(pinnedIds.includes(a.id)));

  const currentPinnedMessage = currentThreadKey ? pinnedMsgMap[currentThreadKey] : undefined;

  const displayedMessages = messages.filter((m) => {
    if (hiddenMessageIds.includes(m.id)) return false;
    if (starredOnlyFilter && !starredIds.includes(m.id)) return false;
    if (!threadSearchQuery.trim()) return true;
    const q = threadSearchQuery.toLowerCase();
    return (
      m.content?.toLowerCase().includes(q) ||
      m.senderName?.toLowerCase().includes(q) ||
      m.targetAddress?.toLowerCase().includes(q) ||
      (Array.isArray(m.targetInterests) && m.targetInterests.join(' ').toLowerCase().includes(q))
    );
  });

  const smartReplyChips = computeSmartReplyChips(
    messages[messages.length - 1]?.content,
    Boolean(selectedRoom),
    myConditions
  );

  const needsNewUserSetup =
    !isGuestOrLoggedOut &&
    !setupDismissed &&
    (!(currentUser?.address || currentUser?.facility) || !(currentUser?.mentorPhone || currentUser?.mentorName));

  const isTypingInCurrentThread = Boolean(
    typingBanner &&
      ((selectedRoom && typingBanner.channel === selectedRoom.channel) ||
        (selectedPeer && typingBanner.channel === 'direct'))
  );

  const estSegments = Math.max(1, Math.ceil((messageText.trim().length || 1) / 160));
  const connectedP2PCount = p2pPeers.filter((p) => p.state === 'connected').length;

  const filteredDirectory = accounts.filter((acc) => {
    const q = contactsSearch.toLowerCase().trim();
    if (!q) return true;
    const addr = String(acc.address || acc.facility || '').toLowerCase();
    const ints = Array.isArray(acc.interests) ? acc.interests.join(' ').toLowerCase() : '';
    return (
      acc.displayName?.toLowerCase().includes(q) ||
      acc.role?.toLowerCase().includes(q) ||
      addr.includes(q) ||
      ints.includes(q)
    );
  });

  const openWhatsAppChatCall = (mode: 'voice' | 'video') => {
    if (!selectedRoom && !selectedPeer) return;
    const roomSuffix = selectedPeerId.replace(/[^A-Z0-9]/gi, '').slice(0, 8).toUpperCase() || 'CALL';
    const roomCode = `WACHAT-${roomSuffix}`;
    const peerName = selectedRoom ? selectedRoom.name : selectedPeer?.displayName || 'Contact';
    const peerSubtitle = selectedRoom
      ? `${onlineUserIds.length || 1} active in group`
      : selectedPeer?.role || (mode === 'video' ? 'Video Call' : 'Voice Call');
    const peerAvatar = !selectedRoom && selectedPeer?.photoURL ? selectedPeer.photoURL : undefined;
    setChatCallSession({
      open: true,
      mode,
      roomId: roomCode,
      peerId: selectedRoom ? undefined : selectedPeer?.id,
      peerName,
      peerSubtitle,
      peerAvatar,
      isGroup: Boolean(selectedRoom),
      isIncomingAccept: false
    });
  };

  const typingThreadKeys = useMemo(() => {
    if (!typingBanner) return [];
    if (typingBanner.channel === 'direct') {
      const peerOrId = typingBanner.senderId || selectedPeerId;
      return peerOrId ? [resolveThreadKeyForPeerOrRoom(peerOrId, myLocalId)] : [];
    }
    return [resolveThreadKeyForPeerOrRoom(`room:${typingBanner.channel}`, myLocalId)];
  }, [typingBanner, selectedPeerId, myLocalId]);

  return (
    <div className="w-full min-h-[calc(100dvh-124px)] font-sans flex flex-col bg-slate-100 dark:bg-slate-950">
      <div className="w-full max-w-[1600px] mx-auto px-0 sm:px-3 py-0 sm:py-3 flex-1 flex flex-col gap-2">
        {isGuestOrLoggedOut && (
          <div className="mx-2 sm:mx-0 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <Lock size={14} className="shrink-0" />
              <span>Sign in to sync your device contacts, conversations, and calls.</span>
            </span>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-medium cursor-pointer whitespace-nowrap"
              >
                Sign In
              </button>
            )}
          </div>
        )}

        {/* MODERN 3-PANE CLINICAL MESSENGER WORKSPACE */}
        <div className="flex-1 flex min-w-0 min-h-[600px] lg:h-[calc(100dvh-134px)] sm:rounded-2xl overflow-hidden border-y sm:border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          {/* LEFT PANE: CONVERSATIONS & CONTACTS */}
          <ChatSidebar
            mobileThreadOpen={mobileThreadOpen}
            isGuestOrLoggedOut={isGuestOrLoggedOut}
            myLocalId={myLocalId}
            myDisplayName={currentUser?.displayName}
            myPhotoURL={(currentUser as any)?.photoURL}
            myAddress={myAddress}
            myInterests={myInterests}
            selectedPeerId={selectedPeerId}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sidebarFilter={sidebarFilter}
            onFilterChange={setSidebarFilter}
            filteredRooms={filteredRooms}
            filteredAccounts={filteredAccounts}
            onlineUserIds={onlineUserIds}
            unreadCounts={unreadCounts}
            pinnedIds={pinnedIds}
            mutedIds={mutedIds}
            draftsMap={draftsMap}
            outboxItems={outboxItems}
            isSyncingOutbox={isSyncingOutbox}
            summary={summary}
            wsConnected={wsConnected}
            connectedP2PCount={connectedP2PCount}
            typingThreadKeys={typingThreadKeys}
            syncedContactsCount={syncedContactsTotal}
            lastContactsSyncAt={lastContactsSyncAt}
            matchedContactUsers={matchedContactUsers}
            unmatchedContacts={unmatchedContacts}
            autoSyncEnabled={autoSyncContactsEnabled}
            contactsSyncBusy={detectedContactsLoading !== null}
            showSyncBanner={!isGuestOrLoggedOut && autoSyncContactsEnabled && !syncBannerDismissed && syncedContactsTotal === 0}
            onDismissSyncBanner={() => {
              setSyncBannerDismissed(true);
              if (currentUser?.id) dismissContactSyncBanner(currentUser.id);
            }}
            onQuickSyncDeviceContacts={() => void handleDetectDeviceContacts()}
            onSendFriendRequest={(userId) => void handleSendFriendRequest(userId)}
            onAcceptRequest={(connId) => void handleAcceptRequest(connId)}
            onCopyInviteMessage={handleCopyInviteMessage}
            onSelectThread={(id, tKey) => {
              setSelectedPeerId(id);
              markThreadAsRead(tKey);
              setMobileThreadOpen(true);
              setActiveMessageActionsId(null);
            }}
            onOpenBroadcast={() => setOverlaySheet('targeted_broadcast')}
            onOpenContacts={() => setOverlaySheet('contacts')}
            onOpenNewGroup={() => setIsNewGroupOpen(true)}
            onSyncOutbox={() => void handleManualSyncOutbox()}
            onOpenNetworkInspector={() => {
              setInspectorTab('network');
              setInspectorOpen(true);
            }}
          />

          {/* CENTER PANE: ACTIVE CONVERSATION */}
          <section
            className={`flex-1 flex flex-col relative min-w-0 min-h-0 bg-slate-50 dark:bg-slate-950 ${
              !mobileThreadOpen ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {selectedRoom || selectedPeer ? (
              <>
                <ChatThreadHeader
                  selectedRoom={selectedRoom}
                  selectedPeer={selectedPeer}
                  selectedPeerId={selectedPeerId}
                  isGuestOrLoggedOut={isGuestOrLoggedOut}
                  isTypingInCurrentThread={isTypingInCurrentThread}
                  typingSenderName={typingBanner?.senderName}
                  onlineUserIds={onlineUserIds}
                  audienceBarOpen={audienceBarOpen}
                  audienceMode={audienceMode}
                  targetAddress={targetAddress}
                  targetInterests={targetInterests}
                  isSummarizingThread={isSummarizingThread}
                  threadSearchOpen={threadSearchOpen}
                  inspectorOpen={inspectorOpen}
                  moreMenuOpen={moreMenuOpen}
                  starredOnlyFilter={starredOnlyFilter}
                  isPinnedThread={pinnedIds.includes(selectedPeerId)}
                  isMutedThread={mutedIds.includes(selectedPeerId)}
                  onMobileBack={() => setMobileThreadOpen(false)}
                  onToggleInspector={() => setInspectorOpen((v) => !v)}
                  onToggleAudienceBar={() => setAudienceBarOpen((v) => !v)}
                  onVoiceCall={() => openWhatsAppChatCall('voice')}
                  onVideoCall={() => openWhatsAppChatCall('video')}
                  onSummarizeThread={() => void handleSummarizeThread()}
                  onPrivateAlarm={() => void handlePrivateDoctorMentorEscalation()}
                  onToggleThreadSearch={() => {
                    setThreadSearchOpen((v) => !v);
                    if (threadSearchOpen) setThreadSearchQuery('');
                  }}
                  onToggleMoreMenu={() => setMoreMenuOpen((v) => !v)}
                  onCloseMoreMenu={() => setMoreMenuOpen(false)}
                  onToggleStarredOnly={() => setStarredOnlyFilter((v) => !v)}
                  onTogglePinThread={() => setPinnedIds(togglePinThread(selectedPeerId))}
                  onToggleMuteThread={() => {
                    const next = toggleMutedThreadId(selectedPeerId);
                    setMutedIds(next);
                    onShowToast?.(
                      next.includes(selectedPeerId) ? 'Thread notifications muted.' : 'Thread notifications enabled.',
                      'info'
                    );
                  }}
                  onExportTranscript={handleExportTranscript}
                  onOpenContacts={() => setOverlaySheet('contacts')}
                  onBlockPeer={() => selectedPeer && void handleManualBlock(selectedPeer.id)}
                />

                {/* Collapsible Address & Interest Delivery Bar */}
                {selectedRoom && audienceBarOpen && !isGuestOrLoggedOut && (
                  <div className="relative z-20 px-4 py-3 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#e9edef] dark:border-[#2a3942] space-y-2.5 text-xs shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#111b21] dark:text-[#e9edef] flex items-center gap-1.5">
                        <MapPin size={14} className="text-[#00a884]" />
                        <span>Deliver by Address &amp; Interest</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-1">
                        {[
                          { id: 'channel_all' as const, label: 'All Members' },
                          { id: 'address_match' as const, label: 'By Address' },
                          { id: 'interest_match' as const, label: 'By Interest' },
                          { id: 'address_and_interest' as const, label: 'Address + Interest' }
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setAudienceMode(m.id)}
                            className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer ${
                              audienceMode === m.id
                                ? 'bg-[#008069] text-white'
                                : 'bg-white dark:bg-[#2a3942] text-[#54656f] dark:text-[#aebac1]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {audienceMode !== 'channel_all' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        {(audienceMode === 'address_match' || audienceMode === 'address_and_interest') && (
                          <div>
                            <label className="block text-[11px] text-[#667781] dark:text-[#8696a0] mb-1">
                              Target Address / District
                            </label>
                            <input
                              type="text"
                              value={targetAddress}
                              onChange={(e) => setTargetAddress(e.target.value)}
                              placeholder="e.g. Kampala, Gulu, Mbale"
                              className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#2a3942] text-xs text-[#111b21] dark:text-[#e9edef] focus:outline-none"
                            />
                          </div>
                        )}
                        {(audienceMode === 'interest_match' || audienceMode === 'address_and_interest') && (
                          <div>
                            <label className="block text-[11px] text-[#667781] dark:text-[#8696a0] mb-1">
                              Interest Tags ({targetInterests.length} active)
                            </label>
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={customInterestInput}
                                onChange={(e) => setCustomInterestInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && customInterestInput.trim()) {
                                    e.preventDefault();
                                    toggleTargetInterest(customInterestInput, targetInterests, setTargetInterests);
                                    setCustomInterestInput('');
                                  }
                                }}
                                placeholder="Add interest & press Enter"
                                className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-[#2a3942] text-xs text-[#111b21] dark:text-[#e9edef] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (customInterestInput.trim()) {
                                    toggleTargetInterest(customInterestInput, targetInterests, setTargetInterests);
                                    setCustomInterestInput('');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#008069] text-white font-semibold cursor-pointer"
                              >
                                Add
                              </button>
                            </div>
                          </div>
                        )}
                        {(audienceMode === 'interest_match' || audienceMode === 'address_and_interest') && (
                          <div className="sm:col-span-2 flex flex-wrap gap-1.5">
                            {Array.from(new Set([...myInterests, ...COMMON_HEALTH_INTERESTS.slice(0, 7)])).map((tag) => {
                              const active = targetInterests.some((t) => t.toLowerCase() === tag.toLowerCase());
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => toggleTargetInterest(tag, targetInterests, setTargetInterests)}
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] cursor-pointer ${
                                    active
                                      ? 'bg-[#d9fdd3] dark:bg-[#005c4b] text-[#008069] dark:text-[#25d366] font-semibold'
                                      : 'bg-white dark:bg-[#2a3942] text-[#54656f] dark:text-[#aebac1]'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <div className="sm:col-span-2 text-[11px] text-[#008069] dark:text-[#00a884] font-semibold">
                          Will reach {audiencePreview.matchedCount} registered user(s)
                          {audiencePreview.recipients.length > 0 &&
                            ` (${audiencePreview.recipients
                              .slice(0, 4)
                              .map((r) => r.displayName)
                              .join(', ')}${audiencePreview.recipients.length > 4 ? '…' : ''})`}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* In-Chat Search Bar */}
                {threadSearchOpen && (
                  <div className="relative z-10 px-4 py-2 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#e9edef] dark:border-[#2a3942] flex items-center gap-2 shrink-0">
                    <Search size={14} className="text-[#54656f] dark:text-[#aebac1] shrink-0" />
                    <input
                      type="text"
                      autoFocus
                      value={threadSearchQuery}
                      onChange={(e) => setThreadSearchQuery(e.target.value)}
                      placeholder="Search within chat..."
                      className="flex-1 text-xs bg-white dark:bg-[#2a3942] px-3 py-1.5 rounded-lg text-[#111b21] dark:text-[#e9edef] focus:outline-none"
                    />
                    {threadSearchQuery && (
                      <span className="text-[11px] text-[#667781] dark:text-[#8696a0] tabular-nums shrink-0">
                        {displayedMessages.length} match(es)
                      </span>
                    )}
                    {threadSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setThreadSearchQuery('')}
                        className="text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                )}

                {/* Inline Profile Setup Bar */}
                {needsNewUserSetup && (
                  <form
                    onSubmit={handleSaveQuickSetup}
                    className="relative z-10 px-4 py-2 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#e9edef] dark:border-[#2a3942] flex flex-wrap items-center gap-2 text-xs shrink-0"
                  >
                    <span className="font-semibold text-[#111b21] dark:text-[#e9edef] whitespace-nowrap">
                      Finish setup:
                    </span>
                    <input
                      type="text"
                      value={setupAddress}
                      onChange={(e) => setSetupAddress(e.target.value)}
                      placeholder="District / Address"
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#2a3942] text-[#111b21] dark:text-[#e9edef] focus:outline-none w-32 sm:w-36"
                    />
                    <input
                      type="text"
                      value={setupMentorName}
                      onChange={(e) => setSetupMentorName(e.target.value)}
                      placeholder="Mentor name"
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#2a3942] text-[#111b21] dark:text-[#e9edef] focus:outline-none w-32 sm:w-36"
                    />
                    <input
                      type="tel"
                      value={setupMentorPhone}
                      onChange={(e) => setSetupMentorPhone(e.target.value)}
                      placeholder="Mentor phone"
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#2a3942] text-[#111b21] dark:text-[#e9edef] focus:outline-none w-32 sm:w-36"
                    />
                    <button
                      type="submit"
                      disabled={isSavingSetup}
                      className="px-3 py-1 rounded-lg bg-[#008069] hover:bg-[#017561] text-white font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      {isSavingSetup ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupDismissed(true)}
                      aria-label="Dismiss setup bar"
                      className="ml-auto p-1 text-[#54656f] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </form>
                )}

                {/* Smart Thread Summary Banner */}
                {threadSummaryText && (
                  <div className="relative z-10 px-4 py-2.5 bg-[#e7fce3] dark:bg-[#182229] border-b border-[#d1d7db] dark:border-[#2a3942] flex items-start justify-between gap-2 text-xs shrink-0">
                    <div className="flex items-start gap-2 min-w-0">
                      <Sparkles size={14} className="text-[#008069] dark:text-[#00a884] shrink-0 mt-0.5" />
                      <p className="text-[#111b21] dark:text-[#e9edef] leading-snug">{threadSummaryText}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setThreadSummaryText(null)}
                      className="text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white cursor-pointer shrink-0"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Pinned Message Banner */}
                {currentPinnedMessage && (
                  <div className="relative z-10 px-4 py-2 bg-white/95 dark:bg-[#202c33]/95 border-b border-[#e9edef] dark:border-[#2a3942] flex items-center justify-between gap-2 text-xs shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById(`chat-msg-${currentPinnedMessage.id}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                      }
                      className="flex items-center gap-2 min-w-0 text-left cursor-pointer hover:text-[#008069] dark:hover:text-[#00a884]"
                    >
                      <Pin size={12} className="text-[#00a884] shrink-0" />
                      <span className="truncate text-[#111b21] dark:text-[#e9edef]">
                        <strong className="mr-1 text-[#008069] dark:text-[#00a884]">{currentPinnedMessage.senderName}:</strong>
                        {currentPinnedMessage.content}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPinnedMsgMap(togglePinnedThreadMessage(currentThreadKey, null))}
                      className="text-[11px] font-semibold text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white cursor-pointer shrink-0"
                    >
                      Unpin
                    </button>
                  </div>
                )}

                {/* Message Stream */}
                <ChatMessageList
                  selectedRoom={selectedRoom}
                  selectedPeer={selectedPeer}
                  myLocalId={myLocalId}
                  currentThreadKey={currentThreadKey}
                  threadBlockedInfo={threadBlockedInfo}
                  displayedMessages={displayedMessages}
                  starredOnlyFilter={starredOnlyFilter}
                  threadSearchQuery={threadSearchQuery}
                  currentPinnedMessage={currentPinnedMessage}
                  reactionsMap={reactionsMap}
                  starredIds={starredIds}
                  pollVotesMap={pollVotesMap}
                  activeMessageActionsId={activeMessageActionsId}
                  reactionPickerMsgId={reactionPickerMsgId}
                  translatedMessagesMap={translatedMessagesMap}
                  translatingMessageId={translatingMessageId}
                  chatVoiceTargetLang={chatVoiceTargetLang}
                  speakingMessageId={speakingMessageId}
                  isTypingInCurrentThread={isTypingInCurrentThread}
                  typingSenderName={typingBanner?.senderName}
                  requestNoteMap={requestNoteMap}
                  actionLoadingId={actionLoadingId}
                  messagesEndRef={messagesEndRef}
                  onRequestNoteChange={(peerId, val) => setRequestNoteMap((p) => ({ ...p, [peerId]: val }))}
                  onSendFriendRequest={(peerId) => void handleSendFriendRequest(peerId)}
                  onAcceptRequest={(connId) => void handleAcceptRequest(connId)}
                  onDeclineRequest={(connId) => void handleDeclineRequest(connId)}
                  onUnblockPeer={async (connId) => {
                    await api.connections.unblock(connId);
                    onShowToast?.('Contact unblocked.', 'success');
                    await loadDirectoryAndAnalytics();
                    await loadMessages();
                  }}
                  onSetActiveMessageActionsId={setActiveMessageActionsId}
                  onSetReactionPickerMsgId={setReactionPickerMsgId}
                  onReplyTo={(quote) => {
                    setReplyingTo(quote);
                    setActiveMessageActionsId(null);
                  }}
                  onToggleReaction={(msgId, emoji) => {
                    setReactionsMap(toggleMessageReaction(msgId, emoji, myLocalId));
                    setReactionPickerMsgId(null);
                    setActiveMessageActionsId(null);
                  }}
                  onToggleStar={(msgId) => {
                    setStarredIds(toggleStarredMessageId(msgId));
                    setActiveMessageActionsId(null);
                  }}
                  onTranslateMessage={(msgId, text) => void handleTranslateChatMessage(msgId, text)}
                  onTogglePinMessage={(entry) => {
                    if (!currentThreadKey) return;
                    setPinnedMsgMap(togglePinnedThreadMessage(currentThreadKey, entry));
                    setActiveMessageActionsId(null);
                  }}
                  onCastPollVote={(pollId, optionIdx) => setPollVotesMap(castPollVote(pollId, myLocalId, optionIdx))}
                  onCopyMessage={(text) => {
                    void navigator.clipboard?.writeText(text);
                    onShowToast?.('Message copied.', 'info');
                    setActiveMessageActionsId(null);
                  }}
                  onSpeakMessage={handleSpeakMessage}
                  onHideMessageLocally={(msgId) => {
                    setHiddenMessageIds(hideMessageLocally(msgId));
                    setActiveMessageActionsId(null);
                    onShowToast?.('Message removed from view.', 'info');
                  }}
                  onOpenImagePreview={setImagePreview}
                />

                {/* Composer */}
                {(selectedRoom ||
                  (selectedPeer && selectedPeer.connectionStatus === 'accepted' && !threadBlockedInfo.blocked)) && (
                  <ChatComposer
                    selectedRoom={Boolean(selectedRoom)}
                    isGuestOrLoggedOut={isGuestOrLoggedOut}
                    messageText={messageText}
                    messageSubject={messageSubject}
                    replyingTo={replyingTo}
                    pendingAttachment={pendingAttachment}
                    attachMenuOpen={attachMenuOpen}
                    showPollComposer={showPollComposer}
                    pollQuestion={pollQuestion}
                    pollOptions={pollOptions}
                    smartReplyChips={smartReplyChips}
                    deliveryChannel={deliveryChannel}
                    messagePriority={messagePriority}
                    estSegments={estSegments}
                    isSending={isSending}
                    isDictating={isDictating}
                    isClipTranscribing={isClipTranscribing}
                    chatVoiceTargetLang={chatVoiceTargetLang}
                    autoTranslateVoiceInput={autoTranslateVoiceInput}
                    onSubmit={handleSendChatOrSms}
                    onMessageTextChange={updateMessageTextWithDraft}
                    onMessageSubjectChange={setMessageSubject}
                    onBlurTyping={() => emitComposerTyping(false)}
                    onClearReply={() => setReplyingTo(null)}
                    onToggleAttachMenu={() => setAttachMenuOpen((v) => !v)}
                    onSelectFileAttachment={(file) => void handleSelectFileAttachment(file)}
                    onClearPendingAttachment={() => setPendingAttachment(null)}
                    onQuickSharePrescription={() => {
                      handleQuickSharePrescriptionCard();
                      setAttachMenuOpen(false);
                    }}
                    onQuickShareVitals={() => {
                      handleQuickShareVitalsCard();
                      setAttachMenuOpen(false);
                    }}
                    onQuickCheckIn={() => {
                      setMessageSubject('Check-in');
                      updateMessageTextWithDraft('All stable — sharing quick status update.');
                      setAttachMenuOpen(false);
                    }}
                    onPrivateAlarm={() => {
                      setAttachMenuOpen(false);
                      void handlePrivateDoctorMentorEscalation();
                    }}
                    onTogglePollComposer={() => {
                      setShowPollComposer((v) => !v);
                      setAttachMenuOpen(false);
                    }}
                    onPollQuestionChange={setPollQuestion}
                    onPollOptionsChange={setPollOptions}
                    onPublishPoll={() => void handlePublishPoll()}
                    onCycleDeliveryChannel={() =>
                      setDeliveryChannel((prev) =>
                        prev === 'mesh_only' ? 'mesh_and_sms' : prev === 'mesh_and_sms' ? 'sms_only' : 'mesh_only'
                      )
                    }
                    onCyclePriority={() =>
                      setMessagePriority((p) =>
                        p === 'normal' ? 'urgent' : p === 'urgent' ? 'stat_emergency' : 'normal'
                      )
                    }
                    onSelectSmartReply={updateMessageTextWithDraft}
                    onVoiceLangChange={setChatVoiceTargetLang}
                    onToggleAutoTranslateVoice={() => setAutoTranslateVoiceInput((v) => !v)}
                    onToggleDictation={() => void handleToggleDictation()}
                  />
                )}
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50 dark:bg-slate-950 space-y-5 relative">
                <div className="w-20 h-20 rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-900/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                  <MessageSquare size={36} />
                </div>
                <div className="space-y-2 max-w-md">
                  <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
                    Doctorian Care Messenger
                  </h2>
                  <p className="text-[13.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Connect with patients, clinicians, and family contacts using secure messages, voice notes, polls,
                    and HD audio or video calls.
                  </p>
                </div>
                {!isGuestOrLoggedOut && (
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setOverlaySheet('contacts')}
                      className="px-4 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer hover:border-teal-500 transition-colors"
                    >
                      <UserPlus size={14} className="text-teal-600 dark:text-teal-400" />
                      <span>{syncedContactsTotal > 0 ? `Contacts (${syncedContactsTotal})` : 'Sync Contacts'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsNewGroupOpen(true)}
                      className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Plus size={14} />
                      <span>New Group</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInspectorTab('network');
                        setInspectorOpen(true);
                      }}
                      className="px-4 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer hover:border-teal-500 transition-colors"
                    >
                      <PanelRight size={14} className="text-teal-600 dark:text-teal-400" />
                      <span>Sync &amp; Nearby</span>
                    </button>
                  </div>
                )}
                <div className="absolute bottom-6 flex items-center gap-1.5 text-[11.5px] text-slate-400 dark:text-slate-500">
                  <Lock size={12} />
                  <span>Private conversations scoped strictly to your signed-in account</span>
                </div>
              </div>
            )}
          </section>

          {/* RIGHT PANE: COLLAPSIBLE DETAILS & NETWORK INSPECTOR */}
          <ChatDetailsDrawer
            open={inspectorOpen}
            activeTab={inspectorTab}
            onTabChange={setInspectorTab}
            onClose={() => setInspectorOpen(false)}
            selectedRoom={selectedRoom}
            selectedPeer={selectedPeer}
            myLocalId={myLocalId}
            myDisplayName={currentUser?.displayName || 'You'}
            isGuestOrLoggedOut={isGuestOrLoggedOut}
            accounts={accounts}
            messages={messages}
            starredIds={starredIds}
            currentPinnedMessage={currentPinnedMessage}
            isMutedThread={mutedIds.includes(selectedPeerId)}
            addMemberUserId={addMemberUserId}
            memberActionBusyId={memberActionBusyId}
            outboxItems={outboxItems}
            isSyncingOutbox={isSyncingOutbox}
            wsConnected={wsConnected}
            wsLatencyMs={wsLatencyMs}
            connectedP2PCount={connectedP2PCount}
            p2pPeers={p2pPeers}
            p2pHostPeerId={p2pHostPeerId}
            p2pOfferCode={p2pOfferCode}
            p2pRemoteOfferInput={p2pRemoteOfferInput}
            p2pAnswerCode={p2pAnswerCode}
            p2pRemoteAnswerInput={p2pRemoteAnswerInput}
            p2pBusy={p2pBusy}
            syncedContactsCount={syncedContactsTotal}
            lastContactsSyncAt={lastContactsSyncAt}
            autoSyncContactsEnabled={autoSyncContactsEnabled}
            onToggleAutoSyncContacts={handleToggleAutoSyncContacts}
            onOpenContactsManager={() => setOverlaySheet('contacts')}
            onCopyInvite={() => {
              const shareCode = selectedRoom
                ? `Doctorian Group: ${selectedRoom.name} (${selectedRoom.channel})`
                : `Doctorian Contact: ${selectedPeer?.displayName}`;
              void navigator.clipboard?.writeText(shareCode);
              onShowToast?.('Invite copied.', 'success');
            }}
            onInspectDossier={(patientId) => void handleInspectPatientDossier(patientId)}
            onExportTranscript={handleExportTranscript}
            onToggleMuteThread={() => {
              const next = toggleMutedThreadId(selectedPeerId);
              setMutedIds(next);
              onShowToast?.(
                next.includes(selectedPeerId) ? 'Thread notifications muted.' : 'Thread notifications enabled.',
                'info'
              );
            }}
            onSyncOutbox={() => void handleManualSyncOutbox()}
            onLeaveOrRemoveMember={(userId) => void handleRemoveOrLeaveGroupMember(userId)}
            onAddMemberUserIdChange={setAddMemberUserId}
            onAddMembersToGroup={(ids) => void handleAddMembersToSelectedGroup(ids)}
            onUnpinMessage={() =>
              currentThreadKey && setPinnedMsgMap(togglePinnedThreadMessage(currentThreadKey, null))
            }
            onJumpToMessage={(msgId) => {
              document.getElementById(`chat-msg-${msgId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            onOpenImagePreview={setImagePreview}
            onCreateOffer={async () => {
              setP2pBusy(true);
              try {
                const res = await createOfflinePeerOffer(currentUser?.displayName || 'Host');
                setP2pHostPeerId(res.peerId);
                setP2pOfferCode(res.offerCode);
                onShowToast?.('Offer generated.', 'success');
              } catch (err: any) {
                onShowToast?.(err?.message || 'P2P unavailable', 'error');
              } finally {
                setP2pBusy(false);
              }
            }}
            onCopyOffer={() => {
              void navigator.clipboard.writeText(p2pOfferCode);
              onShowToast?.('Offer copied.', 'info');
            }}
            onRemoteAnswerChange={setP2pRemoteAnswerInput}
            onCompleteAnswer={async () => {
              if (!p2pHostPeerId) return;
              setP2pBusy(true);
              try {
                await completeOfflinePeerAnswer(p2pHostPeerId, p2pRemoteAnswerInput);
                setP2pRemoteAnswerInput('');
                refreshOfflineTelemetry();
                onShowToast?.('Nearby device connected.', 'success');
              } catch (err: any) {
                onShowToast?.(err?.message || 'Invalid answer', 'error');
              } finally {
                setP2pBusy(false);
              }
            }}
            onRemoteOfferChange={setP2pRemoteOfferInput}
            onGenerateAnswer={async () => {
              setP2pBusy(true);
              try {
                const res = await acceptOfflinePeerOfferAndCreateAnswer(
                  p2pRemoteOfferInput,
                  currentUser?.displayName || 'Peer'
                );
                setP2pAnswerCode(res.answerCode);
                setP2pRemoteOfferInput('');
                refreshOfflineTelemetry();
                onShowToast?.('Answer code ready.', 'success');
              } catch (err: any) {
                onShowToast?.(err?.message || 'Invalid offer', 'error');
              } finally {
                setP2pBusy(false);
              }
            }}
            onCopyAnswer={() => {
              void navigator.clipboard.writeText(p2pAnswerCode);
              onShowToast?.('Answer copied.', 'info');
            }}
            onDisconnectPeer={(peerId) => disconnectOfflinePeer(peerId)}
          />
        </div>
      </div>

      {/* MODALS & LIGHTBOX */}
      <ChatModals
        overlaySheet={overlaySheet}
        onCloseOverlay={() => setOverlaySheet('none')}
        isGuestOrLoggedOut={isGuestOrLoggedOut}
        myDisplayName={currentUser?.displayName}
        summary={summary}
        contactsSearch={contactsSearch}
        onContactsSearchChange={setContactsSearch}
        detectedContactsLoading={detectedContactsLoading}
        gmailContactsConnected={gmailContactsConnected}
        contactsNotice={contactsNotice}
        syncedContactsTotal={syncedContactsTotal}
        lastContactsSyncAt={lastContactsSyncAt}
        autoSyncContactsEnabled={autoSyncContactsEnabled}
        onToggleAutoSyncContacts={handleToggleAutoSyncContacts}
        onClearAllSyncedContacts={() => void handleClearAllSyncedContacts()}
        onRemoveSyncedContact={(contactId) => void handleRemoveSyncedContact(contactId)}
        onAddManualContact={handleAddManualContact}
        onCopyInviteMessage={handleCopyInviteMessage}
        matchedContactUsers={matchedContactUsers}
        unmatchedContacts={unmatchedContacts}
        filteredDirectory={filteredDirectory}
        selectedRoom={selectedRoom}
        actionLoadingId={actionLoadingId}
        memberActionBusyId={memberActionBusyId}
        onDetectDeviceContacts={() => void handleDetectDeviceContacts()}
        onImportVcfFile={(e) => void handleImportVcfFile(e)}
        onImportCsvFile={(e) => void handleImportCsvFile(e)}
        onConnectGoogleContacts={() => void handleConnectGoogleContacts()}
        onSelectPeerFromModal={(userId) => {
          setSelectedPeerId(userId);
          setMobileThreadOpen(true);
          setOverlaySheet('none');
        }}
        onAcceptRequest={(connId) => void handleAcceptRequest(connId)}
        onDeclineRequest={(connId) => void handleDeclineRequest(connId)}
        onSendFriendRequest={(userId) => void handleSendFriendRequest(userId)}
        onAddMembersToSelectedGroup={(ids) => void handleAddMembersToSelectedGroup(ids)}
        myInterests={myInterests}
        broadcastAudienceMode={broadcastAudienceMode}
        onBroadcastAudienceModeChange={setBroadcastAudienceMode}
        broadcastAddress={broadcastAddress}
        onBroadcastAddressChange={setBroadcastAddress}
        broadcastInterests={broadcastInterests}
        onToggleBroadcastInterest={(tag) => toggleTargetInterest(tag, broadcastInterests, setBroadcastInterests)}
        broadcastMessage={broadcastMessage}
        onBroadcastMessageChange={setBroadcastMessage}
        broadcastAlsoSms={broadcastAlsoSms}
        onBroadcastAlsoSmsChange={setBroadcastAlsoSms}
        broadcastPreviewCount={broadcastPreviewCount}
        mySmsCredits={smsStats.mySmsCredits}
        isBroadcasting={isBroadcasting}
        onSubmitBroadcast={handleSendTargetedBroadcast}
        isNewGroupOpen={isNewGroupOpen}
        onCloseNewGroup={() => setIsNewGroupOpen(false)}
        newGroupForm={newGroupForm}
        onNewGroupFormChange={setNewGroupForm}
        newGroupMemberIds={newGroupMemberIds}
        onToggleNewGroupMember={(id) =>
          setNewGroupMemberIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
        }
        newGroupMemberSearch={newGroupMemberSearch}
        onNewGroupMemberSearchChange={setNewGroupMemberSearch}
        accounts={accounts}
        isCreatingGroup={isCreatingGroup}
        onSubmitCreateGroup={handleCreateGroupRoom}
        onSwitchToContactsModal={() => {
          setIsNewGroupOpen(false);
          setOverlaySheet('contacts');
        }}
        dossierModal={dossierModal}
        onCloseDossier={() => setDossierModal({ open: false, loading: false })}
        imagePreview={imagePreview}
        onCloseImagePreview={() => setImagePreview(null)}
      />

      {/* DEDICATED WHATSAPP VOICE & VIDEO CALL MODAL */}
      {chatCallSession?.open && (
        <WhatsAppChatCallModal
          isOpen={chatCallSession.open}
          initialMode={chatCallSession.mode}
          roomId={chatCallSession.roomId}
          peerId={chatCallSession.peerId}
          peerName={chatCallSession.peerName}
          peerSubtitle={chatCallSession.peerSubtitle}
          peerAvatar={chatCallSession.peerAvatar}
          isGroup={chatCallSession.isGroup}
          myDisplayName={currentUser?.displayName || 'Me'}
          isIncomingAccept={chatCallSession.isIncomingAccept}
          onClose={() => setChatCallSession(null)}
          onCallEndedSummary={(summaryText) => {
            onShowToast?.(summaryText, 'info');
          }}
        />
      )}
    </div>
  );
};
