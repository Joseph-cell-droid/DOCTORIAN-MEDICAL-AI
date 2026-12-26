// Utility for strong password validation, zero-leak credential masking, and 2FA TOTP / Recovery keys

export interface PasswordStrengthResult {
  isStrong: boolean;
  score: number; // 0 - 100
  level: 'Weak' | 'Fair' | 'Strong' | 'Ultra-Secure';
  hasMinLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
  notCommonOrPersonal: boolean;
  missingRequirements: string[];
}

const COMMON_WEAK_PASSWORDS = new Set([
  'password1!', 'password123', 'password123!', 'p@ssword1', 'p@ssw0rd', 'p@ssw0rd1!',
  'admin123!', 'admin1234!', 'qwerty123!', 'qwerty1234!', 'welcome1!', 'welcome123!',
  'letmein1!', 'doctor123!', 'doctorian1!', 'doctorian123!', 'hospital123!',
  '12345678a!', 'abcdefgh1!', 'iloveyou1!', 'changeme1!', 'uganda123!'
]);

export const isValidEmailStrict = (email: string): boolean => {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean || clean.length > 120 || /\s/.test(clean)) return false;
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}$/.test(clean)) return false;
  const [local, domain] = clean.split('@');
  if (!local || !domain) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..') || domain.includes('..')) return false;
  return true;
};

export const isWeakSecurityPin = (pin: string): boolean => {
  const clean = String(pin || '').trim();
  if (!/^\d{6}$/.test(clean)) return true;
  if (/^(\d)\1{5}$/.test(clean)) return true; // 000000, 111111, etc.
  if (/^(\d{2})\1{2}$/.test(clean)) return true; // 121212, 454545, etc.
  if (/^(\d{3})\1$/.test(clean)) return true; // 123123, 456456, etc.
  const asc = '0123456789';
  const desc = '9876543210';
  if (asc.includes(clean) || desc.includes(clean)) return true;
  return false;
};

export const generateStrongPassword = (length = 14): string => {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*-_=+?';
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return pool[buf[0] % pool.length];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  };
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < Math.max(12, length)) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = typeof crypto !== 'undefined' && crypto.getRandomValues
      ? crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
      : Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
};

export const validatePasswordStrength = (
  password: string,
  context?: { email?: string; fullName?: string }
): PasswordStrengthResult => {
  if (!password) {
    return {
      isStrong: false,
      score: 0,
      level: 'Weak',
      hasMinLength: false,
      hasUppercase: false,
      hasLowercase: false,
      hasNumber: false,
      hasSpecialChar: false,
      notCommonOrPersonal: true,
      missingRequirements: [
        'At least 10 characters long',
        'At least one uppercase letter (A-Z)',
        'At least one lowercase letter (a-z)',
        'At least one number (0-9)',
        'At least one special character (!@#$%^&*)'
      ]
    };
  }

  const lowerPwd = password.toLowerCase();
  const hasMinLength = password.length >= 10 && password.length <= 128;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>_\-\+=/\\]/.test(password);
  const hasRepeats = /(.)\1{3,}/.test(password);
  const isCommon = COMMON_WEAK_PASSWORDS.has(lowerPwd);

  const emailLocal = String(context?.email || '').trim().toLowerCase().split('@')[0];
  const containsEmail = emailLocal.length >= 4 && lowerPwd.includes(emailLocal);
  const nameTokens = String(context?.fullName || '')
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 4);
  const containsName = nameTokens.some((token) => lowerPwd.includes(token));

  const notCommonOrPersonal = !isCommon && !hasRepeats && !containsEmail && !containsName;

  const missingRequirements: string[] = [];
  if (!hasMinLength) missingRequirements.push('At least 10 characters long');
  if (!hasUppercase) missingRequirements.push('At least one uppercase letter (A-Z)');
  if (!hasLowercase) missingRequirements.push('At least one lowercase letter (a-z)');
  if (!hasNumber) missingRequirements.push('At least one number (0-9)');
  if (!hasSpecialChar) missingRequirements.push('At least one special character (!@#$%^&*)');
  if (isCommon) missingRequirements.push('Avoid common easy-to-guess passwords');
  if (hasRepeats) missingRequirements.push('Avoid 4+ identical characters in a row');
  if (containsEmail || containsName) missingRequirements.push('Do not include your name or email');

  let score = 0;
  if (hasMinLength) score += 25;
  if (hasUppercase) score += 15;
  if (hasLowercase) score += 15;
  if (hasNumber) score += 15;
  if (hasSpecialChar) score += 15;
  if (notCommonOrPersonal) score += 15;

  let level: 'Weak' | 'Fair' | 'Strong' | 'Ultra-Secure' = 'Weak';
  if (score >= 95 && password.length >= 12) level = 'Ultra-Secure';
  else if (score >= 80) level = 'Strong';
  else if (score >= 45) level = 'Fair';

  const isStrong =
    hasMinLength &&
    hasUppercase &&
    hasLowercase &&
    hasNumber &&
    hasSpecialChar &&
    notCommonOrPersonal;

  return {
    isStrong,
    score,
    level,
    hasMinLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecialChar,
    notCommonOrPersonal,
    missingRequirements
  };
};

