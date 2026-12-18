import crypto from 'node:crypto';
import net from 'node:net';
import { generateVAPIDKeys, sendNotification, setVapidDetails } from 'web-push';
import {
  DEFAULT_SENDER_EMAIL,
  getFirebaseConfig,
  getServerFirestoreAccessToken,
  getVapidSeedDigest,
  verifyFirebaseIdToken,
  verifyIsActiveAdmin,
} from './brevoService.mjs';

const PUSH_SUBSCRIPTIONS_COLLECTION = 'push_subscriptions';
const P256_ORDER = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');

let cachedVapidKeys = null;

function deriveDeterministicP256Keypair(seedDigestHex) {
  let attempt = 0;
  while (attempt < 16) {
    const hash = crypto
      .createHash('sha256')
      .update(`${seedDigestHex}:${attempt}`)
      .digest();
    const scalar = BigInt(`0x${hash.toString('hex')}`);
    if (scalar > 1n && scalar < P256_ORDER) {
      const ecdh = crypto.createECDH('prime256v1');
      ecdh.setPrivateKey(hash);
      const publicKey = ecdh.getPublicKey(null, 'uncompressed').toString('base64url');
      const rawPriv = ecdh.getPrivateKey();
      const paddedPriv =
        rawPriv.length === 32
          ? rawPriv
          : Buffer.concat([Buffer.alloc(Math.max(0, 32 - rawPriv.length)), rawPriv]).subarray(-32);
      const privateKey = paddedPriv.toString('base64url');
      return { publicKey, privateKey };
    }
    attempt += 1;
  }
  return generateVAPIDKeys();
}

export function getVapidConfig() {
  if (cachedVapidKeys) {
    return cachedVapidKeys;
  }

  const envPub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subjectEmail = (process.env.GMAIL_USER || process.env.SENDER_EMAIL || DEFAULT_SENDER_EMAIL).trim();
  const subject = subjectEmail.includes('@') ? `mailto:${subjectEmail}` : `mailto:${DEFAULT_SENDER_EMAIL}`;

  let keys;
  if (envPub && envPriv && envPub !== 'MY_VAPID_PUBLIC_KEY' && envPriv !== 'MY_VAPID_PRIVATE_KEY') {
    keys = { publicKey: envPub, privateKey: envPriv };
  } else {
    keys = deriveDeterministicP256Keypair(getVapidSeedDigest());
  }

  try {
    setVapidDetails(subject, keys.publicKey, keys.privateKey);
  } catch (err) {
    console.warn('[Push] Invalid VAPID config, falling back to deterministic P-256 keys:', err instanceof Error ? err.message : err);
    keys = deriveDeterministicP256Keypair(getVapidSeedDigest());
    setVapidDetails(subject, keys.publicKey, keys.privateKey);
  }

  cachedVapidKeys = { ...keys, subject };
  return cachedVapidKeys;
}

function isDisallowedPushHost(hostname) {
  const host = String(hostname || '').toLowerCase().trim();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  if (net.isIP(host)) {
    if (
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80')
    ) {
      return true;
    }
  }
  return false;
}

function validatePushSubscriptionPayload(sub) {
  if (!sub || typeof sub !== 'object') {
    return { ok: false, error: 'Push subscription object is required.' };
  }

  const endpoint = typeof sub.endpoint === 'string' ? sub.endpoint.trim() : '';
  if (!endpoint || endpoint.length > 2048) {
    return { ok: false, error: 'Valid push subscription endpoint is required.' };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(endpoint);
  } catch {
    return { ok: false, error: 'Push endpoint must be a valid URL.' };
  }

  if (parsedUrl.protocol !== 'https:' || isDisallowedPushHost(parsedUrl.hostname)) {
    return { ok: false, error: 'Push endpoint must use a valid public HTTPS origin.' };
  }

  const p256dh = typeof sub.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
  const auth = typeof sub.keys?.auth === 'string' ? sub.keys.auth.trim() : '';
  if (!p256dh || !auth || p256dh.length > 256 || auth.length > 256) {
    return { ok: false, error: 'Push encryption keys (p256dh and auth) are required.' };
  }

  return {
    ok: true,
    subscription: {
      endpoint,
      keys: { p256dh, auth },
    },
  };
}

