const puppeteer = require('/tmp/pp/node_modules/puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    defaultViewport: { width: 390, height: 844, deviceScaleFactor: 1 },
    userDataDir: '/tmp/pp/live-' + Date.now(),
  });
  const p = await b.newPage();
  await p.goto('https://stevenadel21.github.io/siraj/index.html#/explain/JHN/5/9', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction("document.body.classList.contains('ready')", { timeout: 30000 });
  let shown = false;
  for (let i = 0; i < 60; i++) {
    shown = await p.evaluate(() => {
      const box = document.querySelector('#ex-live');
      const txt = document.querySelector('#ex-live-body');
      return !!(box && !box.hidden && txt && txt.textContent.trim().length > 80);
    });
    if (shown) break;
    await sleep(1000);
  }
  const info = await p.evaluate(() => {
    const box = document.querySelector('#ex-live');
    const txt = document.querySelector('#ex-live-body');
    return {
      liveShown: !!(box && !box.hidden),
      textLen: txt ? txt.textContent.trim().length : 0,
      head: txt ? txt.textContent.trim().slice(0, 100) : '',
      url: location.href,
    };
  });
  await p.screenshot({ path: '/tmp/live-explain.png' });
  console.log(JSON.stringify({ shown, ...info }, null, 1));
  await b.close();
})();
