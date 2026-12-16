/* إشعار في وقت مفيش نت: التطبيق بيفتح من الكاش، والقشرة بتحطّ هاش لإصحاح
   يمكن مايكونش متحمّل. المطلوب: شاشة مفهومة فيها زرار، مش شاشة فاضية.
   node scripts/offline-deeplink.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CASES = ['#/read/LAM/3', '#/read/MIC/6'];
(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 },
    userDataDir: '/tmp/pp/dlprof',
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  // ١) نسخّن الـSW وإصحاح واحد بس
  await page.goto('http://127.0.0.1:8098/index.html#/read/PSA/23', { waitUntil: 'networkidle2' });
  await sleep(4000);
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(3000);
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  // ٢) نقفل الشبكة خالص
  await page.setOfflineMode(true);
  for (const target of CASES) {
    const p2 = await browser.newPage();
    const e2 = [];
    p2.on('pageerror', e => e2.push(String(e).slice(0, 120)));
    let loaded = true;
    try { await p2.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 }); }
    catch (e) { loaded = false; }
    let out = { target, loaded, shell: false };
    if (loaded) {
      try { await p2.waitForFunction("document.body.classList.contains('ready')", { timeout: 9000 }); out.shell = true; } catch (e) { out.shell = false; }
      await p2.evaluate(h => { location.hash = h; }, target);
      await sleep(3500);
      out = Object.assign(out, await p2.evaluate(() => {
        const v = document.querySelector('#view');
        const txt = (v ? v.innerText : '').replace(/\s+/g, ' ').trim();
        return {
          hash: location.hash,
          error: /حصلت مشكلة/.test(document.body.innerText),
          chars: txt.length,
          head: txt.slice(0, 120),
          buttons: Array.from(document.querySelectorAll('#view button, #view a.btn')).map(b => b.innerText.trim()).slice(0, 6),
        };
      }));
      await p2.screenshot({ path: '/tmp/offdl-' + target.replace(/[#/]/g, '_') + '.png' });
    }
    out.errs = e2;
    console.log(JSON.stringify(out));
    await p2.close();
  }
  console.log(JSON.stringify({ controlled, errs }));
  await browser.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
