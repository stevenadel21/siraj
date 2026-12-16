/* الساعة هي اللي بتقود الأجبية: بنزوّر الساعة وبنشوف الشاشة بتتغيّر لوحدها
   node scripts/agpeya-clock.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const at = (h, m, s) => { const d = new Date(); d.setHours(h, m, s, 0); return d.getTime(); };
const off = (h, m, s) => at(h, m, s) - Date.now();

(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/agp-' + Date.now() });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  let navs = 0; p.on('framenavigated', f => { if (f === p.mainFrame()) navs++; });
  await p.evaluateOnNewDocument(() => {
    const R = Date;
    window.__off = 0;
    function F(...a) { return a.length ? new R(...a) : new R(R.now() + window.__off); }
    F.prototype = R.prototype; F.now = () => R.now() + window.__off; F.parse = R.parse; F.UTC = R.UTC;
    window.Date = F;
    window.__iv = new Set();
    const si = window.setInterval, ci = window.clearInterval;
    window.setInterval = (f, ms) => { const id = si(f, ms); window.__iv.add(id); return id; };
    window.clearInterval = id => { window.__iv.delete(id); return ci(id); };
  });
  await p.evaluateOnNewDocument(o => { window.__off = o; }, off(8, 59, 40));
  await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(1500);
  const ivHome = await p.evaluate(() => window.__iv.size);
  await p.evaluate(() => { location.hash = '#/agpeya'; });
  await sleep(1800);
  const read = () => p.evaluate(() => {
    const nowRow = document.querySelector('#agp-list .bookitem.isnow');
    const nextRow = document.querySelector('#agp-list .bookitem.isnext');
    const clock = new Date();
    return {
      hhmm: String(clock.getHours()).padStart(2, '0') + ':' + String(clock.getMinutes()).padStart(2, '0') + ':' + String(clock.getSeconds()).padStart(2, '0'),
      now: (document.querySelector('#agp-now') || {}).textContent,
      next: (document.querySelector('#agp-next') || {}).textContent,
      nowRow: nowRow ? nowRow.dataset.h : null,
      nextRow: nextRow ? nextRow.dataset.h : null,
      tag: nowRow ? getComputedStyle(nowRow.querySelector('.nowtag')).display : null,
      chipOn: Array.from(document.querySelectorAll('#agp-chips .chip.on')).map(c => c.dataset.h),
      iv: window.__iv.size,
    };
  });
  const before = await read();
  await p.screenshot({ path: '/tmp/clock-agpeya-before.png' });
  navs = 0;
  await sleep(42000);   // نعدّي حدود ٩:٠٠ بالساعة المزوّرة
  const after = await read();
  await p.screenshot({ path: '/tmp/clock-agpeya-after.png' });
  const navsDuring = navs;
  // نروح للرئيسية ونتأكد إن المؤقّت اتلغى
  await p.evaluate(() => { location.hash = '#/'; });
  await sleep(1500);
  const ivAfterLeave = await p.evaluate(() => window.__iv.size);
  // كارت الصلاة على الرئيسية: نجيب الساعة لـ ٢٠:٥٩:٣٠ وبعدها نعدّي ٢١:٠٠ ونرجّع التطبيق للمقدمة
  await p.evaluate(o => { window.__off = o; }, off(20, 59, 30));
  await p.evaluate(() => { location.hash = '#/agpeya'; }); await sleep(600);
  await p.evaluate(() => { location.hash = '#/'; }); await sleep(1800);
  const homeBefore = await p.evaluate(() => ({ name: (document.querySelector('#pray-name') || {}).textContent, time: (document.querySelector('#pray-time') || {}).textContent, href: (document.querySelector('.td-pray') || {}).getAttribute ? document.querySelector('.td-pray').getAttribute('href') : null }));
  await p.screenshot({ path: '/tmp/clock-home-before.png' });
  navs = 0;
  await p.evaluate(o => { window.__off = o; }, off(21, 0, 12));
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(700);
  const homeAfter = await p.evaluate(() => ({ name: (document.querySelector('#pray-name') || {}).textContent, time: (document.querySelector('#pray-time') || {}).textContent, href: (document.querySelector('.td-pray') || {}).getAttribute ? document.querySelector('.td-pray').getAttribute('href') : null }));
  await p.screenshot({ path: '/tmp/clock-home-after.png' });
  const navsHome = navs;
  // ليل: ٢٣:٠٠ وبعدها ٠٠:٣٠
  const night = [];
  for (const [h, m] of [[23, 0], [0, 30], [5, 50], [6, 10]]) {
    await p.evaluate(o => { window.__off = o; }, off(h, m, 0));
    await p.evaluate(() => { location.hash = '#/agpeya'; }); await sleep(1200);
    const r = await p.evaluate(() => ({
      now: (document.querySelector('#agp-now') || {}).textContent,
      next: (document.querySelector('#agp-next') || {}).textContent,
      nowRow: (document.querySelector('#agp-list .bookitem.isnow') || {}).dataset ? document.querySelector('#agp-list .bookitem.isnow').dataset.h : null,
    }));
    night.push(Object.assign({ clock: `${h}:${String(m).padStart(2, '0')}` }, r));
  }
  console.log(JSON.stringify({ ivHome, before, after, navsDuring, ivAfterLeave, homeBefore, homeAfter, navsHome, night, errs }, null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
