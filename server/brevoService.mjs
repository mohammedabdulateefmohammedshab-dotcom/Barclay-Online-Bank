import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';

export const DEFAULT_SENDER_EMAIL = 'barclaysbanking47@gmail.com';
export const DEFAULT_SENDER_NAME = 'Barclay Online Bank';
const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_VERIFY_ATTEMPTS = 5;
const REQUEST_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;

const PRIMARY_ADMIN_EMAILS = new Set([
  'barclaysbanking47@gmail.com',
  'mohammedabdulateefmohammedshab@gmail.com',
]);

let cachedFirebaseConfig = null;

const FALLBACK_FIREBASE_CONFIG = {
  projectId: 'gen-lang-client-0959078764',
  firestoreDatabaseId: 'ai-studio-16c911ef-cd43-454a-ab00-7ca47856ae6b',
};

export function getFirebaseConfig() {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw);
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

let cachedAdminApp = null;
let cachedAdminCredentialMode = 'adc';
let cachedFirebaseAuthStatus = null;

function normalizePrivateKeyPem(rawKey) {
  let key = String(rawKey || '').trim().replace(/^["']|["']$/g, '');
  key = key.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n');
  const match = key.match(/(-----BEGIN [A-Z0-9 ]+-----)([\s\S]+?)(-----END [A-Z0-9 ]+-----)/);
  if (match) {
    const [, header, body, footer] = match;
    const compactBody = body.replace(/\s+/g, '');
    const wrappedBody = compactBody.match(/.{1,64}/g)?.join('\n') || compactBody;
    return `${header}\n${wrappedBody}\n${footer}\n`;
  }
  return key;
}

function getFirebaseAdminCredentialState() {
  const rawServiceAccount = (process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '').trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const rawPrivateKey = (process.env.FIREBASE_PRIVATE_KEY || '').trim();
  const hasJson = Boolean(rawServiceAccount && rawServiceAccount !== 'MY_FIREBASE_SERVICE_ACCOUNT_KEY');
  const hasSplit = Boolean(
    clientEmail &&
      rawPrivateKey &&
      clientEmail !== 'MY_FIREBASE_CLIENT_EMAIL' &&
      rawPrivateKey !== 'MY_FIREBASE_PRIVATE_KEY'
  );
  return {
    hasJson,
    hasSplit,
    configured: hasJson || hasSplit,
  };
}

function resolveServiceAccountFields() {
  const { projectId } = getFirebaseConfig();
  const rawServiceAccount = (process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '').trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const rawPrivateKey = (process.env.FIREBASE_PRIVATE_KEY || '').trim();
  let lastCredError = null;

  if (rawServiceAccount && rawServiceAccount !== 'MY_FIREBASE_SERVICE_ACCOUNT_KEY') {
    try {
      let normalizedJson =
        (rawServiceAccount.startsWith("'") && rawServiceAccount.endsWith("'")) ||
        (rawServiceAccount.startsWith('"') && rawServiceAccount.endsWith('"'))
          ? rawServiceAccount.slice(1, -1)
          : rawServiceAccount;
      if (!normalizedJson.trim().startsWith('{')) {
        try {
          const decoded = Buffer.from(normalizedJson.trim(), 'base64').toString('utf8');
          if (decoded.trim().startsWith('{')) {
            normalizedJson = decoded;
          }
        } catch {
          // Keep original string for standard JSON parse error message
        }
      }
      const parsedCreds = JSON.parse(normalizedJson);
      if (parsedCreds && typeof parsedCreds === 'object' && parsedCreds.private_key && parsedCreds.client_email) {
        return {
          mode: 'service_account_json',
          projectId: parsedCreds.project_id || projectId,
          clientEmail: String(parsedCreds.client_email).trim(),
          privateKey: normalizePrivateKeyPem(parsedCreds.private_key),
          rawCreds: {
            ...parsedCreds,
            private_key: normalizePrivateKeyPem(parsedCreds.private_key),
          },
        };
      }
      lastCredError = 'FIREBASE_SERVICE_ACCOUNT_KEY JSON is missing client_email or private_key.';
    } catch (err) {
      lastCredError = err instanceof Error ? err.message : 'FIREBASE_SERVICE_ACCOUNT_KEY is invalid JSON.';
    }
  }

  if (
    clientEmail &&
    rawPrivateKey &&
    clientEmail !== 'MY_FIREBASE_CLIENT_EMAIL' &&
    rawPrivateKey !== 'MY_FIREBASE_PRIVATE_KEY'
  ) {
    const cleanClientEmail = clientEmail.replace(/^["']|["']$/g, '').trim();
    const cleanPrivateKey = normalizePrivateKeyPem(rawPrivateKey);
    if (!cleanPrivateKey.includes('BEGIN ') || !cleanClientEmail.includes('@')) {
      lastCredError = 'FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY format is invalid.';
    } else {
      return {
        mode: 'split_env_vars',
        projectId,
        clientEmail: cleanClientEmail,
        privateKey: cleanPrivateKey,
        rawCreds: {
          projectId,
          clientEmail: cleanClientEmail,
          privateKey: cleanPrivateKey,
        },
      };
    }
  }

  if (lastCredError) {
    throw new Error(lastCredError);
  }

  return {
    mode: 'adc',
    projectId,
    clientEmail: null,
    privateKey: null,
    rawCreds: null,
  };
}

let cachedServiceAccessToken = null;

async function fetchServiceAccountAccessToken(clientEmail, privateKey) {
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    cachedServiceAccessToken &&
    cachedServiceAccessToken.clientEmail === clientEmail &&
    cachedServiceAccessToken.expiresAtSec > nowSec + 60
  ) {
    return cachedServiceAccessToken.token;
  }

  const headerB64 = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' }), 'utf8').toString('base64url');
  const claimsB64 = Buffer.from(
    JSON.stringify({
      iss: clientEmail,
      scope:
        'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/userinfo.email',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    }),
    'utf8'
  ).toString('base64url');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${headerB64}.${claimsB64}`);
  signer.end();
  const signatureB64 = signer.sign(privateKey).toString('base64url');
  const assertion = `${headerB64}.${claimsB64}.${signatureB64}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });
  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson?.access_token) {
    const errMsg =
      tokenJson?.error_description ||
      tokenJson?.error ||
      `Unable to obtain Google OAuth access token (HTTP ${tokenRes.status}).`;
    console.error('[Auth] Service account OAuth token exchange failed:', {
      status: tokenRes.status,
      error: tokenJson?.error || 'oauth_error',
      description: errMsg,
    });
    const err = new Error(errMsg);
    err.code = 'auth/invalid-credential';
    err.httpStatus = tokenRes.status;
    throw err;
  }

  cachedServiceAccessToken = {
    clientEmail,
    token: tokenJson.access_token,
    expiresAtSec: nowSec + Number(tokenJson.expires_in || 3600),
  };
  return tokenJson.access_token;
}

function mapIdentityToolkitError(msg, httpStatus, fallbackLabel) {
  const err = new Error(msg || `${fallbackLabel} failed (HTTP ${httpStatus}).`);
  err.httpStatus = httpStatus;
  if (/USER_NOT_FOUND|EMAIL_NOT_FOUND/i.test(msg)) {
    err.code = 'auth/user-not-found';
  } else if (/WEAK_PASSWORD|INVALID_PASSWORD|INVALID_NEW_PASSWORD/i.test(msg)) {
    err.code = 'auth/weak-password';
  } else if (/OPERATION_NOT_ALLOWED|PASSWORD_LOGIN_DISABLED/i.test(msg)) {
    err.code = 'auth/operation-not-allowed';
  } else if (/PERMISSION_DENIED|INSUFFICIENT_PERMISSION|FORBIDDEN|UNAUTHORIZED/i.test(msg)) {
    err.code = 'auth/insufficient-permission';
  }
  return err;
}

