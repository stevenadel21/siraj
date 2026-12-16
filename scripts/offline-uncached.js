/* إشعار الصبح ممكن يشاور على إصحاح مش متحمّل، والنت مقطوع.
   بنحاكي ده بالحرف: بنمنع ملف الكتاب من الشبكة ومن الكاش، وبعدين بنحقن الهاش
   زي ما القشرة بتعمل. المطلوب شاشة مفهومة فيها زرار، مش شاشة فاضية.
   node scripts/offline-uncached.js "#/read/LAM/3" */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const target = process.argv[2] || '#/read/LAM/3';
const book = (target.split('/')[2] || 'LAM');
(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 },
    userDataDir: '/tmp/pp/uncprof',
  });
  const page = await browser.newPage();
  // اتصال محدود: بنقول للمتصفح إن فيه saveData، فالتطبيق مابنزّلش الكتاب كله
  await page.evaluateOnNewDocument(() => {
    try {
      Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true, effectiveType: '3g', type: 'cellular', downlink: 1.2, rtt: 300 }) });
    } catch (e) {}
  });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await page.goto('http://127.0.0.1:8098/index.html#/read/PSA/23', { waitUntil: 'networkidle2' });
  await sleep(4000);
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(3000);
  // نقفل النت، ونمنع ملف الكتاب ده بالتحديد (مش متحمّل)
  await page.setOfflineMode(true);
  await page.setRequestInterception(true);
  page.on('request', r => {
    const u = r.url();
    if (u.includes(`/books/${book}.json`) || u.includes(`/books/${book}.json`)) { r.abort().catch(() => {}); return; }
    r.continue().catch(() => {});
  });
  await page.evaluate(h => { location.hash = h; }, target);
  await sleep(4500);
  const res = await page.evaluate(() => {
    const v = document.querySelector('#view');
    const txt = (v ? v.innerText : '').replace(/\s+/g, ' ').trim();
    return {
      hash: location.hash,
      error: /حصلت مشكلة/.test(document.body.innerText),
      chars: txt.length,
      head: txt.slice(0, 200),
      buttons: Array.from(document.querySelectorAll('#view button, #view a.btn, #view a.btn-ghost')).map(b => b.innerText.trim()).slice(0, 8),
      spinner: !!document.querySelector('.spin, .loading, .skeleton'),
    };
  });
  await page.screenshot({ path: '/tmp/uncached.png' });
  await browser.close();
  console.log(JSON.stringify({ target, ...res, errs }));
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
