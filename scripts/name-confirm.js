/* خطوة تأكيد الاسم في أول فتحة: بتسمّع عليه، ومبتعملش فورم تاني
   node scripts/name-confirm.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VER = (fs.readFileSync('/downloads/siraj/sw.js', 'utf8').match(/siraj-v(\d+)/) || [])[1] || '0';
const ORIGIN = 'http://127.0.0.1:8098';

const probe = p => p.evaluate(() => {
  const w = document.querySelector('.ob-wrap');
  return {
    sheet: !!w,
    inputs: w ? w.querySelectorAll('input, textarea').length : 0,
    q: w && w.querySelector('.ob-q') ? w.querySelector('.ob-q').textContent : null,
    qs: w && w.querySelector('.ob-qs') ? w.querySelector('.ob-qs').textContent : null,
    buttons: w ? [...w.querySelectorAll('button')].map(b => b.textContent.trim()).filter(Boolean) : [],
    books: w ? w.querySelectorAll('.ob-book').length : 0,
    confirmClass: w ? !!w.querySelector('.ob-confirm') : false,
    nameValue: w && w.querySelector('#ob-name') ? w.querySelector('#ob-name').value : null,
    tour: !!document.querySelector('.tour-wrap'),
    hash: location.hash,
  };
});

const state = p => p.evaluate(async v => {
  const S = await import(`./js/lib/state.js?v=${v}`);
  return { name: S.store.data.name || '', nameSet: !!S.store.data.nameSet, onboarded: !!S.store.data.onboarded, tourAt: S.store.data.tourAt };
}, VER);

(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/name-' + Date.now(),
  });
  const p = await b.newPage();
  const out = { errs: [] };
  p.on('pageerror', e => out.errs.push(String(e).slice(0, 140)));
  await p.goto(ORIGIN + '/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(1600);

  out.s1_nameStep = await probe(p);
  await p.screenshot({ path: '/tmp/name-1-input.png' });

  await p.type('#ob-name', 'ستيفن');
  await p.click('#ob-name-go');
  await sleep(700);
  out.s2_confirm = await probe(p);
  await p.screenshot({ path: '/tmp/name-2-confirm.png' });
  out.s2_state = await state(p);

  await p.evaluate(() => { document.querySelector('#ob-change').click(); });
  await sleep(700);
  out.s3_change = await probe(p);
  await p.screenshot({ path: '/tmp/name-3-change.png' });

  await p.evaluate(() => { document.querySelector('#ob-name-go').click(); });
  await sleep(700);
  out.s4_confirmAgain = await probe(p);
  await p.evaluate(() => { document.querySelector('#ob-yes').click(); });
  await sleep(900);
  out.s5_picker = await probe(p);
  await p.screenshot({ path: '/tmp/name-4-picker.png' });
  out.s5_state = await state(p);

  await p.evaluate(() => { document.querySelectorAll('.ob-book')[0].click(); });
  await sleep(600);
  await p.evaluate(() => { document.querySelectorAll('.ob-book')[0].click(); });
  await sleep(2600);
  out.s6_afterPick = await probe(p);
  await p.screenshot({ path: '/tmp/name-5-tour.png' });
  out.s6_state = await state(p);

  console.log(JSON.stringify(out, null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
