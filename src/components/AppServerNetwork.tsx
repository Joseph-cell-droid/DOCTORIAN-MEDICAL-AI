import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquare,
  Send,
  Search,
  Check,
  CheckCheck,
  RefreshCw,
  UserPlus,
  Lock,
  ShieldAlert,
  Ban,
  FileHeart,
  CheckCircle2,
  X,
  Megaphone,
  Wifi,
  WifiOff,
  Clock,
  Link2,
  Copy,
  Smartphone,
  Plus,
  Users,
  ArrowLeft,
  Pill,
  Activity,
  Phone,
  Video,
  Reply,
  Pin,
  PinOff,
  HeartPulse,
  BarChart2,
  Mic,
  MicOff,
  Star,
  SmilePlus,
  MoreVertical,
  MapPin,
  Tag,
  Paperclip,
  Languages,
  Sparkles,
  PhoneCall,
  Upload,
  UserMinus,
  UserCheck
} from 'lucide-react';
import { SUPPORTED_LANGUAGES, getAppLanguage, normalizeLanguageCode } from '../utils/translations';
import {
  getSpeechLocaleForLanguage,
  isWebSpeechRecognitionAvailable,
  startAudioClipRecorder,
  translateClinicalSpeechText,
  type RecorderSessionHandle
} from '../utils/voiceTranslator';
import { QRCodeSVG } from 'qrcode.react';
import { api, User, NetworkMessage } from '../api';
import { connectGoogleContacts, getGoogleContactsAccessToken } from '../firebase';
import {
  isDeviceContactPickerSupported,
  pickDeviceContacts,
  parseVcardContacts,
  fetchGoogleContactsWithToken,
  type DetectedContact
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
  buildNativeSmsLink,
  loadCachedRoomList,
  removeRoomFromLocalCache,
  getThreadLastMessage,
  resolveThreadKeyForPeerOrRoom,
  getThreadUnreadCounts,
  markThreadAsRead,
  getPinnedThreadIds,
  togglePinThread,
  sendP2PTypingIndicator,
  type AudienceRoutingMode,
  type CommRoomSummary,
  type CommOutboxItem,
  type OfflineCommMessage
} from '../utils/offlineCommServer';
import { loadMultiAccountPrescriptions } from '../utils/prescriptionOfflineEngine';
import {
  SMART_REACTION_EMOJIS,
  loadMessageReactions,
  toggleMessageReaction,
  loadPinnedThreadMessages,
  togglePinnedThreadMessage,
  loadStarredMessageIds,
  toggleStarredMessageId,
  loadPollVotes,
  castPollVote,
  encodePollMessage,
  parsePollMessage,
  computeSmartReplyChips,
  buildLocalThreadSummary,
  formatConditionVitalsSnapshot,
  formatChatDayDivider,
  type PinnedMessageEntry
} from '../utils/groupChatSmartFeatures';

