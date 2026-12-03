/**
 * Doctorian Original Offline-First Communication Server Engine
 *
 * Provides 4 real offline communication layers so clinicians, patients, and rural VHT nodes
 * can keep communicating even with zero internet connectivity:
 *   1. Persistent IndexedDB + localStorage Directory, Room & Thread Mirror
 *   2. Idempotent Store-and-Forward Outbox (`clientMsgId` reconciled via `/api/comm/sync-outbox`)
 *   3. Instant Cross-Tab / PWA Window Broadcast Mesh (`BroadcastChannel`)
 *   4. Zero-Internet LAN/Hotspot Peer-to-Peer WebRTC DataChannel Relay (`RTCPeerConnection` host-ICE)
 */

import { vaultGet, vaultSet } from './offlineVault';

export type OfflineDeliveryStatus =
  | 'QUEUED_OFFLINE'
  | 'DELIVERED_LOCAL_P2P'
  | 'DELIVERED_SERVER'
  | 'REJECTED';

export interface CommRoomSummary {
  id: string;
  name: string;
  channel: string;
  description: string;
  messageCount: number;
  onlineNodes: number;
}

export interface OfflineCommMessage {
  id: string;
  clientMsgId?: string;
  channel: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  recipientId: string;
  recipientName?: string;
  subject?: string;
  content: string;
  priority?: 'normal' | 'urgent' | 'stat_emergency';
  deliveryMode?: 'online' | 'offline_sync' | 'lan_p2p';
  deliveryStatus?: OfflineDeliveryStatus;
  createdAt: string;
  offlineQueued?: boolean;
}

export interface CommOutboxItem {
  clientMsgId: string;
  recipientId: string;
  recipientName?: string;
  channel: string;
  subject?: string;
  content: string;
  priority: 'normal' | 'urgent' | 'stat_emergency';
  clientCreatedAt: string;
  deliveryMode: 'offline_sync' | 'lan_p2p';
  senderId: string;
  senderName: string;
  senderRole: string;
}

export interface OfflineP2PPeerState {
  peerLabel: string;
  state: 'connecting' | 'connected' | 'closed' | 'failed';
  connectedAt?: string;
}

export const DEFAULT_COMM_ROOMS: CommRoomSummary[] = [
  {
    id: 'room:general_ward',
    name: 'General Ward & Triage Channel',
    channel: 'general_ward',
    description: 'Live nurse, physician & patient ward coordination (Offline-capable)',
    messageCount: 0,
    onlineNodes: 0
  },
  {
    id: 'room:emergency_dispatch',
    name: 'Emergency Dispatch (999 / 112)',
    channel: 'emergency_dispatch',
    description: 'Priority ambulance & trauma coordination room (Offline-capable)',
    messageCount: 0,
    onlineNodes: 0
  },
  {
    id: 'room:pharmacy_desk',
    name: 'E-Pharmacy & Prescription Desk',
    channel: 'pharmacy_desk',
    description: 'Medication dispensing & stock check communications',
    messageCount: 0,
    onlineNodes: 0
  },
  {
    id: 'room:vht_field_mesh',
    name: 'VHT Rural & Offline Mesh Channel',
    channel: 'vht_field_mesh',
    description: 'Store-and-forward village health team relay channel',
    messageCount: 0,
    onlineNodes: 0
  }
];

const COMM_DIR_KEY = 'doctorian_comm_dir_v1';
const COMM_ROOMS_KEY = 'doctorian_comm_rooms_v1';
const COMM_OUTBOX_KEY = 'doctorian_comm_outbox_v1';
const COMM_THREADS_PREFIX = 'doctorian_comm_thread_v1_';
const COMM_CHANNEL_NAME = 'doctorian_comm_mesh_v1';

let commBroadcast: BroadcastChannel | null = null;
let flushInFlight: Promise<{ synced: number; rejected: number }> | null = null;

