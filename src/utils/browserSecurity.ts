// Real URL security analysis, phishing heuristics, and tracker stripping for Doctorian Browser.
// Pure client-side logic — safe to run on every URL before navigation or display.

export type SecurityRiskLevel = 'safe' | 'caution' | 'warning' | 'blocked';

export interface UrlSecurityReport {
  originalUrl: string;
  cleanedUrl: string;
  hostname: string;
  protocol: string;
  isHttps: boolean;
  riskLevel: SecurityRiskLevel;
  score: number; // 0 (safest) to 100 (highest risk)
  reasons: string[];
  strippedTrackers: string[];
  isKnownTrackerDomain: boolean;
  isTrustedAuthority: boolean;
}

export interface BrowserShieldStats {
  trackersBlocked: number;
  paramsStripped: number;
  warningsIssued: number;
  pagesScanned: number;
  lastUpdated: string;
}

const SHIELD_STATS_KEY = 'doctorian_browser_shield_stats_v1';

export const TRUSTED_AUTHORITY_DOMAINS = [
  'who.int',
  'health.go.ug',
  'pubmed.ncbi.nlm.nih.gov',
  'ncbi.nlm.nih.gov',
  'europepmc.org',
  'crossref.org',
  'doi.org',
  'cochranelibrary.com',
  'thelancet.com',
  'nejm.org',
  'bmj.com',
  'cdc.gov',
  'nice.org.uk',
  'nature.com',
  'jamanetwork.com',
  'wikipedia.org',
  'wikimedia.org',
  'github.com',
];

const KNOWN_TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'utm_name',
  'fbclid',
  'gclid',
  'gclsrc',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'mkt_tok',
  'yclid',
  'oly_anon_id',
  'oly_enc_id',
  '_hsenc',
  '_hsmi',
  'hsctatracking',
  'vero_conv',
  'vero_id',
  'ref_src',
  'ref_url',
  'si',
  'spm',
]);

const KNOWN_TRACKER_DOMAINS = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'google-analytics.com',
  'googletagmanager.com',
  'facebook.net',
  'connect.facebook.net',
  'pixel.facebook.com',
  'analytics.tiktok.com',
  'ads.linkedin.com',
  'scorecardresearch.com',
  'taboola.com',
  'outbrain.com',
  'criteo.com',
  'quantserve.com',
  'hotjar.com',
  'mixpanel.com',
  'adnxs.com',
  'rubiconproject.com',
  'pubmatic.com',
];

const SUSPICIOUS_TLDS = new Set([
  'zip',
  'mov',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'top',
  'xyz',
  'click',
  'link',
  'rest',
  'surf',
  'work',
  'support',
  'verify',
]);

const PROTECTED_BRAND_ROOTS = [
  'google',
  'microsoft',
  'apple',
  'paypal',
  'amazon',
  'github',
  'gmail',
  'outlook',
  'facebook',
  'whatsapp',
  'who',
  'pubmed',
  'bank',
  'login',
  'signin',
];

function isIpv4Literal(host: string): boolean {
  return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);
}

function isIpv6Literal(host: string): boolean {
  return host.startsWith('[') && host.endsWith(']') && host.includes(':');
}

function matchesDomainList(hostname: string, list: string[]): boolean {
  const lower = hostname.toLowerCase().replace(/^www\./, '');
  return list.some((d) => lower === d || lower.endsWith(`.${d}`));
}

export function stripTrackingParameters(rawUrl: string): {
  cleanedUrl: string;
  strippedParams: string[];
} {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { cleanedUrl: rawUrl, strippedParams: [] };
    }
    const strippedParams: string[] = [];
    const keys = Array.from(parsed.searchParams.keys());
    for (const key of keys) {
      const lower = key.toLowerCase();
      if (KNOWN_TRACKING_PARAMS.has(lower) || lower.startsWith('utm_')) {
        strippedParams.push(key);
        parsed.searchParams.delete(key);
      }
    }
    return {
      cleanedUrl: strippedParams.length > 0 ? parsed.toString() : rawUrl,
      strippedParams,
    };
  } catch {
    return { cleanedUrl: rawUrl, strippedParams: [] };
  }
}

export function isKnownTrackerDomain(hostnameOrUrl: string): boolean {
  try {
    const host = hostnameOrUrl.includes('://')
      ? new URL(hostnameOrUrl).hostname
      : hostnameOrUrl;
    return matchesDomainList(host, KNOWN_TRACKER_DOMAINS);
  } catch {
    return false;
  }
}

