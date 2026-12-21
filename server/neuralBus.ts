import type http from 'http';
import type { IncomingMessage } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import jwt from 'jsonwebtoken';
import { db, logAudit } from './db.ts';
import { SERVER_SECRETS, isTrackedSessionValid } from './security.ts';
import {
  evaluateConditionAndTrendWorsening,
  getAllCachedPatientWatchStates,
  getCachedPatientWatchState,
  getRecentReadingsForPatient,
  loadPatientRecordForWatch,
  parseConditionsField,
  recordPatientWatchState
} from './watchEvaluator.ts';

export type NeuralSignalType =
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

export type NeuralAudienceMode =
  | 'channel_all'
  | 'address_match'
  | 'interest_match'
  | 'address_and_interest';

export interface NeuralSignalInput {
  channel?: string;
  eventType: NeuralSignalType;
  senderId: string;
  senderName: string;
  senderRole: string;
  senderSpecialty?: string;
  senderAddress?: string | null;
  senderInterests?: string[];
  audienceMode?: NeuralAudienceMode;
  targetAddress?: string | null;
  targetInterests?: string[];
  matchedUserCount?: number;
  targetRole?: 'all' | 'patient' | 'doctor' | 'nurse' | 'admin';
  targetUserId?: string | null;
  recipientName?: string | null;
  subject?: string;
  content: string;
  payload?: Record<string, any>;
  priority?: 'normal' | 'urgent' | 'stat_emergency';
  skipSelfLoop?: boolean;
  clientMsgId?: string | null;
  clientCreatedAt?: string | null;
  deliveryMode?: 'online' | 'offline_sync' | 'lan_p2p';
  targetedOnly?: boolean;
  targetedUserIds?: string[];
}

export interface PersistedNeuralMessage {
  id: string;
  clientMsgId?: string;
  deliveryMode?: string;
  channel: string;
  eventType: NeuralSignalType;
  senderId: string;
  senderName: string;
  senderRole: string;
  senderSpecialty?: string;
  senderAddress?: string;
  senderInterests?: string[];
  audienceMode?: NeuralAudienceMode;
  targetAddress?: string;
  targetInterests?: string[];
  matchedUserCount?: number;
  targetedOnly?: boolean;
  targetedUserIds?: string[];
  recipientId: string;
  recipientName?: string;
  targetRole: string;
  subject?: string;
  content: string;
  messageType: string;
  attachments?: any;
  payload?: Record<string, any>;
  priority: 'normal' | 'urgent' | 'stat_emergency';
  isRead: number;
  createdAt: string;
}

interface NeuralSocketMeta {
  ws: WebSocket;
  userId: string;
  role: string;
  displayName: string;
  address: string;
  interests: string[];
  specialty: string;
  connectedAt: number;
  watchedChallengeId?: string | null;
}

const activeClients = new Set<NeuralSocketMeta>();
const watchVitalsClients = new Set<WebSocket>();
const biometricsClients = new Set<WebSocket>();
let wssInstance: WebSocketServer | null = null;
let watchWssInstance: WebSocketServer | null = null;
let biometricsWssInstance: WebSocketServer | null = null;

export function computeWatchTriagePayload(hr: number, spo2: number, temp: number) {
  let score = 100;
  if (hr > 130 || hr < 45) score -= 45;
  else if (hr > 105 || hr < 55) score -= 18;
  if (spo2 < 90) score -= 50;
  else if (spo2 < 94) score -= 22;
  if (temp >= 39.0 || temp < 35.0) score -= 35;
  else if (temp >= 37.8) score -= 12;
  score = Math.max(10, Math.min(100, score));

  const status: 'STABLE' | 'WATCH' | 'URGENT' =
    score < 60 || spo2 < 90 || hr > 135 || hr < 42 || temp >= 39.2
      ? 'URGENT'
      : score < 85 || spo2 < 94 || hr > 110 || temp >= 37.9
      ? 'WATCH'
      : 'STABLE';

  const explanations =
    status === 'URGENT'
      ? {
          en: `URGENT TRIAGE ALERT: HR ${hr} bpm, SpO2 ${spo2}%, Temp ${temp}°C. Immediate clinical evaluation recommended.`,
          lg: `OKULABULA KW'AMANGU: Omutima ${hr} bpm, Omukka ${spo2}%, Ebbugumu ${temp}°C. Kebera omulwadde amangu ddala.`,
          sw: `TAHADHARI YA HARAKA: Moyo ${hr} bpm, Hewa ${spo2}%, Joto ${temp}°C. Uchunguzi wa haraka wa daktari unahitajika.`
        }
      : status === 'WATCH'
      ? {
          en: `WATCH STATUS: Mild deviation detected (HR ${hr} bpm, SpO2 ${spo2}%, Temp ${temp}°C). Continue telemetry monitoring.`,
          lg: `OKWEKENEANYA: Waliwo enjawulo ntono (Omutima ${hr} bpm, Omukka ${spo2}%, Ebbugumu ${temp}°C). Yongera okulondoola.`,
          sw: `ANGALIZO: Mabadiliko madogo (Moyo ${hr} bpm, Hewa ${spo2}%, Joto ${temp}°C). Endelea kufuatilia kwa karibu.`
        }
      : {
          en: `Vitals normal (HR: ${hr} bpm, SpO2: ${spo2}%, Temp: ${temp}°C). Cardiac rhythm stable.`,
          lg: `Obubonero bw'obulamu bulungi (Mutima: ${hr} bpm, Mukka: ${spo2}%, Ebbugumu: ${temp}°C). Omulwadde mulamu.`,
          sw: `Ishara za uzima ziko sawa (Moyo: ${hr} bpm, Hewa: ${spo2}%, Joto: ${temp}°C). Mgonjwa yuko salama.`
        };

  return { status, score, explanations };
}

export function broadcastWatchVitalsUpdate(payload: Record<string, any>) {
  const frame = JSON.stringify({
    type: 'vitals_update',
    ...payload,
    ts: Date.now()
  });
  for (const client of watchVitalsClients) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(frame);
      } catch {}
    }
  }
}

export function broadcastBiometricsPacket(packet: Record<string, any>) {
  const frame = JSON.stringify(packet);
  for (const client of biometricsClients) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(frame);
      } catch {}
    }
  }
}

export function getOnlineUserIds(): Set<string> {
  const online = new Set<string>();
  for (const c of activeClients) {
    if (c.ws.readyState === WebSocket.OPEN && c.userId && !c.userId.startsWith('anon-')) {
      online.add(c.userId);
    }
  }
  return online;
}

export function getActiveDeviceSessionsCount(userId: string): number {
  if (!userId) return 0;
  let count = 0;
  for (const c of activeClients) {
    if (c.ws.readyState === WebSocket.OPEN && c.userId === userId && !c.userId.startsWith('anon-')) {
      count += 1;
    }
  }
  return count;
}

export function sendFrameToUserSockets(userId: string, frame: Record<string, any>): number {
  if (!userId) return 0;
  const serialized = JSON.stringify(frame);
  let sent = 0;
  for (const c of activeClients) {
    if (c.ws.readyState === WebSocket.OPEN && c.userId === userId) {
      try {
        c.ws.send(serialized);
        sent += 1;
      } catch {}
    }
  }
  return sent;
}