/**
 * Zero Password Leakage Masking
 * Always masks sensitive password strings so they are never displayed in raw plaintext.
 */
export const maskPassword = (password?: string): string => {
  if (!password) return '••••••••••••';
  return '••••••••••••';
};

/**
 * Generates a random Base32 TOTP secret string for authenticator apps
 */
export const generate2FASecret = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let secret = '';
  for (let i = 0; i < 16; i++) {
    secret += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return secret;
};

/**
 * Generates 8 single-use emergency backup recovery keys
 */
export const generateEmergencyRecoveryCodes = (): string[] => {
  const codes: string[] = [];
  for (let i = 0; i < 8; i++) {
    const part1 = Math.floor(1000 + Math.random() * 9000);
    const part2 = Math.floor(1000 + Math.random() * 9000);
    codes.push(`${part1}-${part2}`);
  }
  return codes;
};

/**
 * Generates a TOTP URL for QR Code Rendering
 */
export const getTotpQrUrl = (userEmail: string, secret: string): string => {
  const issuer = encodeURIComponent('Doctorian Medical AI');
  const account = encodeURIComponent(userEmail || 'user@doctorian.ai');
  return `otpauth://totp/${issuer}:${account}?secret=${secret}&issuer=${issuer}`;
};

const BLOCKED_DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'tempmail.com', 'temp-mail.org', '10minutemail.com', '10minutemail.net',
  'guerrillamail.com', 'guerrillamail.org', 'sharklasers.com', 'yopmail.com', 'yopmail.fr',
  'throwawaymail.com', 'trashmail.com', 'getnada.com', 'maildrop.cc', 'dispostable.com',
  'fakeinbox.com', 'mintemail.com', 'mytemp.email', 'mohmal.com', 'emailondeck.com',
  'burnermail.io', 'tempr.email', 'tempail.com', 'tmpmail.org', 'tmpmail.net',
  'discard.email', 'spambox.us', 'spamgourmet.com', 'mailnesia.com', 'anonbox.net',
  'example.com', 'example.org', 'example.net', 'test.com', 'fake.com'
]);

export const isDisposableEmail = (email: string): boolean => {
  const clean = String(email || '').trim().toLowerCase();
  if (!isValidEmailStrict(clean)) return true;
  const domain = clean.split('@')[1];
  return Boolean(!domain || BLOCKED_DISPOSABLE_DOMAINS.has(domain));
};

export const isValidClinicianLicense = (licenseNumber: string): boolean => {
  const clean = String(licenseNumber || '').trim();
  return /^(UMDPC|UNMC|AHPC|PSU|HADM|MD|RN|CO|DR|LAB|PH)[-_A-Za-z0-9]{3,24}$/i.test(clean);
};

import { sha256ClientHex } from './humanVerification';

export async function solveRegistrationPow(challengeId: string, salt: string, difficulty = 3): Promise<string> {
  const targetPrefix = '0'.repeat(Math.max(1, difficulty));
  for (let nonce = 0; nonce < 250000; nonce++) {
    const hash = await sha256ClientHex(`${challengeId}:${salt}:${nonce}`);
    if (hash.startsWith(targetPrefix)) {
      return String(nonce);
    }
  }
  throw new Error('Could not complete Proof-of-Work security computation.');
}

