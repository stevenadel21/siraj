/* الجولة بلا تنقّل: كل خطوة بتستنى هو يروح الشاشة بنفسه، والجولة مابتحرّكش حد
   node scripts/tour-flow.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const ORIGIN = 'http://127.0.0.1:8098';

const state = p => p.evaluate(async v => {
  const S = await import(`./js/lib/state.js?v=${v}`);
  return { tourDone: !!S.store.data.tourDone, tourAt: S.store.data.tourAt === undefined ? null : S.store.data.tourAt };
}, VER);

const probe = p => p.evaluate(() => {
  const w = document.querySelector('.tour-wrap');
  if (!w) return { mode: 'none' };
  const pill = w.classList.contains('pill');
  const holeEl = w.querySelector('.tour-hole');
  const hole = holeEl.getBoundingClientRect();
  const tip = w.querySelector('.tour-tip').getBoundingClientRect();
  const cs = getComputedStyle(document.documentElement);
  const sat = parseFloat(cs.getPropertyValue('--sat')) || 0;
  return {
    mode: pill ? 'pill' : 'spot',
    line: pill ? w.querySelector('.tour-pill-t').textContent : w.querySelector('.tour-txt').textContent,
    holeDisplay: getComputedStyle(holeEl).display,
    hole: pill ? null : { x: Math.round(hole.x), y: Math.round(hole.y), w: Math.round(hole.width), h: Math.round(hole.height) },
    tip: pill ? null : { x: Math.round(tip.x), y: Math.round(tip.y), w: Math.round(tip.width), h: Math.round(tip.height) },
    overlap: pill ? false : !(tip.y + tip.height <= hole.y || tip.y >= hole.y + hole.height),
    tipInView: pill ? true : (tip.y >= 0 && tip.y + tip.height <= window.innerHeight + 1),
    tipUnderBar: pill ? false : tip.y < sat,
    wrapBlocks: pill ? getComputedStyle(w).pointerEvents : 'n/a',
    hash: location.hash,
  };
});

const rectOf = (p, sel) => p.evaluate(s => {
  const el = document.querySelector(s);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
}, sel);

const launch = perms => puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  defaultViewport: { width: 390, height: 844 },
  userDataDir: '/tmp/pp/tour-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
}).then(async b => { await b.defaultBrowserContext().overridePermissions(ORIGIN, perms); return b; });

async function run({ theme, sat, shots }) {
  const out = { theme, sat, marks: [], errs: [], popups: [] };
  const b = await launch([]);
  const p = await b.newPage();
  p.on('pageerror', e => out.errs.push(String(e).slice(0, 120)));
  b.on('targetcreated', async t => {
    try { const pg = await t.page(); if (pg && pg !== p) { out.popups.push(pg.url()); pg.close().catch(() => {}); } } catch (e) {}
  });
  await p.goto(ORIGIN + '/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(1400);
  await p.evaluate(async ([v, th, s]) => {
    const S = await import(`./js/lib/state.js?v=${v}`);
    S.store.data.theme = th; S.store.data.onboarded = true; S.store.data.name = 'ستيفن'; S.store.data.nameSet = true;
    S.store.data.notifyAsk = true; delete S.store.data.tourDone; delete S.store.data.tourAt;
    S.persist(); if (S.applyPrefs) S.applyPrefs();
    if (window.__setInsets) window.__setInsets(s, 24);
  }, [VER, theme, sat]);
  await sleep(500);   // persist() بيكتب بعد ٦٠ms — لازم نستنى قبل الريلود
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(1500);
  await p.evaluate(async ([v, th, s]) => {
    const S = await import(`./js/lib/state.js?v=${v}`);
    S.store.data.theme = th; if (S.applyPrefs) S.applyPrefs();
    if (window.__setInsets) window.__setInsets(s, 24);
  }, [VER, theme, sat]);
  await sleep(2400);

  let n = 0;
  const mark = async (label, sel, shot) => {
    const pr = await probe(p);
    const tr = sel ? await rectOf(p, sel) : null;
    n += 1;
    out.marks.push({ n, label, ...pr, target: tr });
    if (shot && shots) await p.screenshot({ path: `/tmp/${shots}-${n}.png` });
    return pr;
  };

  // ١ · الرئيسية: تاب تقدمي
  await mark('1 home', '#nav a[href="#/progress"]', true);
  await p.evaluate(() => { document.querySelector('#nav a[href="#/progress"]').click(); });
  await sleep(2200);
  // ٢ · تقدمي: الشكل
  await mark('2 tree', '#view .hero-figure', true);
  await p.evaluate(() => { document.querySelector('#view .hero-figure').click(); });
  await sleep(1400);
  // ٣ · محتاج الإشعارات: شريط صغير بيقوله يروح فين — والمسار مبيتغيّرش لوحده
  const beforeWait = await p.evaluate(() => location.hash);
  await mark('3 pill', null, true);
  await sleep(1800);
  out.stayedPut = { before: beforeWait, after: await p.evaluate(() => location.hash) };
  // بيتوه بنفسه: يدوس الإنجيل
  await p.evaluate(() => { document.querySelector('#nav a[href="#/bible"]').click(); });
  await sleep(1800);
  await mark('3b wandered', null, true);
  // يرجع الرئيسية ويكمل لوحده
  await p.evaluate(() => { location.hash = '#/'; }); await sleep(1800);
  await mark('3c home again', null, true);
  await p.evaluate(() => { const a = document.querySelector('a[href="#/notify"]'); a.click(); });
  await sleep(2200);
  await mark('3d notify', '#view .ncard', true);
  await p.evaluate(() => { const b2 = document.querySelector('#view .ncard button') || document.querySelector('#view .ncard'); b2.click(); });
  await sleep(2000);
  // ٤ · محتاج الرئيسية
  await mark('4 pill', null, true);
  await p.evaluate(() => { location.hash = '#/'; }); await sleep(2000);
  await mark('4 home', '#view .td-ward', true);
  await p.evaluate(() => { document.querySelector('#view .td-read').click(); });
  await sleep(2600);
  // ٥ · الفيديو
  await mark('5 video', '#luka-slot .luka a[target="_blank"]', true);
  await p.evaluate(() => { document.querySelector('#luka-slot .luka a[target="_blank"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
  await sleep(1800);
  // ٦ · قل تأملك
  await mark('6 reflection', '#pscroll a.ce', true);
  await p.evaluate(() => { document.querySelector('#pscroll a.ce').click(); });
  await sleep(2200);
  out.afterLast = { overlay: await p.evaluate(() => !!document.querySelector('.tour-wrap')),
    hash: await p.evaluate(() => location.hash), recorder: await p.evaluate(() => !!document.querySelector('#reftxt')),
    state: await state(p) };
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(3000);
  out.afterReload = { overlay: await p.evaluate(() => !!document.querySelector('.tour-wrap')), state: await state(p) };
  await b.close();
  return out;
}

(async () => {
  const dark = null;
  const light = await run({ theme: 'light', sat: 44, shots: null });
  for (const r of [light]) {
    console.log(`\n=== ${r.theme} sat=${r.sat} ===`);
    for (const m of r.marks) {
      const off = (m.mode === 'spot' && m.target) ? [Math.abs(m.hole.x - (m.target.x - 7)), Math.abs(m.hole.y - (m.target.y - 7))] : null;
      console.log(`${m.n} ${m.label} ${JSON.stringify({ mode: m.mode, line: m.line, hash: m.hash, hole: m.hole, target: m.target, off, overlap: m.overlap, tipInView: m.tipInView, tipUnderBar: m.tipUnderBar, holeDisplay: m.holeDisplay, wrapBlocks: m.wrapBlocks })}`);
    }
    console.log('stayedPut', JSON.stringify(r.stayedPut));
    console.log('afterLast', JSON.stringify(r.afterLast));
    console.log('afterReload', JSON.stringify(r.afterReload));
    console.log('popups', JSON.stringify(r.popups), 'errs', JSON.stringify(r.errs));
  }
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
