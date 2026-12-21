/**
 * Doctorian Client Neural Communication Mesh
 * Connects to /ws/neural WebSocket for real-time Patient <-> Doctor <-> Admin <-> Pharmacy sync,
 * relays cross-tab events instantly via BroadcastChannel, and queues outbound signals in the
 * Offline Vault when disconnected for automatic background replay on reconnect.
 */

import { enqueueOutboxItem, getOutboxItems, replaceOutboxItems } from './offlineVault';
import { flushCommOutbox, getCommBroadcastChannel, ingestRealtimeWsCommMessage } from './offlineCommServer';

let liveOnlineUserIds: string[] = [];
let tokenResolver: (() => string | null) | null = null;
let wsConnectedState = false;
let wsLatencyMs: number | null = null;

export function registerNeuralAuthTokenResolver(fn: () => string | null) {
  tokenResolver = fn;
}

export function getLiveOnlineUserIds(): string[] {
  return liveOnlineUserIds;
}

export function getNeuralConnectionState(): { connected: boolean; latencyMs: number | null } {
  return { connected: wsConnectedState, latencyMs: wsLatencyMs };
}

export type ClientSignalType =
  | 'signal'
  | 'chat'
  | 'alarm'
  | 'sensor'
  | 'alert'
  | 'order'
  | 'billing'
  | 'clinical_note'
  | 'prescription'
  | 'referral'
  | 'lab_order'
  | 'sync';

export interface NeuralSignalPacket {
  id: string;
  channel: string;
  eventType: ClientSignalType;
  senderId: string;
  senderName: string;
  senderRole: string;
  targetRole: string;
  recipientId?: string;
  subject?: string;
  content: string;
  payload?: any;
  priority: 'normal' | 'urgent' | 'stat_emergency';
  createdAt: string;
  offlineQueued?: boolean;
}

const LOCAL_SIGNALS_KEY = 'doctorian_neural_signals_cache_v1';
const CHANNEL_NAME = 'doctorian_neural_mesh';
const AUTH_ALERT_CHANNEL_NAME = 'doctorian_auth_alerts';

let socket: WebSocket | null = null;
let reconnectTimer: number | null = null;
let heartbeatTimer: number | null = null;
let reconnectAttempt = 0;
let lastPingSentTs = 0;
let bc: BroadcastChannel | null = null;
let authBc: BroadcastChannel | null = null;
let started = false;

function getAuthBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!authBc) {
    authBc = new BroadcastChannel(AUTH_ALERT_CHANNEL_NAME);
    authBc.onmessage = (event) => {
      if (event?.data?.type === 'auth:2fa_challenge' && event.data.challenge) {
        window.dispatchEvent(new CustomEvent('doctorian-2fa-alert', { detail: event.data.challenge }));
      } else if (event?.data?.type === 'auth:2fa_resolved' && event.data.detail) {
        window.dispatchEvent(new CustomEvent('doctorian-2fa-resolved', { detail: event.data.detail }));
      }
    };
  }
  return authBc;
}

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!bc) {
    bc = new BroadcastChannel(CHANNEL_NAME);
    bc.onmessage = (event) => {
      if (event?.data?.signal) {
        persistLocalSignal(event.data.signal);
        window.dispatchEvent(new CustomEvent('doctorian-neural-signal', { detail: event.data.signal }));
      } else if (event?.data?.callSignal) {
        window.dispatchEvent(new CustomEvent('doctorian-call-signal', { detail: event.data.callSignal }));
      }
    };
  }
  return bc;
}

