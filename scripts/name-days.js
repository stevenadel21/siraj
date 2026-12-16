/* الرئيسية على ٣ أيام ورا بعض: لازم جملة مختلفة كل يوم، والاسم مرة واحدة بس في الشاشة.
   node scripts/name-days.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const URL0 = 'http://127.0.0.1:8098/index.html';
const DAYS = ['2026-12-16T09:00:00', '2026-12-17T09:00:00', '2026-12-18T09:00:00'];
(async () => {
  const out = { days: [] };
  for (const iso of DAYS) {
    const b = await puppeteer.launch({
      executablePath: '/usr/bin/google-chrome', headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/namedays',
    });
    const p = await b.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 90)));
    await p.evaluateOnNewDocument(isoStr => {
      const RealDate = Date;
      const fixed = new RealDate(isoStr).getTime();
      function FakeDate(...a) {
        if (!(this instanceof FakeDate)) return new RealDate(fixed).toString();
        return a.length ? new RealDate(...a) : new RealDate(fixed);
      }
      FakeDate.prototype = RealDate.prototype;
      FakeDate.now = () => fixed;
      FakeDate.parse = RealDate.parse;
      FakeDate.UTC = RealDate.UTC;
      window.Date = FakeDate;
    }, iso);
    await p.goto(URL0, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
    await sleep(1500);
    await p.evaluate(async v => {
      const S = await import(`./js/lib/state.js?v=${v}`);
      S.store.data.name = 'ستيفن'; S.store.data.nameSet = true; S.store.data.onboarded = true; S.store.data.notifyAsk = true;
      S.persist(); if (S.applyPrefs) S.applyPrefs();
    }, VER);
    await p.evaluate(() => { location.hash = '#/progress'; }); await sleep(900);
    await p.evaluate(() => { location.hash = '#/'; }); await sleep(1800);
    const info = await p.evaluate(() => {
      const prayer = (document.querySelector('.td-h') || {}).innerText || '';
      const hello = (document.querySelector('.h2-vhello') || {}).innerText || '';
      const body = document.body.innerText || '';
      const nameCount = (body.match(/ستيفن/g) || []).length;
      return { prayer, verseHello: hello, nameCount, date: new Date().toString().slice(0, 15) };
    });
    await p.screenshot({ path: `/tmp/name-day-${iso.slice(0, 10)}.png` });
    out.days.push(Object.assign({ iso }, info, { errs }));
    await b.close();
  }
  // النصوص كمان من نفس الدوال
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/namedays',
  });
  const p = await b.newPage();
  await p.goto(URL0, { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  out.pools = await p.evaluate(async v => {
    const V = await import(`./js/lib/voice.js?v=${v}`);
    const ctxs = ['prayerCard', 'verseCard', 'plan', 'chapter', 'notebook', 'readReminder', 'verseNotify', 'prayerNotify'];
    const r = {};
    for (const c of ctxs) r[c] = V.poolOf(c);
    r.three = [0, 1, 2].map(k => {
      const d = new Date(2026, 11, 16 + k);
      return { d: d.toDateString(), prayerCard: V.dailyLine('prayerCard', 'ستيفن', d), verseCard: V.dailyLine('verseCard', 'ستيفن', d), slot: V.homeNameSlot(d) };
    });
    return r;
  }, VER);
  await b.close();
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
