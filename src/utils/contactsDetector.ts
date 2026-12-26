/**
 * Device, Google, vCard, and CSV Contacts Sync Utility
 *
 * Supports:
 * 1. Native Capacitor Contacts plugin auto-sync on Android/iOS builds (when installed & granted)
 * 2. Web Contact Picker API (Android Chrome / supported mobile browsers)
 * 3. vCard (.vcf) and CSV (.csv) import fallback for desktop & iOS browsers
 * 4. Google / Gmail Contacts via Google People API (connections + otherContacts)
 * 5. Per-account auto-sync preference & last-sync metadata
 */

export type ContactSource = 'device' | 'google' | 'vcard' | 'csv' | 'manual';

export interface DetectedContact {
  id: string;
  name: string;
  emails: string[];
  phones: string[];
  source: ContactSource;
  photoUrl?: string;
}

export interface MatchedRegisteredContact {
  id: string;
  userId: string;
  displayName: string;
  contactName?: string;
  contactLabel?: string;
  matchedVia: 'email' | 'phone';
  matchedValue: string;
  source?: ContactSource | string;
  photoURL?: string | null;
  role: string;
  specialty?: string;
  address?: string | null;
  interests?: string[];
  isOnline?: boolean;
  connectionId?: string | null;
  connectionStatus?: string;
  isConnected?: boolean;
  initiatedByMe?: boolean;
}

export interface UnmatchedContactItem {
  id?: string;
  name: string;
  phones: string[];
  emails: string[];
  source?: ContactSource | string;
  updatedAt?: string;
}

export function isDeviceContactPickerSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const contactsApi = (navigator as any).contacts;
  return Boolean(contactsApi && typeof contactsApi.select === 'function');
}

export function isNativeContactsBridgeAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as any).Capacitor;
  return Boolean(cap?.Plugins?.Contacts && typeof cap.Plugins.Contacts.getContacts === 'function');
}

/**
 * On native Android/iOS builds (when Capacitor Contacts plugin is present & permission already granted
 * or granted on prompt), automatically reads device contacts for the logged-in account.
 */
export async function tryAutoSyncNativeDeviceContacts(requestPermissionIfNeeded = false): Promise<DetectedContact[] | null> {
  if (!isNativeContactsBridgeAvailable()) return null;
  const ContactsPlugin = (window as any).Capacitor.Plugins.Contacts;
  try {
    if (typeof ContactsPlugin.checkPermissions === 'function') {
      let perm = await ContactsPlugin.checkPermissions();
      if (perm?.contacts !== 'granted') {
        if (!requestPermissionIfNeeded || typeof ContactsPlugin.requestPermissions !== 'function') {
          return null;
        }
        perm = await ContactsPlugin.requestPermissions();
        if (perm?.contacts !== 'granted') return null;
      }
    }
    const result = await ContactsPlugin.getContacts({
      projection: { name: true, phones: true, emails: true }
    });
    const list = Array.isArray(result?.contacts) ? result.contacts : [];
    return list
      .map((item: any, idx: number): DetectedContact | null => {
        const displayName = String(
          item?.name?.display ||
            [item?.name?.given, item?.name?.family].filter(Boolean).join(' ') ||
            item?.emails?.[0]?.address ||
            item?.phones?.[0]?.number ||
            ''
        ).trim();
        const emails = Array.isArray(item?.emails)
          ? Array.from(new Set(item.emails.map((e: any) => String(e?.address || e || '').trim().toLowerCase()).filter(Boolean)))
          : [];
        const phones = Array.isArray(item?.phones)
          ? Array.from(new Set(item.phones.map((p: any) => String(p?.number || p || '').trim()).filter(Boolean)))
          : [];
        if (emails.length === 0 && phones.length === 0) return null;
        const emailList = emails as string[];
        const phoneList = phones as string[];
        return {
          id: `nat_${idx}_${displayName.slice(0, 12)}`,
          name: displayName || emailList[0] || phoneList[0] || 'Device Contact',
          emails: emailList,
          phones: phoneList,
          source: 'device'
        };
      })
      .filter((x: DetectedContact | null): x is DetectedContact => Boolean(x));
  } catch {
    return null;
  }
}

