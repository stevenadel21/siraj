import { initStore, store, applyPrefs, persist, flushNow } from './lib/state.js?v=385';
import { icon } from './lib/ui.js?v=385';
import { esc } from './lib/format.js?v=385';
import { renderHome } from './screens/home.js?v=385';
import { renderBible, renderChapters } from './screens/bible.js?v=385';
import { renderReading } from './screens/reading.js?v=385';
import { renderLiturgy, renderRite } from './screens/liturgy.js?v=385';
import { renderAgpeya, renderHour } from './screens/agpeya.js?v=385';
import { renderRecorder } from './screens/recorder.js?v=385';
import { renderNotebook } from './screens/notebook.js?v=385';
import { renderProgress } from './screens/progress.js?v=385';
import { renderSettings } from './screens/settings.js?v=385';
import { renderPlan } from './screens/plan.js?v=385';
import { renderBackfill } from './screens/backfill.js?v=385';
import { renderNotify } from './screens/notify.js?v=385';
import { renderBackup } from './screens/backup.js?v=385';
import { renderPlans } from './screens/plans.js?v=385';
import { renderShared } from './screens/shared.js?v=385';
import { renderExplain } from './screens/explain.js?v=385';
import { renderSearch, renderFather } from './screens/search.js?v=385';
import { bootNotify } from './lib/notify.js?v=385';
import { bootPush } from './lib/push.js?v=385';
import { syncNative } from './lib/native.js?v=385';
import { maybeAskNotify } from './lib/notify-ask.js?v=385';
import { unmetered, precacheAll, cacheStatus } from './lib/offline.js?v=385';
import { kickAudioPrefetch } from './lib/audio-cache.js?v=385';
import { cfg as notifyCfg } from './lib/notify.js?v=385';
import { maybeStartTour } from './lib/tour.js?v=385';
import './lib/stats.js?v=385';   /* عدّاد فتح مجهول، بيتبعت في الخلفية */
const cfgVerseAt = () => (notifyCfg().verse || {}).at || '07:00';
const cfgVerseOn = () => Boolean((notifyCfg().verse || {}).on);

/* الشريط بالسفل زي التصميم اللي المستخدم بعته بالظبط:
   تقصي · مذكراتي · اليوم · الأغنية · إنجيلي */
/* الأسماء اللي المستخدم ثبّتها: مذكراتي · الإنجيل · اليوم · الأجبية · تقدمي
   (من اليمين للشمال، واليوم في النص). «الأغنية» كانت غلطة في التصميم وأصلها «الأجبية»،
   و«تقصي» أصلها «تقدمي» — والكنيسة في الشريط هي الأجبية زي شاشة الساعة اللي بعتها. */
/* القداس لسه مش في البناء الحيّ: الشاشة موجودة بس متنها لسه مش نص الصلاة الحقيقي.
   لما النص يبقى جاهز، الفلاج دي بتتحوّل true وبيرجع التاب السادس في مكانه. */
const LITURGY_LIVE = true;

/* ترتيب التابات زي ما هو حدده: مذكراتي · الإنجيل · اليوم · الأجبية · القداس · تقدمي
   (الأول في المصفوفة هو الأقرب لليمين في الشاشة العربية) */
const NAV = [
  { key: 'notebook', href: '#/notebook', label: 'مذكراتي', icon: 'notebook' },
  { key: 'bible', href: '#/bible', label: 'إنجيلي', icon: 'book' },
  { key: 'home', href: '#/', label: 'اليوم', icon: 'home' },
  { key: 'agpeya', href: '#/agpeya', label: 'الأجبية', icon: 'church' },
  ...(LITURGY_LIVE ? [{ key: 'liturgy', href: '#/liturgy', label: 'القداس', icon: 'lamp' }] : []),
  { key: 'progress', href: '#/progress', label: 'تقدمي', icon: 'progress' },
];

const view = document.getElementById('view');
const nav = document.getElementById('nav');

