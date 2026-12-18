/* جولة أول مرة: الشاشة بتظلم ما عدا دايرة نورة على الحاجة الحقيقية، وجملة قصيرة جنبها.
   الجولة مابتنقّلش لوحدها أبدًا: لو الحاجة في شاشة تانية، بتستنى هو يروحلها بنفسه،
   وبتفضل معاه في شريط صغير (من غير تعتيم) بيقوله يروح فين.
   - «تخطي» ظاهر دايمًا، ومفيش أي زرار تاني غير الحاجة نفسها.
   - خلصها أو خطاها = tourDone، ومش بترجع لوحدها تاني أبدًا.
   - اتقفل التطبيق في نصها = tourAt محفوظ، فبتكمّل من نفس الخطوة المرة الجاية. */
import { store, persist } from './state.js?v=389';
import { inShell, nativePermission } from './native.js?v=389';
import { maybeAskNotify } from './notify-ask.js?v=389';

/* screen: الشاشة اللي الخطوة بتاعتها · sel: الحاجة اللي النور عليها
   tapSel: اللي بيكمّل الخطوة لما يدوس عليه · away: السطر اللي بيقوله يروح فين */
const STEPS = [
  { screen: 'home', sel: '#nav a[href="#/progress"]',
    line: 'من هنا تتنقّل: الإنجيل، الأجبية، اليوم، مذكراتي، تقدمي.',
    away: 'الجولة: ارجع للرئيسية — التابات تحت.' },
  { screen: 'progress', sel: '#view .hero-figure',
    line: 'كل إصحاح بتقراه بيكبّر الشجرة والنسبة.',
    away: 'الجولة: افتح تقدمي من التابات اللي تحت.' },
  { screen: 'notify', sel: '#view .ncard', tapSel: '#view .ncard',
    line: 'تذكير بمواعيد الصلاة وآية كل يوم — اسمح، وظبّط المواعيد.',
    away: 'الجولة: الإشعارات من الجرس فوق في الرئيسية.' },
  { screen: 'home', sel: '#view .td-ward', tapSel: '#view .td-read',
    line: 'دي خطتك لليوم. دوس «اقرأ».',
    away: 'الجولة: ارجع للرئيسية وشوف خطتك.' },
  { screen: 'read', sel: '#luka-slot .luka a[target="_blank"]', alt: '#view .luka a[target="_blank"]',
    line: 'وده شرح الإصحاح على يوتيوب.',
    away: 'الجولة: افتح إصحاح من خطتك.' },
  { screen: 'read', sel: '#pscroll a.ce', alt: '#view a.ce',
    line: 'بعد ما تقرا، اكتب تأملك هنا — وأصحابك يشوفوه.',
    away: 'الجولة: ارجع للإصحاح.' },
];

let wrap = null;
let target = null;
let targetSel = null;   // بنحتفظ بالمُحدِّد ونعيد إيجاد العنصر كل مرة — الناف بار بيتبني من جديد مع كل تنقّل
let idx = 0;
let running = false;   // الجولة شغالة دلوقتي
let started = false;   // محاولة واحدة في كل فتحة للتطبيق
let seq = 0;           // عشان رسم قديم ميوصلش بعد ما الصفحة تتغيّر
let track = null;
let lastSig = '';
let raf = 0;

const screenOf = () => {
  const h = location.hash || '#/';
  if (h === '#/' || h === '') return 'home';
  if (h.indexOf('#/progress') === 0) return 'progress';
  if (h.indexOf('#/notify') === 0) return 'notify';
  if (h.indexOf('#/read/') === 0) return 'read';
  return 'other';
};

const waitFor = (sel, ms = 2400) => new Promise(res => {
  const t0 = Date.now();
  const step = () => {
    const el = sel ? document.querySelector(sel) : null;
    if (el) return res(el);
    if (Date.now() - t0 > ms) return res(null);
    setTimeout(step, 80);
  };
  step();
});

function safe() {
  const cs = getComputedStyle(document.documentElement);
  const num = v => parseFloat(v) || 0;
  return { sat: num(cs.getPropertyValue('--sat')), sab: num(cs.getPropertyValue('--sab')) };
}

