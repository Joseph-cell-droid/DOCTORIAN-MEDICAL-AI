import crypto from 'crypto';

// Derive 32-byte AES-256 key from server-side environment secret with secure runtime fallback
const RAW_KEY_SOURCE = (process.env.ENCRYPTION_KEY || '').trim();
const FALLBACK_KEY_BYTES = crypto.randomBytes(32);

function getAesKey(): Buffer {
  if (!RAW_KEY_SOURCE || RAW_KEY_SOURCE.length < 8) {
    // Keep in-memory fallback consistent within a single process when env var is omitted in dev
    return crypto.createHash('sha256').update(FALLBACK_KEY_BYTES).digest();
  }
  return crypto.createHash('sha256').update(RAW_KEY_SOURCE).digest();
}

const AES_KEY = getAesKey();

export function encryptSensitiveField(plaintext?: string | null): string | null {
  if (!plaintext) return null;
  const clean = String(plaintext);
  if (clean.startsWith('aes256gcm:')) return clean;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', AES_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `aes256gcm:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSensitiveField(ciphertext?: string | null): string | null {
  if (!ciphertext) return null;
  if (!ciphertext.startsWith('aes256gcm:')) return ciphertext;
  try {
    const parts = ciphertext.split(':');
    if (parts.length !== 4) return null;
    const [, ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', AES_KEY, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return dec.toString('utf8');
  } catch {
    return null;
  }
}

export function hashBlindIndex(value?: string | null, domain = 'nin'): string | null {
  if (!value) return null;
  const normalized = String(value).trim().toUpperCase().replace(/\s+/g, '');
  if (!normalized) return null;
  return crypto.createHmac('sha256', AES_KEY).update(`${domain}:${normalized}`).digest('hex');
}

export function maskNationalId(nin?: string | null): string | null {
  if (!nin) return null;
  const plain = decryptSensitiveField(nin) || nin;
  if (plain.length <= 4) return '****';
  return `${plain.slice(0, 3)}******${plain.slice(-3)}`;
}

export function sha256Hex(payload: string | Buffer): string {
  return crypto.createHash('sha256').update(payload).digest('hex');
}