export function getCachedNeuralSignals(): NeuralSignalPacket[] {
  try {
    const raw = localStorage.getItem(LOCAL_SIGNALS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistLocalSignal(signal: NeuralSignalPacket) {
  try {
    const list = getCachedNeuralSignals().filter((s) => s.id !== signal.id);
    const next = [...list, signal].slice(-80);
    localStorage.setItem(LOCAL_SIGNALS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function emitLocalSignal(signal: NeuralSignalPacket) {
  persistLocalSignal(signal);
  try {
    getBroadcastChannel()?.postMessage({ signal });
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('doctorian-neural-signal', { detail: signal }));
  }
}

function connectSocket() {
  if (typeof window === 'undefined') return;
  if (localStorage.getItem('medical_forced_offline') === 'true' || navigator.onLine === false) return;
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;

  try {
    const rawToken = tokenResolver ? tokenResolver() : null;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = rawToken
      ? `${proto}//${window.location.host}/ws/neural?token=${encodeURIComponent(rawToken)}`
      : `${proto}//${window.location.host}/ws/neural`;
    socket = new WebSocket(url);

    socket.onopen = () => {
      reconnectAttempt = 0;
      wsConnectedState = true;
      lastPingSentTs = Date.now();
      try {
        socket?.send(JSON.stringify({ type: 'ping', clientTs: lastPingSentTs }));
        const latestTok = tokenResolver ? tokenResolver() : null;
        if (latestTok) {
          socket?.send(JSON.stringify({ type: 'auth', token: latestTok }));
        }
      } catch {}
      window.dispatchEvent(new CustomEvent('doctorian-neural-status', { detail: { connected: true, latencyMs: wsLatencyMs } }));
      void flushNeuralOutbox();
      void flushCommOutbox(tokenResolver ? tokenResolver() : null);
      if (heartbeatTimer) window.clearInterval(heartbeatTimer);
      heartbeatTimer = window.setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) {
          lastPingSentTs = Date.now();
          socket.send(JSON.stringify({ type: 'ping', clientTs: lastPingSentTs }));
        }
      }, 20000);
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data?.type === 'pong') {
          const ref = Number(data.clientTs || lastPingSentTs);
          if (ref > 0) {
            wsLatencyMs = Math.max(1, Date.now() - ref);
            window.dispatchEvent(new CustomEvent('doctorian-neural-status', { detail: { connected: true, latencyMs: wsLatencyMs } }));
          }
        } else if (data?.type === 'auth:ack') {
          window.dispatchEvent(new CustomEvent('doctorian-neural-auth-synced', { detail: data }));
        } else if (data?.type === 'auth:2fa_challenge' && data.challenge) {
          try {
            getAuthBroadcastChannel()?.postMessage({ type: 'auth:2fa_challenge', challenge: data.challenge });
          } catch {}
          window.dispatchEvent(new CustomEvent('doctorian-2fa-alert', { detail: data.challenge }));
        } else if (data?.type === 'auth:2fa_resolved') {
          try {
            getAuthBroadcastChannel()?.postMessage({ type: 'auth:2fa_resolved', detail: data });
          } catch {}
          window.dispatchEvent(new CustomEvent('doctorian-2fa-resolved', { detail: data }));
        } else if (data?.type === 'neural:connected') {
          if (Array.isArray(data.onlineUserIds)) {
            liveOnlineUserIds = data.onlineUserIds;
            window.dispatchEvent(new CustomEvent('doctorian-presence-update', { detail: liveOnlineUserIds }));
          }
          if (Array.isArray(data.recentSignals)) {
            data.recentSignals.forEach((sig: NeuralSignalPacket) => {
              persistLocalSignal(sig);
              if (sig.eventType === 'chat') ingestRealtimeWsCommMessage(sig);
            });
            window.dispatchEvent(new CustomEvent('doctorian-neural-hydrated', { detail: data.recentSignals }));
          }
        } else if (data?.type === 'presence:update' && Array.isArray(data.onlineUserIds)) {
          liveOnlineUserIds = data.onlineUserIds;
          window.dispatchEvent(new CustomEvent('doctorian-presence-update', { detail: liveOnlineUserIds }));
        } else if (data?.type === 'chat:typing') {
          window.dispatchEvent(new CustomEvent('doctorian-comm-typing', { detail: data }));
        } else if (data?.type === 'chat:read') {
          window.dispatchEvent(new CustomEvent('doctorian-comm-read', { detail: data }));
        } else if (
          data?.type === 'comm:room_created' ||
          data?.type === 'comm:room_updated' ||
          data?.type === 'comm:room_removed'
        ) {
          window.dispatchEvent(new CustomEvent('doctorian-comm-rooms-changed', { detail: data }));
        } else if (typeof data?.type === 'string' && data.type.startsWith('call:')) {
          window.dispatchEvent(new CustomEvent('doctorian-call-signal', { detail: data }));
        } else if (data?.signal) {
          if (data.signal.eventType === 'chat') {
            ingestRealtimeWsCommMessage(data.signal);
          }
          emitLocalSignal(data.signal);
        }
      } catch {
        // ignore malformed frames
      }
    };

    socket.onclose = () => {
      wsConnectedState = false;
      wsLatencyMs = null;
      window.dispatchEvent(new CustomEvent('doctorian-neural-status', { detail: { connected: false, latencyMs: null } }));
      if (heartbeatTimer) {
        window.clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (!reconnectTimer) {
        const expDelay = Math.min(20000, 1500 * Math.pow(1.6, reconnectAttempt));
        const jitter = Math.round(Math.random() * 700);
        reconnectAttempt += 1;
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connectSocket();
        }, expDelay + jitter);
      }
    };

    socket.onerror = () => {
      try {
        socket?.close();
      } catch {
        // ignore
      }
    };
  } catch {
    // WebSocket blocked or offline -> gracefully stay in offline/BroadcastChannel mesh mode
  }
}

