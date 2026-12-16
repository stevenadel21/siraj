/* بعد الاستيراد: نتأكد إن التأمل نفسه بيتقري في تاب التأملات، مش بس العدد.
   node scripts/notebook-tab.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/rt-B',
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.goto('http://127.0.0.1:8098/index.html#/notebook', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(2000);
  const tabs = await p.evaluate(() => Array.from(document.querySelectorAll('#view button, #view .tab, #view [role=tab]')).map(x => x.innerText.trim()).filter(Boolean).slice(0, 8));
  const clicked = await p.evaluate(() => {
    const t = Array.from(document.querySelectorAll('#view button, #view .tab, #view [role=tab]')).find(x => /التأملات/.test(x.innerText));
    if (t) { t.click(); return true; } return false;
  });
  await sleep(1500);
  const text = await p.evaluate(() => (document.querySelector('#view').innerText || '').replace(/\s+/g, ' ').trim().slice(0, 300));
  await p.screenshot({ path: '/tmp/rt-notebook-tabs.png' });
  console.log(JSON.stringify({ tabs, clicked, text, errs }, null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 200)); process.exit(1); });
