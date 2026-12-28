const HOME = self.location.origin;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let notice = {};
  try { notice = event.data.json().notification ?? {}; } catch { notice = {}; }
  event.waitUntil(self.registration.showNotification(notice.title || 'Quenido', { body: notice.body, lang: 'es', icon: '/icon.png', data: { open: notice.navigate } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const asked = new URL(event.notification.data?.open ?? '/', HOME), link = asked.origin === HOME ? asked : new URL(HOME);
  event.waitUntil((async () => {
    const [page] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!page) return self.clients.openWindow(link.href);
    page.postMessage({ aviso: link.searchParams.get('aviso') });
    return page.focus();
  })());
});
