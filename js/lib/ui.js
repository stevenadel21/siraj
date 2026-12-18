import { esc, ar } from './format.js?v=428';

const S = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const icons = {
  calendar: S('<rect x="3.6" y="5.4" width="16.8" height="15" rx="2.4"/><path d="M3.6 10h16.8M8.4 3.4v4M15.6 3.4v4"/>'),
  home: S('<path d="M4 10.6 12 3.6l8 7v9.4a1 1 0 0 1-1 1h-4.6v-6H9.6v6H5a1 1 0 0 1-1-1z"/>'),
  book: S('<path d="M12 6.2C10.4 4.9 8.2 4.4 4.5 4.6v13.2c3.7-.2 5.9.3 7.5 1.6 1.6-1.3 3.8-1.8 7.5-1.6V4.6c-3.7-.2-5.9.3-7.5 1.6z"/><path d="M12 6.2v13.2"/>'),
  agpeya: S('<path d="M12 2.6v3.2M10.4 4.2h3.2"/><path d="M8 20.4V12a4 4 0 0 1 8 0v8.4"/><path d="M4.6 20.4V14a2.6 2.6 0 0 1 3.4-2.5M19.4 20.4V14a2.6 2.6 0 0 0-3.4-2.5"/><path d="M2.6 20.4h18.8"/>'),
  notebook: S('<path d="M6.4 3.6h9.2l3.2 3.2v13.6a1 1 0 0 1-1 1H6.4a1 1 0 0 1-1-1V4.6a1 1 0 0 1 1-1z"/><path d="M15.4 3.8v3.4h3.2"/><path d="M8.6 11h6.8M8.6 14.6h6.8M8.6 18h4"/>'),
  progress: S('<path d="M4.6 19.4V13M9.6 19.4V8.6M14.6 19.4v-7.8M19.4 19.4V4.6"/>'),
  mic: S('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0M12 17.8v2.8M9 20.6h6"/>'),
  share: S('<path d="M12 3.6v11"/><path d="M8.2 7.2 12 3.6l3.8 3.6"/><path d="M5.4 12.4v6.6a1 1 0 0 0 1 1h11.2a1 1 0 0 0 1-1v-6.6"/>'),
  bookmark: S('<path d="M6.6 3.8h10.8a1 1 0 0 1 1 1v15.4l-6.4-4.2-6.4 4.2V4.8a1 1 0 0 1 1-1z"/>'),
  check: S('<path d="M4.8 12.6 9.4 17l9.8-10"/>'),
  chevronRight: S('<path d="M9.6 5.4 16.2 12l-6.6 6.6"/>'),
  chevronLeft: S('<path d="M14.4 5.4 7.8 12l6.6 6.6"/>'),
  chevronDown: S('<path d="M5.4 9.4 12 15.8l6.6-6.4"/>'),
  undo: S('<path d="M4.6 9.4h9.2a4.6 4.6 0 1 1 0 9.2H8"/><path d="M8 5.4 4.4 9.4l3.6 4"/>'),
  close: S('<path d="M6 6l12 12M18 6 6 18"/>'),
  play: S('<path d="M8 5.4 18.4 12 8 18.6z"/>'),
  pause: S('<path d="M9 5.6v12.8M15 5.6v12.8"/>'),
  trash: S('<path d="M4.6 6.6h14.8M9.4 6.6V4.8a1 1 0 0 1 1-1h3.2a1 1 0 0 1 1 1v1.8"/><path d="M6.4 6.6 7.2 19a1 1 0 0 0 1 1h7.6a1 1 0 0 0 1-1l.8-12.4"/>'),
  lamp: S('<path d="M8 3.4h8l-1.2 4.2H9.2z"/><path d="M12 7.6v3.2"/><path d="M8.6 14.6a3.4 3.4 0 0 1 6.8 0v2.2H8.6z"/><path d="M10.4 20.6h3.2"/>'),
  settings: S('<circle cx="12" cy="12" r="3.1"/><path d="M12 2.9 13.5 5h-3L12 2.9ZM12 21.1 10.5 19h3L12 21.1ZM2.9 12 5 10.5v3L2.9 12ZM21.1 12 19 13.5v-3L21.1 12ZM5.6 5.6 8.3 6.2 6.2 8.3 5.6 5.6ZM18.4 18.4 15.7 17.8l2.1-2.1.6 2.7ZM18.4 5.6 17.8 8.3 15.7 6.2l2.7-.6ZM5.6 18.4 6.2 15.7l2.1 2.1-2.7.6Z"/>'),
  pen: S('<path d="M4.6 19.4h3.6L19 8.6a2 2 0 0 0-2.8-2.8L4.6 17z"/><path d="M15.4 7.4 18 10"/>'),
  /* ترس حقيقي بسنون — الأيقونة القديمة «settings» دايرة وشعاعات زي الشمس،
     ولما تتحط جنب زرار المظهر الشمس الاتنين بيتلخبطوا */
  gear: S('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  sun: S('<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6"/>'),
  moon: S('<path d="M19.4 14.6A7.6 7.6 0 0 1 9.4 4.6a7.6 7.6 0 1 0 10 10z"/>'),
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5s1.5-1.5 1.5-5.5z"/><path d="M10 18.5a2 2 0 0 0 4 0"/></svg>',
  cross: S('<path d="M12 3v18M6.4 8.4h11.2"/>'),
  plus: S('<path d="M12 5.4v13.2M5.4 12h13.2"/>'),
  church: S('<path d="M12 2.6v3.4M10.6 4.2h2.8"/><path d="M12 6 6.6 9.6h10.8z"/><path d="M8.2 9.6v3.2h7.6V9.6"/><path d="M4.6 20.6v-6.2a2.6 2.6 0 0 1 5.2 0v6.2M14.2 20.6v-6.2a2.6 2.6 0 0 1 5.2 0v6.2"/><path d="M2.6 20.6h18.8"/>'),
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
  bookOpen: S('<path d="M3.6 5.4h5.2a3 3 0 0 1 3 3v10a2.6 2.6 0 0 0-2.6-2.6H3.6z"/><path d="M20.4 5.4h-5.2a3 3 0 0 0-3 3v10a2.6 2.6 0 0 1 2.6-2.6h5.6z"/>'),
  hourPrime: S('<path d="M3 19.6h18"/><path d="M7.6 19.6a4.4 4.4 0 0 1 8.8 0"/><path d="M12 4.2v4.4M9.6 6.6 12 4.2l2.4 2.4"/><path d="M4.4 12.4 6 13.8M19.6 12.4 18 13.8"/>'),
  hourTerce: S('<circle cx="12" cy="14" r="3.8"/><path d="M12 3.4v2.6M5.6 6.8 7.4 8.6M18.4 6.8 16.6 8.6"/><path d="M3 20.4h18"/>'),
  hourSext: S('<circle cx="12" cy="10.8" r="4.1"/><path d="M12 2.6v2.4M12 16.6v2.4M3.6 10.8h2.4M18 10.8h2.4M6 4.8 7.8 6.6M18 4.8 16.2 6.6M6 16.8 7.8 15M18 16.8 16.2 15"/><path d="M3 20.4h18"/>'),
  hourNone: S('<circle cx="12" cy="11.2" r="3.9"/><path d="M12 3.8v2.2M4.8 11.2H7M17 11.2h2.2M6.6 6 8.2 7.6M17.4 6 15.8 7.6"/><path d="M9.4 16.2 12 18.8l2.6-2.6"/><path d="M3 20.6h18"/>'),
  hourVespers: S('<path d="M3 17.4h18"/><path d="M7.6 17.4a4.4 4.4 0 0 1 8.8 0"/><path d="M12 12.8V9.4M9.6 11.4 12 13.8l2.4-2.4"/><path d="M5 20.6h14"/>'),
  hourMidnight: S('<circle cx="11.4" cy="12.4" r="5"/><path d="M6 5.4l.4 1.2 1.2.4-1.2.4-.4 1.2-.4-1.2-1.2-.4 1.2-.4z" fill="currentColor" stroke="none"/><path d="M17.6 16.4l.4 1.2 1.2.4-1.2.4-.4 1.2-.4-1.2-1.2-.4 1.2-.4z" fill="currentColor" stroke="none"/><circle cx="18.2" cy="7" r=".9" fill="currentColor" stroke="none"/>'),
  crescent: S('<path d="M20.2 15.6A8.3 8.3 0 0 1 9.6 4.4 8.5 8.5 0 1 0 20.2 15.6z" fill="currentColor" stroke="none"/><path d="M16 5.2l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5z" fill="currentColor" stroke="none"/><path d="M19.4 10.4l.4 1.2 1.2.4-1.2.4-.4 1.2-.4-1.2-1.2-.4 1.2-.4z" fill="currentColor" stroke="none"/>'),
  pray: S('<path d="M10.6 20.4V9c0-2.1.9-3.6 1.4-4.4.5.8 1.4 2.3 1.4 4.4v11.4z"/><path d="M8.4 20.4V11.4c0-1.7.6-3 1.3-4"/><path d="M15.6 20.4V11.4c0-1.7-.6-3-1.3-4"/><path d="M5.8 20.4h12.4"/>'),
  scroll: S('<path d="M7.6 4.6h9a2.4 2.4 0 0 1 0 4.8H8.8"/><path d="M8.8 9.4h7.6a2.4 2.4 0 0 1 2.4 2.4v5.2a2 2 0 0 1-2 2H6.6a2 2 0 0 1-2-2V7a2.4 2.4 0 0 1 3-2.4"/><path d="M10.2 13.4h4.4M10.2 16.2h3.2"/>'),
  route: S('<path d="M3.2 18.6c2.8 0 3.4-4.8 6.4-4.8s3.4 4.4 6.4 4.4" stroke-dasharray="2 2.6"/><path d="M18.4 5.2a2.8 2.8 0 0 1 2.8 2.8c0 2.2-2.8 4.6-2.8 4.6s-2.8-2.4-2.8-4.6a2.8 2.8 0 0 1 2.8-2.8z"/>'),
  search: S('<circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8 20.4 20.4"/>'),
  list: S('<path d="M6.2 7.4h11.6M7.6 12h10.4M9 16.6h9.4"/>'),
};
/* العلامة (اللهب والجرن) — ليها viewBox بتاعها، مش ٢٤ */
const MARK_FULL = 'M48 10C54.6 23 63 31 63 40.5 63 48.6 56.6 54.5 48 54.5 39.4 54.5 33 48.6 33 40.5 33 31 41.4 23 48 10ZM19 61H77C77 75 65 84 48 84 31 84 19 75 19 61ZM35 88.5H61A2.5 2.5 0 0 1 61 93.5H35A2.5 2.5 0 0 1 35 88.5Z';
const MARK_SMALL = 'M48 10C54.6 23 63 31 63 40.5 63 48.6 56.6 54.5 48 54.5 39.4 54.5 33 48.6 33 40.5 33 31 41.4 23 48 10ZM19 61H77C77 75 65 84 48 84 31 84 19 75 19 61Z';

export function markIcon(small = false, cls = '') {
  const d = small ? MARK_SMALL : MARK_FULL;
  return `<svg viewBox="0 0 96 96" fill="currentColor" aria-hidden="true"${cls ? ` class="${cls}"` : ''}><path d="${d}"/></svg>`;
}

export function icon(name, cls = '') {
  const svg = icons[name] || '';
  return cls ? svg.replace('<svg', `<svg class="${cls}"`) : svg;
}

let toastTimer = null;
export function toast(msg, action) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = '';
  const text = document.createElement('span');
  text.textContent = msg;
  el.appendChild(text);
  if (action && action.label && typeof action.fn === 'function') {
    const btn = document.createElement('button');
    btn.className = 'toast-act';
    btn.textContent = action.label;
    btn.onclick = () => {
      el.classList.remove('on');
      clearTimeout(toastTimer);
      action.fn();
    };
    el.appendChild(btn);
  }
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), action ? 5000 : 2000);
}
export function haptic(ms = 8) { if (navigator.vibrate) navigator.vibrate(ms); }

