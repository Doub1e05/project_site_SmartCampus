const CACHE = 'smartcampus-glass-analytics-1';
const shell = [
  '/', '/style.css', '/app.js', '/app.webmanifest', '/assets/mark.svg', '/assets/glass-campus.webp',
  '/lib/ui.js', '/lib/client.js', '/lib/qr.js',
  '/views/study.js', '/views/campus.js', '/views/account.js', '/views/analytics.js',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('smartcampus-shell-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin ||
    new URL(request.url).pathname.startsWith('/api/')) return;
  const path = new URL(request.url).pathname;
  if (!shell.includes(path)) return;
  event.respondWith(fetch(request).catch(async () => (await caches.match(path)) ?? Response.error()));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const href = event.notification.data?.href ?? '#notifications';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
    if (!clients.length) return self.clients.openWindow('/' + href);
    await clients[0].navigate('/' + href);
    return clients[0].focus();
  }));
});