export async function pickDeviceContacts(): Promise<DetectedContact[]> {
  if (isNativeContactsBridgeAvailable()) {
    const native = await tryAutoSyncNativeDeviceContacts(true);
    if (native) return native;
  }
  if (!isDeviceContactPickerSupported()) {
    throw new Error(
      'Direct phonebook picker is available on supported mobile browsers. Import a .VCF/.CSV file or sync Google Contacts instead.'
    );
  }
  const contactsApi = (navigator as any).contacts;
  const propsToSelect = ['name', 'email', 'tel'];
  try {
    const supported =
      typeof contactsApi.getProperties === 'function' ? await contactsApi.getProperties() : propsToSelect;
    const requested = propsToSelect.filter((p) => !Array.isArray(supported) || supported.includes(p));
    const selected = await contactsApi.select(requested.length > 0 ? requested : ['name', 'tel'], { multiple: true });
    if (!Array.isArray(selected)) return [];

    return selected
      .map((item: any, idx: number): DetectedContact | null => {
        const names = Array.isArray(item?.name) ? item.name : item?.name ? [String(item.name)] : [];
        const emails = Array.isArray(item?.email)
          ? item.email.map((e: any) => String(e || '').trim().toLowerCase()).filter(Boolean)
          : [];
        const phones = Array.isArray(item?.tel)
          ? item.tel.map((t: any) => String(t || '').trim()).filter(Boolean)
          : [];
        const displayName = String(names[0] || emails[0] || phones[0] || '').trim();
        if (!displayName && emails.length === 0 && phones.length === 0) return null;
        return {
          id: `dev_${idx}_${displayName.slice(0, 12)}`,
          name: displayName || 'Phone Contact',
          emails: Array.from(new Set(emails)),
          phones: Array.from(new Set(phones)),
          source: 'device'
        };
      })
      .filter((x: DetectedContact | null): x is DetectedContact => Boolean(x));
  } catch (err: any) {
    if (err?.name === 'AbortError') return [];
    throw new Error(err?.message || 'Unable to read device contacts.');
  }
}

export function parseVcardContacts(vcfText: string): DetectedContact[] {
  const unfolded = String(vcfText || '').replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const cards = unfolded.split(/BEGIN:VCARD/i).slice(1);
  const parsed: DetectedContact[] = [];

  cards.forEach((rawCard, idx) => {
    const endIdx = rawCard.search(/END:VCARD/i);
    const body = endIdx >= 0 ? rawCard.slice(0, endIdx) : rawCard;
    const lines = body.split(/\r?\n/);

    let name = '';
    const emails: string[] = [];
    const phones: string[] = [];

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx <= 0) continue;
      const key = line.slice(0, colonIdx).toUpperCase();
      const val = line.slice(colonIdx + 1).trim();
      if (!val) continue;

      if (key === 'FN' || key.startsWith('FN;')) {
        name = val;
      } else if (!name && (key === 'N' || key.startsWith('N;'))) {
        const parts = val
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean);
        if (parts.length > 0) name = parts.reverse().join(' ').trim();
      } else if (key === 'EMAIL' || key.startsWith('EMAIL;')) {
        emails.push(val.toLowerCase());
      } else if (key === 'TEL' || key.startsWith('TEL;')) {
        phones.push(val);
      }
    }

    const dedupEmails = Array.from(new Set(emails));
    const dedupPhones = Array.from(new Set(phones));
    if (name || dedupEmails.length > 0 || dedupPhones.length > 0) {
      parsed.push({
        id: `vcf_${idx}_${(name || dedupEmails[0] || dedupPhones[0] || 'c').slice(0, 14)}`,
        name: name || dedupEmails[0] || dedupPhones[0] || 'Contact',
        emails: dedupEmails,
        phones: dedupPhones,
        source: 'vcard'
      });
    }
  });

  return parsed;
}

