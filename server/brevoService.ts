import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export const DEFAULT_SENDER_EMAIL = 'barclaysbanking47@gmail.com';
export const DEFAULT_SENDER_NAME = 'Aegis Online Bank';
const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_VERIFY_ATTEMPTS = 5;
const REQUEST_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;

const PRIMARY_ADMIN_EMAILS = new Set([
  'barclaysbanking47@gmail.com',
  'mohammedabdulateefmohammedshab@gmail.com',
]);

interface FirebaseClientConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

let cachedFirebaseConfig: FirebaseClientConfig | null = null;

const FALLBACK_FIREBASE_CONFIG: FirebaseClientConfig = {
  projectId: 'gen-lang-client-0959078764',
  firestoreDatabaseId: 'ai-studio-16c911ef-cd43-454a-ab00-7ca47856ae6b',
};

function getFirebaseConfig(): FirebaseClientConfig {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as Partial<FirebaseClientConfig>;
    cachedFirebaseConfig = {
      projectId: process.env.FIREBASE_PROJECT_ID || parsed.projectId || FALLBACK_FIREBASE_CONFIG.projectId,
      firestoreDatabaseId:
        process.env.FIREBASE_DATABASE_ID ||
        parsed.firestoreDatabaseId ||
        FALLBACK_FIREBASE_CONFIG.firestoreDatabaseId,
    };
  } catch {
    cachedFirebaseConfig = {
      projectId: process.env.FIREBASE_PROJECT_ID || FALLBACK_FIREBASE_CONFIG.projectId,
      firestoreDatabaseId:
        process.env.FIREBASE_DATABASE_ID || FALLBACK_FIREBASE_CONFIG.firestoreDatabaseId,
    };
  }
  return cachedFirebaseConfig;
}

function getFirebaseAdminAuth() {
  const { projectId } = getFirebaseConfig();
  if (!projectId) {
    throw new Error('Firebase project configuration is unavailable.');
  }
  const app = getApps().length ? getApp() : initializeApp({ projectId });
  return getAuth(app);
}

// Ephemeral fallback ensures HMAC works within a process if OTP_SIGNING_SECRET is omitted,
// while deriving from BREVO_API_KEY + projectId keeps serverless cold instances aligned when configured.
const EPHEMERAL_HMAC_SEED = crypto.randomBytes(32).toString('hex');

function getHmacSecret(): string {
  if (process.env.OTP_SIGNING_SECRET?.trim()) {
    return process.env.OTP_SIGNING_SECRET.trim();
  }
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const { projectId } = getFirebaseConfig();
  if (apiKey) {
    return crypto.createHash('sha256').update(`${apiKey}:${projectId}:aegis-otp-v1`).digest('hex');
  }
  return EPHEMERAL_HMAC_SEED;
}

const consumedNonces = new Map<string, number>();
const attemptTracker = new Map<string, { count: number; expiresAt: number }>();
const requestRateTracker = new Map<string, { count: number; windowEnd: number }>();

function pruneMaps(now: number) {
  for (const [k, exp] of consumedNonces.entries()) {
    if (exp <= now) consumedNonces.delete(k);
  }
  for (const [k, entry] of attemptTracker.entries()) {
    if (entry.expiresAt <= now) attemptTracker.delete(k);
  }
  for (const [k, entry] of requestRateTracker.entries()) {
    if (entry.windowEnd <= now) requestRateTracker.delete(k);
  }
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && email.length <= 254;
}

export function isBrevoConfigured(): boolean {
  const key = (process.env.BREVO_API_KEY || '').trim();
  return Boolean(key && key !== 'MY_BREVO_API_KEY');
}

function getConfiguredSenderEmail(): string {
  const rawEmail = (
    process.env.BREVO_SENDER_EMAIL ||
    process.env.SENDER_EMAIL ||
    process.env.BREVO_FROM_EMAIL ||
    DEFAULT_SENDER_EMAIL
  ).trim();
  return isValidEmail(rawEmail) ? rawEmail : DEFAULT_SENDER_EMAIL;
}

function getSenderConfig(): { email: string; name: string } {
  const senderEmail = cachedVerifiedSenderEmail || getConfiguredSenderEmail();
  const senderName = (process.env.BREVO_SENDER_NAME || DEFAULT_SENDER_NAME).trim() || DEFAULT_SENDER_NAME;
  return { email: senderEmail, name: senderName };
}

export interface BrevoDeliverySummary {
  smtpLogsStatus: number;
  eventsStatus: number;
  recentEmailsCount: number;
  eventCounts: Record<string, number>;
  lastEvent?: string;
  lastEventDate?: string;
  lastBounceOrBlockReason?: string;
  senderDomainsSeen: string[];
}

let cachedVerifiedSenderEmail: string | null = null;
let cachedBrevoStatus: {
  checkedAt: number;
  brevoAuthenticated: boolean;
  senderAuthorized: boolean;
  keyScope: 'full_or_senders' | 'restricted_transactional' | 'unauthorized' | 'error';
  activeSenders: string[];
  deliverySummary?: BrevoDeliverySummary;
  error?: string;
} | null = null;

