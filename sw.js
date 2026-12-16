const VERSION = 'siraj-v242';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/lib/db.js', 'js/lib/format.js', 'js/lib/ui.js', 'js/lib/bible.js',
  'js/lib/state.js', 'js/lib/clock.js', 'js/lib/tour.js', 'js/lib/stats.js', 'js/lib/verse.js', 'js/lib/explain.js', 'js/lib/pages.js', 'js/lib/bookmarks.js', 'js/lib/luka.js', 'js/lib/notify.js', 'js/lib/notify-ask.js', 'js/lib/church.js', 'js/lib/install.js', 'js/lib/share.js', 'js/lib/push.js', 'js/lib/reflections.js', 'js/lib/native.js', 'js/lib/bulk.js', 'js/lib/offline.js',
  'js/screens/home.js', 'js/screens/bible.js', 'js/screens/reading.js', 'js/screens/agpeya.js',
  'js/screens/recorder.js', 'js/screens/notebook.js', 'js/screens/progress.js', 'js/screens/settings.js', 'js/screens/plan.js', 'js/screens/backfill.js', 'js/screens/notify.js', 'js/screens/backup.js', 'js/screens/plans.js', 'js/screens/explain.js', 'js/screens/shared.js',
  'data/bible/books.json', 'data/agpeya.json', 'data/verses.json', 'data/luka.json',
  'data/fathers/1CH.json', 'data/fathers/1CO.json', 'data/fathers/1JN.json', 'data/fathers/1KI.json', 'data/fathers/1PE.json', 'data/fathers/1SA.json', 'data/fathers/1TH.json', 'data/fathers/1TI.json', 'data/fathers/2CH.json', 'data/fathers/2CO.json', 'data/fathers/2JN.json', 'data/fathers/2KI.json', 'data/fathers/2PE.json', 'data/fathers/2SA.json', 'data/fathers/2TH.json', 'data/fathers/2TI.json', 'data/fathers/3JN.json', 'data/fathers/ACT.json', 'data/fathers/AMO.json', 'data/fathers/COL.json', 'data/fathers/DAN.json', 'data/fathers/DEU.json', 'data/fathers/ECC.json', 'data/fathers/EPH.json', 'data/fathers/EST.json', 'data/fathers/EXO.json', 'data/fathers/EZK.json', 'data/fathers/EZR.json', 'data/fathers/GAL.json', 'data/fathers/GEN.json', 'data/fathers/HAB.json', 'data/fathers/HAG.json', 'data/fathers/HEB.json', 'data/fathers/HOS.json', 'data/fathers/ISA.json', 'data/fathers/JAS.json', 'data/fathers/JDG.json', 'data/fathers/JER.json', 'data/fathers/JHN.json', 'data/fathers/JOB.json', 'data/fathers/JOL.json', 'data/fathers/JON.json', 'data/fathers/JOS.json', 'data/fathers/JUD.json', 'data/fathers/LAM.json', 'data/fathers/LEV.json', 'data/fathers/LUK.json', 'data/fathers/MAL.json', 'data/fathers/MAT.json', 'data/fathers/MIC.json', 'data/fathers/MRK.json', 'data/fathers/NAM.json', 'data/fathers/NEH.json', 'data/fathers/NUM.json', 'data/fathers/OBA.json', 'data/fathers/PHM.json', 'data/fathers/PHP.json', 'data/fathers/PRO.json', 'data/fathers/PSA.json', 'data/fathers/REV.json', 'data/fathers/ROM.json', 'data/fathers/RUT.json', 'data/fathers/SNG.json', 'data/fathers/TIT.json', 'data/fathers/ZEC.json', 'data/fathers/ZEP.json',
  'data/fathers/PSA.json', 'data/fathers/ACT.json', 'data/fathers/ROM.json', 'data/fathers/1CO.json', 'data/fathers/2CO.json',
  'fonts/cairo-400.woff2', 'fonts/amiri-400.woff2', 'fonts/amiri-700.woff2', 'fonts/plex-400.woff2',
  'fonts/plex-500.woff2', 'fonts/plex-600.woff2', 'fonts/plex-700.woff2',
  'icons/apple-touch-icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'icons/favicon-32.png', 'icons/badge-96.png', 'assets/notify-card.png',
  'assets/scenes/steven-night-art.jpg', 'assets/scenes/steven-morning-art.jpg'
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

/* ---------- التذكيرات ----------
   الصفحة بتكتب الموعد الجاهز في kv 'reminder'، والـSW بيبعته لو المتصفح
   صحّاه في وقته. لو فات الوقت أكتر من النافذة، مابنبعتهوش متأخر. */