export function ringSvg(pct, size = 44) {
  const r = (size - 6) / 2, c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, pct)));
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg width="${size}" height="${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--card-3)" stroke-width="3" fill="none"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--gold)" stroke-width="3" fill="none"
        stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"
        style="transition:stroke-dashoffset .7s cubic-bezier(.22,.61,.36,1)"/>
    </svg><span class="pct">${ar(Math.round(pct * 100))}٪</span></div>`;
}

/* آخر نسبة ظهرت لكل شكل: الحركة بتحصل لما الرقم يتغيّر بس.
   على أول فتحة (مفيش نسبة قبلها) بيطلع مرة واحدة من الصفر — زي المية وهي بتعلى. */
let lastCrossPct = null;
let lastTemplePct = null;

function riseRect(w, h, pct, prev) {
  const p = Math.max(0, Math.min(1, Number(pct) || 0));
  const fill = p * h;
  const fromFill = (prev === null ? 0 : Math.max(0, Math.min(1, Number(prev) || 0))) * h;
  let reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  const moving = !reduce && (prev === null || Math.abs(fromFill - fill) > 0.5);
  const anim = moving
    ? `<animate attributeName="y" from="${(h - fromFill).toFixed(2)}" to="${(h - fill).toFixed(2)}" dur="0.9s" fill="freeze" calcMode="spline" keySplines="0.22 0.61 0.36 1" keyTimes="0;1"/>`
    : '';
  return `<rect x="0" y="${(h - fill).toFixed(2)}" width="${w}" height="${fill.toFixed(2)}">${anim}</rect>`;
}

/* الصليب الممتد — بيتعبأ من تحت لفوق */
export function templeFigure(pct, size = 150) {
  const h = 150;
  const id = 'tp' + Math.random().toString(36).slice(2, 7);
  const rect = riseRect(160, h, pct, lastTemplePct);
  lastTemplePct = Math.max(0, Math.min(1, Number(pct) || 0));
  const body = 'M80 6v12M74 10h12M56 52a24 24 0 0 1 48 0zM56 52h48v10H56zM24 62a16 16 0 0 1 32 0zM104 62a16 16 0 0 1 32 0zM24 62h112v76H24z';
  return `<svg viewBox="0 0 160 150" width="${size}" height="${size * 150 / 160}" aria-hidden="true">
    <defs>
      <linearGradient id="${id}g" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stop-color="#C4933C"/><stop offset="1" stop-color="#EDCC8C"/>
      </linearGradient>
      <clipPath id="${id}c">${rect}</clipPath>
    </defs>
    <path d="${body}" fill="url(#${id}g)" clip-path="url(#${id}c)" opacity=".92"/>
    <path d="${body}" fill="none" stroke="var(--gold)" stroke-width="1.2" opacity=".55"/>
    <path d="M70 138v-22a10 10 0 0 1 20 0v22" fill="none" stroke="var(--bg)" stroke-width="2.4" opacity=".85"/>
    <circle cx="46" cy="100" r="4.6" fill="none" stroke="var(--bg)" stroke-width="1.6" opacity=".7"/>
    <circle cx="114" cy="100" r="4.6" fill="none" stroke="var(--bg)" stroke-width="1.6" opacity=".7"/>
  </svg>`;
}

export function emptyState(iconName, title, sub, action) {
  const act = action && action.href
    ? `<a class="btn btn-gold btn-sm" href="${esc(action.href)}" style="margin-top:14px">${esc(action.label || '')}</a>`
    : '';
  return `<div class="emptystate">${icon(iconName)}<b>${esc(title)}</b><span class="small">${esc(sub)}</span>${act}</div>`;
}

// تبديل الثيم: بلاك بيمشي على الشاشة حتت حتت، وبعدها الثيم بيتغيّر، وبعدها بيرجع.
export function themeWipe(apply) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(); return; }
  const COLS = 6, ROWS = 11;
  const wrap = document.createElement('div');
  wrap.className = 'wipe';
  const cells = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    const c = document.createElement('i');
    c.style.transitionDelay = (Math.random() * 110).toFixed(0) + 'ms';
    wrap.appendChild(c); cells.push(c);
  }
  document.body.appendChild(wrap);
  requestAnimationFrame(() => cells.forEach(c => c.classList.add('on')));
  setTimeout(() => {
    apply();
    cells.forEach(c => c.classList.remove('on'));
  }, 300);
  setTimeout(() => wrap.remove(), 640);
}

/* ── ورقة تأكيد داخل التطبيق بدل نافذة المتصفح ──
   بتطلع من تحت على خلفية متعتمة ومبلورة، والسؤال هو العنوان، وتحته سطر
   بيقول اللي هيروح وإنه مش هيرجع. زرار الخطر مش هو الافتراضي، وبيتقفل
   بالخلفية وبـ Esc وبالزرار الهادي. */
export function askSheet({ title, body = '', ok = 'تمام', cancel = 'خلاص لا', danger = false } = {}) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'ask-wrap';
    const scrim = document.createElement('div');
    scrim.className = 'ask-scrim';
    const sheet = document.createElement('div');
    sheet.className = 'ask-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');

    const t = document.createElement('b');
    t.className = 'ask-t';
    t.textContent = title || '';
    sheet.appendChild(t);
    if (body) {
      const p = document.createElement('p');
      p.className = 'ask-b';
      p.textContent = body;
      sheet.appendChild(p);
    }
    const row = document.createElement('div');
    row.className = 'ask-row';
    const okBtn = document.createElement('button');
    okBtn.className = 'ask-ok' + (danger ? ' danger' : '');
    okBtn.textContent = ok;
    if (danger) { okBtn.disabled = true; setTimeout(() => { okBtn.disabled = false; }, 320); }
    const noBtn = document.createElement('button');
    noBtn.className = 'ask-no';
    noBtn.textContent = cancel;
    row.appendChild(okBtn);
    row.appendChild(noBtn);
    sheet.appendChild(row);
    wrap.appendChild(scrim);
    wrap.appendChild(sheet);
    document.body.appendChild(wrap);

    let done = false;
    const close = (v) => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      wrap.remove();
      resolve(v);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    document.addEventListener('keydown', onKey);
    scrim.onclick = () => close(false);
    noBtn.onclick = () => close(false);
    okBtn.onclick = () => { if (!okBtn.disabled) close(true); };
    setTimeout(() => { try { noBtn.focus(); } catch (e) {} }, 40);
  });
}

/* نفس شيت السؤال، بس بأكتر من اختيار — عشان كل التأكيدات في التطبيق تفضل شكل واحد */
export function pickSheet({ title, body = '', options = [] } = {}) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'ask-wrap';
    const scrim = document.createElement('div');
    scrim.className = 'ask-scrim';
    const sheet = document.createElement('div');
    sheet.className = 'ask-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');

    const t = document.createElement('b');
    t.className = 'ask-t';
    t.textContent = title || '';
    sheet.appendChild(t);
    if (body) {
      const p = document.createElement('p');
      p.className = 'ask-b';
      p.textContent = body;
      sheet.appendChild(p);
    }
    const row = document.createElement('div');
    row.className = 'ask-row';
    row.style.flexWrap = 'wrap';
    sheet.appendChild(row);
    wrap.appendChild(scrim);
    wrap.appendChild(sheet);
    document.body.appendChild(wrap);

    let done = false;
    const close = (v) => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      wrap.remove();
      resolve(v);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(null); };
    document.addEventListener('keydown', onKey);
    scrim.onclick = () => close(null);

    options.forEach((o) => {
      const b = document.createElement('button');
      b.className = o.cancel ? 'ask-no' : ('ask-ok' + (o.danger ? ' danger' : ''));
      b.textContent = o.label;
      if (o.sub) b.title = o.sub;
      b.onclick = () => close(o.value === undefined ? o.label : o.value);
      row.appendChild(b);
    });
    setTimeout(() => { const f = row.querySelector('button'); if (f) { try { f.focus(); } catch (e) {} } }, 40);
  });
}