function createIdentityToolkitRestClient(projectId, clientEmail, privateKey) {
  const baseUrl = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}`;

  return {
    async getUserByEmail(email) {
      const accessToken = await fetchServiceAccountAccessToken(clientEmail, privateKey);
      const res = await fetch(`${baseUrl}/accounts:lookup`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: [email] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error?.message || `Identity Toolkit lookup failed (HTTP ${res.status}).`;
        throw mapIdentityToolkitError(msg, res.status, 'Identity Toolkit lookup');
      }
      const user = Array.isArray(data?.users) ? data.users[0] : null;
      if (!user?.localId) {
        const err = new Error('There is no user record corresponding to the provided identifier.');
        err.code = 'auth/user-not-found';
        throw err;
      }
      return { uid: user.localId, email: user.email };
    },
    async updateUser(uid, props) {
      const accessToken = await fetchServiceAccountAccessToken(clientEmail, privateKey);
      const res = await fetch(`${baseUrl}/accounts:update`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ localId: uid, ...props }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.error?.message || `Identity Toolkit update failed (HTTP ${res.status}).`;
        throw mapIdentityToolkitError(msg, res.status, 'Identity Toolkit update');
      }
      if (!data?.localId) {
        const err = new Error('Identity Toolkit update returned no user identifier.');
        err.code = 'auth/user-not-found';
        throw err;
      }
      return { uid: data.localId };
    },
  };
}

async function getFirebaseAdminAuth() {
  const fields = resolveServiceAccountFields();
  cachedAdminCredentialMode = fields.mode;

  // Prefer the zero-dependency Identity Toolkit v1 REST client whenever explicit service-account credentials
  // are configured, avoiding CommonJS/ESM loader issues (ERR_REQUIRE_ESM in jwks-rsa/jose) on serverless runtimes.
  if (fields.clientEmail && fields.privateKey) {
    return createIdentityToolkitRestClient(fields.projectId, fields.clientEmail, fields.privateKey);
  }

  if (process.env.VERCEL && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    const err = new Error(
      'Firebase Admin service account credentials (FIREBASE_SERVICE_ACCOUNT_KEY or FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) are not configured on the server.'
    );
    err.code = 'auth/missing-admin-credentials';
    throw err;
  }

  try {
    const [{ getApps, getApp, initializeApp, cert }, { getAuth: getAdminAuth }] = await Promise.all([
      import('firebase-admin/app'),
      import('firebase-admin/auth'),
    ]);

    if (cachedAdminApp) {
      return getAdminAuth(cachedAdminApp);
    }
    if (getApps().length > 0) {
      cachedAdminApp = getApp();
      return getAdminAuth(cachedAdminApp);
    }

    const options = fields.rawCreds
      ? { credential: cert(fields.rawCreds), projectId: fields.projectId }
      : { projectId: fields.projectId };
    cachedAdminApp = initializeApp(options);
    return getAdminAuth(cachedAdminApp);
  } catch (adminSdkErr) {
    const rawMsg = adminSdkErr instanceof Error ? adminSdkErr.message : String(adminSdkErr || '');
    const errCode = typeof adminSdkErr?.code === 'string' ? adminSdkErr.code : '';
    if (errCode === 'ERR_REQUIRE_ESM' || /ERR_REQUIRE_ESM|Could not load the default credentials/i.test(rawMsg)) {
      const err = new Error(
        `Firebase Admin SDK unavailable without explicit service account credentials (${errCode || rawMsg}).`
      );
      err.code = 'auth/missing-admin-credentials';
      throw err;
    }
    throw adminSdkErr;
  }
}

export async function verifyFirebaseAdminAuthConfiguration(forceRefresh = false) {
  const credState = getFirebaseAdminCredentialState();
  const firebaseAdminConfigured = credState.configured;
  const fallbackMode = credState.hasJson ? 'service_account_json' : credState.hasSplit ? 'split_env_vars' : 'adc';
  const now = Date.now();

  if (!forceRefresh && cachedFirebaseAuthStatus && now - cachedFirebaseAuthStatus.checkedAt < 60_000) {
    return {
      firebaseAdminConfigured,
      firebaseAdminCredentialMode: cachedAdminCredentialMode || fallbackMode,
      firebaseAuthVerified: cachedFirebaseAuthStatus.firebaseAuthVerified,
      ...(cachedFirebaseAuthStatus.error ? { firebaseAuthError: cachedFirebaseAuthStatus.error } : {}),
    };
  }

  try {
    const adminAuth = await getFirebaseAdminAuth();
    await adminAuth.getUserByEmail('healthcheck-nonexistent-0000@example.invalid');
    cachedFirebaseAuthStatus = { checkedAt: now, firebaseAuthVerified: true };
    return {
      firebaseAdminConfigured,
      firebaseAdminCredentialMode: cachedAdminCredentialMode,
      firebaseAuthVerified: true,
    };
  } catch (err) {
    const errCode = typeof err?.code === 'string' ? err.code : '';
    if (errCode === 'auth/user-not-found') {
      cachedFirebaseAuthStatus = { checkedAt: now, firebaseAuthVerified: true };
      return {
        firebaseAdminConfigured,
        firebaseAdminCredentialMode: cachedAdminCredentialMode,
        firebaseAuthVerified: true,
      };
    }

    const rawMsg = err instanceof Error ? err.message : 'Unable to verify Firebase Admin Auth access.';
    const safeMsg = rawMsg.replace(/-----BEGIN[^-]+-----[\s\S]*?-----END[^-]+-----/g, '[redacted-key]');
    console.warn('[Auth] Firebase Admin Auth verification check failed:', errCode || safeMsg);
    cachedFirebaseAuthStatus = {
      checkedAt: now,
      firebaseAuthVerified: false,
      error: errCode ? `${errCode}: ${safeMsg}` : safeMsg,
    };
    return {
      firebaseAdminConfigured,
      firebaseAdminCredentialMode: cachedAdminCredentialMode || fallbackMode,
      firebaseAuthVerified: false,
      firebaseAuthError: cachedFirebaseAuthStatus.error,
    };
  }
}

let cachedGoogleCerts = null;
let cachedGoogleCertsExpiresAt = 0;

async function fetchGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedGoogleCerts && now < cachedGoogleCertsExpiresAt) {
    return cachedGoogleCerts;
  }

  const res = await fetch(GOOGLE_SECURETOKEN_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Unable to fetch Firebase public keys (HTTP ${res.status}).`);
  }
  const certs = await res.json();
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 60 * 60 * 1000;
  cachedGoogleCerts = certs;
  cachedGoogleCertsExpiresAt = now + Math.max(60_000, maxAgeMs);
  return certs;
}

