/* رحلة النسخة الاحتياطية كاملة: نعلّم إصحاحات، نصدّر نص، نمسح كل حاجة (تليفون
   جديد)، نستورد النص، ونتأكد إن الأعداد رجعت زي ما كانت.
   node scripts/backup-roundtrip.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const launch = dir => puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  defaultViewport: { width: 390, height: 844 }, userDataDir: dir,
});
const URL0 = 'http://127.0.0.1:8098/index.html';
const ready = async p => { await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 }); await sleep(1500); };
const go = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await sleep(2200); };
const bodyText = p => p.evaluate(() => (document.querySelector('#view').innerText || '').replace(/\s+/g, ' ').trim());

(async () => {
  // ---------- A: جهاز أول ----------
  const A = await launch('/tmp/pp/rt-A');
  const a = await A.newPage();
  const errs = []; a.on('pageerror', e => errs.push('A:' + String(e).slice(0, 100)));
  await a.goto(URL0, { waitUntil: 'domcontentloaded' });
  await ready(a);
  await a.waitForSelector('.ob-wrap .ob-book', { timeout: 10000 });
  await a.click('.ob-book[data-b="GEN"]'); await sleep(700);
  await a.click('.ob-book[data-b="MAT"]'); await sleep(2000);
  // نعلّم ٣ إصحاحات
  for (const r of ['#/read/GEN/1', '#/read/GEN/2', '#/read/MAT/1']) {
    await go(a, r);
    await a.evaluate(() => {
      const b = Array.from(document.querySelectorAll('#view button')).find(x => /علّم كمقروء/.test(x.innerText));
      if (b) b.click();
    });
    await sleep(1200);
  }
  await a.evaluate(async () => {
    const S = await import('./js/lib/state.js?v=202');
    await S.saveReflection({ book: 'GEN', ch: 1, v: 1, text: 'اختبار النسخة الاحتياطية — التأمل ده لازم يرجع زي ما هو.', kind: 'text' });
  }).catch(e => errs.push('seed:' + String(e).slice(0, 80)));
  await sleep(800);
  await go(a, '#/backup');
  const before = await bodyText(a);
  await a.click('#copy');
  await sleep(1200);
  const payload = await a.evaluate(() => { const t = document.querySelector('#exp-text'); return t ? t.value : ''; });
  await A.close();

  // ---------- B: تليفون جديد ----------
  const B = await launch('/tmp/pp/rt-B');
  const b2 = await B.newPage();
  b2.on('pageerror', e => errs.push('B:' + String(e).slice(0, 100)));
  await b2.goto(URL0, { waitUntil: 'domcontentloaded' });
  await ready(b2);
  const fresh = await b2.evaluate(() => ({ onboard: !!document.querySelector('.ob-wrap'), text: (document.querySelector('#view').innerText || '').replace(/\s+/g, ' ').slice(0, 80) }));
  await go(b2, '#/backup');
  const emptyText = await bodyText(b2);
  await b2.evaluate(txt => { const t = document.querySelector('#imp-text'); t.value = txt; }, payload);
  await b2.click('#imp-text-go');
  await sleep(1200);
  const sheet = await b2.evaluate(() => { const s = document.querySelector('.cfx'); return s ? s.innerText.replace(/\s+/g, ' ').trim() : ''; });
  await b2.click('#cfx-go');
  await sleep(2500);
  const after = await bodyText(b2);
  await go(b2, '#/read/GEN/1');
  const gen1 = await b2.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('#view button')).find(x => /مقروء/.test(x.innerText));
    return btn ? btn.innerText.trim() : '';
  });
  await go(b2, '#/notebook');
  const nb = await bodyText(b2);
  await go(b2, '#/progress');
  const prog = await bodyText(b2);
  await b2.screenshot({ path: '/tmp/rt-progress.png' });
  await B.close();

  console.log(JSON.stringify({
    payloadBytes: payload.length,
    payloadHasApp: /"app":"SIRAJ"/.test(payload),
    before: before.slice(0, 160),
    freshDevice: fresh,
    emptyBackup: emptyText.slice(0, 120),
    sheet,
    after: after.slice(0, 200),
    gen1Mark: gen1,
    notebook: nb.slice(0, 260),
    progress: prog.slice(0, 200),
    errs,
  }, null, 1));
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
