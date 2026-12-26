export interface ChatFileAttachment {
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  isImage: boolean;
  isAudio?: boolean;
  durationSec?: number;
}

export type SidebarFilterMode = 'all' | 'unread' | 'groups' | 'contacts' | 'nearby';

export type OverlaySheet = 'none' | 'contacts' | 'targeted_broadcast';

export type InspectorTab = 'overview' | 'media' | 'network';

export const COMMON_HEALTH_INTERESTS = [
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

export const COMPOSER_EMOJIS = [
  '😊', '😂', '❤️', '👍', '🙏', '🔥', '🎉', '👏',
  '🤝', '😍', '😢', '😮', '🤔', '✅', '📌', '💬',
  '🩺', '💊', '🏥', '🚑', '📋', '⚠️', '🌟', '☕'
];

// Subtle inline SVG doodle texture inspired by classic chat wallpaper (no external network request)
export const WHATSAPP_WALLPAPER_SVG_URI = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke='%23008069' stroke-width='1.2' stroke-opacity='0.14'%3E%3Ccircle cx='22' cy='22' r='7'/%3E%3Cpath d='M65 16h14a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H70l-5 4v-4a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4Z'/%3E%3Cpath d='M18 68l5-5 5 5-5 5-5-5Z'/%3E%3Cpath d='M86 72c0-4.5 6-8 9-4 3-4 9-.5 9 4 0 5.5-9 10-9 10s-9-4.5-9-10Z'/%3E%3Cpath d='M48 92c3-4 9-4 12 0'/%3E%3Ccircle cx='46' cy='50' r='3'/%3E%3Ccircle cx='102' cy='32' r='4'/%3E%3C/g%3E%3C/svg%3E")`;

export function formatWhatsAppListTime(isoString?: string): string {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  const isSameDay =
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate();
  if (isSameDay) {
    return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    dt.getFullYear() === yesterday.getFullYear() &&
    dt.getMonth() === yesterday.getMonth() &&
    dt.getDate() === yesterday.getDate()
  ) {
    return 'Yesterday';
  }
  return dt.toLocaleDateString([], { day: '2-digit', month: '2-digit', year: '2-digit' });
}

const DRAFTS_KEY = 'doctorian_comm_drafts_v1';
const MUTED_THREADS_KEY = 'doctorian_comm_muted_threads_v1';
const HIDDEN_MSGS_KEY = 'doctorian_comm_hidden_msgs_v1';

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorageJson<T>(key: string, value: T): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function loadAllChatDrafts(): Record<string, string> {
  return readStorageJson<Record<string, string>>(DRAFTS_KEY, {});
}

export function saveChatDraft(threadKey: string, text: string): Record<string, string> {
  const all = loadAllChatDrafts();
  if (!threadKey) return all;
  if (!text.trim()) {
    delete all[threadKey];
  } else {
    all[threadKey] = text;
  }
  const next = { ...all };
  writeStorageJson(DRAFTS_KEY, next);
  return next;
}

export function loadMutedThreadIds(): string[] {
  return readStorageJson<string[]>(MUTED_THREADS_KEY, []);
}

export function toggleMutedThreadId(targetId: string): string[] {
  const curr = new Set(loadMutedThreadIds());
  if (curr.has(targetId)) curr.delete(targetId);
  else curr.add(targetId);
  const next = Array.from(curr);
  writeStorageJson(MUTED_THREADS_KEY, next);
  return next;
}

export function loadHiddenMessageIds(): string[] {
  return readStorageJson<string[]>(HIDDEN_MSGS_KEY, []);
}

export function hideMessageLocally(messageId: string): string[] {
  const curr = new Set(loadHiddenMessageIds());
  curr.add(messageId);
  const next = Array.from(curr).slice(-500);
  writeStorageJson(HIDDEN_MSGS_KEY, next);
  return next;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function prepareChatFileAttachment(file: File): Promise<ChatFileAttachment> {
  const isImage = file.type.startsWith('image/');
  const isAudio = file.type.startsWith('audio/');
  if (isImage) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        const img = new Image();
        img.onerror = () => resolve(rawUrl);
        img.onload = () => {
          const maxDim = 960;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          resolve(compressed.length < rawUrl.length ? compressed : rawUrl);
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
    return {
      name: file.name,
      mimeType: file.type || 'image/jpeg',
      size: file.size,
      dataUrl,
      isImage: true
    };
  }

  if (file.size > 450 * 1024) {
    throw new Error('File must be 450 KB or smaller for reliable mesh & offline sync.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });

  return {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    dataUrl,
    isImage: false,
    isAudio
  };
}
