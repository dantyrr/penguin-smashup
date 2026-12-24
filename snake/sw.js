// The first visit saves the whole game, so it plays offline from then on.
// After that: fresh from the network when there is one, from the saved copy when there isn't.
const CACHE = 'snakes-and-acres';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'assets/dunes-0.webp', 'assets/dunes-1.webp', 'assets/dunes-2.webp',
  'assets/fredoka.woff2', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/logo.webp', 'assets/meadow-0.webp',
  'assets/meadow-1.webp', 'assets/meadow-2.webp', 'assets/power-chili.webp', 'assets/power-cold.webp',
  'assets/power-egg.webp', 'assets/power-shell.webp', 'assets/power-skin.webp', 'assets/snake-bluebell.webp',
  'assets/snake-ember.webp', 'assets/snake-galaxy.webp', 'assets/snake-gold.webp', 'assets/snake-peony.webp',
  'assets/snake-rainbow.webp', 'assets/volcano-0.webp', 'assets/volcano-1.webp', 'assets/volcano-2.webp',
  'css/style.css', 'js/ai.js', 'js/audio.js', 'js/data.js', 'js/ground.js', 'js/main.js', 'js/save.js', 'js/view.js',
  'js/world.js',
];
// If any file fails to download, the install fails too and the browser tries again on the next visit.
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
