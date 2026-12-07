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

export function computeSmartReplyChips(lastMessageContent?: string, isRoom?: boolean): string[] {
  const text = String(lastMessageContent || '').toLowerCase();
  if (/emergency|urgent|stat|critical|chest|bleed|shock|worsening|alarm/.test(text)) {
    return ['Responding STAT 🚨', 'Vitals & triage started 🩺', 'Dispatching ambulance 🚑', 'Share patient DRI-UG ID'];
  }
  if (/vitals|spo2|bp|heart rate|temp|fever/.test(text)) {
    return ['Vitals reviewed ✅', 'Repeat reading in 15m', 'Ordering labs 🧪', 'Stable — continue plan'];
  }
  if (/prescription|rx|dose|med|tablet|pharmacy/.test(text)) {
    return ['Prescription verified ✅', 'Ready for dispensing 💊', 'Check allergy profile', 'Thank you'];
  }
  if (/poll/.test(text)) {
    return ['Vote submitted ✅', 'Agreed 👍', 'Needs clinical review'];
  }
  if (isRoom) {
    return ['Received & acknowledged 👍', 'Shift update noted ✅', 'Sharing vitals now 🩺', 'On my way'];
  }
  return ['Received 👍', 'On my way', 'Please share details', 'Thank you ✅'];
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
