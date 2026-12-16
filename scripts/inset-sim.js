/* محاكاة شريط الحالة: بنبعت نفس اللي القشرة بتبعته للصفحة (--sat/--sab)
   وبنقيس مكان الشريط العلوي والتابات قبل وبعد.
   node scripts/inset-sim.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const ROUTES = [['#/', '.h2-top', 'home'], ['#/read/PSA/23', '.rhead', 'reading'], ['#/settings', '.rtop', 'settings']];
(async () => {
  const out = [];
  for (const [sat, sab] of [[0, 0], [44, 24]]) {
    const b = await puppeteer.launch({
      executablePath: '/usr/bin/google-chrome', headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/insets',
    });
    const p = await b.newPage();
    await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
    await sleep(1800);
    await p.evaluate(async v => {
      const S = await import(`./js/lib/state.js?v=${v}`);
      S.store.data.theme = 'dark'; S.store.data.onboarded = true; S.store.data.notifyAsk = true;
      S.persist(); if (S.applyPrefs) S.applyPrefs();
    }, VER);
    await p.evaluate(([t, bt]) => { if (window.__setInsets) window.__setInsets(t, bt); }, [sat, sab]);
    await sleep(400);
    for (const [route, sel, name] of ROUTES) {
      await p.evaluate(h => { location.hash = h; }, route);
      await sleep(1800);
      await p.evaluate(([t, bt]) => { if (window.__setInsets) window.__setInsets(t, bt); }, [sat, sab]);
      await sleep(300);
      const m = await p.evaluate(sel2 => {
        const el = document.querySelector(sel2);
        const nav = document.querySelector('.nav');
        const r = el ? el.getBoundingClientRect() : null;
        const nr = nav ? nav.getBoundingClientRect() : null;
        return {
          topBarTop: r ? Math.round(r.top) : null,
          topBarHeight: r ? Math.round(r.height) : null,
          navBottom: nr ? Math.round(window.innerHeight - nr.bottom) : null,
          sat: getComputedStyle(document.documentElement).getPropertyValue('--sat').trim(),
          sab: getComputedStyle(document.documentElement).getPropertyValue('--sab').trim(),
        };
      }, sel);
      await p.screenshot({ path: `/tmp/inset-${sat}-${name}.png` });
      out.push(Object.assign({ sat, sab, route }, m));
    }
    await b.close();
  }
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
