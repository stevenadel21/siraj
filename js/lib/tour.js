/* جولة أول مرة: الشاشة بتظلم ما عدا دايرة نورة على الحاجة الحقيقية اللي بيعملها،
   وجملة قصيرة جنبها. كل خطوة بتخلص أول ما يدوس على الحاجة نفسها.
   - «تخطي» ظاهر دايمًا.
   - خلصها أو خطاها = tourDone، ومش بترجع لوحدها تاني أبدًا.
   - اتقفل التطبيق في نصها = tourAt محفوظ، فبتكمّل من نفس الخطوة المرة الجاية.
   - آخر خطوة بتقفله وهو واقف مكانه، مش بترميه في شاشة تانية. */
import { store, persist } from './state.js?v=217';
import { toast } from './ui.js?v=217';
import { inShell, askNative, nativePermission } from './native.js?v=217';
import { ask as askWeb, permission as webPermission } from './notify.js?v=217';

/* route: الشاشة اللي الخطوة فيها · '@here' = سيبها في مكانه
   sel: الحاجة اللي النور بيدور عليها · tapSel: اللي بيكمّل الخطوة لما يدوس عليه
   advance: 'tap' (افتراضي) أو 'tip' (زرار صغير في الجملة، للحاجات اللي مش بتتداس) */
const STEPS = [
  { route: '#/', sel: '#nav a[href="#/progress"]',
    line: 'من هنا تتنقّل: الإنجيل، الأجبية، اليوم، مذكراتي، تقدمي.' },
  { route: '#/progress', sel: '#view .hero-figure',
    line: 'كل إصحاح بتقراه بيكبّر الشجرة والنسبة.' },
  { route: '#/notify', sel: '#view .tfield', advance: 'tip', ask: true,
    line: 'تذكير بمواعيد الصلاة وآية كل يوم — ظبّط المواعيد.' },
  { route: '#/', sel: '#view .td-ward', tapSel: '#view .td-read',
    line: 'دي خطتك لليوم. دوس «اقرأ».' },
  { route: '@here', sel: '#luka-slot .luka a[target="_blank"]', alt: '#view .luka a[target="_blank"]',
    line: 'وده شرح الإصحاح على يوتيوب.' },
  { route: '@here', sel: '#pscroll a.ce', alt: '#view a.ce',
    line: 'بعد ما تقرا، اكتب تأملك هنا — وأصحابك يشوفوه.' },
];

let wrap = null;       // الطبقة اللي على الشاشة
let target = null;     // العنصر الحقيقي اللي النور عليه
let idx = 0;
let started = false;   // محاولة واحدة في كل فتحة للتطبيق
let advancing = false; // إحنا اللي حرّكنا الصفحة، مش المستخدم
let raf = 0;
let track = null;   // بيمشي ورا العنصر لو الشاشة اتغيّرت (شريط حالة، كيبورد، لفّة)
let lastSig = '';

const granted = () => (inShell() ? nativePermission() === 'granted' : webPermission() === 'granted');
const askPermission = async () => {
  try { if (inShell()) await askNative(); else await askWeb(); } catch (e) { console.warn('perm', e); }
  // سواء وافق أو رفض: مبنطلبش تاني لوحده، والشاشة موجودة في الإعدادات
  store.data.notifyAsk = true;
  persist();
};

