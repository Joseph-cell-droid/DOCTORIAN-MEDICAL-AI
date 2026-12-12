export interface SmartPollPayload {
  pollId: string;
  question: string;
  options: string[];
  createdBy: string;
}

export interface PinnedMessageEntry {
  id: string;
  senderName: string;
  content: string;
  pinnedAt: string;
}

const REACTIONS_KEY = 'doctorian_comm_reactions_v1';
const PINNED_MSGS_KEY = 'doctorian_comm_pinned_msgs_v1';
const STARRED_MSGS_KEY = 'doctorian_comm_starred_msgs_v1';
const POLL_VOTES_KEY = 'doctorian_comm_poll_votes_v1';

export const SMART_REACTION_EMOJIS = ['👍', '❤️', '🩺', '✅', '🚨'] as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function loadMessageReactions(): Record<string, Record<string, string[]>> {
  return readJson<Record<string, Record<string, string[]>>>(REACTIONS_KEY, {});
}

export function toggleMessageReaction(
  messageId: string,
  emoji: string,
  actorId: string
): Record<string, Record<string, string[]>> {
  const all = loadMessageReactions();
  const msgMap = { ...(all[messageId] || {}) };
  const currentUsers = new Set(msgMap[emoji] || []);
  if (currentUsers.has(actorId)) {
    currentUsers.delete(actorId);
  } else {
    currentUsers.add(actorId);
  }
  if (currentUsers.size === 0) {
    delete msgMap[emoji];
  } else {
    msgMap[emoji] = Array.from(currentUsers);
  }
  const next = { ...all, [messageId]: msgMap };
  writeJson(REACTIONS_KEY, next);
  return next;
}

export function loadPinnedThreadMessages(): Record<string, PinnedMessageEntry> {
  return readJson<Record<string, PinnedMessageEntry>>(PINNED_MSGS_KEY, {});
}

export function togglePinnedThreadMessage(
  threadKey: string,
  entry: PinnedMessageEntry | null
): Record<string, PinnedMessageEntry> {
  const all = loadPinnedThreadMessages();
  if (!entry || all[threadKey]?.id === entry.id) {
    delete all[threadKey];
  } else {
    all[threadKey] = entry;
  }
  const next = { ...all };
  writeJson(PINNED_MSGS_KEY, next);
  return next;
}

export function loadStarredMessageIds(): string[] {
  return readJson<string[]>(STARRED_MSGS_KEY, []);
}

export function toggleStarredMessageId(messageId: string): string[] {
  const set = new Set(loadStarredMessageIds());
  if (set.has(messageId)) set.delete(messageId);
  else set.add(messageId);
  const next = Array.from(set).slice(-300);
  writeJson(STARRED_MSGS_KEY, next);
  return next;
}

export function loadPollVotes(): Record<string, Record<string, number>> {
  return readJson<Record<string, Record<string, number>>>(POLL_VOTES_KEY, {});
}

export function castPollVote(
  pollId: string,
  voterId: string,
  optionIndex: number
): Record<string, Record<string, number>> {
  const all = loadPollVotes();
  const next = {
    ...all,
    [pollId]: {
      ...(all[pollId] || {}),
      [voterId]: optionIndex
    }
  };
  writeJson(POLL_VOTES_KEY, next);
  return next;
}

export function encodePollMessage(poll: SmartPollPayload): string {
  return `[CLINICAL POLL]::${JSON.stringify(poll)}`;
}

