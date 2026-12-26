// Netzwerk zuerst (max. 4 s), Cache als Offline-Reserve. Updates kommen so beim nächsten Öffnen an.
const CACHE = 'hyrox27-v1';
const CORE = ['./', 'app.js', 'shell.css', 'vendor/d3.min.js', 'manifest.webmanifest', 'assets/icon-192.png', 'data/cockpit.enc.json'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE))); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hyrox27-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const net = fetch(req.url, { cache: 'no-store' }).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req.url, copy))); }
    return res;
  });
  const saved = () => caches.open(CACHE).then((c) => c.match(req.url));
  const slow = new Promise((r) => setTimeout(r, 4000)).then(saved);
  e.respondWith(Promise.race([net, slow.then((h) => h || net)]).catch(() => saved().then((h) => h || Response.error())));
});
