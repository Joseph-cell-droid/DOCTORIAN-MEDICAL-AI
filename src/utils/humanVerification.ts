export type HumanChallengeFormat = 'math' | 'visual_code' | 'icon_tap' | 'slider';

export interface HumanChallengePayload {
  challengeId: string;
  format: HumanChallengeFormat;
  salt: string;
  difficulty: number;
  puzzleQuestion: string;
  visualSvgDataUrl?: string;
  iconOptions?: Array<{ id: string; label: string }>;
  expectedAnswerHash?: string;
  issuedAt: number;
  expiresAt: number;
  mode: 'server' | 'offline_local';
  signature?: string;
}

const OFFLINE_PENDING_SIGNUP_KEY = 'doctorian_offline_pending_signups_v1';

const ICON_CHALLENGE_POOL = [
  { id: 'heart', label: 'Heart Pulse' },
  { id: 'stethoscope', label: 'Stethoscope' },
  { id: 'pill', label: 'Medication Capsule' },
  { id: 'shield', label: 'Medical Shield' }
];

function randomHex(bytesLen = 8): string {
  const bytes = new Uint8Array(bytesLen);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytesLen; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randInt(min: number, maxExclusive: number): number {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return min + (arr[0] % (maxExclusive - min));
  }
  return min + Math.floor(Math.random() * (maxExclusive - min));
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function pureJsSha256Hex(bytes: Uint8Array): string {
  const len = bytes.length;
  const bitLen = len * 8;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);
  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((w) => w.toString(16).padStart(8, '0'))
    .join('');
}

export async function sha256ClientHex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const subtle = typeof globalThis !== 'undefined' ? globalThis.crypto?.subtle : undefined;
  if (subtle) {
    const hashBuffer = await subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return pureJsSha256Hex(bytes);
}

export function buildVisualCaptchaSvgDataUrl(code: string): string {
  const chars = code.split('');
  const colors = ['#0b3b75', '#0d9488', '#1d4ed8', '#0f766e', '#1e293b'];
  const charElements = chars
    .map((ch, idx) => {
      const x = 22 + idx * 31;
      const y = 33 + randInt(-5, 6);
      const rot = randInt(-18, 19);
      const col = colors[(idx + randInt(0, colors.length)) % colors.length];
      return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="23" font-weight="900" fill="${col}">${ch}</text>`;
    })
    .join('');

  const noiseLines = Array.from({ length: 4 })
    .map(() => {
      const x1 = randInt(4, 30);
      const y1 = randInt(6, 46);
      const x2 = randInt(150, 182);
      const y2 = randInt(6, 46);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#64748b" stroke-width="1.2" stroke-opacity="0.38" />`;
    })
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="186" height="52" viewBox="0 0 186 52">
    <rect width="186" height="52" rx="10" fill="#f8fafc"/>
    <path d="M6 ${randInt(14, 36)} Q 93 ${randInt(4, 48)} 180 ${randInt(14, 36)}" fill="none" stroke="#0d9488" stroke-width="1.4" stroke-opacity="0.35"/>
    ${noiseLines}
    ${charElements}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function generateOfflineHumanChallenge(
  format: HumanChallengeFormat = 'math'
): Promise<HumanChallengePayload> {
  const issuedAt = Date.now();
  const expiresAt = issuedAt + 15 * 60 * 1000;
  const challengeId = `off_${issuedAt}_${randomHex(8)}`;
  const salt = randomHex(12);
  const difficulty = 3;

  let puzzleQuestion = '';
  let normalizedAnswer = '';
  let visualSvgDataUrl: string | undefined;
  let iconOptions: Array<{ id: string; label: string }> | undefined;

  if (format === 'visual_code') {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += alphabet.charAt(randInt(0, alphabet.length));
    }
    puzzleQuestion = 'Enter the 5 security characters shown in the shield image';
    normalizedAnswer = code;
    visualSvgDataUrl = buildVisualCaptchaSvgDataUrl(code);
  } else if (format === 'icon_tap') {
    const shuffled = [...ICON_CHALLENGE_POOL].sort(() => randInt(0, 3) - 1);
    const target = shuffled[randInt(0, shuffled.length)];
    puzzleQuestion = `Tap the ${target.label} icon to confirm you are human`;
    normalizedAnswer = target.id.toUpperCase();
    iconOptions = shuffled;
  } else if (format === 'slider') {
    puzzleQuestion = 'Slide the verification bar to 100% (Human Check)';
    normalizedAnswer = 'SLIDER_VERIFIED_100';
  } else {
    const mode = randInt(0, 3);
    const a = 4 + randInt(1, 14);
    const b = 2 + randInt(1, 10);
    if (mode === 0) {
      puzzleQuestion = `${a} + ${b} = ?`;
      normalizedAnswer = String(a + b);
    } else if (mode === 1) {
      const hi = Math.max(a + 4, b + 5);
      const lo = Math.min(a, b);
      puzzleQuestion = `${hi} - ${lo} = ?`;
      normalizedAnswer = String(hi - lo);
    } else {
      const m1 = 2 + randInt(1, 8);
      const m2 = 2 + randInt(1, 9);
      puzzleQuestion = `${m1} × ${m2} = ?`;
      normalizedAnswer = String(m1 * m2);
    }
  }

  const expectedAnswerHash = await sha256ClientHex(`${challengeId}:${salt}:${normalizedAnswer}`);

  return {
    challengeId,
    format,
    salt,
    difficulty,
    puzzleQuestion,
    visualSvgDataUrl,
    iconOptions,
    expectedAnswerHash,
    issuedAt,
    expiresAt,
    mode: 'offline_local'
  };
}

