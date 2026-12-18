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
    if (existing) return existing;
    return await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
    ]);
  } catch {
    return null;
  }
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isSupportPushSupported()) return null;
  try {
    const reg = await getActiveServiceWorkerRegistration();
    if (!reg || !reg.pushManager) return null;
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

async function registerSubscriptionWithServer(subscription: PushSubscription, token: string): Promise<boolean> {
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
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    return Boolean(data?.success);
  } catch {
    return false;
  }
}

export async function enableSupportPushNotifications(): Promise<{
  ok: boolean;
  permission: NotificationPermission | 'unsupported';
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

  try {
    const token = await getAuthBearerToken();
    if (!token) {
      return {
        ok: false,
        permission: getNotificationPermissionSafe(),
        error: 'Please sign in first to enable support notifications.',
      };
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return {
        ok: false,
        permission,
        error:
          permission === 'denied'
            ? 'Notifications are blocked in browser settings.'
            : 'Notification permission was not granted.',
      };
    }

    const reg = await getActiveServiceWorkerRegistration();
    if (!reg || !reg.pushManager) {
      return {
        ok: false,
        permission,
        error: 'App service worker is still initializing. Please reload and try again.',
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

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(String(keyData.publicKey)),
      });
    }

    const saved = await registerSubscriptionWithServer(subscription, token);
    if (!saved) {
      return {
        ok: false,
        permission,
        error: 'Unable to register this device for support notifications right now.',
      };
    }

    return { ok: true, permission };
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
    const subscription = await getCurrentPushSubscription();
    if (!subscription) return;
    await registerSubscriptionWithServer(subscription, token);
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

    await fetch('/api/push/support-notify', {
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
  } catch {
    // Never block or throw on chat delivery if push fails
  }
}