export function startNeuralMeshClient() {
  if (typeof window === 'undefined' || started) return;
  started = true;
  getBroadcastChannel();
  getAuthBroadcastChannel();
  getCommBroadcastChannel();
  connectSocket();

  window.addEventListener('doctorian-auth-updated', (event: Event) => {
    const token = (event as CustomEvent)?.detail?.token ?? (tokenResolver ? tokenResolver() : null);
    notifyNeuralAuthChanged(token);
  });

  window.addEventListener('online', () => {
    reconnectAttempt = 0;
    connectSocket();
    void flushNeuralOutbox();
    void flushCommOutbox(tokenResolver ? tokenResolver() : null);
  });
  window.addEventListener('doctorian-server-recovered', () => {
    reconnectAttempt = 0;
    reconnectNeuralMeshClient();
    void flushNeuralOutbox();
    void flushCommOutbox(tokenResolver ? tokenResolver() : null);
  });
  window.addEventListener('offline_forced_changed', () => {
    if (localStorage.getItem('medical_forced_offline') !== 'true' && navigator.onLine) {
      reconnectAttempt = 0;
      connectSocket();
      void flushNeuralOutbox();
      void flushCommOutbox(tokenResolver ? tokenResolver() : null);
    } else if (socket) {
      try { socket.close(); } catch {}
    }
  });
}

export function notifyNeuralAuthChanged(token?: string | null) {
  if (typeof window === 'undefined') return;
  const resolved = token !== undefined ? token : (tokenResolver ? tokenResolver() : null);
  if (socket && socket.readyState === WebSocket.OPEN) {
    try {
      socket.send(JSON.stringify({ type: 'auth', token: resolved || null }));
    } catch {}
  } else if (resolved) {
    reconnectNeuralMeshClient();
  }
}

export function watch2FAChallengeOnSocket(challengeId: string) {
  if (typeof window === 'undefined' || !challengeId) return;
  getAuthBroadcastChannel();
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    connectSocket();
  }
  const tryWatch = (attempt = 0) => {
    if (socket && socket.readyState === WebSocket.OPEN) {
      try {
        socket.send(JSON.stringify({ type: 'auth:watch_challenge', challengeId }));
      } catch {}
    } else if (attempt < 8) {
      window.setTimeout(() => tryWatch(attempt + 1), 350);
    }
  };
  tryWatch(0);
}

export function reconnectNeuralMeshClient() {
  if (reconnectTimer) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  reconnectAttempt = 0;
  if (socket) {
    try {
      socket.onclose = null;
      socket.close();
    } catch {}
    socket = null;
  }
  connectSocket();
}

export function sendCallSignal(frame: {
  type: 'call:invite' | 'call:ringing' | 'call:accept' | 'call:offer' | 'call:answer' | 'call:ice' | 'call:hangup' | 'call:media_state' | 'call:frame' | 'call:audio_chunk';
  roomId: string;
  mode?: 'video' | 'voice';
  targetRole?: string;
  targetUserId?: string;
  fromName?: string;
  payload?: any;
}) {
  if (typeof window === 'undefined') return;
  let userMeta: any = null;
  try {
    const raw = localStorage.getItem('medical_user');
    userMeta = raw ? JSON.parse(raw) : null;
  } catch {}

  const fullFrame = {
    ...frame,
    fromUserId: userMeta?.id || 'local-node',
    fromName: frame.fromName || userMeta?.displayName || 'Patient Node',
    fromRole: userMeta?.role || 'patient',
    ts: Date.now()
  };

  try {
    getBroadcastChannel()?.postMessage({ callSignal: fullFrame });
  } catch {}

  if (socket && socket.readyState === WebSocket.OPEN) {
    try {
      socket.send(JSON.stringify(fullFrame));
    } catch {}
  }
}

