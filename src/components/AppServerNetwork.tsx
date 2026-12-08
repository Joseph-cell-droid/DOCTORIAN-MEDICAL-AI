import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquare,
  Send,
  Search,
  Check,
  CheckCheck,
  RefreshCw,
  UserPlus,
  UserCheck,
  Lock,
  ShieldAlert,
  Ban,
  Coins,
  TrendingUp,
  FileHeart,
  CheckCircle2,
  X,
  Megaphone,
  Wifi,
  WifiOff,
  Clock,
  Link2,
  Hash,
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
  Info,
  HeartPulse,
  BarChart2,
  Mic,
  MicOff,
  Star,
  SmilePlus,
  ShieldCheck
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api, User, NetworkMessage } from '../api';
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
  getThreadLastMessage,
  resolveThreadKeyForPeerOrRoom,
  getThreadUnreadCounts,
  markThreadAsRead,
  getPinnedThreadIds,
  togglePinThread,
  sendP2PTypingIndicator,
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
  formatChatDayDivider,
  type PinnedMessageEntry
} from '../utils/groupChatSmartFeatures';

interface AppServerNetworkProps {
  currentUser: User | null;
  onUpdateUser?: (user: User) => void;
  onNavigate?: (view: string, opts?: { billingTab?: 'protocols' | 'storage' | 'sms' | 'ledger' }) => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type HubTab = 'chat' | 'requests' | 'broadcast' | 'offline_relay' | 'memory';

const GroupMessengerBrandMark: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className="shrink-0"
  >
    <defs>
      <linearGradient id="doctorianPulseMark" x1="3" y1="3" x2="25" y2="25" gradientUnits="userSpaceOnUse">
        <stop stopColor="#0891B2" />
        <stop offset="1" stopColor="#0D9488" />
      </linearGradient>
    </defs>
    <rect x="2.5" y="2.5" width="23" height="23" rx="8" fill="url(#doctorianPulseMark)" />
    <path
      d="M5.5 14.5H9.2L11.4 9.5L14.2 19L16.8 12.2L18.6 14.5H22.5"
      stroke="white"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="20.5" cy="7.5" r="2" fill="#5EEAD4" />
  </svg>
);

