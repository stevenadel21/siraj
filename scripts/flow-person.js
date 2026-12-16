/* أول مرة يفتح التطبيق، زي ما هيحصل بكره: اختيار سفرين، بعدين قراية وتعليم.
   node scripts/flow-person.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = (p, n) => p.screenshot({ path: `/tmp/flow-${n}.png` });
const txt = p => p.evaluate(() => (document.querySelector('#view').innerText || '').replace(/\s+/g, ' ').trim().slice(0, 220));
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/flowprof',
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  const log = {};
  await p.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 12000 });
  await p.waitForSelector('.ob-wrap .ob-book', { timeout: 8000 });
  await sleep(600);
  log.step1 = await p.evaluate(() => ({
    head: (document.querySelector('.ob-h b') || {}).innerText,
    sub: (document.querySelector('.ob-sub') || {}).innerText,
    books: document.querySelectorAll('.ob-book').length,
    first: Array.from(document.querySelectorAll('.ob-book')).slice(0, 5).map(x => x.innerText),
  }));
  await shot(p, '1-onboard-ot');
  await p.click('.ob-book[data-b="GEN"]');
  await sleep(700);
  log.step2 = await p.evaluate(() => ({
    head: (document.querySelector('.ob-h b') || {}).innerText,
    sub: (document.querySelector('.ob-sub') || {}).innerText,
    books: document.querySelectorAll('.ob-book').length,
  }));
  await shot(p, '2-onboard-nt');
  await p.click('.ob-book[data-b="MAT"]');
  await sleep(1800);
  log.home = { gone: !(await p.$('.ob-wrap')), text: await txt(p) };
  await shot(p, '3-home');
  const href = await p.evaluate(() => {
    const a = Array.from(document.querySelectorAll('#view a')).find(x => /#\/read\//.test(x.getAttribute('href') || ''));
    return a ? a.getAttribute('href') : null;
  });
  log.readLink = href;
  if (href) {
    await p.evaluate(h => { location.hash = h; }, href);
    await sleep(2500);
    log.reading = await txt(p);
    await shot(p, '4-reading');
    log.marked = await p.evaluate(() => {
      const b2 = Array.from(document.querySelectorAll('#view button')).find(x => /علّم كمقروء/.test(x.innerText));
      if (b2) { b2.click(); return true; } return false;
    });
    await sleep(1500);
    log.afterMark = await p.evaluate(() => {
      const b2 = Array.from(document.querySelectorAll('#view button')).find(x => /مقروء|اتقري|تم/.test(x.innerText));
      return b2 ? b2.innerText.trim() : '';
    });
    await shot(p, '5-marked');
    await p.evaluate(() => { location.hash = '#/'; });
    await sleep(2000);
    log.homeAfter = await txt(p);
    await shot(p, '6-home-after');
    await p.evaluate(() => { location.hash = '#/progress'; });
    await sleep(1800);
    log.progress = await txt(p);
    await shot(p, '7-progress');
  }
  console.log(JSON.stringify(Object.assign(log, { errs }), null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
