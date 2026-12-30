// Coquille : réseau d'abord, cache si hors ligne. Images : cache d'abord, 400 au plus.
const SHELL = 'shell-3', IMG = 'img-1';
const FILES = ['./', 'app.css', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== IMG).map(k => caches.delete(k)))).then(() => self.clients.claim())));

async function netFirst(req) {
  const c = await caches.open(SHELL);
  try {
    const r = await fetch(req.url, { cache: 'no-cache', signal: AbortSignal.timeout(6000) }); // GitHub Pages laisse sinon 10 min de cache
    if (r.ok) {
      c.put(req, r.clone());
      // Les journées passées ne servent plus.
      if (req.url.endsWith('data/index.json')) r.clone().json().then(async ix => {
        for (const k of await c.keys()) { const d = /(\d{4}-\d\d-\d\d)\.json$/.exec(k.url)?.[1]; if (d && !ix.days.includes(d)) c.delete(k); }
      }).catch(() => {});
    }
    return r;
  } catch (err) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}
async function imgFirst(req) {
  const c = await caches.open(IMG), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') {
    await c.put(req, r.clone()).catch(() => {});
    const ks = await c.keys();
    if (ks.length > 400) await Promise.all(ks.slice(0, ks.length - 400).map(k => c.delete(k)));
  }
  return r;
}
self.addEventListener('fetch', e => {
  const { request: q } = e;
  if (q.method !== 'GET') return;
  if (q.destination === 'image') e.respondWith(imgFirst(q));
  else if (new URL(q.url).origin === location.origin) e.respondWith(netFirst(q));
});