function notifyCommUpdated(type: string, detail?: any) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(type, { detail }));
  }
}

export function getCommBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!commBroadcast) {
    commBroadcast = new BroadcastChannel(COMM_CHANNEL_NAME);
    commBroadcast.onmessage = (ev) => {
      const payload = ev?.data;
      if (!payload) return;
      if (payload.type === 'comm:message' && payload.message) {
        const msg = payload.message as OfflineCommMessage;
        const threadKey = resolveThreadKeyForIncoming(msg);
        appendMessageToThreadCache(threadKey, msg);
        notifyCommUpdated('doctorian-comm-message', msg);
      } else if (payload.type === 'comm:synced') {
        notifyCommUpdated('doctorian-comm-synced', payload.detail);
      }
    };
  }
  return commBroadcast;
}

export function resolveThreadKeyForPeerOrRoom(targetId: string, myUserId?: string): string {
  if (!targetId) return 'global';
  if (targetId.startsWith('room:')) {
    return `room:${targetId.slice(5)}`;
  }
  if (myUserId) {
    const sorted = [myUserId, targetId].sort();
    return `dm:${sorted[0]}__${sorted[1]}`;
  }
  return `dm:${targetId}`;
}

function resolveThreadKeyForIncoming(msg: OfflineCommMessage): string {
  if (msg.channel && msg.channel !== 'direct') {
    return `room:${msg.channel}`;
  }
  if (msg.senderId && msg.recipientId && !msg.recipientId.startsWith('room:') && msg.recipientId !== 'all') {
    const sorted = [msg.senderId, msg.recipientId].sort();
    return `dm:${sorted[0]}__${sorted[1]}`;
  }
  return `room:${msg.channel || 'general_ward'}`;
}

// ---------------------------------------------------------------------------
// 1. PERSISTENT DIRECTORY & THREAD MIRROR
// ---------------------------------------------------------------------------
export function cacheDirectorySnapshot(userId: string, payload: {
  accounts: any[];
  summary: any;
  moderationIncidents: any[];
}) {
  if (!userId || typeof localStorage === 'undefined') return;
  try {
    const record = { ...payload, cachedAt: new Date().toISOString() };
    localStorage.setItem(`${COMM_DIR_KEY}_${userId}`, JSON.stringify(record));
    void vaultSet(`comm_dir_${userId}`, record);
  } catch {}
}

