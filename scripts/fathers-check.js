/* فحص كارت الأب: الملخّص موسوم، والحرفي بمصدره فوقه
   node scripts/fathers-check.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844, deviceScaleFactor: 1 },
    userDataDir: '/tmp/pp/fath-' + Date.now(),
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 20000 });
  await sleep(1200);
  await p.evaluate(async () => {
    const S = await import('./js/lib/state.js?v=239');
    S.store.data.onboarded = true; S.store.data.theme = 'dark'; S.persist();
    if (S.applyPrefs) S.applyPrefs();
  });
  const out = [];
  for (const route of ['#/read/PSA/23', '#/read/PSA/91', '#/read/ROM/5']) {
    await p.evaluate(h => { location.hash = h; }, route);
    await sleep(2600);
    const r = await p.evaluate(() => {
      const slot = document.querySelector('#fathers-slot');
      if (!slot) return { none: true };
      const heads = [...slot.querySelectorAll('.myrefs-h')].map(x => x.textContent.trim());
      const notes = [...slot.querySelectorAll('.fr-note')].map(x => x.textContent.trim());
      const src = slot.querySelector('.fr-src');
      const verb = slot.querySelector('.fr-verbatim');
      return {
        heads, notes,
        verbatim: !!verb,
        verbatimLen: verb ? verb.querySelector('.fr-text').textContent.trim().length : 0,
        sourceLink: src ? src.getAttribute('href') : null,
        cards: slot.querySelectorAll('.fr-card').length,
        textLen: [...slot.querySelectorAll('.fr-text')].map(x => x.textContent.trim().length),
      };
    });
    out.push({ route, ...r });
    await p.evaluate(() => { const s = document.querySelector('#fathers-slot'); if (s) s.scrollIntoView({ block: 'center' }); });
    await sleep(500);
    await p.screenshot({ path: `/tmp/fath-${route.replace(/[#/]/g, '_')}.png` });
  }
  console.log(JSON.stringify({ out, errs }, null, 1));
  await b.close();
})();
