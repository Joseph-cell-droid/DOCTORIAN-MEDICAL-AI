import nodemailer from 'nodemailer';
import { db, logAudit } from './db.ts';

export const ADMIN_EMAIL = 'josephhaxzy@gmail.com';

// Configure SMTP transport safely if valid host and credentials are provided
let transporter: nodemailer.Transporter | null = null;

function stripEnvQuotes(raw?: string): string {
  return String(raw || '').trim().replace(/^["']|["']$/g, '').trim();
}

function normalizeSmtpPassword(rawPass: string, isGmail: boolean): string {
  const clean = stripEnvQuotes(rawPass);
  // Google displays 16-char App Passwords in 4x4 groups with spaces (e.g. "abcd efgh ijkl mnop")
  return isGmail ? clean.replace(/\s+/g, '') : clean;
}

function resolveSmtpConfig(): {
  host?: string;
  port: number;
  secure: boolean;
  service?: string;
  user: string;
  pass: string;
} | null {
  let rawHost = stripEnvQuotes(process.env.SMTP_HOST).replace(/^(smtps?|https?):\/\//i, '').split('/')[0].split(':')[0];
  let user = stripEnvQuotes(process.env.SMTP_USER || process.env.GMAIL_USER);
  const rawPass = stripEnvQuotes(process.env.SMTP_PASS || process.env.SMTP_PASSWORD || process.env.GMAIL_APP_PASSWORD);

  // Recover cleanly if an email address (e.g. "user@gmail.com") was mistakenly supplied in SMTP_HOST
  if (rawHost.includes('@')) {
    if (!user) user = rawHost;
    const emailDomain = rawHost.split('@')[1]?.toLowerCase() || '';
    if (emailDomain === 'gmail.com' || emailDomain === 'googlemail.com') {
      rawHost = 'smtp.gmail.com';
    } else if (emailDomain === 'outlook.com' || emailDomain === 'hotmail.com' || emailDomain === 'live.com' || emailDomain === 'office365.com') {
      rawHost = 'smtp.office365.com';
    } else if (emailDomain === 'yahoo.com') {
      rawHost = 'smtp.mail.yahoo.com';
    } else {
      rawHost = '';
    }
  }

  if (!user || !rawPass) {
    return null;
  }

  const isGmailHost =
    rawHost.toLowerCase().includes('gmail.com') ||
    (!rawHost && Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD));
  const pass = normalizeSmtpPassword(rawPass, isGmailHost);
  if (!pass) {
    return null;
  }

  const validHostnameRegex = /^(?:localhost|[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+)$/;
  if (rawHost && validHostnameRegex.test(rawHost)) {
    const port = Number(process.env.SMTP_PORT) || 587;
    return {
      host: rawHost,
      port,
      secure: port === 465,
      user,
      pass
    };
  }

  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
    return {
      service: 'gmail',
      port: 465,
      secure: true,
      user: stripEnvQuotes(process.env.GMAIL_USER),
      pass: normalizeSmtpPassword(process.env.GMAIL_APP_PASSWORD, true)
    };
  }

  return null;
}

try {
  const smtpCfg = resolveSmtpConfig();
  if (smtpCfg) {
    transporter = nodemailer.createTransport(
      smtpCfg.service
        ? {
            service: smtpCfg.service,
            auth: { user: smtpCfg.user, pass: smtpCfg.pass }
          }
        : {
            host: smtpCfg.host,
            port: smtpCfg.port,
            secure: smtpCfg.secure,
            auth: { user: smtpCfg.user, pass: smtpCfg.pass }
          }
    );
  }
} catch (err) {
  console.info('[MAILER] SMTP disabled; using secure local audit fallback:', (err as Error)?.message || err);
  transporter = null;
}

export function isSmtpConfigured(): boolean {
  return Boolean(transporter);
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Sends an email using configured SMTP or logs cleanly via local audit fallback
 */
export async function sendEmail(
  options: SendEmailOptions
): Promise<{ success: boolean; sentViaSmtp: boolean; messageId?: string; error?: string }> {
  const { to, subject, html, text } = options;
  const cleanTo = (to || '').trim();
  if (!cleanTo) return { success: false, sentViaSmtp: false, error: 'Missing recipient email.' };

  if (transporter) {
    try {
      const from = process.env.SMTP_FROM || process.env.SMTP_USER || process.env.GMAIL_USER || 'Doctorian Healthcare AI <noreply@doctorian.org>';
      const info = await transporter.sendMail({
        from,
        to: cleanTo,
        subject,
        html,
        text: text || html.replace(/<[^>]*>?/gm, '')
      });
      console.log(`[MAILER] Email delivered via SMTP to ${cleanTo} (MessageId: ${info.messageId})`);
      return { success: true, sentViaSmtp: true, messageId: info.messageId };
    } catch (err: any) {
      const code = err?.code || '';
      const errMsg = err?.message || 'SMTP delivery failed';
      const hint =
        code === 'EAUTH'
          ? 'Verify SMTP_USER/SMTP_PASS (for Gmail, enable 2-Step Verification and use a 16-character App Password).'
          : 'Check SMTP_HOST, SMTP_PORT, and network connectivity.';
      try {
        logAudit('system', 'EMAIL_FALLBACK', 'mailer', cleanTo, `${code || 'SMTP_ERROR'}: ${subject}`.slice(0, 240));
      } catch {
        // non-fatal audit write
      }
      console.warn(`[MAILER] SMTP fallback for ${cleanTo} (${code || 'ERROR'}): recorded locally. ${hint}`);
      if (['ENOTFOUND', 'EAUTH', 'ECONNREFUSED', 'ETIMEDOUT'].includes(code)) {
        transporter = null;
      }
      return { success: true, sentViaSmtp: false, messageId: `local-${Date.now()}`, error: `${errMsg} (${hint})` };
    }
  } else {
    try {
      logAudit('system', 'EMAIL_LOCAL_RECORD', 'mailer', cleanTo, subject.slice(0, 240));
    } catch {
      // non-fatal audit write
    }
    console.log(`[MAILER] SMTP not configured; recorded email notification locally for ${cleanTo} | Subject: "${subject}"`);
  }

  return { success: true, sentViaSmtp: false, messageId: `local-${Date.now()}` };
}

function escapeHtml(raw: string | undefined | null): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHref(raw: string | undefined | null): string {
  const trimmed = String(raw ?? '').trim();
  if (/^https?:\/\//i.test(trimmed)) return escapeHtml(trimmed);
  return '#';
}

/**
 * Sends 2-Way Verification Code (and optional one-click Gmail auto-login link) to user's email
 */
export async function sendTwoWayVerificationCode(params: {
  email: string;
  displayName: string;
  code: string;
  purpose: 'registration' | 'login';
  role?: string;
  verifyUrl?: string;
}): Promise<{ success: boolean }> {
  const { email, displayName, code, purpose, role = 'user', verifyUrl } = params;
  const safeName = escapeHtml(displayName || 'Doctorian User');
  const safeEmail = escapeHtml(email);
  const safeRole = escapeHtml(role.toUpperCase());
  const safeCode = escapeHtml(code);
  const safeVerifyUrl = verifyUrl ? sanitizeHref(verifyUrl) : '';
  const actionLabel = purpose === 'registration' ? 'Verify Email & Activate Account' : 'Verify & Sign In Instantly';
  const subject = `🔐 Verify Your Doctorian Account (${code})`;
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040914; color: #f8fafc; margin: 0; padding: 24px; }
    .card { background: #071328; border: 1px solid #00d2ff; border-radius: 18px; max-width: 540px; margin: 0 auto; padding: 32px; box-shadow: 0 20px 40px rgba(0,0,0,0.7); }
    .header { border-bottom: 1px solid #133256; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
    .badge { background: linear-gradient(135deg, #00d2ff, #0066ff); color: #020617; font-weight: 900; font-size: 11px; padding: 4px 10px; border-radius: 6px; letter-spacing: 1px; }
    .code-box { background: #020611; border: 2px dashed #00d2ff; border-radius: 14px; text-align: center; padding: 20px; margin: 20px 0; font-family: monospace; font-size: 36px; font-weight: 900; letter-spacing: 12px; color: #38bdf8; }
    .cta-wrap { text-align: center; margin: 24px 0; }
    .cta-btn { display: inline-block; background: linear-gradient(135deg, #06b6d4, #2563eb); color: #ffffff !important; text-decoration: none; font-weight: 800; font-size: 14px; padding: 14px 28px; border-radius: 12px; letter-spacing: 0.3px; }
    .link-fallback { word-break: break-all; font-size: 11px; color: #38bdf8; }
    .role-tag { display: inline-block; background: #00d2ff20; color: #00d2ff; padding: 3px 10px; border-radius: 9999px; font-size: 11px; font-weight: 800; border: 1px solid #00d2ff50; text-transform: uppercase; }
    .footer { font-size: 11px; color: #64748b; margin-top: 24px; text-align: center; border-top: 1px solid #133256; padding-top: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">DOCTORIAN HEALTHCARE AI</span>
      <span class="role-tag">${safeRole} VERIFICATION</span>
    </div>
    <h2 style="color: #ffffff; margin-top: 0;">Verify Your Doctorian Account</h2>
    <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
      Hello <strong>${safeName}</strong>,<br>
      A verification request was initiated for your Doctorian account (<strong>${safeEmail}</strong>) during <strong>${purpose === 'registration' ? 'Account Registration' : 'Secure Login'}</strong>.
    </p>
    ${safeVerifyUrl ? `
    <div class="cta-wrap">
      <a href="${safeVerifyUrl}" class="cta-btn">${actionLabel}</a>
      <p style="color: #94a3b8; font-size: 11px; margin-top: 10px;">Tap or click this link to verify your Gmail address and sign in automatically if your account is already registered.</p>
    </div>` : ''}
    <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-bottom: 6px;">Or enter this 6-digit verification code:</p>
    <div class="code-box">${safeCode}</div>
    ${safeVerifyUrl ? `<p class="link-fallback">Direct link: <a href="${safeVerifyUrl}" style="color:#38bdf8;">${safeVerifyUrl}</a></p>` : ''}
    <p style="color: #94a3b8; font-size: 12px; line-height: 1.5;">
      This verification link and code are single-use and expire in 15 minutes. If you did not request this, you can safely ignore this email.
    </p>
    <div class="footer">
      Doctorian Medical Enclave • Real-Time Health &amp; Hospital GPS Network
    </div>
  </div>
</body>
</html>`;

  const text = `Hello ${displayName || 'Doctorian User'},\n\nVerify your Doctorian account (${email}).${verifyUrl ? `\n\nOne-click Verify & Sign In (single-use, expires in 15 min):\n${verifyUrl}\n` : ''}\n6-digit verification code: ${code}\n\nIf you did not request this, ignore this email.`;
  return sendEmail({ to: email, subject, html, text });
}

/**
 * Dispatches Two-Way Email Verification (6-digit code + tappable confirmation link) exclusively to Josephhaxzy@gmail.com
 */
export async function sendAdminTwoWayAuthEmail(params: {
  code: string;
  verifyUrl: string;
  deviceLabel: string;
  ip: string;
  challengeId: string;
}): Promise<{ success: boolean; sentViaSmtp: boolean; messageId?: string; error?: string }> {
  const { code, verifyUrl, deviceLabel, ip, challengeId } = params;
  const safeCode = escapeHtml(code);
  const safeVerifyUrl = sanitizeHref(verifyUrl);
  const safeDevice = escapeHtml(deviceLabel);
  const safeIp = escapeHtml(ip);
  const safeChallenge = escapeHtml(challengeId);
  const subject = `🔐 [ADMIN STEP 1 VERIFICATION] Confirm Admin Access (${code})`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040914; color: #f8fafc; margin: 0; padding: 24px; }
    .card { background: #091326; border: 2px solid #0ea5e9; border-radius: 16px; max-width: 560px; margin: 0 auto; padding: 32px; }
    .badge { display: inline-block; background: #0ea5e9; color: #020617; font-weight: 800; font-size: 11px; padding: 5px 12px; border-radius: 6px; letter-spacing: 0.8px; text-transform: uppercase; }
    .code-box { background: #020611; border: 2px dashed #38bdf8; border-radius: 12px; text-align: center; padding: 18px; margin: 20px 0; font-family: monospace; font-size: 34px; font-weight: 900; letter-spacing: 10px; color: #38bdf8; }
    .cta-btn { display: inline-block; background: #0284c7; color: #ffffff !important; text-decoration: none; font-weight: 800; font-size: 14px; padding: 14px 28px; border-radius: 10px; border: 2px solid #38bdf8; }
    .meta { background: #020617; border: 1px solid #1e293b; border-radius: 10px; padding: 14px; font-size: 12px; color: #cbd5e1; margin: 18px 0; }
    .footer { font-size: 11px; color: #64748b; margin-top: 24px; border-top: 1px solid #1e293b; padding-top: 14px; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">Exclusive Super Admin Gate • josephhaxzy@gmail.com</span>
    <h2 style="color: #ffffff; margin: 16px 0 8px;">Step 1: Two-Way Admin Verification</h2>
    <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6; margin: 0 0 18px;">
      An Administrator Directorate sign-in was requested for <strong>josephhaxzy@gmail.com</strong>. Tap the button below to confirm this request and unlock <strong>Step 2 (Admin Passkey Verification)</strong> automatically in your active browser session, or enter the 6-digit code below.
    </p>
    <div style="text-align: center; margin: 24px 0;">
      <a href="${safeVerifyUrl}" class="cta-btn">Confirm Admin Verification & Unlock Passkey Step</a>
    </div>
    <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-bottom: 6px;">Or enter this single-use 6-digit verification code:</p>
    <div class="code-box">${safeCode}</div>
    <div class="meta">
      <div><strong>Device:</strong> ${safeDevice}</div>
      <div><strong>Origin IP:</strong> ${safeIp}</div>
      <div><strong>Challenge ID:</strong> ${safeChallenge}</div>
      <div><strong>Expires In:</strong> 10 minutes (single-use)</div>
    </div>
    <p style="word-break: break-all; font-size: 11px; color: #64748b;">
      Direct confirmation link: <a href="${safeVerifyUrl}" style="color: #38bdf8;">${safeVerifyUrl}</a>
    </p>
    <div class="footer">
      Doctorian Exclusive Admin Enclave • Zero-Trust Two-Way + Passkey Guard
    </div>
  </div>
</body>
</html>`;

  const text = `Doctorian Exclusive Admin Step 1 Verification (josephhaxzy@gmail.com)\n\nTap link to verify & unlock Passkey Step:\n${verifyUrl}\n\n6-Digit Code: ${code}\nDevice: ${deviceLabel}\nIP: ${ip}\nExpires in 10 minutes.`;
  return sendEmail({ to: ADMIN_EMAIL, subject, html, text });
}

/**
 * Sends a dedicated one-click Gmail verification / smart recovery sign-in link
 */
export async function sendVerificationLinkEmail(params: {
  email: string;
  displayName: string;
  verifyUrl: string;
  purpose: 'login' | 'signup' | 'recovery';
  code?: string;
  role?: string;
}): Promise<{ success: boolean }> {
  const { email, displayName, verifyUrl, purpose, code, role = 'user' } = params;
  const safeName = escapeHtml(displayName || 'Doctorian User');
  const safeEmail = escapeHtml(email);
  const safeRole = escapeHtml(role.toUpperCase());
  const safeVerifyUrl = sanitizeHref(verifyUrl);
  const safeCode = code ? escapeHtml(code) : '';

  const headlineMap = {
    login: 'One-Click Gmail Sign-In Link',
    signup: 'Verify Your Gmail to Activate Account',
    recovery: 'Smart Account Recovery & Sign-In Link',
  };
  const buttonMap = {
    login: 'Verify & Log In Automatically',
    signup: 'Verify Gmail & Open App',
    recovery: 'Recover Account & Sign In',
  };
  const subjectMap = {
    login: '🔐 Your Doctorian One-Click Sign-In Link',
    signup: '✅ Verify Your Doctorian Account',
    recovery: '🔄 Recover Your Doctorian Account — One-Click Link',
  };

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #040914; color: #f8fafc; margin: 0; padding: 24px; }
    .card { background: #071328; border: 1px solid #00d2ff; border-radius: 18px; max-width: 540px; margin: 0 auto; padding: 32px; box-shadow: 0 20px 40px rgba(0,0,0,0.7); }
    .header { border-bottom: 1px solid #133256; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
    .badge { background: linear-gradient(135deg, #00d2ff, #0066ff); color: #020617; font-weight: 900; font-size: 11px; padding: 4px 10px; border-radius: 6px; letter-spacing: 1px; }
    .cta-wrap { text-align: center; margin: 26px 0; }
    .cta-btn { display: inline-block; background: linear-gradient(135deg, #10b981, #0284c7); color: #ffffff !important; text-decoration: none; font-weight: 800; font-size: 15px; padding: 15px 30px; border-radius: 12px; letter-spacing: 0.2px; }
    .code-box { background: #020611; border: 1.5px dashed #38bdf8; border-radius: 12px; text-align: center; padding: 14px; margin: 18px 0; font-family: monospace; font-size: 28px; font-weight: 900; letter-spacing: 8px; color: #38bdf8; }
    .role-tag { display: inline-block; background: #10b98120; color: #34d399; padding: 3px 10px; border-radius: 9999px; font-size: 11px; font-weight: 800; border: 1px solid #10b98150; text-transform: uppercase; }
    .footer { font-size: 11px; color: #64748b; margin-top: 24px; text-align: center; border-top: 1px solid #133256; padding-top: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">DOCTORIAN HEALTHCARE AI</span>
      <span class="role-tag">${safeRole} • ${escapeHtml(purpose.toUpperCase())}</span>
    </div>
    <h2 style="color: #ffffff; margin-top: 0;">${headlineMap[purpose]}</h2>
    <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6;">
      Hello <strong>${safeName}</strong>,<br>
      Click or tap the button below to verify your Gmail address (<strong>${safeEmail}</strong>). If your account is already registered, you will be signed in automatically.
    </p>
    <div class="cta-wrap">
      <a href="${safeVerifyUrl}" class="cta-btn">${buttonMap[purpose]}</a>
    </div>
    ${safeCode ? `<p style="color: #94a3b8; font-size: 12px; text-align: center; margin-bottom: 6px;">Or use this backup 6-digit code:</p><div class="code-box">${safeCode}</div>` : ''}
    <p style="word-break: break-all; font-size: 11px; color: #64748b;">
      If the button doesn't open automatically, copy and paste this link:<br>
      <a href="${safeVerifyUrl}" style="color: #38bdf8;">${safeVerifyUrl}</a>
    </p>
    <p style="color: #94a3b8; font-size: 12px; line-height: 1.5;">
      For your security, this single-use link expires in 15 minutes and can only sign in once. If you didn't request this, ignore this email.
    </p>
    <div class="footer">
      Doctorian Medical Enclave • Protected Account Recovery
    </div>
  </div>
</body>
</html>`;

  const text = `Hello ${displayName || 'Doctorian User'},\n\n${headlineMap[purpose]} for ${email}.\n\nOpen this single-use link (expires in 15 minutes) to verify and sign in automatically:\n${verifyUrl}${code ? `\n\nBackup 6-digit code: ${code}` : ''}\n\nIf you did not request this, ignore this email.`;
  return sendEmail({ to: email, subject: subjectMap[purpose], html, text });
}

/**
 * Dispatches an automated security and account activity alert message directly to josephhaxzy@gmail.com
 */
export async function sendAdminSecurityAlert(params: {
  event: 'REGISTRATION' | 'LOGIN' | 'TWO_FACTOR_ISSUED' | 'CLINICIAN_VERIFICATION' | 'SECURITY_ALERT';
  accountEmail: string;
  accountName: string;
  role: string;
  phone?: string;
  licenseNumber?: string;
  facility?: string;
  specialty?: string;
  securityPinConfigured?: boolean;
  ip?: string;
  timestamp?: string;
  details?: string;
}): Promise<void> {
  const {
    event,
    accountEmail,
    accountName,
    role,
    phone,
    licenseNumber,
    facility,
    specialty,
    securityPinConfigured,
    ip = '127.0.0.1',
    timestamp = new Date().toISOString(),
    details
  } = params;

  const eventTitles: Record<string, string> = {
    REGISTRATION: '🆕 New Account Registration',
    LOGIN: '🔐 User Login Authenticated',
    TWO_FACTOR_ISSUED: '🔑 Two-Way Verification Code Issued',
    CLINICIAN_VERIFICATION: '🩺 Clinician License Verification Request',
    SECURITY_ALERT: '⚠️ High-Priority Security Notice'
  };

  const safeAccountName = escapeHtml(accountName);
  const safeAccountEmail = escapeHtml(accountEmail);
  const safeRole = escapeHtml(role.toUpperCase());
  const safePhone = escapeHtml(phone);
  const safeLicense = escapeHtml(licenseNumber);
  const safeFacility = escapeHtml(facility);
  const safeSpecialty = escapeHtml(specialty);
  const safeIp = escapeHtml(ip);
  const safeTimestamp = escapeHtml(timestamp);
  const safeDetails = escapeHtml(details);

  const subject = `[DOCTORIAN ADMIN ALERT] ${eventTitles[event] || event}: ${accountName} (${accountEmail} - ${role.toUpperCase()})`;

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #030712; color: #f8fafc; margin: 0; padding: 20px; }
    .card { background: #081329; border: 2px solid #38bdf8; border-radius: 16px; max-width: 600px; margin: 0 auto; padding: 28px; box-shadow: 0 25px 50px rgba(0,0,0,0.8); }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 14px; margin-bottom: 20px; }
    .badge { background: #ef4444; color: white; font-weight: 900; font-size: 11px; padding: 4px 10px; border-radius: 6px; letter-spacing: 1px; }
    .role-badge { background: #0284c7; color: white; font-weight: 800; font-size: 11px; padding: 3px 8px; border-radius: 4px; }
    .table-box { background: #020617; border: 1px solid #1e293b; border-radius: 10px; padding: 14px; margin: 18px 0; font-family: monospace; font-size: 12px; }
    .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #1e293b; }
    .row:last-child { border-bottom: none; }
    .label { color: #38bdf8; font-weight: bold; }
    .val { color: #f1f5f9; }
    .footer { font-size: 11px; color: #64748b; text-align: center; margin-top: 20px; border-top: 1px solid #1e293b; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <span class="badge">SUPER ADMIN ALERT</span>
      <span class="role-badge">${safeRole} IDENTITY</span>
    </div>
    <h3 style="color: #ffffff; margin-top: 0;">${escapeHtml(eventTitles[event] || event)}</h3>
    <p style="color: #cbd5e1; font-size: 13px; line-height: 1.5;">
      Attention <strong>Akora Joseph (Super Administrator)</strong>: A new account activity event has occurred on the Doctorian Healthcare Platform requiring administrative tracking.
    </p>

    <div class="table-box">
      <div class="row"><span class="label">EVENT:</span><span class="val">${escapeHtml(event)}</span></div>
      <div class="row"><span class="label">USER NAME:</span><span class="val">${safeAccountName}</span></div>
      <div class="row"><span class="label">EMAIL ADDRESS:</span><span class="val">${safeAccountEmail}</span></div>
      <div class="row"><span class="label">ROLE IDENTITY:</span><span class="val">${safeRole}</span></div>
      ${phone ? `<div class="row"><span class="label">PHONE:</span><span class="val">${safePhone}</span></div>` : ''}
      ${licenseNumber ? `<div class="row"><span class="label">LICENSE ID:</span><span class="val">${safeLicense}</span></div>` : ''}
      ${facility ? `<div class="row"><span class="label">FACILITY:</span><span class="val">${safeFacility}</span></div>` : ''}
      ${specialty ? `<div class="row"><span class="label">SPECIALTY:</span><span class="val">${safeSpecialty}</span></div>` : ''}
      <div class="row"><span class="label">SECURITY PIN:</span><span class="val">${securityPinConfigured ? 'CONFIRMED (6-DIGIT)' : 'NOT SET'}</span></div>
      <div class="row"><span class="label">CLIENT IP:</span><span class="val">${safeIp}</span></div>
      <div class="row"><span class="label">TIMESTAMP:</span><span class="val">${safeTimestamp}</span></div>
      ${details ? `<div class="row"><span class="label">DETAILS:</span><span class="val">${safeDetails}</span></div>` : ''}
    </div>

    <p style="color: #94a3b8; font-size: 11px;">
      This message was automatically generated and sent to the administrator account <strong>${ADMIN_EMAIL}</strong>. You can inspect active telemetry or approve clinicians in the Administrator Command Console.
    </p>

    <div class="footer">
      Doctorian Health Telemetry Network • Super Admin Enclave
    </div>
  </div>
</body>
</html>`;

  // 1. Send via email transport to josephhaxzy@gmail.com
  void sendEmail({ to: ADMIN_EMAIL, subject, html });

  // 2. Also insert into neural_messages targeting admin so the Admin Dashboard Live Alert Center rings immediately
  try {
    const msgId = `adm-alert-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    db.prepare(`
      INSERT INTO neural_messages (id, channel, event_type, sender_id, sender_name, sender_role, target_role, target_user_id, subject, content, priority)
      VALUES (?, 'security_alerts', 'alert', 'doctorian-system', 'Doctorian Security Guard', 'admin', 'admin', 'usr-admin-joseph', ?, ?, 'urgent')
    `).run(
      msgId,
      subject,
      `[${event}] ${accountName} (${accountEmail}, Role: ${role.toUpperCase()}) recorded at ${timestamp} from IP ${ip}. ${details || ''}`
    );
  } catch (err) {
    console.warn('[MAILER] Could not insert admin neural alert:', err);
  }
}