function idb() {
  return new Promise((resolve) => {
    let req;
    try { req = indexedDB.open('siraj', 1); } catch (e) { return resolve(null); }
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function kvRead(key) {
  const db = await idb();
  if (!db) return null;
  try {
    return await new Promise((resolve) => {
      const r = db.transaction('kv', 'readonly').objectStore('kv').get(key);
      r.onsuccess = () => resolve(r.result === undefined ? null : r.result);
      r.onerror = () => resolve(null);
    });
  } catch (e) { return null; }
}

async function kvWrite(key, value) {
  const db = await idb();
  if (!db) return;
  try {
    await new Promise((resolve) => {
      const r = db.transaction('kv', 'readwrite').objectStore('kv').put(value, key);
      r.onsuccess = () => resolve();
      r.onerror = () => resolve();
    });
  } catch (e) {}
}

async function deliverDue() {
  const rec = await kvRead('reminder');
  if (!rec || !rec.at || !rec.title) return;
  const at = Date.parse(rec.at);
  const now = Date.now();
  const win = (Number(rec.windowMin) || 240) * 60000;
  if (!(now >= at && now - at <= win)) return;
  const done = (await kvRead('reminderDone')) || {};
  if (done[rec.kind] === rec.at) return;
  await showSiraj(rec.title, rec.body || '', rec.url || './', rec.tag || 'siraj');
  done[rec.kind] = rec.at;
  await kvWrite('reminderDone', done);
}

self.addEventListener('periodicsync', e => {
  if (e.tag !== 'siraj-reminders') return;
  e.waitUntil(deliverDue());
});

self.addEventListener('sync', e => {
  if (e.tag !== 'siraj-reminders') return;
  e.waitUntil(deliverDue());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if ('focus' in c) {
        try { await c.navigate(url); } catch (err) {}
        return c.focus();
      }
    }
    return self.clients.openWindow(url);
  })());
});

/* ---------- إشعار واحد بشكل واحد، من أي مصدر ---------- */
// صورة التطبيق الكبيرة + الآية كنص في نفس الإشعار.
const abs = (p) => new URL(p, self.registration.scope).href;
async function showSiraj(title, body, url, tag) {
  return self.registration.showNotification(title || 'SIRAJ', {
    body: body || '',
    // الأيقونة الكبيرة: أيقونة التطبيق الملوّنة
    icon: abs('icons/icon-192.png'),
    // شريط الحالة: لازم سيلويت أبيض على شفاف، ولو أخد صورة ملوّنة بيطلع مربع أبيض
    badge: abs('icons/badge-96.png'),
    // الصورة الكبيرة: فنه، وبيفضل في الإشعار
    image: abs('assets/notify-card.png'),
    tag: tag || 'siraj',
    renotify: true,
    lang: 'ar',
    dir: 'rtl',
    silent: false,
    data: { url: url || './' },
  });
}

// نفس المسار بالظبط لزر «جرّب إشعار» جوه التطبيق
self.addEventListener('message', e => {
  const m = e.data || {};
  if (m.type !== 'siraj-notify') return;
  e.waitUntil(showSiraj(m.title, m.body, m.url, m.tag));
});

/* ---------- ويب بوش: الآية اليومية من السيرفر ---------- */
self.addEventListener('push', e => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (err) { data = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(showSiraj(data.title, data.body, data.url, data.tag || 'siraj-verse'));
});

// أسفار الخطة بتتحفظ بدري عشان القراية تشتغل من غير نت من أول فتحة
const broadcast = (msg) => {
  try {
    return self.clients.matchAll({ includeUncontrolled: true })
      .then(cs => { cs.forEach(c => { try { c.postMessage(msg); } catch (e) {} }); })
      .catch(() => {});
  } catch (e) { return Promise.resolve(); }
};

async function cacheBooks(cache, ids, onStep) {
  let done = 0;
  for (const id of ids) {
    const url = `data/bible/books/${id}.json`;
    try {
      if (!(await cache.match(url))) await cache.add(new Request(url, { cache: 'reload' }));
    } catch (err) { /* شبكة وحشة: بيفضل زي ما هو */ }
    done += 1;
    if (onStep) onStep(done, ids.length);
  }
}

self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'siraj-precache-books' && Array.isArray(d.books)) {
    const job = (async () => {
      const cache = await caches.open(VERSION);
      const ids = d.books.slice(0, 6).map(String).filter(b => /^[1-3]?[A-Z]{2,3}$/.test(b));
      await cacheBooks(cache, ids, null);
    })();
    if (e.waitUntil) e.waitUntil(job);
    return;
  }
  if (d.type === 'siraj-precache-all') {
    const job = (async () => {
      const cache = await caches.open(VERSION);
      let ids = [];
      try {
        let res = await cache.match('data/bible/books.json');
        if (!res) res = await fetch('data/bible/books.json', { cache: 'reload' });
        const meta = await res.json();
        ids = (Array.isArray(meta) ? meta : []).map(b => b && b.id).filter(Boolean);
      } catch (err) { ids = []; }
      if (!ids.length) { broadcast({ type: 'siraj-precache-done', total: 0 }); return; }
      await cacheBooks(cache, ids, (done, total) => {
        if (done % 4 === 0 || done === total) broadcast({ type: 'siraj-precache-progress', done, total });
      });
      broadcast({ type: 'siraj-precache-done', total: ids.length });
    })();
    if (e.waitUntil) e.waitUntil(job);
  }
});