async function fetchBrevoDeliverySummary(apiKey: string): Promise<{
  smtpOk: boolean;
  smtpStatus: number;
  errorMsg?: string;
  summary: BrevoDeliverySummary;
}> {
  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const emailsUrl = `https://api.brevo.com/v3/smtp/emails?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}&limit=20`;

  const [emailsRes, eventsRes] = await Promise.all([
    fetch(emailsUrl, {
      headers: { accept: 'application/json', 'api-key': apiKey },
    }),
    fetch('https://api.brevo.com/v3/smtp/statistics/events?limit=25', {
      headers: { accept: 'application/json', 'api-key': apiKey },
    }),
  ]);

  let recentEmailsCount = 0;
  let errorMsg: string | undefined;

  const emailsText = await emailsRes.text();
  if (emailsRes.ok) {
    try {
      const parsed = emailsText ? (JSON.parse(emailsText) as { count?: number; transactionalEmails?: unknown[] }) : {};
      recentEmailsCount = Array.isArray(parsed.transactionalEmails)
        ? parsed.transactionalEmails.length
        : Number(parsed.count || 0);
    } catch {
      recentEmailsCount = 0;
    }
  } else {
    try {
      const parsedErr = emailsText ? (JSON.parse(emailsText) as { message?: string; code?: string }) : {};
      errorMsg = parsedErr.message || parsedErr.code || `HTTP ${emailsRes.status}`;
    } catch {
      errorMsg = `HTTP ${emailsRes.status}`;
    }
  }

  const eventCounts: Record<string, number> = {};
  const senderDomainsSet = new Set<string>();
  let lastEvent: string | undefined;
  let lastEventDate: string | undefined;
  let lastBounceOrBlockReason: string | undefined;

  const eventsText = await eventsRes.text();
  if (eventsRes.ok) {
    try {
      const parsedEvents = (eventsText ? JSON.parse(eventsText) : {}) as {
        events?: Array<{
          event?: string;
          date?: string;
          reason?: string;
          from?: string;
        }>;
      };
      const events = Array.isArray(parsedEvents.events) ? parsedEvents.events : [];
      for (const ev of events) {
        const evName = String(ev.event || 'unknown').trim().toLowerCase();
        eventCounts[evName] = (eventCounts[evName] || 0) + 1;
        if (!lastEvent && evName) {
          lastEvent = evName;
          lastEventDate = ev.date ? String(ev.date) : undefined;
        }
        if (
          !lastBounceOrBlockReason &&
          ev.reason &&
          (evName.includes('bounce') || evName.includes('block') || evName.includes('error') || evName.includes('defer'))
        ) {
          lastBounceOrBlockReason = String(ev.reason).slice(0, 160);
        }
        if (typeof ev.from === 'string' && ev.from.includes('@')) {
          const domainPart = ev.from.split('@')[1]?.trim().toLowerCase();
          if (domainPart) senderDomainsSet.add(domainPart);
        }
      }
    } catch {
      // Ignore malformed events payload
    }
  } else if (!errorMsg) {
    try {
      const parsedErr = eventsText ? (JSON.parse(eventsText) as { message?: string; code?: string }) : {};
      errorMsg = parsedErr.message || parsedErr.code || `HTTP ${eventsRes.status}`;
    } catch {
      errorMsg = `HTTP ${eventsRes.status}`;
    }
  }

  const smtpOk = emailsRes.ok || eventsRes.ok;
  const smtpStatus = eventsRes.ok ? eventsRes.status : emailsRes.status;

  return {
    smtpOk,
    smtpStatus,
    errorMsg: smtpOk ? undefined : errorMsg,
    summary: {
      smtpLogsStatus: emailsRes.status,
      eventsStatus: eventsRes.status,
      recentEmailsCount,
      eventCounts,
      lastEvent,
      lastEventDate,
      lastBounceOrBlockReason,
      senderDomainsSeen: Array.from(senderDomainsSet),
    },
  };
}