function ensure() {
  if (wrap) return wrap;
  wrap = document.createElement('div');
  wrap.className = 'tour-wrap';
  wrap.innerHTML = `<div class="tour-hole"></div>
    <div class="tour-tip" role="dialog" aria-live="polite">
      <p class="tour-txt"></p>
      <div class="tour-row"><button class="tour-skip" type="button">تخطي</button></div>
    </div>
    <div class="tour-pill" role="status" aria-live="polite">
      <span class="tour-pill-t"></span>
      <button class="tour-skip tour-skip-pill" type="button">تخطي</button>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll('.tour-skip').forEach(b => { b.onclick = () => finish(); });
  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', onScroll, true);
  // النور بيمشي ورا العنصر: شريط الحالة بيتغيّر، الكيبورد بيطلع، الشاشة بتتلف
  track = setInterval(() => reposition(false), 200);
  return wrap;
}

function dropOverlay() {
  window.removeEventListener('resize', reposition);
  window.removeEventListener('scroll', onScroll, true);
  if (raf) cancelAnimationFrame(raf);
  if (track) clearInterval(track);
  raf = 0; track = null; lastSig = '';
  if (wrap) { wrap.remove(); wrap = null; }
  target = null;
}

function onScroll() {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; reposition(); });
}

function reposition(force) {
  if (!wrap || wrap.classList.contains('pill')) return;
  // العنصر اللي بنشاور عليه بيتبني من جديد مع كل رسم للشاشة، فبنعيد إيجاده
  // بالمُحدِّد بدل ما نمسك عقدة قديمة مقطوعة (كانت بترجّع مستطيل 0×0)
  if (targetSel) {
    const live = document.querySelector(targetSel);
    if (live) target = live;
  }
  if (!target || !target.isConnected) return;
  const r = target.getBoundingClientRect();
  const sf = safe();
  const sig = `${Math.round(r.top)}|${Math.round(r.left)}|${Math.round(r.width)}|${Math.round(r.height)}|${window.innerWidth}|${window.innerHeight}|${sf.sat}|${sf.sab}`;
  if (!force && sig === lastSig) return;
  lastSig = sig;

  const pad = 7;
  const cs = getComputedStyle(target);
  const er = parseFloat(cs.borderTopLeftRadius) || 0;
  const holeH = Math.round(r.height + pad * 2);
  const radius = er > 0 ? Math.round(er + pad) : Math.round(Math.min(20, holeH / 2));
  const hole = wrap.querySelector('.tour-hole');
  hole.style.top = Math.round(r.top - pad) + 'px';
  hole.style.left = Math.round(r.left - pad) + 'px';
  hole.style.width = Math.round(r.width + pad * 2) + 'px';
  hole.style.height = holeH + 'px';
  hole.style.borderRadius = radius + 'px';

  // الجملة جنب النور، ومش بتغطيه ولا بتطلع بره الشاشة ولا تحت شريط الحالة
  const tip = wrap.querySelector('.tour-tip');
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const nav = document.querySelector('.nav');
  const navBox = nav ? nav.getBoundingClientRect() : null;
  // في الشاشات اللي ملهاش تابات، العنصر موجود بس مخفي — مكانه بيبقى صفر وميصحش نحسبه
  const navTop = (navBox && navBox.height > 4 && getComputedStyle(nav).display !== 'none') ? navBox.top : vh;
  const topLimit = sf.sat + 10;
  const bottomLimit = Math.min(vh - sf.sab - 10, navTop - 10);
  tip.style.width = Math.max(200, Math.min(vw - 32, 320)) + 'px';
  const tw = parseFloat(tip.style.width);
  const th = tip.offsetHeight || 92;
  const gap = 14;
  const belowTop = r.bottom + pad + gap;
  const aboveTop = r.top - pad - gap - th;
  const covers = t => !(t + th <= r.top - pad || t >= r.bottom + pad);
  const clamp = t => Math.max(topLimit, Math.min(t, Math.max(topLimit, bottomLimit - th)));
  let top;
  if (belowTop + th <= bottomLimit) top = belowTop;
  else if (aboveTop >= topLimit) top = aboveTop;
  else top = clamp((bottomLimit - (r.bottom + pad)) >= (r.top - pad - topLimit) ? belowTop : aboveTop);
  if (covers(top)) {
    const other = clamp(top < r.top ? belowTop : aboveTop);
    top = covers(other) ? clamp(belowTop) : other;
  }
  top = clamp(top);
  tip.style.top = Math.round(top) + 'px';
  tip.style.left = Math.round((vw - tw) / 2) + 'px';
}

function finish() {
  running = false;
  dropOverlay();
  store.data.tourDone = true;
  delete store.data.tourAt;
  persist();
  // الجولة خلصت أو اتخطّت: لو الإشعارات مقفولة، ده الوقت اللي نسأل فيه
  setTimeout(() => { try { maybeAskNotify(); } catch (e) {} }, 260);
}

function paint(el, st) {
  ensure();
  wrap.classList.remove('pill');
  wrap.querySelector('.tour-txt').textContent = st.line;
  target = el;
  targetSel = st.tapSel || st.sel || null;
  lastSig = '';
  // العنصر ممكن يكون موجود بس مخفي لحظة الرسم (الناف بار بيتخفي في شاشات معيّنة)
  // فبنستنى لحد ما يبقى له مقاس حقيقي قبل ما نرسم النور عليه
  let tries = 0;
  const waitBox = () => {
    const cur = targetSel ? (document.querySelector(targetSel) || el) : el;
    if (cur && cur.isConnected) target = cur;
    const b = target ? target.getBoundingClientRect() : null;
    if (b && b.width > 1 && b.height > 1) { reposition(true); return; }
    if (++tries > 15) return;
    setTimeout(waitBox, 200);
  };
  waitBox();
  const r = el.getBoundingClientRect();
  // لو الحاجة بره الشاشة: ننزّلها الأول وبعدين نشاور عليها
  if (r.top < 0 || r.bottom > window.innerHeight) {
    try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
    setTimeout(() => reposition(true), 260);
  }
  reposition(true);
}

function pill(st) {
  ensure();
  wrap.classList.add('pill');
  wrap.querySelector('.tour-pill-t').textContent = st.away;
  target = null;
}

/* الحالة بتتظبط على الشاشة اللي هو واقف فيها دلوقتي — من غير أي تنقّل مننا */
function sync() {
  if (!running) return;
  const st = STEPS[idx];
  if (!st) return finish();
  if (screenOf() !== st.screen) return pill(st);
  const my = ++seq;
  waitFor(st.sel).then(el => (el || (st.alt ? waitFor(st.alt, 700) : null))).then(el => {
    if (my !== seq || !running) return;
    if (screenOf() !== st.screen) return pill(st);   // غيّر الصفحة وهو مستني
    if (!el) {                                       // الحاجة مش موجودة؟ منقفش نحبسه
      if (idx + 1 < STEPS.length) return open(idx + 1);
      return finish();
    }
    paint(el, st);
  });
}

function open(i) {
  idx = i;
  if (i >= STEPS.length) return finish();
  store.data.tourAt = i;
  persist();
  sync();
}

// الدوس على الحاجة نفسها هو اللي بيكمّل — مفيش زرار «التالي»
document.addEventListener('click', e => {
  if (!running || !wrap || wrap.classList.contains('pill')) return;
  const st = STEPS[idx] || {};
  const hit = e.target && e.target.closest ? e.target.closest(st.tapSel || st.sel) : null;
  if (!hit) return;
  if (st.screen === 'notify') { store.data.notifyAsk = true; persist(); }
  setTimeout(() => open(idx + 1), 80);
}, true);

// هو اللي بيتنقّل. لو راح شاشة تانية، الجولة بتستناه من غير ما تعطّله.
window.addEventListener('hashchange', () => sync());

/* الجولة اتشالت عن قصد: مكانتش حاجة هو طلبها، وكانت بتفشل بصمت
   (بتدور على عنصر الناف بار بعد ما الشاشة تتبني من جديد، فيطلع النور 14×14 في الركن).
   لو رجعت يوم، تتبني على إنها تعيد إيجاد عناصرها كل مرة. */
export function maybeStartTour() { return false; }

function maybeStartTourOld() {
  if (started) return false;
  if (!store.data.onboarded) return false;
  if (store.data.tourDone) return false;
  if (document.querySelector('.ob-wrap')) return false;
  started = true;
  running = true;
  const at = Number(store.data.tourAt);
  open(Number.isFinite(at) && at >= 0 && at < STEPS.length ? at : 0);
  return true;
}

/* من الإعدادات: يتفرّج عليها تاني وقت ما يحب */
export function startTour() { return false; }

function startTourOld() {
  started = true;
  running = true;
  open(0);
}

export function tourActive() { return running; }