export function loadCachedDirectorySnapshot(userId: string): {
  accounts: any[];
  summary: any;
  moderationIncidents: any[];
  cachedAt?: string;
} | null {
  if (!userId || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${COMM_DIR_KEY}_${userId}`);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

export async function loadCachedDirectoryAsync(userId: string) {
  const syncHit = loadCachedDirectorySnapshot(userId);
  if (syncHit) return syncHit;
  return await vaultGet(`comm_dir_${userId}`, null);
}

export function cacheRoomList(rooms: CommRoomSummary[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(COMM_ROOMS_KEY, JSON.stringify(rooms));
    void vaultSet('comm_rooms', rooms);
  } catch {}
}

export function loadCachedRoomList(): CommRoomSummary[] {
  if (typeof localStorage === 'undefined') return DEFAULT_COMM_ROOMS;
  try {
    const raw = localStorage.getItem(COMM_ROOMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_COMM_ROOMS;
}

export function cacheThreadMessages(threadKey: string, messages: OfflineCommMessage[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    const trimmed = messages.slice(-150);
    localStorage.setItem(`${COMM_THREADS_PREFIX}${threadKey}`, JSON.stringify(trimmed));
    void vaultSet(`comm_thread_${threadKey}`, trimmed);
  } catch {}
}

export function loadCachedThreadMessages(threadKey: string): OfflineCommMessage[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${COMM_THREADS_PREFIX}${threadKey}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendMessageToThreadCache(threadKey: string, msg: OfflineCommMessage): OfflineCommMessage[] {
  const existing = loadCachedThreadMessages(threadKey);
  const idx = existing.findIndex(
    (m) =>
      m.id === msg.id ||
      (msg.clientMsgId && m.clientMsgId && m.clientMsgId === msg.clientMsgId)
  );
  let next: OfflineCommMessage[];
  if (idx >= 0) {
    next = [...existing];
    next[idx] = { ...next[idx], ...msg };
  } else {
    next = [...existing, msg];
  }
  next.sort((a, b) => Date.parse(a.createdAt || '') - Date.parse(b.createdAt || ''));
  cacheThreadMessages(threadKey, next);
  return next;
}

export function mergeServerAndOutboxMessages(
  threadKey: string,
  serverMessages: OfflineCommMessage[],
  targetPeerOrRoomId: string,
  myUserId?: string
): OfflineCommMessage[] {
  const outbox = getCommOutbox();
  const isRoom = targetPeerOrRoomId.startsWith('room:');
  const roomChannel = isRoom ? targetPeerOrRoomId.slice(5) : null;

  const matchingQueued: OfflineCommMessage[] = outbox
    .filter((item) => {
      if (isRoom) return item.channel === roomChannel;
      if (!myUserId) return item.recipientId === targetPeerOrRoomId;
      return (
        item.channel === 'direct' &&
        ((item.senderId === myUserId && item.recipientId === targetPeerOrRoomId) ||
          (item.senderId === targetPeerOrRoomId && item.recipientId === myUserId))
      );
    })
    .map((item) => ({
      id: item.clientMsgId,
      clientMsgId: item.clientMsgId,
      channel: item.channel,
      senderId: item.senderId,
      senderName: item.senderName,
      senderRole: item.senderRole,
      recipientId: item.recipientId,
      recipientName: item.recipientName,
      subject: item.subject,
      content: item.content,
      priority: item.priority,
      deliveryMode: item.deliveryMode,
      deliveryStatus: 'QUEUED_OFFLINE' as const,
      createdAt: item.clientCreatedAt,
      offlineQueued: true
    }));

  // Preserve any LAN P2P direct messages stored locally not yet on server
  const cached = loadCachedThreadMessages(threadKey);
  const localP2P = cached.filter((m) => m.deliveryMode === 'lan_p2p' || m.deliveryStatus === 'DELIVERED_LOCAL_P2P');

  const mergedMap = new Map<string, OfflineCommMessage>();
  for (const srv of serverMessages) {
    const key = srv.clientMsgId || srv.id;
    mergedMap.set(key, {
      ...srv,
      deliveryStatus: 'DELIVERED_SERVER',
      offlineQueued: false
    });
  }
  for (const p2p of localP2P) {
    const key = p2p.clientMsgId || p2p.id;
    if (!mergedMap.has(key)) mergedMap.set(key, p2p);
  }
  for (const q of matchingQueued) {
    const key = q.clientMsgId || q.id;
    if (!mergedMap.has(key)) mergedMap.set(key, q);
  }

  const combined = Array.from(mergedMap.values()).sort(
    (a, b) => Date.parse(a.createdAt || '') - Date.parse(b.createdAt || '')
  );
  cacheThreadMessages(threadKey, combined);
  return combined;
}

// ---------------------------------------------------------------------------
// 2. STORE-AND-FORWARD OFFLINE OUTBOX
// ---------------------------------------------------------------------------
export function getCommOutbox(): CommOutboxItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(COMM_OUTBOX_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setCommOutbox(items: CommOutboxItem[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(COMM_OUTBOX_KEY, JSON.stringify(items));
    void vaultSet('comm_outbox', items);
    notifyCommUpdated('doctorian-comm-outbox-changed', { count: items.length });
  } catch {}
}

export function enqueueOfflineCommMessage(input: {
  recipientId: string;
  recipientName?: string;
  channel: string;
  subject?: string;
  content: string;
  priority?: 'normal' | 'urgent' | 'stat_emergency';
  senderId: string;
  senderName: string;
  senderRole: string;
}): OfflineCommMessage {
  const clientMsgId = `cmsg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const clientCreatedAt = new Date().toISOString();

  // Attempt immediate zero-internet LAN/Hotspot P2P DataChannel delivery if connected
  const deliveredViaP2P = broadcastOverOfflinePeers({
    type: 'comm:p2p_chat',
    message: {
      id: clientMsgId,
      clientMsgId,
      channel: input.channel,
      senderId: input.senderId,
      senderName: input.senderName,
      senderRole: input.senderRole,
      recipientId: input.recipientId,
      recipientName: input.recipientName,
      subject: input.subject,
      content: input.content,
      priority: input.priority || 'normal',
      deliveryMode: 'lan_p2p',
      deliveryStatus: 'DELIVERED_LOCAL_P2P',
      createdAt: clientCreatedAt
    }
  });

  const outboxItem: CommOutboxItem = {
    clientMsgId,
    recipientId: input.recipientId,
    recipientName: input.recipientName,
    channel: input.channel,
    subject: input.subject,
    content: input.content,
    priority: input.priority || 'normal',
    clientCreatedAt,
    deliveryMode: deliveredViaP2P > 0 ? 'lan_p2p' : 'offline_sync',
    senderId: input.senderId,
    senderName: input.senderName,
    senderRole: input.senderRole
  };

  const existing = getCommOutbox();
  setCommOutbox([...existing, outboxItem].slice(-120));

  const uiMessage: OfflineCommMessage = {
    id: clientMsgId,
    clientMsgId,
    channel: input.channel,
    senderId: input.senderId,
    senderName: input.senderName,
    senderRole: input.senderRole,
    recipientId: input.recipientId,
    recipientName: input.recipientName,
    subject: input.subject,
    content: input.content,
    priority: input.priority || 'normal',
    deliveryMode: deliveredViaP2P > 0 ? 'lan_p2p' : 'offline_sync',
    deliveryStatus: deliveredViaP2P > 0 ? 'DELIVERED_LOCAL_P2P' : 'QUEUED_OFFLINE',
    createdAt: clientCreatedAt,
    offlineQueued: true
  };

  const targetKey = input.channel !== 'direct'
    ? `room:${input.channel}`
    : resolveThreadKeyForPeerOrRoom(input.recipientId, input.senderId);
  appendMessageToThreadCache(targetKey, uiMessage);

  // Instant cross-tab offline delivery
  try {
    getCommBroadcastChannel()?.postMessage({ type: 'comm:message', message: uiMessage });
  } catch {}
  notifyCommUpdated('doctorian-comm-message', uiMessage);

  return uiMessage;
}

export async function flushCommOutbox(authToken?: string | null): Promise<{ synced: number; rejected: number }> {
  if (typeof window === 'undefined') return { synced: 0, rejected: 0 };
  if (localStorage.getItem('medical_forced_offline') === 'true' || navigator.onLine === false) {
    return { synced: 0, rejected: 0 };
  }
  const items = getCommOutbox();
  if (items.length === 0) return { synced: 0, rejected: 0 };
  if (flushInFlight) return flushInFlight;

  flushInFlight = (async () => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      if (typeof document !== 'undefined') {
        const match = document.cookie.match(/(?:^|; )csrfToken=([^;]*)/);
        if (match) headers['X-CSRF-Token'] = decodeURIComponent(match[1]);
      }

      const res = await fetch('/api/comm/sync-outbox', {
        method: 'POST',
        headers,
        body: JSON.stringify({ items }),
        credentials: 'include'
      });

      if (!res.ok) {
        return { synced: 0, rejected: 0 };
      }

      const data = await res.json();
      const syncedList = Array.isArray(data?.synced) ? data.synced : [];
      const rejectedList = Array.isArray(data?.rejected) ? data.rejected : [];

      const handledIds = new Set<string>();
      for (const s of syncedList) {
        if (s?.clientMsgId) handledIds.add(s.clientMsgId);
        if (s?.message) {
          const msg: OfflineCommMessage = {
            ...s.message,
            deliveryStatus: 'DELIVERED_SERVER',
            offlineQueued: false
          };
          const tKey = resolveThreadKeyForIncoming(msg);
          appendMessageToThreadCache(tKey, msg);
        }
      }

      for (const r of rejectedList) {
        if (r?.clientMsgId) handledIds.add(r.clientMsgId);
      }

      const remaining = items.filter((it) => !handledIds.has(it.clientMsgId));
      setCommOutbox(remaining);

      if (syncedList.length > 0 || rejectedList.length > 0) {
        const detail = { syncedCount: syncedList.length, rejectedCount: rejectedList.length };
        try {
          getCommBroadcastChannel()?.postMessage({ type: 'comm:synced', detail });
        } catch {}
        notifyCommUpdated('doctorian-comm-synced', detail);
      }

      return { synced: syncedList.length, rejected: rejectedList.length };
    } catch {
      return { synced: 0, rejected: 0 };
    } finally {
      flushInFlight = null;
    }
  })();

  return flushInFlight;
}

