/* مسار التحديث الآمن: reload واحد بس لما النسخة تتغيّر، ومش بنقطع تأمل مكتوب.
   node scripts/update-path.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const fs = require('fs');
const base = fs.readFileSync('/downloads/siraj/sw.js', 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/upd-' + Date.now(),
  });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  let navs = 0;
  p.on('framenavigated', f => { if (f === p.mainFrame()) navs++; });
  let bump = '';
  await p.setRequestInterception(true);
  p.on('request', r => {
    const u = r.url();
    if (u.includes('sw.js') && bump) {
      r.respond({ status: 200, contentType: 'application/javascript', body: base + '\n// build ' + bump + '\n' });
    } else r.continue();
  });
  // زيارة ١: تثبيت النسخة القديمة
  await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(3000);
  const ctrl1 = await p.evaluate(() => !!navigator.serviceWorker.controller);
  // زيارة ٢ مع نسخة جديدة: المتوقع reload تلقائي واحد
  bump = 'A';
  navs = 0;
  await p.evaluate(() => location.reload());
  await sleep(6000);
  const navsAfterUpdate = navs;
  const ctrl2 = await p.evaluate(() => !!navigator.serviceWorker.controller);
  const ver2 = await p.evaluate(async () => (await caches.keys()).filter(k => /siraj-v/.test(k)));
  // تأمل مكتوب + نسخة جديدة تالتة: المتوقع مفيش reload والنص باقي
  bump = '';
  await p.evaluate(() => { location.hash = '#/rec/PSA/23'; });
  await sleep(1800);
  await p.type('#reftxt', 'تأمل لسه بكتبه');
  await sleep(300);
  const beforeDraft = await p.evaluate(() => ({ nav: 0, txt: document.querySelector('#reftxt').value, hash: location.hash }));
  navs = 0;
  bump = 'B';
  await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()).catch(() => {}));
  await sleep(6000);
  const navsWhileEditing = navs;
  const draftAfter = await p.evaluate(() => ({ txt: document.querySelector('#reftxt').value, hash: location.hash }));
  // نمسح النص ونرجع للرئيسية: المتوقع reload مؤجل واحد
  await p.evaluate(() => { const t = document.querySelector('#reftxt'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); document.activeElement.blur(); location.hash = '#/'; });
  await sleep(6000);
  const navsAfterIdle = navs;
  console.log(JSON.stringify({ ctrl1, navsAfterUpdate, ctrl2, caches: ver2, beforeDraft, navsWhileEditing, draftAfter, navsAfterIdle, errs }, null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 250)); process.exit(1); });