export function broadcastChallengeResolution(
  challengeId: string,
  userId: string | null | undefined,
  payload: Record<string, any>
): number {
  const serialized = JSON.stringify({
    type: 'auth:2fa_resolved',
    challengeId,
    ts: Date.now(),
    ...payload
  });
  let sent = 0;
  for (const c of activeClients) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    const isTargetUser = Boolean(userId && c.userId === userId);
    const isWatchingChallenge = Boolean(c.watchedChallengeId && c.watchedChallengeId === challengeId);
    if (isTargetUser || isWatchingChallenge) {
      try {
        c.ws.send(serialized);
        sent += 1;
      } catch {}
    }
  }
  return sent;
}

function broadcastPresenceSnapshot() {
  const onlineIds = Array.from(getOnlineUserIds());
  const frame = JSON.stringify({
    type: 'presence:update',
    onlineUserIds: onlineIds,
    connectedSockets: activeClients.size,
    ts: Date.now()
  });
  for (const client of activeClients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(frame);
      } catch {}
    }
  }
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

export function parseInterestList(raw: unknown): string[] {
  if (!raw) return [];
  let items: string[] = [];
  if (Array.isArray(raw)) {
    items = raw.map((x) => String(x || '').trim());
  } else if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          items = parsed.map((x) => String(x || '').trim());
        }
      } catch {
        items = trimmed.split(/[,;|]/).map((s) => s.trim());
      }
    } else {
      items = trimmed.split(/[,;|]/).map((s) => s.trim());
    }
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (!item) continue;
    const clean = item.slice(0, 60);
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out.slice(0, 20);
}