// ---------------------------------------------------------------------------
// 3. ZERO-INTERNET LAN / HOTSPOT DIRECT P2P WEBRTC DATA CHANNEL RELAY
// ---------------------------------------------------------------------------
interface ActivePeerConnection {
  id: string;
  label: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
  state: OfflineP2PPeerState['state'];
  connectedAt?: string;
}

const activeP2PPeers = new Map<string, ActivePeerConnection>();

function encodeSignalBlob(obj: any): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return `DOCP2P1:${btoa(bin)}`;
}

function decodeSignalBlob(raw: string): any {
  const trimmed = raw.trim();
  const b64 = trimmed.startsWith('DOCP2P1:') ? trimmed.slice(8) : trimmed;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

function notifyP2PChanged() {
  notifyCommUpdated('doctorian-p2p-changed', { peers: getOfflineP2PPeers() });
}

function wireDataChannel(peer: ActivePeerConnection, dc: RTCDataChannel) {
  peer.dc = dc;
  dc.onopen = () => {
    peer.state = 'connected';
    peer.connectedAt = new Date().toISOString();
    notifyP2PChanged();
  };
  dc.onclose = () => {
    peer.state = 'closed';
    notifyP2PChanged();
  };
  dc.onerror = () => {
    peer.state = 'failed';
    notifyP2PChanged();
  };
  dc.onmessage = (event) => {
    try {
      const frame = JSON.parse(event.data);
      if (frame?.type === 'comm:p2p_chat' && frame?.message) {
        const incoming: OfflineCommMessage = {
          ...frame.message,
          deliveryMode: 'lan_p2p',
          deliveryStatus: 'DELIVERED_LOCAL_P2P',
          offlineQueued: false
        };
        const tKey = resolveThreadKeyForIncoming(incoming);
        appendMessageToThreadCache(tKey, incoming);
        try {
          getCommBroadcastChannel()?.postMessage({ type: 'comm:message', message: incoming });
        } catch {}
        notifyCommUpdated('doctorian-comm-message', incoming);
      }
    } catch {}
  };
}

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 1800): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    const onStateChange = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onStateChange);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onStateChange);
  });
}

