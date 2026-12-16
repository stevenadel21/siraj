/* زرار الرئيسية في كل شاشة: العدد بالظبط، وشكل الشاشات اللي كان ناقصها.
   node scripts/homebtn-audit.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ROUTES = ['#/', '#/bible', '#/bible/PSA', '#/read/PSA/23', '#/agpeya', '#/agpeya/sext', '#/notebook', '#/progress',
  '#/settings', '#/plan', '#/notify', '#/backup', '#/plans', '#/rec/PSA/23', '#/r/nope'];
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/hbaudit',
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 90)));
  await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(1800);
  const rows = [];
  for (const r of ROUTES) {
    await p.evaluate(h => { location.hash = h; }, r);
    await sleep(1600);
    const info = await p.evaluate(h => {
      const btns = document.querySelectorAll('#view .homebtn');
      const nav = document.querySelector('.nav');
      const btn = btns[0];
      const rect = btn ? btn.getBoundingClientRect() : null;
      return {
        route: h,
        count: btns.length,
        where: btn ? (btn.closest('.rtop') ? 'rtop' : btn.closest('.rhead') ? 'rhead' : btn.closest('.appbar') ? 'appbar' : btn.closest('.homebar') ? 'homebar' : 'other') : '',
        rect: rect ? { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) } : null,
        navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null,
        btnBottom: rect ? Math.round(rect.bottom) : null,
      };
    }, r);
    rows.push(info);
    if (r === '#/notebook' || r === '#/progress') {
      await p.screenshot({ path: `/tmp/homebtn-${r.replace(/[#/]/g, '')}.png` });
    }
  }
  // ندوس عليه من مذكراتي ونتأكد إننا رحنا للرئيسية
  await p.evaluate(() => { location.hash = '#/notebook'; }); await sleep(1500);
  await p.click('#view .homebtn');
  await sleep(1200);
  const afterTap = await p.evaluate(() => ({ hash: location.hash, homeBtnCount: document.querySelectorAll('#view .homebtn').length }));
  console.log(JSON.stringify({ rows, afterTap, errs }, null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 200)); process.exit(1); });