export async function verifyBrevoConfiguration(forceRefresh = false): Promise<{
  emailConfigured: boolean;
  brevoAuthenticated: boolean;
  senderAuthorized: boolean;
  keyScope: 'full_or_senders' | 'restricted_transactional' | 'unauthorized' | 'error';
  activeSenderDomain: string;
  activeSendersCount: number;
  deliverySummary?: BrevoDeliverySummary;
  error?: string;
}> {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const configuredEmail = getConfiguredSenderEmail();
  const configuredDomain = configuredEmail.split('@')[1] || '';

  if (!apiKey || apiKey === 'MY_BREVO_API_KEY') {
    return {
      emailConfigured: false,
      brevoAuthenticated: false,
      senderAuthorized: false,
      keyScope: 'unauthorized',
      activeSenderDomain: configuredDomain,
      activeSendersCount: 0,
      error: 'BREVO_API_KEY is not configured.',
    };
  }

  const now = Date.now();
  if (!forceRefresh && cachedBrevoStatus && now - cachedBrevoStatus.checkedAt < 60_000) {
    const activeEmail = cachedVerifiedSenderEmail || configuredEmail;
    return {
      emailConfigured: true,
      brevoAuthenticated: cachedBrevoStatus.brevoAuthenticated,
      senderAuthorized: cachedBrevoStatus.senderAuthorized,
      keyScope: cachedBrevoStatus.keyScope,
      activeSenderDomain: activeEmail.split('@')[1] || configuredDomain,
      activeSendersCount: cachedBrevoStatus.activeSenders.length,
      deliverySummary: cachedBrevoStatus.deliverySummary,
      error: cachedBrevoStatus.error,
    };
  }

  try {
    const [accountRes, sendersRes, smtpCheck] = await Promise.all([
      fetch('https://api.brevo.com/v3/account', {
        headers: { accept: 'application/json', 'api-key': apiKey },
      }),
      fetch('https://api.brevo.com/v3/senders', {
        headers: { accept: 'application/json', 'api-key': apiKey },
      }),
      fetchBrevoDeliverySummary(apiKey),
    ]);

    let activeSenders: string[] = [];
    if (sendersRes.ok) {
      const sendersJson = (await sendersRes.json()) as {
        senders?: Array<{ email?: string; active?: boolean }>;
      };
      activeSenders = (sendersJson.senders || [])
        .filter((s) => s.active && typeof s.email === 'string')
        .map((s) => String(s.email).trim().toLowerCase());
    }

    // Restricted Access key with Transactional Email = All returns 403 on /v3/account & /v3/senders,
    // and returns 200 on /v3/smtp/emails & /v3/smtp/statistics/events.
    if (!accountRes.ok && !sendersRes.ok) {
      if (accountRes.status === 401 || smtpCheck.smtpStatus === 401) {
        cachedBrevoStatus = {
          checkedAt: now,
          brevoAuthenticated: false,
          senderAuthorized: false,
          keyScope: 'unauthorized',
          activeSenders: [],
          deliverySummary: smtpCheck.summary,
          error: `Brevo API key rejected (401): ${smtpCheck.errorMsg || 'Unauthorized'}`,
        };
        return {
          emailConfigured: true,
          brevoAuthenticated: false,
          senderAuthorized: false,
          keyScope: 'unauthorized',
          activeSenderDomain: configuredDomain,
          activeSendersCount: 0,
          deliverySummary: smtpCheck.summary,
          error: cachedBrevoStatus.error,
        };
      }

      if (!smtpCheck.smtpOk) {
        cachedBrevoStatus = {
          checkedAt: now,
          brevoAuthenticated: false,
          senderAuthorized: false,
          keyScope: 'error',
          activeSenders: [],
          deliverySummary: smtpCheck.summary,
          error: `Brevo transactional endpoint returned ${smtpCheck.smtpStatus}: ${smtpCheck.errorMsg || 'Permission denied or IP blocked'}`,
        };
        return {
          emailConfigured: true,
          brevoAuthenticated: false,
          senderAuthorized: false,
          keyScope: 'error',
          activeSenderDomain: configuredDomain,
          activeSendersCount: 0,
          deliverySummary: smtpCheck.summary,
          error: cachedBrevoStatus.error,
        };
      }

      const deliveredCount = Number(smtpCheck.summary.eventCounts.delivered || 0);
      cachedVerifiedSenderEmail = configuredEmail.toLowerCase();
      cachedBrevoStatus = {
        checkedAt: now,
        brevoAuthenticated: true,
        senderAuthorized: deliveredCount > 0 || smtpCheck.summary.recentEmailsCount >= 0,
        keyScope: 'restricted_transactional',
        activeSenders: [cachedVerifiedSenderEmail],
        deliverySummary: smtpCheck.summary,
      };
      return {
        emailConfigured: true,
        brevoAuthenticated: true,
        senderAuthorized: cachedBrevoStatus.senderAuthorized,
        keyScope: 'restricted_transactional',
        activeSenderDomain: cachedVerifiedSenderEmail.split('@')[1] || configuredDomain,
        activeSendersCount: 1,
        deliverySummary: smtpCheck.summary,
      };
    }

    const configuredLower = configuredEmail.toLowerCase();
    const hasConfiguredInSenders = activeSenders.includes(configuredLower);
    if (hasConfiguredInSenders) {
      cachedVerifiedSenderEmail = configuredLower;
    } else if (activeSenders.length > 0 && !process.env.BREVO_SENDER_EMAIL && !process.env.SENDER_EMAIL) {
      cachedVerifiedSenderEmail = activeSenders[0];
    } else {
      cachedVerifiedSenderEmail = configuredLower;
    }

    const senderAuthorized = activeSenders.includes((cachedVerifiedSenderEmail || configuredLower).toLowerCase());

    cachedBrevoStatus = {
      checkedAt: now,
      brevoAuthenticated: true,
      senderAuthorized,
      keyScope: 'full_or_senders',
      activeSenders,
      deliverySummary: smtpCheck.summary,
    };

    const resolvedSender = cachedVerifiedSenderEmail || configuredEmail;
    return {
      emailConfigured: true,
      brevoAuthenticated: true,
      senderAuthorized,
      keyScope: 'full_or_senders',
      activeSenderDomain: resolvedSender.split('@')[1] || configuredDomain,
      activeSendersCount: activeSenders.length,
      deliverySummary: smtpCheck.summary,
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Unable to verify Brevo configuration.';
    cachedBrevoStatus = {
      checkedAt: now,
      brevoAuthenticated: false,
      senderAuthorized: false,
      keyScope: 'error',
      activeSenders: [],
      error: errMsg,
    };
    return {
      emailConfigured: true,
      brevoAuthenticated: false,
      senderAuthorized: false,
      keyScope: 'error',
      activeSenderDomain: configuredDomain,
      activeSendersCount: 0,
      error: errMsg,
    };
  }
}

export async function sendBrevoEmail(params: {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent: string;
}): Promise<{ ok: boolean; messageId?: string; statusCode?: number; error?: string }> {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_BREVO_API_KEY') {
    return {
      ok: false,
      statusCode: 503,
      error: 'Email service is not configured. Please add BREVO_API_KEY to server environment secrets.',
    };
  }

  const toEmail = params.toEmail.trim().toLowerCase();
  if (!isValidEmail(toEmail)) {
    return { ok: false, statusCode: 400, error: 'Recipient email address is invalid.' };
  }

  if (!cachedVerifiedSenderEmail) {
    await verifyBrevoConfiguration();
  }
  const sender = getSenderConfig();
  const toName = (params.toName || '').trim() || toEmail.split('@')[0];

  try {
    const response = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { name: sender.name, email: sender.email },
        to: [{ email: toEmail, name: toName }],
        replyTo: { email: sender.email, name: sender.name },
        subject: params.subject,
        htmlContent: params.htmlContent,
        textContent: params.textContent,
      }),
    });

    const bodyText = await response.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = bodyText ? (JSON.parse(bodyText) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }

    if (!response.ok) {
      const apiMsg = typeof parsed.message === 'string' ? parsed.message : `Email provider returned ${response.status}`;
      return {
        ok: false,
        statusCode: response.status >= 400 && response.status < 500 ? 400 : 502,
        error: apiMsg,
      };
    }

    return {
      ok: true,
      messageId: typeof parsed.messageId === 'string' ? parsed.messageId : undefined,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      statusCode: 502,
      error: err instanceof Error ? err.message : 'Unable to reach transactional email service.',
    };
  }
}