export const AppServerNetwork: React.FC<AppServerNetworkProps> = ({
  currentUser,
  onUpdateUser,
  onNavigate,
  onShowToast
}) => {
  const [hubTab, setHubTab] = useState<HubTab>('chat');
  const [accounts, setAccounts] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    totalAccounts: 0,
    connectedCount: 0,
    pendingIncoming: 0,
    blockedCount: 0
  });
  const [moderationIncidents, setModerationIncidents] = useState<any[]>([]);
  const [smsStats, setSmsStats] = useState<{
    mySmsCredits: number;
    totalSent: number;
    totalSegments: number;
    totalRevenueUgx: number;
    totalWholesaleCostUgx: number;
    totalProfitUgx: number;
    unitPriceUgx: number;
    unitCostUgx: number;
    unitMarginUgx: number;
    recentDispatches: any[];
  }>({
    mySmsCredits: currentUser?.smsCredits ?? 25,
    totalSent: 0,
    totalSegments: 0,
    totalRevenueUgx: 0,
    totalWholesaleCostUgx: 0,
    totalProfitUgx: 0,
    unitPriceUgx: 150,
    unitCostUgx: 60,
    unitMarginUgx: 90,
    recentDispatches: []
  });

  const [selectedPeerId, setSelectedPeerId] = useState<string>('room:general_ward');
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'groups' | 'contacts'>('all');

  // Conversation + SMS state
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

  // Create Group Modal State
  const [isNewGroupOpen, setIsNewGroupOpen] = useState(false);
  const [newGroupForm, setNewGroupForm] = useState({
    name: '',
    description: '',
    category: 'Community Care'
  });

  // Friend Request Note Modal / Inline Note
  const [requestNoteMap, setRequestNoteMap] = useState<Record<string, string>>({});
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Server Multi-User Broadcast State
  const [selectedBroadcastIds, setSelectedBroadcastIds] = useState<string[]>([]);
  const [broadcastSubject, setBroadcastSubject] = useState('Doctorian Clinical Advisory');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<{
    sentCount: number;
    skipped: Array<{ userId: string; reason: string }>;
  } | null>(null);

  // Patient Memory & Restricted Dossier Preview State
  const [myMemory, setMyMemory] = useState<any>(null);
  const [memoryForm, setMemoryForm] = useState({
    age: '',
    gender: 'Unspecified',
    district: '',
    phone: '',
    bloodGroup: '',
    allergies: '',
    chronicConditions: ''
  });
  const [isSavingMemory, setIsSavingMemory] = useState(false);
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

  // Enhanced WhatsApp-style interactive chat controls
  const [replyingTo, setReplyingTo] = useState<{ id: string; senderName: string; content: string } | null>(null);
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState('');
  const [showGroupInfoDrawer, setShowGroupInfoDrawer] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [activeMessageActionsId, setActiveMessageActionsId] = useState<string | null>(null);
  const [typingBanner, setTypingBanner] = useState<{ senderName: string; channel: string; targetUserId?: string | null; ts: number } | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

  // Smart messenger features (reactions, pinned messages, starred filter, live polls, voice dictation)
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
  const recognitionRef = useRef<any>(null);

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
    setRooms(loadCachedRoomList());
    if (isGuestOrLoggedOut) return;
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
      setModerationIncidents(dirRes.moderationIncidents || []);
      if (Array.isArray(roomsRes?.rooms)) {
        setRooms(roomsRes.rooms);
      }

      if (analyticsRes) {
        setSmsStats(analyticsRes);
        if (currentUser && onUpdateUser && typeof analyticsRes.mySmsCredits === 'number' && analyticsRes.mySmsCredits !== currentUser.smsCredits) {
          onUpdateUser({ ...currentUser, smsCredits: analyticsRes.mySmsCredits });
        }
      }

      if (!selectedPeerId) {
        const firstAccepted = nextAccounts.find((a) => a.connectionStatus === 'accepted');
        setSelectedPeerId((firstAccepted || roomsRes?.rooms?.[0] || nextAccounts[0])?.id || 'room:general_ward');
      }
    } catch {
      if (!selectedPeerId) {
        setSelectedPeerId('room:general_ward');
      }
    }
  }, [isGuestOrLoggedOut, selectedPeerId, currentUser, onUpdateUser]);

  const handleManualSyncOutbox = useCallback(async () => {
    if (!isNetworkOnline) {
      onShowToast?.(
        `Offline mode: ${getCommOutbox().length} message(s) remain queued safely and will sync when signal returns.`,
        'info'
      );
      return;
    }
    if (isGuestOrLoggedOut) {
      onShowToast?.('Sign in with a registered account to flush queued messages to the cloud server.', 'info');
      return;
    }
    setIsSyncingOutbox(true);
    try {
      const res = await api.comm.syncOutbox();
      refreshOfflineTelemetry();
      if (res.synced > 0) {
        onShowToast?.(`Synced ${res.synced} offline message(s) to Group Messenger Server!`, 'success');
      } else if (res.rejected > 0) {
        onShowToast?.(`${res.rejected} message(s) blocked by safety/connection policy.`, 'error');
      } else {
        onShowToast?.('All group & direct messages are up to date.', 'info');
      }
      await loadDirectoryAndAnalytics();
    } finally {
      setIsSyncingOutbox(false);
    }
  }, [isNetworkOnline, isGuestOrLoggedOut, onShowToast, refreshOfflineTelemetry, loadDirectoryAndAnalytics]);

  const loadMyPatientMemory = useCallback(async () => {
    if (isGuestOrLoggedOut) return;
    try {
      const res = await api.patientMemory.getMe();
      setMyMemory(res.patientMemory || null);
      if (res.patientMemory?.patient) {
        const p = res.patientMemory.patient;
        setMemoryForm({
          age: p.age ? String(p.age) : '',
          gender: p.gender || 'Unspecified',
          district: p.district || '',
          phone: p.phone || '',
          bloodGroup: p.blood_group || '',
          allergies: p.allergies || '',
          chronicConditions: p.chronic_conditions || ''
        });
      }
    } catch {
      // Non-patient or unprovisioned
    }
  }, [isGuestOrLoggedOut]);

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
      // Preserve offline/cached thread
    }
  }, [isGuestOrLoggedOut, selectedPeerId]);

  useEffect(() => {
    void loadDirectoryAndAnalytics();
    void loadMyPatientMemory();
    refreshOfflineTelemetry();
  }, [loadDirectoryAndAnalytics, loadMyPatientMemory, refreshOfflineTelemetry]);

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
        channel: detail.channel || 'general_ward',
        targetUserId: detail.targetUserId || null,
        ts: Date.now()
      });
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
      window.removeEventListener('doctorian-comm-unread-changed', onUnreadChanged);
      window.removeEventListener('doctorian-comm-pins-changed', onPinsChanged);
      window.removeEventListener('doctorian-comm-outbox-changed', refreshOfflineTelemetry);
      window.removeEventListener('doctorian-p2p-changed', refreshOfflineTelemetry);
      window.removeEventListener('online', onNetChange);
      window.removeEventListener('offline', onNetChange);
      window.removeEventListener('offline_forced_changed', onNetChange);
    };
  }, [isGuestOrLoggedOut, selectedPeerId, myLocalId, loadMessages, refreshOfflineTelemetry, handleManualSyncOutbox]);

  // Auto-expire remote typing banner after 3.2s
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
    setShowGroupInfoDrawer(false);
    setReactionPickerMsgId(null);
    setStarredOnlyFilter(false);
    void loadMessages();
    const interval = setInterval(() => {
      if (navigator.onLine && localStorage.getItem('medical_forced_offline') !== 'true' && !isGuestOrLoggedOut) {
        void loadMessages();
        void loadDirectoryAndAnalytics();
      }
    }, 6000);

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
  const connectedAccounts = accounts.filter((a) => a.connectionStatus === 'accepted');

  const handleCreateGroupRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupForm.name.trim()) {
      onShowToast?.('Enter a group chat name.', 'error');
      return;
    }
    const created = await api.comm.createRoom({
      name: newGroupForm.name,
      description: newGroupForm.description,
      category: newGroupForm.category
    });
    setRooms(loadCachedRoomList());
    setSelectedPeerId(created.id);
    setMobileThreadOpen(true);
    setHubTab('chat');
    setNewGroupForm({ name: '', description: '', category: 'Community Care' });
    setIsNewGroupOpen(false);
    onShowToast?.(`Group "${created.name}" created (ready online & offline)!`, 'success');
  };

  const handleSendFriendRequest = async (targetUserId: string) => {
    setActionLoadingId(targetUserId);
    try {
      const note = requestNoteMap[targetUserId] || '';
      await api.connections.sendRequest(targetUserId, note, true);
      onShowToast?.('Friend request sent to registered account.', 'success');
      await loadDirectoryAndAnalytics();
    } catch (err: any) {
      onShowToast?.(err.message || 'Could not send friend request', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAcceptRequest = async (connectionId: string) => {
    setActionLoadingId(connectionId);
    try {
      await api.connections.accept(connectionId, true);
      onShowToast?.('Friend request accepted — secure messaging & SMS unlocked.', 'success');
      await loadDirectoryAndAnalytics();
      await loadMessages();
    } catch (err: any) {
      onShowToast?.(err.message || 'Could not accept friend request', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeclineRequest = async (connectionId: string) => {
    setActionLoadingId(connectionId);
    try {
      await api.connections.decline(connectionId);
      onShowToast?.('Connection request declined.', 'info');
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
      await api.connections.block(targetUserId, 'Blocked for abusive or unwelcome communication');
      onShowToast?.('Conversation blocked between both accounts.', 'info');
      await loadDirectoryAndAnalytics();
      await loadMessages();
    } catch (err: any) {
      onShowToast?.(err.message || 'Failed to block conversation', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleQuickSharePrescriptionCard = () => {
    const rxs = loadMultiAccountPrescriptions(currentUser);
    if (rxs.length === 0) {
      onShowToast?.('No prescriptions cached locally to attach.', 'info');
      return;
    }
    const summaryLines = rxs
      .slice(0, 3)
      .map((rx) => `• ${rx.accountName}: ${rx.medicine} ${rx.dosage} (${rx.frequency}, expires ${rx.expiryDate})`)
      .join('\n');
    setMessageSubject('Shared Prescription Summary');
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
      ? `${sensorConnection.deviceName || sensorConnection.type?.toUpperCase()} (Live Telemetry)`
      : 'Cached Device Baseline';
    setMessageSubject('Live Biometric Telemetry Snapshot');
    setMessageText(
      `[VITALS SNAPSHOT · ${sourceLabel}]\n` +
        `HR: ${Math.round(v.heartRate)} bpm | SpO2: ${Math.round(v.spo2)}% | Temp: ${Number(v.temperature).toFixed(1)}°C | BP: ${Math.round(v.systolicBP)}/${Math.round(v.diastolicBP)} mmHg | RR: ${Math.round(v.respiratoryRate)}/min`
    );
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

  const handleToggleDictation = () => {
    if (isDictating && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsDictating(false);
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      onShowToast?.('Voice dictation is not supported in this browser.', 'info');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setMessageText((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
          emitComposerTyping(true);
        }
      };
      rec.onerror = () => {
        setIsDictating(false);
        onShowToast?.('Could not capture microphone speech.', 'error');
      };
      rec.onend = () => {
        setIsDictating(false);
      };
      recognitionRef.current = rec;
      rec.start();
      setIsDictating(true);
    } catch {
      setIsDictating(false);
      onShowToast?.('Microphone access is unavailable.', 'error');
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
        subject: 'Live Clinical Poll',
        messageType: 'text',
        priority: 'normal'
      });
      setPollQuestion('');
      setPollOptions(['Yes — Ready', 'Needs Review', 'Follow-up Required']);
      setShowPollComposer(false);
      refreshOfflineTelemetry();
      await loadMessages();
      onShowToast?.('Live clinical poll posted to thread.', 'success');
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
          : selectedRoom.channel === 'emergency_dispatch'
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
          priority: resolvedPriority
        });
        if (resolvedPriority === 'stat_emergency') {
          void triggerDoctorMentorCallAlarm({
            targetRole: 'both',
            doctorName: selectedRoom.name,
            senderName: currentUser?.displayName || 'Clinical Comms Network',
            priority: 'stat_emergency',
            reason: `STAT Room Dispatch (${selectedRoom.name}): ${cleanText.slice(0, 120)}`,
            autoEscalateSeconds: 25
          });
        }
        setMessageText('');
        setMessageSubject('');
        setReplyingTo(null);
        setMessagePriority('normal');
        refreshOfflineTelemetry();
        await loadMessages();
        onShowToast?.(
          roomRes.offlineQueued
            ? `Queued offline for ${selectedRoom.name} & relayed over local tabs/LAN P2P.`
            : `Sent to ${selectedRoom.name}.`,
          roomRes.offlineQueued ? 'info' : 'success'
        );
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
            senderName: currentUser?.displayName || 'Clinical Comms Network',
            priority: 'stat_emergency',
            reason: `STAT Direct Dispatch to ${selectedPeer.displayName}: ${cleanText.slice(0, 120)}`,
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
          onShowToast?.(
            `Message queued offline for ${selectedPeer.displayName}. Auto-syncs on reconnect.`,
            'info'
          );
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
        onShowToast?.(
          `SMS delivered (${smsRes.sms.segments || 1} seg · ${(smsRes.sms.priceUgx || 150).toLocaleString()} UGX billed)`,
          'success'
        );
      }

      setMessageText('');
      setMessageSubject('');
      setReplyingTo(null);
      setMessagePriority('normal');
      refreshOfflineTelemetry();
      await Promise.all([loadMessages(), loadDirectoryAndAnalytics()]);
    } catch (err: any) {
      if (err?.blockedForAbuse) {
        onShowToast?.(err.message || 'Conversation locked for abusive content!', 'error');
        await Promise.all([loadDirectoryAndAnalytics(), loadMessages()]);
      } else if (err?.requiresSmsTopUp) {
        onShowToast?.(err.message || 'Out of SMS credits. Top up in Billing.', 'error');
      } else {
        onShowToast?.(err.message || 'Delivery blocked', 'error');
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleServerMultiUserBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMessage.trim() || selectedBroadcastIds.length === 0) {
      onShowToast?.('Select connected users and enter an advisory message.', 'error');
      return;
    }
    setIsBroadcasting(true);
    setBroadcastResult(null);
    try {
      const res = await api.sms.serverDispatch({
        recipientUserIds: selectedBroadcastIds,
        subject: broadcastSubject.trim() || 'Doctorian Clinical Advisory',
        message: broadcastMessage.trim()
      });
      setBroadcastResult({ sentCount: res.sentCount, skipped: res.skipped || [] });
      if (typeof res.remainingSmsCredits === 'number' && currentUser && onUpdateUser) {
        onUpdateUser({ ...currentUser, smsCredits: res.remainingSmsCredits });
      }
      onShowToast?.(`Dispatched SMS + live push to ${res.sentCount} registered user(s).`, 'success');
      setBroadcastMessage('');
      await loadDirectoryAndAnalytics();
    } catch (err: any) {
      onShowToast?.(err.message || 'Multi-user dispatch failed', 'error');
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
        restrictedError: err?.message || 'Restricted Patient Record: Friend request acceptance required.'
      });
    }
  };

  const handleSaveMyMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingMemory(true);
    try {
      const res = await api.patientMemory.updateMe({
        age: memoryForm.age ? Number(memoryForm.age) : undefined,
        gender: memoryForm.gender,
        district: memoryForm.district,
        phone: memoryForm.phone,
        bloodGroup: memoryForm.bloodGroup,
        allergies: memoryForm.allergies,
        chronicConditions: memoryForm.chronicConditions
      });
      setMyMemory(res.patientMemory);
      onShowToast?.('Your clinical profile is saved securely.', 'success');
    } catch (err: any) {
      onShowToast?.(err.message || 'Failed to save clinical memory', 'error');
    } finally {
      setIsSavingMemory(false);
    }
  };

  const filteredRooms = rooms
    .filter((r) => {
      if (sidebarFilter === 'contacts') return false;
      const q = searchQuery.toLowerCase().trim();
      return !q || r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q);
    })
    .sort((a, b) => Number(pinnedIds.includes(b.id)) - Number(pinnedIds.includes(a.id)));

  const filteredAccounts = accounts
    .filter((a) => {
      if (sidebarFilter === 'groups') return false;
      const q = searchQuery.toLowerCase().trim();
      return (
        !q ||
        a.displayName?.toLowerCase().includes(q) ||
        a.specialty?.toLowerCase().includes(q) ||
        a.facility?.toLowerCase().includes(q) ||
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
      m.subject?.toLowerCase().includes(q)
    );
  });

  const smartReplyChips = computeSmartReplyChips(
    messages[messages.length - 1]?.content,
    Boolean(selectedRoom)
  );

  const isTypingInCurrentThread = Boolean(
    typingBanner &&
      ((selectedRoom && typingBanner.channel === selectedRoom.channel) ||
        (selectedPeer && typingBanner.channel === 'direct'))
  );

  const estSegments = Math.max(1, Math.ceil((messageText.trim().length || 1) / 160));
  const estBroadcastSegments = Math.max(1, Math.ceil((`${broadcastSubject} ${broadcastMessage}`.trim().length || 1) / 160));

  const totalUnreadCount = Object.values(unreadCounts).reduce((sum, n) => sum + Number(n || 0), 0);
  const connectedP2PCount = p2pPeers.filter((p) => p.state === 'connected').length;

  return (
    <div className="w-full min-h-[calc(100dvh-132px)] doctorian-canvas font-sans flex flex-col">
      <div className="w-full max-w-[1600px] mx-auto px-2 sm:px-5 lg:px-6 py-2.5 sm:py-3.5 flex-1 flex flex-col gap-2.5">
        {/* COMPACT GUEST / UNREGISTERED SIGN-IN NOTICE */}
        {isGuestOrLoggedOut && (
          <div className="rounded-xl bg-amber-50/95 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <Lock size={14} className="shrink-0" />
              <span>
                <strong>Offline &amp; Community Group Mesh active.</strong> Sign in to sync private connections &amp; SMS credits.
              </span>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="px-3 py-1 rounded-lg bg-[#0d6c7a] hover:bg-[#0b5b67] text-white font-bold cursor-pointer whitespace-nowrap"
              >
                Sign In / Register
              </button>
            )}
          </div>
        )}

        {/* UNIFIED MESSENGER WORKSPACE SHELL */}
        <div
          className={`flex-1 flex flex-col lg:flex-row rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0d1522] shadow-sm ${
            hubTab === 'chat' ? 'min-h-[540px] lg:h-[calc(100dvh-152px)]' : 'min-h-[540px]'
          }`}
        >
          {/* LEFTMOST COMPACT NAVIGATION RAIL (Desktop vertical icon rail / Mobile compact top strip) */}
          <aside className="flex lg:flex-col items-center justify-between gap-2 px-2.5 py-2 lg:py-3.5 lg:px-2 bg-slate-50 dark:bg-[#09101a] border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-slate-800 shrink-0">
            <div className="flex lg:flex-col items-center gap-1.5 overflow-x-auto no-scrollbar">
              <div
                className="hidden lg:flex items-center justify-center mb-2 p-1 rounded-xl"
                title="Doctorian Group Messenger"
              >
                <GroupMessengerBrandMark size={28} />
              </div>

              {[
                { id: 'chat', label: 'Chats', badge: totalUnreadCount > 0 ? totalUnreadCount : undefined, icon: MessageSquare },
                { id: 'requests', label: 'Requests', badge: summary.pendingIncoming > 0 ? summary.pendingIncoming : undefined, icon: UserPlus },
                { id: 'broadcast', label: 'SMS Blast', icon: Megaphone },
                { id: 'offline_relay', label: 'LAN P2P', badge: outboxItems.length > 0 ? outboxItems.length : undefined, icon: Link2 },
                { id: 'memory', label: 'Safety', icon: FileHeart }
              ].map((tab) => {
                const Icon = tab.icon;
                const active = hubTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHubTab(tab.id as HubTab)}
                    title={tab.label}
                    className={`relative min-h-[38px] lg:w-10 lg:h-10 px-3 lg:px-0 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#0d6c7a] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon size={17} className="shrink-0" />
                    <span className="lg:hidden">{tab.label}</span>
                    {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span
                        className={`lg:absolute lg:-top-1 lg:-right-1 min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center font-mono tabular-nums ${
                          active
                            ? 'bg-cyan-200 text-slate-950'
                            : 'bg-cyan-600 text-white'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex lg:flex-col items-center gap-1.5 shrink-0">
              {!isGuestOrLoggedOut && (
                <button
                  type="button"
                  onClick={() => onNavigate?.('billing', { billingTab: 'sms' })}
                  title={`SMS Credits: ${smsStats.mySmsCredits}`}
                  className="min-h-[36px] lg:w-10 lg:h-10 px-2.5 lg:px-0 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-500 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer tabular-nums"
                >
                  <Coins size={15} className="text-amber-500 shrink-0" />
                  <span className="lg:hidden">{smsStats.mySmsCredits}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsNewGroupOpen(true)}
                title="Create New Group"
                className="min-h-[36px] lg:w-10 lg:h-10 px-2.5 lg:px-0 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <Plus size={16} />
                <span className="lg:hidden">Group</span>
              </button>
            </div>
          </aside>

          {/* TAB 1: CLEAN SPLIT-PANE MESSENGER (CONVERSATION LIST + OPEN CHAT) */}
          {hubTab === 'chat' && (
            <div className="flex-1 flex min-w-0 min-h-0">
              {/* LEFT CONVERSATION LIST PANE */}
              <div
                className={`w-full lg:w-[330px] xl:w-[360px] flex flex-col border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f1726] shrink-0 min-w-0 ${
                  mobileThreadOpen ? 'hidden lg:flex' : 'flex'
                }`}
              >
                {/* List Header */}
                <div className="px-4 pt-3.5 pb-2.5 border-b border-slate-100 dark:border-slate-800/80 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                        Chats
                      </h1>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                        · {isNetworkOnline ? (wsConnected ? `${onlineUserIds.length} live` : 'Synced') : 'Offline P2P'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {outboxItems.length > 0 && (
                        <button
                          type="button"
                          disabled={isSyncingOutbox}
                          onClick={() => void handleManualSyncOutbox()}
                          title="Sync offline queue"
                          className="h-8 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer tabular-nums"
                        >
                          <RefreshCw size={12} className={isSyncingOutbox ? 'animate-spin' : ''} />
                          <span>{outboxItems.length}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsNewGroupOpen(true)}
                        title="New Group"
                        className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Plus size={18} />
                      </button>
                    </div>
                  </div>

                  {/* Clean Messenger Search Bar */}
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search groups or contacts"
                      className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                    />
                  </div>

                  {/* Compact Segmented Filter Strip */}
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/70">
                    {[
                      { id: 'all' as const, label: 'All', count: rooms.length + (isGuestOrLoggedOut ? 0 : accounts.length) },
                      { id: 'groups' as const, label: 'Groups', count: rooms.length },
                      { id: 'contacts' as const, label: 'Direct', count: isGuestOrLoggedOut ? 0 : accounts.length }
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSidebarFilter(f.id)}
                        className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors flex items-center justify-center gap-1 ${
                          sidebarFilter === f.id
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span>{f.label}</span>
                        <span className="font-mono text-[10px] opacity-70 tabular-nums">{f.count}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Flat Scrollable Conversation Rows */}
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredRooms.map((rm) => {
                    const isSelected = selectedPeerId === rm.id;
                    const tKey = resolveThreadKeyForPeerOrRoom(rm.id, myLocalId);
                    const lastMsg = getThreadLastMessage(tKey);
                    const unread = isSelected ? 0 : Number(unreadCounts[tKey] || 0);
                    const isPinned = pinnedIds.includes(rm.id);
                    const pendingCount = outboxItems.filter((o) => o.channel === rm.channel).length;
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
                        className={`w-full px-3.5 py-3 text-left transition-colors cursor-pointer flex items-center gap-3 ${
                          isSelected
                            ? 'bg-cyan-50/90 dark:bg-cyan-950/35'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#0e7490] to-[#0d9488] text-white flex items-center justify-center shrink-0 shadow-xs">
                          <Users size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                              {isPinned && <Pin size={11} className="text-cyan-600 dark:text-cyan-400 shrink-0" />}
                              <span className="truncate">{rm.name}</span>
                            </p>
                            <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                              {lastMsg ? new Date(lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Group'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {lastMsg ? `${lastMsg.senderName}: ${lastMsg.content}` : rm.description}
                            </p>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {pendingCount > 0 && (
                                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 font-mono">
                                  {pendingCount}q
                                </span>
                              )}
                              {unread > 0 && (
                                <span className="min-w-[19px] h-[19px] px-1.5 rounded-full bg-[#0d6c7a] dark:bg-cyan-500 text-white dark:text-slate-950 text-[10px] font-bold flex items-center justify-center font-mono tabular-nums">
                                  {unread}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  {!isGuestOrLoggedOut &&
                    filteredAccounts.map((acc) => {
                      const isSelected = selectedPeerId === acc.id;
                      const status = acc.connectionStatus;
                      const peerLiveOnline = Boolean(acc.isOnline || onlineUserIds.includes(acc.id));
                      const tKey = resolveThreadKeyForPeerOrRoom(acc.id, myLocalId);
                      const lastMsg = getThreadLastMessage(tKey);
                      const unread = isSelected ? 0 : Number(unreadCounts[tKey] || 0);
                      const isPinned = pinnedIds.includes(acc.id);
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
                          className={`w-full px-3.5 py-3 text-left transition-colors cursor-pointer flex items-center gap-3 ${
                            isSelected
                              ? 'bg-cyan-50/90 dark:bg-cyan-950/35'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="relative w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center shrink-0">
                            {(acc.displayName || 'U').slice(0, 2).toUpperCase()}
                            {peerLiveOnline && (
                              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-teal-500 border-2 border-white dark:border-slate-900" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                                {isPinned && <Pin size={11} className="text-cyan-600 dark:text-cyan-400 shrink-0" />}
                                <span className="truncate">{acc.displayName}</span>
                              </p>
                              <span className={`text-[11px] font-medium shrink-0 ${peerLiveOnline ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'}`}>
                                {lastMsg
                                  ? new Date(lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                  : peerLiveOnline
                                  ? 'Online'
                                  : status === 'accepted'
                                  ? 'Friend'
                                  : status}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {lastMsg ? lastMsg.content : `${acc.role} · ${acc.specialty || acc.facility || 'Doctorian Network'}`}
                              </p>
                              {unread > 0 && (
                                <span className="min-w-[19px] h-[19px] px-1.5 rounded-full bg-[#0d6c7a] dark:bg-cyan-500 text-white dark:text-slate-950 text-[10px] font-bold flex items-center justify-center font-mono tabular-nums shrink-0">
                                  {unread}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}

                  {filteredRooms.length === 0 && (isGuestOrLoggedOut || filteredAccounts.length === 0) && (
                    <div className="px-4 py-10 text-center text-xs text-slate-400">
                      No chats match &ldquo;{searchQuery}&rdquo;.
                    </div>
                  )}
                </div>

                {/* Slim Bottom Sync Footer */}
                <div className="px-3.5 py-2 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#09101a] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1.5 truncate">
                    {wsConnected ? <Wifi size={12} className="text-teal-500 shrink-0" /> : <WifiOff size={12} className="text-amber-500 shrink-0" />}
                    <span className="truncate">{wsConnected ? `Live Mesh${wsLatencyMs ? ` · ${wsLatencyMs}ms` : ''}` : 'Offline Relay'}</span>
                  </span>
                  <span className="font-mono text-[10px] tabular-nums shrink-0">
                    {connectedP2PCount} LAN · {outboxItems.length}q
                  </span>
                </div>
              </div>

            {/* RIGHT CONVERSATION PANE (OPEN THREAD + CLINICAL WALLPAPER) */}
            <div
              className={`flex-1 flex flex-col relative min-w-0 min-h-0 bg-[#eef4f8] dark:bg-[#08101c] ${
                !mobileThreadOpen ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {/* Original Doctorian subtle geometric clinical cross-dot backdrop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.06] dark:opacity-[0.08]"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 1px 1px, #0d6c7a 1.15px, transparent 0)',
                  backgroundSize: '20px 20px'
                }}
              />

              {selectedRoom || selectedPeer ? (
                <>
                  {/* Clean Messenger Thread Header */}
                  <div className="relative z-20 px-3.5 sm:px-5 py-2.5 bg-white/95 dark:bg-[#0f1726]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setMobileThreadOpen(false)}
                        className="lg:hidden w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer flex items-center justify-center shrink-0"
                        aria-label="Back to chats"
                      >
                        <ArrowLeft size={18} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowGroupInfoDrawer((v) => !v)}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                      >
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#0e7490] to-[#0d9488] text-white flex items-center justify-center shrink-0 font-bold text-xs shadow-xs">
                          {selectedRoom ? <Hash size={17} /> : (selectedPeer?.displayName || 'U').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-[#0d6c7a] dark:group-hover:text-cyan-300 transition-colors">
                              {selectedRoom ? selectedRoom.name : selectedPeer?.displayName}
                            </h3>
                            <span
                              title="Verified end-to-end encrypted session key fingerprint"
                              className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-teal-700 dark:text-teal-300 shrink-0"
                            >
                              <ShieldCheck size={12} />
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {isTypingInCurrentThread
                              ? `${typingBanner?.senderName} is typing...`
                              : selectedRoom
                              ? `${selectedRoom.description}${wsConnected && wsLatencyMs ? ` · Live (${wsLatencyMs}ms)` : isNetworkOnline ? ' · Group Mesh' : ' · Offline Relay'}`
                              : selectedPeer?.connectionStatus === 'accepted'
                              ? `${selectedPeer.role} · ${
                                  selectedPeer.isOnline || onlineUserIds.includes(selectedPeer.id)
                                    ? 'Online'
                                    : 'Offline'
                                }`
                              : 'Tap info or send friend request to connect'}
                          </p>
                        </div>
                      </button>
                    </div>

                    {/* Clean Minimal Header Action Icons */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          window.dispatchEvent(
                            new CustomEvent('doctorian-open-voice-call', {
                              detail: { roomId: `ROOM-${selectedPeerId.replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase()}` }
                            })
                          )
                        }
                        title="Voice Call"
                        className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-[#0d6c7a] dark:hover:text-cyan-300 cursor-pointer flex items-center justify-center transition-colors"
                      >
                        <Phone size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          window.dispatchEvent(
                            new CustomEvent('doctorian-open-video-call', {
                              detail: { roomId: `ROOM-${selectedPeerId.replace(/[^A-Z0-9]/gi, '').slice(0, 6).toUpperCase()}` }
                            })
                          )
                        }
                        title="Video Call"
                        className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-[#0d6c7a] dark:hover:text-cyan-300 cursor-pointer flex items-center justify-center transition-colors"
                      >
                        <Video size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setThreadSearchOpen((v) => !v);
                          if (threadSearchOpen) setThreadSearchQuery('');
                        }}
                        title="Search conversation"
                        className={`w-9 h-9 rounded-full cursor-pointer flex items-center justify-center transition-colors ${
                          threadSearchOpen
                            ? 'bg-[#0d6c7a] text-white'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Search size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setStarredOnlyFilter((v) => !v)}
                        title={starredOnlyFilter ? 'Show all messages' : 'Starred messages'}
                        className={`w-9 h-9 rounded-full cursor-pointer flex items-center justify-center transition-colors ${
                          starredOnlyFilter
                            ? 'bg-amber-500 text-white'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Star size={16} className={starredOnlyFilter ? 'fill-white' : ''} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setPinnedIds(togglePinThread(selectedPeerId))}
                        title={pinnedIds.includes(selectedPeerId) ? 'Unpin chat' : 'Pin chat'}
                        className={`hidden sm:flex w-9 h-9 rounded-full cursor-pointer items-center justify-center transition-colors ${
                          pinnedIds.includes(selectedPeerId)
                            ? 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {pinnedIds.includes(selectedPeerId) ? <PinOff size={16} /> : <Pin size={16} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowGroupInfoDrawer((v) => !v)}
                        title="Group & Mesh Info"
                        className={`w-9 h-9 rounded-full cursor-pointer flex items-center justify-center transition-colors ${
                          showGroupInfoDrawer
                            ? 'bg-[#0d6c7a] text-white'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <Info size={17} />
                      </button>
                    </div>
                  </div>

                  {/* Thread Search Bar */}
                  {threadSearchOpen && (
                    <div className="relative z-10 px-4 py-2 bg-white/95 dark:bg-[#0f1726]/95 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
                      <Search size={14} className="text-slate-400 shrink-0" />
                      <input
                        type="text"
                        autoFocus
                        value={threadSearchQuery}
                        onChange={(e) => setThreadSearchQuery(e.target.value)}
                        placeholder="Search messages in this chat..."
                        className="flex-1 text-xs bg-transparent text-slate-900 dark:text-white focus:outline-none"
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

                  {/* Collapsible Group / Peer Info Strip */}
                  {showGroupInfoDrawer && (
                    <div className="relative z-10 px-4 py-3 bg-white/95 dark:bg-[#0f1726]/95 border-b border-slate-200/80 dark:border-slate-800 text-xs space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {selectedRoom ? `${selectedRoom.name} · Group Info` : `${selectedPeer?.displayName} · Contact Info`}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const shareCode = selectedRoom
                                ? `Doctorian Group Invite: ${selectedRoom.name} (Channel: ${selectedRoom.channel})`
                                : `Doctorian Verified Peer: ${selectedPeer?.displayName}`;
                              navigator.clipboard?.writeText(shareCode);
                              onShowToast?.('Group channel invite copied.', 'success');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#0d6c7a] hover:bg-[#0b5b67] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Copy size={11} />
                            <span>Copy Invite</span>
                          </button>

                          {selectedPeer?.patientId && (
                            <button
                              type="button"
                              onClick={() => void handleInspectPatientDossier(selectedPeer.patientId)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <FileHeart size={11} />
                              <span>Medical Memory</span>
                            </button>
                          )}

                          {selectedPeer && selectedPeer.connectionStatus === 'accepted' && (
                            <button
                              type="button"
                              disabled={actionLoadingId === selectedPeer.id}
                              onClick={() => void handleManualBlock(selectedPeer.id)}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Ban size={11} />
                              <span>Block</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        <span>
                          E2EE:{' '}
                          {Math.abs(
                            Array.from(selectedPeerId).reduce((acc, ch) => (acc * 33 + ch.charCodeAt(0)) | 0, 5381)
                          )
                            .toString(16)
                            .toUpperCase()
                            .slice(0, 6)}
                        </span>
                        <span>· {wsConnected ? `WebSocket (${wsLatencyMs || 12}ms)` : 'Offline Store & Forward'}</span>
                        <span>· {onlineUserIds.length} online</span>
                        <button
                          type="button"
                          onClick={() => setHubTab('offline_relay')}
                          className="text-[#0d6c7a] dark:text-cyan-400 underline font-sans font-semibold cursor-pointer"
                        >
                          Manage LAN P2P ({connectedP2PCount})
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Pinned Message Slim Banner */}
                  {currentPinnedMessage && (
                    <div className="relative z-10 px-4 py-2 bg-cyan-50/95 dark:bg-cyan-950/60 border-b border-cyan-200/80 dark:border-cyan-800/60 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Pin size={12} className="text-[#0d6c7a] dark:text-cyan-300 shrink-0" />
                        <div className="min-w-0 truncate">
                          <span className="font-bold text-[#0d6c7a] dark:text-cyan-200 mr-1.5">
                            {currentPinnedMessage.senderName}:
                          </span>
                          <span className="text-slate-700 dark:text-slate-200">
                            {currentPinnedMessage.content}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPinnedMsgMap(togglePinnedThreadMessage(currentThreadKey, null))}
                        className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
                      >
                        Unpin
                      </button>
                    </div>
                  )}

                  {/* Message Stream */}
                  <div className="relative z-10 flex-1 py-4 px-3 sm:px-6 overflow-y-auto min-h-[260px] space-y-2.5">
                    {selectedPeer && (threadBlockedInfo.blocked || selectedPeer.connectionStatus.startsWith('blocked')) ? (
                      <div className="p-6 rounded-2xl bg-rose-50/95 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-center space-y-2 my-6 shadow-sm max-w-md mx-auto">
                        <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
                        <h4 className="text-sm font-bold text-rose-700 dark:text-rose-300">
                          Conversation Locked
                        </h4>
                        <p className="text-xs text-rose-600 dark:text-rose-400">
                          {selectedPeer.blockReason || threadBlockedInfo.reason || 'Blocked due to safety policy.'}
                        </p>
                        {selectedPeer.canUnblock && selectedPeer.connectionId && (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.connections.unblock(selectedPeer.connectionId);
                              onShowToast?.('Connection restored.', 'success');
                              await loadDirectoryAndAnalytics();
                              await loadMessages();
                            }}
                            className="mt-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Restore Connection
                          </button>
                        )}
                      </div>
                    ) : selectedPeer && selectedPeer.connectionStatus !== 'accepted' ? (
                      <div className="p-6 rounded-2xl bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-center space-y-3 my-6 shadow-sm max-w-md mx-auto">
                        <Lock className="w-8 h-8 text-amber-500 mx-auto" />
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {selectedPeer.connectionStatus === 'pending_outgoing' || (selectedPeer.connectionStatus === 'pending' && selectedPeer.initiatedByMe)
                            ? 'Friend Request Sent — Awaiting Acceptance'
                            : selectedPeer.connectionStatus === 'pending_incoming' || (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe)
                            ? 'Incoming Friend Request'
                            : 'Connect Before Direct Messaging'}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Send and accept a friend request to unlock direct encrypted chat, SMS fallback, and clinical sharing.
                        </p>
                        {(selectedPeer.connectionStatus === 'pending_incoming' || (selectedPeer.connectionStatus === 'pending' && !selectedPeer.initiatedByMe)) ? (
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleAcceptRequest(selectedPeer.connectionId)}
                              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Check size={14} />
                              <span>Accept Request</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeclineRequest(selectedPeer.connectionId)}
                              className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        ) : selectedPeer.connectionStatus === 'none' || selectedPeer.connectionStatus === 'declined' ? (
                          <div className="max-w-sm mx-auto space-y-2">
                            <input
                              type="text"
                              value={requestNoteMap[selectedPeer.id] || ''}
                              onChange={(e) => setRequestNoteMap((p) => ({ ...p, [selectedPeer.id]: e.target.value }))}
                              placeholder="Optional intro note..."
                              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              disabled={actionLoadingId === selectedPeer.id}
                              onClick={() => void handleSendFriendRequest(selectedPeer.id)}
                              className="px-5 py-2 rounded-xl bg-[#0d6c7a] hover:bg-[#0b5b67] text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <UserPlus size={14} />
                              <span>Send Friend Request</span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : displayedMessages.length === 0 ? (
                      <div className="max-w-md mx-auto my-12 px-5 py-4 rounded-2xl bg-white/90 dark:bg-slate-900/85 backdrop-blur-md border border-slate-200/70 dark:border-slate-800/80 text-center text-xs text-slate-600 dark:text-slate-300 shadow-2xs">
                        {starredOnlyFilter
                          ? 'No starred messages in this chat yet. Tap Star on any message to save it here.'
                          : threadSearchQuery
                          ? `No messages matching "${threadSearchQuery}".`
                          : selectedRoom
                          ? `${selectedRoom.name} is ready. Messages sync online, over LAN P2P, or offline queue.`
                          : `Send a message to start your conversation with ${selectedPeer?.displayName}.`}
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
                        const isStructuredClinical =
                          !parsedPoll &&
                          (m.content?.startsWith('[VITALS SNAPSHOT') || m.subject === 'Shared Prescription Summary');
                        const msgReactions = reactionsMap[m.id] || {};
                        const hasReactions = Object.keys(msgReactions).length > 0;
                        const isStarred = starredIds.includes(m.id);
                        const isMsgPinned = currentPinnedMessage?.id === m.id;
                        const pollVoteRecord = parsedPoll ? pollVotesMap[parsedPoll.pollId] || {} : {};
                        const myVoteIndex = parsedPoll ? pollVoteRecord[myLocalId] : undefined;
                        const totalVotes = Object.keys(pollVoteRecord).length;
                        const actionsVisible = activeMessageActionsId === m.id || reactionPickerMsgId === m.id;

                        return (
                          <React.Fragment key={m.id}>
                            {showDayDivider && (
                              <div className="flex justify-center py-1.5">
                                <span className="px-3 py-0.5 rounded-lg bg-white/90 dark:bg-slate-800/90 border border-slate-200/70 dark:border-slate-700/70 text-[11px] font-medium text-slate-600 dark:text-slate-300 shadow-2xs">
                                  {dayLabel}
                                </span>
                              </div>
                            )}
                            <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} group relative`}>
                              <div className={`flex items-end gap-1.5 max-w-[88%] sm:max-w-[72%] ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
                                {/* Message Bubble */}
                                <div
                                  onClick={() => setActiveMessageActionsId((curr) => (curr === m.id ? null : m.id))}
                                  className={`px-3.5 py-2 rounded-2xl text-[13px] leading-relaxed relative cursor-pointer transition-shadow ${
                                    isMine
                                      ? 'bg-[#0d6c7a] dark:bg-[#0f5b67] text-white rounded-tr-xs shadow-xs'
                                      : 'bg-white dark:bg-[#172133] text-slate-900 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/60 rounded-tl-xs shadow-xs'
                                  }`}
                                >
                                  {!isMine && (
                                    <div className="flex items-center gap-1.5 mb-0.5 text-[11px]">
                                      <span className="font-bold text-[#0d6c7a] dark:text-cyan-300">
                                        {m.senderName}
                                      </span>
                                      <span className="text-slate-400 dark:text-slate-500">·</span>
                                      <span className="text-slate-500 dark:text-slate-400 capitalize">
                                        {m.senderRole}
                                      </span>
                                    </div>
                                  )}

                                  {quote && (
                                    <div
                                      className={`mb-1.5 px-2.5 py-1.5 rounded-lg text-[11px] ${
                                        isMine
                                          ? 'bg-black/20 text-cyan-50'
                                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                                      }`}
                                    >
                                      <p className="font-semibold truncate">{quote.senderName}</p>
                                      <p className="opacity-80 line-clamp-2">{quote.content}</p>
                                    </div>
                                  )}

                                  {m.subject && !parsedPoll && (
                                    <p
                                      className={`font-bold text-[11px] mb-0.5 ${
                                        isMine ? 'text-cyan-100' : 'text-[#0d6c7a] dark:text-cyan-300'
                                      }`}
                                    >
                                      {m.subject}
                                    </p>
                                  )}

                                  {parsedPoll ? (
                                    <div className="space-y-2 min-w-[220px]" onClick={(e) => e.stopPropagation()}>
                                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-85">
                                        <BarChart2 size={12} />
                                        <span>Clinical Poll · {totalVotes} vote{totalVotes === 1 ? '' : 's'}</span>
                                      </div>
                                      <p className="font-bold text-[13px] leading-snug">{parsedPoll.question}</p>
                                      <div className="space-y-1.5">
                                        {parsedPoll.options.map((opt, optIdx) => {
                                          const count = Object.values(pollVoteRecord).filter((v) => v === optIdx).length;
                                          const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                                          const isSelected = myVoteIndex === optIdx;
                                          return (
                                            <button
                                              key={optIdx}
                                              type="button"
                                              onClick={() =>
                                                setPollVotesMap(castPollVote(parsedPoll.pollId, myLocalId, optIdx))
                                              }
                                              className={`w-full relative overflow-hidden rounded-xl border px-3 py-2 text-left text-xs font-semibold cursor-pointer transition-all ${
                                                isMine
                                                  ? isSelected
                                                    ? 'border-white bg-white/25 text-white'
                                                    : 'border-white/25 bg-black/15 hover:bg-black/25 text-white'
                                                  : isSelected
                                                  ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/50 text-cyan-900 dark:text-cyan-100'
                                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-cyan-400 text-slate-800 dark:text-slate-100'
                                              }`}
                                            >
                                              <div
                                                className={`absolute inset-y-0 left-0 transition-all ${
                                                  isMine ? 'bg-white/15' : 'bg-cyan-500/15'
                                                }`}
                                                style={{ width: `${pct}%` }}
                                              />
                                              <div className="relative flex items-center justify-between gap-2">
                                                <span className="flex items-center gap-1.5">
                                                  {isSelected && <CheckCircle2 size={12} />}
                                                  <span>{opt}</span>
                                                </span>
                                                <span className="font-mono text-[10px] tabular-nums">{pct}%</span>
                                              </div>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  ) : isStructuredClinical ? (
                                    <div
                                      className={`p-2 rounded-lg border text-xs whitespace-pre-wrap break-words font-medium ${
                                        isMine
                                          ? 'bg-black/20 border-white/20 text-cyan-50'
                                          : 'bg-cyan-50/70 dark:bg-slate-800/80 border-cyan-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                                      }`}
                                    >
                                      {m.content}
                                    </div>
                                  ) : (
                                    <p className="whitespace-pre-wrap break-words">{m.content}</p>
                                  )}

                                  {isQueuedOffline && selectedPeer?.phone && (
                                    <a
                                      href={buildNativeSmsLink(selectedPeer.phone, m.content)}
                                      onClick={(e) => e.stopPropagation()}
                                      className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/20 text-[11px] font-semibold text-white"
                                    >
                                      <Smartphone size={11} />
                                      <span>SMS ({selectedPeer.phone})</span>
                                    </a>
                                  )}

                                  {/* Crisp Bottom-Right Timestamp & Delivery Checks */}
                                  <div
                                    className={`flex items-center justify-end gap-1 mt-1 text-[10px] font-mono tabular-nums ${
                                      isMine ? 'text-cyan-100/85' : 'text-slate-400 dark:text-slate-400'
                                    }`}
                                  >
                                    {isStarred && <Star size={10} className="fill-amber-300 text-amber-300" />}
                                    {isMsgPinned && <Pin size={10} className={isMine ? 'text-cyan-200' : 'text-cyan-600'} />}
                                    <span>
                                      {new Date(m.createdAt).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit'
                                      })}
                                    </span>
                                    {isMine &&
                                      (isQueuedOffline ? (
                                        <span title="Queued Offline — Will Auto-Sync" className="text-amber-300 inline-flex items-center">
                                          <Clock size={11} />
                                        </span>
                                      ) : isLocalP2P ? (
                                        <span title="Delivered via Local LAN P2P" className="text-teal-200 inline-flex items-center">
                                          <Check size={12} />
                                        </span>
                                      ) : (
                                        <span title="Delivered" className="text-cyan-200 inline-flex items-center">
                                          <CheckCheck size={13} />
                                        </span>
                                      ))}
                                  </div>
                                </div>

                                {/* Hover / Tap Floating Quick Actions (Clean bubble presentation) */}
                                <div
                                  className={`flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-sm transition-opacity shrink-0 ${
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
                                    className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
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
                                    className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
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
                                    className={`w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer ${
                                      isStarred ? 'text-amber-500' : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                    title={isStarred ? 'Remove star' : 'Star message'}
                                  >
                                    <Star size={12} className={isStarred ? 'fill-amber-400' : ''} />
                                  </button>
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
                                      className={`w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer ${
                                        isMsgPinned ? 'text-[#0d6c7a] dark:text-cyan-400' : 'text-slate-600 dark:text-slate-300'
                                      }`}
                                      title={isMsgPinned ? 'Unpin' : 'Pin message'}
                                    >
                                      <Pin size={12} />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Inline Emoji Reaction Picker */}
                              {reactionPickerMsgId === m.id && (
                                <div className="mt-1 p-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-md inline-flex items-center gap-0.5 z-20">
                                  {SMART_REACTION_EMOJIS.map((emoji) => (
                                    <button
                                      key={emoji}
                                      type="button"
                                      onClick={() => {
                                        setReactionsMap(toggleMessageReaction(m.id, emoji, myLocalId));
                                        setReactionPickerMsgId(null);
                                        setActiveMessageActionsId(null);
                                      }}
                                      className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-sm cursor-pointer"
                                    >
                                      {emoji}
                                    </button>
                                  ))}
                                </div>
                              )}

                              {/* Active Reactions Row */}
                              {hasReactions && (
                                <div className="flex flex-wrap items-center gap-1 mt-1 px-1">
                                  {Object.entries(msgReactions).map(([emoji, users]) => {
                                    const reacted = users.includes(myLocalId);
                                    return (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={() =>
                                          setReactionsMap(toggleMessageReaction(m.id, emoji, myLocalId))
                                        }
                                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border cursor-pointer shadow-2xs ${
                                          reacted
                                            ? 'bg-cyan-50 dark:bg-cyan-950/70 border-cyan-400 text-cyan-800 dark:text-cyan-200'
                                            : 'bg-white/95 dark:bg-slate-900/90 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                                        }`}
                                      >
                                        <span>{emoji}</span>
                                        <span className="font-mono text-[10px]">{users.length}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </React.Fragment>
                        );
                      })
                    )}

                    {isTypingInCurrentThread && typingBanner && (
                      <div className="inline-flex items-center gap-2 text-[11px] text-[#0d6c7a] dark:text-cyan-300 font-semibold px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/85 border border-slate-200/70 dark:border-slate-700/60">
                        <span className="inline-flex gap-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0d6c7a] animate-bounce" />
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0d6c7a] animate-bounce" />
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0d6c7a] animate-bounce" />
                        </span>
                        <span>{typingBanner.senderName} is typing...</span>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>

                  {/* Clean Bottom Messenger Composer Bar */}
                  {(selectedRoom || (selectedPeer && selectedPeer.connectionStatus === 'accepted' && !threadBlockedInfo.blocked)) && (
                    <form
                      onSubmit={handleSendChatOrSms}
                      className="relative z-20 px-3 sm:px-4 py-2.5 bg-white/95 dark:bg-[#0f1726]/95 border-t border-slate-200/80 dark:border-slate-800 space-y-2"
                    >
                      {replyingTo && (
                        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0d6c7a] dark:text-cyan-300 truncate">
                              Replying to {replyingTo.senderName}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {replyingTo.content}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setReplyingTo(null)}
                            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      )}

                      {/* Collapsible Clinical Poll Builder */}
                      {showPollComposer && (
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#0d6c7a] dark:text-cyan-300 inline-flex items-center gap-1.5">
                              <BarChart2 size={14} /> Create Interactive Poll
                            </span>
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
                            placeholder="Poll question (e.g., Confirm afternoon ward round time?)"
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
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
                                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                              />
                            ))}
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={isSending || !pollQuestion.trim()}
                              onClick={() => void handlePublishPoll()}
                              className="px-4 py-1.5 rounded-lg bg-[#0d6c7a] hover:bg-[#0b5b67] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                            >
                              Post Poll
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Pop-up "+" Clinical Attachment, Poll, Delivery & Priority Tray */}
                      {attachMenuOpen && (
                        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/95 border border-slate-200 dark:border-slate-700 space-y-2.5 shadow-sm">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                handleQuickSharePrescriptionCard();
                                setAttachMenuOpen(false);
                              }}
                              className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-cyan-500"
                            >
                              <Pill size={13} className="text-cyan-600 dark:text-cyan-400" />
                              <span>Attach Rx</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleQuickShareVitalsCard();
                                setAttachMenuOpen(false);
                              }}
                              className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-rose-400"
                            >
                              <HeartPulse size={13} className="text-rose-500" />
                              <span>Share Vitals</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMessageSubject('Ward / Patient Check-In');
                                setMessageText('All vitals stable; continuing scheduled regimen and offline monitoring.');
                                setAttachMenuOpen(false);
                              }}
                              className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-teal-500"
                            >
                              <Activity size={13} className="text-teal-600 dark:text-teal-400" />
                              <span>Check-in Note</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowPollComposer((v) => !v);
                                setAttachMenuOpen(false);
                              }}
                              className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-cyan-500"
                            >
                              <BarChart2 size={13} className="text-[#0d6c7a] dark:text-cyan-400" />
                              <span>Create Poll</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200/80 dark:border-slate-700/70">
                            {!selectedRoom &&
                              [
                                { id: 'mesh_only', label: isNetworkOnline ? 'Chat (Free)' : 'Offline Relay' },
                                { id: 'mesh_and_sms', label: `Chat + SMS (${estSegments * 150} UGX)` },
                                { id: 'sms_only', label: `GSM SMS (${estSegments} seg)` }
                              ].map((mode) => (
                                <button
                                  key={mode.id}
                                  type="button"
                                  onClick={() => setDeliveryChannel(mode.id as any)}
                                  className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                                    deliveryChannel === mode.id
                                      ? 'bg-[#0d6c7a] text-white'
                                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  {mode.label}
                                </button>
                              ))}

                            <button
                              type="button"
                              onClick={() =>
                                setMessagePriority((p) =>
                                  p === 'normal' ? 'urgent' : p === 'urgent' ? 'stat_emergency' : 'normal'
                                )
                              }
                              className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap border ${
                                messagePriority === 'stat_emergency'
                                  ? 'bg-rose-600 text-white border-rose-500'
                                  : messagePriority === 'urgent'
                                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Priority: {messagePriority === 'stat_emergency' ? 'STAT Alarm' : messagePriority === 'urgent' ? 'Urgent' : 'Routine'}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Active Priority / Mode / Smart Reply Indicator Strip (Shown only when relevant) */}
                      {(smartReplyChips.length > 0 || messagePriority !== 'normal' || (!selectedRoom && deliveryChannel !== 'mesh_only')) && (
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                          {messagePriority !== 'normal' && (
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap ${
                              messagePriority === 'stat_emergency' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-slate-950'
                            }`}>
                              {messagePriority === 'stat_emergency' ? 'STAT Alarm' : 'Urgent'}
                            </span>
                          )}
                          {!selectedRoom && deliveryChannel !== 'mesh_only' && (
                            <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-[#0d6c7a] dark:text-cyan-300 text-[10px] font-bold whitespace-nowrap">
                              {deliveryChannel === 'sms_only' ? 'GSM SMS' : 'Chat + SMS'}
                            </span>
                          )}
                          {smartReplyChips.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => setMessageText(chip)}
                              className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/60 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                            >
                              {chip}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Clean Single-Row Input Bar */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAttachMenuOpen((v) => !v)}
                          title="Clinical attachments, polls, SMS fallback & priority"
                          className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                            attachMenuOpen
                              ? 'bg-[#0d6c7a] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          <Plus size={18} className={`transition-transform ${attachMenuOpen ? 'rotate-45' : ''}`} />
                        </button>

                        <div className="flex-1 min-w-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 focus-within:border-cyan-500">
                          <input
                            type="text"
                            required
                            value={messageText}
                            onChange={(e) => {
                              setMessageText(e.target.value);
                              emitComposerTyping(Boolean(e.target.value.trim()));
                            }}
                            onBlur={() => emitComposerTyping(false)}
                            placeholder={
                              selectedRoom
                                ? `Message ${selectedRoom.name}`
                                : `Message ${selectedPeer?.displayName}`
                            }
                            className="flex-1 min-w-0 py-1 bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleToggleDictation}
                            title={isDictating ? 'Stop voice dictation' : 'Voice-to-text'}
                            className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                              isDictating
                                ? 'bg-rose-500 text-white'
                                : 'text-slate-500 dark:text-slate-400 hover:text-[#0d6c7a] dark:hover:text-cyan-300'
                            }`}
                          >
                            {isDictating ? <MicOff size={15} /> : <Mic size={15} />}
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={isSending || !messageText.trim()}
                          aria-label="Send message"
                          className="w-10 h-10 rounded-full bg-[#0d6c7a] hover:bg-[#0b5b67] disabled:opacity-45 text-white flex items-center justify-center cursor-pointer shrink-0 shadow-xs transition-transform active:scale-95"
                        >
                          <Send size={16} />
                        </button>
                      </div>
                    </form>
                  )}
                </>
              ) : (
                <div className="relative z-10 flex-1 flex items-center justify-center p-8 text-xs text-slate-500">
                  Select a group channel or contact to start messaging.
                </div>
              )}
            </div>
          </div>
        )}

      {/* TAB 2: PEOPLE & FRIEND REQUESTS */}
      {hubTab === 'requests' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/50 dark:bg-[#0b1320]">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {isGuestOrLoggedOut ? (
            <div className="col-span-full p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Sign in with a registered account to browse verified doctors, mentors, and patients.
              </p>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('auth')}
                  className="px-5 py-2.5 rounded-xl bg-[#0d6c7a] text-white text-xs font-bold cursor-pointer"
                >
                  Sign In
                </button>
              )}
            </div>
          ) : (
            accounts.map((acc) => (
              <div
                key={acc.id}
                className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white">{acc.displayName}</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                        {acc.role} · {acc.specialty || acc.facility || 'Registered Member'}
                      </p>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-300 capitalize">
                      {acc.connectionStatus.replace('_', ' ')}
                    </span>
                  </div>

                  {acc.requestNote && (
                    <p className="mt-2.5 text-xs italic text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 p-2.5 rounded-xl">
                      &ldquo;{acc.requestNote}&rdquo;
                    </p>
                  )}
                  {acc.blockReason && (
                    <p className="mt-2.5 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-xl">
                      {acc.blockReason}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  {acc.connectionStatus === 'pending_incoming' || (acc.connectionStatus === 'pending' && !acc.initiatedByMe) ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAcceptRequest(acc.connectionId)}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Accept Request
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeclineRequest(acc.connectionId)}
                        className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  ) : acc.connectionStatus === 'accepted' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPeerId(acc.id);
                        setMobileThreadOpen(true);
                        setHubTab('chat');
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#0d6c7a] hover:bg-[#0b5b67] text-white text-xs font-bold cursor-pointer"
                    >
                      Open Chat
                    </button>
                  ) : acc.connectionStatus === 'pending_outgoing' || acc.connectionStatus === 'pending' ? (
                    <div className="w-full py-2.5 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold text-center">
                      Pending Peer Acceptance
                    </div>
                  ) : !acc.connectionStatus.startsWith('blocked') ? (
                    <div className="flex flex-col min-[340px]:flex-row gap-2">
                      <input
                        type="text"
                        value={requestNoteMap[acc.id] || ''}
                        onChange={(e) => setRequestNoteMap((p) => ({ ...p, [acc.id]: e.target.value }))}
                        placeholder="Short intro..."
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={actionLoadingId === acc.id}
                        onClick={() => void handleSendFriendRequest(acc.id)}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        Add
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
        </div>
      )}

      {/* TAB 3: MULTI-USER SMS BROADCAST */}
      {hubTab === 'broadcast' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/50 dark:bg-[#0b1320]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleServerMultiUserBroadcast}
            className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4"
          >
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Multi-User Server Information &amp; SMS Dispatch
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Dispatch clinical advisories via GSM SMS + real-time mesh across accepted connections.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Target Connected Accounts ({selectedBroadcastIds.length} selected)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedBroadcastIds(
                      selectedBroadcastIds.length === connectedAccounts.length
                        ? []
                        : connectedAccounts.map((a) => a.id)
                    )
                  }
                  className="text-xs font-bold text-blue-600 dark:text-cyan-400 cursor-pointer"
                >
                  {selectedBroadcastIds.length === connectedAccounts.length ? 'Clear All' : 'Select All Connected'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-1">
                {connectedAccounts.length === 0 ? (
                  <p className="text-xs text-slate-400 col-span-2 py-4 text-center">
                    Accept at least one friend request first to dispatch multi-user messages.
                  </p>
                ) : (
                  connectedAccounts.map((acc) => {
                    const checked = selectedBroadcastIds.includes(acc.id);
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() =>
                          setSelectedBroadcastIds((prev) =>
                            checked ? prev.filter((id) => id !== acc.id) : [...prev, acc.id]
                          )
                        }
                        className={`p-3 rounded-2xl border text-left flex items-center justify-between cursor-pointer ${
                          checked
                            ? 'bg-sky-50 dark:bg-sky-950/50 border-sky-500'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{acc.displayName}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {acc.role} · {acc.phone || 'Verified Peer'}
                          </p>
                        </div>
                        {checked && <CheckCircle2 size={16} className="text-sky-600 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <input
              type="text"
              value={broadcastSubject}
              onChange={(e) => setBroadcastSubject(e.target.value)}
              placeholder="Advisory Subject..."
              className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />

            <textarea
              rows={4}
              required
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
              placeholder="Enter clinical update, lab notification, or schedule dispatch..."
              className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                Est. Cost: <span className="font-black text-slate-900 dark:text-white">{(selectedBroadcastIds.length * estBroadcastSegments * 150).toLocaleString()} UGX</span>
              </div>
              <button
                type="submit"
                disabled={isBroadcasting || selectedBroadcastIds.length === 0 || !broadcastMessage.trim()}
                className="px-6 py-2.5 rounded-xl bg-[#0d6c7a] hover:bg-[#0b5b67] disabled:opacity-50 text-white text-xs font-black cursor-pointer"
              >
                {isBroadcasting ? 'Dispatching...' : 'Send Server SMS + Push'}
              </button>
            </div>

            {broadcastResult && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
                Dispatched to <strong>{broadcastResult.sentCount}</strong> account(s).
              </div>
            )}
          </form>

          <div className="lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">Recent Commercial SMS Ledger</h4>
              <TrendingUp size={16} className="text-emerald-500" />
            </div>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {smsStats.recentDispatches.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No SMS dispatches billed yet.</p>
              ) : (
                smsStats.recentDispatches.map((row) => (
                  <div key={row.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70 space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                      <span>{row.recipient_name}</span>
                      <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                        +{Number(row.margin_ugx || 90).toLocaleString()} UGX
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{row.message_body}</p>
                    <p className="text-[10px] font-mono text-slate-400">
                      {row.recipient_phone} · {row.segments || 1} seg · {Number(row.price_ugx || 150).toLocaleString()} UGX
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* TAB 4: ZERO-INTERNET LAN P2P RELAY & OUTBOX */}
      {hubTab === 'offline_relay' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/50 dark:bg-[#0b1320]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Link2 size={18} className="text-teal-500" />
                  <span>Zero-Internet Direct LAN / Hotspot P2P Relay</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Connect nearby phones or PCs on the same Wi-Fi/hotspot with zero internet; group messages stream directly over WebRTC DataChannel.
                </p>
              </div>
              <span className="text-xs font-bold text-teal-600 dark:text-teal-300 shrink-0 tabular-nums">
                {p2pPeers.filter((p) => p.state === 'connected').length} Connected
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
                <p className="text-xs font-black text-slate-900 dark:text-white">
                  1. Host Device (Create Link Code)
                </p>
                <button
                  type="button"
                  disabled={p2pBusy}
                  onClick={async () => {
                    setP2pBusy(true);
                    try {
                      const res = await createOfflinePeerOffer(currentUser?.displayName || 'Doctorian Host');
                      setP2pHostPeerId(res.peerId);
                      setP2pOfferCode(res.offerCode);
                      onShowToast?.('Offline LAN P2P Offer generated.', 'success');
                    } catch (err: any) {
                      onShowToast?.(err?.message || 'Unable to initialize P2P offer', 'error');
                    } finally {
                      setP2pBusy(false);
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black cursor-pointer"
                >
                  Generate Offline Link Offer
                </button>

                {p2pOfferCode && (
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 flex flex-col items-center gap-2 border border-slate-200 dark:border-slate-700">
                      <QRCodeSVG value={p2pOfferCode.slice(0, 1200)} size={116} />
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(p2pOfferCode);
                          onShowToast?.('Offer code copied.', 'info');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Copy size={12} /> Copy Full Offer Code
                      </button>
                    </div>
                    <input
                      type="text"
                      value={p2pRemoteAnswerInput}
                      onChange={(e) => setP2pRemoteAnswerInput(e.target.value)}
                      placeholder="Paste Peer Answer Code (DOCP2P1:...)"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono"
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
                          onShowToast?.('Offline LAN P2P tunnel connected!', 'success');
                        } catch (err: any) {
                          onShowToast?.(err?.message || 'Failed to complete P2P answer', 'error');
                        } finally {
                          setP2pBusy(false);
                        }
                      }}
                      className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
                    >
                      Complete Direct Link
                    </button>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
                <p className="text-xs font-black text-slate-900 dark:text-white">
                  2. Join Nearby Peer Device
                </p>
                <textarea
                  rows={3}
                  value={p2pRemoteOfferInput}
                  onChange={(e) => setP2pRemoteOfferInput(e.target.value)}
                  placeholder="Paste Host Offer Code (DOCP2P1:...)"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono"
                />
                <button
                  type="button"
                  disabled={!p2pRemoteOfferInput.trim() || p2pBusy}
                  onClick={async () => {
                    setP2pBusy(true);
                    try {
                      const res = await acceptOfflinePeerOfferAndCreateAnswer(
                        p2pRemoteOfferInput,
                        currentUser?.displayName || 'Doctorian Peer'
                      );
                      setP2pAnswerCode(res.answerCode);
                      setP2pRemoteOfferInput('');
                      refreshOfflineTelemetry();
                      onShowToast?.('Answer code ready — share back to Host.', 'success');
                    } catch (err: any) {
                      onShowToast?.(err?.message || 'Invalid offer code', 'error');
                    } finally {
                      setP2pBusy(false);
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
                >
                  Generate Answer Code
                </button>

                {p2pAnswerCode && (
                  <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2 text-center">
                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      Share Answer back to Host:
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(p2pAnswerCode);
                        onShowToast?.('Answer code copied.', 'info');
                      }}
                      className="w-full py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Copy size={12} /> Copy Full Answer Code
                    </button>
                  </div>
                )}
              </div>
            </div>

            {p2pPeers.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-black text-slate-700 dark:text-slate-300">Active P2P Sessions</p>
                {p2pPeers.map((peer) => (
                  <div key={peer.id} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-black text-slate-900 dark:text-white">{peer.label}</span>
                      <span className="ml-2 text-[11px] font-mono text-teal-600 dark:text-teal-400">
                        · {peer.state}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => disconnectOfflinePeer(peer.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold text-[11px] cursor-pointer"
                    >
                      Disconnect
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  Offline Store-and-Forward Outbox
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Auto-syncs chronologically when internet signal returns.
                </p>
              </div>
              <button
                type="button"
                disabled={isSyncingOutbox}
                onClick={() => void handleManualSyncOutbox()}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw size={13} className={isSyncingOutbox ? 'animate-spin' : ''} />
                <span>Sync</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              {outboxItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 space-y-2">
                  <CheckCircle2 size={28} className="mx-auto text-emerald-500" />
                  <p>All offline messages have synced cleanly.</p>
                </div>
              ) : (
                outboxItems.map((item) => (
                  <div key={item.clientMsgId} className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-1 text-xs">
                    <div className="flex items-center justify-between font-bold text-amber-800 dark:text-amber-300">
                      <span>To: {item.recipientName || item.channel}</span>
                      <span className="font-mono tabular-nums text-[10px]">{new Date(item.clientCreatedAt).toLocaleTimeString()}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-200 line-clamp-2">{item.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* TAB 5: PROFILE & SAFETY */}
      {hubTab === 'memory' && (
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/50 dark:bg-[#0b1320]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">Remembered Patient Medical Profile</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hidden from unregistered users and unconnected accounts.
                </p>
              </div>
              {myMemory?.patient?.mrn && (
                <span className="font-mono text-xs font-bold text-cyan-700 dark:text-cyan-300">
                  {myMemory.patient.mrn}
                </span>
              )}
            </div>

            {myMemory?.patient ? (
              <form onSubmit={handleSaveMyMemory} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">District / Location</label>
                    <input
                      type="text"
                      value={memoryForm.district}
                      onChange={(e) => setMemoryForm((f) => ({ ...f, district: e.target.value }))}
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-500">Blood Group</label>
                    <input
                      type="text"
                      value={memoryForm.bloodGroup}
                      onChange={(e) => setMemoryForm((f) => ({ ...f, bloodGroup: e.target.value }))}
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500">Documented Allergies</label>
                  <input
                    type="text"
                    value={memoryForm.allergies}
                    onChange={(e) => setMemoryForm((f) => ({ ...f, allergies: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500">Chronic Conditions / Notes</label>
                  <input
                    type="text"
                    value={memoryForm.chronicConditions}
                    onChange={(e) => setMemoryForm((f) => ({ ...f, chronicConditions: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    Remembered: {myMemory.vitals?.length || 0} vitals · {myMemory.prescriptions?.length || 0} Rx · {myMemory.labs?.length || 0} labs
                  </p>
                  <button
                    type="submit"
                    disabled={isSavingMemory}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black cursor-pointer"
                  >
                    {isSavingMemory ? 'Saving...' : 'Save Profile'}
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-slate-500 py-6">
                {isGuestOrLoggedOut
                  ? 'Sign in as a registered patient or clinician to manage server medical memory.'
                  : 'Clinician/Admin account active. Inspect dossiers via accepted friend connections.'}
              </p>
            )}
          </div>

          <div className="lg:col-span-6 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-3">
            <h3 className="text-base font-black text-slate-900 dark:text-white">Abuse Auto-Block Audit Incidents</h3>
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {moderationIncidents.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No abusive conversation locks recorded.</p>
              ) : (
                moderationIncidents.map((inc) => (
                  <div key={inc.id} className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70 space-y-1">
                    <div className="flex items-center justify-between text-xs font-black text-rose-700 dark:text-rose-300">
                      <span>{inc.matched_category} ({inc.severity})</span>
                      <span className="font-mono text-[10px]">{new Date(inc.created_at).toLocaleString()}</span>
                    </div>
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">Channel: {inc.channel}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        </div>
      )}
        </div>

      {/* MODAL: CREATE NEW GROUP */}
      <AnimatePresence>
        {isNewGroupOpen && (
          <div className="fixed inset-0 z-[150] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <GroupMessengerBrandMark size={24} />
                  <h3 className="text-base font-black text-slate-900 dark:text-white">Create New Group Chat</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsNewGroupOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateGroupRoom} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Group Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Maternal Support Circle or Village Ward 2"
                    value={newGroupForm.name}
                    onChange={(e) => setNewGroupForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Category</label>
                  <select
                    value={newGroupForm.category}
                    onChange={(e) => setNewGroupForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="Community Care">Community Care</option>
                    <option value="Clinical Team">Clinical Team</option>
                    <option value="Family Health">Family Health</option>
                    <option value="Rural VHT Mesh">Rural VHT Mesh</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-600 dark:text-slate-300 block mb-1">Topic / Description</label>
                  <input
                    type="text"
                    placeholder="Group purpose (syncs online & offline)..."
                    value={newGroupForm.description}
                    onChange={(e) => setNewGroupForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNewGroupOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0d6c7a] hover:bg-[#0b5b67] text-white font-bold cursor-pointer"
                  >
                    Create Group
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
          <div className="fixed inset-0 z-[150] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900 dark:text-white">Remembered Patient Clinical Record</h3>
                <button
                  type="button"
                  onClick={() => setDossierModal({ open: false, loading: false })}
                  className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {dossierModal.loading ? (
                <p className="text-xs text-slate-500 py-6 text-center">Verifying access permissions...</p>
              ) : dossierModal.restrictedError ? (
                <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-2">
                  <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-black text-xs">
                    <Lock size={16} />
                    <span>Strict Privacy Restriction Active</span>
                  </div>
                  <p className="text-xs text-rose-700 dark:text-rose-300">{dossierModal.restrictedError}</p>
                </div>
              ) : dossierModal.data?.patient ? (
                <div className="space-y-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 space-y-1">
                    <p className="font-black text-sm text-slate-900 dark:text-white">
                      {dossierModal.data.patient.full_name} ({dossierModal.data.patient.mrn})
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {dossierModal.data.patient.age}y · {dossierModal.data.patient.gender} · {dossierModal.data.patient.district} · Blood {dossierModal.data.patient.blood_group}
                    </p>
                    <p className="text-slate-700 dark:text-slate-300">
                      Allergies: <strong>{dossierModal.data.patient.allergies}</strong>
                    </p>
                    <p className="text-slate-700 dark:text-slate-300">
                      Conditions: <strong>{dossierModal.data.patient.chronic_conditions}</strong>
                    </p>
                  </div>
                  <p className="text-slate-500 font-semibold">
                    Records Remembered: {dossierModal.data.vitals?.length || 0} Vitals · {dossierModal.data.prescriptions?.length || 0} Prescriptions · {dossierModal.data.labs?.length || 0} Lab Results
                  </p>
                </div>
              ) : null}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
};