interface AppServerNetworkProps {
  currentUser: User | null;
  onUpdateUser?: (user: User) => void;
  onNavigate?: (view: string, opts?: { billingTab?: 'protocols' | 'storage' | 'sms' | 'ledger' }) => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type OverlaySheet = 'none' | 'contacts' | 'targeted_broadcast' | 'info_and_sync';

const COMMON_HEALTH_INTERESTS = [
  'General Medicine',
  'Maternal & Family',
  'Pediatrics',
  'Community Health',
  'Internal Medicine',
  'Infectious Diseases',
  'Malaria & Fever',
  'Respiratory Care',
  'Emergency Dispatch',
  'Pharmacy & Medication',
  'Diagnostics & Lab'
];

export const AppServerNetwork: React.FC<AppServerNetworkProps> = ({
  currentUser,
  onUpdateUser,
  onNavigate,
  onShowToast
}) => {
  const [overlaySheet, setOverlaySheet] = useState<OverlaySheet>('none');
  const [accounts, setAccounts] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    totalAccounts: 0,
    connectedCount: 0,
    pendingIncoming: 0,
    blockedCount: 0
  });
  const [smsStats, setSmsStats] = useState<{
    mySmsCredits: number;
  }>({
    mySmsCredits: currentUser?.smsCredits ?? 25
  });

  const [selectedPeerId, setSelectedPeerId] = useState<string>('');
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'groups' | 'contacts' | 'nearby'>('all');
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
  const [deliveryChannel, setDeliveryChannel] = useState<'mesh_only' | 'mesh_and_sms' | 'sms_only'>('mesh_only');
  const [messagePriority, setMessagePriority] = useState<'normal' | 'urgent' | 'stat_emergency'>('normal');
  const [isSending, setIsSending] = useState(false);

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

  // Targeted Community Broadcast Modal State (reaches all matching users by Address + Interest)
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

  // Create Group Modal State (with default Address & Interest targeting + member picker)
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

  // Device & Gmail Contacts Detection State
  const [detectedContactsLoading, setDetectedContactsLoading] = useState<'device' | 'vcf' | 'gmail' | null>(null);
  const [matchedContactUsers, setMatchedContactUsers] = useState<Array<{
    userId: string;
    displayName: string;
    role: string;
    photoURL?: string | null;
    address?: string | null;
    interests?: string[];
    isOnline?: boolean;
    matchedVia: 'email' | 'phone';
    matchedValue: string;
    contactName?: string;
    connectionStatus?: string;
    connectionId?: string | null;
  }>>([]);
  const [unmatchedContacts, setUnmatchedContacts] = useState<Array<{ name: string; phones: string[]; emails: string[] }>>([]);
  const [contactsNotice, setContactsNotice] = useState<string | null>(null);
  const [gmailContactsConnected, setGmailContactsConnected] = useState<boolean>(() => Boolean(getGoogleContactsAccessToken()));
  const vcfInputRef = useRef<HTMLInputElement | null>(null);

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

  // Clean WhatsApp Chat Interactive Controls
  const [replyingTo, setReplyingTo] = useState<{ id: string; senderName: string; content: string } | null>(null);
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState('');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [activeMessageActionsId, setActiveMessageActionsId] = useState<string | null>(null);
  const [typingBanner, setTypingBanner] = useState<{ senderName: string; channel: string; targetUserId?: string | null; ts: number } | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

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
    };
  }, []);

  // Registered patient conditions & quick onboarding bar for newly registered users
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
  const [p2pPeers, setP2pPeers] = useState<Array<{ id: string; label: string; state: string; connectedAt?: string }>>(() => getOfflineP2PPeers());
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

  // Clean state hygiene when switching accounts or signing up a newly registered user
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
      // Preserve offline cached state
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

  // Live audience preview whenever Address & Interest targeting changes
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
    if (!selectedPeerId) return;
    const tKey = resolveThreadKeyForPeerOrRoom(selectedPeerId, myLocalId);
    markThreadAsRead(tKey);
    setUnreadCounts(getThreadUnreadCounts());
    setReplyingTo(null);
    setMoreMenuOpen(false);
    setReactionPickerMsgId(null);
    setStarredOnlyFilter(false);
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

  const runContactMatch = async (detected: DetectedContact[], sourceLabel: string) => {
    if (detected.length === 0) {
      setContactsNotice(`No contacts with phone numbers or emails were found from ${sourceLabel}.`);
      return;
    }
    const res = await api.comm.matchContacts(detected);
    setMatchedContactUsers(res.matches || []);
    setUnmatchedContacts(res.unmatched || []);
    const msg = `Scanned ${res.totalChecked} contact(s) from ${sourceLabel}: ${res.matches.length} registered on Doctorian.`;
    setContactsNotice(msg);
    onShowToast?.(msg, res.matches.length > 0 ? 'success' : 'info');
  };

  const handleDetectDeviceContacts = async () => {
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to match contacts.', 'info');
      return;
    }
    if (!isDeviceContactPickerSupported()) {
      setContactsNotice('Direct browser Contact Picker is available on supported mobile browsers. Use "Import .VCF" to load exported phone contacts on this browser.');
      vcfInputRef.current?.click();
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
        onShowToast?.(err?.message || 'Device contacts read cancelled or unavailable.', 'error');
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
      onShowToast?.('Sign in with a registered account to match contacts.', 'info');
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

  const handleConnectGoogleContacts = async () => {
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to sync Gmail Contacts.', 'info');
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
      await runContactMatch(googleContacts, 'Gmail Contacts');
    } catch (err: any) {
      const errMsg = err?.message || 'Could not detect Gmail Contacts.';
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
    setMessageText(summaryLines);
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
    setMessageText(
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
            setMessageText((prev) => (prev ? `${prev.trim()} ${outputText}` : outputText));
            emitComposerTyping(true);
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
        rec.lang = autoTranslateVoiceInput && chatVoiceTargetLang !== 'English' ? 'en-US' : getSpeechLocaleForLanguage(chatVoiceTargetLang);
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
          setMessageText((prev) => (prev ? `${prev.trim()} ${inserted}` : inserted));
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

    // Universal audio clip recorder -> /api/ai/transcribe + translation fallback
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
    if (!messageText.trim() || (!selectedPeer && !selectedRoom)) return;
    setIsSending(true);
    emitComposerTyping(false);
    const cleanText = messageText.trim();
    const quotePayload = replyingTo ? { ...replyingTo } : undefined;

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
          messageType: 'text',
          priority: resolvedPriority,
          audienceMode,
          targetAddress: audienceMode === 'address_match' || audienceMode === 'address_and_interest' ? targetAddress : undefined,
          targetInterests: audienceMode === 'interest_match' || audienceMode === 'address_and_interest' ? targetInterests : undefined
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
        setMessageText('');
        setMessageSubject('');
        setReplyingTo(null);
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
          setMessageText('');
          setMessageSubject('');
          setReplyingTo(null);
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

      setMessageText('');
      setMessageSubject('');
      setReplyingTo(null);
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
        const connectedIds = res.matchedRecipients
          .filter((r) => r.id !== myLocalId)
          .map((r) => r.id);
        if (connectedIds.length > 0) {
          await api.sms.serverDispatch({
            recipientUserIds: connectedIds,
            subject: 'Group Update',
            message: broadcastMessage.trim()
          }).catch(() => {});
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

  const currentThreadKey = selectedPeerId ? resolveThreadKeyForPeerOrRoom(selectedPeerId, myLocalId) : '';
  const currentPinnedMessage = currentThreadKey ? pinnedMsgMap[currentThreadKey] : undefined;

  const displayedMessages = messages.filter((m) => {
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

  return (
    <div className="w-full min-h-[calc(100dvh-130px)] font-sans flex flex-col">
      <div className="w-full max-w-[1560px] mx-auto px-0 sm:px-4 py-0 sm:py-3 flex-1 flex flex-col gap-2">
        {isGuestOrLoggedOut && (
          <div className="mx-2 sm:mx-0 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <Lock size={14} className="shrink-0" />
              <span>Sign in to sync your address, interests, and direct messages.</span>
            </span>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="px-3 py-1 rounded-lg bg-[#008069] hover:bg-[#017561] text-white font-semibold cursor-pointer whitespace-nowrap"
              >
                Sign In
              </button>
            )}
          </div>
        )}

        {/* PLAIN WHATSAPP-STYLE SPLIT MESSENGER */}
        <div className="flex-1 flex min-w-0 min-h-[540px] lg:h-[calc(100dvh-144px)] sm:rounded-2xl overflow-hidden border-y sm:border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111b21] shadow-xs">
          {/* LEFT PANE: CHATS LIST */}
          <aside
            className={`w-full lg:w-[340px] xl:w-[370px] flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111b21] shrink-0 min-w-0 ${
              mobileThreadOpen ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {/* Organized WhatsApp Top Bar */}
            <div className="px-4 py-3 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                  Chat
                </h1>
                {myAddress && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {myAddress}{myInterests.length > 0 ? ` · ${myInterests[0]}` : ''}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {outboxItems.length > 0 && (
                  <button
                    type="button"
                    disabled={isSyncingOutbox}
                    onClick={() => void handleManualSyncOutbox()}
                    title="Sync pending messages"
                    className="h-9 px-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-amber-600 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer tabular-nums"
                  >
                    <RefreshCw size={15} className={isSyncingOutbox ? 'animate-spin' : ''} />
                    <span>{outboxItems.length}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOverlaySheet('targeted_broadcast')}
                  title="Send by Address & Interest"
                  className="w-9 h-9 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <Megaphone size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setOverlaySheet('contacts')}
                  title="Contacts & Requests"
                  className="relative w-9 h-9 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <UserPlus size={18} />
                  {summary.pendingIncoming > 0 && (
                    <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#00a884] text-white text-[10px] font-bold flex items-center justify-center">
                      {summary.pendingIncoming}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsNewGroupOpen(true)}
                  title="New Group"
                  className="w-9 h-9 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <Plus size={20} />
                </button>
              </div>
            </div>

            {/* Clean Search + Simple Filter Row */}
            <div className="px-3 pt-2.5 pb-2 space-y-2 border-b border-slate-100 dark:border-slate-800/80">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chats, address, or interest"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 text-xs">
                {[
                  { id: 'all' as const, label: 'All' },
                  { id: 'groups' as const, label: 'Groups' },
                  { id: 'contacts' as const, label: 'Direct' },
                  { id: 'nearby' as const, label: 'Nearby & Interests' }
                ].map((f) => {
                  const active = sidebarFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSidebarFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#d9fdd3] dark:bg-[#005c4b] text-[#008069] dark:text-[#d9fdd3]'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#202c33]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Flat Conversation List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredRooms.map((rm) => {
                const isSelected = selectedPeerId === rm.id;
                const tKey = resolveThreadKeyForPeerOrRoom(rm.id, myLocalId);
                const lastMsg = getThreadLastMessage(tKey);
                const unread = isSelected ? 0 : Number(unreadCounts[tKey] || 0);
                const isPinned = pinnedIds.includes(rm.id);
                return (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => {
                      setSelectedPeerId(rm.id);
                      markThreadAsRead(tKey);
                      setMobileThreadOpen(true);
                      setActiveMessageActionsId(null);
                    }}
                    className={`w-full px-3.5 py-3 text-left cursor-pointer flex items-center gap-3 transition-colors ${
                      isSelected
                        ? 'bg-[#f0f2f5] dark:bg-[#2a3942]'
                        : 'hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-full bg-[#00a884] text-white flex items-center justify-center shrink-0">
                      <Users size={19} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {rm.name}
                        </p>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                          {lastMsg
                            ? new Date(lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : ''}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {lastMsg
                            ? `${lastMsg.senderName}: ${lastMsg.content}`
                            : `${rm.memberCount || rm.members?.length || 1} member(s) · ${rm.description}`}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isPinned && <Pin size={12} className="text-slate-400" />}
                          {unread > 0 && (
                            <span className="min-w-[19px] h-[19px] px-1.5 rounded-full bg-[#00a884] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                              {unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}

              {sidebarFilter === 'groups' && filteredRooms.length === 0 && (
                <div className="px-4 py-8 text-center space-y-2.5">
                  <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 dark:bg-[#202c33] text-slate-500 dark:text-slate-300 flex items-center justify-center">
                    <Users size={18} />
                  </div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    No groups yet
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[230px] mx-auto">
                    Groups stay plain until you create one and add selected registered people.
                  </p>
                  {!isGuestOrLoggedOut && (
                    <button
                      type="button"
                      onClick={() => setIsNewGroupOpen(true)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#00a884] hover:bg-[#019675] text-white text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Plus size={14} />
                      <span>Create Group</span>
                    </button>
                  )}
                </div>
              )}

              {!isGuestOrLoggedOut &&
                filteredAccounts.map((acc) => {
                  const isSelected = selectedPeerId === acc.id;
                  const peerLiveOnline = Boolean(acc.isOnline || onlineUserIds.includes(acc.id));
                  const tKey = resolveThreadKeyForPeerOrRoom(acc.id, myLocalId);
                  const lastMsg = getThreadLastMessage(tKey);
                  const unread = isSelected ? 0 : Number(unreadCounts[tKey] || 0);
                  const isPinned = pinnedIds.includes(acc.id);
                  const accSubtitle = lastMsg
                    ? lastMsg.content
                    : [acc.address || acc.facility, Array.isArray(acc.interests) && acc.interests[0]]
                        .filter(Boolean)
                        .join(' · ') || acc.role;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setSelectedPeerId(acc.id);
                        markThreadAsRead(tKey);
                        setMobileThreadOpen(true);
                        setActiveMessageActionsId(null);
                      }}
                      className={`w-full px-3.5 py-3 text-left cursor-pointer flex items-center gap-3 transition-colors ${
                        isSelected
                          ? 'bg-[#f0f2f5] dark:bg-[#2a3942]'
                          : 'hover:bg-[#f5f6f6] dark:hover:bg-[#202c33]'
                      }`}
                    >
                      <div className="relative w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                        {acc.photoURL ? (
                          <img src={acc.photoURL} alt={acc.displayName} className="w-full h-full object-cover" />
                        ) : (
                          (acc.displayName || 'U').slice(0, 2).toUpperCase()
                        )}
                        {peerLiveOnline && (
                          <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#00a884] border-2 border-white dark:border-[#111b21]" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {acc.displayName}
                          </p>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                            {lastMsg
                              ? new Date(lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                              : peerLiveOnline
                              ? 'online'
                              : ''}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {accSubtitle}
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isPinned && <Pin size={12} className="text-slate-400" />}
                            {unread > 0 && (
                              <span className="min-w-[19px] h-[19px] px-1.5 rounded-full bg-[#00a884] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                                {unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}

              {sidebarFilter !== 'groups' && filteredRooms.length === 0 && (isGuestOrLoggedOut || filteredAccounts.length === 0) && (
                <div className="px-4 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  {isGuestOrLoggedOut
                    ? 'Sign in to view your groups and contacts.'
                    : 'No chats yet. Detect contacts or create a group to start messaging.'}
                </div>
              )}
            </div>
          </aside>

          {/* RIGHT PANE: PLAIN WHATSAPP CONVERSATION */}
          <section
            className={`flex-1 flex flex-col relative min-w-0 min-h-0 bg-[#efeae2] dark:bg-[#0b141a] ${
              !mobileThreadOpen ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {selectedRoom || selectedPeer ? (
              <>
                {/* Clean WhatsApp Chat Header */}
                <header className="relative z-30 px-3 sm:px-4 py-2.5 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileThreadOpen(false)}
                      className="lg:hidden w-9 h-9 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="Back to chats"
                    >
                      <ArrowLeft size={19} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setOverlaySheet('info_and_sync')}
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full bg-[#00a884] text-white flex items-center justify-center shrink-0 font-semibold text-xs overflow-hidden">
                        {selectedRoom ? (
                          <Users size={18} />
                        ) : selectedPeer?.photoURL ? (
                          <img src={selectedPeer.photoURL} alt={selectedPeer.displayName} className="w-full h-full object-cover" />
                        ) : (
                          (selectedPeer?.displayName || 'U').slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {selectedRoom ? selectedRoom.name : selectedPeer?.displayName}
                        </h2>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {isTypingInCurrentThread
                            ? `${typingBanner?.senderName} is typing...`
                            : selectedRoom
                            ? `${onlineUserIds.length || 1} active · ${
                                audienceMode === 'channel_all'
                                  ? 'All members'
                                  : audienceMode === 'address_match'
                                  ? `Address: ${targetAddress || 'Any'}`
                                  : audienceMode === 'interest_match'
                                  ? `Interest: ${targetInterests.slice(0, 2).join(', ')}`
                                  : `${targetAddress || 'Local'} · ${targetInterests.slice(0, 2).join(', ')}`
                              }`
                            : selectedPeer?.connectionStatus === 'accepted'
                            ? `${
                                selectedPeer.isOnline || onlineUserIds.includes(selectedPeer.id) ? 'online' : 'offline'
                              }${selectedPeer.address ? ` · ${selectedPeer.address}` : ''}`
                            : 'Tap to connect'}
                        </p>
                      </div>
                    </button>
                  </div>

                  {/* Organized WhatsApp Action Icons */}
                  <div className="flex items-center gap-0.5 shrink-0 relative">
                    {selectedRoom && !isGuestOrLoggedOut && (
                      <button
                        type="button"
                        onClick={() => setAudienceBarOpen((v) => !v)}
                        title="Target by Address & Interest"
                        className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                          audienceBarOpen || audienceMode !== 'channel_all'
                            ? 'bg-[#00a884]/15 text-[#008069] dark:text-[#00a884]'
                            : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <MapPin size={18} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const roomCode = `ROOM-${selectedPeerId.replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase()}`;
                        const peerName = selectedRoom ? selectedRoom.name : (selectedPeer?.displayName || 'Contact');
                        const peerSubtitle = selectedRoom ? `${onlineUserIds.length || 1} active in group` : (selectedPeer?.role || 'Voice Call');
                        const peerAvatar = !selectedRoom && selectedPeer?.photoURL ? selectedPeer.photoURL : undefined;
                        window.dispatchEvent(
                          new CustomEvent('doctorian-open-voice-call', {
                            detail: {
                              roomId: roomCode,
                              peerName,
                              peerSubtitle,
                              peerAvatar,
                              isGroup: Boolean(selectedRoom)
                            }
                          })
                        );
                      }}
                      title="Voice Call"
                      className="w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Phone size={18} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const roomCode = `ROOM-${selectedPeerId.replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase()}`;
                        const peerName = selectedRoom ? selectedRoom.name : (selectedPeer?.displayName || 'Contact');
                        const peerSubtitle = selectedRoom ? `${onlineUserIds.length || 1} active in group` : (selectedPeer?.role || 'Video Call');
                        const peerAvatar = !selectedRoom && selectedPeer?.photoURL ? selectedPeer.photoURL : undefined;
                        window.dispatchEvent(
                          new CustomEvent('doctorian-open-video-call', {
                            detail: {
                              roomId: roomCode,
                              peerName,
                              peerSubtitle,
                              peerAvatar,
                              isGroup: Boolean(selectedRoom)
                            }
                          })
                        );
                      }}
                      title="Video Call"
                      className="w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Video size={18} />
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleSummarizeThread()}
                      disabled={isSummarizingThread}
                      title="Smart Thread Summary"
                      className="w-9 h-9 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                    >
                      <Sparkles size={17} className={isSummarizingThread ? 'animate-pulse text-[#00a884]' : ''} />
                    </button>

                    {!isGuestOrLoggedOut && (
                      <button
                        type="button"
                        onClick={() => void handlePrivateDoctorMentorEscalation()}
                        title="Privately Alert 1 Random On-Duty Doctor & Your Mentor"
                        className="w-9 h-9 rounded-full hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                      >
                        <PhoneCall size={17} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setThreadSearchOpen((v) => !v);
                        if (threadSearchOpen) setThreadSearchQuery('');
                      }}
                      title="Search"
                      className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                        threadSearchOpen
                          ? 'bg-[#00a884] text-white'
                          : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Search size={17} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setMoreMenuOpen((v) => !v)}
                      title="Menu"
                      className="w-9 h-9 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                    >
                      <MoreVertical size={18} />
                    </button>

                    {/* Clean WhatsApp Dropdown Menu */}
                    {moreMenuOpen && (
                      <div className="absolute right-0 top-11 w-56 rounded-xl bg-white dark:bg-[#233138] border border-slate-200 dark:border-slate-700 shadow-lg py-1.5 text-xs z-50">
                        <button
                          type="button"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            void handleSummarizeThread();
                          }}
                          className="w-full px-4 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182229] flex items-center gap-2.5 cursor-pointer"
                        >
                          <Sparkles size={14} />
                          <span>Summarize chat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOverlaySheet('info_and_sync');
                            setMoreMenuOpen(false);
                          }}
                          className="w-full px-4 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182229] flex items-center gap-2.5 cursor-pointer"
                        >
                          <Users size={14} />
                          <span>{selectedRoom ? 'Group info & sync' : 'Contact info'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStarredOnlyFilter((v) => !v);
                            setMoreMenuOpen(false);
                          }}
                          className="w-full px-4 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182229] flex items-center gap-2.5 cursor-pointer"
                        >
                          <Star size={14} />
                          <span>{starredOnlyFilter ? 'Show all messages' : 'Starred messages'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPinnedIds(togglePinThread(selectedPeerId));
                            setMoreMenuOpen(false);
                          }}
                          className="w-full px-4 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182229] flex items-center gap-2.5 cursor-pointer"
                        >
                          {pinnedIds.includes(selectedPeerId) ? <PinOff size={14} /> : <Pin size={14} />}
                          <span>{pinnedIds.includes(selectedPeerId) ? 'Unpin chat' : 'Pin chat'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOverlaySheet('contacts');
                            setMoreMenuOpen(false);
                          }}
                          className="w-full px-4 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182229] flex items-center gap-2.5 cursor-pointer"
                        >
                          <UserPlus size={14} />
                          <span>Contacts & requests</span>
                        </button>
                        {selectedPeer && selectedPeer.connectionStatus === 'accepted' && (
                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              void handleManualBlock(selectedPeer.id);
                            }}
                            className="w-full px-4 py-2 text-left text-rose-600 dark:text-rose-400 hover:bg-slate-100 dark:hover:bg-[#182229] flex items-center gap-2.5 cursor-pointer"
                          >
                            <Ban size={14} />
                            <span>Block contact</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </header>

                {/* Collapsible Address & Interest Delivery Bar */}
                {selectedRoom && audienceBarOpen && !isGuestOrLoggedOut && (
                  <div className="relative z-20 px-4 py-2.5 bg-white dark:bg-[#182229] border-b border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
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
                            className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                              audienceMode === m.id
                                ? 'bg-[#00a884] text-white'
                                : 'bg-slate-100 dark:bg-[#202c33] text-slate-600 dark:text-slate-300'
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
                            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              Target Address / District
                            </label>
                            <input
                              type="text"
                              value={targetAddress}
                              onChange={(e) => setTargetAddress(e.target.value)}
                              placeholder="e.g. Kampala, Gulu, Mbale"
                              className="w-full px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                            />
                          </div>
                        )}
                        {(audienceMode === 'interest_match' || audienceMode === 'address_and_interest') && (
                          <div>
                            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              Sender Interest Tags ({targetInterests.length} active)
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
                                className="flex-1 px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (customInterestInput.trim()) {
                                    toggleTargetInterest(customInterestInput, targetInterests, setTargetInterests);
                                    setCustomInterestInput('');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#00a884] text-white font-medium cursor-pointer"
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
                                  className={`px-2 py-0.5 rounded-md text-[11px] cursor-pointer ${
                                    active
                                      ? 'bg-[#d9fdd3] dark:bg-[#005c4b] text-[#008069] dark:text-[#d9fdd3] font-medium'
                                      : 'bg-slate-100 dark:bg-[#202c33] text-slate-600 dark:text-slate-400'
                                  }`}
                                >
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <div className="sm:col-span-2 text-[11px] text-[#008069] dark:text-[#00a884] font-medium">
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
                  <div className="relative z-10 px-4 py-2 bg-white dark:bg-[#202c33] border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                    <Search size={14} className="text-slate-400 shrink-0" />
                    <input
                      type="text"
                      autoFocus
                      value={threadSearchQuery}
                      onChange={(e) => setThreadSearchQuery(e.target.value)}
                      placeholder="Search messages in this chat"
                      className="flex-1 text-xs bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                    {threadSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setThreadSearchQuery('')}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                )}

                {/* Inline Non-Blocking Setup Bar for Newly Registered Users */}
                {needsNewUserSetup && (
                  <form
                    onSubmit={handleSaveQuickSetup}
                    className="relative z-10 px-4 py-2 bg-white dark:bg-[#182229] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs"
                  >
                    <span className="font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      Finish setup:
                    </span>
                    <input
                      type="text"
                      value={setupAddress}
                      onChange={(e) => setSetupAddress(e.target.value)}
                      placeholder="District / Address"
                      className="px-2.5 py-1 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none w-32 sm:w-36"
                    />
                    <input
                      type="text"
                      value={setupMentorName}
                      onChange={(e) => setSetupMentorName(e.target.value)}
                      placeholder="Mentor name"
                      className="px-2.5 py-1 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none w-32 sm:w-36"
                    />
                    <input
                      type="tel"
                      value={setupMentorPhone}
                      onChange={(e) => setSetupMentorPhone(e.target.value)}
                      placeholder="Mentor phone"
                      className="px-2.5 py-1 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none w-32 sm:w-36"
                    />
                    <button
                      type="submit"
                      disabled={isSavingSetup}
                      className="px-3 py-1 rounded-lg bg-[#00a884] text-white font-medium cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      {isSavingSetup ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSetupDismissed(true)}
                      aria-label="Dismiss setup bar"
                      className="ml-auto p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </form>
                )}

                {/* Smart Thread Summary Banner */}
                {threadSummaryText && (
                  <div className="relative z-10 px-4 py-2 bg-white/95 dark:bg-[#182229] border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 text-xs">
                    <div className="flex items-start gap-2 min-w-0">
                      <Sparkles size={13} className="text-[#00a884] shrink-0 mt-0.5" />
                      <p className="text-slate-700 dark:text-slate-200 leading-snug">{threadSummaryText}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setThreadSummaryText(null)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Pinned Message Bar */}
                {currentPinnedMessage && (
                  <div className="relative z-10 px-4 py-1.5 bg-white/95 dark:bg-[#182229] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Pin size={12} className="text-[#00a884] shrink-0" />
                      <span className="truncate text-slate-700 dark:text-slate-200">
                        <strong className="mr-1">{currentPinnedMessage.senderName}:</strong>
                        {currentPinnedMessage.content}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPinnedMsgMap(togglePinnedThreadMessage(currentThreadKey, null))}
                      className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
                    >
                      Unpin
                    </button>
                  </div>
                )}

                {/* Plain Message Stream */}
                <div className="relative z-10 flex-1 py-3 px-3 sm:px-6 overflow-y-auto min-h-[260px] space-y-1.5">
                  {selectedPeer && (threadBlockedInfo.blocked || selectedPeer.connectionStatus.startsWith('blocked')) ? (
                    <div className="p-5 rounded-xl bg-white dark:bg-[#202c33] text-center space-y-2 my-6 max-w-sm mx-auto shadow-xs">
                      <ShieldAlert className="w-7 h-7 text-rose-500 mx-auto" />
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Conversation Blocked</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedPeer.blockReason || threadBlockedInfo.reason || 'Blocked due to safety policy.'}
                      </p>
                      {selectedPeer.canUnblock && selectedPeer.connectionId && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.connections.unblock(selectedPeer.connectionId);
                            onShowToast?.('Contact unblocked.', 'success');
                            await loadDirectoryAndAnalytics();
                            await loadMessages();
                          }}
                          className="mt-2 px-4 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-medium cursor-pointer"
                        >
                          Unblock
                        </button>
                      )}
                    </div>
                  ) : selectedPeer && selectedPeer.connectionStatus !== 'accepted' ? (
                    <div className="p-5 rounded-xl bg-white dark:bg-[#202c33] text-center space-y-3 my-6 max-w-sm mx-auto shadow-xs">
                      <Lock className="w-7 h-7 text-[#00a884] mx-auto" />
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {selectedPeer.connectionStatus === 'pending_outgoing' ||
                        (selectedPeer.connectionStatus === 'pending' && selectedPeer.initiatedByMe)
                          ? 'Request Sent'
                          : selectedPeer.connectionStatus === 'pending_incoming' ||
                            (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe)
                          ? 'Contact Request'
                          : `Connect with ${selectedPeer.displayName}`}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedPeer.address ? `${selectedPeer.address} · ` : ''}
                        Accept or send a request to chat directly.
                      </p>
                      {selectedPeer.connectionStatus === 'pending_incoming' ||
                      (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe) ? (
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleAcceptRequest(selectedPeer.connectionId)}
                            className="px-4 py-2 rounded-lg bg-[#00a884] text-white text-xs font-medium cursor-pointer"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeclineRequest(selectedPeer.connectionId)}
                            className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#2a3942] text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      ) : selectedPeer.connectionStatus === 'none' || selectedPeer.connectionStatus === 'declined' ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={requestNoteMap[selectedPeer.id] || ''}
                            onChange={(e) => setRequestNoteMap((p) => ({ ...p, [selectedPeer.id]: e.target.value }))}
                            placeholder="Intro message (optional)"
                            className="w-full px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#2a3942] text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={actionLoadingId === selectedPeer.id}
                            onClick={() => void handleSendFriendRequest(selectedPeer.id)}
                            className="px-5 py-2 rounded-lg bg-[#00a884] text-white text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <UserPlus size={14} />
                            <span>Send Request</span>
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : displayedMessages.length === 0 ? (
                    <div className="max-w-sm mx-auto my-10 px-4 py-2.5 rounded-lg bg-white/95 dark:bg-[#182229] text-center text-xs text-slate-600 dark:text-slate-300 shadow-2xs">
                      {starredOnlyFilter
                        ? 'No starred messages.'
                        : threadSearchQuery
                        ? `No messages matching "${threadSearchQuery}".`
                        : selectedRoom
                        ? `Messages in ${selectedRoom.name} sync across matching members.`
                        : `Say hello to ${selectedPeer?.displayName}.`}
                    </div>
                  ) : (
                    displayedMessages.map((m, idx) => {
                      const msgAny = m as OfflineCommMessage;
                      const isMine = m.senderId === myLocalId;
                      const isQueuedOffline = Boolean(msgAny.offlineQueued || msgAny.deliveryStatus === 'QUEUED_OFFLINE');
                      const isLocalP2P = msgAny.deliveryMode === 'lan_p2p' || msgAny.deliveryStatus === 'DELIVERED_LOCAL_P2P';
                      const quote = msgAny.replyTo || (msgAny.attachments as any)?.replyTo;
                      const prevMsg = idx > 0 ? displayedMessages[idx - 1] : null;
                      const dayLabel = formatChatDayDivider(m.createdAt);
                      const prevDayLabel = prevMsg ? formatChatDayDivider(prevMsg.createdAt) : '';
                      const showDayDivider = idx === 0 || dayLabel !== prevDayLabel;
                      const parsedPoll = parsePollMessage(m.content);
                      const msgReactions = reactionsMap[m.id] || {};
                      const hasReactions = Object.keys(msgReactions).length > 0;
                      const isStarred = starredIds.includes(m.id);
                      const isMsgPinned = currentPinnedMessage?.id === m.id;
                      const pollVoteRecord = parsedPoll ? pollVotesMap[parsedPoll.pollId] || {} : {};
                      const myVoteIndex = parsedPoll ? pollVoteRecord[myLocalId] : undefined;
                      const totalVotes = Object.keys(pollVoteRecord).length;
                      const actionsVisible = activeMessageActionsId === m.id || reactionPickerMsgId === m.id;
                      const isTargeted =
                        Boolean(m.audienceMode && m.audienceMode !== 'channel_all') &&
                        (Boolean(m.targetAddress) || Boolean(m.targetInterests && m.targetInterests.length > 0));

                      return (
                        <React.Fragment key={m.id}>
                          {showDayDivider && (
                            <div className="flex justify-center py-2">
                              <span className="px-3 py-1 rounded-lg bg-white/95 dark:bg-[#182229] text-[11px] font-medium text-slate-600 dark:text-slate-300 shadow-2xs">
                                {dayLabel}
                              </span>
                            </div>
                          )}

                          <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} group relative`}>
                            <div className={`flex items-end gap-1.5 max-w-[88%] sm:max-w-[70%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                              {/* Plain WhatsApp Bubble */}
                              <div
                                onClick={() => setActiveMessageActionsId((curr) => (curr === m.id ? null : m.id))}
                                className={`px-3 py-2 rounded-lg text-[13.5px] leading-snug relative cursor-pointer shadow-2xs ${
                                  isMine
                                    ? 'bg-[#d9fdd3] dark:bg-[#005c4b] text-slate-900 dark:text-slate-100 rounded-tr-none'
                                    : 'bg-white dark:bg-[#202c33] text-slate-900 dark:text-slate-100 rounded-tl-none'
                                }`}
                              >
                                {!isMine && selectedRoom && (
                                  <p className="text-[12px] font-semibold text-[#008069] dark:text-[#25d366] mb-0.5">
                                    {m.senderName}
                                    {m.senderAddress ? (
                                      <span className="font-normal text-slate-500 dark:text-slate-400"> · {m.senderAddress}</span>
                                    ) : null}
                                  </p>
                                )}

                                {isTargeted && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-300 mb-1 flex items-center gap-1">
                                    <Tag size={11} className="shrink-0" />
                                    <span>
                                      To{' '}
                                      {[
                                        m.targetAddress,
                                        Array.isArray(m.targetInterests) && m.targetInterests.length > 0
                                          ? m.targetInterests.join(', ')
                                          : null
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                      {typeof m.matchedUserCount === 'number' ? ` (${m.matchedUserCount})` : ''}
                                    </span>
                                  </p>
                                )}

                                {quote && (
                                  <div className="mb-1.5 px-2.5 py-1.5 rounded-lg bg-black/[0.04] dark:bg-black/25 border border-slate-200/80 dark:border-slate-700/70 text-[11.5px]">
                                    <p className="font-semibold text-[#008069] dark:text-[#25d366] truncate">
                                      {quote.senderName}
                                    </p>
                                    <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{quote.content}</p>
                                  </div>
                                )}

                                {m.subject && !parsedPoll && (
                                  <p className="font-semibold text-[12px] mb-0.5 text-slate-800 dark:text-slate-100">
                                    {m.subject}
                                  </p>
                                )}

                                {parsedPoll ? (
                                  <div className="space-y-2 min-w-[210px]" onClick={(e) => e.stopPropagation()}>
                                    <p className="font-semibold text-[13px]">{parsedPoll.question}</p>
                                    <div className="space-y-1.5">
                                      {parsedPoll.options.map((opt, optIdx) => {
                                        const count = Object.values(pollVoteRecord).filter((v) => v === optIdx).length;
                                        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                                        const isSelectedOpt = myVoteIndex === optIdx;
                                        return (
                                          <button
                                            key={optIdx}
                                            type="button"
                                            onClick={() =>
                                              setPollVotesMap(castPollVote(parsedPoll.pollId, myLocalId, optIdx))
                                            }
                                            className={`w-full relative overflow-hidden rounded-lg border px-3 py-1.5 text-left text-xs cursor-pointer ${
                                              isSelectedOpt
                                                ? 'border-[#00a884] bg-[#00a884]/10 font-semibold'
                                                : 'border-slate-300/70 dark:border-slate-600'
                                            }`}
                                          >
                                            <div
                                              className="absolute inset-y-0 left-0 bg-[#00a884]/15"
                                              style={{ width: `${pct}%` }}
                                            />
                                            <div className="relative flex items-center justify-between gap-2">
                                              <span>{opt}</span>
                                              <span className="text-[10px] tabular-nums">{pct}%</span>
                                            </div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                      {totalVotes} vote{totalVotes === 1 ? '' : 's'}
                                    </p>
                                  </div>
                                ) : (
                                  <div>
                                    <p className="whitespace-pre-wrap break-words">{m.content}</p>
                                    {translatedMessagesMap[m.id] && (
                                      <div className="mt-1.5 pt-1.5 border-t border-black/10 dark:border-white/10 text-[12px] text-[#008069] dark:text-[#25d366]">
                                        <p className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                                          {translatedMessagesMap[m.id].targetLanguage}
                                        </p>
                                        <p className="whitespace-pre-wrap break-words">
                                          {translatedMessagesMap[m.id].translatedText}
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {isQueuedOffline && selectedPeer?.phone && (
                                  <a
                                    href={buildNativeSmsLink(selectedPeer.phone, m.content)}
                                    onClick={(e) => e.stopPropagation()}
                                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#008069] dark:text-[#25d366] underline"
                                  >
                                    <Smartphone size={11} />
                                    <span>Send via phone SMS</span>
                                  </a>
                                )}

                                {/* Timestamp & Checkmarks */}
                                <div className="flex items-center justify-end gap-1 mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                                  {isStarred && <Star size={10} className="fill-amber-400 text-amber-400" />}
                                  {isMsgPinned && <Pin size={10} className="text-[#008069] dark:text-[#25d366]" />}
                                  <span>
                                    {new Date(m.createdAt).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })}
                                  </span>
                                  {isMine &&
                                    (isQueuedOffline ? (
                                      <Clock size={11} className="text-slate-500" />
                                    ) : isLocalP2P ? (
                                      <Check size={12} className="text-slate-500" />
                                    ) : (
                                      <CheckCheck size={13} className="text-[#53bdeb]" />
                                    ))}
                                </div>
                              </div>

                              {/* Clean Quick Actions */}
                              <div
                                className={`flex items-center gap-0.5 px-1 py-0.5 rounded-full bg-white dark:bg-[#202c33] shadow-sm transition-opacity shrink-0 ${
                                  actionsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReplyingTo({
                                      id: m.id,
                                      senderName: m.senderName,
                                      content: m.content.slice(0, 120)
                                    });
                                    setActiveMessageActionsId(null);
                                  }}
                                  className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#2a3942] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                                  title="Reply"
                                >
                                  <Reply size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setReactionPickerMsgId((curr) => (curr === m.id ? null : m.id));
                                  }}
                                  className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#2a3942] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                                  title="React"
                                >
                                  <SmilePlus size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setStarredIds(toggleStarredMessageId(m.id));
                                    setActiveMessageActionsId(null);
                                  }}
                                  className={`w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#2a3942] flex items-center justify-center cursor-pointer ${
                                    isStarred ? 'text-amber-500' : 'text-slate-600 dark:text-slate-300'
                                  }`}
                                  title={isStarred ? 'Unstar' : 'Star'}
                                >
                                  <Star size={12} className={isStarred ? 'fill-amber-400' : ''} />
                                </button>
                                {!parsedPoll && (
                                  <button
                                    type="button"
                                    disabled={translatingMessageId === m.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handleTranslateChatMessage(m.id, m.content);
                                    }}
                                    className={`w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#2a3942] flex items-center justify-center cursor-pointer ${
                                      translatedMessagesMap[m.id]
                                        ? 'text-[#00a884]'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                    title={`Translate to ${chatVoiceTargetLang}`}
                                  >
                                    <Languages size={12} />
                                  </button>
                                )}
                                {currentThreadKey && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPinnedMsgMap(
                                        togglePinnedThreadMessage(currentThreadKey, {
                                          id: m.id,
                                          senderName: m.senderName,
                                          content: m.content.slice(0, 140),
                                          pinnedAt: new Date().toISOString()
                                        })
                                      );
                                      setActiveMessageActionsId(null);
                                    }}
                                    className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-[#2a3942] text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                                    title={isMsgPinned ? 'Unpin' : 'Pin'}
                                  >
                                    <Pin size={12} />
                                  </button>
                                )}
                              </div>
                            </div>

                            {reactionPickerMsgId === m.id && (
                              <div className="mt-1 p-1 rounded-full bg-white dark:bg-[#202c33] shadow-md inline-flex items-center gap-0.5 z-20">
                                {SMART_REACTION_EMOJIS.map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => {
                                      setReactionsMap(toggleMessageReaction(m.id, emoji, myLocalId));
                                      setReactionPickerMsgId(null);
                                      setActiveMessageActionsId(null);
                                    }}
                                    className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-[#2a3942] flex items-center justify-center text-sm cursor-pointer"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            )}

                            {hasReactions && (
                              <div className="flex flex-wrap items-center gap-1 mt-0.5 px-1">
                                {Object.entries(msgReactions).map(([emoji, users]) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => setReactionsMap(toggleMessageReaction(m.id, emoji, myLocalId))}
                                    className="px-1.5 py-0.5 rounded-full bg-white dark:bg-[#202c33] text-[11px] inline-flex items-center gap-1 shadow-2xs cursor-pointer"
                                  >
                                    <span>{emoji}</span>
                                    <span className="text-[10px] text-slate-500">{users.length}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </React.Fragment>
                      );
                    })
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Clean WhatsApp Bottom Composer */}
                {(selectedRoom || (selectedPeer && selectedPeer.connectionStatus === 'accepted' && !threadBlockedInfo.blocked)) && (
                  <form
                    onSubmit={handleSendChatOrSms}
                    className="relative z-20 px-3 sm:px-4 py-2.5 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-slate-200 dark:border-slate-800 space-y-2"
                  >
                    {replyingTo && (
                      <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#182229] border border-slate-200 dark:border-slate-700 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#008069] dark:text-[#25d366] truncate">
                            {replyingTo.senderName}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{replyingTo.content}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(null)}
                          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}

                    {showPollComposer && (
                      <div className="p-3 rounded-xl bg-white dark:bg-[#182229] border border-slate-200 dark:border-slate-700 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">Create Poll</span>
                          <button
                            type="button"
                            onClick={() => setShowPollComposer(false)}
                            className="text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={pollQuestion}
                          onChange={(e) => setPollQuestion(e.target.value)}
                          placeholder="Ask a question"
                          className="w-full px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#2a3942] text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {pollOptions.map((opt, idx) => (
                            <input
                              key={idx}
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const next = [...pollOptions];
                                next[idx] = e.target.value;
                                setPollOptions(next);
                              }}
                              placeholder={`Option ${idx + 1}`}
                              className="px-2.5 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#2a3942] text-xs text-slate-900 dark:text-white focus:outline-none"
                            />
                          ))}
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={isSending || !pollQuestion.trim()}
                            onClick={() => void handlePublishPoll()}
                            className="px-4 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                          >
                            Send Poll
                          </button>
                        </div>
                      </div>
                    )}

                    {attachMenuOpen && (
                      <div className="p-2.5 rounded-xl bg-white dark:bg-[#182229] border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            handleQuickSharePrescriptionCard();
                            setAttachMenuOpen(false);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#2a3942] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pill size={13} className="text-[#00a884]" />
                          <span>Prescription</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleQuickShareVitalsCard();
                            setAttachMenuOpen(false);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#2a3942] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <HeartPulse size={13} className="text-rose-500" />
                          <span>Conditions &amp; Vitals</span>
                        </button>
                        {!isGuestOrLoggedOut && (
                          <button
                            type="button"
                            onClick={() => {
                              setAttachMenuOpen(false);
                              void handlePrivateDoctorMentorEscalation();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <PhoneCall size={13} />
                            <span>Alert Doctor &amp; Mentor (Private)</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setShowPollComposer((v) => !v);
                            setAttachMenuOpen(false);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#2a3942] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <BarChart2 size={13} className="text-[#00a884]" />
                          <span>Poll</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMessageSubject('Check-in');
                            setMessageText('All stable — sharing quick status update.');
                            setAttachMenuOpen(false);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#2a3942] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Activity size={13} className="text-[#00a884]" />
                          <span>Check-in</span>
                        </button>
                        {!selectedRoom && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeliveryChannel((prev) =>
                                prev === 'mesh_only' ? 'mesh_and_sms' : prev === 'mesh_and_sms' ? 'sms_only' : 'mesh_only'
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#2a3942] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Smartphone size={13} />
                            <span>
                              {deliveryChannel === 'mesh_only'
                                ? 'Mode: Chat'
                                : deliveryChannel === 'mesh_and_sms'
                                ? `Mode: Chat + SMS (${estSegments * 150} UGX)`
                                : 'Mode: SMS Only'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setMessagePriority((p) =>
                              p === 'normal' ? 'urgent' : p === 'urgent' ? 'stat_emergency' : 'normal'
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer ${
                            messagePriority === 'stat_emergency'
                              ? 'bg-rose-600 text-white'
                              : messagePriority === 'urgent'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-[#f0f2f5] dark:bg-[#2a3942] text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <span>
                            Priority: {messagePriority === 'stat_emergency' ? 'Urgent Alarm' : messagePriority === 'urgent' ? 'High' : 'Normal'}
                          </span>
                        </button>
                      </div>
                    )}

                    {/* Compact Voice-to-Text Translation Bar + Quick Replies */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {smartReplyChips.length > 0 && !messageText ? (
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 min-w-0">
                          {smartReplyChips.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => setMessageText(chip)}
                              className="px-2.5 py-1 rounded-full bg-white dark:bg-[#2a3942] text-[11px] text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                            >
                              {chip}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {isDictating
                            ? 'Listening — tap mic to finish voice input'
                            : isClipTranscribing
                            ? 'Transcribing & translating speech...'
                            : 'Voice & message language'}
                        </span>
                      )}

                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          value={chatVoiceTargetLang}
                          onChange={(e) => setChatVoiceTargetLang(e.target.value)}
                          aria-label="Chat voice and translation language"
                          className="px-2 py-1 rounded-full bg-white dark:bg-[#2a3942] border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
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
                            onClick={() => setAutoTranslateVoiceInput((v) => !v)}
                            className={`px-2 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                              autoTranslateVoiceInput
                                ? 'bg-[#00a884]/15 text-[#008069] dark:text-[#25d366]'
                                : 'bg-white dark:bg-[#2a3942] text-slate-500 dark:text-slate-400'
                            }`}
                            title="Automatically translate dictated voice into selected language"
                          >
                            <Languages size={11} />
                            <span>{autoTranslateVoiceInput ? 'Translate ON' : 'Translate OFF'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAttachMenuOpen((v) => !v)}
                        title="Attach"
                        className="w-10 h-10 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Paperclip size={19} />
                      </button>

                      <div className="flex-1 min-w-0 flex items-center px-3.5 py-1.5 rounded-full bg-white dark:bg-[#2a3942]">
                        <input
                          type="text"
                          required
                          value={messageText}
                          onChange={(e) => {
                            setMessageText(e.target.value);
                            emitComposerTyping(Boolean(e.target.value.trim()));
                          }}
                          onBlur={() => emitComposerTyping(false)}
                          placeholder="Type or dictate a message"
                          className="flex-1 min-w-0 py-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isClipTranscribing}
                          onClick={() => void handleToggleDictation()}
                          title={isDictating ? 'Stop voice dictation' : `Voice dictation (${chatVoiceTargetLang})`}
                          className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer shrink-0 ${
                            isDictating
                              ? 'bg-rose-500 text-white'
                              : isClipTranscribing
                              ? 'text-[#00a884]'
                              : 'text-slate-500 dark:text-slate-300'
                          }`}
                        >
                          {isClipTranscribing ? (
                            <RefreshCw size={15} className="animate-spin" />
                          ) : isDictating ? (
                            <MicOff size={16} />
                          ) : (
                            <Mic size={16} />
                          )}
                        </button>
                      </div>

                      <button
                        type="submit"
                        disabled={isSending || !messageText.trim()}
                        aria-label="Send message"
                        className="w-10 h-10 rounded-full bg-[#00a884] hover:bg-[#019675] disabled:opacity-45 text-white flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Send size={17} />
                      </button>
                    </div>
                  </form>
                )}
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400 space-y-3">
                <MessageSquare size={36} className="text-[#00a884]" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    Chat — Select a contact or create a private group
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                    Groups stay plain until a user creates one and adds registered members. Only group members can see or open a group.
                  </p>
                </div>
                {!isGuestOrLoggedOut && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setOverlaySheet('contacts')}
                      className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#202c33] border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserPlus size={14} className="text-[#00a884]" />
                      <span>Find Device / Gmail Contacts</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsNewGroupOpen(true)}
                      className="px-3.5 py-2 rounded-lg bg-[#00a884] hover:bg-[#019675] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>New Group</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* SHEET 1: CONTACTS & FRIEND REQUESTS */}
      <AnimatePresence>
        {overlaySheet === 'contacts' && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-white dark:bg-[#182229] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Contacts &amp; Requests</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {summary.connectedCount} connected · {summary.pendingIncoming} pending request(s)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOverlaySheet('none')}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-[#2a3942] flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
                <input
                  type="text"
                  value={contactsSearch}
                  onChange={(e) => setContactsSearch(e.target.value)}
                  placeholder="Filter by name, address, or interest..."
                  className="w-full px-3.5 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-xs text-slate-900 dark:text-white focus:outline-none"
                />

                {!isGuestOrLoggedOut && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={vcfInputRef}
                      type="file"
                      accept=".vcf,text/vcard"
                      onChange={handleImportVcfFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={detectedContactsLoading !== null}
                      onClick={() => void handleDetectDeviceContacts()}
                      className="px-3 py-1.5 rounded-lg bg-[#00a884] hover:bg-[#019675] disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Smartphone size={13} />
                      <span>
                        {detectedContactsLoading === 'device' ? 'Reading Device...' : 'Detect Device Contacts'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={detectedContactsLoading !== null}
                      onClick={() => vcfInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] hover:bg-slate-200 dark:hover:bg-[#2a3942] disabled:opacity-60 text-slate-800 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload size={13} />
                      <span>{detectedContactsLoading === 'vcf' ? 'Importing...' : 'Import .VCF'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={detectedContactsLoading !== null}
                      onClick={() => void handleConnectGoogleContacts()}
                      className="h-8 px-3 rounded-lg bg-white text-[#1f1f1f] border border-[#747775] hover:bg-[#f8f9fa] disabled:opacity-60 text-xs font-medium inline-flex items-center gap-2 cursor-pointer shadow-2xs"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                      <span>
                        {detectedContactsLoading === 'gmail'
                          ? 'Syncing...'
                          : gmailContactsConnected
                          ? 'Sync Gmail Contacts'
                          : 'Sign in with Google · Gmail Contacts'}
                      </span>
                    </button>
                  </div>
                )}

                {contactsNotice && (
                  <p className="text-[11px] text-[#008069] dark:text-[#25d366] font-medium">
                    {contactsNotice}
                  </p>
                )}
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {isGuestOrLoggedOut ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Sign in with a registered account to connect with contacts.
                  </div>
                ) : (
                  <>
                    {matchedContactUsers.length > 0 && (
                      <div className="bg-emerald-50/60 dark:bg-emerald-950/20 divide-y divide-emerald-100 dark:divide-emerald-900/40">
                        <div className="px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                          <UserCheck size={13} />
                          <span>Matched Registered Contacts ({matchedContactUsers.length})</span>
                        </div>
                        {matchedContactUsers.map((m) => (
                          <div key={`match-${m.userId}`} className="px-5 py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {m.displayName}
                                {m.contactName && m.contactName.toLowerCase() !== m.displayName.toLowerCase()
                                  ? ` (${m.contactName})`
                                  : ''}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                Matched via {m.matchedVia} · {m.matchedValue}
                                {m.address ? ` · ${m.address}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {m.connectionStatus === 'accepted' ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPeerId(m.userId);
                                    setMobileThreadOpen(true);
                                    setOverlaySheet('none');
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-medium cursor-pointer"
                                >
                                  Message
                                </button>
                              ) : m.connectionStatus === 'pending_incoming' && m.connectionId ? (
                                <button
                                  type="button"
                                  onClick={() => void handleAcceptRequest(m.connectionId!)}
                                  className="px-3 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-medium cursor-pointer"
                                >
                                  Accept
                                </button>
                              ) : m.connectionStatus === 'pending_outgoing' || m.connectionStatus === 'pending' ? (
                                <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Pending</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={actionLoadingId === m.userId}
                                  onClick={() => void handleSendFriendRequest(m.userId)}
                                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
                                >
                                  Connect
                                </button>
                              )}
                              {selectedRoom && !selectedRoom.memberIds?.includes(m.userId) && (
                                <button
                                  type="button"
                                  disabled={memberActionBusyId === m.userId}
                                  onClick={() => void handleAddMembersToSelectedGroup([m.userId])}
                                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#202c33] border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                                >
                                  + Group
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {unmatchedContacts.length > 0 && (
                      <div className="px-5 py-2.5 bg-slate-50/70 dark:bg-[#111b21]/60 text-[11px] text-slate-500 dark:text-slate-400">
                        {unmatchedContacts.length} contact(s) from your address book are not registered on Doctorian yet (
                        {unmatchedContacts
                          .slice(0, 4)
                          .map((c) => c.name || c.emails[0] || c.phones[0])
                          .filter(Boolean)
                          .join(', ')}
                        {unmatchedContacts.length > 4 ? ` +${unmatchedContacts.length - 4} more` : ''}).
                      </div>
                    )}

                    {filteredDirectory.map((acc) => (
                      <div key={acc.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{acc.displayName}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {acc.role}
                            {acc.address ? ` · ${acc.address}` : ''}
                            {Array.isArray(acc.interests) && acc.interests.length > 0
                              ? ` · ${acc.interests.slice(0, 2).join(', ')}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {acc.connectionStatus === 'pending_incoming' ||
                          (acc.connectionStatus === 'pending' && !acc.initiatedByMe) ? (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleAcceptRequest(acc.connectionId)}
                                className="px-3 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-medium cursor-pointer"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeclineRequest(acc.connectionId)}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#2a3942] text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer"
                              >
                                Decline
                              </button>
                            </>
                          ) : acc.connectionStatus === 'accepted' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPeerId(acc.id);
                                setMobileThreadOpen(true);
                                setOverlaySheet('none');
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-[#00a884] text-white text-xs font-medium cursor-pointer"
                            >
                              Message
                            </button>
                          ) : acc.connectionStatus === 'pending_outgoing' || acc.connectionStatus === 'pending' ? (
                            <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Pending</span>
                          ) : !acc.connectionStatus.startsWith('blocked') ? (
                            <button
                              type="button"
                              disabled={actionLoadingId === acc.id}
                              onClick={() => void handleSendFriendRequest(acc.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
                            >
                              Connect
                            </button>
                          ) : (
                            <span className="text-xs text-rose-500 font-medium">Blocked</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SHEET 2: REACH USERS BY ADDRESS & SENDER INTEREST */}
      <AnimatePresence>
        {overlaySheet === 'targeted_broadcast' && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#182229] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Send by Address &amp; Interest
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Reach all users matching a location address and your interests.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOverlaySheet('none')}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-[#2a3942] flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSendTargetedBroadcast} className="space-y-3.5 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'address_and_interest' as const, label: 'Address + Interest' },
                    { id: 'address_match' as const, label: 'Address Only' },
                    { id: 'interest_match' as const, label: 'Interest Only' }
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setBroadcastAudienceMode(m.id)}
                      className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                        broadcastAudienceMode === m.id
                          ? 'bg-[#00a884] text-white'
                          : 'bg-[#f0f2f5] dark:bg-[#202c33] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {(broadcastAudienceMode === 'address_match' || broadcastAudienceMode === 'address_and_interest') && (
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Target Address / District
                    </label>
                    <input
                      type="text"
                      value={broadcastAddress}
                      onChange={(e) => setBroadcastAddress(e.target.value)}
                      placeholder="e.g. Kampala, Mbale, Mbarara, Gulu"
                      className="w-full px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                )}

                {(broadcastAudienceMode === 'interest_match' || broadcastAudienceMode === 'address_and_interest') && (
                  <div className="space-y-1.5">
                    <label className="block font-medium text-slate-600 dark:text-slate-300">
                      Interests
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set([...myInterests, ...COMMON_HEALTH_INTERESTS])).map((tag) => {
                        const active = broadcastInterests.some((i) => i.toLowerCase() === tag.toLowerCase());
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTargetInterest(tag, broadcastInterests, setBroadcastInterests)}
                            className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                              active
                                ? 'bg-[#00a884] text-white font-medium'
                                : 'bg-[#f0f2f5] dark:bg-[#202c33] text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <textarea
                  rows={3}
                  required
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="Write your group message for matching users..."
                  className="w-full px-3 py-2.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-medium text-[#008069] dark:text-[#25d366]">
                    Matches {broadcastPreviewCount} user(s)
                  </span>

                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={broadcastAlsoSms}
                      onChange={(e) => setBroadcastAlsoSms(e.target.checked)}
                    />
                    <span>Also send SMS ({smsStats.mySmsCredits} credits)</span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setOverlaySheet('none')}
                    className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#202c33] text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isBroadcasting || !broadcastMessage.trim()}
                    className="px-4 py-2 rounded-lg bg-[#00a884] hover:bg-[#019675] disabled:opacity-50 text-white font-medium cursor-pointer"
                  >
                    {isBroadcasting ? 'Sending...' : 'Send to Matching Users'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SHEET 3: GROUP / CONTACT INFO & OFFLINE P2P SYNC */}
      <AnimatePresence>
        {overlaySheet === 'info_and_sync' && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#182229] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedRoom ? selectedRoom.name : selectedPeer?.displayName || 'Chat Info'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedRoom
                      ? selectedRoom.description
                      : [selectedPeer?.role, selectedPeer?.address, selectedPeer?.interests?.join(', ')]
                          .filter(Boolean)
                          .join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOverlaySheet('none')}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-[#2a3942] flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const shareCode = selectedRoom
                      ? `Doctorian Group: ${selectedRoom.name} (${selectedRoom.channel})`
                      : `Doctorian Contact: ${selectedPeer?.displayName}`;
                    navigator.clipboard?.writeText(shareCode);
                    onShowToast?.('Invite copied.', 'success');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#00a884] text-white font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy size={13} />
                  <span>Copy Invite</span>
                </button>

                {selectedPeer?.patientId && (
                  <button
                    type="button"
                    onClick={() => {
                      setOverlaySheet('none');
                      void handleInspectPatientDossier(selectedPeer.patientId);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-700 dark:text-slate-200 font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileHeart size={13} />
                    <span>Medical Memory</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isSyncingOutbox}
                  onClick={() => void handleManualSyncOutbox()}
                  className="px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-700 dark:text-slate-200 font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={13} className={isSyncingOutbox ? 'animate-spin' : ''} />
                  <span>Sync Queue ({outboxItems.length})</span>
                </button>

                {selectedRoom && !isGuestOrLoggedOut && (
                  <button
                    type="button"
                    disabled={memberActionBusyId === myLocalId}
                    onClick={() => void handleRemoveOrLeaveGroupMember(myLocalId)}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserMinus size={13} />
                    <span>Leave Group</span>
                  </button>
                )}
              </div>

              {/* Group Members Management (Private Member-Only Group) */}
              {selectedRoom && !isGuestOrLoggedOut && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Users size={14} className="text-[#00a884]" />
                      <span>
                        Group Members ({selectedRoom.members?.length || selectedRoom.memberCount || 1})
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Visible only to group members
                    </span>
                  </div>

                  {/* Quick Add Registered Member */}
                  {accounts.filter((a) => !(selectedRoom.memberIds || []).includes(a.id)).length > 0 && (
                    <div className="flex items-center gap-2">
                      <select
                        value={addMemberUserId}
                        onChange={(e) => setAddMemberUserId(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none"
                      >
                        <option value="">Select a registered contact to add...</option>
                        {accounts
                          .filter((a) => !(selectedRoom.memberIds || []).includes(a.id))
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.displayName} ({a.role}{a.address ? ` · ${a.address}` : ''})
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={!addMemberUserId || memberActionBusyId !== null}
                        onClick={() => addMemberUserId && void handleAddMembersToSelectedGroup([addMemberUserId])}
                        className="px-3.5 py-2 rounded-lg bg-[#00a884] hover:bg-[#019675] disabled:opacity-50 text-white font-medium cursor-pointer shrink-0"
                      >
                        Add Member
                      </button>
                    </div>
                  )}

                  {/* Registered Members List */}
                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-100 dark:border-slate-800">
                    {(selectedRoom.members && selectedRoom.members.length > 0
                      ? selectedRoom.members
                      : [{
                          id: myLocalId,
                          displayName: currentUser?.displayName || 'You',
                          role: currentUser?.role || 'patient',
                          groupRole: 'admin'
                        }]
                    ).map((m) => {
                      const canManageMembers =
                        selectedRoom.createdBy === myLocalId || selectedRoom.myRole === 'admin';
                      const isSelf = m.id === myLocalId;
                      return (
                        <div key={m.id} className="px-3 py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {m.displayName}{isSelf ? ' (You)' : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {m.role}{m.address ? ` · ${m.address}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {(m.groupRole === 'admin' || m.id === selectedRoom.createdBy) && (
                              <span className="px-2 py-0.5 rounded bg-[#00a884]/15 text-[#008069] dark:text-[#25d366] text-[10px] font-semibold">
                                Admin
                              </span>
                            )}
                            {canManageMembers && !isSelf && (
                              <button
                                type="button"
                                disabled={memberActionBusyId === m.id}
                                onClick={() => void handleRemoveOrLeaveGroupMember(m.id)}
                                className="text-rose-500 hover:underline text-[11px] font-medium cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Offline LAN / Hotspot P2P Relay */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Link2 size={14} className="text-[#00a884]" />
                    <span>Offline Wi-Fi / Hotspot Relay ({connectedP2PCount} connected)</span>
                  </span>
                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                    {wsConnected ? <Wifi size={12} className="text-[#00a884]" /> : <WifiOff size={12} className="text-amber-500" />}
                    <span>{wsConnected ? `Connected${wsLatencyMs ? ` (${wsLatencyMs}ms)` : ''}` : 'Offline'}</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-2">
                    <p className="font-semibold text-slate-900 dark:text-white">Host Nearby Link</p>
                    <button
                      type="button"
                      disabled={p2pBusy}
                      onClick={async () => {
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
                      className="w-full py-2 rounded-lg bg-[#00a884] text-white font-medium cursor-pointer"
                    >
                      Create Link Offer
                    </button>
                    {p2pOfferCode && (
                      <div className="space-y-2">
                        <div className="p-2 rounded-lg bg-white flex flex-col items-center gap-1.5">
                          <QRCodeSVG value={p2pOfferCode.slice(0, 1200)} size={100} />
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(p2pOfferCode);
                              onShowToast?.('Offer copied.', 'info');
                            }}
                            className="text-[11px] font-medium text-[#008069] cursor-pointer"
                          >
                            Copy Offer Code
                          </button>
                        </div>
                        <input
                          type="text"
                          value={p2pRemoteAnswerInput}
                          onChange={(e) => setP2pRemoteAnswerInput(e.target.value)}
                          placeholder="Paste Answer Code"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111b21] text-slate-900 dark:text-white font-mono"
                        />
                        <button
                          type="button"
                          disabled={!p2pHostPeerId || !p2pRemoteAnswerInput.trim() || p2pBusy}
                          onClick={async () => {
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
                          className="w-full py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-medium cursor-pointer disabled:opacity-50"
                        >
                          Connect Device
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] space-y-2">
                    <p className="font-semibold text-slate-900 dark:text-white">Join Nearby Device</p>
                    <textarea
                      rows={2}
                      value={p2pRemoteOfferInput}
                      onChange={(e) => setP2pRemoteOfferInput(e.target.value)}
                      placeholder="Paste Host Offer Code"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111b21] text-slate-900 dark:text-white font-mono"
                    />
                    <button
                      type="button"
                      disabled={!p2pRemoteOfferInput.trim() || p2pBusy}
                      onClick={async () => {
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
                      className="w-full py-2 rounded-lg bg-[#00a884] text-white font-medium cursor-pointer disabled:opacity-50"
                    >
                      Generate Answer
                    </button>
                    {p2pAnswerCode && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(p2pAnswerCode);
                          onShowToast?.('Answer copied.', 'info');
                        }}
                        className="w-full py-1.5 rounded-lg bg-white dark:bg-[#111b21] text-[#008069] dark:text-[#25d366] font-medium cursor-pointer"
                      >
                        Copy Answer Code
                      </button>
                    )}
                  </div>
                </div>

                {p2pPeers.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    {p2pPeers.map((peer) => (
                      <div key={peer.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33]">
                        <span>
                          <strong>{peer.label}</strong> · {peer.state}
                        </span>
                        <button
                          type="button"
                          onClick={() => disconnectOfflinePeer(peer.id)}
                          className="text-rose-500 font-medium cursor-pointer"
                        >
                          Disconnect
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: CREATE NEW GROUP */}
      <AnimatePresence>
        {isNewGroupOpen && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#182229] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4 overflow-hidden"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">New Group</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Visible only to registered members you add below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsNewGroupOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateGroupRoom} className="space-y-3 text-xs overflow-y-auto pr-1 flex-1">
                <div>
                  <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Group Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Maternal Support Circle"
                    value={newGroupForm.name}
                    onChange={(e) => setNewGroupForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Category</label>
                    <select
                      value={newGroupForm.category}
                      onChange={(e) => setNewGroupForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none"
                    >
                      <option value="Community Care">Community Care</option>
                      <option value="Clinical Team">Clinical Team</option>
                      <option value="Family Health">Family Health</option>
                      <option value="Rural VHT Mesh">Rural VHT Mesh</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Default Address / District</label>
                    <input
                      type="text"
                      placeholder="e.g. Kampala, Gulu"
                      value={newGroupForm.defaultAddress}
                      onChange={(e) => setNewGroupForm((f) => ({ ...f, defaultAddress: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Interest Tags</label>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_HEALTH_INTERESTS.slice(0, 8).map((tag) => {
                      const active = newGroupForm.defaultInterests.some((t) => t.toLowerCase() === tag.toLowerCase());
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setNewGroupForm((f) => ({
                              ...f,
                              defaultInterests: active
                                ? f.defaultInterests.filter((t) => t.toLowerCase() !== tag.toLowerCase())
                                : [...f.defaultInterests, tag]
                            }))
                          }
                          className={`px-2 py-1 rounded-md text-[11px] cursor-pointer ${
                            active
                              ? 'bg-[#00a884] text-white font-medium'
                              : 'bg-[#f0f2f5] dark:bg-[#202c33] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="font-medium text-slate-600 dark:text-slate-300 block mb-1">Description</label>
                  <input
                    type="text"
                    placeholder="Group topic or area"
                    value={newGroupForm.description}
                    onChange={(e) => setNewGroupForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                {/* Add Registered Members to Private Group */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="font-medium text-slate-600 dark:text-slate-300">
                      Add Registered People ({newGroupMemberIds.length} selected)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewGroupOpen(false);
                        setOverlaySheet('contacts');
                      }}
                      className="text-[11px] font-medium text-[#008069] dark:text-[#25d366] hover:underline cursor-pointer"
                    >
                      Detect Device / Gmail Contacts
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newGroupMemberSearch}
                    onChange={(e) => setNewGroupMemberSearch(e.target.value)}
                    placeholder="Search registered contacts to add..."
                    className="w-full px-3 py-1.5 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33] text-slate-900 dark:text-white focus:outline-none"
                  />
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {accounts.length === 0 ? (
                      <p className="p-3 text-center text-slate-500">
                        No other registered contacts loaded yet.
                      </p>
                    ) : (
                      accounts
                        .filter((acc) => {
                          const q = newGroupMemberSearch.toLowerCase().trim();
                          if (!q) return true;
                          return (
                            acc.displayName?.toLowerCase().includes(q) ||
                            acc.role?.toLowerCase().includes(q) ||
                            String(acc.address || '').toLowerCase().includes(q)
                          );
                        })
                        .map((acc) => {
                          const selected = newGroupMemberIds.includes(acc.id);
                          const isMatched = matchedContactUsers.some((m) => m.userId === acc.id);
                          return (
                            <label
                              key={acc.id}
                              className="px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-[#202c33]"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                  {acc.displayName}
                                  {isMatched ? ' · From Contacts' : ''}
                                </p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  {acc.role}{acc.address ? ` · ${acc.address}` : ''}
                                </p>
                              </div>
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() =>
                                  setNewGroupMemberIds((prev) =>
                                    prev.includes(acc.id)
                                      ? prev.filter((id) => id !== acc.id)
                                      : [...prev, acc.id]
                                  )
                                }
                                className="w-4 h-4 accent-[#00a884] shrink-0"
                              />
                            </label>
                          );
                        })
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNewGroupOpen(false)}
                    className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-[#202c33] text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingGroup}
                    className="px-4 py-2 rounded-lg bg-[#00a884] hover:bg-[#019675] disabled:opacity-60 text-white font-medium cursor-pointer"
                  >
                    {isCreatingGroup ? 'Creating...' : 'Create Group'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Restricted Patient Memory Modal */}
      <AnimatePresence>
        {dossierModal.open && (
          <div className="fixed inset-0 z-[150] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-[#182229] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Shared Clinical Summary</h3>
                <button
                  type="button"
                  onClick={() => setDossierModal({ open: false, loading: false })}
                  className="p-1 text-slate-500 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              {dossierModal.loading ? (
                <p className="text-xs text-slate-500 py-4 text-center">Loading...</p>
              ) : dossierModal.restrictedError ? (
                <p className="text-xs text-rose-500">{dossierModal.restrictedError}</p>
              ) : dossierModal.data?.patient ? (
                <div className="space-y-2 text-xs">
                  <p className="font-semibold text-sm text-slate-900 dark:text-white">
                    {dossierModal.data.patient.full_name} ({dossierModal.data.patient.mrn})
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {dossierModal.data.patient.district} · Blood {dossierModal.data.patient.blood_group}
                  </p>
                  <p className="text-slate-700 dark:text-slate-200">
                    Allergies: <strong>{dossierModal.data.patient.allergies}</strong>
                  </p>
                </div>
              ) : null}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
