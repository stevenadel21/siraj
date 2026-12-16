/* قياس نص القراية على ٣٦٠ بالبكسل: مقاس الخط، ارتفاع السطر، ومسافة السطور الحقيقية.
   node scripts/read-metrics.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
(async () => {
  const out = {};
  for (const theme of ['dark', 'light']) {
    const b = await puppeteer.launch({
      executablePath: '/usr/bin/google-chrome', headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      defaultViewport: { width: 360, height: 640 }, userDataDir: '/tmp/pp/metrics',
    });
    const p = await b.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 90)));
    await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
    await sleep(1800);
    await p.evaluate(async ([t, v]) => {
      const S = await import(`./js/lib/state.js?v=${v}`);
      S.store.data.theme = t; S.store.data.onboarded = true; S.store.data.notifyAsk = true;
      S.persist(); if (S.applyPrefs) S.applyPrefs();
      document.documentElement.dataset.theme = t;
    }, [theme, VER]);
    await p.evaluate(() => { location.hash = '#/read/PSA/23'; });
    await sleep(2500);
    const m = await p.evaluate(() => {
      const el = document.querySelector('.scripture');
      if (!el) return { error: 'no .scripture' };
      const cs = getComputedStyle(el);
      // بنقيس مسافة السطور من مكان الصناديق الحقيقية للنص
      const rects = [];
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walk.nextNode())) {
        if (!n.nodeValue.trim()) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const rc of r.getClientRects()) if (rc.height > 1) rects.push(rc);
      }
      const tops = [...new Set(rects.map(r => Math.round(r.top)))].sort((a, b) => a - b);
      const gaps = [];
      for (let i = 1; i < tops.length; i++) if (tops[i] - tops[i - 1] > 4) gaps.push(tops[i] - tops[i - 1]);
      gaps.sort((a, b) => a - b);
      const median = gaps.length ? gaps[Math.floor(gaps.length / 2)] : null;
      const firstLine = rects.filter(r => Math.round(r.top) === tops[0]);
      const wordsFirstLine = firstLine.length;
      return {
        fontSize: cs.fontSize, lineHeight: cs.lineHeight, family: cs.fontFamily.split(',')[0],
        weight: cs.fontWeight, pitchMedian: median, lineCount: tops.length,
        gaps: gaps.slice(0, 6), textNodesFirstLine: wordsFirstLine,
        visibleLines: tops.length,
      };
    });
    await p.screenshot({ path: `/tmp/read360-${theme}.png` });
    // كارت آية اليوم على الرئيسية
    await p.evaluate(() => { location.hash = '#/'; }); await sleep(1800);
    const vod = await p.evaluate(() => {
      const q = document.querySelector('.vod .quote');
      return q ? getComputedStyle(q).fontSize : null;
    });
    out[theme] = Object.assign({}, m, { vodQuote: vod, errs });
    await b.close();
  }
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