export function parsePollMessage(content: string): SmartPollPayload | null {
  if (!content || !content.startsWith('[CLINICAL POLL]::')) return null;
  try {
    const parsed = JSON.parse(content.slice('[CLINICAL POLL]::'.length));
    if (parsed && parsed.pollId && parsed.question && Array.isArray(parsed.options)) {
      return parsed as SmartPollPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function computeSmartReplyChips(
  lastMessageContent?: string,
  isRoom?: boolean,
  userConditions?: string[]
): string[] {
  const text = String(lastMessageContent || '').toLowerCase();
  const condText = (userConditions || []).join(' ').toLowerCase();

  if (/emergency|urgent|stat|critical|chest|bleed|shock|worsening|alarm/.test(text)) {
    return ['Privately alerted on-duty doctor', 'Sharing watch vitals now', 'Checking breathing & SpO2', 'Please confirm location'];
  }
  if (/vitals|spo2|bp|heart rate|temp|fever/.test(text)) {
    return ['Vitals reviewed', 'Repeat reading in 15 min', 'Condition baseline shared', 'Stable — continue plan'];
  }
  if (/prescription|rx|dose|med|tablet|pharmacy/.test(text)) {
    return ['Prescription verified', 'Ready for dispensing', 'Check allergy profile', 'Thank you'];
  }
  if (/poll/.test(text)) {
    return ['Vote submitted', 'Agreed', 'Needs clinical review'];
  }
  if (/asthma|copd|respiratory/.test(condText)) {
    return ['Sharing SpO2 & breathing check', 'Inhaler dose logged', 'Request doctor check-in', 'Feeling steady'];
  }
  if (/hypertens|cardiac|heart/.test(condText)) {
    return ['Sharing BP & pulse check', 'Medication taken on schedule', 'Request doctor check-in', 'Feeling steady'];
  }
  if (isRoom) {
    return ['Hello everyone', 'Sharing my condition check-in', 'Request doctor guidance', 'Received & noted'];
  }
  return ['Received', 'Sharing vitals update', 'Please share details', 'Thank you'];
}

export function buildLocalThreadSummary(
  messages: Array<{ senderName?: string; content?: string; createdAt?: string; priority?: string }>,
  roomOrPeerName: string,
  userConditions?: string[]
): string {
  if (!messages || messages.length === 0) {
    return `No messages yet in ${roomOrPeerName}. Use the attach button to share a condition check-in, watch vitals, or poll.`;
  }
  const recent = messages.slice(-12);
  const participants = Array.from(new Set(recent.map((m) => m.senderName).filter(Boolean))).slice(0, 5);
  const urgentCount = recent.filter(
    (m) => m.priority === 'urgent' || m.priority === 'stat_emergency' || /urgent|worsening|fever|spo2|bp/i.test(m.content || '')
  ).length;
  const lastMsg = recent[recent.length - 1];
  const condNote =
    userConditions && userConditions.length > 0
      ? ` Relevant to your profile (${userConditions.slice(0, 2).join(', ')}).`
      : '';
  return `${roomOrPeerName}: ${recent.length} recent message(s) from ${participants.join(', ') || 'members'}.${
    urgentCount > 0 ? ` ${urgentCount} clinical/vital update(s) flagged.` : ''
  } Latest from ${lastMsg?.senderName || 'Member'}: "${String(lastMsg?.content || '').slice(0, 95)}".${condNote}`;
}

export function formatConditionVitalsSnapshot(opts: {
  patientName?: string;
  conditions: string[];
  vitals: {
    heartRate: number;
    spo2: number;
    temperature: number;
    systolicBP: number;
    diastolicBP: number;
    respiratoryRate?: number;
  };
  sourceLabel: string;
}): string {
  const condLine = opts.conditions.length > 0 ? `Conditions: ${opts.conditions.join(', ')}\n` : '';
  const rrPart = opts.vitals.respiratoryRate ? ` | RR: ${Math.round(opts.vitals.respiratoryRate)}/min` : '';
  return `[SENSOR CHECK-IN · ${opts.sourceLabel}]\n${condLine}HR: ${Math.round(
    opts.vitals.heartRate
  )} bpm | SpO2: ${Math.round(opts.vitals.spo2)}% | Temp: ${Number(opts.vitals.temperature).toFixed(1)}°C | BP: ${Math.round(
    opts.vitals.systolicBP
  )}/${Math.round(opts.vitals.diastolicBP)} mmHg${rrPart}`;
}

export function formatChatDayDivider(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Today';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - msgDay) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}
