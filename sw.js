const VERSION = 'siraj-v428';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/lib/db.js',
  'js/lib/format.js',
  'js/lib/ui.js',
  'js/lib/bible.js',
  'js/lib/state.js',
  'js/lib/clock.js',
  'js/lib/tour.js',
  'js/lib/stats.js',
  'js/lib/verse.js',
  'js/lib/explain.js',
  'js/lib/pages.js',
  'js/lib/bookmarks.js',
  'js/lib/luka.js',
  'js/lib/notify.js',
  'js/lib/notify-ask.js',
  'js/lib/church.js',
  'js/lib/install.js',
  'js/lib/share.js',
  'js/lib/push.js',
  'js/lib/reflections.js',
  'js/lib/native.js',
  'js/lib/bulk.js',
  'js/lib/pick.js',
  'js/lib/auth.js',
  'js/lib/account-ui.js',
  'js/lib/offline.js',
  'js/lib/readings.js',
  'js/lib/audio-cache.js',
  'js/lib/toc.js',
  'js/lib/partsnav.js',
  'js/screens/home.js',
  'js/screens/bible.js',
  'js/screens/reading.js',
  'js/screens/agpeya.js',
  'js/screens/recorder.js',
  'js/screens/notebook.js',
  'js/screens/progress.js',
  'js/screens/settings.js',
  'js/screens/plan.js',
  'js/screens/backfill.js',
  'js/screens/notify.js',
  'js/screens/backup.js',
  'js/screens/plans.js',
  'js/screens/explain.js',
  'js/screens/shared.js',
  'data/bible/books.json',
  'css/overrides.css',
  'js/lib/card.js',
  'js/lib/covenant.js',
  'js/lib/emblems.js',
  'js/lib/pages-flow.js',
  'js/lib/search.js',
  'js/lib/voice.js',
  'js/screens/liturgy.js',
  'js/screens/search.js'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.allSettled(SHELL.map(url => cache.add(new Request(url, { cache: 'reload' }))));
    self.skipWaiting();
  })());
});

/* كاش صوت الأجبية: بيفضل بين الإصدارات — الملفات نزلت مرة على جهاز المستخدم
   ومش منطقي نمسحها مع كل تحديث كود. */
const AUDIO_CACHE = 'siraj-audio-v2';
const AUDIO_RE = /^https:\/\/github\.com\/stevenadel21\/siraj\/releases\/download\/agpeya-audio-v2\//;

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VERSION && k !== AUDIO_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  /* صوت الأجبية: كاش الأول على طول — لو مشينا على الشبكة الأول يبقى مفيش فايدة
     من إن الملف محفوظ، والمستخدم هيستنى نفس الانتظار كل مرة. */
  if (AUDIO_RE.test(req.url)) {
    e.respondWith((async () => {
      const cache = await caches.open(AUDIO_CACHE);
      const hit = await cache.match(req.url, { ignoreVary: true });
      if (hit) return hit;
      return fetch(req);
    })());
    return;
  }

  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const isDoc = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  const isCode = /\.(js|css|webmanifest)$/.test(url.pathname);
  const isData = url.pathname.includes('/data/');
  // البيانات والخطوط والصور: من الكاش على طول والتحديث في الخلفية.
  // الكود والصفحات بيفضلوا «الشبكة الأول» عشان التحديث يوصل.
  const isStatic = !isDoc && !isCode
    && (isData || /\.(woff2?|webp|png|jpe?g|svg|json|mp3|m4a)$/.test(url.pathname));

  if (isStatic) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        const res = await fetch(new Request(req, { cache: 'reload' }));
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        const fallback = await cache.match('index.html');
        if (fallback) return fallback;
        throw err;
      }
    })());
    // التحديث في الخلفية: النسخة اللي في الكاش بتتخدم فورًا، والجديدة بتتحفظ بعدها
    e.waitUntil((async () => {
      try {
        const cache = await caches.open(VERSION);
        if (!(await cache.match(req, { ignoreSearch: true }))) return;
        const res = await fetch(new Request(req, { cache: 'reload' }));
        if (res && res.ok) await cache.put(req, res.clone());
      } catch (err) {}
    })());
    return;
  }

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
    // أي حاجة تانية (زي ملفات مش معروفة): الشبكة الأول برضه، والكاش لما مفيش نت
    try {
      const res = await fetch(new Request(req, { cache: 'reload' }));
      if (res && res.ok && (isData || /\.(woff2|webp|png|jpg|jpeg|svg|json)$/.test(url.pathname))) {
        cache.put(req, res.clone());
      }
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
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
    // من غير رقم نسخة: لو db.js رفع DB_VER، الفتح برقم قديم كان بيفشل
    // والتذكيرات بتبطّل من غير ما حد يفهم ليه
    try { req = indexedDB.open('siraj'); } catch (e) { return resolve(null); }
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
