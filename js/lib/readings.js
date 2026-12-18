import { esc, ar } from './format.js?v=409';
import { icon } from './ui.js?v=409';
import { loadDay, loadExtra, dateKey, inRange } from './church.js?v=409';
import { bookInfo, loadMeta, getChapter } from './bible.js?v=409';

/* يوم القداس: من ٥ العصر بيبقى بكرة — عشية اليوم اللي جاي بتتصلّى المسا،
   والقطمارس بيحط العشية مع باكر والقداس تحت نفس اليوم القبطي. */
export const DAY_STARTS_AT = 17;
export function liturgicalNow(now = new Date()) {
  const d = new Date(now.getTime());
  if (d.getHours() >= DAY_STARTS_AT) d.setDate(d.getDate() + 1);
  return d;
}

/* قراءات النهاردة: بنقرا ملف السنة الحالية بس، وبعد الرسم — مش قبل أول شاشة. */
export async function todayReadings(date = liturgicalNow()) {
  const key = dateKey(date);
  if (!inRange(key)) return null;
  const d = await loadDay(key);
  if (!d || !Array.isArray(d.r) || !d.r.length) return null;
  return {
    key,
    day: d,
    items: d.r.map(r => ({ key: r[0], label: r[1] || '', display: r[2] || '', passages: r[3] || [], meta: r[4] || {} })),
  };
}


/* المراجع فيها مدى أرقام زي ٨-١٦؛ في العربي بيتقلب، فبنعزل المدى نفسه باتجاه LTR */
function refHTML(display) {
  return esc(ar(display || '')).replace(/([\u0660-\u0669]+)\s*-\s*([\u0660-\u0669]+)/g,
    '<bdi dir="ltr">$1-$2</bdi>');
}

const SVC_ORDER = ['العشية', 'باكر', 'قداس', 'الساعة'];

/* اسم السفر اللي التطبيق بيستخدمه هو الاسم الكامل (أعمال الرسل، كورنثوس الثانية).
   ملف القراءات بيكتبه مختصر (اعمال)، فلو سيبنا الشريط بيكتب حاجة والشيت بيكتب تانية.
   وفي الشريط بس: بنشيل «إنجيل» لأن نوع القراءة مكتوب أصلاً (الإنجيل)،
   ولو القراءة أكتر من مقطع بنكتب السفر مرة واحدة والمراجع بعدها بـ + */
function bookLabel(id) {
  const info = bookInfo(id);
  return String(info ? info.name : (id || '')).replace(/^إنجيل\s+/, '');
}

function oneRef(p) {
  return esc(ar(String(p[2] || '').replace(/^(\d+)\s*:\s*/, '$1: ')));
}

function itemDisplay(item) {
  const ps = item.passages || [];
  if (!ps.length) return esc(ar(item.display || ''));
  const out = [];
  let i = 0;
  while (i < ps.length) {
    const nm = bookLabel(ps[i][0]);
    const refs = [];
    while (i < ps.length && bookLabel(ps[i][0]) === nm) { refs.push(oneRef(ps[i])); i++; }
    // المراجع كلها جوه bdi واحد: الأرقام والنطاقات والـ+ تفضل بترتيبها الصح وسط العربي
    out.push(`${esc(nm)} <bdi dir="ltr">${refs.join(' + ')}</bdi>`);
  }
  return out.join('; ');
}

function chip(item) {
  const lab = esc(item.label);
  const dis = itemDisplay(item) ? ` · ${itemDisplay(item)}` : '';
  return `<button class="rd-chip" data-rd="${esc(item.key)}">${lab}${dis}</button>`;
}

