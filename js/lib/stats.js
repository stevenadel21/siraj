/* عدّاد فتح مجهول: صف واحد لكل فتحة، ومفيش حاجة بتعرّف صاحب الجهاز.
   بيتبعت: مفتاح عشوائي في المتصفح، والمنصة، ونسخة التطبيق.
   البلد بيتحدد على السيرفر من الطلب نفسه، مش من هنا.
   الاسم مايتبعتش إلا لو المستخدم فعّل «ابعت اسمي مع الإحصاءات» بنفسه،
   ولو قفل «عدّ الفتحات» مفيش أي حاجة بتتبعت خالص.
   بيتبعت في الخلفية بعد ما التطبيق يفتح: مابيعطّلش أول رسم، ومابيورّيش أي خطأ،
   ولو الشبكة أو السيرفر واقع بيسكت خلاص. */
const SB = 'https://eszjrjtitrmkbjjkdntg.supabase.co';
const KEY = 'sb_publishable_Fliw91X0sveYlmgnVEzwzg_vUNqh_t9';
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };
const GAP = 30 * 60 * 1000; /* نفس الفتحة لو رجع في أقل من نص ساعة */

/* فتحة من متصفح بيتحكم فيه برنامج (Playwright وPuppeteer وHeadless) مش فتحة حد
   بيستخدم التطبيق: بتتسجل بعلامة «تجربة» (kind = test)، وبتظهر في صفحة
   الإحصائيات باسمي ومكتوب جنبها إنها تجربة، ومش بتتحسب في أي رقم هناك. */
function automated() {
  try {
    /* أي فحص آلي بيفتح الرابط بـ ?verify=1: بيتسجل كتجربة، حتى لو المتصفح
       مخبّي إنه بيتحكم فيه برنامج */
    if (/(^|[?&])verify=1(&|$)/.test(location.search)) return true;
    if (navigator.webdriver) return true;
    const ua = String(navigator.userAgent || '');
    if (/HeadlessChrome|PhantomJS|Playwright|Puppeteer/i.test(ua)) return true;
    return false;
  } catch (e) {
    return false;
  }
}

function dev() {
  try {
    let id = localStorage.getItem('siraj-device');
    if (!id) {
      id = 'd-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('siraj-device', id);
    }
    return id;
  } catch (e) {
    return '';
  }
}

function webVer() {
  try {
    const s = document.querySelector('script[src*="js/app.js?v="]');
    const m = s && /v=(\d+)/.exec(s.getAttribute('src') || '');
    return m ? m[1] : '';
  } catch (e) {
    return '';
  }
}

function plat() {
  try {
    const n = window.SirajNative;
    if (!n) return { platform: 'web', version: webVer() };
    let v = '';
    try {
      v = (typeof n.appVersion === 'function' ? n.appVersion() : n.appVersion) || '';
    } catch (e) {}
    return { platform: 'android', version: v ? 'apk-' + String(v).slice(0, 18) : 'apk' };
  } catch (e) {
    return { platform: 'web', version: webVer() };
  }
}

/* تفضيلات الإحصاءات + الاسم من نفس المكان اللي التطبيق بيحفظ فيه:
   IndexedDB «siraj» / kv / app. بنتأكد الأول إن القاعدة موجودة علشان مانعملش قاعدة فاضية بالغلط.
   statsOpen: عدّ الفتحات (مجهول) — افتراضيًا شغال.
   statsName: بعت الاسم مع الإحصاءات — افتراضيًا مقفول. */
function readPrefs() {
  return new Promise(resolve => {
    let done = false;
    const fin = v => {
      if (!done) {
        done = true;
        resolve(v);
      }
    };
    const none = { name: '', open: true, sendName: false };
    setTimeout(() => fin(none), 1500);
    try {
      const r = indexedDB.open('siraj', 1);
      /* لو القاعدة لسه مش موجودة بنعمل نفس المخازن اللي التطبيق بيعملها،
         علشان ما نسيبش ورانا قاعدة ناقصة تعطّله بعد كده */
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('reflections')) db.createObjectStore('reflections', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves', { keyPath: 'id' });
      };
      r.onerror = () => fin(none);
      r.onsuccess = () => {
        try {
          const db = r.result;
          const g = db.transaction('kv', 'readonly').objectStore('kv').get('app');
          g.onsuccess = () => {
            const d = g.result || {};
            fin({
              name: d.nameSet ? String(d.name || '').trim().slice(0, 40) : '',
              open: d.statsOpen !== false,
              sendName: d.statsName === true,
            });
          };
          g.onerror = () => fin(none);
        } catch (e) {
          fin(none);
        }
      };
    } catch (e) {
      fin(none);
    }
  });
}