/* التماجيد لسه مش موجودة في التطبيق — الشاشة بتقول كده بصراحة بدل ما تعرض محتوى مزيّف */
function renderHymns(view) {
  view.innerHTML = `<div class="hymn-soon">
    <div class="hs-ic">${icon('church')}</div>
    <h2>التماجيد</h2>
    <p>التماجيد هتبقى هنا قريب.</p>
    <a class="btn btn-ghost" href="#/agpeya">${icon('agpeya')} روح للأجبية دلوقتي</a>
  </div>`;
}

function renderNav(active) {
  nav.innerHTML = NAV.map(n =>
    `<a href="${n.href}" class="${n.key === active ? 'on' : ''}">${icon(n.icon)}<span>${n.label}</span></a>`
  ).join('');
  // الضغط على تابات تحت معناها «من الأول»، مش رجوع لمكان قديم
  nav.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => { window.__navTap = true; });
  });
}

/* مكان النزول بيتحفظ لكل صفحة، فالرجوع من سفر أو صلاة بيرجّعه مكانه
   بدل ما يرميه أول القايمة */
const SCROLL_KEY = 'siraj.scroll.map';
function scrollMap() {
  try { return JSON.parse(sessionStorage.getItem(SCROLL_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function saveScrollMap(m) {
  try {
    const keys = Object.keys(m);
    if (keys.length > 24) keys.slice(0, keys.length - 24).forEach(k => delete m[k]);
    sessionStorage.setItem(SCROLL_KEY, JSON.stringify(m));
  } catch (e) {}
}
let lastHash = location.hash || '#/';

function parts() {
  const raw = location.hash.replace(/^#/, '') || '/';
  return raw.split('/').filter(Boolean).map(decodeURIComponent);
}

let routing = false;

// عدد الشاشات اللي اتفتحت في الجلسة، وزرار الرجوع بيستخدمه
let screens = 0;

// الرجوع بيرجع للشاشة اللي كان فيها، ومش بيفتح الإعدادات من نفسه.
// لو الشاشة دي أول حاجة اتفتحت (زي ما بيحصل لما يدوس على إشعار)، بيروح للرئيسية.
window.__back = (fallback = '#/') => {
  if (screens > 1 && history.length > 1) history.back();
  else location.hash = fallback;
};

async function route() {
  if (routing) return;
  routing = true;
  screens += 1;
  const hashNow = location.hash || '#/';
  const map = scrollMap();
  if (lastHash !== hashNow) {
    map[lastHash] = Math.round(document.scrollingElement ? document.scrollingElement.scrollTop : 0);
    saveScrollMap(map);
  }
  if (window.__screenCleanup) { try { window.__screenCleanup(); } catch (e) {} window.__screenCleanup = null; }
  // أي شيت أو طبقة مفتوحة على مستوى الصفحة يتقفل مع تغيير الصفحة، مش يفضل معلّق فوق الشاشة الجديدة
  // fr-sheet-wrap: تأمل أب/مشاركة · bk-wrap: التعليم الجماعي · cfx: تأكيد · idx-wrap: فهرس الإصحاحات · tp-wrap/ob-wrap: اختيار الثيم والأسفار
  document.querySelectorAll('.fr-sheet-wrap, .bk-wrap, .cfx, .idx-wrap, .tp-wrap, .ob-wrap').forEach(x => x.remove());
  const p = parts();
  let active = 'home';
  let bare = false;
  try {
    if (p.length === 0) { active = 'home'; await renderHome(view); }
    else if (p[0] === 'bible' && p.length === 1) { active = 'bible'; await renderBible(view); }
    else if (p[0] === 'bible') { active = 'bible'; await renderChapters(view, p[1]); }
    else if (p[0] === 'read') { active = 'bible'; bare = true; await renderReading(view, p[1], Number(p[2])); }
    else if (p[0] === 'agpeya' && p.length === 1) { active = 'agpeya'; await renderAgpeya(view); }
    else if (p[0] === 'agpeya') { active = 'agpeya'; await renderHour(view, p[1]); }
    else if (p[0] === 'liturgy' && p.length === 1 && LITURGY_LIVE) { active = 'agpeya'; await renderLiturgy(view); }
    else if (p[0] === 'liturgy' && LITURGY_LIVE) { active = 'agpeya'; await renderRite(view, p[1]); }
    else if (p[0] === 'rec') { active = 'bible'; bare = true; await renderRecorder(view, p[1], Number(p[2]), p[3] ? Number(p[3]) : null); }
    else if (p[0] === 'hymns') { active = 'hymns'; renderHymns(view); }
    else if (p[0] === 'notebook') { active = 'notebook'; await renderNotebook(view); }
    else if (p[0] === 'progress') { active = 'progress'; await renderProgress(view); }
    else if (p[0] === 'settings') { active = 'home'; bare = true; await renderSettings(view); }
    else if (p[0] === 'plan') { active = 'home'; await renderPlan(view, p[1]); }
    else if (p[0] === 'backfill') { active = 'home'; await renderBackfill(view); }
    else if (p[0] === 'notify') { active = 'home'; bare = true; await renderNotify(view); }
    else if (p[0] === 'backup') { active = 'home'; bare = true; await renderBackup(view); }
    else if (p[0] === 'plans') { active = 'plans'; await renderPlans(view, p[1] || null, p[2] || null); }
    else if (p[0] === 'r') { active = 'notebook'; bare = true; await renderShared(view, p[1] || null); }
    else if (p[0] === 'explain') { active = 'bible'; await renderExplain(view, p[1], Number(p[2]), Number(p[3])); }
    else if (p[0] === 'search') { active = 'bible'; await renderSearch(view, p[1] ? decodeURIComponent(p[1]) : ''); }
    else if (p[0] === 'fathers') { active = 'bible'; await renderFather(view, decodeURIComponent(p[1] || '')); }
    else { active = 'home'; await renderHome(view); }
  } catch (err) {
    console.error(err);
    view.innerHTML = `<div class="pagehead"><h1>حصلت مشكلة</h1><p class="small muted">حاجة ما حملتش. جرّب تفتح الصفحة تاني، ولو فضلت، ارجع للرئيسية.</p></div>
      <a class="btn btn-ghost" href="#/">رجوع للرئيسية</a>`;
  }
  // خلفية الشاشة: كل شاشة بصورتها، والطبقة الثابتة تحت المحتوى بتغطي طول السكرول
  try {
    const sk = p[0] === 'liturgy' ? 'liturgy' : (p[0] === 'hymns' ? 'agpeya' : active);
    document.documentElement.setAttribute('data-screen', sk);
  } catch (e) {}
  document.body.classList.toggle('bare', bare);
  view.classList.toggle('reader', p[0] === 'read' || p[0] === 'agpeya' && p.length > 1 || p[0] === 'rec' || p[0] === 'settings');
  renderNav(active);
  ensureHomeBtn(p);
  syncNavUnderOverlay();
  // بعد ما يفتح إصحاح فعليًا (مش أول فتحة) بننزّل الكتاب كله لو الاتصال مش محدود
  if (p[0] === 'read' || p[0] === 'agpeya') maybeAutoPrecache();
  const restore = window.__navTap ? 0 : (Number(map[hashNow]) || 0);
  delete window.__navTap;
  // شاشة عايزة تنزل على حاجة معيّنة (زي صلاة الوقت في الأجبية) — بس لو مفيش مكان محفوظ
  const target = window.__scrollTarget || null;
  delete window.__scrollTarget;
  if (!restore) { map[hashNow] = 0; saveScrollMap(map); }
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  if (restore > 0) {
    const put = () => window.scrollTo({ top: restore, behavior: 'auto' });
    requestAnimationFrame(put);
    setTimeout(put, 200);
  } else if (target && target.isConnected) {
    requestAnimationFrame(() => {
      const box = target.getBoundingClientRect();
      if (box.top < 0 || box.bottom > window.innerHeight) {
        try { target.scrollIntoView({ block: 'center' }); } catch (e) {}
      }
    });
  }
  lastHash = hashNow;
  routing = false;
}


/* زرار الرئيسية: في كل شاشة مش الرئيسية — في الشريط العلوي لو موجود،
   وإلا فوق العنوان، وإلا زرار عايم. */
function homeBtnEl() {
  const a = document.createElement('a');
  a.className = 'iconbtn homebtn';
  a.href = '#/';
  a.setAttribute('aria-label', 'الرئيسية');
  a.title = 'الرئيسية';
  a.innerHTML = icon('home');
  a.addEventListener('click', e => { e.preventDefault(); window.__navTap = true; location.hash = '#/'; });
  return a;
}

function ensureHomeBtn(p) {
  document.querySelectorAll('.homebtn, .homebar').forEach(x => x.remove());
  if (!p || p.length === 0) return;
  const view = document.querySelector('#view');
  if (!view) return;
  const bar = view.querySelector('.rtop') || view.querySelector('.rhead') || view.querySelector('.appbar');
  if (bar) { bar.insertBefore(homeBtnEl(), bar.firstChild); return; }
  const row = document.createElement('div');
  row.className = 'homebar';
  row.appendChild(homeBtnEl());
  const head = view.querySelector('.pagehead');
  if (head && head.parentNode) { head.parentNode.insertBefore(row, head); return; }
  view.insertBefore(row, view.firstChild);
}

/* الطبقة الأولى (اختيار الاسم/الأسفار) بتغطي الشريط السفلي: نخفي الشريط طول ما هي مفتوحة
   عشان مايبقاش فيه شريطين مرسومين فوق بعض وضغطاته تروح للطبقة مش للشريط. */
function syncNavUnderOverlay() {
  const open = !!document.querySelector('.ob-wrap');
  document.body.classList.toggle('no-nav', open);
}
try {
  new MutationObserver(syncNavUnderOverlay).observe(document.body, { childList: true });
} catch (e) {}

window.addEventListener('hashchange', route);

// التنقل بين الإصحاحات جوه القراية بيستبدل المدخل بدل ما يضيف واحد،
// فتاريخ الصفحة يفضل [الرئيسية، القراية] — والرجوع من أي إصحاح بيرجع للرئيسية
window.__replaceRoute = (hash) => {
  try { history.replaceState({ siraj: 1 }, '', hash); route(); }
  catch (e) { location.hash = hash; }
};
document.addEventListener('click', (e) => {
  const a = e.target && e.target.closest
    ? e.target.closest('.paper-scroll a[href^="#/read/"], #idx-body a[href^="#/read/"]')
    : null;
  if (!a) return;
  e.preventDefault();
  window.__replaceRoute(a.getAttribute('href'));
}, true);


async function boot() {
  window.__boot = { step: 'start', t: Date.now() };
  // شبكة أمان: لو أي خطوة علّقت (تخزين مقفول مثلًا) الشاشة الافتتاحية بتقفل على أي حال
  setTimeout(() => {
    if (document.body.classList.contains('ready')) return;
    window.__boot.stuck = window.__boot.step;
    document.body.classList.add('ready');
    const s2 = document.getElementById('splash');
    if (s2) { s2.classList.add('gone'); setTimeout(() => s2.remove(), 300); }
  }, 3600);
  try { await initStore(); }
  catch (e) {
    console.error('store init', e);
    // محاولة تانية بعد لحظة — أول فتحة على شبكة متقطعة بترجع فاضية
    await new Promise(r => setTimeout(r, 600));
    try { await initStore(); } catch (e2) { console.error('store init retry', e2); }
  }
  // مقدرناش نقرا المحفوظ: بنقول له بصراحة ونمنع أي كتابة فوقه، وبنسيبه يجرّب تاني
  if (store.readFailed) readFailBanner();
  // الحفظ مش بس كل ٦٠ مللي: لما الصفحة تتقفل أو تتخفي بنكتب على طول
  window.addEventListener('pagehide', () => { try { flushNow(); } catch (e) {} });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { try { flushNow(); } catch (e) {} }
  });
  // نطلب من المتصفح إنه مايمسحش التخزين لو الذاكرة اتملت
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().then(ok => { window.__persistent = ok; }).catch(() => {});
  }
  window.__boot.step = 'store';
  applyPrefs();
  if (!location.hash) location.replace('#/');
  // الشاشة الافتتاحية: الصليب بيرسم نفسه على الأرضية الداكنة، وبيقفل أول ما أول
  // شاشة تبقى جاهزة — من غير ما يستنى الـSW ولا التحديثات اللي بتشتغل في الخلفية
  // الرشم كامل ١٫٣٤ ثانية (نازل ثم عرضي) + وقفة قصيرة قبل ما الشاشة تدوب
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const drew = new Promise(r => setTimeout(r, calm ? 0 : 1400));
  await route();
  window.__boot.step = 'routed';
  try { setTimeout(maybeAudioPrefetch, 1200); } catch (e) {}
  await drew;
  window.__boot.step = 'dismissing';
  document.body.classList.add('ready');
  try { sessionStorage.removeItem('siraj-boot-retry'); } catch (e) {}
  const sp = document.getElementById('splash');
  if (sp) {
    sp.classList.add('gone');
    setTimeout(() => sp.remove(), 300);
  }
  bootNotify().catch(e => console.warn('notify', e));
  // أول فتحة في التطبيق: سطر واحد بيقول التذكيرات بتاعت إيه، وبعدها طلب النظام.
  // كده الطلب الوحيد اللي النظام بيسمح بيه بيتصرف على حاجة هو فاهمها.
  // الجولة بتيجي قبل طلب الإشعارات، ومش الاتنين على الشاشة في نفس الوقت
  if (!maybeStartTour()) maybeAskNotify();
  // جوه تطبيق أندرويد: التذكيرات بتتجدول على التليفون، فبنبعت المواعيد ونصّها للتطبيق
  syncNative().catch(() => {});
  precachePlanBooks();
  // على الواي فاي بننزّل الكتاب كله مرة واحدة؛ على بيانات الموبايل بنسيبها ليه
  maybeAutoPrecache();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNative().catch(() => {});
  });
  // الاشتراك بيتحدّث كل ما التطبيق يفتح، لو الآية اليومية مفتوحة
  try { bootPush(cfgVerseAt(), cfgVerseOn()); } catch (e) {}
  if ('serviceWorker' in navigator) {
    // نسخة قديمة متثبتة؟ نطلب تحديث الـSW فورًا (بيتخطى كاش المتصفح)،
    // وأول ما النسخة الجديدة تاخد السيطرة بنعمل reload مرة واحدة.
    const hadController = !!navigator.serviceWorker.controller;
    let swapped = false;
    let pending = false;
    // مش بنقطع عليه وهو بيكتب تأمل أو مسجّل صوته أو فاتح شيت
    const editing = () => {
      try {
        if (/^#\/rec/.test(location.hash)) {
          const box = document.querySelector('#reftxt');
          if ((box && String(box.value || '').trim()) || document.querySelector('.rec-card#take')
            || document.querySelector('#micbtn.rec')) return true;
        }
        return !!document.querySelector('.bk-wrap, .idx-wrap, .cfx, .fr-sheet-wrap')
          || /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '');
      } catch (e) { return false; }
    };
    const applyUpdate = () => { if (swapped) return; swapped = true; location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (swapped || !hadController) return;
      if (editing()) { pending = true; return; }
      applyUpdate();
    });
    // لو أجلناها وهو بيكتب: بننفّذها أول ما يرجع للرئيسية أو يرجع للتطبيق
    const tryPending = () => {
      if (!pending || swapped || editing()) return;
      if (location.hash === '' || location.hash === '#/') { pending = false; applyUpdate(); }
    };
    window.addEventListener('hashchange', () => setTimeout(tryPending, 500));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tryPending(); });
    // التسجيل مش بنستناه: التطبيق ظاهر خلاص، والـSW بيكمّل في الخلفية.
    // وكل ما يرجع للتطبيق من الخلفية بنسأل: فيه نسخة جديدة؟
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' })
      .then(reg => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      })
      .catch(e => console.warn('sw', e));
  }
}

