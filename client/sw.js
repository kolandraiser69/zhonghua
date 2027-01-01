// Hält die App-Dateien auf dem Gerät. Spieldaten laufen nur über den Socket und werden nie gespeichert.
// vite.config.ts setzt beim Bauen die Liste aller Dateien ein.
const FILES = __FILES__;
const CACHE = 'zh-__VERSION__';
const PATIENCE_MS = 2_500;

async function store() {
  const cache = await caches.open(CACHE);
  await Promise.all(
    FILES.map(async (file) => {
      // Dateien in /assets/ ändern sich nie, also vom vorigen Stand übernehmen.
      const known = file.startsWith('/assets/') && (await caches.match(file));
      const response = known || (await fetch(file, { cache: 'no-cache' }));
      if (!response.ok || (file === '/' && !isOurs(response))) throw new Error(file);
      await cache.put(file, response);
    }),
  );
}

async function takeOver() {
  for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
  await self.clients.claim();
  for (const client of await self.clients.matchAll()) client.postMessage({ type: 'files', files: FILES });
}

/** Render zeigt beim Aufwachen eine eigene Warteseite. Die ist nicht von uns. */
const isOurs = (response) => response.ok && response.headers.has('X-Zhonghua');

/** Erst der Server, damit niemand eine alte Fassung sieht. Schläft er, startet die App vom Gerät. */
async function page(request) {
  const network = fetch(request).catch(() => null);
  const wait = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS, null));
  const fresh = await Promise.race([network, wait]);
  if (fresh && isOurs(fresh)) return fresh;
  return (await caches.match('/')) ?? (await network) ?? Response.error();
}

/** Was nicht in der Liste steht, zum Beispiel der 3D-Tisch, bleibt erst nach dem ersten Benutzen auf dem Gerät. */
async function keep(request) {
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    void caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
  }
  return response;
}

self.addEventListener('install', (event) => {
  event.waitUntil(store());
  self.skipWaiting();
});
self.addEventListener('activate', (event) => event.waitUntil(takeOver()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && !/^\/(api|healthz)/.test(url.pathname)) event.respondWith(page(request));
  else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(request).then((known) => known ?? keep(request)));
  }
});