function rpc(fn, body) {
  try {
    return fetch(SB + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: H,
      body: JSON.stringify(body),
      keepalive: true,
      cache: 'no-store',
    }).catch(() => null);
  } catch (e) {
    return Promise.resolve(null);
  }
}

/* الاسم ممكن يتكتب بعد ما الفتحة تتبعت (أول تشغيل)، أو يتغيّر من الإعدادات:
   بنشوفه كذا مرة ونبعته لوحده لو اتغيّر — نفس الصف بيتحدّث، مفيش صف جديد. */
export function pushName(raw) {
  try {
    if (automated()) return;
    const nm = String(raw || '').trim().slice(0, 40);
    const id = dev();
    if (!nm || !id || id.length < 6) return;
    // مفيش اسم بيتبعت غير لو هو فعّل «ابعت اسمي مع الإحصاءات»
    readPrefs().then(p => {
      if (!p.open || !p.sendName) return;
      localStorage.setItem('siraj-open-name', nm);
      rpc('siraj_name', { p_device: id, p_name: nm });
    }).catch(() => {});
  } catch (e) {}
}

async function syncName(id) {
  try {
    const p = await readPrefs();
    if (!p.open || !p.sendName) return;
    const nm = p.name;
    if (!nm || nm === localStorage.getItem('siraj-open-name')) return;
    localStorage.setItem('siraj-open-name', nm);
    await rpc('siraj_name', { p_device: id, p_name: nm });
  } catch (e) {}
}

async function run() {
  try {
    const auto = automated();
    const id = dev();
    if (!id || id.length < 6) return;
    const now = Date.now();
    if (auto) {
      /* فتحة تجربة: صف لوحده بعلامة test، من غير اسم ومن غير صف جهاز.
         عنده عدّاده الخاص علشان كل تحقق يسيب فتحة واحدة بس. */
      const lastT = Number(localStorage.getItem('siraj-test-at') || 0);
      if (now - lastT < GAP) return;
      const pt = plat();
      localStorage.setItem('siraj-test-at', String(now));
      await rpc('siraj_open', {
        p_device: id,
        p_name: null,
        p_platform: pt.platform,
        p_version: pt.version || null,
        p_verify: true,
      });
      return;
    }
    const prefs = await readPrefs();
    // العدّاد مقفول من الإعدادات: مفيش أي حاجة بتتبعت
    if (!prefs.open) return;
    const nm = prefs.sendName ? prefs.name : '';
    const last = Number(localStorage.getItem('siraj-open-at') || 0);
    if (now - last < GAP) {
      /* نفس الفتحة: مفيش صف جديد، بس الاسم لو اتغيّر */
      if (nm && nm !== localStorage.getItem('siraj-open-name')) {
        localStorage.setItem('siraj-open-name', nm);
        await rpc('siraj_name', { p_device: id, p_name: nm });
      }
    } else {
      const p = plat();
      localStorage.setItem('siraj-open-at', String(now));
      localStorage.setItem('siraj-open-name', nm);
      await rpc('siraj_open', {
        p_device: id,
        p_name: nm || null,
        p_platform: p.platform,
        p_version: p.version || null,
      });
    }
    setTimeout(() => syncName(id), 6000);
    setTimeout(() => syncName(id), 40000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncName(id);
    });
    window.addEventListener('pagehide', () => syncName(id));
  } catch (e) {}
}

try {
  const kick = () => {
    try {
      setTimeout(run, 1200);
    } catch (e) {}
  };
  if (document.readyState === 'complete') kick();
  else window.addEventListener('load', kick, { once: true });
} catch (e) {}