const waitFor = (sel, ms = 2600) => new Promise(res => {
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
  const sat = num(cs.getPropertyValue('--sat'));
  const sab = num(cs.getPropertyValue('--sab'));
  const nav = document.querySelector('.nav');
  const navTop = nav ? nav.getBoundingClientRect().top : window.innerHeight;
  return { sat, sab, navTop };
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
  if (!wrap || !target) return;
  const r = target.getBoundingClientRect();
  const sf = safe();
  const sig = `${Math.round(r.top)}|${Math.round(r.left)}|${Math.round(r.width)}|${Math.round(r.height)}|${window.innerWidth}|${window.innerHeight}|${sf.sat}|${sf.sab}`;
  if (!force && sig === lastSig) return;
  lastSig = sig;
  const pad = 7;
  const cs = getComputedStyle(target);
  const er = parseFloat(cs.borderTopLeftRadius) || 0;
  const holeW = Math.round(r.width + pad * 2);
  const holeH = Math.round(r.height + pad * 2);
  const radius = er > 0 ? Math.round(er + pad) : Math.round(Math.min(20, holeH / 2));
  const hole = wrap.querySelector('.tour-hole');
  hole.style.top = Math.round(r.top - pad) + 'px';
  hole.style.left = Math.round(r.left - pad) + 'px';
  hole.style.width = holeW + 'px';
  hole.style.height = holeH + 'px';
  hole.style.borderRadius = radius + 'px';

  // الجملة جنب النور، ومش بتغطيه ولا بتطلع بره الشاشة
  const tip = wrap.querySelector('.tour-tip');
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { sat, sab, navTop } = safe();
  const topLimit = sat + 10;
  const bottomLimit = Math.min(vh - sab - 10, navTop - 10);
  tip.style.width = Math.max(200, Math.min(vw - 32, 320)) + 'px';
  const tw = parseFloat(tip.style.width);
  const th = tip.offsetHeight || 96;
  const gap = 14;
  const belowTop = r.bottom + pad + gap;
  const aboveTop = r.top - pad - gap - th;
  let top;
  if (belowTop + th <= bottomLimit) top = belowTop;
  else if (aboveTop >= topLimit) top = aboveTop;
  else top = Math.max(topLimit, Math.min(bottomLimit - th, belowTop));
  // آخر ضمانة: متغطيش النور
  if (top < r.bottom + pad && top + th > r.top - pad) {
    top = (r.top - pad - gap - th >= topLimit) ? r.top - pad - gap - th : r.bottom + pad + gap;
  }
  top = Math.max(topLimit, Math.min(top, bottomLimit - th));
  tip.style.top = Math.round(top) + 'px';
  tip.style.left = Math.round((vw - tw) / 2) + 'px';
}

function finish() {
  dropOverlay();
  store.data.tourDone = true;
  delete store.data.tourAt;
  persist();
}

function build() {
  wrap = document.createElement('div');
  wrap.className = 'tour-wrap';
  wrap.innerHTML = `<div class="tour-hole"></div>
    <div class="tour-tip" role="dialog" aria-live="polite">
      <p class="tour-txt"></p>
      <div class="tour-row">
        <button class="tour-go" type="button" hidden></button>
        <button class="tour-skip" type="button">تخطي</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  wrap.querySelector('.tour-skip').onclick = () => finish();
  wrap.querySelector('.tour-go').onclick = () => {
    const st = STEPS[idx] || {};
    if (!st.ask) return open(idx + 1);
    if (granted()) return open(idx + 1);
    const btn = wrap.querySelector('.tour-go');
    btn.disabled = true;
    askPermission().then(() => {
      if (granted()) toast('تمام، هنفكّرك في وقتها');
      open(idx + 1);
    });
  };
  window.addEventListener('resize', reposition);
  window.addEventListener('scroll', onScroll, true);
  // النور بيمشي ورا العنصر: شريط الحالة بيتغيّر، الكيبورد بيطلع، الشاشة بتتلف
  track = setInterval(() => reposition(false), 200);
}

function paint(el, i) {
  idx = i;
  const st = STEPS[i];
  if (!wrap) build();
  wrap.querySelector('.tour-txt').textContent = st.line;
  const go = wrap.querySelector('.tour-go');
  if (st.advance === 'tip') {
    go.hidden = false;
    go.textContent = st.ask && !granted() ? 'اسمح بالإشعارات' : 'تمام';
    go.disabled = false;
  } else {
    go.hidden = true;
  }
  target = el;
  lastSig = '';
  const r = el.getBoundingClientRect();
  // لو الحاجة بره الشاشة: ننزّلها الأول وبعدين نشاور عليها
  if (r.top < 0 || r.bottom > window.innerHeight) {
    try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
    setTimeout(() => reposition(true), 260);
  }
  reposition(true);
}

function open(i) {
  if (i >= STEPS.length) return finish();
  const st = STEPS[i];
  idx = i;
  store.data.tourAt = i;
  persist();
  const go = () => waitFor(st.sel).then(el => (el || (st.alt ? waitFor(st.alt, 700) : null))).then(el => {
    if (!el) {   // الحاجة مش موجودة؟ منقفش نحبس المستخدم
      if (i + 1 < STEPS.length) return open(i + 1);
      return finish();
    }
    paint(el, i);
  });
  if (st.route && st.route !== '@here' && location.hash !== st.route) {
    advancing = true;
    location.hash = st.route;
    setTimeout(go, 240);
  } else {
    go();
  }
}

// الدوس على الحاجة نفسها هو اللي بيكمّل — من غير زرار «التالي»
document.addEventListener('click', e => {
  if (!wrap) return;
  const st = STEPS[idx] || {};
  if (st.advance === 'tip') return;
  const hit = e.target && e.target.closest ? e.target.closest(st.tapSel || st.sel) : null;
  if (!hit) return;
  advancing = true;
  setTimeout(() => open(idx + 1), 80);
}, true);

// المستخدم غيّر الصفحة بنفسه في نص الجولة؟ خلصت خلاص، مش هنلفّه.
window.addEventListener('hashchange', () => {
  if (advancing) { advancing = false; return; }
  if (!wrap) return;
  const st = STEPS[idx] || {};
  if (st.route && location.hash === st.route) return;
  finish();
});

/* أول ما يخلص أو يتخطى خطوة الاسم والأسفار، بنبدأ الجولة.
   محاولة واحدة بس في كل فتحة تطبيق، وبس لو لسه ما خلصهاش. */
export function maybeStartTour() {
  if (started) return false;
  if (!store.data.onboarded) return false;
  if (store.data.tourDone) return false;
  if (document.querySelector('.ob-wrap')) return false;
  started = true;
  const at = Number(store.data.tourAt);
  open(Number.isFinite(at) && at >= 0 && at < STEPS.length ? at : 0);
  return true;
}

/* من الإعدادات: يتفرّج عليها تاني وقت ما يحب */
export function startTour() {
  started = true;
  open(0);
}

export function tourActive() { return !!wrap; }
