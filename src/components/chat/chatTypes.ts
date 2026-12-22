export interface ChatFileAttachment {
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  isImage: boolean;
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
  '👍', '❤️', '🙏', '✅', '🩺', '💊', '🚑', '🏥',
  '📋', '⚠️', '😊', '🤝', '👏', '🔥', '📌', '🎉'
];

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
    throw new Error('Document must be 450 KB or smaller for reliable mesh & offline sync.');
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
    isImage: false
  };
}
