/* شاشة تليفون صغيرة: مفيش حاجة تطلع برّه العرض.
   node scripts/fit-small.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ROUTES = ['#/', '#/bible', '#/read/PSA/23', '#/agpeya/sext', '#/notebook', '#/progress', '#/settings', '#/plan', '#/notify', '#/backup', '#/plans'];
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 360, height: 640 }, userDataDir: '/tmp/pp/renderprof',
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 12000 });
  await sleep(2500);
  const out = [];
  for (const r of ROUTES) {
    await p.evaluate(h => { location.hash = h; }, r);
    await sleep(1800);
    out.push(await p.evaluate(h => {
      const de = document.documentElement;
      const wide = [];
      document.querySelectorAll('#view *').forEach(el => {
        const b2 = el.getBoundingClientRect();
        if (b2.width > 0 && (b2.right > window.innerWidth + 1.5 || b2.left < -1.5)) {
          wide.push((el.tagName + '.' + (el.className || '')).slice(0, 40) + ':' + Math.round(b2.left) + '..' + Math.round(b2.right));
        }
      });
      return { route: h, scrollW: de.scrollWidth, inner: window.innerWidth, overflow: de.scrollWidth - window.innerWidth, wide: wide.slice(0, 4), bad: /حصلت مشكلة/.test(document.body.innerText) };
    }, r));
  }
  console.log(JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ errs }));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