function buildInstitutionalEmailHtml(options: {
  eyebrow: string;
  heading: string;
  bodyHtml: string;
  footerNote?: string;
}): string {
  const sender = getSenderConfig();
  const footerLine =
    options.footerNote ||
    `This automated security and banking notice was sent by Aegis Online Bank. Never share verification codes or passwords with anyone. For assistance, contact ${sender.email}.`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:24px 12px;background-color:#F4F6F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
    <tr>
      <td style="background-color:#0A2540;padding:20px 28px;color:#FFFFFF;">
        <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#93C5FD;">${escapeHtml(options.eyebrow)}</div>
        <div style="font-size:20px;font-weight:700;margin-top:4px;color:#FFFFFF;">Aegis Online Bank</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h1 style="margin:0 0 14px 0;font-size:18px;font-weight:700;color:#0A2540;">${escapeHtml(options.heading)}</h1>
        ${options.bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:18px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;line-height:1.5;color:#64748B;">
        ${escapeHtml(footerLine)}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ==================== FIRESTORE REST LOOKUP (NO IAM REQUIRED) ====================
function extractFirestoreStringField(docData: Record<string, any> | null, field: string): string {
  const val = docData?.fields?.[field]?.stringValue;
  return typeof val === 'string' ? val.trim() : '';
}

async function fetchFirestoreDocumentWithCallerToken(
  collectionName: string,
  docId: string,
  bearerToken?: string
): Promise<Record<string, any> | null> {
  const { projectId, firestoreDatabaseId } = getFirebaseConfig();
  if (!projectId || !/^[a-zA-Z0-9_.-]+$/.test(docId)) return null;
  const dbId = firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;

  const headers: Record<string, string> = {};
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  try {
    const res = await fetch(url, { headers });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, any>;
  } catch {
    return null;
  }
}

export async function resolveEmailFromIdentifier(identifier: string): Promise<string | null> {
  const clean = identifier.trim();
  if (!clean) return null;

  if (clean.includes('@')) {
    const emailLower = clean.toLowerCase();
    return isValidEmail(emailLower) ? emailLower : null;
  }

  if (/^\d{10}$/.test(clean)) {
    const docData = await fetchFirestoreDocumentWithCallerToken('account_numbers', clean);
    const email = extractFirestoreStringField(docData, 'email').toLowerCase();
    return isValidEmail(email) ? email : null;
  }

  const usernameClean = clean.toLowerCase().replace(/[^a-z0-9_.-]/g, '');
  if (!usernameClean) return null;
  const docData = await fetchFirestoreDocumentWithCallerToken('usernames', usernameClean);
  const email = extractFirestoreStringField(docData, 'email').toLowerCase();
  return isValidEmail(email) ? email : null;
}

// ==================== PASSWORD RECOVERY (6-DIGIT BREVO OTP) ====================
interface OtpChallengePayload {
  email: string;
  nonce: string;
  codeHash: string;
  exp: number;
}

function signChallengePayload(payloadB64: string): string {
  return crypto.createHmac('sha256', getHmacSecret()).update(payloadB64).digest('hex');
}

function hashVerificationCode(email: string, nonce: string, code: string): string {
  return crypto
    .createHmac('sha256', getHmacSecret())
    .update(`${email.toLowerCase()}:${nonce}:${code}`)
    .digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(6, Math.max(2, local.length - 2)))}@${domain}`;
}

export async function handleSendRecoveryCode(body: {
  identifier?: string;
}): Promise<{
  status: number;
  data: {
    success: boolean;
    challengeToken?: string;
    maskedEmail?: string;
    expiresInSeconds?: number;
    message?: string;
    error?: string;
  };
}> {
  const identifier = typeof body?.identifier === 'string' ? body.identifier.trim() : '';
  if (!identifier) {
    return {
      status: 400,
      data: { success: false, error: 'Please enter your registered email, username, or 10-digit account number.' },
    };
  }

  const now = Date.now();
  pruneMaps(now);

  const resolvedEmail = await resolveEmailFromIdentifier(identifier);
  if (!resolvedEmail) {
    return {
      status: 404,
      data: {
        success: false,
        error: 'No registered account found matching that email, username, or 10-digit account number.',
      },
    };
  }

  const rateEntry = requestRateTracker.get(resolvedEmail);
  if (rateEntry && rateEntry.windowEnd > now && rateEntry.count >= MAX_REQUESTS_PER_WINDOW) {
    return {
      status: 429,
      data: {
        success: false,
        error: 'Too many verification code requests. Please wait a few minutes before requesting another code.',
      },
    };
  }

  const code = crypto.randomInt(100000, 1000000).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  const exp = now + OTP_TTL_MS;
  const codeHash = hashVerificationCode(resolvedEmail, nonce, code);

  const payload: OtpChallengePayload = {
    email: resolvedEmail,
    nonce,
    codeHash,
    exp,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signChallengePayload(payloadB64);
  const challengeToken = `${payloadB64}.${sig}`;

  const htmlContent = buildInstitutionalEmailHtml({
    eyebrow: 'Security Verification',
    heading: 'Password Recovery Verification Code',
    bodyHtml: `
      <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
        We received a request to recover access to your Aegis Online Bank account (${escapeHtml(resolvedEmail)}).
      </p>
      <p style="margin:0 0 12px 0;font-size:13px;color:#475569;">Enter the 6-digit security verification code below to continue:</p>
      <div style="margin:18px 0;padding:18px;background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:8px;text-align:center;">
        <span style="font-family:'Courier New',Courier,monospace;font-size:30px;font-weight:700;letter-spacing:8px;color:#0A2540;">${escapeHtml(code)}</span>
      </div>
      <p style="margin:0;font-size:12px;line-height:1.5;color:#64748B;">
        This code expires in <strong>10 minutes</strong> and can only be used once. If you did not request a password reset, please ignore this email or contact client support immediately.
      </p>
    `,
  });

  const textContent = `Aegis Online Bank - Password Recovery Verification Code\n\nYour 6-digit verification code is: ${code}\n\nThis code expires in 10 minutes and can only be used once.\nIf you did not request this, contact ${getSenderConfig().email}.`;

  const sendResult = await sendBrevoEmail({
    toEmail: resolvedEmail,
    subject: 'Aegis Online Bank — Password Recovery Verification Code',
    htmlContent,
    textContent,
  });

  if (!sendResult.ok) {
    return {
      status: sendResult.statusCode || 502,
      data: {
        success: false,
        error: sendResult.error || 'Unable to dispatch verification email right now.',
      },
    };
  }

  requestRateTracker.set(resolvedEmail, {
    count: rateEntry && rateEntry.windowEnd > now ? rateEntry.count + 1 : 1,
    windowEnd: rateEntry && rateEntry.windowEnd > now ? rateEntry.windowEnd : now + REQUEST_WINDOW_MS,
  });

  return {
    status: 200,
    data: {
      success: true,
      challengeToken,
      maskedEmail: maskEmailAddress(resolvedEmail),
      expiresInSeconds: OTP_TTL_MS / 1000,
      message: `A 6-digit verification code has been sent to ${maskEmailAddress(resolvedEmail)}. It expires in 10 minutes.`,
    },
  };
}

export async function handleVerifyRecoveryCode(body: {
  challengeToken?: string;
  code?: string;
}): Promise<{
  status: number;
  data: {
    success: boolean;
    verifiedEmail?: string;
    message?: string;
    error?: string;
  };
}> {
  const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken.trim() : '';
  const code = typeof body?.code === 'string' ? body.code.replace(/\D/g, '').trim() : '';

  if (!challengeToken || !/^\d{6}$/.test(code)) {
    return {
      status: 400,
      data: { success: false, error: 'Please enter the 6-digit verification code sent to your email.' },
    };
  }

  const now = Date.now();
  pruneMaps(now);

  const parts = challengeToken.split('.');
  if (parts.length !== 2) {
    return { status: 400, data: { success: false, error: 'Invalid verification session. Please request a new code.' } };
  }

  const [payloadB64, providedSig] = parts;
  const expectedSig = signChallengePayload(payloadB64);
  if (!safeEqualHex(providedSig, expectedSig)) {
    return { status: 400, data: { success: false, error: 'Verification session could not be validated. Please request a new code.' } };
  }

  let payload: OtpChallengePayload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as OtpChallengePayload;
  } catch {
    return { status: 400, data: { success: false, error: 'Invalid verification session.' } };
  }

  if (!payload.email || !payload.nonce || !payload.codeHash || !payload.exp) {
    return { status: 400, data: { success: false, error: 'Malformed verification session.' } };
  }

  if (now > payload.exp) {
    return {
      status: 400,
      data: { success: false, error: 'Verification code has expired (10-minute limit). Please request a new code.' },
    };
  }

  if (consumedNonces.has(payload.nonce)) {
    return {
      status: 400,
      data: { success: false, error: 'This verification code has already been used. Please request a new code.' },
    };
  }

  const attemptEntry = attemptTracker.get(payload.nonce);
  if (attemptEntry && attemptEntry.count >= MAX_VERIFY_ATTEMPTS) {
    return {
      status: 429,
      data: { success: false, error: 'Too many invalid code attempts. Please request a new verification code.' },
    };
  }

  const expectedCodeHash = hashVerificationCode(payload.email, payload.nonce, code);
  if (!safeEqualHex(expectedCodeHash, payload.codeHash)) {
    attemptTracker.set(payload.nonce, {
      count: (attemptEntry?.count || 0) + 1,
      expiresAt: payload.exp,
    });
    return {
      status: 400,
      data: { success: false, error: 'The 6-digit verification code is incorrect. Please check your email and try again.' },
    };
  }

  consumedNonces.set(payload.nonce, payload.exp);
  attemptTracker.delete(payload.nonce);

  return {
    status: 200,
    data: {
      success: true,
      verifiedEmail: payload.email,
      message: 'Verification code confirmed.',
    },
  };
}

// ==================== AUTHENTICATED TRANSACTIONAL EMAILS ====================
export type TransactionalEmailRequest =
  | {
      type: 'registration';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      idempotencyKey?: string;
    }
  | {
      type: 'deposit_confirmed';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      amount: number;
      currency?: string;
      reference: string;
      method?: string;
      balanceAfter?: number;
      status: string;
      transactionDate?: string;
      depositId?: string;
      txId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'deposit_cancelled';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      amount: number;
      currency?: string;
      reference: string;
      method?: string;
      reason?: string;
      status: string;
      transactionDate?: string;
      depositId?: string;
      txId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'withdrawal_confirmed';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      amount: number;
      currency?: string;
      reference: string;
      destination?: string;
      method?: string;
      reason?: string;
      status: string;
      transactionDate?: string;
      withdrawalId?: string;
      txId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'withdrawal_cancelled';
      toEmail: string;
      fullName: string;
      accountNumber: string;
      amount: number;
      currency?: string;
      reference: string;
      destination?: string;
      method?: string;
      balanceAfter?: number;
      reason?: string;
      status: string;
      transactionDate?: string;
      withdrawalId?: string;
      txId?: string;
      idempotencyKey?: string;
    }
  | {
      type: 'security_alert';
      toEmail: string;
      fullName?: string;
      accountNumber?: string;
      title: string;
      message: string;
      idempotencyKey?: string;
    };

const DEDUP_TTL_MS = 30 * 60 * 1000; // 30 minutes
const sentNotificationCache = new Map<string, { messageId?: string; expiresAt: number }>();
const inFlightNotificationMap = new Map<
  string,
  Promise<{ status: number; data: { success: boolean; messageId?: string; deduplicated?: boolean; error?: string } }>
>();

function pruneSentNotifications(now: number) {
  for (const [k, v] of sentNotificationCache.entries()) {
    if (v.expiresAt <= now) sentNotificationCache.delete(k);
  }
}

function buildCanonicalDedupKey(body: TransactionalEmailRequest, uid: string, toEmail: string): string | null {
  if (typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()) {
    return body.idempotencyKey.trim().slice(0, 140);
  }
  if (body.type === 'registration') {
    return `registration:${uid}:${toEmail}`;
  }
  if (body.type === 'deposit_confirmed' || body.type === 'deposit_cancelled') {
    const idPart = body.depositId || body.txId;
    return idPart ? `${body.type}:${idPart}` : null;
  }
  if (body.type === 'withdrawal_confirmed' || body.type === 'withdrawal_cancelled') {
    const idPart = body.withdrawalId || body.txId;
    return idPart ? `${body.type}:${idPart}` : null;
  }
  return null;
}

async function verifyIsActiveAdmin(uid: string, email: string | undefined, bearerToken: string): Promise<boolean> {
  if (email && PRIMARY_ADMIN_EMAILS.has(email.trim().toLowerCase())) {
    return true;
  }
  const adminDoc = await fetchFirestoreDocumentWithCallerToken('admins', uid, bearerToken);
  if (!adminDoc) return false;
  const status = extractFirestoreStringField(adminDoc, 'status');
  const tier = extractFirestoreStringField(adminDoc, 'tier');
  return status === 'active' && (tier === 'tier1' || tier === 'tier2');
}

function formatEmailTransactionDate(rawDate?: string): string {
  if (rawDate) {
    const parsed = new Date(rawDate);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toUTCString();
    }
  }
  return new Date().toUTCString();
}

async function verifyStoredRecordStatus(
  collections: string[],
  recordId: string | undefined,
  bearerToken: string,
  allowedStatuses: string[],
  expectedEmail?: string
): Promise<{ ok: boolean; error?: string }> {
  if (!recordId || !/^[a-zA-Z0-9_.-]+$/.test(recordId)) {
    return { ok: true };
  }
  for (const col of collections) {
    const docData = await fetchFirestoreDocumentWithCallerToken(col, recordId, bearerToken);
    if (docData) {
      const storedStatus = extractFirestoreStringField(docData, 'status');
      if (storedStatus && !allowedStatuses.includes(storedStatus)) {
        return {
          ok: false,
          error: `Transaction status mismatch: stored record is "${storedStatus}".`,
        };
      }
      if (expectedEmail) {
        let registeredEmail = extractFirestoreStringField(docData, 'userEmail').toLowerCase();
        if (!registeredEmail) {
          const userId = extractFirestoreStringField(docData, 'userId');
          if (userId) {
            const userDoc = await fetchFirestoreDocumentWithCallerToken('users', userId, bearerToken);
            registeredEmail = extractFirestoreStringField(userDoc, 'email').toLowerCase();
          }
        }
        if (registeredEmail && registeredEmail !== expectedEmail.toLowerCase()) {
          return {
            ok: false,
            error: 'Recipient email does not match the user’s registered account email.',
          };
        }
      }
      return { ok: true };
    }
  }
  return { ok: true };
}

export async function handleAuthenticatedEmailSend(
  authHeader: string | undefined,
  body: TransactionalEmailRequest
): Promise<{
  status: number;
  data: { success: boolean; messageId?: string; deduplicated?: boolean; error?: string };
}> {
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { status: 401, data: { success: false, error: 'Authentication required to send transactional notifications.' } };
  }

  let decoded: { uid: string; email?: string };
  try {
    const authService = getFirebaseAdminAuth();
    decoded = await authService.verifyIdToken(token);
  } catch {
    return { status: 401, data: { success: false, error: 'Invalid or expired authentication token.' } };
  }

  if (!body || typeof body !== 'object' || typeof body.type !== 'string') {
    return { status: 400, data: { success: false, error: 'Invalid email notification request.' } };
  }

  const callerEmail = (decoded.email || '').trim().toLowerCase();
  const toEmail = typeof body.toEmail === 'string' ? body.toEmail.trim().toLowerCase() : '';
  if (!isValidEmail(toEmail)) {
    return { status: 400, data: { success: false, error: 'Valid recipient email address is required.' } };
  }

  const now = Date.now();
  pruneSentNotifications(now);
  const dedupKey = buildCanonicalDedupKey(body, decoded.uid, toEmail);
  if (dedupKey) {
    const cached = sentNotificationCache.get(dedupKey);
    if (cached && cached.expiresAt > now) {
      return {
        status: 200,
        data: { success: true, deduplicated: true, messageId: cached.messageId },
      };
    }
    const existingPromise = inFlightNotificationMap.get(dedupKey);
    if (existingPromise) {
      return existingPromise;
    }
  }

  const executeSend = async (): Promise<{
    status: number;
    data: { success: boolean; messageId?: string; deduplicated?: boolean; error?: string };
  }> => {
    if (body.type === 'registration') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (callerEmail !== toEmail && !isAdmin) {
        return { status: 403, data: { success: false, error: 'Unauthorized registration confirmation target.' } };
      }

      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      if (!/^\d{10}$/.test(accountNumber)) {
        return { status: 400, data: { success: false, error: 'Valid 10-digit account number is required.' } };
      }

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Account Confirmation',
        heading: 'Welcome to Aegis Online Bank',
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, your permanent Aegis Online Bank profile has been successfully created and registered.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Account Number</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(accountNumber)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Registered Email</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;">${escapeHtml(toEmail)}</td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            You can now sign in using your email, username, or 10-digit account number. Never share your password or 4-digit security PIN.
          </p>
        `,
      });

      const textContent = `Welcome to Aegis Online Bank, ${fullName}.\n\nYour permanent account has been registered.\nAccount Number: ${accountNumber}\nRegistered Email: ${toEmail}\n\nKeep your password and 4-digit security PIN confidential.`;

      const res = await sendBrevoEmail({
        toEmail,
        toName: fullName,
        subject: `Welcome to Aegis Online Bank — Account ${accountNumber} Confirmed`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'deposit_confirmed') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (!isAdmin) {
        return { status: 403, data: { success: false, error: 'Administrator clearance required to issue deposit confirmations.' } };
      }

      const normalizedStatus = String(body.status || '').trim();
      if (normalizedStatus !== 'Approved' && normalizedStatus !== 'Completed') {
        return {
          status: 400,
          data: { success: false, error: 'Deposit confirmation emails can only be sent for Approved or Completed deposits.' },
        };
      }

      const amount = Number(body.amount);
      const reference = String(body.reference || '').trim().slice(0, 64);
      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const currency = String(body.currency || 'USD').trim().toUpperCase().slice(0, 10);
      const methodLabel = String(body.method || 'Bank Wire').replace(/_/g, ' ').trim().slice(0, 40);

      if (!Number.isFinite(amount) || amount <= 0 || !reference) {
        return { status: 400, data: { success: false, error: 'Valid deposit amount and transaction reference are required.' } };
      }

      const depCheck = await verifyStoredRecordStatus(
        ['deposits', 'payment_submissions'],
        body.depositId,
        token,
        ['Approved', 'Completed'],
        toEmail
      );
      if (!depCheck.ok) {
        return { status: 400, data: { success: false, error: depCheck.error } };
      }
      const txCheck = await verifyStoredRecordStatus(
        ['transactions'],
        body.txId,
        token,
        ['Approved', 'Completed'],
        toEmail
      );
      if (!txCheck.ok) {
        return { status: 400, data: { success: false, error: txCheck.error } };
      }

      const formattedAmount = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const formattedDate = formatEmailTransactionDate(body.transactionDate);
      const balanceRow =
        typeof body.balanceAfter === 'number' && Number.isFinite(body.balanceAfter)
          ? `<tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Available Balance</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;">$${escapeHtml(body.balanceAfter.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))} ${escapeHtml(currency)}</td>
            </tr>`
          : '';

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Deposit Confirmation',
        heading: 'Deposit Credited to Your Account',
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, your deposit has been verified and credited to your Aegis Online Bank account.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Credited Amount</td>
              <td style="padding:12px 16px;font-size:14px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#047857;text-align:right;border-bottom:1px solid #E2E8F0;">+$${escapeHtml(formattedAmount)} ${escapeHtml(currency)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Transaction Reference</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(reference)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Date</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(formattedDate)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Account Number</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(accountNumber || 'Primary Account')}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Settlement Channel</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(methodLabel)}</td>
            </tr>
            ${balanceRow}
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            You can view and print your official settlement advice anytime inside your Aegis Online Bank dashboard.
          </p>
        `,
      });

      const textContent = `Aegis Online Bank — Deposit Confirmed\n\nDear ${fullName},\nYour deposit of $${formattedAmount} ${currency} has been confirmed and credited.\nTransaction Reference: ${reference}\nDate: ${formattedDate}\nAccount Number: ${accountNumber}\nChannel: ${methodLabel}`;

      const res = await sendBrevoEmail({
        toEmail,
        toName: fullName,
        subject: `Deposit Confirmed: +$${formattedAmount} ${currency} (Ref: ${reference})`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'deposit_cancelled') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (!isAdmin) {
        return { status: 403, data: { success: false, error: 'Administrator clearance required to issue deposit notices.' } };
      }

      const normalizedStatus = String(body.status || '').trim();
      if (!['Cancelled', 'Rejected', 'Reversed'].includes(normalizedStatus)) {
        return {
          status: 400,
          data: { success: false, error: 'Deposit cancellation notices require Cancelled, Rejected, or Reversed status.' },
        };
      }

      const amount = Number(body.amount);
      const reference = String(body.reference || '').trim().slice(0, 64);
      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const currency = String(body.currency || 'USD').trim().toUpperCase().slice(0, 10);
      const methodLabel = String(body.method || 'Bank Wire').replace(/_/g, ' ').trim().slice(0, 40);
      const reason = String(body.reason || 'Deposit verification could not be completed.').trim().slice(0, 300);

      if (!Number.isFinite(amount) || amount <= 0 || !reference) {
        return { status: 400, data: { success: false, error: 'Valid deposit amount and transaction reference are required.' } };
      }

      const depCheck = await verifyStoredRecordStatus(
        ['deposits', 'payment_submissions'],
        body.depositId,
        token,
        ['Cancelled', 'Rejected', 'Reversed'],
        toEmail
      );
      if (!depCheck.ok) {
        return { status: 400, data: { success: false, error: depCheck.error } };
      }
      const txCheck = await verifyStoredRecordStatus(
        ['transactions'],
        body.txId,
        token,
        ['Cancelled', 'Rejected', 'Reversed'],
        toEmail
      );
      if (!txCheck.ok) {
        return { status: 400, data: { success: false, error: txCheck.error } };
      }

      const formattedAmount = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const formattedDate = formatEmailTransactionDate(body.transactionDate);
      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Deposit Status Notice',
        heading: `Deposit Request ${normalizedStatus}`,
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, your deposit submission has been reviewed and marked as <strong>${escapeHtml(normalizedStatus)}</strong>.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Deposit Amount</td>
              <td style="padding:12px 16px;font-size:14px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#B91C1C;text-align:right;border-bottom:1px solid #E2E8F0;">$${escapeHtml(formattedAmount)} ${escapeHtml(currency)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Status</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;color:#B91C1C;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(normalizedStatus)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Transaction Reference</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(reference)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Date</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(formattedDate)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Account Number</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(accountNumber || 'Primary Account')}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Reason</td>
              <td style="padding:12px 16px;font-size:13px;color:#1E293B;text-align:right;">${escapeHtml(reason)}</td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            Settlement Channel: ${escapeHtml(methodLabel)}. If you believe this decision requires review, please contact Aegis Client Support at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Aegis Online Bank — Deposit ${normalizedStatus}\n\nDear ${fullName},\nYour deposit of $${formattedAmount} ${currency} (Ref: ${reference}) on ${formattedDate} has been marked as ${normalizedStatus}.\nReason: ${reason}\nAccount Number: ${accountNumber}`;

      const res = await sendBrevoEmail({
        toEmail,
        toName: fullName,
        subject: `Deposit ${normalizedStatus}: $${formattedAmount} ${currency} (Ref: ${reference})`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'withdrawal_confirmed') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (!isAdmin) {
        return { status: 403, data: { success: false, error: 'Administrator clearance required to issue withdrawal confirmations.' } };
      }

      const normalizedStatus = String(body.status || '').trim();
      if (normalizedStatus !== 'Approved' && normalizedStatus !== 'Completed') {
        return {
          status: 400,
          data: { success: false, error: 'Withdrawal confirmation emails can only be sent for Approved or Completed withdrawals.' },
        };
      }

      const amount = Number(body.amount);
      const reference = String(body.reference || '').trim().slice(0, 64);
      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const currency = String(body.currency || 'USD').trim().toUpperCase().slice(0, 10);
      const methodLabel = String(body.method || 'Bank Wire').replace(/_/g, ' ').trim().slice(0, 40);
      const destination = String(body.destination || 'Designated Beneficiary').trim().slice(0, 160);

      if (!Number.isFinite(amount) || amount <= 0 || !reference) {
        return { status: 400, data: { success: false, error: 'Valid withdrawal amount and reference are required.' } };
      }

      const wdCheck = await verifyStoredRecordStatus(
        ['withdrawals'],
        body.withdrawalId,
        token,
        ['Approved', 'Completed'],
        toEmail
      );
      if (!wdCheck.ok) {
        return { status: 400, data: { success: false, error: wdCheck.error } };
      }
      const txCheck = await verifyStoredRecordStatus(
        ['transactions'],
        body.txId,
        token,
        ['Approved', 'Completed'],
        toEmail
      );
      if (!txCheck.ok) {
        return { status: 400, data: { success: false, error: txCheck.error } };
      }

      const formattedAmount = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const formattedDate = formatEmailTransactionDate(body.transactionDate);
      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Withdrawal Confirmation',
        heading: 'Withdrawal Approved & Processed',
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, your withdrawal request has been authorized and disbursed from your Aegis Online Bank account.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Disbursed Amount</td>
              <td style="padding:12px 16px;font-size:14px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">-$${escapeHtml(formattedAmount)} ${escapeHtml(currency)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Status</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;color:#047857;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(normalizedStatus)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Reference ID</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(reference)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Date</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(formattedDate)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Destination</td>
              <td style="padding:12px 16px;font-size:13px;color:#1E293B;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(destination)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Account / Channel</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;">${escapeHtml(accountNumber || 'Primary')} • ${escapeHtml(methodLabel)}</td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            If you did not authorize this disbursement, please contact Aegis Client Support immediately at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Aegis Online Bank — Withdrawal Approved\n\nDear ${fullName},\nYour withdrawal of $${formattedAmount} ${currency} to ${destination} on ${formattedDate} has been approved and processed.\nReference: ${reference}\nAccount Number: ${accountNumber}\nChannel: ${methodLabel}`;

      const res = await sendBrevoEmail({
        toEmail,
        toName: fullName,
        subject: `Withdrawal Approved: -$${formattedAmount} ${currency} (Ref: ${reference})`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'withdrawal_cancelled') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (!isAdmin) {
        return { status: 403, data: { success: false, error: 'Administrator clearance required to issue withdrawal notices.' } };
      }

      const normalizedStatus = String(body.status || '').trim();
      if (!['Cancelled', 'Rejected', 'Reversed'].includes(normalizedStatus)) {
        return {
          status: 400,
          data: { success: false, error: 'Withdrawal cancellation notices require Cancelled, Rejected, or Reversed status.' },
        };
      }

      const amount = Number(body.amount);
      const reference = String(body.reference || '').trim().slice(0, 64);
      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const currency = String(body.currency || 'USD').trim().toUpperCase().slice(0, 10);
      const methodLabel = String(body.method || 'Bank Wire').replace(/_/g, ' ').trim().slice(0, 40);
      const destination = String(body.destination || 'Designated Beneficiary').trim().slice(0, 160);
      const reason = String(body.reason || 'Withdrawal cancelled; reserved funds returned to your available balance.').trim().slice(0, 300);

      if (!Number.isFinite(amount) || amount <= 0 || !reference) {
        return { status: 400, data: { success: false, error: 'Valid withdrawal amount and reference are required.' } };
      }

      const wdCheck = await verifyStoredRecordStatus(
        ['withdrawals'],
        body.withdrawalId,
        token,
        ['Cancelled', 'Rejected', 'Reversed'],
        toEmail
      );
      if (!wdCheck.ok) {
        return { status: 400, data: { success: false, error: wdCheck.error } };
      }
      const txCheck = await verifyStoredRecordStatus(
        ['transactions'],
        body.txId,
        token,
        ['Cancelled', 'Rejected', 'Reversed'],
        toEmail
      );
      if (!txCheck.ok) {
        return { status: 400, data: { success: false, error: txCheck.error } };
      }

      const formattedAmount = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const formattedDate = formatEmailTransactionDate(body.transactionDate);
      const balanceRow =
        typeof body.balanceAfter === 'number' && Number.isFinite(body.balanceAfter)
          ? `<tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-top:1px solid #E2E8F0;">Restored Available Balance</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#047857;text-align:right;border-top:1px solid #E2E8F0;">$${escapeHtml(body.balanceAfter.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))} ${escapeHtml(currency)}</td>
            </tr>`
          : '';

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Withdrawal Status Notice',
        heading: `Withdrawal ${normalizedStatus} & Funds Returned`,
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, your withdrawal request has been marked as <strong>${escapeHtml(normalizedStatus)}</strong> and any reserved funds have been returned to your account balance.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Withdrawal Amount</td>
              <td style="padding:12px 16px;font-size:14px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#B91C1C;text-align:right;border-bottom:1px solid #E2E8F0;">$${escapeHtml(formattedAmount)} ${escapeHtml(currency)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Status</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;color:#B91C1C;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(normalizedStatus)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Reference ID</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(reference)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Date</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(formattedDate)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Destination</td>
              <td style="padding:12px 16px;font-size:13px;color:#1E293B;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(destination)} (${escapeHtml(methodLabel)})</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Reason</td>
              <td style="padding:12px 16px;font-size:13px;color:#1E293B;text-align:right;">${escapeHtml(reason)}</td>
            </tr>
            ${balanceRow}
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            Account Number: ${escapeHtml(accountNumber || 'Primary Account')}. For assistance, contact Aegis Client Support at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Aegis Online Bank — Withdrawal ${normalizedStatus}\n\nDear ${fullName},\nYour withdrawal of $${formattedAmount} ${currency} (Ref: ${reference}) on ${formattedDate} was marked as ${normalizedStatus}.\nReason: ${reason}\nAccount Number: ${accountNumber}`;

      const res = await sendBrevoEmail({
        toEmail,
        toName: fullName,
        subject: `Withdrawal ${normalizedStatus}: $${formattedAmount} ${currency} (Ref: ${reference})`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'security_alert') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (callerEmail !== toEmail && !isAdmin) {
        return { status: 403, data: { success: false, error: 'Unauthorized security notification target.' } };
      }

      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const title = String(body.title || 'Account Security Notification').trim().slice(0, 140);
      const message = String(body.message || '').trim().slice(0, 1000);
      if (!message) {
        return { status: 400, data: { success: false, error: 'Security notification message is required.' } };
      }

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Security Alert',
        heading: title,
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}${accountNumber ? ` (Account: <strong>${escapeHtml(accountNumber)}</strong>)` : ''},
          </p>
          <div style="margin:14px 0;padding:16px;background-color:#F8FAFC;border-left:4px solid #0A2540;border-radius:6px;font-size:13px;line-height:1.6;color:#1E293B;">
            ${escapeHtml(message)}
          </div>
          <p style="margin:12px 0 0 0;font-size:12px;line-height:1.6;color:#475569;">
            Timestamp: ${escapeHtml(new Date().toUTCString())}<br/>
            If you did not authorize this change, please contact Aegis Client Support immediately at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Aegis Online Bank — ${title}\n\nDear ${fullName},\n\n${message}\n\nTimestamp: ${new Date().toUTCString()}\nIf you did not authorize this change, contact ${getSenderConfig().email} immediately.`;

      const res = await sendBrevoEmail({
        toEmail,
        toName: fullName,
        subject: `Aegis Security Notice: ${title}`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    return { status: 400, data: { success: false, error: 'Unsupported transactional email type.' } };
  };

  if (!dedupKey) {
    return executeSend();
  }

  const sendPromise = executeSend()
    .then((result) => {
      if (result.data.success) {
        sentNotificationCache.set(dedupKey, {
          messageId: result.data.messageId,
          expiresAt: Date.now() + DEDUP_TTL_MS,
        });
      }
      return result;
    })
    .finally(() => {
      inFlightNotificationMap.delete(dedupKey);
    });

  inFlightNotificationMap.set(dedupKey, sendPromise);
  return sendPromise;
}
