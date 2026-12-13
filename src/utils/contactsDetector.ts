/**
 * Device & Google Contacts Detection Utility
 *
 * Supports:
 * 1. Device Contacts via Web Contact Picker API (Android Chrome / supported mobile browsers)
 * 2. Device Contacts .VCF (vCard) file import fallback for all desktop & iOS browsers
 * 3. Google / Gmail Contacts via Google People API (connections + otherContacts)
 */

export interface DetectedContact {
  id: string;
  name: string;
  emails: string[];
  phones: string[];
  source: 'device' | 'google' | 'vcard';
  photoUrl?: string;
}

export interface MatchedRegisteredContact {
  id: string;
  displayName: string;
  contactLabel: string;
  matchedVia: 'email' | 'phone';
  photoURL?: string;
  role: string;
  specialty?: string;
  address?: string;
  interests?: string[];
  isOnline?: boolean;
  connectionId?: string | null;
  connectionStatus: string;
  isConnected?: boolean;
  initiatedByMe?: boolean;
}

export function isDeviceContactPickerSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const contactsApi = (navigator as any).contacts;
  return Boolean(contactsApi && typeof contactsApi.select === 'function');
}

export async function pickDeviceContacts(): Promise<DetectedContact[]> {
  if (!isDeviceContactPickerSupported()) {
    throw new Error(
      'Direct phonebook picker is not supported in this browser. Import a .VCF contacts file or connect Gmail Contacts instead.'
    );
  }
  const contactsApi = (navigator as any).contacts;
  const propsToSelect = ['name', 'email', 'tel'];
  try {
    const supported = typeof contactsApi.getProperties === 'function'
      ? await contactsApi.getProperties()
      : propsToSelect;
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
        const parts = val.split(';').map((s) => s.trim()).filter(Boolean);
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
        ? 'Google Contacts permission expired or was declined. Click "Sign in with Google" to grant access.'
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
