/* الأدلة الثلاثة: الاسم، تعبئة الصليب بالنسبة، والشاشة الصغيرة.
   node scripts/name-cross-fit.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const URL0 = 'http://127.0.0.1:8098/index.html';
const launch = (w, h, dir) => puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  defaultViewport: { width: w, height: h }, userDataDir: dir,
});
(async () => {
  const b = await launch(390, 844, '/tmp/pp/nameprof');
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.goto(URL0, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await p.waitForSelector('.ob-wrap .ob-book', { timeout: 10000 }).catch(() => {});
  await p.click('.ob-book[data-b="GEN"]').catch(() => {}); await sleep(700);
  await p.click('.ob-book[data-b="MAT"]').catch(() => {}); await sleep(2000);
  const name = await p.evaluate(async v => {
    const S = await import(`./js/lib/state.js?v=${v}`);
    return S.store.data.name;
  }, VER);
  await sleep(1200);
  await p.screenshot({ path: '/tmp/name-home.png' });
  const homeLine = await p.evaluate(() => (document.querySelector('.td-h') || {}).innerText || '');

  // دفتر فاضي
  await p.evaluate(() => { location.hash = '#/notebook'; }); await sleep(2200);
  await p.screenshot({ path: '/tmp/name-notebook.png' });
  const nbText = await p.evaluate(() => (document.querySelector('#view').innerText || '').replace(/\s+/g, ' ').trim().slice(0, 200));

  // نصوص الإشعارات بالاسم
  const notif = await p.evaluate(async v => {
    const S = await import(`./js/lib/state.js?v=${v}`);
    const N = await import(`./js/lib/notify.js?v=${v}`);
    const out = [];
    for (const kind of ['verse', 'prayer', 'read']) {
      const at = new Date(); at.setHours(7, 0, 0, 0);
      const r = await N.buildReminder(kind, at);
      out.push({ kind, title: r.title, body: r.body });
    }
    return out;
  }, VER);

  // تعبئة الصليب: ١٠٪ ثم ٦٠٪
  const markTo = async (n) => {
    await p.evaluate(async ([v, target]) => {
      const S = await import(`./js/lib/state.js?v=${v}`);
      const B = await import(`./js/lib/bible.js?v=${v}`);
      await B.loadMeta();
      const books = B.booksByTestament(2);
      let done = 0;
      for (const bk of books) {
        for (let c = 1; c <= bk.chapters && done < target; c++) {
          if (!S.isRead(bk.id, c)) { S.markRead(bk.id, c); done++; }
        }
        if (done >= target) break;
      }
      S.persist();
    }, [VER, n]);
    await p.evaluate(() => { location.hash = '#/'; }); await sleep(400);
    await p.evaluate(() => { location.hash = '#/progress'; }); await sleep(1200);
    await p.evaluate(() => { location.hash = '#/'; }); await sleep(1800);
  };
  const readState = () => p.evaluate(() => {
    const a = document.querySelector('.ntx');
    const clip = a ? a.querySelector('clipPath rect') : null;
    const cs = clip ? getComputedStyle(clip) : null;
    return {
      label: a ? a.querySelector('.tx b').innerText : '',
      count: a ? a.querySelector('.tx span').innerText : '',
      trackWidth: a ? a.querySelector('.track i').style.width : '',
      clipTransform: cs ? (cs.transform || cs.getPropertyValue('transform')) : '',
    };
  });

  await markTo(26);
  const s10a = await readState();
  await sleep(120);
  const s10b = await readState();
  await p.screenshot({ path: '/tmp/cross-10.png' });

  await markTo(156);
  const s60a = await readState();
  await sleep(120);
  const s60b = await readState();
  await p.screenshot({ path: '/tmp/cross-60.png' });
  await b.close();

  // شاشة صغيرة 360×640
  const b2 = await launch(360, 640, '/tmp/pp/nameprof');
  const p2 = await b2.newPage();
  p2.on('pageerror', e => errs.push('360:' + String(e).slice(0, 100)));
  await p2.goto(URL0 + '#/', { waitUntil: 'domcontentloaded' });
  await p2.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(2200);
  await p2.screenshot({ path: '/tmp/fit-home-360.png' });
  const fitHome = await p2.evaluate(() => {
    const de = document.documentElement;
    const cs = getComputedStyle(document.querySelector('.td-h'));
    return { scrollW: de.scrollWidth, inner: window.innerWidth, headingFont: cs.fontSize };
  });
  await p2.evaluate(() => { location.hash = '#/read/PSA/23'; }); await sleep(2500);
  await p2.screenshot({ path: '/tmp/fit-reading-360.png' });
  const fitRead = await p2.evaluate(() => {
    const de = document.documentElement;
    const body = document.querySelector('#view .paper, #view .chapter-body, #view');
    const cs = body ? getComputedStyle(body) : null;
    return { scrollW: de.scrollWidth, inner: window.innerWidth, lineHeight: cs ? cs.lineHeight : '', fontSize: cs ? cs.fontSize : '' };
  });
  await b2.close();

  console.log(JSON.stringify({ name, homeLine, nbText, notif, s10: s10a, s10later: s10b, s60: s60a, s60later: s60b, fitHome, fitRead, errs }, null, 1));
})().catch(e => { console.error('FATAL', String(e).slice(0, 300)); process.exit(1); });
