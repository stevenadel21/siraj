/* الجولة: ست خطوات، النور على الحاجة بالظبط، بشريط حالة ٤٤px وفي الثيمين
   node scripts/tour-flow.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const ORIGIN = 'http://127.0.0.1:8098';

const state = p => p.evaluate(async v => {
  const S = await import(`./js/lib/state.js?v=${v}`);
  return { onboarded: !!S.store.data.onboarded, tourDone: !!S.store.data.tourDone,
           tourAt: S.store.data.tourAt === undefined ? null : S.store.data.tourAt,
           notifyAsk: !!S.store.data.notifyAsk };
}, VER);

const probe = p => p.evaluate(() => {
  const w = document.querySelector('.tour-wrap');
  if (!w) return null;
  const h = w.querySelector('.tour-hole').getBoundingClientRect();
  const t = w.querySelector('.tour-tip').getBoundingClientRect();
  const go = w.querySelector('.tour-go');
  const cs = getComputedStyle(document.documentElement);
  const sat = parseFloat(cs.getPropertyValue('--sat')) || 0;
  const hole = { x: Math.round(h.x), y: Math.round(h.y), w: Math.round(h.width), h: Math.round(h.height) };
  const tip = { x: Math.round(t.x), y: Math.round(t.y), w: Math.round(t.width), h: Math.round(t.height) };
  return {
    line: w.querySelector('.tour-txt').textContent,
    go: go.hidden ? null : go.textContent,
    skip: w.querySelector('.tour-skip').textContent,
    hole, tip, sat,
    overlap: !(tip.y + tip.h <= hole.y || tip.y >= hole.y + hole.h),
    tipInView: tip.y >= 0 && tip.y + tip.h <= window.innerHeight + 1,
    tipUnderBar: tip.y < sat,
    holeRadius: w.querySelector('.tour-hole').style.borderRadius,
    hash: location.hash,
    scrollY: Math.round(window.scrollY),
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

const TAPS = [
  ['#nav a[href="#/progress"]', 'click'],
  ['#view .hero-figure', 'click'],
  ['.tour-go', 'click'],
  ['#view .td-read', 'click'],
  ['#luka-slot .luka a[target="_blank"]', 'dispatch'],
  ['#pscroll a.ce', 'click'],
];

async function run({ theme, sat, shots }) {
  const out = { theme, sat, steps: [], errs: [], popups: [] };
  const b = await launch([]);
  const p = await b.newPage();
  p.on('pageerror', e => out.errs.push(String(e).slice(0, 120)));
  b.on('targetcreated', async t => {
    try { const pg = await t.page(); if (pg && pg !== p) { out.popups.push(pg.url()); pg.close().catch(() => {}); } } catch (e) {}
  });
  await p.goto(ORIGIN + '/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(1400);
  // شريط الحالة والثيم زي ما القشرة بتبعتها
  await p.evaluate(async ([v, th, s]) => {
    const S = await import(`./js/lib/state.js?v=${v}`);
    S.store.data.theme = th; S.store.data.onboarded = true; S.store.data.name = 'ستيفن'; S.store.data.nameSet = true;
    S.store.data.notifyAsk = true; delete S.store.data.tourDone; delete S.store.data.tourAt;
    S.persist(); if (S.applyPrefs) S.applyPrefs();
    if (window.__setInsets) window.__setInsets(s, 24);
  }, [VER, theme, sat]);
  await p.evaluate(() => { location.hash = '#/agpeya'; }); await sleep(500);
  await p.evaluate(() => { location.hash = '#/'; }); await sleep(2000);
  // الجولة بتبدأ لوحدها لما tourDone مش موجود
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(1400);
  await p.evaluate(async ([v, th, s]) => {
    const S = await import(`./js/lib/state.js?v=${v}`);
    S.store.data.theme = th; if (S.applyPrefs) S.applyPrefs();
    if (window.__setInsets) window.__setInsets(s, 24);
  }, [VER, theme, sat]);
  await sleep(2200);

  // الجولة مش بتحرّك حاجة في الصفحة: بنقيس الصفحة والطبقة ظاهرة ومخفية
  out.layout = await p.evaluate(() => {
    const w = document.querySelector('.tour-wrap');
    const ward = document.querySelector('#view .td-ward');
    const h0 = document.documentElement.scrollHeight;
    const t0 = Math.round(ward.getBoundingClientRect().top);
    w.style.display = 'none';
    const h1 = document.documentElement.scrollHeight;
    const t1 = Math.round(ward.getBoundingClientRect().top);
    w.style.display = '';
    return { withOverlay: [h0, t0], withoutOverlay: [h1, t1], same: h0 === h1 && t0 === t1 };
  });

  for (let i = 0; i < TAPS.length; i++) {
    const pr = await probe(p);
    const tr = await rectOf(p, TAPS[i][0] === '.tour-go' ? '#view .tfield' : TAPS[i][0]);
    out.steps.push({ n: i + 1, ...pr, target: tr });
    if (shots) await p.screenshot({ path: `/tmp/${shots}-${i + 1}.png` });
    const [sel, how] = TAPS[i];
    if (how === 'click') await p.evaluate(s => { document.querySelector(s).click(); }, sel);
    else await p.evaluate(s => { document.querySelector(s).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }, sel);
    await sleep(i === 1 || i === 2 || i === 3 ? 2600 : 1600);
  }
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
  const dark = await run({ theme: 'dark', sat: 44, shots: 'tour-s' });
  const light = await run({ theme: 'light', sat: 44, shots: 'tourL-s' });
  const flat = await run({ theme: 'dark', sat: 0, shots: null });
  for (const r of [dark, light, flat]) {
    console.log(`\n=== ${r.theme} sat=${r.sat} ===`);
    for (const s of r.steps) {
      const dx = s.target ? Math.abs(s.hole.x - (s.target.x - 7)) : null;
      const dy = s.target ? Math.abs(s.hole.y - (s.target.y - 7)) : null;
      console.log(`${s.n} ${JSON.stringify({ line: s.line, go: s.go, hole: s.hole, target: s.target, off: s.target ? [dx, dy] : null, overlap: s.overlap, tipInView: s.tipInView, tipUnderBar: s.tipUnderBar, tip: s.tip, r: s.holeRadius, hash: s.hash, scrollY: s.scrollY })}`);
    }
    console.log('afterLast', JSON.stringify(r.afterLast));
    console.log('afterReload', JSON.stringify(r.afterReload));
    console.log('layout', JSON.stringify(r.layout), 'popups', JSON.stringify(r.popups), 'errs', JSON.stringify(r.errs));
  }
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
