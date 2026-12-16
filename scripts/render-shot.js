/* رندر شاشة بالثيم اللي نختاره: node scripts/render-shot.js "#/route" light out.png */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const VER = (fs.readFileSync(__dirname + '/../sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const route = process.argv[2] || '#/';
const theme = process.argv[3] || 'dark';
const out = process.argv[4] || '/tmp/shot.png';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 },
    userDataDir: '/tmp/pp/renderprof',
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await page.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
  await sleep(3000);
  await page.evaluate(async ([t, v]) => {
    const S = await import(`./js/lib/state.js?v=${v}`);
    S.store.data.theme = t;
    S.store.data.onboarded = true;
    S.store.data.notifyAsk = true;
    S.persist();
    if (S.applyPrefs) S.applyPrefs();
    document.documentElement.dataset.theme = t;
  }, [theme, VER]);
  await page.evaluate(() => { location.hash = '#/progress'; });
  await sleep(1200);
  await page.evaluate(h => { location.hash = h; }, route);
  await sleep(3000);
  const res = await page.evaluate(() => ({
    bad: /حصلت مشكلة/.test(document.body.innerText),
    theme: document.documentElement.dataset.theme,
    chars: ((document.querySelector('#view') || {}).innerText || '').length,
  }));
  await page.screenshot({ path: out });
  await browser.close();
  console.log(JSON.stringify({ route, theme: res.theme, bad: res.bad, chars: res.chars, out, errs }));
  if (res.bad) process.exit(1);
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
