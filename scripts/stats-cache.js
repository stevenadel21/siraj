/* العدّاد في كاش الـSW، والصفحة بتفتح من غير نت من غير ما تقع على موديول ناقص
   node scripts/stats-cache.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 },
    userDataDir: '/tmp/pp/stats-' + Date.now(),
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
  const failed = [];
  // مش بنكتب صفوف تجريبية في العدّاد: بنقطع أي كلام مع سوبابيز
  await p.setRequestInterception(true);
  p.on('request', r => (r.url().includes('supabase.co') ? r.abort() : r.continue()));
  p.on('requestfailed', r => { if (!r.url().includes('supabase.co')) failed.push(r.url().slice(0, 90)); });

  await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(3200);

  const online = await p.evaluate(async () => {
    const perf = performance.getEntriesByType('resource').map(e => e.name).filter(n => /stats\.js|push\.js/.test(n));
    await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    const name = keys.filter(k => /siraj-v/.test(k)).sort().pop();
    const cache = await caches.open(name);
    const urls = (await cache.keys()).map(r => r.url);
    return {
      cacheName: name, cachedCount: urls.length,
      cachedStats: urls.filter(u => u.includes('stats.js')),
      cachedPush: urls.filter(u => u.includes('push.js')),
      perf, controller: !!navigator.serviceWorker.controller,
    };
  });

  // من غير نت: التطبيق لازم يفتح، والموديول يكون في الكاش
  await p.setOfflineMode(true);
  await p.reload({ waitUntil: 'domcontentloaded' }).catch(e => errs.push('reload: ' + String(e).slice(0, 60)));
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(2200);
  const offline = await p.evaluate(async () => {
    const keys = await caches.keys();
    const name = keys.filter(k => /siraj-v/.test(k)).sort().pop();
    const cache = await caches.open(name);
    const hit = await cache.match('js/lib/stats.js');
    return {
      ready: document.body.classList.contains('ready'),
      title: (document.querySelector('#view h1') || {}).textContent || '',
      statsInCache: !!hit,
      controller: !!navigator.serviceWorker.controller,
    };
  });
  await p.setOfflineMode(false);
  console.log(JSON.stringify({ VER, online, offline, errs, failed }, null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
