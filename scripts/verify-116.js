/* تحقق 1.1.6: شاشة الاسم أول مرة، الشكر بعد النشر، وزرار الرئيسية من أعمق شاشة.
   node scripts/verify-116.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const URL0 = 'http://127.0.0.1:8098/index.html';
const launch = (dir, w = 390, h = 844) => puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  defaultViewport: { width: w, height: h }, userDataDir: dir,
});
(async () => {
  const out = {};
  // ---------- ١) أول فتحة: الاسم بس ----------
  const b1 = await launch('/tmp/pp/v116a');
  const p1 = await b1.newPage();
  const e1 = []; p1.on('pageerror', e => e1.push(String(e).slice(0, 90)));
  await p1.goto(URL0, { waitUntil: 'domcontentloaded' });
  await p1.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(1600);
  out.firstScreen = await p1.evaluate(() => {
    const w = document.querySelector('.ob-wrap');
    const card = document.querySelector('.ob-card');
    return {
      hasWrap: !!w,
      fields: Array.from(document.querySelectorAll('.ob-wrap input')).map(i => i.placeholder),
      buttons: Array.from(document.querySelectorAll('.ob-wrap button')).map(b => (b.innerText || b.getAttribute('aria-label') || '').trim()).filter(Boolean),
      text: card ? card.innerText.replace(/\s+/g, ' ').trim() : '',
      fieldEmpty: (document.querySelector('#ob-name') || {}).value === '',
    };
  });
  await p1.screenshot({ path: '/tmp/v116-name.png' });
  // نكتب اسم ونكمل: لازم تطلع خطوة الأسفار وبعدها الرئيسية
  await p1.type('#ob-name', 'مينا');
  await p1.click('#ob-name-go');
  await sleep(900);
  out.afterName = await p1.evaluate(() => ({
    head: (document.querySelector('.ob-h b') || {}).innerText || '',
    books: document.querySelectorAll('.ob-book').length,
    skip: !!document.querySelector('.ob-x'),
  }));
  await p1.screenshot({ path: '/tmp/v116-step2.png' });
  // «بعدين» لازم تودّي للرئيسية
  await p1.click('.ob-x');
  await sleep(1400);
  out.skipToHome = await p1.evaluate(() => ({
    gone: !document.querySelector('.ob-wrap'),
    homeLine: (document.querySelector('.td-h') || {}).innerText || '',
  }));
  await p1.screenshot({ path: '/tmp/v116-home.png' });
  // الاسم اتحفظ؟ في الإعدادات
  await p1.evaluate(() => { location.hash = '#/settings'; }); await sleep(1800);
  out.nameInSettings = await p1.evaluate(() => (document.querySelector('#name') || {}).value || '');
  await b1.close();

  // ---------- ٢) الشكر بعد نشر حقيقي ----------
  const b2 = await launch('/tmp/pp/v116a');
  const p2 = await b2.newPage();
  const e2 = []; p2.on('pageerror', e => e2.push(String(e).slice(0, 90)));
  await p2.goto(URL0 + '#/rec/PSA/23', { waitUntil: 'domcontentloaded' });
  await p2.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(2200);
  const devId = await p2.evaluate(() => localStorage.getItem('siraj-device'));
  await p2.evaluate(() => {
    const t = document.querySelector('#reftxt');
    if (t) { t.value = 'اختبار شكر النشر — هيتشال بعد كده'; t.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  await p2.evaluate(() => { const b = document.querySelector('#save'); if (b) b.click(); });
  await sleep(2600);
  out.thanksToast = await p2.evaluate(() => {
    const t = document.querySelector('.toast');
    return t ? t.innerText.replace(/\s+/g, ' ').trim() : '';
  });
  await p2.screenshot({ path: '/tmp/v116-thanks.png' });
  // نمسح الصف المنشور من السيرفر بنفس مفتاح الجهاز
  const del = await p2.evaluate(async () => {
    const SB = 'https://eszjrjtitrmkbjjkdntg.supabase.co';
    const KEY = 'sb_publishable_Fliw91X0sveYlmgnVEzwzg_vUNqh_t9';
    const dev = localStorage.getItem('siraj-device');
    const r = await fetch(`${SB}/rest/v1/reflections?select=id,body,device_id&order=created_at.desc&limit=3`, {
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY },
    }).then(x => x.json()).catch(() => null);
    const mine = (r || []).filter(x => (x.body || '').indexOf('اختبار شكر النشر') >= 0);
    const res = [];
    for (const row of mine) {
      const d = await fetch(`${SB}/rest/v1/reflections?id=eq.${row.id}`, {
        method: 'DELETE',
        headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'x-device-id': dev },
      });
      res.push({ id: row.id, status: d.status });
    }
    const after = await fetch(`${SB}/rest/v1/reflections?select=id&body=ilike.*اختبار*شكر*`, {
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY },
    }).then(x => x.json()).catch(() => null);
    return { found: mine.length, deleted: res, remaining: Array.isArray(after) ? after.length : 'unknown' };
  });
  out.cleanup = del;
  await b2.close();

  // ---------- ٣) زرار الرئيسية من أعمق شاشة ----------
  for (const [route, name] of [['#/read/PSA/23', 'reading'], ['#/plans', 'plans'], ['#/backup', 'backup']]) {
    const b3 = await launch('/tmp/pp/v116a', 360, 640);
    const p3 = await b3.newPage();
    const e3 = []; p3.on('pageerror', e => e3.push(String(e).slice(0, 90)));
    await p3.goto(URL0, { waitUntil: 'domcontentloaded' });
    await p3.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
    await sleep(1600);
    await p3.evaluate(h => { location.hash = h; }, route);
    await sleep(2200);
    const before = await p3.evaluate(() => {
      const hb = document.querySelector('.homebtn');
      const bar = document.querySelector('#view .rhead') || document.querySelector('#view .rtop');
      const overflow = bar ? Math.round(bar.scrollWidth - bar.clientWidth) : null;
      return {
        hasHome: !!hb,
        homeRect: hb ? (r => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }))(hb.getBoundingClientRect()) : null,
        barOverflow: overflow,
        barChildren: bar ? bar.children.length : null,
      };
    });
    await p3.screenshot({ path: `/tmp/v116-home-${name}-before.png` });
    await p3.click('.homebtn').catch(() => {});
    await sleep(1500);
    const after = await p3.evaluate(() => ({ hash: location.hash, isHome: !document.querySelector('.homebtn') }));
    out[`home_${name}`] = { before, after, errs: e3 };
    await p3.screenshot({ path: `/tmp/v116-home-${name}-after.png` });
    await b3.close();
  }
  out.errs = [].concat(e1, e2);
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