export function analyzeUrlSecurity(
  rawUrl: string,
  options?: { stripTrackers?: boolean; blockTrackers?: boolean; warnHttp?: boolean }
): UrlSecurityReport {
  const stripTrackers = options?.stripTrackers !== false;
  const blockTrackers = options?.blockTrackers !== false;
  const warnHttp = options?.warnHttp !== false;

  const trimmed = (rawUrl || '').trim();
  const baseReport: UrlSecurityReport = {
    originalUrl: trimmed,
    cleanedUrl: trimmed,
    hostname: '',
    protocol: '',
    isHttps: false,
    riskLevel: 'blocked',
    score: 100,
    reasons: [],
    strippedTrackers: [],
    isKnownTrackerDomain: false,
    isTrustedAuthority: false,
  };

  if (!trimmed) {
    baseReport.reasons.push('Empty URL.');
    return baseReport;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    baseReport.reasons.push('Malformed URL syntax.');
    return baseReport;
  }

  const protocol = parsed.protocol.toLowerCase();
  baseReport.protocol = protocol;
  baseReport.hostname = parsed.hostname.toLowerCase();

  if (protocol !== 'https:' && protocol !== 'http:') {
    baseReport.reasons.push(`Unsupported or unsafe URL scheme (${protocol}). Only HTTP/HTTPS links are allowed.`);
    return baseReport;
  }

  const isHttps = protocol === 'https:';
  baseReport.isHttps = isHttps;

  let score = 0;
  const reasons: string[] = [];

  if (parsed.username || parsed.password) {
    score += 45;
    reasons.push('URL contains embedded credentials (@), a common phishing obfuscation technique.');
  }

  const host = baseReport.hostname;
  const isTrusted = matchesDomainList(host, TRUSTED_AUTHORITY_DOMAINS);
  baseReport.isTrustedAuthority = isTrusted;

  const isTracker = matchesDomainList(host, KNOWN_TRACKER_DOMAINS);
  baseReport.isKnownTrackerDomain = isTracker;
  if (isTracker && blockTrackers) {
    score += 75;
    reasons.push('Domain matches a known third-party tracking or advertising host.');
  }

  if (!isHttps && warnHttp) {
    score += 22;
    reasons.push('Unencrypted HTTP connection — traffic is not protected by TLS.');
  }

  if (isIpv4Literal(host) || isIpv6Literal(host)) {
    score += 40;
    reasons.push('Uses a raw IP address instead of a verified domain name.');
  }

  if (host.includes('xn--')) {
    score += 45;
    reasons.push('Contains punycode characters (xn--), which can disguise lookalike domains.');
  }

  const parts = host.split('.').filter(Boolean);
  if (parts.length > 4) {
    score += 20;
    reasons.push('Unusually deep subdomain chain.');
  }

  const tld = parts[parts.length - 1] || '';
  if (SUSPICIOUS_TLDS.has(tld) && !isTrusted) {
    score += 18;
    reasons.push(`Top-level domain (.${tld}) is frequently associated with low-trust sites.`);
  }

  if (trimmed.length > 350 && !isTrusted) {
    score += 15;
    reasons.push('Unusually long URL may conceal redirect targets.');
  }

  // Lookalike check: brand name appears in subdomain/hyphenated prefix, not registrable domain root
  if (!isTrusted && parts.length >= 2) {
    const regDomain = parts[parts.length - 2];
    const subPrefix = parts.slice(0, -2).join('.');
    const hasBrandInSubdomain = PROTECTED_BRAND_ROOTS.some(
      (brand) => subPrefix.includes(brand) && !regDomain.includes(brand)
    );
    const hasSuspiciousHyphenCombo =
      regDomain.includes('-') &&
      PROTECTED_BRAND_ROOTS.some((b) => regDomain.includes(b)) &&
      /(login|verify|secure|account|update|auth|reset)/.test(host);

    if (hasBrandInSubdomain) {
      score += 35;
      reasons.push('Subdomain references a known brand name outside the main domain.');
    } else if (hasSuspiciousHyphenCombo) {
      score += 40;
      reasons.push('Domain combines a brand keyword with account-verification words.');
    }
  }

  let cleanedUrl = parsed.toString();
  let strippedTrackers: string[] = [];
  if (stripTrackers) {
    const stripped = stripTrackingParameters(cleanedUrl);
    cleanedUrl = stripped.cleanedUrl;
    strippedTrackers = stripped.strippedParams;
  }

  score = Math.min(100, Math.max(0, score));
  let riskLevel: SecurityRiskLevel = 'safe';
  if (isTracker && blockTrackers) {
    riskLevel = 'blocked';
  } else if (score >= 60) {
    riskLevel = 'warning';
  } else if (score >= 22) {
    riskLevel = 'caution';
  }

  return {
    originalUrl: trimmed,
    cleanedUrl,
    hostname: host,
    protocol,
    isHttps,
    riskLevel,
    score,
    reasons,
    strippedTrackers,
    isKnownTrackerDomain: isTracker,
    isTrustedAuthority: isTrusted,
  };
}

export function loadShieldStats(): BrowserShieldStats {
  const empty: BrowserShieldStats = {
    trackersBlocked: 0,
    paramsStripped: 0,
    warningsIssued: 0,
    pagesScanned: 0,
    lastUpdated: new Date().toISOString(),
  };
  if (typeof localStorage === 'undefined') return empty;
  try {
    const raw = localStorage.getItem(SHIELD_STATS_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    return {
      trackersBlocked: Number(parsed.trackersBlocked) || 0,
      paramsStripped: Number(parsed.paramsStripped) || 0,
      warningsIssued: Number(parsed.warningsIssued) || 0,
      pagesScanned: Number(parsed.pagesScanned) || 0,
      lastUpdated: String(parsed.lastUpdated || new Date().toISOString()),
    };
  } catch {
    return empty;
  }
}

export function recordShieldEvent(report: UrlSecurityReport): BrowserShieldStats {
  const stats = loadShieldStats();
  stats.pagesScanned += 1;
  if (report.isKnownTrackerDomain) stats.trackersBlocked += 1;
  if (report.strippedTrackers.length > 0) stats.paramsStripped += report.strippedTrackers.length;
  if (report.riskLevel === 'warning' || report.riskLevel === 'blocked') stats.warningsIssued += 1;
  stats.lastUpdated = new Date().toISOString();
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(SHIELD_STATS_KEY, JSON.stringify(stats));
    } catch {}
  }
  return stats;
}

export function resetShieldStats(): BrowserShieldStats {
  const empty: BrowserShieldStats = {
    trackersBlocked: 0,
    paramsStripped: 0,
    warningsIssued: 0,
    pagesScanned: 0,
    lastUpdated: new Date().toISOString(),
  };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(SHIELD_STATS_KEY, JSON.stringify(empty));
    } catch {}
  }
  return empty;
}