function hashEndpointId(endpoint) {
  return crypto.createHash('sha256').update(String(endpoint || '')).digest('hex');
}

function getFirestoreBaseUrl() {
  const { projectId, firestoreDatabaseId } = getFirebaseConfig();
  const dbId = firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents`;
}

function extractField(doc, field) {
  const val = doc?.fields?.[field]?.stringValue;
  return typeof val === 'string' ? val : '';
}

function mapFirestoreDocToSubscription(doc) {
  if (!doc || !doc.fields) return null;
  const endpoint = extractField(doc, 'endpoint');
  const p256dh = extractField(doc, 'p256dh');
  const auth = extractField(doc, 'auth');
  const userId = extractField(doc, 'userId');
  const role = extractField(doc, 'role');
  if (!endpoint || !p256dh || !auth || !userId) return null;

  const docName = typeof doc.name === 'string' ? doc.name : '';
  const docId = docName.split('/').pop() || hashEndpointId(endpoint);

  return {
    docId,
    userId,
    role: role === 'admin' ? 'admin' : 'user',
    subscription: {
      endpoint,
      keys: { p256dh, auth },
    },
  };
}

async function saveSubscriptionDoc(docId, record) {
  const accessToken = await getServerFirestoreAccessToken();
  if (!accessToken) {
    throw new Error('Server credentials unavailable for saving push subscriptions.');
  }

  const baseUrl = getFirestoreBaseUrl();
  const url = `${baseUrl}/${PUSH_SUBSCRIPTIONS_COLLECTION}/${encodeURIComponent(docId)}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        userId: { stringValue: record.userId },
        role: { stringValue: record.role },
        endpoint: { stringValue: record.endpoint },
        p256dh: { stringValue: record.p256dh },
        auth: { stringValue: record.auth },
        userAgent: { stringValue: record.userAgent },
        updatedAt: { stringValue: new Date().toISOString() },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Unable to store push subscription (HTTP ${res.status}): ${errText.slice(0, 180)}`);
  }
}

async function getSubscriptionDoc(docId) {
  const accessToken = await getServerFirestoreAccessToken();
  if (!accessToken) return null;

  const baseUrl = getFirestoreBaseUrl();
  const res = await fetch(`${baseUrl}/${PUSH_SUBSCRIPTIONS_COLLECTION}/${encodeURIComponent(docId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const doc = await res.json().catch(() => null);
  return mapFirestoreDocToSubscription(doc);
}

async function deleteSubscriptionDoc(docId) {
  const accessToken = await getServerFirestoreAccessToken();
  if (!accessToken || !/^[a-zA-Z0-9_-]+$/.test(docId)) return;

  const baseUrl = getFirestoreBaseUrl();
  await fetch(`${baseUrl}/${PUSH_SUBSCRIPTIONS_COLLECTION}/${encodeURIComponent(docId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  }).catch(() => {});
}

async function querySubscriptionsByFilter(fieldFilter) {
  const accessToken = await getServerFirestoreAccessToken();
  if (!accessToken) return [];

  const baseUrl = getFirestoreBaseUrl();
  const res = await fetch(`${baseUrl}:runQuery`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: PUSH_SUBSCRIPTIONS_COLLECTION }],
        where: fieldFilter,
        limit: 50,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.warn(`[Push] Firestore runQuery failed (HTTP ${res.status}):`, errText.slice(0, 180));
    return [];
  }

  const rows = await res.json().catch(() => []);
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => mapFirestoreDocToSubscription(row?.document))
    .filter(Boolean);
}

async function authenticateBearerRequest(authHeader) {
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }
  try {
    const decoded = await verifyFirebaseIdToken(token);
    return {
      ok: true,
      token,
      uid: decoded.uid,
      email: (decoded.email || '').trim().toLowerCase(),
    };
  } catch {
    return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
  }
}

export async function handleGetVapidPublicKey() {
  try {
    const { publicKey } = getVapidConfig();
    return {
      status: 200,
      data: {
        success: true,
        publicKey,
      },
    };
  } catch (err) {
    console.warn('[Push] Failed to resolve VAPID public key:', err instanceof Error ? err.message : err);
    return {
      status: 500,
      data: { success: false, error: 'Push notification key is currently unavailable.' },
    };
  }
}

export async function handlePushSubscribe(authHeader, body) {
  const authResult = await authenticateBearerRequest(authHeader);
  if (!authResult.ok) {
    return { status: authResult.status, data: { success: false, error: authResult.error } };
  }

  const validated = validatePushSubscriptionPayload(body?.subscription);
  if (!validated.ok) {
    return { status: 400, data: { success: false, error: validated.error } };
  }

  try {
    const isAdmin = await verifyIsActiveAdmin(authResult.uid, authResult.email, authResult.token);
    const role = isAdmin ? 'admin' : 'user';
    const docId = hashEndpointId(validated.subscription.endpoint);
    const userAgent = typeof body?.userAgent === 'string' ? body.userAgent.trim().slice(0, 160) : '';

    await saveSubscriptionDoc(docId, {
      userId: authResult.uid,
      role,
      endpoint: validated.subscription.endpoint,
      p256dh: validated.subscription.keys.p256dh,
      auth: validated.subscription.keys.auth,
      userAgent,
    });

    let endpointHost = 'unknown';
    try {
      endpointHost = new URL(validated.subscription.endpoint).hostname;
    } catch {}
    console.log(`[Push] Subscribed role=${role} host=${endpointHost} id=${docId.slice(0, 12)}`);

    return {
      status: 200,
      data: {
        success: true,
        role,
        endpointId: docId.slice(0, 12),
      },
    };
  } catch (err) {
    console.warn('[Push] handlePushSubscribe error:', err instanceof Error ? err.message : err);
    return {
      status: 503,
      data: { success: false, error: 'Unable to save notification subscription right now.' },
    };
  }
}

export async function handlePushUnsubscribe(authHeader, body) {
  const authResult = await authenticateBearerRequest(authHeader);
  if (!authResult.ok) {
    return { status: authResult.status, data: { success: false, error: authResult.error } };
  }

  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
  if (!endpoint || endpoint.length > 2048) {
    return { status: 400, data: { success: false, error: 'Valid push endpoint is required.' } };
  }

  try {
    const docId = hashEndpointId(endpoint);
    const existing = await getSubscriptionDoc(docId);
    if (!existing) {
      return { status: 200, data: { success: true, removed: false } };
    }

    const isAdmin = await verifyIsActiveAdmin(authResult.uid, authResult.email, authResult.token);
    if (existing.userId !== authResult.uid && !isAdmin) {
      return { status: 403, data: { success: false, error: 'Not authorized to remove this subscription.' } };
    }

    await deleteSubscriptionDoc(docId);
    return { status: 200, data: { success: true, removed: true } };
  } catch (err) {
    console.warn('[Push] handlePushUnsubscribe error:', err instanceof Error ? err.message : err);
    return { status: 200, data: { success: true, removed: false } };
  }
}

export async function handleSupportPushNotify(authHeader, body) {
  const authResult = await authenticateBearerRequest(authHeader);
  if (!authResult.ok) {
    return { status: authResult.status, data: { success: false, error: authResult.error } };
  }

  const senderRole = body?.senderRole === 'admin' ? 'admin' : body?.senderRole === 'user' ? 'user' : null;
  const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
  const rawMessage = typeof body?.message === 'string' ? body.message.replace(/\s+/g, ' ').trim() : '';
  const senderName = typeof body?.senderName === 'string' ? body.senderName.replace(/\s+/g, ' ').trim().slice(0, 80) : '';

  if (!senderRole || !userId || !/^[a-zA-Z0-9_.-]{1,128}$/.test(userId) || !rawMessage) {
    return {
      status: 400,
      data: { success: false, error: 'Valid support chat senderRole, userId, and message are required.' },
    };
  }

  try {
    if (senderRole === 'user') {
      if (authResult.uid !== userId) {
        return { status: 403, data: { success: false, error: 'Sender UID does not match authenticated user.' } };
      }
    } else {
      const isAdmin = await verifyIsActiveAdmin(authResult.uid, authResult.email, authResult.token);
      if (!isAdmin) {
        return { status: 403, data: { success: false, error: 'Administrator clearance required for support reply push.' } };
      }
    }

    const preview = rawMessage.length > 120 ? `${rawMessage.slice(0, 117)}...` : rawMessage;

    let targetSubs = [];
    let notificationPayload;
    let adminSubsTotal = 0;

    if (senderRole === 'user') {
      const adminSubs = await querySubscriptionsByFilter({
        fieldFilter: {
          field: { fieldPath: 'role' },
          op: 'EQUAL',
          value: { stringValue: 'admin' },
        },
      });
      adminSubsTotal = adminSubs.length;
      targetSubs = adminSubs.filter((s) => s.userId !== authResult.uid);
      const clientLabel = senderName || 'Client';
      notificationPayload = {
        title: 'Barclay Client Support',
        body: `${clientLabel}: ${preview}`,
        url: `/admin?tab=chats&chatUser=${encodeURIComponent(userId)}`,
        tag: `barclay-support-admin-${userId}`,
      };
    } else {
      // Single-field query avoids requiring a custom Firestore composite index in production.
      const userSubs = await querySubscriptionsByFilter({
        fieldFilter: {
          field: { fieldPath: 'userId' },
          op: 'EQUAL',
          value: { stringValue: userId },
        },
      });
      targetSubs = userSubs.filter((s) => s.role === 'user');
      notificationPayload = {
        title: 'Barclay Support Desk',
        body: preview,
        url: '/?openSupport=1',
        tag: `barclay-support-user-${userId}`,
      };
    }

    if (targetSubs.length === 0) {
      const reason =
        senderRole === 'user' && adminSubsTotal > 0
          ? 'only_self_admin_subscription'
          : 'no_active_subscriptions';
      console.log(`[Push] support-notify senderRole=${senderRole} adminSubsTotal=${adminSubsTotal} matched=0 reason=${reason}`);
      return {
        status: 200,
        data: { success: true, matched: 0, sent: 0, failed: 0, cleaned: 0, reason },
      };
    }

    getVapidConfig();
    const payloadStr = JSON.stringify(notificationPayload);

    let sent = 0;
    let failed = 0;
    let cleaned = 0;

    await Promise.all(
      targetSubs.map(async (target) => {
        let endpointHost = 'unknown';
        try {
          endpointHost = new URL(target.subscription.endpoint).hostname;
        } catch {}
        try {
          await sendNotification(target.subscription, payloadStr, {
            TTL: 3600,
            urgency: 'high',
          });
          sent += 1;
        } catch (err) {
          failed += 1;
          const statusCode = typeof err?.statusCode === 'number' ? err.statusCode : 0;
          const errMsg = err instanceof Error ? err.message.slice(0, 140) : 'delivery_error';
          if (statusCode === 404 || statusCode === 410) {
            cleaned += 1;
            console.log(`[Push] Removing expired subscription host=${endpointHost} status=${statusCode}`);
            await deleteSubscriptionDoc(target.docId);
          } else {
            console.warn(`[Push] Support push delivery warning role=${target.role} host=${endpointHost} status=${statusCode}: ${errMsg}`);
          }
        }
      })
    );

    console.log(`[Push] support-notify senderRole=${senderRole} matched=${targetSubs.length} sent=${sent} failed=${failed} cleaned=${cleaned}`);

    return {
      status: 200,
      data: { success: true, matched: targetSubs.length, sent, failed, cleaned },
    };
  } catch (err) {
    console.warn('[Push] Non-blocking support push error:', err instanceof Error ? err.message : err);
    return {
      status: 200,
      data: { success: true, matched: 0, sent: 0, failed: 0, cleaned: 0, reason: 'non_blocking_error' },
    };
  }
}
