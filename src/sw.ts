/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

declare let self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>;
};

precacheAndRoute(self.__WB_MANIFEST || []);
cleanupOutdatedCaches();

self.addEventListener('install', () => {
  void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Network-first navigation fallback strictly excluding /api/* so API health & endpoints never cache or fall back to HTML
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') {
    return;
  }

  let reqUrl: URL;
  try {
    reqUrl = new URL(req.url);
  } catch {
    return;
  }

  if (
    reqUrl.origin !== self.location.origin ||
    reqUrl.pathname === '/' ||
    reqUrl.pathname === '/index.html' ||
    reqUrl.pathname.startsWith('/api/') ||
    reqUrl.pathname.startsWith('/__/')
  ) {
    return;
  }

  event.respondWith(
    fetch(req).catch(async () => {
      const cachedShell = (await caches.match('/index.html')) || (await caches.match('/'));
      return cachedShell || Response.error();
    })
  );
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload: { title?: string; body?: string; url?: string; tag?: string } = {};
  try {
    payload = event.data.json() as { title?: string; body?: string; url?: string; tag?: string };
  } catch {
    payload = { body: event.data.text() };
  }

  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim().slice(0, 120)
      : 'Barclay Support Desk';
  const body =
    typeof payload.body === 'string' && payload.body.trim()
      ? payload.body.trim().slice(0, 240)
      : 'You have a new support message.';
  const targetUrl =
    typeof payload.url === 'string' && payload.url.startsWith('/') ? payload.url : '/?openSupport=1';
  const tag =
    typeof payload.tag === 'string' && payload.tag.trim()
      ? payload.tag.trim().slice(0, 120)
      : 'barclay-support';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png?v=2',
      badge: '/pwa-192x192.png?v=2',
      tag,
      data: { url: targetUrl },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl =
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/?openSupport=1';
  const safePath = rawUrl.startsWith('/') ? rawUrl : '/?openSupport=1';
  const destinationUrl = new URL(safePath, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          await client.focus();
          if ('navigate' in client) {
            await client.navigate(destinationUrl).catch(() => null);
          }
          return;
        }
      }
      await self.clients.openWindow(destinationUrl);
    })()
  );
});