export function openAllSheet(items, title) {
  document.querySelectorAll('.rd-wrap').forEach(e => e.remove());
  const groups = {};
  items.forEach(it => {
    const s = (it.meta && it.meta.svc) || 'قداس';
    (groups[s] = groups[s] || []).push(it);
  });
  const order = SVC_ORDER.filter(s => groups[s]).concat(Object.keys(groups).filter(s => !SVC_ORDER.includes(s)));
  const rows = order.map(s => `<div class="rd-grp">
      <div class="rd-gh">${esc(s)}</div>
      ${groups[s].map(it => `<button class="rd-row" data-rd="${esc(it.key)}">
        <b>${esc(it.label)}</b><span>${itemDisplay(it)}</span>
      </button>`).join('')}
    </div>`).join('');
  const wrap = document.createElement('div');
  wrap.className = 'rd-wrap';
  wrap.innerHTML = `<div class="rd-scrim"></div>
    <div class="rd-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="rd-head"><b>${esc(title)}</b><span>${ar(items.length)} قراءة</span>
        <button class="rd-x" aria-label="قفل">${icon('close')}</button></div>
      <div class="rd-list">${rows}</div>
    </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('no-nav');
  const close = () => { wrap.remove(); document.body.classList.remove('no-nav'); };
  wrap.querySelector('.rd-scrim').onclick = close;
  wrap.querySelector('.rd-x').onclick = close;
  wrap.querySelectorAll('[data-rd]').forEach(b => {
    b.onclick = () => { const it = items.find(x => x.key === b.getAttribute('data-rd')); if (it) { close(); openReading(it); } };
  });
}


/* اسم السفر بالعربي من كود المقطع: الملف بيجي بكود (ACT) والواجهة لازم تقرا اسم (اعمال).
   الأسفار اللي بره الـ٦٦ (زي سيراخ) بتيجي باسمها العربي أصلاً، فبنستخدمه زي ما هو. */
function passageBook(p) {
  const info = bookInfo(p[0]);
  return info ? info.name : String(p[0] || '');
}

/* قراءة فيها أكتر من مقطع: بنعرض مقاطعها كلها، مش بنفتح الأول ونسكت */
async function openPassageList(item) {
  // أسماء الأسفار بتحتاج books.json؛ لو مش محمّل بنحمّله قبل ما نرسم الصفوف
  if (item.passages.some(p => !bookInfo(p[0]))) { try { await loadMeta(); } catch (e) {} }
  document.querySelectorAll('.rd-wrap').forEach(e => e.remove());
  const wrap = document.createElement('div');
  wrap.className = 'rd-wrap';
  wrap.innerHTML = `<div class="rd-scrim"></div>
    <div class="rd-sheet" role="dialog" aria-modal="true">
      <div class="rd-head"><b>${esc(item.label)}</b><span>${ar(item.passages.length)} مقاطع</span>
        <button class="rd-x" aria-label="قفل">${icon('close')}</button></div>
      <div class="rd-list">${item.passages.map((p, i) => `<button class="rd-row" data-pp="${i}">
        <b>${esc(passageBook(p))}</b><span>${refHTML(String(p[2] || '').replace(/^(\d+)\s*:\s*/, '$1: '))}</span>
      </button>`).join('')}</div>
    </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('no-nav');
  const close = () => { wrap.remove(); document.body.classList.remove('no-nav'); };
  wrap.querySelector('.rd-scrim').onclick = close;
  wrap.querySelector('.rd-x').onclick = close;
  wrap.querySelectorAll('[data-pp]').forEach(b => {
    b.onclick = () => {
      const p = item.passages[Number(b.getAttribute('data-pp'))];
      close();
      if (p[3] === 1) location.hash = `#/read/${p[0]}/${p[1]}`;
      else openExtra({ ...item, passages: [p] });
    };
  });
}

async function openExtra(item) {
  const p = (item.passages || [])[0];
  if (!p) return;
  const extra = await loadExtra();
  const hit = extra && extra[`${p[0]}|${p[1]}|${p[2]}`];
  if (!hit) return;
  document.querySelectorAll('.rd-wrap').forEach(e => e.remove());
  const wrap = document.createElement('div');
  wrap.className = 'rd-wrap';
  wrap.innerHTML = `<div class="rd-scrim"></div>
    <div class="rd-sheet" role="dialog" aria-modal="true">
      <div class="rd-head"><b>${esc(hit.book_ar || item.label)} ${ar(hit.chapter)}</b>
        <span>${esc(item.label)}</span>
        <button class="rd-x" aria-label="قفل">${icon('close')}</button></div>
      <div class="rd-list">${(hit.verses || []).map(v => `<p class="rd-verse"><b>${ar(v[0])}</b> ${esc(v[1])}</p>`).join('')}</div>
    </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('no-nav');
  const close = () => { wrap.remove(); document.body.classList.remove('no-nav'); };
  wrap.querySelector('.rd-scrim').onclick = close;
  wrap.querySelector('.rd-x').onclick = close;
}

/* فتح القراءة: أول مقطع. لو جوه الـ٦٦ سفر بنروح للقارئ، ولو خارجها بنعرض النص المحفوظ */
export async function openReading(item) {
  const ps = item.passages || [];
  if (!ps.length) return;
  if (ps.length > 1) { openPassageList(item); return; }
  const p = ps[0];
  if (p[3] === 1) {
    location.hash = `#/read/${p[0]}/${p[1]}`;
    return;
  }
  return openExtra(item);
}

