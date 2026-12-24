// The first visit saves the whole game, so it plays offline from then on.
// After that: fresh from the network when there is one, from the saved copy when there isn't.
const CACHE = 'penguin-smashup';
const FILES = [
  './', 'assets/blue.webp', 'assets/fredoka.woff2', 'assets/hat_beanie.webp', 'assets/hat_crown.webp',
  'assets/hat_party.webp', 'assets/hat_propeller.webp', 'assets/hat_viking.webp', 'assets/hat_wizard.webp',
  'assets/hero-wide.webp', 'assets/hero.webp', 'assets/ice0.webp', 'assets/ice1.webp', 'assets/ice2.webp',
  'assets/ice3.webp', 'assets/ice4.webp', 'assets/ice5.webp', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/logo.webp', 'assets/portraits.webp', 'assets/red.webp', 'assets/sprites.json', 'assets/things.webp',
  'assets/ui/ball.webp', 'assets/ui/banana.webp', 'assets/ui/boot.webp', 'assets/ui/buoy.webp', 'assets/ui/coin.webp',
  'assets/ui/fish.webp', 'assets/ui/giant.webp', 'assets/ui/gift.webp', 'assets/ui/how1.webp', 'assets/ui/how2.webp',
  'assets/ui/how3.webp', 'assets/ui/rocket.webp', 'assets/ui/walrus.webp', 'assets/walrus.webp', 'css/style.css',
  'index.html', 'js/ai.js', 'js/audio.js', 'js/data.js', 'js/game.js', 'js/ice.js', 'js/main.js', 'js/physics.js',
  'js/save.js', 'js/ui.js', 'js/view.js', 'manifest.webmanifest',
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
