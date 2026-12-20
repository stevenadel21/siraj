const VERSION = 'siraj-v484';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/all.css',
  'js/bundle.js',
  'sw-precache.js',
  'fonts/notonaskh-700.woff2',
  'fonts/cairo-400.woff2',
  'fonts/cinzel-500.woff2',
  'fonts/plex-400.woff2',
  'fonts/plex-700.woff2',
  'assets/scenes/home-bg-clean.webp',
  'assets/scenes/verse-art.webp'
];

/* كاش الأصول الثابت (صور، أيقونات، خطوط، بيانات) — بيفضل بين الإصدارات.
   لو اتفتح لكل نسخة كود، كل تحديث كان هينزّل ٣١ ميجا من أول وجديد. */
const STATIC = 'siraj-static-v1';
const VER_KEY = 'data/__precache-version';
try { importScripts('sw-precache.js'); } catch (e) {}
const FILL = (self.SIRAJ_PRECACHE || []).slice();

/* التركيب بيحط الحد الأدنى بس (١٣ ملف: الصفحة والكود والستايل والخطوط وخلفية الرئيسية).
   الـ١٥٧٥ ملف الباقيين بيتنزّلوا في الخلفية بعد ما الصفحة تبقى شغالة — قبل كده كان
   التنزيل بيدخل في نفس وقت فتح التطبيق، فأول فتح على شبكة موبايل كان بيطلع من غير صور
   وتاني فتح كان بيعلّق عند الستارة. */
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try {
      const cache = await caches.open(VERSION);
      await Promise.allSettled(SHELL.map(url => cache.add(new Request(url, { cache: 'reload' }))));
    } catch (err) {
      /* الكاش فشل؟ الموقع لازم يشتغل عادي من الشبكة — الـSW يتنحى بدل ما يعلّق */
      try { await self.registration.unregister(); } catch (e2) {}
    }
    try { await self.skipWaiting(); } catch (e3) {}
  })());
});

/* كاش صوت الأجبية: بيفضل بين الإصدارات — الملفات نزلت مرة على جهاز المستخدم
   ومش منطقي نمسحها مع كل تحديث كود. */
const AUDIO_CACHE = 'siraj-audio-v2';
const AUDIO_RE = /^https:\/\/github\.com\/stevenadel21\/siraj\/releases\/download\/agpeya-audio-v2\//;

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    /* بنسيب كاش الإصدار اللي قبله: لو الصفحة اتخدمت من كاش قديم والملفات الجديدة
       لسه بتتنزّل، الصفحة القديمة تلاقي ملفاتها بدل ما تعلّق. الباقي بيتمسح. */
    try {
      const keys = await caches.keys();
      const vers = keys.filter(k => /^siraj-v\d+$/.test(k)).sort((a, b) => Number(b.slice(7)) - Number(a.slice(7)));
      const keep = new Set([VERSION, vers[0], vers[1], AUDIO_CACHE, STATIC]);
      await Promise.all(keys.filter(k => !keep.has(k)).map(k => caches.delete(k)));
    } catch (err) {}
    try { await self.clients.claim(); } catch (e2) {}
    /* مفيش تنزيل هنا خالص: التفعيل بيخلص فورًا، والتنزيل بيبدأ لما الصفحة تقول
       إنها جاهزة (رسالة siraj-fill-all) */
  })());
});

/* ---------- تخزين كل التطبيق على الجهاز ----------
   المرة الأولى: بينزّل كل الأصول اللي ناقصة (بهدوء، من غير ما يعطّل حاجة).
   وبعد كده، مع كل إصدار جديد: بيتأكد من البيانات بتاعة المحتوى (data/…)
   بطلب شرطي (304 يعني مفيش تغيير) عشان الأجبية والقراءات توصل من غير
   ما نعيد تنزيل ٣١ ميجا كل مرة. */
