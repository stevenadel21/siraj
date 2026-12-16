/* أول فتحة: الشيت بيعتّم اللي وراه، وفيه سؤال فوق الخانة.
   node scripts/first-run-shot.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/firstrun',
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 90)));
  await p.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(1600);
  const m = await p.evaluate(() => {
    const w = document.querySelector('.ob-wrap');
    const cs = w ? getComputedStyle(w) : null;
    return {
      bg: cs ? cs.backgroundColor : null,
      blur: cs ? (cs.backdropFilter || cs.webkitBackdropFilter) : null,
      question: (document.querySelector('.ob-q') || {}).innerText || '',
      sub: (document.querySelector('.ob-qs') || {}).innerText || '',
      fields: document.querySelectorAll('.ob-wrap input').length,
      buttons: Array.from(document.querySelectorAll('.ob-wrap button')).map(x => x.innerText.trim()),
    };
  });
  await p.screenshot({ path: '/tmp/first-run-name.png' });
  // نقيس إضاءة شريط فوق الشيت قبل وبعد (نفس المنطقة من الصفحة)
  const lum = await p.evaluate(async () => {
    // نقارن الصورة الحقيقية بعدين من بايثون؛ هنا بنسجّل مكان الشيت
    const card = document.querySelector('.ob-card');
    const r = card ? card.getBoundingClientRect() : null;
    return r ? { cardTop: Math.round(r.top), cardHeight: Math.round(r.height) } : null;
  });
  await p.type('#ob-name', 'ستيفن');
  await p.click('#ob-name-go');
  await sleep(900);
  const step2 = await p.evaluate(() => ({
    head: (document.querySelector('.ob-h b') || {}).innerText || '',
    sub: (document.querySelector('.ob-sub') || {}).innerText || '',
    bg: getComputedStyle(document.querySelector('.ob-wrap')).backgroundColor,
  }));
  await p.screenshot({ path: '/tmp/first-run-step2.png' });
  console.log(JSON.stringify({ m, lum, step2, errs }, null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 200)); process.exit(1); });