export async function verifyFirebaseIdToken(idToken) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error('Malformed Firebase ID token.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

  if (header?.alg !== 'RS256' || typeof header?.kid !== 'string' || !header.kid) {
    throw new Error('Invalid Firebase ID token header.');
  }

  const { projectId } = getFirebaseConfig();
  if (!projectId) {
    throw new Error('Firebase project configuration is unavailable.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload?.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload?.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Firebase ID token issued-at claim is invalid.');
  }
  if (typeof payload?.auth_time === 'number' && payload.auth_time > nowSec + 300) {
    throw new Error('Firebase ID token auth_time claim is invalid.');
  }
  if (payload?.aud !== projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload?.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (typeof payload?.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    throw new Error('Firebase ID token subject is invalid.');
  }

  let certs = await fetchGooglePublicCerts(false);
  let certPem = certs?.[header.kid];
  if (!certPem) {
    certs = await fetchGooglePublicCerts(true);
    certPem = certs?.[header.kid];
  }
  if (typeof certPem !== 'string' || !certPem.includes('BEGIN CERTIFICATE')) {
    throw new Error('Matching Firebase signing certificate not found.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = Buffer.from(sigB64, 'base64url');
  if (!verifier.verify(certPem, sigBuf)) {
    throw new Error('Firebase ID token signature verification failed.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
  };
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && email.length <= 254;
}

function getGmailUser() {
  const raw = (process.env.GMAIL_USER || '').trim();
  if (!raw || raw === 'MY_GMAIL_USER') return '';
  return raw;
}

function getGmailAppPassword() {
  const raw = (process.env.GMAIL_APP_PASSWORD || process.env.GMAIL_APP_PAS || '').trim();
  if (!raw || raw === 'MY_GMAIL_APP_PASSWORD' || raw === 'MY_GMAIL_APP_PAS') return '';
  return raw.replace(/\s+/g, '');
}

// Ephemeral fallback ensures HMAC works within a process if OTP_SIGNING_SECRET is omitted,
// while deriving from Gmail SMTP credentials + projectId keeps serverless cold instances aligned when configured.
const EPHEMERAL_HMAC_SEED = crypto.randomBytes(32).toString('hex');

function getHmacSecret() {
  if (process.env.OTP_SIGNING_SECRET?.trim()) {
    return process.env.OTP_SIGNING_SECRET.trim();
  }
  const gmailUser = getGmailUser();
  const gmailAppPass = getGmailAppPassword();
  const { projectId } = getFirebaseConfig();
  if (gmailAppPass) {
    return crypto
      .createHash('sha256')
      .update(`${gmailUser}:${gmailAppPass}:${projectId}:barclay-otp-v1`)
      .digest('hex');
  }
  return EPHEMERAL_HMAC_SEED;
}

export async function getServerFirestoreAccessToken() {
  try {
    const fields = resolveServiceAccountFields();
    if (fields.clientEmail && fields.privateKey) {
      return await fetchServiceAccountAccessToken(fields.clientEmail, fields.privateKey);
    }
  } catch {
    // Fall through to null if service account credentials are not configured
  }
  return null;
}

export function getVapidSeedDigest() {
  const { projectId } = getFirebaseConfig();
  try {
    const fields = resolveServiceAccountFields();
    if (fields.privateKey) {
      return crypto
        .createHash('sha256')
        .update(`${fields.clientEmail || ''}:${fields.privateKey}:${projectId}:barclay-vapid-v1`)
        .digest('hex');
    }
  } catch {
    // Ignore invalid service account and fall back
  }
  const gmailPass = getGmailAppPassword();
  if (gmailPass) {
    return crypto
      .createHash('sha256')
      .update(`${getGmailUser()}:${gmailPass}:${projectId}:barclay-vapid-v1`)
      .digest('hex');
  }
  return crypto
    .createHash('sha256')
    .update(`${EPHEMERAL_HMAC_SEED}:${projectId}:barclay-vapid-v1`)
    .digest('hex');
}

const consumedNonces = new Map();
const consumedResetNonces = new Map();
const attemptTracker = new Map();
const requestRateTracker = new Map();

function pruneMaps(now) {
  for (const [k, exp] of consumedNonces.entries()) {
    if (exp <= now) consumedNonces.delete(k);
  }
  for (const [k, exp] of consumedResetNonces.entries()) {
    if (exp <= now) consumedResetNonces.delete(k);
  }
  for (const [k, entry] of attemptTracker.entries()) {
    if (entry.expiresAt <= now) attemptTracker.delete(k);
  }
  for (const [k, entry] of requestRateTracker.entries()) {
    if (entry.windowEnd <= now) requestRateTracker.delete(k);
  }
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isGmailSmtpConfigured() {
  const user = getGmailUser();
  const pass = getGmailAppPassword();
  return Boolean(isValidEmail(user) && pass);
}

export function isBrevoConfigured() {
  return isGmailSmtpConfigured();
}

function getConfiguredSenderEmail() {
  const gmailUser = getGmailUser();
  if (isValidEmail(gmailUser)) {
    return gmailUser.toLowerCase();
  }
  const fallback = (process.env.SENDER_EMAIL || DEFAULT_SENDER_EMAIL).trim();
  return isValidEmail(fallback) ? fallback.toLowerCase() : DEFAULT_SENDER_EMAIL;
}

function getSenderConfig() {
  const senderEmail = getConfiguredSenderEmail();
  const senderName =
    (process.env.SENDER_NAME || process.env.GMAIL_SENDER_NAME || DEFAULT_SENDER_NAME).trim() ||
    DEFAULT_SENDER_NAME;
  return { email: senderEmail, name: senderName };
}

let cachedTransporterKey = '';
let cachedTransporter = null;
let cachedSmtpStatus = null;

function getGmailTransporter() {
  const user = getGmailUser();
  const pass = getGmailAppPassword();
  if (!isValidEmail(user) || !pass) {
    return null;
  }

  const key = `${user}:${crypto.createHash('sha256').update(pass).digest('hex')}`;
  if (cachedTransporter && cachedTransporterKey === key) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user,
      pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  cachedTransporterKey = key;
  return cachedTransporter;
}

export async function verifyGmailSmtpConfiguration(forceRefresh = false) {
  const gmailUserRaw = getGmailUser();
  const gmailUserConfigured = isValidEmail(gmailUserRaw);
  const gmailAppPasswordConfigured = Boolean(getGmailAppPassword());
  const configuredEmail = getConfiguredSenderEmail();
  const configuredDomain = gmailUserConfigured ? gmailUserRaw.split('@')[1] || '' : '';

  if (!gmailUserConfigured || !gmailAppPasswordConfigured) {
    return {
      emailConfigured: false,
      provider: 'gmail_smtp',
      gmailUserConfigured,
      gmailAppPasswordConfigured,
      smtpVerified: false,
      senderAuthorized: false,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 465,
      activeSenderDomain: configuredDomain,
      error: !gmailUserConfigured
        ? 'GMAIL_USER is not configured or invalid.'
        : 'GMAIL_APP_PASSWORD (or GMAIL_APP_PAS) is not configured.',
    };
  }

  const now = Date.now();
  if (!forceRefresh && cachedSmtpStatus && now - cachedSmtpStatus.checkedAt < 60_000) {
    return {
      emailConfigured: true,
      provider: 'gmail_smtp',
      gmailUserConfigured: true,
      gmailAppPasswordConfigured: true,
      smtpVerified: cachedSmtpStatus.smtpVerified,
      senderAuthorized: cachedSmtpStatus.smtpVerified,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 465,
      activeSenderDomain: configuredEmail.split('@')[1] || configuredDomain,
      ...(cachedSmtpStatus.error ? { error: cachedSmtpStatus.error } : {}),
    };
  }

  try {
    const transporter = getGmailTransporter();
    if (!transporter) {
      throw new Error('Gmail SMTP transporter is unavailable.');
    }
    await transporter.verify();
    cachedSmtpStatus = {
      checkedAt: now,
      smtpVerified: true,
    };
    return {
      emailConfigured: true,
      provider: 'gmail_smtp',
      gmailUserConfigured: true,
      gmailAppPasswordConfigured: true,
      smtpVerified: true,
      senderAuthorized: true,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 465,
      activeSenderDomain: configuredEmail.split('@')[1] || configuredDomain,
    };
  } catch (err) {
    const safeMsg =
      err instanceof Error
        ? err.message.replace(/GMAIL_APP_PASSWORD|password=[^\s]+/gi, 'credentials')
        : 'Unable to verify Gmail SMTP connection.';
    console.warn('[Email] Gmail SMTP verification check failed:', safeMsg);
    cachedSmtpStatus = {
      checkedAt: now,
      smtpVerified: false,
      error: safeMsg,
    };
    return {
      emailConfigured: true,
      provider: 'gmail_smtp',
      gmailUserConfigured: true,
      gmailAppPasswordConfigured: true,
      smtpVerified: false,
      senderAuthorized: false,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 465,
      activeSenderDomain: configuredEmail.split('@')[1] || configuredDomain,
      error: safeMsg,
    };
  }
}

export async function verifyBrevoConfiguration(forceRefresh = false) {
  return verifyGmailSmtpConfiguration(forceRefresh);
}

export async function sendGmailEmail(params) {
  const gmailUser = getGmailUser();
  const gmailAppPassword = getGmailAppPassword();

  if (!isValidEmail(gmailUser) || !gmailAppPassword) {
    console.error('[Email] Gmail SMTP not configured (GMAIL_USER and GMAIL_APP_PASSWORD / GMAIL_APP_PAS required).');
    return {
      ok: false,
      statusCode: 503,
      error: 'Email service is not configured. Please add GMAIL_USER and GMAIL_APP_PASSWORD (or GMAIL_APP_PAS) to server environment variables.',
    };
  }

  const toEmail = String(params.toEmail || '').trim().toLowerCase();
  if (!isValidEmail(toEmail)) {
    console.error('[Email] Invalid recipient email address rejected.');
    return { ok: false, statusCode: 400, error: 'Recipient email address is invalid.' };
  }

  const transporter = getGmailTransporter();
  if (!transporter) {
    console.error('[Email] Unable to initialize Gmail SMTP transporter.');
    return {
      ok: false,
      statusCode: 503,
      error: 'Unable to initialize Gmail SMTP transporter.',
    };
  }

  const sender = getSenderConfig();
  const safeSenderName = sender.name.replace(/["\r\n]/g, '').trim() || DEFAULT_SENDER_NAME;
  const toName = (params.toName || '').replace(/["\r\n]/g, '').trim() || toEmail.split('@')[0];
  const safeSubject = String(params.subject || 'Barclay Online Bank Notification')
    .replace(/[\r\n]+/g, ' ')
    .trim();

  try {
    const info = await transporter.sendMail({
      from: `"${safeSenderName}" <${sender.email}>`,
      to: toName ? `"${toName}" <${toEmail}>` : toEmail,
      replyTo: sender.email,
      subject: safeSubject,
      html: params.htmlContent,
      text: params.textContent,
    });

    const messageId = typeof info?.messageId === 'string' ? info.messageId : undefined;
    console.log(`[Email] Dispatched "${safeSubject}" to ${maskEmailAddress(toEmail)} (messageId: ${messageId || 'n/a'})`);
    return {
      ok: true,
      messageId,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Unable to reach Gmail SMTP server.';
    const safeMsg = rawMsg.replace(/GMAIL_APP_PASSWORD|GMAIL_APP_PAS|password=[^\s]+/gi, 'credentials');
    console.error(`[Email] Gmail SMTP send failed for "${safeSubject}" -> ${maskEmailAddress(toEmail)}:`, safeMsg);
    return {
      ok: false,
      statusCode: 502,
      error: `Unable to dispatch transactional email via Gmail SMTP: ${safeMsg}`,
    };
  }
}

export async function sendBrevoEmail(params) {
  return sendGmailEmail(params);
}

function buildInstitutionalEmailHtml(options) {
  const sender = getSenderConfig();
  const footerLine =
    options.footerNote ||
    `This automated security and banking notice was sent by Barclay Online Bank. Never share verification codes or passwords with anyone. For assistance, contact ${sender.email}.`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:24px 12px;background-color:#F4F6F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">
    <tr>
      <td style="background-color:#0A2540;padding:20px 28px;color:#FFFFFF;">
        <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#93C5FD;">${escapeHtml(options.eyebrow)}</div>
        <div style="font-size:20px;font-weight:700;margin-top:4px;color:#FFFFFF;">Barclay Online Bank</div>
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
function extractFirestoreStringField(docData, field) {
  const val = docData?.fields?.[field]?.stringValue;
  return typeof val === 'string' ? val.trim() : '';
}

async function fetchFirestoreDocumentWithCallerToken(collectionName, docId, bearerToken) {
  const { projectId, firestoreDatabaseId } = getFirebaseConfig();
  if (!projectId || !/^[a-zA-Z0-9_.-]+$/.test(docId)) return null;
  const dbId = firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;

  const headers = {};
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  try {
    const res = await fetch(url, { headers });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function resolveEmailFromIdentifier(identifier) {
  const clean = String(identifier || '').trim();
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

// ==================== PASSWORD RECOVERY (6-DIGIT GMAIL SMTP OTP) ====================
function signChallengePayload(payloadB64) {
  return crypto.createHmac('sha256', getHmacSecret()).update(payloadB64).digest('hex');
}

function hashVerificationCode(email, nonce, code) {
  return crypto
    .createHmac('sha256', getHmacSecret())
    .update(`${email.toLowerCase()}:${nonce}:${code}`)
    .digest('hex');
}

function safeEqualHex(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function maskEmailAddress(email) {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(6, Math.max(2, local.length - 2)))}@${domain}`;
}

export async function handleSendRecoveryCode(body) {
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

  const payload = {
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
        We received a request to recover access to your Barclay Online Bank account (${escapeHtml(resolvedEmail)}).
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

  const textContent = `Barclay Online Bank - Password Recovery Verification Code\n\nYour 6-digit verification code is: ${code}\n\nThis code expires in 10 minutes and can only be used once.\nIf you did not request this, contact ${getSenderConfig().email}.`;

  let sendResult;
  try {
    sendResult = await sendGmailEmail({
      toEmail: resolvedEmail,
      subject: 'Barclay Online Bank — Password Recovery Verification Code',
      htmlContent,
      textContent,
    });
  } catch (err) {
    console.error('[Email] Unexpected error dispatching recovery code:', err instanceof Error ? err.message : err);
    return {
      status: 502,
      data: {
        success: false,
        error: 'Unable to dispatch verification email right now.',
      },
    };
  }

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

export async function handleVerifyRecoveryCode(body) {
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

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return { status: 400, data: { success: false, error: 'Invalid verification session.' } };
  }

  if (!payload?.email || !payload?.nonce || !payload?.codeHash || !payload?.exp) {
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

  const resetNonce = crypto.randomBytes(16).toString('hex');
  const resetExp = now + OTP_TTL_MS;
  const resetPayload = {
    email: payload.email,
    nonce: resetNonce,
    exp: resetExp,
    purpose: 'password_reset',
  };
  const resetPayloadB64 = Buffer.from(JSON.stringify(resetPayload), 'utf8').toString('base64url');
  const resetSig = signChallengePayload(resetPayloadB64);
  const resetToken = `${resetPayloadB64}.${resetSig}`;

  return {
    status: 200,
    data: {
      success: true,
      verifiedEmail: payload.email,
      resetToken,
      message: 'Verification code confirmed. Enter your new password below to update your account.',
    },
  };
}

export async function handleCompletePasswordReset(body) {
  const resetToken = typeof body?.resetToken === 'string' ? body.resetToken.trim() : '';
  const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

  if (!resetToken) {
    console.warn('[Auth] complete-password-reset rejected: missing resetToken.');
    return {
      status: 400,
      data: {
        success: false,
        errorCode: 'MISSING_RESET_TOKEN',
        error: 'Verification session missing. Please request a new 6-digit code.',
      },
    };
  }

  const hasLetters = /[a-zA-Z]/.test(newPassword);
  const hasNumbers = /[0-9]/.test(newPassword);
  const hasSpecial = /[!?. :/$&@#^*_\-+=]/.test(newPassword);
  if (!hasLetters || !hasNumbers || !hasSpecial || newPassword.length < 8 || newPassword.length > 128) {
    console.warn('[Auth] complete-password-reset rejected: password policy check failed.');
    return {
      status: 400,
      data: {
        success: false,
        errorCode: 'PASSWORD_POLICY_FAILED',
        error: 'Password must be 8–128 characters and include letters, numbers, and at least one special character.',
      },
    };
  }

  const now = Date.now();
  pruneMaps(now);

  const parts = resetToken.split('.');
  if (parts.length !== 2) {
    console.warn('[Auth] complete-password-reset rejected: malformed resetToken structure.');
    return {
      status: 400,
      data: {
        success: false,
        errorCode: 'MALFORMED_RESET_TOKEN',
        error: 'Invalid password reset session. Please verify a new 6-digit code.',
      },
    };
  }

  const [payloadB64, providedSig] = parts;
  const expectedSig = signChallengePayload(payloadB64);
  if (!safeEqualHex(providedSig, expectedSig)) {
    console.warn('[Auth] complete-password-reset rejected: HMAC signature mismatch.');
    return {
      status: 400,
      data: {
        success: false,
        errorCode: 'INVALID_RESET_SIGNATURE',
        error: 'Password reset authorization could not be verified. Please verify a new 6-digit code.',
      },
    };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    console.warn('[Auth] complete-password-reset rejected: invalid base64 JSON payload.');
    return {
      status: 400,
      data: {
        success: false,
        errorCode: 'INVALID_RESET_PAYLOAD',
        error: 'Invalid password reset session payload.',
      },
    };
  }

  if (
    payload?.purpose !== 'password_reset' ||
    !isValidEmail(payload?.email) ||
    typeof payload?.nonce !== 'string' ||
    !payload?.nonce ||
    typeof payload?.exp !== 'number'
  ) {
    console.warn('[Auth] complete-password-reset rejected: malformed reset payload claims.');
    return {
      status: 400,
      data: {
        success: false,
        errorCode: 'MALFORMED_RESET_CLAIMS',
        error: 'Malformed password reset authorization.',
      },
    };
  }

  if (now > payload.exp) {
    console.warn(`[Auth] complete-password-reset rejected: resetToken expired for ${maskEmailAddress(payload.email)}.`);
    return {
      status: 400,
      data: {
        success: false,
        errorCode: 'RESET_TOKEN_EXPIRED',
        error: 'Your password reset authorization has expired (10-minute limit). Please request a new code.',
      },
    };
  }

  if (consumedResetNonces.has(payload.nonce)) {
    console.warn(`[Auth] complete-password-reset rejected: resetToken already used for ${maskEmailAddress(payload.email)}.`);
    return {
      status: 400,
      data: {
        success: false,
        errorCode: 'RESET_TOKEN_USED',
        error: 'This password reset authorization has already been used. Please request a new 6-digit code.',
      },
    };
  }

  const targetEmail = payload.email.trim().toLowerCase();
  let stage = 'init_admin_auth';

  try {
    const adminAuth = await getFirebaseAdminAuth();
    stage = 'lookup_user';
    const userRecord = await adminAuth.getUserByEmail(targetEmail);
    stage = 'update_password';
    await adminAuth.updateUser(userRecord.uid, { password: newPassword });
    consumedResetNonces.set(payload.nonce, payload.exp);
    console.log(`[Auth] Password updated successfully via ${cachedAdminCredentialMode} for ${maskEmailAddress(targetEmail)} (uid: ${userRecord.uid}).`);

    const supportEmail = getSenderConfig().email;
    const htmlContent = buildInstitutionalEmailHtml({
      eyebrow: 'Account Security Confirmation',
      heading: 'Your Password Has Been Updated',
      bodyHtml: `
        <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
          This is a confirmation that the password for your <strong>Barclay Online Bank</strong> account (${escapeHtml(targetEmail)}) was successfully changed.
        </p>
        <p style="margin:0 0 14px 0;font-size:13px;line-height:1.6;color:#475569;">
          You can sign in immediately on <a href="https://barclay-online-banking.vercel.app/" style="color:#0052CC;font-weight:600;text-decoration:none;">Barclay Online Bank</a> using your new password.
        </p>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#64748B;">
          If you did not make this change, please contact Barclay Client Support immediately at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#0052CC;font-weight:600;text-decoration:none;">${escapeHtml(supportEmail)}</a>.
        </p>
      `,
      footerNote: `Barclay Online Bank — Security Notice. For assistance, contact ${supportEmail}.`,
    });

    const textContent = `Barclay Online Bank — Password Updated\n\nYour password for ${targetEmail} has been changed. You can now sign in at https://barclay-online-banking.vercel.app/.\nIf you did not authorize this change, contact ${supportEmail} immediately.`;

    sendGmailEmail({
      toEmail: targetEmail,
      subject: 'Barclay Online Bank — Your Password Has Been Updated',
      htmlContent,
      textContent,
    }).catch((mailErr) => {
      console.warn('[Auth] Non-blocking password update email failed:', mailErr instanceof Error ? mailErr.message : mailErr);
    });

    return {
      status: 200,
      data: {
        success: true,
        email: targetEmail,
        message: 'Your password has been updated. You can now sign in with your new password.',
      },
    };
  } catch (err) {
    const errCode = typeof err?.code === 'string' ? err.code : '';
    const rawMsg = err instanceof Error ? err.message : String(err || '');
    const safeMsg = rawMsg.replace(/-----BEGIN[^-]+-----[\s\S]*?-----END[^-]+-----/g, '[redacted-key]');
    const credState = getFirebaseAdminCredentialState();

    console.error('[Auth] handleCompletePasswordReset failed:', {
      stage,
      targetEmail: maskEmailAddress(targetEmail),
      code: errCode || undefined,
      httpStatus: typeof err?.httpStatus === 'number' ? err.httpStatus : undefined,
      credentialMode: cachedAdminCredentialMode,
      firebaseAdminConfigured: credState.configured,
      message: safeMsg,
    });

    if (errCode === 'auth/user-not-found') {
      return {
        status: 404,
        data: {
          success: false,
          errorCode: 'USER_NOT_FOUND',
          error: 'No authentication account found for this email address.',
        },
      };
    }

    if (errCode === 'auth/weak-password') {
      return {
        status: 400,
        data: {
          success: false,
          errorCode: 'WEAK_PASSWORD',
          error: 'Password does not meet security requirements. Please use at least 8 characters with letters, numbers, and a special character.',
        },
      };
    }

    if (
      errCode === 'auth/missing-admin-credentials' ||
      errCode === 'auth/insufficient-permission' ||
      errCode === 'auth/invalid-credential' ||
      errCode === 'ERR_REQUIRE_ESM' ||
      /ERR_REQUIRE_ESM|PERMISSION_DENIED|insufficient permission|Could not load the default credentials|credential|IAM/i.test(
        `${errCode} ${safeMsg}`
      )
    ) {
      return {
        status: 503,
        data: {
          success: false,
          errorCode: 'AUTH_ADMIN_UNAVAILABLE',
          error: 'Password reset service is temporarily unavailable. Please try again shortly or contact client support.',
        },
      };
    }

    return {
      status: 500,
      data: {
        success: false,
        errorCode: 'PASSWORD_UPDATE_FAILED',
        error: 'Unable to update your password right now. Please try again.',
      },
    };
  }
}

// ==================== AUTHENTICATED TRANSACTIONAL EMAILS ====================
const DEDUP_TTL_MS = 30 * 60 * 1000; // 30 minutes
const sentNotificationCache = new Map();
const inFlightNotificationMap = new Map();

function pruneSentNotifications(now) {
  for (const [k, v] of sentNotificationCache.entries()) {
    if (v.expiresAt <= now) sentNotificationCache.delete(k);
  }
}

function buildCanonicalDedupKey(body, uid, toEmail) {
  if (typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim()) {
    return body.idempotencyKey.trim().slice(0, 140);
  }
  if (body.type === 'registration') {
    return `registration:${uid}:${toEmail}`;
  }
  if (body.type === 'deposit_submitted' || body.type === 'deposit_confirmed' || body.type === 'deposit_cancelled') {
    const idPart = body.depositId || body.txId;
    return idPart ? `${body.type}:${idPart}` : null;
  }
  if (body.type === 'withdrawal_confirmed' || body.type === 'withdrawal_cancelled') {
    const idPart = body.withdrawalId || body.txId;
    return idPart ? `${body.type}:${idPart}` : null;
  }
  if (
    body.type === 'tier_upgrade_submitted' ||
    body.type === 'tier_upgrade_approved' ||
    body.type === 'tier_upgrade_rejected'
  ) {
    return body.requestId ? `${body.type}:${body.requestId}` : null;
  }
  if (body.type === 'account_suspended') {
    const target = body.userId || body.accountNumber || toEmail;
    return target ? `account_suspended:${target}` : null;
  }
  if (body.type === 'card_issued') {
    const cardRef = body.cardId || body.cardLast4;
    return cardRef ? `card_issued:${uid}:${cardRef}` : null;
  }
  return null;
}

async function verifyCallerMatchesEmail(uid, callerEmail, toEmail, bearerToken) {
  if (callerEmail && callerEmail === toEmail) {
    return true;
  }
  const userDoc = await fetchFirestoreDocumentWithCallerToken('users', uid, bearerToken);
  const storedEmail = extractFirestoreStringField(userDoc, 'email').toLowerCase();
  if (storedEmail && storedEmail === toEmail) {
    return true;
  }
  return verifyIsActiveAdmin(uid, callerEmail, bearerToken);
}

export async function verifyIsActiveAdmin(uid, email, bearerToken) {
  if (email && PRIMARY_ADMIN_EMAILS.has(email.trim().toLowerCase())) {
    return true;
  }
  const adminDoc = await fetchFirestoreDocumentWithCallerToken('admins', uid, bearerToken);
  if (!adminDoc) return false;
  const status = extractFirestoreStringField(adminDoc, 'status');
  const tier = extractFirestoreStringField(adminDoc, 'tier');
  return status === 'active' && (tier === 'tier1' || tier === 'tier2');
}

function formatEmailTransactionDate(rawDate) {
  if (rawDate) {
    const parsed = new Date(rawDate);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toUTCString();
    }
  }
  return new Date().toUTCString();
}

async function verifyStoredRecordStatus(collections, recordId, bearerToken, allowedStatuses, expectedEmail) {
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
        let registeredEmail = (
          extractFirestoreStringField(docData, 'userEmail') ||
          extractFirestoreStringField(docData, 'email')
        ).toLowerCase();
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

export async function handleAuthenticatedEmailSend(authHeader, body) {
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    console.warn('[Email] Rejected /api/email/send: missing Bearer token.');
    return { status: 401, data: { success: false, error: 'Authentication required to send transactional notifications.' } };
  }

  let decoded;
  try {
    decoded = await verifyFirebaseIdToken(token);
  } catch (err) {
    console.error('[Email] Firebase ID token verification failed:', err instanceof Error ? err.message : err);
    return { status: 401, data: { success: false, error: 'Invalid or expired authentication token.' } };
  }

  if (!body || typeof body !== 'object' || typeof body.type !== 'string') {
    console.warn('[Email] Rejected /api/email/send: invalid request body.');
    return { status: 400, data: { success: false, error: 'Invalid email notification request.' } };
  }

  const callerEmail = (decoded.email || '').trim().toLowerCase();
  const toEmail = typeof body.toEmail === 'string' ? body.toEmail.trim().toLowerCase() : '';
  if (!isValidEmail(toEmail)) {
    console.warn(`[Email] Rejected ${body.type}: invalid recipient email.`);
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

  const executeSend = async () => {
    try {
    if (body.type === 'registration') {
      const authorized = await verifyCallerMatchesEmail(decoded.uid, callerEmail, toEmail, token);
      if (!authorized) {
        console.warn(`[Email] Rejected registration email to ${maskEmailAddress(toEmail)}: caller uid ${decoded.uid} not authorized.`);
        return { status: 403, data: { success: false, error: 'Unauthorized registration confirmation target.' } };
      }

      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      if (!/^\d{10}$/.test(accountNumber)) {
        console.warn('[Email] Rejected registration email: invalid 10-digit account number.');
        return { status: 400, data: { success: false, error: 'Valid 10-digit account number is required.' } };
      }

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Account Confirmation',
        heading: 'Welcome to Barclay Online Bank',
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, your permanent Barclay Online Bank profile has been successfully created and registered.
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

      const textContent = `Welcome to Barclay Online Bank, ${fullName}.\n\nYour permanent account has been registered.\nAccount Number: ${accountNumber}\nRegistered Email: ${toEmail}\n\nKeep your password and 4-digit security PIN confidential.`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: `Welcome to Barclay Online Bank — Account ${accountNumber} Confirmed`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'deposit_submitted') {
      const authorized = await verifyCallerMatchesEmail(decoded.uid, callerEmail, toEmail, token);
      if (!authorized) {
        console.warn(`[Email] Rejected deposit_submitted email to ${maskEmailAddress(toEmail)}: caller uid ${decoded.uid} not authorized.`);
        return { status: 403, data: { success: false, error: 'Unauthorized deposit notification target.' } };
      }

      const amount = Number(body.amount);
      const reference = String(body.reference || body.depositId || '').trim().slice(0, 64);
      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const currency = String(body.currency || 'USD').trim().toUpperCase().slice(0, 10);
      const methodLabel = String(body.method || 'Bank Wire').replace(/_/g, ' ').trim().slice(0, 40);

      if (!Number.isFinite(amount) || amount <= 0 || !reference) {
        console.warn('[Email] Rejected deposit_submitted email: invalid amount or reference.');
        return { status: 400, data: { success: false, error: 'Valid deposit amount and transaction reference are required.' } };
      }

      const depCheck = await verifyStoredRecordStatus(
        ['deposits', 'payment_submissions'],
        body.depositId,
        token,
        ['Pending', 'Approved', 'Completed'],
        toEmail
      );
      if (!depCheck.ok) {
        console.warn(`[Email] Rejected deposit_submitted email: ${depCheck.error}`);
        return { status: 400, data: { success: false, error: depCheck.error } };
      }

      const formattedAmount = amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const formattedDate = formatEmailTransactionDate(body.transactionDate);
      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Deposit Notification',
        heading: 'Deposit Request Received — Pending Verification',
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, we have received your deposit submission for your Barclay Online Bank account. Our verification team will review and credit your balance once confirmed.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Deposit Amount</td>
              <td style="padding:12px 16px;font-size:14px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">$${escapeHtml(formattedAmount)} ${escapeHtml(currency)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Status</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;color:#B45309;text-align:right;border-bottom:1px solid #E2E8F0;">Pending Verification</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Transaction Reference</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(reference)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Submitted Date</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(formattedDate)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Account Number</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(accountNumber || 'Primary Account')}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Settlement Channel</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;">${escapeHtml(methodLabel)}</td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            You will receive another confirmation email automatically once your funds are credited. For assistance, contact Barclay Client Support at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — Deposit Request Received\n\nDear ${fullName},\nWe have received your deposit request of $${formattedAmount} ${currency} (Pending Verification).\nTransaction Reference: ${reference}\nDate: ${formattedDate}\nAccount Number: ${accountNumber}\nChannel: ${methodLabel}`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: `Deposit Request Received: $${formattedAmount} ${currency} (Ref: ${reference})`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'deposit_confirmed') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (!isAdmin) {
        console.warn(`[Email] Rejected deposit_confirmed: caller uid ${decoded.uid} (${maskEmailAddress(callerEmail || 'unknown')}) is not an active admin.`);
        return { status: 403, data: { success: false, error: 'Administrator clearance required to issue deposit confirmations.' } };
      }

      const normalizedStatus = String(body.status || '').trim();
      if (normalizedStatus !== 'Approved' && normalizedStatus !== 'Completed') {
        console.warn(`[Email] Rejected deposit_confirmed: invalid status "${normalizedStatus}".`);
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
        console.warn('[Email] Rejected deposit_confirmed: invalid deposit amount or reference.');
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
        console.warn(`[Email] Rejected deposit_confirmed (depositId: ${body.depositId}): ${depCheck.error}`);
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
        console.warn(`[Email] Rejected deposit_confirmed (txId: ${body.txId}): ${txCheck.error}`);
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
            Dear ${escapeHtml(fullName)}, your deposit has been verified and credited to your Barclay Online Bank account.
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
            You can view and print your official settlement advice anytime inside your Barclay Online Bank dashboard.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — Deposit Confirmed\n\nDear ${fullName},\nYour deposit of $${formattedAmount} ${currency} has been confirmed and credited.\nTransaction Reference: ${reference}\nDate: ${formattedDate}\nAccount Number: ${accountNumber}\nChannel: ${methodLabel}`;

      const res = await sendGmailEmail({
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
            Settlement Channel: ${escapeHtml(methodLabel)}. If you believe this decision requires review, please contact Barclay Client Support at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — Deposit ${normalizedStatus}\n\nDear ${fullName},\nYour deposit of $${formattedAmount} ${currency} (Ref: ${reference}) on ${formattedDate} has been marked as ${normalizedStatus}.\nReason: ${reason}\nAccount Number: ${accountNumber}`;

      const res = await sendGmailEmail({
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
            Dear ${escapeHtml(fullName)}, your withdrawal request has been authorized and disbursed from your Barclay Online Bank account.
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
            If you did not authorize this disbursement, please contact Barclay Client Support immediately at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — Withdrawal Approved\n\nDear ${fullName},\nYour withdrawal of $${formattedAmount} ${currency} to ${destination} on ${formattedDate} has been approved and processed.\nReference: ${reference}\nAccount Number: ${accountNumber}\nChannel: ${methodLabel}`;

      const res = await sendGmailEmail({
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
            Account Number: ${escapeHtml(accountNumber || 'Primary Account')}. For assistance, contact Barclay Client Support at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — Withdrawal ${normalizedStatus}\n\nDear ${fullName},\nYour withdrawal of $${formattedAmount} ${currency} (Ref: ${reference}) on ${formattedDate} was marked as ${normalizedStatus}.\nReason: ${reason}\nAccount Number: ${accountNumber}`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: `Withdrawal ${normalizedStatus}: $${formattedAmount} ${currency} (Ref: ${reference})`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'tier_upgrade_submitted') {
      const authorized = await verifyCallerMatchesEmail(decoded.uid, callerEmail, toEmail, token);
      if (!authorized) {
        return { status: 403, data: { success: false, error: 'Unauthorized tier upgrade notification target.' } };
      }

      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const targetTier = String(body.targetTier || '').trim();
      if (targetTier !== 'Tier 2' && targetTier !== 'Tier 3') {
        return { status: 400, data: { success: false, error: 'Valid target tier (Tier 2 or Tier 3) is required.' } };
      }

      const verifCheck = await verifyStoredRecordStatus(
        ['verification_requests'],
        body.requestId,
        token,
        ['Pending Review', 'Approved'],
        toEmail
      );
      if (!verifCheck.ok) {
        return { status: 400, data: { success: false, error: verifCheck.error } };
      }

      const docLabel = String(
        body.documentType || (targetTier === 'Tier 2' ? 'Biometric Facial Photo' : 'Government-Issued ID')
      )
        .trim()
        .slice(0, 80);

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Account Tier Verification',
        heading: `${targetTier} Upgrade Submission Received`,
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, we have received your <strong>${escapeHtml(targetTier)}</strong> identity verification submission for review.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Requested Tier</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(targetTier)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Verification Method</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(docLabel)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Status</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;color:#B45309;text-align:right;border-bottom:1px solid #E2E8F0;">Pending Compliance Review</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Account Number</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;">${escapeHtml(accountNumber || 'Primary Account')}</td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            You will receive an automatic email update as soon as our compliance team finalizes your ${escapeHtml(targetTier)} review.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — ${targetTier} Upgrade Submission Received\n\nDear ${fullName},\nWe have received your ${targetTier} verification submission (${docLabel}) for account ${accountNumber}.\nStatus: Pending Compliance Review.`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: `Barclay Online Bank — ${targetTier} Upgrade Request Received`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'tier_upgrade_approved') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (!isAdmin) {
        return { status: 403, data: { success: false, error: 'Administrator clearance required to send tier upgrade confirmations.' } };
      }

      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const newTier = String(body.newTier || '').trim();
      const previousTier = String(body.previousTier || 'Tier 1').trim();
      if (!['Tier 1', 'Tier 2', 'Tier 3'].includes(newTier)) {
        return { status: 400, data: { success: false, error: 'Valid account tier is required.' } };
      }

      if (body.requestId) {
        const verifCheck = await verifyStoredRecordStatus(
          ['verification_requests'],
          body.requestId,
          token,
          ['Approved'],
          toEmail
        );
        if (!verifCheck.ok) {
          return { status: 400, data: { success: false, error: verifCheck.error } };
        }
      }

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Account Tier Upgraded',
        heading: `Your Account Is Now ${newTier}`,
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, your Barclay Online Bank verification has been approved and your account has been upgraded to <strong>${escapeHtml(newTier)}</strong>.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">New Account Tier</td>
              <td style="padding:12px 16px;font-size:14px;font-weight:700;color:#047857;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(newTier)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Previous Tier</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#475569;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(previousTier)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Account Number</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;">${escapeHtml(accountNumber || 'Primary Account')}</td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            Your updated daily and monthly transfer limits are active immediately inside your Barclay Online Bank dashboard.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — Account Upgraded to ${newTier}\n\nDear ${fullName},\nYour account (${accountNumber}) has been upgraded from ${previousTier} to ${newTier}. Your higher limits are now active.`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: `Account Upgraded to ${newTier} — Barclay Online Bank`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'tier_upgrade_rejected') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (!isAdmin) {
        return { status: 403, data: { success: false, error: 'Administrator clearance required to send tier verification notices.' } };
      }

      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const targetTier = String(body.targetTier || 'Tier 2').trim();
      const reason = String(body.reason || 'Document clarity verification could not be completed.').trim().slice(0, 300);

      if (body.requestId) {
        const verifCheck = await verifyStoredRecordStatus(
          ['verification_requests'],
          body.requestId,
          token,
          ['Rejected'],
          toEmail
        );
        if (!verifCheck.ok) {
          return { status: 400, data: { success: false, error: verifCheck.error } };
        }
      }

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Verification Review Update',
        heading: `${targetTier} Verification Requires Resubmission`,
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, your recent <strong>${escapeHtml(targetTier)}</strong> verification submission for account <strong>${escapeHtml(accountNumber || 'Primary Account')}</strong> could not be approved at this time.
          </p>
          <div style="margin:14px 0;padding:14px 16px;background-color:#FEF2F2;border-left:4px solid #B91C1C;border-radius:6px;font-size:13px;line-height:1.6;color:#7F1D1D;">
            <strong>Reason:</strong> ${escapeHtml(reason)}
          </div>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            Please sign in to your dashboard and submit clear verification documentation, or contact Barclay Client Support at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — ${targetTier} Verification Update\n\nDear ${fullName},\nYour ${targetTier} verification submission for account ${accountNumber} was declined.\nReason: ${reason}`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: `${targetTier} Verification Update — Barclay Online Bank`,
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
            If you did not authorize this change, please contact Barclay Client Support immediately at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — ${title}\n\nDear ${fullName},\n\n${message}\n\nTimestamp: ${new Date().toUTCString()}\nIf you did not authorize this change, contact ${getSenderConfig().email} immediately.`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: `Barclay Security Notice: ${title}`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'account_suspended') {
      const isAdmin = await verifyIsActiveAdmin(decoded.uid, callerEmail, token);
      if (!isAdmin) {
        return { status: 403, data: { success: false, error: 'Administrator clearance required to issue suspension notices.' } };
      }

      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const rawReason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';

      if (body.userId) {
        const userCheck = await verifyStoredRecordStatus(
          ['users'],
          body.userId,
          token,
          ['suspended'],
          toEmail
        );
        if (!userCheck.ok) {
          return { status: 400, data: { success: false, error: userCheck.error } };
        }
      }

      const supportEmail = getSenderConfig().email;
      const reasonSectionHtml = rawReason
        ? `<div style="margin:16px 0;padding:14px 16px;background-color:#FEF2F2;border-left:4px solid #B91C1C;border-radius:6px;font-size:13px;line-height:1.6;color:#7F1D1D;">
             <strong>Reason for Suspension:</strong> ${escapeHtml(rawReason)}
           </div>`
        : '';
      const reasonSectionText = rawReason ? `\nReason for Suspension: ${rawReason}` : '';

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Account Status Notice',
        heading: 'Your Account Has Been Suspended',
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, please be advised that your <strong>Barclay Online Bank</strong> account${accountNumber ? ` (<strong>${escapeHtml(accountNumber)}</strong>)` : ''} has been suspended.
          </p>
          <p style="margin:0 0 14px 0;font-size:13px;line-height:1.6;color:#475569;">
            While this suspension is active, outgoing transfers, withdrawals, and payment authorizations are paused to protect your account.
          </p>
          ${reasonSectionHtml}
          <p style="margin:14px 0 0 0;font-size:13px;line-height:1.6;color:#334155;">
            If you have questions or would like our team to review your account status, please contact Barclay Online Bank Client Support at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#0052CC;font-weight:600;text-decoration:none;">${escapeHtml(supportEmail)}</a>.
          </p>
        `,
        footerNote: `Barclay Online Bank — Official Account Notice. Do not reply with sensitive credentials or PINs. Support: ${supportEmail}.`,
      });

      const textContent = `Barclay Online Bank — Account Suspended\n\nDear ${fullName},\nYour Barclay Online Bank account${accountNumber ? ` (${accountNumber})` : ''} has been suspended. Outgoing transfers and withdrawals are currently paused.${reasonSectionText}\n\nIf you have questions, please contact Barclay Online Bank Client Support at ${supportEmail}.`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: 'Barclay Online Bank — Important Notice: Your Account Has Been Suspended',
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'card_issued') {
      const authorized = await verifyCallerMatchesEmail(decoded.uid, callerEmail, toEmail, token);
      if (!authorized) {
        return { status: 403, data: { success: false, error: 'Unauthorized card notification target.' } };
      }

      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const cardLast4 = String(body.cardLast4 || '').replace(/\D/g, '').slice(-4);
      const cardType = String(body.cardType || 'Barclay Platinum Digital Debit').trim().slice(0, 80);
      const expiryDate = String(body.expiryDate || '').trim().slice(0, 12);
      const issuedDate = formatEmailTransactionDate(body.issuedAt);

      if (!/^\d{4}$/.test(cardLast4)) {
        return { status: 400, data: { success: false, error: 'Valid 4-digit card ending digits are required.' } };
      }

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Card Services Confirmation',
        heading: 'Your Barclay Virtual Debit Card Is Active',
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, a new <strong>${escapeHtml(cardType)}</strong> card has been issued and activated for your Barclay Online Bank account.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Card Product</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(cardType)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Card Ending</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">•••• •••• •••• ${escapeHtml(cardLast4)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Status</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;color:#047857;text-align:right;border-bottom:1px solid #E2E8F0;">Active</td>
            </tr>
            ${expiryDate ? `<tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Valid Thru</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(expiryDate)}</td>
            </tr>` : ''}
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Linked Account</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(accountNumber || 'Primary Account')}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Issued At</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;">${escapeHtml(issuedDate)}</td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            You can manage spending limits, freeze, or replace your card anytime in your dashboard. If you did not request this card, contact Barclay Client Support immediately at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — Card Issued\n\nDear ${fullName},\nYour ${cardType} ending in ${cardLast4} is now Active.\nLinked Account: ${accountNumber}\n${expiryDate ? `Valid Thru: ${expiryDate}\n` : ''}Issued At: ${issuedDate}\nIf you did not request this card, contact ${getSenderConfig().email} immediately.`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: `Barclay Card Issued — Card Ending in ${cardLast4} Is Active`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    if (body.type === 'card_status_updated') {
      const authorized = await verifyCallerMatchesEmail(decoded.uid, callerEmail, toEmail, token);
      if (!authorized) {
        return { status: 403, data: { success: false, error: 'Unauthorized card status notification target.' } };
      }

      const rawStatus = String(body.status || '').trim().toLowerCase();
      const normalizedStatus =
        rawStatus === 'blocked' ? 'Blocked' : rawStatus === 'frozen' ? 'Frozen' : rawStatus === 'active' ? 'Active' : '';
      if (!normalizedStatus) {
        return { status: 400, data: { success: false, error: 'Valid card status (Active, Frozen, or Blocked) is required.' } };
      }

      const fullName = String(body.fullName || 'Valued Client').trim().slice(0, 120);
      const accountNumber = String(body.accountNumber || '').trim().slice(0, 20);
      const cardLast4 = String(body.cardLast4 || '').replace(/\D/g, '').slice(-4);
      const cardType = String(body.cardType || 'Barclay Platinum Digital Debit').trim().slice(0, 80);
      const reason = String(body.reason || '').trim().slice(0, 300);
      const updatedDate = formatEmailTransactionDate(body.updatedAt);

      if (!/^\d{4}$/.test(cardLast4)) {
        return { status: 400, data: { success: false, error: 'Valid 4-digit card ending digits are required.' } };
      }

      const statusColor =
        normalizedStatus === 'Blocked' ? '#B91C1C' : normalizedStatus === 'Frozen' ? '#B45309' : '#047857';
      const heading =
        normalizedStatus === 'Blocked'
          ? `Card Ending in ${cardLast4} Permanently Blocked`
          : normalizedStatus === 'Frozen'
          ? `Card Ending in ${cardLast4} Temporarily Frozen`
          : `Card Ending in ${cardLast4} Reactivated`;

      const reasonRow = reason
        ? `<tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Reason</td>
              <td style="padding:12px 16px;font-size:13px;color:#1E293B;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(reason)}</td>
            </tr>`
        : '';

      const htmlContent = buildInstitutionalEmailHtml({
        eyebrow: 'Card Security Update',
        heading,
        bodyHtml: `
          <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#334155;">
            Dear ${escapeHtml(fullName)}, the status of your <strong>${escapeHtml(cardType)}</strong> ending in <strong>${escapeHtml(cardLast4)}</strong> has been updated to <strong>${escapeHtml(normalizedStatus)}</strong>.
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Card Ending</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">•••• •••• •••• ${escapeHtml(cardLast4)}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">New Status</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:700;color:${statusColor};text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(normalizedStatus)}</td>
            </tr>
            ${reasonRow}
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;border-bottom:1px solid #E2E8F0;">Linked Account</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;font-family:'Courier New',Courier,monospace;color:#0A2540;text-align:right;border-bottom:1px solid #E2E8F0;">${escapeHtml(accountNumber || 'Primary Account')}</td>
            </tr>
            <tr>
              <td style="padding:12px 16px;font-size:12px;color:#64748B;">Updated At</td>
              <td style="padding:12px 16px;font-size:13px;font-weight:600;color:#0A2540;text-align:right;">${escapeHtml(updatedDate)}</td>
            </tr>
          </table>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#475569;">
            If you did not authorize this card security action, please contact Barclay Client Support immediately at ${escapeHtml(getSenderConfig().email)}.
          </p>
        `,
      });

      const textContent = `Barclay Online Bank — Card ${normalizedStatus}\n\nDear ${fullName},\nYour ${cardType} ending in ${cardLast4} has been updated to ${normalizedStatus}.\n${reason ? `Reason: ${reason}\n` : ''}Linked Account: ${accountNumber}\nUpdated At: ${updatedDate}\nIf you did not authorize this change, contact ${getSenderConfig().email} immediately.`;

      const res = await sendGmailEmail({
        toEmail,
        toName: fullName,
        subject: `Barclay Card Security Alert — Card Ending in ${cardLast4} Is ${normalizedStatus}`,
        htmlContent,
        textContent,
      });

      return { status: res.ok ? 200 : res.statusCode || 502, data: res.ok ? { success: true, messageId: res.messageId } : { success: false, error: res.error } };
    }

    console.warn(`[Email] Unsupported transactional email type: ${body.type}`);
    return { status: 400, data: { success: false, error: 'Unsupported transactional email type.' } };
    } catch (err) {
      console.error(`[Email] Unexpected error processing ${body.type}:`, err instanceof Error ? err.message : err);
      return { status: 500, data: { success: false, error: 'Unable to dispatch transactional email right now.' } };
    }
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