async function syncStatic() {
  const cache = await caches.open(STATIC);
  const verRes = await cache.match(VER_KEY);
  const seen = verRes ? (await verRes.text()) : '';
  const recheck = seen !== VERSION;
  let i = 0, added = 0, changed = 0;

  const one = async (url) => {
    try {
      const hit = await cache.match(url, { ignoreSearch: true });
      if (hit && !(recheck && url.startsWith('data/'))) return;
      const headers = {};
      const etag = hit && hit.headers.get('etag');
      if (hit && etag) headers['If-None-Match'] = etag;
      const res = await fetch(new Request(url, { cache: 'reload', headers }));
      if (res && res.status === 304) return;
      if (res && res.ok) { await cache.put(url, res.clone()); hit ? changed++ : added++; }
    } catch (e) { /* شبكة وحشة: نحاول تاني في المرة الجاية */ }
  };

  /* ٣ طلبات بس في نفس الوقت، وفاصل بسيط بينهم — عشان التنزيل ما يزاحمش
     الصفحة وهي بتفتح (ده اللي كان بيخلي الصور تجي متأخرة أو ما تجيش) */
  const worker = async () => {
    while (i < FILL.length) { await one(FILL[i++]); await new Promise(r => setTimeout(r, 40)); }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (recheck) {
    try { await cache.put(VER_KEY, new Response(VERSION)); } catch (e) {}
  }
  broadcast({ type: 'siraj-fill-done', added, changed, total: FILL.length });
  return { added, changed, total: FILL.length };
}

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
      const cache = await caches.open(STATIC);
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
        const cache = await caches.open(STATIC);
        if (!(await cache.match(req, { ignoreSearch: true }))) return;
        const res = await fetch(new Request(req, { cache: 'reload' }));
        if (res && res.ok) await cache.put(req, res.clone());
      } catch (err) {}
    })());
    return;
  }

  /* الصفحة والكود: الكاش الأول والتحديث في الخلفية (stale-while-revalidate).
     قبل كده كانوا «الشبكة الأول»، وindex.html بقى ٢٣٤ كيلو، فكل فتحة على نت ضعيف
     كانت بتستنى تنزيل الصفحة كلها قبل أول رسم. دلوقتي أول رسم بيبان من الكاش فورًا،
     والنسخة الجديدة بتتحفظ في الخلفية وتشتغل في الفتحة اللي بعدها.
     الصفحة القديمة بتلاقي ملفاتها لأن كاش الإصدار اللي قبله بيتسيب (شوف activate). */
  if (isDoc || isCode) {
    const key = isDoc ? 'index.html' : req;
    // cache:'reload' بيتخطى كاش المتصفح نفسه، مش بس كاش الـSW —
    // Pages بيحط الملفات ١٠ دقايق في كاش المتصفح، فالتحديث كان بيتأخر
    const netP = fetch(new Request(req, { cache: 'reload' })).catch(() => null);
    e.waitUntil(netP.then(async (res) => {
      if (!res || !res.ok) return;
      try { const c = await caches.open(VERSION); await c.put(key, res.clone()); } catch (err) {}
    }).catch(() => {}));
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      /* ملفات الكود بتتخزن في التركيب من غير ?v= — فبنطابق من غير الـquery
         جوه كاش الإصدار الحالي بس، عشان أول فتحة متحكَّم فيها ماتستناش الشبكة. */
      const hit = isDoc
        ? ((await cache.match('index.html')) || (await caches.match('index.html')))
        : ((await cache.match(req)) || (await cache.match(req, { ignoreSearch: true })));
      if (hit) return hit;
      const res = await netP;
      if (res) return res;
      const fallback = await cache.match('index.html');
      if (fallback) return fallback;
      throw new Error('offline');
    })());
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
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
  if (d.type === 'siraj-fill-all') {
    /* لو المستخدم مشغّل توفير البيانات، مننزّلش ٣١ ميجا من وراه */
    let saveData = false;
    try { saveData = Boolean(navigator.connection && navigator.connection.saveData); } catch (err) {}
    if (saveData) return;
    const job = syncStatic().catch(() => {});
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
