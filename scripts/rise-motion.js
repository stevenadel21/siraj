/* حركة تعبئة الصليب: بنقيس مكان الحد الفاصل بالظبط، مش بالعين.
   node scripts/rise-motion.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const URL0 = 'http://127.0.0.1:8098/index.html';

const sample = (p, ms) => p.evaluate(async (windowMs) => {
  const read = () => {
    const r = document.querySelector('.ntx clipPath rect');
    if (!r || !r.y || !r.y.animVal) return null;
    return Math.round(r.y.animVal.value * 10) / 10;
  };
  // بنستنى لحد ما الشكل يظهر، وبعدها بنبدأ نأخد عيّنات
  const t0 = Date.now();
  while (Date.now() - t0 < 4000 && read() === null) await new Promise(r => setTimeout(r, 10));
  const start = Date.now();
  const out = [];
  const marks = [0, 150, 300, 500, 1000];
  let i = 0;
  while (i < marks.length) {
    const t = Date.now() - start;
    if (t >= marks[i]) { out.push({ t: marks[i], y: read() }); i++; continue; }
    await new Promise(r => setTimeout(r, 8));
  }
  return out;
}, ms);

(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/riseprof',
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.goto(URL0, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await p.waitForSelector('.ob-wrap .ob-book', { timeout: 10000 }).catch(() => {});
  await p.click('.ob-book[data-b="GEN"]').catch(() => {}); await sleep(700);
  await p.click('.ob-book[data-b="MAT"]').catch(() => {}); await sleep(2200);

  const markTo = async (target) => {
    await p.evaluate(async ([v, n]) => {
      const S = await import(`./js/lib/state.js?v=${v}`);
      const B = await import(`./js/lib/bible.js?v=${v}`);
      await B.loadMeta();
      let done = 0;
      for (const bk of B.booksByTestament(2)) {
        for (let c = 1; c <= bk.chapters && done < n; c++) if (!S.isRead(bk.id, c)) { S.markRead(bk.id, c); done++; }
        if (done >= n) break;
      }
      S.persist();
    }, [VER, target]);
  };

  // ١) من ٠٪ لـ ١٠٪: عيّنات على 0/150/300/500/1000 مللي
  await p.evaluate(() => { location.hash = '#/notebook'; }); await sleep(1500);
  await markTo(26);
  await p.evaluate(() => { location.hash = '#/'; });
  const first = await sample(p, 0);
  await sleep(600);

  // ٢) صورة في نص الطلوع (من ١٠٪ لـ ٢٠٪)
  await p.evaluate(() => { location.hash = '#/notebook'; }); await sleep(1500);
  await markTo(52);
  await p.evaluate(() => { location.hash = '#/'; });
  await p.evaluate(async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 4000 && !document.querySelector('.ntx clipPath rect')) await new Promise(r => setTimeout(r, 10));
    await new Promise(r => setTimeout(r, 300));
  });
  await p.screenshot({ path: '/tmp/rise-mid.png' });
  const midY = await p.evaluate(() => { const r = document.querySelector('.ntx clipPath rect'); return r ? Math.round(r.y.animVal.value * 10) / 10 : null; });
  await sleep(1200);

  // ٣) رايح جاي على إصحاح: لازم مايكونش فيه حركة تانية
  await p.evaluate(() => { location.hash = '#/read/PSA/23'; }); await sleep(2500);
  await p.evaluate(() => { location.hash = '#/'; });
  const back = await sample(p, 0);
  await sleep(600);
  const finalY = await p.evaluate(() => { const r = document.querySelector('.ntx clipPath rect'); return r ? Math.round(r.y.animVal.value * 10) / 10 : null; });
  const label = await p.evaluate(() => (document.querySelector('.ntx .tx b') || {}).innerText || '');
  await b.close();
  console.log(JSON.stringify({ first, midY, back, finalY, label, errs }, null, 1));
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
