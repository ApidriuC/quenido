const HOME = self.location.origin;
// Al armar la versión publicada se llena con los archivos de la app.
const SHELL = { name: '', files: [] };

// Los archivos se guardan todos o ninguno. Si falta alguno, el sitio contesta con la portada: por eso se revisa el tipo.
async function fill() {
  if (!SHELL.name || (await caches.has(SHELL.name))) return;
  const got = await Promise.all(SHELL.files.map(async (file) => [file, await fetch(file, file === '/' ? { cache: 'reload' } : undefined)]));
  if (got.some(([file, answer]) => !answer.ok || answer.redirected || (file !== '/' && answer.headers.get('content-type')?.includes('text/html')))) return;
  const shelf = await caches.open(SHELL.name);
  try { await Promise.all(got.map(([file, answer]) => shelf.put(file, answer))); } catch { await caches.delete(SHELL.name); }
}
const kept = async (file) => (SHELL.name && (await caches.has(SHELL.name)) ? (await caches.open(SHELL.name)).match(file) : undefined);

self.addEventListener('install', (event) => event.waitUntil(fill().catch(() => undefined).then(() => self.skipWaiting())));
self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== SHELL.name) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (event) => {
  const { request } = event, { origin, pathname } = new URL(request.url), page = request.mode === 'navigate';
  if (!SHELL.name || request.method !== 'GET' || origin !== HOME || !(page || SHELL.files.includes(pathname)) || request.cache === 'no-store') return;
  const file = page ? '/' : pathname;
  event.respondWith(kept(file).catch(() => undefined).then((answer) => answer ?? fetch(request)));
  if (page) event.waitUntil(fill().catch(() => undefined));
});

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