export function normalizeAddressTokens(address?: string | null): string[] {
  const clean = String(address || '').trim().toLowerCase();
  if (!clean) return [];
  return clean
    .split(/[,()/|\-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export function resolveUserRoutingProfile(userId: string): {
  address: string;
  interests: string[];
  specialty: string;
} {
  if (!userId || userId.startsWith('anon-')) {
    return { address: '', interests: [], specialty: '' };
  }
  try {
    const row = db
      .prepare(`
        SELECT u.address, u.interests, u.specialty, u.facility, p.district as patient_district
        FROM users u
        LEFT JOIN patients p ON p.user_id = u.id
        WHERE u.id = ?
        LIMIT 1
      `)
      .get(userId) as any;
    if (!row) return { address: '', interests: [], specialty: '' };
    const address = String(row.address || row.patient_district || row.facility || '').trim();
    const interests = parseInterestList(row.interests);
    const specialty = String(row.specialty || '').trim();
    if (interests.length === 0 && specialty) {
      interests.push(...parseInterestList(specialty));
    }
    return { address, interests, specialty };
  } catch {
    return { address: '', interests: [], specialty: '' };
  }
}

export function refreshSocketMetaForUser(userId: string): void {
  if (!userId) return;
  const profile = resolveUserRoutingProfile(userId);
  for (const client of activeClients) {
    if (client.userId === userId) {
      client.address = profile.address;
      client.interests = profile.interests;
      client.specialty = profile.specialty;
    }
  }
}

export function doesRecipientMatchTargeting(
  recipient: { address?: string | null; interests?: string[] | string | null; specialty?: string | null },
  targeting: {
    audienceMode?: NeuralAudienceMode;
    targetAddress?: string | null;
    targetInterests?: string[];
  }
): boolean {
  const mode = targeting.audienceMode || 'channel_all';
  const targetAddr = String(targeting.targetAddress || '').trim();
  const targetInts = Array.isArray(targeting.targetInterests)
    ? targeting.targetInterests.map((i) => i.trim().toLowerCase()).filter(Boolean)
    : [];

  if (mode === 'channel_all' || (!targetAddr && targetInts.length === 0)) {
    return true;
  }

  let addrMatched = false;
  if (targetAddr) {
    const recipientAddrFull = String(recipient.address || '').trim().toLowerCase();
    const targetAddrLower = targetAddr.toLowerCase();
    if (recipientAddrFull) {
      if (recipientAddrFull.includes(targetAddrLower) || targetAddrLower.includes(recipientAddrFull)) {
        addrMatched = true;
      } else {
        const recTokens = normalizeAddressTokens(recipientAddrFull);
        const tgtTokens = normalizeAddressTokens(targetAddrLower);
        addrMatched = tgtTokens.some((tt) => recTokens.some((rt) => rt === tt || rt.includes(tt) || tt.includes(rt)));
      }
    }
  }

  let interestMatched = false;
  if (targetInts.length > 0) {
    const recInterestList = [
      ...parseInterestList(recipient.interests),
      ...parseInterestList(recipient.specialty)
    ].map((x) => x.toLowerCase());
    if (recInterestList.length > 0) {
      interestMatched = targetInts.some((ti) =>
        recInterestList.some((ri) => ri === ti || (ti.length >= 3 && ri.includes(ti)) || (ri.length >= 3 && ti.includes(ri)))
      );
    }
  }

  if (mode === 'address_match') {
    return targetAddr ? addrMatched : true;
  }
  if (mode === 'interest_match') {
    return targetInts.length > 0 ? interestMatched : true;
  }
  if (mode === 'address_and_interest') {
    if (targetAddr && targetInts.length > 0) {
      return addrMatched && interestMatched;
    }
    if (targetAddr) return addrMatched;
    if (targetInts.length > 0) return interestMatched;
    return true;
  }
  return true;
}

export function findMatchingUsersForSignal(opts: {
  senderId?: string;
  audienceMode?: NeuralAudienceMode;
  targetAddress?: string | null;
  targetInterests?: string[];
}): Array<{ id: string; displayName: string; role: string; address: string; interests: string[]; isOnline: boolean }> {
  const rows = db
    .prepare(`
      SELECT u.id, u.display_name, u.role, u.address, u.interests, u.specialty, u.facility,
             p.district as patient_district
      FROM users u
      LEFT JOIN patients p ON p.user_id = u.id
      WHERE u.status = 'active' AND u.role != 'guest'
    `)
    .all() as any[];

  const onlineSet = getOnlineUserIds();
  const matched: Array<{ id: string; displayName: string; role: string; address: string; interests: string[]; isOnline: boolean }> = [];
  const seen = new Set<string>();

  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const addr = String(row.address || row.patient_district || row.facility || '').trim();
    const ints = parseInterestList(row.interests);
    const allInts = ints.length > 0 ? ints : parseInterestList(row.specialty);
    if (
      doesRecipientMatchTargeting(
        { address: addr, interests: allInts, specialty: row.specialty },
        {
          audienceMode: opts.audienceMode || 'channel_all',
          targetAddress: opts.targetAddress,
          targetInterests: opts.targetInterests
        }
      )
    ) {
      matched.push({
        id: row.id,
        displayName: row.display_name,
        role: row.role,
        address: addr,
        interests: allInts,
        isOnline: onlineSet.has(row.id)
      });
    }
  }
  return matched;
}

export function verifySocketTokenIdentity(token: string): {
  userId: string;
  role: string;
  displayName: string;
  address: string;
  interests: string[];
  specialty: string;
} | null {
  try {
    if (!token) return null;
    const decoded = jwt.verify(token, SERVER_SECRETS.jwtSecret) as {
      id: string;
      role: string;
      displayName?: string;
      jti?: string;
    };
    if (decoded?.id && isTrackedSessionValid(decoded.jti, decoded.id)) {
      const profile = resolveUserRoutingProfile(decoded.id);
      return {
        userId: decoded.id,
        role: decoded.role || 'patient',
        displayName: decoded.displayName || 'Verified User',
        address: profile.address,
        interests: profile.interests,
        specialty: profile.specialty
      };
    }
  } catch {
    // Invalid or expired socket token
  }
  return null;
}

function authenticateSocket(req: IncomingMessage): {
  userId: string;
  role: string;
  displayName: string;
  address: string;
  interests: string[];
  specialty: string;
} {
  try {
    const baseOrigin = process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;
    const reqUrl = new URL(req.url || '/', baseOrigin);
    const queryToken = reqUrl.searchParams.get('token');
    const cookies = parseCookies(req.headers.cookie);
    const token = queryToken || cookies.doctorian_token;
    if (token) {
      const verified = verifySocketTokenIdentity(token);
      if (verified) return verified;
    }
  } catch {
    // Fallback to anonymous observer node with minimal broadcast visibility
  }
  return {
    userId: `anon-${Math.random().toString(36).slice(2, 8)}`,
    role: 'guest',
    displayName: 'Clinical Node Observer',
    address: '',
    interests: [],
    specialty: ''
  };
}

function mapRowToSignal(row: any): PersistedNeuralMessage {
  let parsedPayload: Record<string, any> | undefined;
  try {
    parsedPayload = row.payload_json ? JSON.parse(row.payload_json) : undefined;
  } catch {
    parsedPayload = undefined;
  }
  const targetAddress = row.target_address || parsedPayload?.targetAddress || undefined;
  const targetInterests = parseInterestList(row.target_interests || parsedPayload?.targetInterests);
  const audienceMode = (parsedPayload?.audienceMode as NeuralAudienceMode) || (targetAddress || targetInterests.length > 0 ? 'address_and_interest' : 'channel_all');

  return {
    id: row.id,
    clientMsgId: row.client_msg_id || undefined,
    deliveryMode: row.delivery_mode || 'online',
    channel: row.channel,
    eventType: row.event_type,
    senderId: row.sender_id,
    senderName: row.sender_name,
    senderRole: row.sender_role,
    senderSpecialty: row.sender_specialty || undefined,
    senderAddress: parsedPayload?.senderAddress || undefined,
    senderInterests: Array.isArray(parsedPayload?.senderInterests) ? parsedPayload.senderInterests : undefined,
    audienceMode,
    targetAddress,
    targetInterests: targetInterests.length > 0 ? targetInterests : undefined,
    matchedUserCount: typeof parsedPayload?.matchedUserCount === 'number' ? parsedPayload.matchedUserCount : undefined,
    targetedOnly: Boolean(
      parsedPayload?.targetedOnly ||
      row.channel === 'clinical_call_alarm' ||
      row.channel === 'clinical_call_alarm_sync'
    ),
    targetedUserIds: Array.isArray(parsedPayload?.targetedUserIds) ? parsedPayload.targetedUserIds : undefined,
    recipientId: row.target_user_id || row.target_role || 'all',
    recipientName: row.recipient_name || undefined,
    targetRole: row.target_role || 'all',
    subject: row.subject || undefined,
    content: row.content,
    messageType: row.event_type,
    attachments: parsedPayload,
    payload: parsedPayload,
    priority: row.priority || 'normal',
    isRead: Number(row.is_read || 0),
    createdAt: row.created_at
  };
}

function getCustomRoomMemberIdsForChannel(channel?: string | null, recipientId?: string | null): Set<string> | null {
  try {
    const ch = String(channel || '').trim();
    const rec = String(recipientId || '').trim();
    if (!ch && !rec.startsWith('room:')) return null;
    const room = db
      .prepare('SELECT id FROM custom_comm_rooms WHERE channel = ? OR id = ? LIMIT 1')
      .get(ch, rec || `room:${ch}`) as { id: string } | undefined;
    if (!room && !ch.startsWith('grp_')) {
      return null;
    }
    const targetRoomId = room?.id || `room:${ch}`;
    const rows = db
      .prepare('SELECT user_id FROM custom_comm_room_members WHERE room_id = ?')
      .all(targetRoomId) as Array<{ user_id: string }>;
    return new Set(rows.map((r) => String(r.user_id)));
  } catch {
    return null;
  }
}

function broadcastToSockets(signal: PersistedNeuralMessage) {
  const frame = JSON.stringify({
    type: `neural:${signal.eventType}`,
    signal
  });

  const hasTargeting =
    signal.audienceMode &&
    signal.audienceMode !== 'channel_all' &&
    (Boolean(signal.targetAddress) || Boolean(signal.targetInterests && signal.targetInterests.length > 0));

  const isDirectRecipientId =
    Boolean(signal.recipientId) &&
    signal.recipientId !== 'all' &&
    !signal.recipientId.startsWith('role:') &&
    !signal.recipientId.startsWith('room:');

  const groupMemberSet = getCustomRoomMemberIdsForChannel(signal.channel, signal.recipientId);

  const isPrivateTargeted =
    signal.targetedOnly === true ||
    signal.payload?.targetedOnly === true ||
    signal.channel === 'clinical_call_alarm' ||
    signal.channel === 'clinical_call_alarm_sync';

  const explicitTargetIds = new Set<string>(
    [
      signal.senderId,
      isDirectRecipientId ? signal.recipientId : '',
      ...(Array.isArray(signal.targetedUserIds) ? signal.targetedUserIds : []),
      ...(Array.isArray(signal.payload?.targetedUserIds) ? signal.payload.targetedUserIds : [])
    ]
      .map((id) => String(id || '').trim())
      .filter(Boolean)
  );

  for (const client of activeClients) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;

    // Strict member-only delivery for custom groups: ONLY registered members inside that group receive alerts/messages
    if (groupMemberSet !== null) {
      if (!groupMemberSet.has(client.userId)) {
        continue;
      }
      if (hasTargeting && signal.senderId !== client.userId) {
        const matched = doesRecipientMatchTargeting(
          { address: client.address, interests: client.interests, specialty: client.specialty },
          {
            audienceMode: signal.audienceMode,
            targetAddress: signal.targetAddress,
            targetInterests: signal.targetInterests
          }
        );
        if (!matched) {
          continue;
        }
      }
      try {
        client.ws.send(frame);
      } catch {
        // Ignore broken pipes
      }
      continue;
    }

    // Strict participant-only delivery for private doctor/mentor sensor & call alarms
    if (isPrivateTargeted) {
      if (explicitTargetIds.has(client.userId)) {
        try {
          client.ws.send(frame);
        } catch {
          // Ignore broken pipes
        }
      }
      continue;
    }

    // Role & recipient routing
    const isTargetedUser = Boolean(signal.recipientId && signal.recipientId === client.userId);
    const isSender = signal.senderId === client.userId;
    const isAllBroadcast = signal.targetRole === 'all' && !isDirectRecipientId;
    const isRoleMatch = signal.targetRole === client.role || (signal.targetRole === 'doctor' && client.role === 'nurse');
    const isAdminObserver = client.role === 'admin';

    // Privacy guard: keep direct 1:1 chats private to sender, target, and admin oversight
    if (signal.channel === 'direct' && !isTargetedUser && !isSender && !isAdminObserver) {
      continue;
    }

    // Address & Sender Interest targeted delivery
    if (hasTargeting && !isSender && !isTargetedUser) {
      const matched = doesRecipientMatchTargeting(
        { address: client.address, interests: client.interests, specialty: client.specialty },
        {
          audienceMode: signal.audienceMode,
          targetAddress: signal.targetAddress,
          targetInterests: signal.targetInterests
        }
      );
      if (!matched) {
        continue;
      }
    }

    if (isTargetedUser || isSender || isAllBroadcast || isRoleMatch || isAdminObserver) {
      try {
        client.ws.send(frame);
      } catch {
        // Ignore broken pipes; close handler cleans up
      }
    }
  }
}

/**
 * Self-communicating Neural Router:
 * Persists a message/signal in SQLite, broadcasts it to active WebSocket nodes,
 * and allows the server to talk to itself to trigger autonomous clinical cascades
 * (e.g. sensor/alarm spike -> notify doctors & admin; pharmacy order -> ledger & dispatch alert).
 */
export function dispatchNeuralSignal(input: NeuralSignalInput): PersistedNeuralMessage {
  const cleanClientMsgId =
    typeof input.clientMsgId === 'string' && input.clientMsgId.trim()
      ? input.clientMsgId.trim().slice(0, 96)
      : null;

  if (cleanClientMsgId) {
    const existingRow = db
      .prepare('SELECT * FROM neural_messages WHERE client_msg_id = ?')
      .get(cleanClientMsgId) as any;
    if (existingRow) {
      return mapRowToSignal(existingRow);
    }
  }

  const id = `nsig-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const channel = input.channel || 'neural_mesh';
  const targetRole = input.targetRole || 'all';
  const priority = input.priority || 'normal';
  const deliveryMode = input.deliveryMode || (cleanClientMsgId ? 'offline_sync' : 'online');

  const senderProfile = resolveUserRoutingProfile(input.senderId);
  const resolvedSenderAddress = input.senderAddress !== undefined ? String(input.senderAddress || '').trim() : senderProfile.address;
  const resolvedSenderInterests =
    Array.isArray(input.senderInterests) && input.senderInterests.length > 0
      ? parseInterestList(input.senderInterests)
      : senderProfile.interests;

  const audienceMode: NeuralAudienceMode = input.audienceMode || 'channel_all';
  const cleanTargetAddress = input.targetAddress ? String(input.targetAddress).trim().slice(0, 100) : null;
  const cleanTargetInterests =
    Array.isArray(input.targetInterests) && input.targetInterests.length > 0
      ? parseInterestList(input.targetInterests)
      : audienceMode === 'interest_match' || audienceMode === 'address_and_interest'
      ? resolvedSenderInterests
      : [];

  let matchedUserCount = input.matchedUserCount;
  if (
    matchedUserCount === undefined &&
    audienceMode !== 'channel_all' &&
    (cleanTargetAddress || cleanTargetInterests.length > 0)
  ) {
    matchedUserCount = findMatchingUsersForSignal({
      senderId: input.senderId,
      audienceMode,
      targetAddress: cleanTargetAddress,
      targetInterests: cleanTargetInterests
    }).length;
  }

  const cleanTargetedUserIds = Array.from(
    new Set(
      [
        ...(Array.isArray(input.targetedUserIds) ? input.targetedUserIds : []),
        ...(Array.isArray(input.payload?.targetedUserIds) ? input.payload.targetedUserIds : []),
        input.targetUserId || ''
      ]
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );
  const targetedOnly = Boolean(
    input.targetedOnly ||
    input.payload?.targetedOnly ||
    channel === 'clinical_call_alarm' ||
    channel === 'clinical_call_alarm_sync'
  );

  const mergedPayload: Record<string, any> | undefined =
    input.payload ||
    audienceMode !== 'channel_all' ||
    cleanTargetAddress ||
    cleanTargetInterests.length > 0 ||
    targetedOnly ||
    cleanTargetedUserIds.length > 0
      ? {
          ...(input.payload || {}),
          ...(audienceMode !== 'channel_all' ? { audienceMode } : {}),
          ...(cleanTargetAddress ? { targetAddress: cleanTargetAddress } : {}),
          ...(cleanTargetInterests.length > 0 ? { targetInterests: cleanTargetInterests } : {}),
          ...(resolvedSenderAddress ? { senderAddress: resolvedSenderAddress } : {}),
          ...(resolvedSenderInterests.length > 0 ? { senderInterests: resolvedSenderInterests } : {}),
          ...(typeof matchedUserCount === 'number' ? { matchedUserCount } : {}),
          ...(targetedOnly ? { targetedOnly: true } : {}),
          ...(cleanTargetedUserIds.length > 0 ? { targetedUserIds: cleanTargetedUserIds } : {})
        }
      : undefined;

  const payloadJson = mergedPayload ? JSON.stringify(mergedPayload) : null;
  const targetInterestsJson = cleanTargetInterests.length > 0 ? JSON.stringify(cleanTargetInterests) : null;

  let createdAt = new Date().toISOString();
  if (input.clientCreatedAt) {
    const parsedTime = Date.parse(input.clientCreatedAt);
    if (!Number.isNaN(parsedTime)) {
      createdAt = new Date(parsedTime).toISOString();
    }
  }

  db.prepare(`
    INSERT INTO neural_messages (
      id, client_msg_id, delivery_mode, channel, event_type, sender_id, sender_name, sender_role, sender_specialty,
      target_role, target_user_id, recipient_name, subject, content, payload_json, priority, is_read, created_at,
      target_address, target_interests
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(
    id,
    cleanClientMsgId,
    deliveryMode,
    channel,
    input.eventType,
    input.senderId,
    input.senderName,
    input.senderRole,
    input.senderSpecialty || null,
    targetRole,
    input.targetUserId || null,
    input.recipientName || null,
    input.subject || null,
    input.content,
    payloadJson,
    priority,
    createdAt,
    cleanTargetAddress,
    targetInterestsJson
  );

  const persisted: PersistedNeuralMessage = {
    id,
    clientMsgId: cleanClientMsgId || undefined,
    deliveryMode,
    channel,
    eventType: input.eventType,
    senderId: input.senderId,
    senderName: input.senderName,
    senderRole: input.senderRole,
    senderSpecialty: input.senderSpecialty,
    senderAddress: resolvedSenderAddress || undefined,
    senderInterests: resolvedSenderInterests.length > 0 ? resolvedSenderInterests : undefined,
    audienceMode,
    targetAddress: cleanTargetAddress || undefined,
    targetInterests: cleanTargetInterests.length > 0 ? cleanTargetInterests : undefined,
    matchedUserCount,
    targetedOnly: targetedOnly || undefined,
    targetedUserIds: cleanTargetedUserIds.length > 0 ? cleanTargetedUserIds : undefined,
    recipientId: input.targetUserId || targetRole,
    recipientName: input.recipientName || undefined,
    targetRole,
    subject: input.subject,
    content: input.content,
    messageType: input.eventType,
    attachments: mergedPayload,
    payload: mergedPayload,
    priority,
    isRead: 0,
    createdAt
  };

  broadcastToSockets(persisted);

  // Server-to-Self Autonomous Neural Reaction Loop (never leak targetedOnly alarms to global doctor broadcast)
  if (!input.skipSelfLoop && !targetedOnly && input.senderId !== 'neural-core-server') {
    runAutonomousServerSelfLoop(persisted);
  }

  return persisted;
}

function runAutonomousServerSelfLoop(trigger: PersistedNeuralMessage) {
  try {
    if (
      trigger.targetedOnly ||
      trigger.payload?.targetedOnly ||
      trigger.channel === 'clinical_call_alarm' ||
      trigger.channel === 'clinical_call_alarm_sync'
    ) {
      return;
    }
    // 1. Critical Alarms & Biometric Sensor Spikes -> Server routes escalation alert to clinicians & admins
    if (
      trigger.eventType === 'alarm' ||
      trigger.priority === 'stat_emergency' ||
      (trigger.eventType === 'sensor' &&
        (Number(trigger.payload?.spo2) > 0 && Number(trigger.payload?.spo2) < 92 ||
          Number(trigger.payload?.heartRate) > 130 ||
          Number(trigger.payload?.temperature) >= 39.2))
    ) {
      logAudit(
        'neural-core-server',
        'neural-mesh@doctorian.org',
        'system',
        'NEURAL_AUTO_ESCALATION',
        trigger.id,
        `Autonomous server escalation from ${trigger.eventType} (${trigger.senderName})`
      );

      dispatchNeuralSignal({
        channel: 'clinical_alerts',
        eventType: 'alert',
        senderId: 'neural-core-server',
        senderName: 'Doctorian Autonomous Neural Core',
        senderRole: 'system',
        targetRole: 'doctor',
        subject: `STAT Clinical Escalation: ${trigger.subject || trigger.eventType.toUpperCase()}`,
        content: `Server neural bus detected high-acuity ${trigger.eventType} from ${trigger.senderName}: "${trigger.content}". On-call physician & command admin alerted.`,
        payload: {
          sourceSignalId: trigger.id,
          sourceType: trigger.eventType,
          telemetry: trigger.payload || null,
          autoEscalated: true
        },
        priority: 'stat_emergency',
        skipSelfLoop: true
      });
    }

    // 2. E-Pharmacy Order -> Server talks to Billing & Pharmacy Dispatch channels automatically
    if (trigger.eventType === 'order') {
      dispatchNeuralSignal({
        channel: 'billing_ledger',
        eventType: 'billing',
        senderId: 'neural-core-server',
        senderName: 'Doctorian Pharmacy & Billing Engine',
        senderRole: 'system',
        targetRole: 'admin',
        subject: `New E-Pharmacy Transaction Logged (${trigger.payload?.orderNumber || trigger.id})`,
        content: `Pharmacy order ${trigger.payload?.orderNumber || ''} totaling UGX ${Number(trigger.payload?.totalUgx || 0).toLocaleString()} queued for ${trigger.payload?.pharmacyName || 'Partner Dispensary'}.`,
        payload: {
          sourceSignalId: trigger.id,
          orderNumber: trigger.payload?.orderNumber,
          totalUgx: trigger.payload?.totalUgx,
          pharmacyName: trigger.payload?.pharmacyName
        },
        priority: 'urgent',
        skipSelfLoop: true
      });
    }
  } catch (err) {
    console.warn('[Neural Bus] Autonomous self-loop warning:', err);
  }
}

export function getNeuralNetworkStats() {
  const totalMessages = (db.prepare('SELECT COUNT(*) as cnt FROM neural_messages').get() as { cnt: number }).cnt;
  const unreadCount = (db.prepare('SELECT COUNT(*) as cnt FROM neural_messages WHERE is_read = 0').get() as { cnt: number }).cnt;
  const totalUsers = (db.prepare('SELECT COUNT(*) as cnt FROM users WHERE status = \'active\'').get() as { cnt: number }).cnt;
  const totalDoctors = (db.prepare("SELECT COUNT(*) as cnt FROM users WHERE status = 'active' AND role IN ('doctor', 'nurse')").get() as { cnt: number }).cnt;
  const totalOrders = (db.prepare('SELECT COUNT(*) as cnt FROM pharmacy_orders').get() as { cnt: number }).cnt;

  return {
    totalMessages,
    unreadCount,
    totalUsers,
    totalDoctors,
    totalOrders,
    connectedSockets: activeClients.size,
    networkStatus: 'ONLINE_NEURAL_MESH',
    serverTime: new Date().toISOString()
  };
}

export function queryNeuralMessages(opts: {
  channel?: string;
  peerId?: string;
  eventType?: string;
  userId?: string;
  userRole?: string;
  limit?: number;
}): PersistedNeuralMessage[] {
  if (opts.channel) {
    const channelMembers = getCustomRoomMemberIdsForChannel(opts.channel, null);
    if (channelMembers !== null) {
      if (!opts.userId || !channelMembers.has(opts.userId)) {
        return [];
      }
    }
  }

  const conditions: string[] = [];
  const params: any[] = [];

  if (opts.channel) {
    conditions.push('channel = ?');
    params.push(opts.channel);
  }
  if (opts.eventType) {
    conditions.push('event_type = ?');
    params.push(opts.eventType);
  }
  if (opts.peerId && opts.userId) {
    conditions.push("((channel = 'direct' OR target_user_id IS NOT NULL) AND ((sender_id = ? AND target_user_id = ?) OR (sender_id = ? AND target_user_id = ?)))");
    params.push(opts.userId, opts.peerId, opts.peerId, opts.userId);
  } else if (opts.peerId) {
    conditions.push('(target_user_id = ? OR sender_id = ?)');
    params.push(opts.peerId, opts.peerId);
  }

  // Enforce role visibility when user is patient/guest on non-admin routes
  if (opts.userRole === 'guest') {
    conditions.push("target_role = 'all' AND channel != 'direct'");
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(200, Math.max(10, opts.limit || 80));

  const rows = db
    .prepare(`SELECT * FROM neural_messages ${whereSql} ORDER BY created_at DESC LIMIT ?`)
    .all(...params, limit) as any[];

  const mapped = rows.reverse().map(mapRowToSignal).filter((sig) => {
    // Exclude private custom group messages from general feeds unless the viewer is a member of that group
    if (!opts.channel) {
      const members = getCustomRoomMemberIdsForChannel(sig.channel, sig.recipientId);
      if (members !== null && (!opts.userId || !members.has(opts.userId))) {
        return false;
      }
    }
    const isPrivate =
      sig.targetedOnly === true ||
      sig.payload?.targetedOnly === true ||
      sig.channel === 'clinical_call_alarm' ||
      sig.channel === 'clinical_call_alarm_sync';
    if (!isPrivate) return true;
    if (!opts.userId) return false;
    if (sig.senderId === opts.userId || sig.recipientId === opts.userId) return true;
    const allowedIds = [
      ...(Array.isArray(sig.targetedUserIds) ? sig.targetedUserIds : []),
      ...(Array.isArray(sig.payload?.targetedUserIds) ? sig.payload.targetedUserIds : [])
    ];
    return allowedIds.includes(opts.userId);
  });

  // When an authenticated user reads group/channel history, honor address & sender-interest targeting
  if (!opts.peerId && opts.userId) {
    const viewerProfile = resolveUserRoutingProfile(opts.userId);
    return mapped.filter((sig) => {
      if (sig.senderId === opts.userId) return true;
      if (sig.recipientId && sig.recipientId === opts.userId) return true;
      if (
        !sig.audienceMode ||
        sig.audienceMode === 'channel_all' ||
        (!sig.targetAddress && (!sig.targetInterests || sig.targetInterests.length === 0))
      ) {
        return true;
      }
      return doesRecipientMatchTargeting(
        {
          address: viewerProfile.address,
          interests: viewerProfile.interests,
          specialty: viewerProfile.specialty
        },
        {
          audienceMode: sig.audienceMode,
          targetAddress: sig.targetAddress,
          targetInterests: sig.targetInterests
        }
      );
    });
  }

  return mapped;
}

let onWatchWorseningHook: ((ctx: {
  patientId: string;
  patientName: string;
  patientRecord: any;
  heartRate: number;
  spo2: number;
  temperature: number;
  systolicBP: number;
  diastolicBP: number;
  respiratoryRate: number;
  registeredConditions: string[];
  worseningSummary: string;
}) => void | Promise<void>) | undefined;

export function initNeuralBus(
  httpServer: http.Server,
  hooks?: {
    onWatchWorseningAlarm?: typeof onWatchWorseningHook;
  }
) {
  onWatchWorseningHook = hooks?.onWatchWorseningAlarm;
  if (wssInstance) return wssInstance;

  wssInstance = new WebSocketServer({ noServer: true });
  watchWssInstance = new WebSocketServer({ noServer: true });
  biometricsWssInstance = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const baseOrigin = process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;
      const reqUrl = new URL(request.url || '/', baseOrigin);
      if (reqUrl.pathname === '/ws/neural') {
        wssInstance!.handleUpgrade(request, socket, head, (ws) => {
          wssInstance!.emit('connection', ws, request);
        });
      } else if (reqUrl.pathname === '/api/device/vitals') {
        watchWssInstance!.handleUpgrade(request, socket, head, (ws) => {
          watchWssInstance!.emit('connection', ws, request);
        });
      } else if (reqUrl.pathname === '/api/biometrics' || reqUrl.pathname === '/ws/biometrics') {
        biometricsWssInstance!.handleUpgrade(request, socket, head, (ws) => {
          biometricsWssInstance!.emit('connection', ws, request);
        });
      }
      // Do NOT destroy sockets for other paths so Vite middleware doesn't error unexpectedly
    } catch {
      socket.destroy();
    }
  });

  watchWssInstance.on('connection', (ws: WebSocket) => {
    watchVitalsClients.add(ws);
    try {
      const cachedPatients = getAllCachedPatientWatchStates();
      if (cachedPatients.length > 0) {
        ws.send(JSON.stringify({
          type: 'vitals_snapshot',
          patients: cachedPatients,
          ts: Date.now()
        }));
      }
      const latest = db.prepare('SELECT * FROM watch_device_vitals ORDER BY created_at DESC LIMIT 1').get() as any;
      if (latest) {
        ws.send(JSON.stringify({
          type: 'vitals_update',
          deviceId: latest.device_id,
          patientId: latest.patient_id,
          patientName: latest.patient_name,
          heartRate: latest.heart_rate,
          spo2: latest.spo2,
          temperature: latest.temperature,
          systolicBP: latest.systolic_bp || 120,
          diastolicBP: latest.diastolic_bp || 80,
          respiratoryRate: latest.respiratory_rate || 16,
          ecg: latest.ecg_json ? JSON.parse(latest.ecg_json) : [0.1, 0.2, 0.15, 0.85, -0.35, 0.1],
          triage: latest.triage_json ? JSON.parse(latest.triage_json) : { status: latest.triage_status, score: latest.triage_score },
          timestamp: Date.parse(latest.created_at) || Date.now()
        }));
      }
    } catch {}

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg?.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', clientTs: msg.clientTs ?? null, ts: Date.now() }));
          return;
        }
        if (msg?.type === 'vitals_stream' || msg?.heartRate !== undefined) {
          const receivedAt = Date.now();
          const deviceId = String(msg.deviceId || 'WATCH-01').slice(0, 64);
          const rawPatientId = msg.patientId ? String(msg.patientId).slice(0, 64) : '';
          const rawPatientName = msg.patientName ? String(msg.patientName).slice(0, 120) : '';
          const patientRecord = loadPatientRecordForWatch(rawPatientId || undefined, rawPatientName || undefined);
          const patientId = patientRecord?.id || rawPatientId || 'pat-001';
          const patientName = patientRecord?.full_name || rawPatientName || 'Monitored Patient';

          const hr = Math.max(25, Math.min(240, Math.round(Number(msg.heartRate || 74))));
          const spo2 = Math.max(50, Math.min(100, Math.round(Number(msg.spo2 || 98))));
          const temp = Math.max(30, Math.min(44, Number(Number(msg.temperature || 36.6).toFixed(1))));
          const systolicBP = msg.systolicBP ? Math.round(Number(msg.systolicBP)) : 120;
          const diastolicBP = msg.diastolicBP ? Math.round(Number(msg.diastolicBP)) : 80;
          const respiratoryRate = msg.respiratoryRate ? Math.round(Number(msg.respiratoryRate)) : 16;
          const ecg = Array.isArray(msg.ecg) ? msg.ecg.slice(0, 64) : [0.1, 0.2, 0.15, 0.85, -0.35, 0.1];

          const registeredConditions = Array.from(
            new Set([
              ...parseConditionsField(msg.chronicConditions),
              ...parseConditionsField(patientRecord?.chronic_conditions)
            ])
          );

          const prevCached = getCachedPatientWatchState(patientId);
          const previousReadings = getRecentReadingsForPatient(patientId, deviceId);
          const worseningReport = evaluateConditionAndTrendWorsening({
            heartRate: hr,
            spo2,
            temperature: temp,
            systolicBP,
            diastolicBP,
            respiratoryRate,
            conditions: registeredConditions,
            previousReadings,
            previousStatus: prevCached?.worseningReport?.healthStatus ?? null
          });

          const baseTriage = computeWatchTriagePayload(hr, spo2, temp);
          const effectiveStatus: 'STABLE' | 'WATCH' | 'URGENT' =
            worseningReport.isWorsening
              ? 'URGENT'
              : worseningReport.healthStatus === 'ATTENTION'
              ? 'WATCH'
              : baseTriage.status;
          const effectiveScore =
            worseningReport.severity === 'critical'
              ? Math.min(baseTriage.score, 42)
              : worseningReport.severity === 'worsening'
              ? Math.min(baseTriage.score, 58)
              : worseningReport.severity === 'attention'
              ? Math.min(baseTriage.score, 78)
              : baseTriage.score;

          const triage = {
            ...baseTriage,
            status: effectiveStatus,
            score: effectiveScore,
            explanations: worseningReport.isWorsening || worseningReport.isImproving || worseningReport.healthStatus === 'ATTENTION'
              ? {
                  ...baseTriage.explanations,
                  en: `${worseningReport.summary} (HR ${hr} bpm · SpO2 ${spo2}% · Temp ${temp}°C · BP ${systolicBP}/${diastolicBP})`
                }
              : baseTriage.explanations
          };

          const shouldPersist =
            !prevCached ||
            worseningReport.statusChanged ||
            worseningReport.isWorsening ||
            receivedAt - prevCached.lastPersistedAt >= 5000;

          const id = `wdv-${receivedAt}-${Math.random().toString(36).slice(2, 6)}`;
          if (shouldPersist) {
            try {
              db.prepare(`
                INSERT INTO watch_device_vitals (
                  id, device_id, patient_id, patient_name, heart_rate, spo2, temperature,
                  systolic_bp, diastolic_bp, respiratory_rate, ecg_json, triage_status, triage_score, triage_json, source
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `).run(
                id,
                deviceId,
                patientId,
                patientName,
                hr,
                spo2,
                temp,
                systolicBP,
                diastolicBP,
                respiratoryRate,
                JSON.stringify(ecg),
                triage.status,
                triage.score,
                JSON.stringify(triage),
                String(msg.source || 'watch_ws').slice(0, 32)
              );
            } catch {}
          }

          recordPatientWatchState(
            patientId,
            {
              heartRate: hr,
              spo2,
              temperature: temp,
              systolicBP,
              diastolicBP,
              respiratoryRate,
              timestamp: receivedAt
            },
            {
              patientId,
              patientName,
              deviceId,
              heartRate: hr,
              spo2,
              temperature: temp,
              systolicBP,
              diastolicBP,
              respiratoryRate,
              ecg,
              registeredConditions,
              triage,
              worseningReport,
              source: String(msg.source || 'watch_ws').slice(0, 32),
              timestamp: receivedAt,
              lastPersistedAt: shouldPersist ? receivedAt : (prevCached?.lastPersistedAt || receivedAt)
            }
          );

          const clientSentTs = Number(msg.clientSentAt || msg.timestamp || 0);
          const transmissionLatencyMs =
            clientSentTs > 0 && receivedAt >= clientSentTs && receivedAt - clientSentTs < 60000
              ? receivedAt - clientSentTs
              : 1;

          const payload = {
            id,
            deviceId,
            patientId,
            patientName,
            heartRate: hr,
            spo2,
            temperature: temp,
            systolicBP,
            diastolicBP,
            respiratoryRate,
            ecg,
            triage,
            worseningReport,
            registeredConditions,
            healthStatus: worseningReport.healthStatus,
            deltas: worseningReport.deltas,
            transmissionLatencyMs,
            timestamp: receivedAt
          };

          broadcastWatchVitalsUpdate(payload);
          broadcastBiometricsPacket({
            type: 'vitals',
            data: {
              patientId,
              patientName,
              heartRate: hr,
              temperature: temp,
              spo2,
              systolicBP,
              diastolicBP,
              respiratoryRate,
              healthStatus: worseningReport.healthStatus,
              deltas: worseningReport.deltas,
              timestamp: receivedAt
            }
          });

          // Fast health status change propagation to clinicians/patient mesh when transitions occur
          if (worseningReport.statusChanged || (worseningReport.isWorsening && (!prevCached || !prevCached.worseningReport.isWorsening))) {
            dispatchNeuralSignal({
              channel: 'clinical_alerts',
              eventType: 'sensor',
              senderId: patientRecord?.user_id || `sensor-${patientId}`,
              senderName: patientName,
              senderRole: 'patient',
              targetRole: 'doctor',
              subject: `Watch Status Change: ${patientName} → ${worseningReport.healthStatus}`,
              content: `${worseningReport.summary} (HR ${hr} bpm, SpO2 ${spo2}%, Temp ${temp}°C, BP ${systolicBP}/${diastolicBP})`,
              payload: {
                eventSubtype: 'patient_health_status_change',
                patientId,
                patientName,
                healthStatus: worseningReport.healthStatus,
                previousStatus: worseningReport.previousStatus,
                deltas: worseningReport.deltas,
                registeredConditions,
                conditionEvaluations: worseningReport.conditionEvaluations,
                vitals: { heartRate: hr, spo2, temperature: temp, systolicBP, diastolicBP, respiratoryRate }
              },
              priority: worseningReport.severity === 'critical' ? 'stat_emergency' : worseningReport.isWorsening ? 'urgent' : 'normal',
              skipSelfLoop: true
            });
          }

          if (worseningReport.isWorsening && onWatchWorseningHook) {
            void onWatchWorseningHook({
              patientId,
              patientName,
              patientRecord,
              heartRate: hr,
              spo2,
              temperature: temp,
              systolicBP,
              diastolicBP,
              respiratoryRate,
              registeredConditions,
              worseningSummary: worseningReport.summary
            });
          }
        }
      } catch {}
    });

    ws.on('close', () => watchVitalsClients.delete(ws));
    ws.on('error', () => watchVitalsClients.delete(ws));
  });

  biometricsWssInstance.on('connection', (ws: WebSocket) => {
    biometricsClients.add(ws);
    ws.on('message', (raw) => {
      try {
        const text = raw.toString();
        const msg = JSON.parse(text);
        if (msg?.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', clientTs: msg.clientTs, ts: Date.now() }));
          return;
        }
        const packet = msg?.type === 'vitals_relay' || msg?.type === 'vitals'
          ? { type: 'vitals', data: msg.data }
          : msg?.type === 'vitals_raw'
          ? msg
          : { type: 'vitals', data: msg };

        const frame = JSON.stringify(packet);
        for (const client of biometricsClients) {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            try {
              client.send(frame);
            } catch {}
          }
        }
      } catch {
        const rawFrame = JSON.stringify({ type: 'vitals_raw', data: raw.toString() });
        for (const client of biometricsClients) {
          if (client !== ws && client.readyState === WebSocket.OPEN) {
            try {
              client.send(rawFrame);
            } catch {}
          }
        }
      }
    });
    ws.on('close', () => biometricsClients.delete(ws));
    ws.on('error', () => biometricsClients.delete(ws));
  });

  wssInstance.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const auth = authenticateSocket(req);
    const meta: NeuralSocketMeta = {
      ws,
      userId: auth.userId,
      role: auth.role,
      displayName: auth.displayName,
      address: auth.address,
      interests: auth.interests,
      specialty: auth.specialty,
      connectedAt: Date.now()
    };
    activeClients.add(meta);
    broadcastPresenceSnapshot();

    // Send initial connection acknowledgement & recent mesh signals
    try {
      const recent = queryNeuralMessages({ userId: auth.userId, userRole: auth.role, limit: 25 });
      ws.send(
        JSON.stringify({
          type: 'neural:connected',
          node: { userId: auth.userId, role: auth.role, displayName: auth.displayName },
          onlineUserIds: Array.from(getOnlineUserIds()),
          stats: getNeuralNetworkStats(),
          recentSignals: recent
        })
      );
    } catch {
      // Safe fallback
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg?.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', clientTs: msg.clientTs ?? null, ts: Date.now() }));
          return;
        }
        if (msg?.type === 'auth') {
          const nextToken = typeof msg.token === 'string' ? msg.token.trim() : '';
          if (nextToken) {
            const verified = verifySocketTokenIdentity(nextToken);
            if (verified) {
              meta.userId = verified.userId;
              meta.role = verified.role;
              meta.displayName = verified.displayName;
              meta.address = verified.address;
              meta.interests = verified.interests;
              meta.specialty = verified.specialty;
              meta.watchedChallengeId = null;
              broadcastPresenceSnapshot();
              const recent = queryNeuralMessages({ userId: meta.userId, userRole: meta.role, limit: 25 });
              ws.send(
                JSON.stringify({
                  type: 'auth:ack',
                  node: { userId: meta.userId, role: meta.role, displayName: meta.displayName },
                  onlineUserIds: Array.from(getOnlineUserIds()),
                  recentSignals: recent
                })
              );
              return;
            }
          }
          // Downgrade to guest observer when token is cleared on logout
          meta.userId = `anon-${Math.random().toString(36).slice(2, 8)}`;
          meta.role = 'guest';
          meta.displayName = 'Clinical Node Observer';
          meta.address = '';
          meta.interests = [];
          meta.specialty = '';
          broadcastPresenceSnapshot();
          ws.send(JSON.stringify({ type: 'auth:ack', node: { userId: meta.userId, role: meta.role, displayName: meta.displayName } }));
          return;
        }
        if (msg?.type === 'auth:watch_challenge' && typeof msg.challengeId === 'string') {
          meta.watchedChallengeId = msg.challengeId.trim().slice(0, 96);
          return;
        }
        if (msg?.type === 'chat:typing') {
          const channel = String(msg.channel || 'general_ward').slice(0, 64);
          const targetUserId = msg.targetUserId ? String(msg.targetUserId).slice(0, 64) : null;
          const typingFrame = JSON.stringify({
            type: 'chat:typing',
            channel,
            senderId: meta.userId,
            senderName: String(msg.senderName || meta.displayName).slice(0, 80),
            targetUserId,
            isTyping: Boolean(msg.isTyping),
            ts: Date.now()
          });
          for (const client of activeClients) {
            if (client.ws.readyState !== WebSocket.OPEN || client.ws === ws) continue;
            if (channel === 'direct' && targetUserId && client.userId !== targetUserId && client.role !== 'admin') {
              continue;
            }
            try {
              client.ws.send(typingFrame);
            } catch {}
          }
          return;
        }
        if (msg?.type === 'chat:read') {
          const messageIds = Array.isArray(msg.messageIds) ? msg.messageIds.slice(0, 50) : [];
          for (const mid of messageIds) {
            if (typeof mid === 'string' && mid.length < 100) {
              try {
                db.prepare('UPDATE neural_messages SET is_read = 1 WHERE id = ? OR client_msg_id = ?').run(mid, mid);
              } catch {}
            }
          }
          const readFrame = JSON.stringify({
            type: 'chat:read',
            channel: String(msg.channel || 'direct').slice(0, 64),
            readerId: meta.userId,
            targetUserId: msg.targetUserId ? String(msg.targetUserId).slice(0, 64) : null,
            messageIds,
            ts: Date.now()
          });
          for (const client of activeClients) {
            if (client.ws.readyState !== WebSocket.OPEN || client.ws === ws) continue;
            if (!msg.targetUserId || client.userId === msg.targetUserId || msg.channel !== 'direct') {
              try {
                client.ws.send(readFrame);
              } catch {}
            }
          }
          return;
        }
        if (typeof msg?.type === 'string' && msg.type.startsWith('call:')) {
          const allowedCallEvents = new Set([
            'call:invite',
            'call:ringing',
            'call:accept',
            'call:offer',
            'call:answer',
            'call:ice',
            'call:hangup',
            'call:media_state',
            'call:frame',
            'call:audio_chunk'
          ]);
          if (!allowedCallEvents.has(msg.type)) return;

          // Guard frame & audio chunk relay payload size (<= 96KB) to keep WS responsive
          if (msg.type === 'call:frame' && typeof msg.payload?.frame === 'string' && msg.payload.frame.length > 65536) {
            return;
          }
          if (msg.type === 'call:audio_chunk' && typeof msg.payload?.chunk === 'string' && msg.payload.chunk.length > 98304) {
            return;
          }

          const callFrame = JSON.stringify({
            type: msg.type,
            roomId: String(msg.roomId || '').slice(0, 48),
            fromUserId: meta.userId,
            fromName: String(msg.fromName || meta.displayName).slice(0, 80),
            fromRole: meta.role,
            targetUserId: msg.targetUserId ? String(msg.targetUserId).slice(0, 64) : null,
            targetRole: msg.targetRole ? String(msg.targetRole).slice(0, 24) : 'all',
            mode: msg.mode === 'voice' ? 'voice' : 'video',
            payload: msg.payload || null,
            ts: Date.now()
          });

          for (const client of activeClients) {
            if (client.ws.readyState !== WebSocket.OPEN) continue;
            if (client.userId === meta.userId && client.ws === ws) continue;
            const matchesUser = msg.targetUserId && client.userId === msg.targetUserId;
            const matchesRole =
              !msg.targetUserId &&
              (!msg.targetRole ||
                msg.targetRole === 'all' ||
                client.role === msg.targetRole ||
                (msg.targetRole === 'doctor' && client.role === 'nurse') ||
                client.role === 'admin');
            if (matchesUser || matchesRole) {
              try {
                client.ws.send(callFrame);
              } catch {
                // ignore closed peer socket
              }
            }
          }
          return;
        }
        if (msg?.type === 'signal' || msg?.eventType) {
          const eventType: NeuralSignalType = msg.eventType || 'signal';
          const content = String(msg.content || msg.message || '').trim();
          if (!content) return;
          dispatchNeuralSignal({
            channel: msg.channel || 'neural_mesh',
            eventType,
            senderId: meta.userId,
            senderName: msg.senderName || meta.displayName,
            senderRole: meta.role,
            targetRole: msg.targetRole || 'all',
            targetUserId: msg.targetUserId || null,
            recipientName: msg.recipientName || null,
            subject: msg.subject,
            content,
            payload: msg.payload,
            priority: msg.priority || 'normal'
          });
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    ws.on('close', () => {
      activeClients.delete(meta);
      broadcastPresenceSnapshot();
    });

    ws.on('error', () => {
      activeClients.delete(meta);
      broadcastPresenceSnapshot();
    });
  });

  // Server-side 25s WebSocket heartbeat keepalive so reverse proxies do not drop idle streams
  const wsAliveMap = new WeakMap<WebSocket, boolean>();
  const trackAlive = (ws: WebSocket) => {
    wsAliveMap.set(ws, true);
    ws.on('pong', () => wsAliveMap.set(ws, true));
  };
  wssInstance.on('connection', (ws) => trackAlive(ws));
  watchWssInstance.on('connection', (ws) => trackAlive(ws));
  biometricsWssInstance.on('connection', (ws) => trackAlive(ws));

  const keepaliveTimer = setInterval(() => {
    const sweepSocket = (ws: WebSocket) => {
      if (ws.readyState !== WebSocket.OPEN) return false;
      if (wsAliveMap.get(ws) === false) {
        try {
          ws.terminate();
        } catch {}
        return false;
      }
      wsAliveMap.set(ws, false);
      try {
        ws.ping();
      } catch {}
      return true;
    };

    for (const meta of Array.from(activeClients)) {
      if (!sweepSocket(meta.ws)) {
        activeClients.delete(meta);
      }
    }
    for (const ws of Array.from(watchVitalsClients)) {
      if (!sweepSocket(ws)) {
        watchVitalsClients.delete(ws);
      }
    }
    for (const ws of Array.from(biometricsClients)) {
      if (!sweepSocket(ws)) {
        biometricsClients.delete(ws);
      }
    }
  }, 25000);
  keepaliveTimer.unref?.();

  // Seed one initial welcome neural pulse if table is empty
  const cnt = (db.prepare('SELECT COUNT(*) as cnt FROM neural_messages').get() as { cnt: number }).cnt;
  if (cnt === 0) {
    dispatchNeuralSignal({
      channel: 'neural_mesh',
      eventType: 'signal',
      senderId: 'neural-core-server',
      senderName: 'Doctorian Autonomous Neural Core',
      senderRole: 'system',
      targetRole: 'all',
      subject: 'Neural Mesh Synchronized',
      content: 'Multi-role WebSocket neural bus online for Patient, Doctor, Nurse, E-Pharmacy & Admin telemetry.',
      priority: 'normal',
      skipSelfLoop: true
    });
  }

  return wssInstance;
}