export async function createOfflinePeerOffer(localLabel: string): Promise<{
  peerId: string;
  offerCode: string;
}> {
  if (typeof RTCPeerConnection === 'undefined') {
    throw new Error('Direct Peer-to-Peer WebRTC is not supported in this browser.');
  }
  const peerId = `p2p-${Date.now().toString(36)}`;
  const pc = new RTCPeerConnection({ iceServers: [] });
  const peer: ActivePeerConnection = {
    id: peerId,
    label: localLabel || 'Local Clinical Peer',
    pc,
    dc: null,
    state: 'connecting'
  };
  const dc = pc.createDataChannel('doctorian-offline-relay', { ordered: true });
  wireDataChannel(peer, dc);
  activeP2PPeers.set(peerId, peer);

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await waitForIceGathering(pc);

  notifyP2PChanged();
  return {
    peerId,
    offerCode: encodeSignalBlob({
      kind: 'offer',
      peerId,
      label: localLabel,
      sdp: pc.localDescription
    })
  };
}

export async function acceptOfflinePeerOfferAndCreateAnswer(
  offerCode: string,
  localLabel: string
): Promise<{ peerId: string; answerCode: string; remoteLabel: string }> {
  if (typeof RTCPeerConnection === 'undefined') {
    throw new Error('Direct Peer-to-Peer WebRTC is not supported in this browser.');
  }
  const parsed = decodeSignalBlob(offerCode);
  if (parsed?.kind !== 'offer' || !parsed?.sdp) {
    throw new Error('Invalid offline link offer code. Paste the full DOCP2P1 code from the host device.');
  }
  const peerId = `p2p-${Date.now().toString(36)}`;
  const pc = new RTCPeerConnection({ iceServers: [] });
  const peer: ActivePeerConnection = {
    id: peerId,
    label: parsed.label || 'Nearby Peer Device',
    pc,
    dc: null,
    state: 'connecting'
  };
  pc.ondatachannel = (ev) => {
    wireDataChannel(peer, ev.channel);
  };
  activeP2PPeers.set(peerId, peer);

  await pc.setRemoteDescription(new RTCSessionDescription(parsed.sdp));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await waitForIceGathering(pc);

  notifyP2PChanged();
  return {
    peerId,
    remoteLabel: peer.label,
    answerCode: encodeSignalBlob({
      kind: 'answer',
      forPeerId: parsed.peerId,
      label: localLabel,
      sdp: pc.localDescription
    })
  };
}

