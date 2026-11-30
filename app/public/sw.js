const cacheName = 'asha-saathi-shell-__ASSET_VERSION__';
const assets = /* SHELL_ASSETS */ [];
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
  // A voice note shared from WhatsApp: keep it for the app, then open the app.
  if (e.request.method === 'POST' && url.origin === location.origin && url.pathname === '/share-target') {
    e.respondWith(
      (async () => {
        const form = await e.request.formData();
        const file = form.get('audio');
        if (file && typeof file !== 'string') {
          const cache = await caches.open('saathi-shared');
          await cache.put(
            '/shared-audio',
            new Response(file, { headers: { 'Content-Type': file.type || 'audio/ogg', 'X-File-Name': encodeURIComponent(file.name || 'note') } }),
          );
        }
        return Response.redirect('/?shared=audio', 303);
      })(),
    );
    return;
  }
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
