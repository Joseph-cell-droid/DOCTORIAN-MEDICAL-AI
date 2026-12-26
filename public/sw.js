// Doctorian Service Worker v13 — Fast Shell Install + Public-Only API Caching & Logout Purge
const SHELL_CACHE = 'doctorian-shell-v13';
const RUNTIME_CACHE = 'doctorian-runtime-v13';
const API_CACHE = 'doctorian-public-api-v13';

// Only tiny core shell assets on initial SW install; all photos/chunks cache lazily on use or via offline sync
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.png',
  '/logo.png',
  '/logo-192.png'
];

// Strictly non-sensitive, shared reference endpoints only.
// Private patient/clinical endpoints (/api/records, /api/medications, /api/patient-memory/,
// /api/network/messages, /api/emergency/logs, etc.) must NEVER enter shared SW Cache API storage;
// they are persisted per-user inside the encrypted IndexedDB offline vault instead.
const PUBLIC_CACHEABLE_API_PREFIXES = [
  '/api/guidelines',
  '/api/billing/plans',
  '/api/hospitals',
  '/api/offline-assets',
  '/api/ai/status'
];

function isPrivateOrNoStoreResponse(response) {
  const cc = (response.headers.get('cache-control') || '').toLowerCase();
  return cc.includes('private') || cc.includes('no-store');
}

function isPublicCacheableApiPath(pathname) {
  return PUBLIC_CACHEABLE_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function purgeAllApiCaches() {
  return caches.keys().then((names) =>
    Promise.all(
      names
        .filter((name) => name.includes('-api-') || name === API_CACHE)
        .map((name) => caches.delete(name))
    )
  );
}

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('network_timeout')), timeoutMs);
    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map((url) => cache.add(url).catch(() => null))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([SHELL_CACHE, RUNTIME_CACHE, API_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.map((name) => (!validCaches.has(name) ? caches.delete(name) : Promise.resolve(false)))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const net = fetch(event.request)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(event.request, copy));
            }
            return res;
          })
          .catch(() => cached || new Response('', { status: 404 }));
        return cached || net;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.includes('/ws') ||
    url.pathname.includes('/live') ||
    url.pathname.includes('/stream') ||
    event.request.headers.get('accept')?.includes('text/event-stream')
  ) {
    return;
  }

  // 1. Public Reference GET API Endpoints -> Fast Network with Cached Fallback on Offline/Slow Links
  if (url.pathname.startsWith('/api/')) {
    if (url.pathname.startsWith('/api/download-app-')) {
      return;
    }
    if (!isPublicCacheableApiPath(url.pathname)) {
      return;
    }

    event.respondWith(
      fetchWithTimeout(event.request, 4500)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200 && !isPrivateOrNoStoreResponse(networkRes)) {
            const copy = networkRes.clone();
            caches.open(API_CACHE).then((cache) => cache.put(event.request, copy));
          }
          return networkRes;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          return new Response(
            JSON.stringify({ offline: true, cachedFallback: true, message: 'Offline mode active.' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        })
    );
    return;
  }

  // 2. SPA Navigation -> Fast Network (6s cap) with Instant Offline Shell Fallback
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetchWithTimeout(event.request, 6000)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return networkRes;
        })
        .catch(async () => {
          return (
            (await caches.match('/index.html')) ||
            (await caches.match('/')) ||
            new Response('Doctorian AI Offline Shell Unavailable', { status: 503 })
          );
        })
    );
    return;
  }

  // 3. Streamed Native Binary Packages -> Always stream directly (client handles offline fallback synthesis cleanly)
  if (url.pathname.startsWith('/downloads/') && !url.pathname.endsWith('.json')) {
    return;
  }

  // 4. Production Hashed Assets (/assets/*.js, *.css) -> CacheFirst for Instant Page Transitions
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((cachedRes) => {
        if (cachedRes) return cachedRes;
        return fetch(event.request).then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(event.request, copy));
          }
          return networkRes;
        });
      })
    );
    return;
  }

  // 5. Vite dev modules (/src/, /@vite/, /node_modules/) -> Bypass SW in live dev
  if (
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.endsWith('.tsx') ||
    url.pathname.endsWith('.ts')
  ) {
    return;
  }

  // 6. Icons, Portraits, Manifests, Media -> Stale-While-Revalidate (Zero-wait load when cached)
  event.respondWith(
    caches.match(event.request).then((cachedRes) => {
      const fetchPromise = fetch(event.request)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200 && (networkRes.type === 'basic' || networkRes.type === 'cors')) {
            const copy = networkRes.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(event.request, copy));
          }
          return networkRes;
        })
        .catch(() => cachedRes || new Response('', { status: 404 }));

      return cachedRes || fetchPromise;
    })
  );
});

self.addEventListener('message', (event) => {
  if (!event.data) return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (event.data.type === 'CLEAR_PRIVATE_CACHES') {
    event.waitUntil(purgeAllApiCaches());
    return;
  }
  if (event.data.type === 'PRECACHE_URLS' && Array.isArray(event.data.urls)) {
    const urls = event.data.urls.filter((u) => {
      if (typeof u !== 'string') return false;
      if (u.includes('/downloads/Doctorian-') && !u.endsWith('.json')) return false;
      if (u.startsWith('/api/')) {
        return isPublicCacheableApiPath(u);
      }
      return true;
    });
    event.waitUntil(
      Promise.allSettled(
        urls.map((u) => {
          const bucket = u.startsWith('/api/') ? API_CACHE : RUNTIME_CACHE;
          return caches.open(bucket).then((cache) =>
            cache.match(u).then((hit) => {
              if (hit && !u.startsWith('/api/')) return hit;
              return cache.add(u).catch(() => null);
            })
          );
        })
      )
    );
  }
});