export async function verifyHumanChallengeAnswerLocally(
  challenge: HumanChallengePayload | null,
  rawAnswer: string
): Promise<{ ok: boolean; normalizedAnswer: string; proofHash?: string }> {
  if (!challenge) return { ok: false, normalizedAnswer: '' };
  const cleaned = String(rawAnswer || '').trim().toUpperCase();
  if (!cleaned) return { ok: false, normalizedAnswer: '' };

  if (challenge.mode === 'offline_local' && challenge.expectedAnswerHash) {
    const computed = await sha256ClientHex(`${challenge.challengeId}:${challenge.salt}:${cleaned}`);
    if (computed !== challenge.expectedAnswerHash) {
      return { ok: false, normalizedAnswer: cleaned };
    }
    return { ok: true, normalizedAnswer: cleaned, proofHash: computed };
  }

  // Server-issued arithmetic validation preview when online
  if (challenge.format === 'math') {
    const match = challenge.puzzleQuestion.match(/^(\d+)\s*([+\-×*])\s*(\d+)/);
    if (match) {
      const a = Number(match[1]);
      const op = match[2];
      const b = Number(match[3]);
      const expected = op === '+' ? a + b : op === '-' ? a - b : a * b;
      const ok = Number(cleaned) === expected;
      return { ok, normalizedAnswer: String(expected) };
    }
  }

  return { ok: cleaned.length > 0, normalizedAnswer: cleaned };
}

export interface OfflinePendingSignup {
  id: string;
  email: string;
  displayName: string;
  role: string;
  phone: string;
  createdAt: string;
  humanChallengeFormat: HumanChallengeFormat;
  humanVerifiedOffline: boolean;
  payload: Record<string, any>;
}

export function getOfflinePendingSignups(): OfflinePendingSignup[] {
  try {
    const raw = localStorage.getItem(OFFLINE_PENDING_SIGNUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflinePendingSignup(entry: OfflinePendingSignup): OfflinePendingSignup[] {
  const existing = getOfflinePendingSignups().filter((x) => x.email.toLowerCase() !== entry.email.toLowerCase());
  const next = [entry, ...existing].slice(0, 10);
  try {
    localStorage.setItem(OFFLINE_PENDING_SIGNUP_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function removeOfflinePendingSignup(id: string): OfflinePendingSignup[] {
  const next = getOfflinePendingSignups().filter((x) => x.id !== id);
  try {
    localStorage.setItem(OFFLINE_PENDING_SIGNUP_KEY, JSON.stringify(next));
  } catch {}
  return next;
}
