/* بيفتح الإصحاح ويدوس «التفسير» ويتأكد إن النص الجديد ظاهر.
   node scripts/reflection-check.js "#/read/DAN/3" "جزء من النص" */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const route = process.argv[2] || '#/read/DAN/3';
const needle = process.argv[3] || '';
const out = process.argv[4] || '/tmp/reflection.png';
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/renderprof',
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.goto('http://127.0.0.1:8098/index.html' + route, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(2500);
  const clicked = await p.evaluate(() => {
    const b2 = Array.from(document.querySelectorAll('#view button')).find(x => /التفسير/.test(x.innerText));
    if (b2) { b2.click(); return true; } return false;
  });
  await sleep(2500);
  const text = await p.evaluate(() => {
    const el = document.querySelector('#view .father-card, #view .fr-father, #view [data-father]') || document.querySelector('#view');
    return (el.innerText || '').replace(/\s+/g, ' ').trim();
  });
  const idx = needle ? text.indexOf(needle) : 0;
  await p.screenshot({ path: out });
  console.log(JSON.stringify({ route, clicked, needleFound: needle ? idx >= 0 : null, chars: text.length, sample: text.slice(0, 320), errs, out }, null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
