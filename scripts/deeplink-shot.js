/* بيحاكي بالحرف اللي بيحصل لما حد يدوس على إشعار في تطبيق أندرويد:
   الصفحة بتفتح من غير hash، وبعد ما تحمّل، القشرة بتحطّ location.hash.
   node scripts/deeplink-shot.js "#/read/PSA/23" /tmp/out.png */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const route = process.argv[2] || '#/read/PSA/23';
const out = process.argv[3] || '/tmp/deeplink.png';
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
  page.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  // ١) زي MainActivity: الصفحة من غير hash خالص
  await page.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'domcontentloaded' });
  const hashAtLoad = await page.evaluate(() => location.hash);
  // ٢) نستنى لحد ما التطبيق يبقى جاهز (onPageFinished + boot خلصوا)
  try {
    await page.waitForFunction("document.body.classList.contains('ready')", { timeout: 8000 });
  } catch (e) { errs.push('not-ready'); }
  // ٣) القشرة بتحقن الهاش
  await page.evaluate(h => { location.hash = h; }, route);
  await sleep(2500);
  const res = await page.evaluate(() => {
    const v = document.querySelector('#view');
    const txt = (v ? v.innerText : '').replace(/\s+/g, ' ').trim();
    return {
      hash: location.hash,
      bad: /حصلت مشكلة/.test(document.body.innerText),
      bare: document.body.classList.contains('bare'),
      chars: txt.length,
      head: txt.slice(0, 90),
      title: (document.querySelector('#view h1, #view .reader-head b') || {}).innerText || '',
    };
  });
  await page.screenshot({ path: out });
  await browser.close();
  console.log(JSON.stringify({ route, hashAtLoad, ...res, out, errs }));
  if (res.bad) process.exit(1);
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
