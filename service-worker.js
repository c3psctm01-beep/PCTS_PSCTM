const BUILD_HASH = '20261231';
const CACHE_NAME = 'pcts-pea-v8.60-cache-20261231';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manual-content.html',
  './style.css',
  './manual.css',
  './psctm-dashboard.css',
  './ui-modern.css',
  './clsd-closing.css',
  './employee-work.css',
  './ui-futuristic.css',
  './pcts-pro-features.css',
  './perf-boost.css',
  './lazy-libs.js',
  './charts-3d.js',
  './thai-date.js',
  './draft-autosave.js',
  './line-notifier.js',
  './app.js',
  './clsd-closing.js',
  './employee-work.js',
  './pdf-report.js',
  './admin-users.js',
  './disbursement.js',
  './ai-chat.js',
  './work-report.js',
  './mobile-nav.js',
  './ui-futuristic.js',
  './watermark.js',
  './signature-pad.js',
  './gis-map.js',
  './realtime-sync.js',
  './pwa-setup.js',
  './contract-eot.js',
  './photo-zip-downloader.js',
  './tower-matrix.js',
  './drawing-parser.js',
  './scurve-export.js',
  './punch-list.js',
  './before-after.js',
  './weather-widget.js',
  './calendar-manager.js',
  './assets/lucide.min.js',
  './assets/icon.svg',
  './assets/favicon-32.png',
  './assets/icon-180.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-192.png',
  './assets/icon-maskable-512.png',
  './psctm-supabase-config.js',
  './psctm-storage.js',
  './psctm-validator.js',
  './psctm-parser.js',
  './psctm-dashboard.js',
  './pcts-pro-features.js',
  './executive-pptx.js',
  './pcts-construction-manager.js',
  './mascot.jpg',
  './manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return Promise.allSettled(STATIC_ASSETS.map((asset) => cache.add(new Request(asset, { cache: 'reload' }))));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keyList) => {
        return Promise.all(
          keyList.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
            return Promise.resolve();
          })
        );
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  // Only handle same-origin GET requests; never intercept POST, Supabase, Google Apps Script, or external CDNs
  if (event.request.method !== 'GET') return;

  let reqUrl;
  try {
    reqUrl = new URL(event.request.url);
  } catch (_) {
    return;
  }

  if (reqUrl.origin !== self.location.origin) return;
  if (reqUrl.pathname.includes('/api/') || reqUrl.pathname.includes('/data/') || reqUrl.pathname.includes('/supabase/')) {
    return;
  }

  // Always revalidate HTML, JS, CSS, and JSON against ETag/Last-Modified so deployments update immediately without stale CDN/disk cache
  const shouldRevalidate = (event.request.mode === 'navigate') || /\.(?:html|js|css|json)$/i.test(reqUrl.pathname);
  const networkReq = shouldRevalidate
    ? new Request(event.request.url, { cache: 'no-cache' })
    : event.request;

  event.respondWith(
    fetch(networkReq)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return response;
      })
      .catch(async () => {
        // Match ignoring ?v=... cache-busting query strings so offline fallback never resolves to undefined
        const cached = await caches.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          const shell = await caches.match('./index.html', { ignoreSearch: true });
          if (shell) return shell;
        }
        return Response.error();
      })
  );
});
