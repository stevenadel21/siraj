/* أي نص بيقول «دوس على الزرار الفلاني» لازم يكون بنفس اسم الزرار اللي على الشاشة.
   node scripts/label-audit.js */
const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ROUTES = ['#/', '#/bible', '#/bible/PSA', '#/read/PSA/23', '#/agpeya', '#/agpeya/sext', '#/notebook', '#/progress', '#/settings', '#/plan', '#/notify', '#/backup', '#/plans'];
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844 }, userDataDir: '/tmp/pp/renderprof',
  });
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:8098/index.html#/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 15000 });
  await sleep(2500);
  const report = [];
  for (const r of ROUTES) {
    await p.evaluate(h => { location.hash = h; }, r);
    await sleep(1800);
    const res = await p.evaluate(() => {
      const labels = new Set();
      document.querySelectorAll('#view button, #view a, nav a, .tab, [role=tab], [aria-label]').forEach(el => {
        const t = (el.innerText || '').replace(/\s+/g, ' ').trim();
        if (t) labels.add(t);
        const al = el.getAttribute('aria-label');
        if (al) labels.add(al.trim());
      });
      const text = (document.querySelector('#view').innerText || '').replace(/\s+/g, ' ');
      const quoted = [...new Set([...text.matchAll(/«([^»]{2,28})»/g)].map(m => m[1].trim()))];
      const missing = quoted.filter(q => !labels.has(q));
      return { quoted, missing, labels: [...labels].slice(0, 40) };
    });
    report.push(Object.assign({ route: r }, res));
  }
  console.log(JSON.stringify(report, null, 1));
  await b.close();
})().catch(e => { console.error('FATAL', String(e).slice(0, 200)); process.exit(1); });