export function sendChatTyping(channel: string, targetUserId: string | null, isTyping: boolean, senderName?: string) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    try {
      socket.send(JSON.stringify({
        type: 'chat:typing',
        channel,
        targetUserId,
        isTyping,
        senderName
      }));
    } catch {}
  }
}

export function sendChatReadReceipt(channel: string, targetUserId: string | null, messageIds: string[]) {
  if (socket && socket.readyState === WebSocket.OPEN && messageIds.length > 0) {
    try {
      socket.send(JSON.stringify({
        type: 'chat:read',
        channel,
        targetUserId,
        messageIds
      }));
    } catch {}
  }
}

export async function sendNeuralSignal(input: {
  channel?: string;
  eventType: ClientSignalType;
  targetRole?: 'all' | 'patient' | 'doctor' | 'nurse' | 'admin';
  targetUserId?: string;
  subject?: string;
  content: string;
  payload?: any;
  priority?: 'normal' | 'urgent' | 'stat_emergency';
  senderName?: string;
  senderRole?: string;
  senderId?: string;
}): Promise<NeuralSignalPacket> {
  let userMeta: any = null;
  try {
    const raw = localStorage.getItem('medical_user');
    userMeta = raw ? JSON.parse(raw) : null;
  } catch {
    // ignore
  }

  const localPacket: NeuralSignalPacket = {
    id: `sig-local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    channel: input.channel || 'neural_mesh',
    eventType: input.eventType,
    senderId: input.senderId || userMeta?.id || 'local-device',
    senderName: input.senderName || userMeta?.displayName || 'Clinical Node',
    senderRole: input.senderRole || userMeta?.role || 'patient',
    targetRole: input.targetRole || 'all',
    recipientId: input.targetUserId,
    subject: input.subject,
    content: input.content,
    payload: input.payload,
    priority: input.priority || 'normal',
    createdAt: new Date().toISOString()
  };

  // Emit locally & across browser tabs immediately for instant UI responsiveness
  emitLocalSignal(localPacket);

  const forcedOffline = localStorage.getItem('medical_forced_offline') === 'true';
  if (forcedOffline || navigator.onLine === false) {
    localPacket.offlineQueued = true;
    enqueueOutboxItem({
      kind: 'neural_signal',
      endpoint: '/api/neural/signal',
      method: 'POST',
      payload: input
    });
    return localPacket;
  }

  try {
    const reqHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
    const authTok = tokenResolver ? tokenResolver() : null;
    if (authTok) reqHeaders['Authorization'] = `Bearer ${authTok}`;
    if (typeof document !== 'undefined') {
      const csrfMatch = document.cookie.match(/(?:^|; )csrfToken=([^;]*)/);
      if (csrfMatch) reqHeaders['X-CSRF-Token'] = decodeURIComponent(csrfMatch[1]);
    }
    const res = await fetch('/api/neural/signal', {
      method: 'POST',
      headers: reqHeaders,
      body: JSON.stringify(input),
      credentials: 'include'
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.signal) {
        persistLocalSignal(json.signal);
        return json.signal;
      }
    }
    throw new Error('Server signal delivery deferred');
  } catch {
    localPacket.offlineQueued = true;
    enqueueOutboxItem({
      kind: 'neural_signal',
      endpoint: '/api/neural/signal',
      method: 'POST',
      payload: input
    });
    return localPacket;
  }
}

export async function flushNeuralOutbox(): Promise<number> {
  if (typeof window === 'undefined' || localStorage.getItem('medical_forced_offline') === 'true' || navigator.onLine === false) {
    return 0;
  }
  const items = getOutboxItems();
  if (items.length === 0) return 0;

  const remaining = [];
  let synced = 0;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const authTok = tokenResolver ? tokenResolver() : null;
  if (authTok) headers['Authorization'] = `Bearer ${authTok}`;
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(/(?:^|; )csrfToken=([^;]*)/);
    if (match) headers['X-CSRF-Token'] = decodeURIComponent(match[1]);
  }

  for (const item of items) {
    try {
      const res = await fetch(item.endpoint, {
        method: item.method,
        headers,
        body: JSON.stringify(item.payload),
        credentials: 'include'
      });
      if (res.ok) {
        synced += 1;
      } else if (res.status >= 400 && res.status < 500) {
        // Drop invalid/unrecoverable client error payloads rather than infinite retry loops
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  replaceOutboxItems(remaining);
  if (synced > 0) {
    window.dispatchEvent(new CustomEvent('offline_actions_synced', { detail: { syncedCount: synced } }));
  }
  return synced;
}
