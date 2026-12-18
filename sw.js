/* Service worker : garde l'app en cache pour qu'elle marche sans réseau.
   Après chaque modification publiée, change VERSION pour forcer la mise à jour. */
const VERSION = 'trois-verres-v2';
const ASSETS = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'manifest.webmanifest',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/favicon-32.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Réseau d'abord (toujours la dernière version), cache si pas de réseau
   ou si le réseau met plus de 2,5 s à répondre (soirée avec mauvaise 4G). */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; });
    try {
      return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('lent')), 2500))]);
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit || net.catch(() => Response.error());
    }
  })());
});
