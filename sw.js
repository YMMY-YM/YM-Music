// Speichert nur die App-Oberflaeche zwischen, damit sie schnell startet. Musik wird immer live geladen.
const C = 'trendwelle-v3';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'spotify.js', 'songs.js', 'icon.svg', 'icon-180.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // Netzwerk zuerst (neue Trends sofort sichtbar), Zwischenspeicher als Rueckfall
  e.respondWith(fetch(e.request).then(r => { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});
