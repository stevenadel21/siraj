const VERSION = 'siraj-v10';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/lib/db.js', 'js/lib/format.js', 'js/lib/ui.js', 'js/lib/bible.js',
  'js/lib/state.js', 'js/lib/verse.js', 'js/lib/luka.js',
  'js/screens/home.js', 'js/screens/bible.js', 'js/screens/reading.js', 'js/screens/agpeya.js',
  'js/screens/recorder.js', 'js/screens/notebook.js', 'js/screens/progress.js', 'js/screens/settings.js', 'js/screens/plan.js', 'js/screens/backfill.js',
  'data/bible/books.json', 'data/agpeya.json', 'data/verses.json', 'data/luka.json',
  'fonts/amiri-400.woff2', 'fonts/amiri-700.woff2', 'fonts/plex-400.woff2',
  'fonts/plex-500.woff2', 'fonts/plex-600.woff2', 'fonts/plex-700.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.allSettled(SHELL.map(url => cache.add(new Request(url, { cache: 'reload' }))));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const isDoc = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  const isCode = /\.(js|css|webmanifest)$/.test(url.pathname);
  const isData = url.pathname.includes('/data/');

  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    // الصفحة: الشبكة الأول (علشان التحديثات توصل)، والكاش لو مفيش نت
    if (isDoc || isCode) {
      try {
        // cache:'reload' بيتخطى كاش المتصفح نفسه، مش بس كاش الـSW —
        // Pages بيحط الملفات ١٠ دقايق في كاش المتصفح، فالتحديث كان بيتأخر
        const res = await fetch(new Request(req, { cache: 'reload' }));
        if (res && res.ok) cache.put(isDoc ? 'index.html' : req, res.clone());
        return res;
      } catch (err) {
        const hit = await cache.match(isDoc ? 'index.html' : req, { ignoreSearch: true });
        if (hit) return hit;
        throw err;
      }
    }
    // الملفات الثابتة والنصوص: كاش فورًا + تحديث في الخلفية
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) {
      // cache:'reload' هنا كمان — من غيرها التحديث بيستنى كاش المتصفح (١٠ دقايق على Pages)
      fetch(new Request(req, { cache: 'reload' })).then(res => { if (res && res.ok) cache.put(req, res.clone()); }).catch(() => {});
      return hit;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok && (isData || url.pathname.endsWith('.woff2') || url.pathname.endsWith('.js') || url.pathname.endsWith('.css'))) {
        cache.put(req, res.clone());
      }
      return res;
    } catch (err) {
      const fallback = await cache.match('index.html');
      if (fallback) return fallback;
      throw err;
    }
  })());
});
