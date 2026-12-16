const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js','utf8').match(/siraj-v(\d+)/)||[])[1]||'0';
(async () => {
  const out = {};
  for (const theme of ['dark','light']) {
    const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
      args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'], defaultViewport: {width:390,height:844}, userDataDir: '/tmp/pp/credit' });
    const p = await b.newPage();
    const errs=[]; p.on('pageerror', e=>errs.push(String(e).slice(0,90)));
    await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
    await sleep(1800);
    await p.evaluate(async ([t,v]) => { const S = await import(`./js/lib/state.js?v=${v}`); S.store.data.theme=t; S.store.data.onboarded=true; S.store.data.notifyAsk=true; S.persist(); if (S.applyPrefs) S.applyPrefs(); document.documentElement.dataset.theme=t; }, [theme, VER]);
    await p.evaluate(() => { location.hash = '#/settings'; });
    await sleep(2200);
    // ننزل لآخر الصفحة عشان بلوك الحقوق يبان في الصورة
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await sleep(900);
    await p.screenshot({ path: `/tmp/credit-${theme}.png` });
    out[theme] = await p.evaluate(() => {
      const el = document.querySelector('.credit');
      return el ? el.innerText.replace(/\n/g,' | ') : 'missing';
    });
    out[theme+'_errors'] = errs;
    await b.close();
  }
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error('FATAL', String(e).slice(0,200)); process.exit(1); });
