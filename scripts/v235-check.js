/* فحص مقاس رقم الآية وزرار «مش فاهم؟» على ٣٩٠ عرض.
   node scripts/v235-check.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844, deviceScaleFactor: 1 },
    userDataDir: '/tmp/pp/v235-' + Date.now(),
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 20000 });
  await sleep(1500);
  await p.evaluate(async () => {
    const S = await import('./js/lib/state.js?v=235');
    S.store.data.onboarded = true; S.store.data.theme = 'dark'; S.persist();
    if (S.applyPrefs) S.applyPrefs();
  });
  const out = [];
  for (const fs of [0.86, 1, 1.22]) {
    await p.evaluate(f => { document.documentElement.style.setProperty('--fs', String(f)); }, fs);
    await p.evaluate(() => { location.hash = '#/read/JHN/5'; });
    await sleep(1800);
    const m = await p.evaluate(() => {
      const s = document.querySelector('.scripture');
      const ns = [...document.querySelectorAll('.scripture .v .n')];
      const textPx = parseFloat(getComputedStyle(s).fontSize);
      const nPx = ns.length ? parseFloat(getComputedStyle(ns[0]).fontSize) : 0;
      const lh = parseFloat(getComputedStyle(s).lineHeight);
      let offBand = 0, zero = 0;
      ns.forEach(n => {
        const v = n.closest('.v'); const nr = n.getBoundingClientRect(); const vr = v.getBoundingClientRect();
        if (!nr.width || !nr.height) zero++;
        // الرقم لازم يقع جوه أول سطر من الآية
        if (nr.top < vr.top - 2 || nr.bottom > vr.top + lh + 2) offBand++;
      });
      return {
        verses: document.querySelectorAll('.scripture .v').length,
        numbers: ns.length, textPx, nPx, lh,
        ratio: +(nPx / textPx).toFixed(3), offBand, zero,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        scriptureH: Math.round(s.getBoundingClientRect().height),
      };
    });
    out.push({ fs, ...m });
    await p.screenshot({ path: `/tmp/v235-num-${String(fs).replace('.', '_')}.png` });
  }
  // شيت الآية: زرار الشرح
  await p.evaluate(() => { document.documentElement.style.setProperty('--fs', '1'); });
  await sleep(300);
  await p.evaluate(() => { const v = document.querySelector('.scripture .v'); v.click(); });
  await sleep(1200);
  const sheet = await p.evaluate(() => {
    const wrap = document.querySelector('#vsheet');
    const btn = document.querySelector('#sv-explain');
    const hint = document.querySelector('.sv-explain-hint');
    if (!btn) return { error: 'no button' };
    const r = btn.getBoundingClientRect();
    return {
      open: wrap && wrap.classList.contains('open'),
      text: btn.textContent.trim(),
      btnTop: Math.round(r.top), btnH: Math.round(r.height), btnW: Math.round(r.width),
      inViewport: r.top >= 0 && r.bottom <= window.innerHeight,
      hint: hint ? hint.textContent.trim() : '',
      bg: getComputedStyle(btn).backgroundImage.slice(0, 40),
      fontSize: getComputedStyle(btn).fontSize,
      sheetH: Math.round(document.querySelector('#vsheet .sheet').getBoundingClientRect().height),
    };
  });
  await p.screenshot({ path: '/tmp/v235-sheet.png' });
  console.log(JSON.stringify({ out, sheet, errs }, null, 1));
  await b.close();
})();
