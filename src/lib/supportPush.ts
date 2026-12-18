import { auth } from './firebase';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isRunningAsInstalledPWA(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

export function isIOSDeviceWithoutStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const ua = window.navigator.userAgent.toLowerCase();
    const isIOS =
      /iphone|ipad|ipod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    return isIOS && !isRunningAsInstalledPWA();
  } catch {
    return false;
  }
}

export function isSupportPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getNotificationPermissionSafe(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

async function getActiveServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;
    const readyReg = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
    ]);
    if (readyReg?.active) return readyReg;
    const latest = await navigator.serviceWorker.getRegistration();
    return latest?.active ? latest : readyReg || latest || null;
  } catch {
    return null;
  }
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isSupportPushSupported()) return null;
  try {
    const reg = await getActiveServiceWorkerRegistration();
    if (!reg || !reg.active || !reg.pushManager) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

async function getAuthBearerToken(): Promise<string | null> {
  try {
    const user = auth.currentUser;
    if (!user) return null;
    return await user.getIdToken();
  } catch {
    return null;
  }
}

function uint8ArraysEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

async function registerSubscriptionWithServer(
  subscription: PushSubscription,
  token: string
): Promise<{ ok: boolean; role?: string; error?: string }> {
  try {
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 160) : '',
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : `Server returned HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      role: typeof data?.role === 'string' ? data.role : undefined,
    };
  } catch {
    return { ok: false, error: 'Network error saving push subscription.' };
  }
}

function emitPushStatusChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('barclay-push-status-changed'));
  }
}

export async function enableSupportPushNotifications(): Promise<{
  ok: boolean;
  permission: NotificationPermission | 'unsupported';
  role?: string;
  error?: string;
}> {
  if (!isSupportPushSupported()) {
    return {
      ok: false,
      permission: 'unsupported',
      error: isIOSDeviceWithoutStandalone()
        ? 'Add this app to your Home Screen first, then open it to allow support alerts.'
        : 'Push notifications are not supported in this browser.',
    };
  }

  // Verify signed-in session synchronously BEFORE any await so iOS Safari keeps user activation for requestPermission().
  if (!auth.currentUser) {
    return {
      ok: false,
      permission: getNotificationPermissionSafe(),
      error: 'Please sign in first to enable support notifications.',
    };
  }

  try {
    // Must be called immediately on user tap before any async token/network await (required on iOS Safari 16.4+).
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return {
        ok: false,
        permission,
        error:
          permission === 'denied'
            ? 'Notifications are blocked in browser or iPhone Settings.'
            : 'Notification permission was not granted.',
      };
    }

    const token = await getAuthBearerToken();
    if (!token) {
      return {
        ok: false,
        permission,
        error: 'Session expired. Please sign in again to enable support notifications.',
      };
    }

    const reg = await getActiveServiceWorkerRegistration();
    if (!reg || !reg.active || !reg.pushManager) {
      return {
        ok: false,
        permission,
        error: 'App service worker is still activating. Please wait a moment and try again.',
      };
    }

    const keyRes = await fetch('/api/push/vapid-public-key');
    const keyData = await keyRes.json().catch(() => null);
    if (!keyRes.ok || !keyData?.publicKey) {
      return {
        ok: false,
        permission,
        error: 'Unable to fetch notification key from server.',
      };
    }

    const applicationServerKey = urlBase64ToUint8Array(String(keyData.publicKey));
    let subscription = await reg.pushManager.getSubscription();
    if (subscription?.options?.applicationServerKey) {
      const currentKey = new Uint8Array(subscription.options.applicationServerKey);
      if (!uint8ArraysEqual(currentKey, applicationServerKey)) {
        await subscription.unsubscribe().catch(() => {});
        subscription = null;
      }
    }

    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    const saved = await registerSubscriptionWithServer(subscription, token);
    if (!saved.ok) {
      return {
        ok: false,
        permission,
        error: saved.error || 'Unable to register this device for support notifications right now.',
      };
    }

    emitPushStatusChanged();
    return { ok: true, permission, role: saved.role };
  } catch {
    return {
      ok: false,
      permission: getNotificationPermissionSafe(),
      error: 'Unable to enable notifications right now. Support chat still works normally.',
    };
  }
}

export async function disableSupportPushNotifications(): Promise<{ ok: boolean }> {
  try {
    const subscription = await getCurrentPushSubscription();
    if (!subscription) return { ok: true };

    const token = await getAuthBearerToken();
    if (token) {
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      }).catch(() => {});
    }

    await subscription.unsubscribe().catch(() => {});
    emitPushStatusChanged();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function syncSupportPushSubscriptionIfGranted(): Promise<void> {
  try {
    if (!isSupportPushSupported() || getNotificationPermissionSafe() !== 'granted') {
      return;
    }
    const token = await getAuthBearerToken();
    if (!token) return;

    const reg = await getActiveServiceWorkerRegistration();
    if (!reg || !reg.active || !reg.pushManager) return;

    let subscription = await reg.pushManager.getSubscription();
    const keyRes = await fetch('/api/push/vapid-public-key').catch(() => null);
    const keyData = keyRes ? await keyRes.json().catch(() => null) : null;
    if (keyRes?.ok && keyData?.publicKey) {
      const applicationServerKey = urlBase64ToUint8Array(String(keyData.publicKey));
      if (subscription?.options?.applicationServerKey) {
        const currentKey = new Uint8Array(subscription.options.applicationServerKey);
        if (!uint8ArraysEqual(currentKey, applicationServerKey)) {
          await subscription.unsubscribe().catch(() => {});
          subscription = null;
        }
      }
      if (!subscription) {
        subscription = await reg.pushManager
          .subscribe({
            userVisibleOnly: true,
            applicationServerKey,
          })
          .catch(() => null);
      }
    }

    if (!subscription) return;
    const saved = await registerSubscriptionWithServer(subscription, token);
    if (saved.ok) {
      emitPushStatusChanged();
    }
  } catch {
    // Silent non-blocking sync
  }
}

export async function notifySupportMessagePush(params: {
  userId: string;
  senderRole: 'user' | 'admin';
  senderName: string;
  message: string;
}): Promise<void> {
  try {
    const token = await getAuthBearerToken();
    if (!token) return;

    const res = await fetch('/api/push/support-notify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        userId: params.userId,
        senderRole: params.senderRole,
        senderName: params.senderName,
        message: params.message,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      console.warn('[Push] support-notify HTTP warning:', res.status, data?.error || '');
    } else if (data && (data.matched === 0 || data.failed > 0)) {
      console.info('[Push] support-notify summary:', {
        senderRole: params.senderRole,
        matched: data.matched,
        sent: data.sent,
        failed: data.failed,
        reason: data.reason,
      });
    }
  } catch {
    // Never block or throw on chat delivery if push fails
  }
}
