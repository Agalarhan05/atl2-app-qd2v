// Сгенерировано gen-sw.mjs — не править руками.
const VERSION = "63469e4816d6";
const CACHE = 'atl2-app-' + VERSION;
const FILES = [
  "index.html",
  "js/pwa-register.js",
  "manifest.webmanifest",
  "pwa/apple-touch-icon.png",
  "pwa/favicon-32.png",
  "pwa/icon-192.png",
  "pwa/icon-512.png",
  "pwa/icon-maskable-512.png"
];
const SCOPE = self.registration.scope;
const URLS = new Set(FILES.map(f => new URL(f, SCOPE).href));
const INDEX = new URL('index.html', SCOPE).href;
// Эти разделы сайта не часть приложения: их не перехватываем.
const BYPASS = ['dl/', 'get/', 'compare/', 'version.txt'].map(p => new URL(p, SCOPE).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // По одному файлу: один битый файл не должен ронять установку целиком.
    const results = await Promise.allSettled(FILES.map(async f => {
      const res = await fetch(new Request(new URL(f, SCOPE).href, { cache: 'reload' }));
      if (!res.ok) throw new Error(f + ' ' + res.status);
      await cache.put(new URL(f, SCOPE).href, res);
    }));
    const bad = results.filter(r => r.status === 'rejected');
    if (bad.length) console.warn('[sw] not cached:', bad.map(r => String(r.reason)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('atl2-app-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'SW_ACTIVATED', version: VERSION });
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data === 'VERSION' && event.source) event.source.postMessage({ type: 'SW_VERSION', version: VERSION });
});

function cleanUrl(u) { const x = new URL(u); x.search = ''; x.hash = ''; return x.href; }

// Ответ 206 из закешированного файла (видео/аудио в Safari просят Range).
async function rangeResponse(cached, rangeHeader) {
  const buf = await cached.arrayBuffer();
  const size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(rangeHeader || '');
  let start = 0, end = size - 1;
  if (m) {
    if (m[1] === '' && m[2] !== '') { start = Math.max(0, size - Number(m[2])); }
    else { start = Number(m[1] || 0); if (m[2] !== '') end = Math.min(Number(m[2]), size - 1); }
  }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  }
  const headers = new Headers(cached.headers);
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  headers.set('Content-Length', String(end - start + 1));
  headers.set('Accept-Ranges', 'bytes');
  return new Response(buf.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  if (!url.startsWith(SCOPE)) return;                       // чужие адреса — как есть
  if (BYPASS.some(b => url.startsWith(b))) return;          // APK, страница скачивания, страница сравнения

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(INDEX);
      if (hit) return hit;
      try { return await fetch(req); } catch (e) { return Response.error(); }
    })());
    return;
  }

  const key = cleanUrl(url);
  const range = req.headers.get('range');
  if (URLS.has(key)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(key);
      if (hit) return range ? rangeResponse(hit, range) : hit;
      const res = await fetch(req);
      if (res.ok && res.status === 200 && !range) cache.put(key, res.clone());
      return res;
    })());
    return;
  }

  // Остальное своё (не из списка): сеть, при отсутствии сети — кеш, если там есть.
  if (range) return;
  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && res.status === 200) { const c = await caches.open(CACHE); c.put(key, res.clone()); }
      return res;
    } catch (e) {
      const hit = await caches.match(key);
      if (hit) return hit;
      throw e;
    }
  })());
});