export async function completeOfflinePeerAnswer(peerId: string, answerCode: string): Promise<void> {
  const peer = activeP2PPeers.get(peerId);
  if (!peer) {
    throw new Error('Pending offline peer session expired. Generate a fresh link code.');
  }
  const parsed = decodeSignalBlob(answerCode);
  if (parsed?.kind !== 'answer' || !parsed?.sdp) {
    throw new Error('Invalid peer answer code. Paste the full DOCP2P1 answer from the joining device.');
  }
  if (parsed.label) peer.label = parsed.label;
  await peer.pc.setRemoteDescription(new RTCSessionDescription(parsed.sdp));
  notifyP2PChanged();
}

export function broadcastOverOfflinePeers(frame: any): number {
  let delivered = 0;
  const serialized = JSON.stringify(frame);
  for (const peer of activeP2PPeers.values()) {
    if (peer.dc && peer.dc.readyState === 'open') {
      try {
        peer.dc.send(serialized);
        delivered += 1;
      } catch {}
    }
  }
  return delivered;
}

export function getOfflineP2PPeers(): Array<{ id: string; label: string; state: OfflineP2PPeerState['state']; connectedAt?: string }> {
  return Array.from(activeP2PPeers.values()).map((p) => ({
    id: p.id,
    label: p.label,
    state: p.state,
    connectedAt: p.connectedAt
  }));
}

export function disconnectOfflinePeer(peerId: string) {
  const peer = activeP2PPeers.get(peerId);
  if (!peer) return;
  try { peer.dc?.close(); } catch {}
  try { peer.pc.close(); } catch {}
  activeP2PPeers.delete(peerId);
  notifyP2PChanged();
}

export function buildNativeSmsLink(phone: string, text: string): string {
  const cleanPhone = String(phone || '').replace(/[^\d+]/g, '');
  const encodedBody = encodeURIComponent(text.slice(0, 480));
  return `sms:${cleanPhone}?body=${encodedBody}`;
}
