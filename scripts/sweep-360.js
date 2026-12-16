/* كنس كامل على ٣٦٠×٦٤٠ في الثيمين: مفيش خطأ، مفيش نص متقطع برّه الشاشة.
   node scripts/sweep-360.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const ROUTES = ['#/', '#/bible', '#/bible/PSA', '#/read/PSA/23', '#/agpeya', '#/agpeya/sext', '#/notebook', '#/progress', '#/settings', '#/plan', '#/notify', '#/backup', '#/plans'];
(async () => {
  const out = [];
  for (const theme of ['dark', 'light']) {
    const b = await puppeteer.launch({
      executablePath: '/usr/bin/google-chrome', headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      defaultViewport: { width: 360, height: 640 }, userDataDir: '/tmp/pp/s360-' + Date.now(),
    });
    const p = await b.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 90)));
    await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
    await sleep(2000);
    await p.evaluate(async ([t, v]) => {
      const S = await import(`./js/lib/state.js?v=${v}`);
      S.store.data.theme = t; S.store.data.onboarded = true; S.store.data.notifyAsk = true;
      S.persist(); if (S.applyPrefs) S.applyPrefs();
      document.documentElement.dataset.theme = t;
    }, [theme, VER]);
    await sleep(500);
    for (const r of ROUTES) {
      await p.evaluate(h => { location.hash = h; }, r);
      await sleep(1700);
      const res = await p.evaluate(() => {
        const de = document.documentElement;
        const wide = [];
        document.querySelectorAll('#view *').forEach(el => {
          const b2 = el.getBoundingClientRect();
          if (b2.width > 1 && (b2.right > window.innerWidth + 1.5 || b2.left < -1.5)) wide.push((el.className || el.tagName) + '');
        });
        return {
          bad: /حصلت مشكلة/.test(document.body.innerText),
          overflow: de.scrollWidth - window.innerWidth,
          chars: (document.querySelector('#view').innerText || '').replace(/\s+/g, ' ').trim().length,
          wide: wide.slice(0, 3),
        };
      });
      const name = `/tmp/s360-${theme}-${r.replace(/[#/]/g, '_') || 'home'}.png`;
      await p.screenshot({ path: name });
      out.push(Object.assign({ theme, route: r, shot: name }, res));
    }
    out.push({ theme, errs });
    await b.close();
  }
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