/* شريط قراءة البيانات: مش بيوقف التطبيق، بس بيمنع أي كتابة فوق حاجة مش مقروءة */
function readFailBanner() {
  document.querySelectorAll('.readfail').forEach(x => x.remove());
  const el = document.createElement('div');
  el.className = 'readfail';
  el.setAttribute('role', 'alert');
  el.innerHTML = '<span>مش قادرين نقرا بياناتك دلوقتي. متقفلش التطبيق — هنحاول تاني.</span>'
    + '<button type="button" id="rf-retry">حاول تاني</button>';
  document.body.appendChild(el);
  const btn = el.querySelector('#rf-retry');
  btn.onclick = async () => {
    btn.disabled = true;
    btn.textContent = 'بنحاول…';
    let ok = false;
    try { ok = await initStore(); } catch (e) { ok = false; }
    if (ok) { el.remove(); try { await route(); } catch (e) {} return; }
    btn.disabled = false;
    btn.textContent = 'حاول تاني';
  };
}

boot();

/* بنخلي الـSW ينزّل أسفار الخطة بدري، فالقراية تشتغل من غير نت */
function precachePlanBooks() {
  try {
    if (!('serviceWorker' in navigator)) return;
    const pos = store.data.pos || {};
    const books = [store.data.otBook, store.data.ntBook, pos.ot && pos.ot.book, pos.nt && pos.nt.book]
      .filter(Boolean).map(String).filter((b, i, a) => a.indexOf(b) === i);
    if (!books.length) return;
    const send = () => {
      const sw = navigator.serviceWorker.controller;
      if (!sw) return false;
      try { sw.postMessage({ type: 'siraj-precache-books', books }); } catch (e) { return false; }
      return true;
    };
    // الـSW الجديد بياخد السيطرة بعد لحظة، فبنبعت أكتر من مرة بدل ما الرسالة تضيع
    send();
    navigator.serviceWorker.ready.then(send).catch(() => {});
    try { navigator.serviceWorker.addEventListener('controllerchange', send); } catch (e) {}
    setTimeout(send, 2500);
    setTimeout(send, 6000);
  } catch (e) {}
}

/* صوت الأجبية: بينزل السبعة في الخلفية من أول فتحة، ساعة ورا ساعة،
   وبيكمّل في الجلسات اللي بعدها. لو الاتصال محدود بيسكت (audioMetered جوه). */
let audioPrefetchKicked = false;
function maybeAudioPrefetch() {
  if (audioPrefetchKicked) return;
  audioPrefetchKicked = true;
  kickAudioPrefetch();
}

/* تنزيل الكتاب كله تلقائيًا: بس لو الاتصال مش محدود AND فتح إصحاح قبل كده */
let autoPrecacheSent = false;
async function maybeAutoPrecache() {
  try {
    if (autoPrecacheSent || !unmetered()) return;
    const d = store.data || {};
    const opened = Boolean(d.last && d.last.ch) || Object.keys(d.read || {}).length > 0;
    if (!opened) return;
    const st = await cacheStatus();
    if (st.cached >= st.total) return;
    autoPrecacheSent = true;
    precacheAll();
  } catch (e) {}
}