function splitCsvRow(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

export function parseCsvContacts(csvText: string): DetectedContact[] {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = splitCsvRow(lines[0]).map((h) => h.toLowerCase());
  const nameIdx = headers.findIndex((h) => h === 'name' || h === 'full name' || h === 'display name' || h.includes('first name'));
  const lastNameIdx = headers.findIndex((h) => h === 'last name' || h.includes('family name'));
  const emailCols = headers
    .map((h, i) => (h.includes('email') || h.includes('e-mail') ? i : -1))
    .filter((i) => i >= 0);
  const phoneCols = headers
    .map((h, i) => (h.includes('phone') || h.includes('tel') || h.includes('mobile') ? i : -1))
    .filter((i) => i >= 0);

  const parsed: DetectedContact[] = [];
  lines.slice(1, 1001).forEach((row, idx) => {
    const cols = splitCsvRow(row);
    const first = nameIdx >= 0 ? cols[nameIdx] || '' : '';
    const last = lastNameIdx >= 0 ? cols[lastNameIdx] || '' : '';
    const combinedName = [first, last].filter(Boolean).join(' ').trim();

    const emails = Array.from(
      new Set(
        emailCols
          .flatMap((ci) => String(cols[ci] || '').split(/[;,]/))
          .map((e) => e.trim().toLowerCase())
          .filter((e) => e.includes('@'))
      )
    );
    const phones = Array.from(
      new Set(
        phoneCols
          .flatMap((ci) => String(cols[ci] || '').split(/[;,]/))
          .map((p) => p.trim())
          .filter((p) => p.replace(/\D/g, '').length >= 7)
      )
    );

    if (emails.length === 0 && phones.length === 0) return;
    parsed.push({
      id: `csv_${idx}_${(combinedName || emails[0] || phones[0]).slice(0, 12)}`,
      name: combinedName || emails[0] || phones[0] || 'Contact',
      emails,
      phones,
      source: 'csv'
    });
  });

  return parsed;
}

function mapGooglePersonToContact(person: any, idx: number, prefix: string): DetectedContact | null {
  const displayName = String(
    person?.names?.[0]?.displayName ||
      person?.emailAddresses?.[0]?.value ||
      person?.phoneNumbers?.[0]?.value ||
      ''
  ).trim();
  const emails: string[] = Array.isArray(person?.emailAddresses)
    ? Array.from(new Set(person.emailAddresses.map((e: any) => String(e?.value || '').trim().toLowerCase()).filter(Boolean)))
    : [];
  const phones: string[] = Array.isArray(person?.phoneNumbers)
    ? Array.from(
        new Set(
          person.phoneNumbers
            .map((p: any) => String(p?.canonicalForm || p?.value || '').trim())
            .filter(Boolean)
        )
      )
    : [];
  const photoUrl = person?.photos?.[0]?.url ? String(person.photos[0].url) : undefined;
  if (!displayName && emails.length === 0 && phones.length === 0) return null;
  return {
    id: `${prefix}_${String(person?.resourceName || idx)}`,
    name: displayName || emails[0] || phones[0] || 'Google Contact',
    emails,
    phones,
    photoUrl,
    source: 'google'
  };
}

export async function fetchGoogleContactsWithToken(accessToken: string): Promise<DetectedContact[]> {
  if (!accessToken) {
    throw new Error('Connect Google Contacts first.');
  }

  const headers = { Authorization: `Bearer ${accessToken}` };
  const [connRes, otherRes] = await Promise.all([
    fetch(
      'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers,photos&pageSize=200&sortOrder=FIRST_NAME_ASCENDING',
      { headers }
    ),
    fetch(
      'https://people.googleapis.com/v1/otherContacts?readMask=names,emailAddresses,phoneNumbers,photos&pageSize=200',
      { headers }
    ).catch(() => null)
  ]);

  if (!connRes.ok) {
    const errPayload = await connRes.json().catch(() => ({}));
    const msg = errPayload?.error?.message || `Google Contacts access error (${connRes.status})`;
    throw new Error(
      connRes.status === 401 || connRes.status === 403
        ? 'Google Contacts permission expired or was declined. Click "Google Contacts" to grant access.'
        : msg
    );
  }

  const connJson = await connRes.json().catch(() => ({}));
  const otherJson = otherRes && otherRes.ok ? await otherRes.json().catch(() => ({})) : { otherContacts: [] };

  const listA = Array.isArray(connJson?.connections)
    ? connJson.connections
        .map((p: any, idx: number) => mapGooglePersonToContact(p, idx, 'gconn'))
        .filter((x: DetectedContact | null): x is DetectedContact => Boolean(x))
    : [];

  const listB = Array.isArray(otherJson?.otherContacts)
    ? otherJson.otherContacts
        .map((p: any, idx: number) => mapGooglePersonToContact(p, idx, 'gother'))
        .filter((x: DetectedContact | null): x is DetectedContact => Boolean(x))
    : [];

  const merged = new Map<string, DetectedContact>();
  for (const item of [...listA, ...listB]) {
    const key = item.emails[0] || item.phones[0] || item.id;
    if (!merged.has(key)) {
      merged.set(key, item);
    }
  }
  return Array.from(merged.values());
}

const AUTO_SYNC_PREF_PREFIX = 'doctorian_contacts_autosync_';
const SYNC_BANNER_DISMISSED_PREFIX = 'doctorian_contacts_banner_dismissed_';

export function getContactAutoSyncPreference(userId: string): boolean {
  if (!userId || typeof localStorage === 'undefined') return true;
  const val = localStorage.getItem(`${AUTO_SYNC_PREF_PREFIX}${userId}`);
  return val !== 'false';
}

export function setContactAutoSyncPreference(userId: string, enabled: boolean): void {
  if (!userId || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${AUTO_SYNC_PREF_PREFIX}${userId}`, enabled ? 'true' : 'false');
  } catch {}
}

export function isContactSyncBannerDismissed(userId: string): boolean {
  if (!userId || typeof sessionStorage === 'undefined') return false;
  return sessionStorage.getItem(`${SYNC_BANNER_DISMISSED_PREFIX}${userId}`) === 'true';
}

export function dismissContactSyncBanner(userId: string): void {
  if (!userId || typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(`${SYNC_BANNER_DISMISSED_PREFIX}${userId}`, 'true');
  } catch {}
}

export function buildContactInviteMessage(contactName?: string, senderName?: string): string {
  const greeting = contactName ? `Hi ${contactName}, ` : 'Hi, ';
  const from = senderName ? `${senderName} invited you to` : 'Join me on';
  const url = typeof window !== 'undefined' ? window.location.origin : '';
  return `${greeting}${from} Doctorian Care Messenger for secure clinical chat, voice notes, and calls.${url ? ` ${url}` : ''}`;
}

export function buildContactSmsInviteHref(phone: string, contactName?: string, senderName?: string): string {
  const cleanPhone = String(phone || '').replace(/[^\d+]/g, '');
  const body = encodeURIComponent(buildContactInviteMessage(contactName, senderName));
  return `sms:${cleanPhone}?body=${body}`;
}

export function formatRelativeSyncTime(isoString?: string | null): string {
  if (!isoString) return 'Not synced yet';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
