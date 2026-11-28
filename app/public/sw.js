const cacheName = 'asha-saathi-shell-__ASSET_VERSION__';
const assets = [
  '/',
  '/index.html',
  '/style.css',
  '/app.mjs',
  '/storage.mjs',
  '/audio.mjs',
  '/pcm.js',
  '/register.mjs',
  '/extract.mjs',
  '/icons.mjs',
  '/app.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/dm-sans.woff2',
  '/example-en.wav',
  '/example-hi.wav',
];
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(assets))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('asha-saathi-shell-') && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== 'GET' ||
    url.origin !== location.origin ||
    !assets.includes(url.pathname)
  )
    return;
  e.respondWith(
    caches
      .open(cacheName)
      .then(async (cache) => (await cache.match(url.pathname)) || fetch(e.request)),
  );
});
