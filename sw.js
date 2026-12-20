// sw.js — offline cache for the Hive app (no build step, so the file list is explicit).

const CACHE = 'hive-v1';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/clock.js',
  './js/store.js',
  './js/logic.js',
  './js/ai.js',
  './js/demo.js',
  './js/strings.js',
  './js/util.js',
  './js/ui/components.js',
  './js/ui/setup.js',
  './js/ui/guided.js',
  './js/ui/buzz.js',
  './js/ui/log.js',
  './js/ui/urge.js',
  './js/ui/hive.js',
  './js/ui/nektar.js',
  './js/ui/history.js',
  './js/ui/review.js',
  './js/ui/edit.js',
  './js/ui/daytype.js',
  './js/ui/settings.js',
  './js/ui/rough.js',
  './js/ui/away.js',
  './art/bee-cheer.svg',
  './art/bee-cozy.svg',
  './art/bee-focus.svg',
  './art/bee-hello.svg',
  './art/bee-sleep.svg',
  './art/comb-cell-empty.svg',
  './art/comb-cell-full.svg',
  './art/comb-section.svg',
  './art/honey-drop.svg',
  './art/honey-hex-coin.svg',
  './art/honey-pot.svg',
  './art/scene-meadow.svg',
  './art/tab-buzz.svg',
  './art/tab-history.svg',
  './art/tab-hive.svg',
  './art/tab-log.svg',
  './art/tab-nektar.svg',
  './art/anim/anim-bee-breathe.svg',
  './art/anim/anim-bee-cheer.svg',
  './art/anim/anim-bee-cozy.svg',
  './art/anim/anim-bee-focus.svg',
  './art/anim/anim-bee-idle.svg',
  './art/anim/anim-bee-sleep.svg',
  './art/anim/anim-bee-wake.svg',
  './art/anim/anim-comb-fill.svg',
  './art/anim/anim-honey-coin.svg',
  './art/anim/anim-honey-pour.svg',
  './art/anim/anim-meadow-sky.svg',
  './art/anim/anim-sparkles.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => { /* one missing asset must not break install */ })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept cross-origin requests (fonts, etc.).
  if (url.origin !== location.origin) return;

  // Navigation: network-first so the app always loads fresh; the cached shell
  // is only a last-resort offline fallback.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Static assets: cache-first, but never substitute HTML for a script/image.
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