/* إنجيل اليوم بنصه: بنجيب أول verses من الإصحاح من ملفات الكتاب نفسها */
/* المرجع ممكن يكون: مدى «٣: ٣٢-٤٤»، أو قائمة «١٣٢: ٩،١٠،١،٢»، أو خليط «١٩: ١،٤-٦».
   القائمة بتتقرا بالترتيب اللي اتكتبت بيه — مش بتترتب ومش بتتشال منها التكرارات،
   لأن ده ترتيب الكنيسة مش مجموعة أرقام. والمدى شامل الطرفين. */
export function verseList(ref) {
  const s = String(ref || '');
  const m = s.match(/^\d+\s*:\s*(.+)$/);
  if (!m) return null;
  const out = [];
  for (const part of m[1].split(/[،,]/)) {
    const t = part.trim();
    if (!t) continue;
    const r = t.match(/^(\d+)\s*-\s*(\d+)$/);
    if (r) { for (let v = Number(r[1]); v <= Number(r[2]); v++) out.push(v); }
    else if (/^\d+$/.test(t)) out.push(Number(t));
  }
  return out.length ? out : null;
}

export async function todayGospel(date = liturgicalNow()) {
  const key = dateKey(date);
  if (!inRange(key)) return null;
  const d = await loadDay(key);
  if (!d || !Array.isArray(d.r)) return null;
  const g = d.r.find(r => r[0] === 'liturgy_gospel')
    || d.r.find(r => /gospel/.test(String(r[0])) && ((r[4] || {}).svc === 'قداس'));
  if (!g) return null;
  const p = (g[3] || [])[0];
  if (!p) return null;
  const [book, ch, ref, inBible] = p;
  const m = String(ref || '').match(/^\d+\s*:\s*(\d+)(?:\s*-\s*(\d+))?/);
  const from = m ? Number(m[1]) : 1;
  const to = m && m[2] ? Number(m[2]) : from;
  const list = verseList(ref);
  let verses = [];
  if (inBible === 1) {
    try {
      const all = await getChapter(book, ch);
      // القائمة بتتقدّم على المدى: «١٣٢: ٩،١٠،١،٢» كانت بتطلع آية واحدة بس
      verses = list
        ? list.filter(v => v >= 1 && v <= all.length).map(v => [v, all[v - 1]])
        : all.slice(from - 1, to).map((t, i) => [from + i, t]);
    } catch (e) { verses = []; }
  }
  return { book, ch, from, to, display: g[2] || '', verses, coptic: d.c || '', weekday: d.w || '' };
}

export async function mountReadingsBar(view, date = liturgicalNow()) {
  const bar = view.querySelector('#rd-bar');
  const block = view.querySelector('#rd-block');
  const lab = view.querySelector('#rd-lab');
  if (!bar) return;
  const data = await todayReadings(date);
  if (!bar.isConnected) return;
  if (!data || !data.items.length) { if (block) block.hidden = true; return; }
  if (lab) lab.innerHTML = `<b>قراءات النهاردة</b><span>${esc(data.day.c || '')}</span>`;
  if (block) block.hidden = false;
  const items = data.items;
  // أسماء الأسفار من books.json — من غيرها الشريط بيرجع للاختصار اللي في الملف
  if (items.some(it => (it.passages || []).some(p => !bookInfo(p[0])))) { try { await loadMeta(); } catch (e) {} }
  const mass = items.filter(it => (it.meta && it.meta.svc) === 'قداس' || it.label === 'النبوات');
  const shown = mass.length ? mass : items;
  bar.innerHTML = shown.map(chip).join('')
    + `<button class="rd-chip rd-all" id="rd-all">كل القراءات · ${ar(items.length)}</button>`;
  bar.hidden = false;
  bar.querySelectorAll('[data-rd]').forEach(b => {
    b.onclick = () => { const it = items.find(x => x.key === b.getAttribute('data-rd')); if (it) openReading(it); };
  });
  const all = bar.querySelector('#rd-all');
  if (all) all.onclick = () => openAllSheet(items, `قراءات ${data.day.w || ''} ${data.day.c || ''}`.trim());
}
