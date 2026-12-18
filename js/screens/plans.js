import { dateSheet } from '../lib/pick.js?v=423';
import { icon } from '../lib/ui.js?v=423';
import { esc, ar, num, dateLine } from '../lib/format.js?v=423';

/* المرجع بيتعرض بأرقام عربية وبفاصلة عربية */
const refAr = r => num(r).replace(/,/g, '،');
import { bookInfo } from '../lib/bible.js?v=423';
import { dateKey, shift, inRange, loadDay, loadMeta, loadSynaxarium, daysBetween, RANGE } from '../lib/church.js?v=423';

function longDate(key) {
  const d = new Date(key + 'T12:00:00');
  return `${dateLine(d)} ${ar(d.getFullYear())}`;
}

/* بيحوّل الأرقام العربية جوه نص السنكسار من غير ما يلمس أي HTML */
function synText(html) {
  return String(html).split(/(<[^>]*>)/).map(part => (part.startsWith('<') ? part : num(part))).join('');
}

const GROUPS = {
  vespers_psalm: 'عشية', vespers_gospel: 'عشية',
  matins_psalm: 'باكر', matins_gospel: 'باكر',
  liturgy_paul: 'القداس', liturgy_catholic: 'القداس', liturgy_acts: 'القداس',
  liturgy_psalm: 'القداس', liturgy_gospel: 'القداس', prophecy: 'النبوات',
};

function passageRow(p) {
  const [book, ch, ref, ok] = p;
  const b = bookInfo(book);
  const name = b ? b.name : book;
  if (!ok) {
    return `<div class="cr-row off"><span class="cr-n">${esc(name)} ${ar(ch)}</span>
      <span class="cr-t">${esc(refAr(ref))} · النص غير متاح</span></div>`;
  }
  return `<a class="cr-row" href="#/read/${book}/${ch}">
    <span class="cr-n">${esc(name)} ${ar(ch)}</span>
    <span class="cr-t">${esc(refAr(ref))}</span>
    ${icon('chevronLeft')}
  </a>`;
}

function readingsHtml(day) {
  if (!day.r || !day.r.length) {
    return `<div class="ncard warn"><b>مفيش قراءات النهاردة</b>
      <p>الكنيسة مالهاش قداس في اليوم ده — زي اثنين وتلاتاء وأربعاء البصخة والجمعة العظيمة.</p></div>`;
  }
  let out = '';
  let lastGroup = '';
  for (const [key, label, display, ps] of day.r) {
    const g = GROUPS[key] || '';
    if (g && g !== lastGroup) {
      out += `<div class="cr-grp">${esc(g)}</div>`;
      lastGroup = g;
    }
    out += `<div class="cr-block">
      <div class="cr-lab">${esc(label)}</div>
      ${ps.map(passageRow).join('')}
    </div>`;
  }
  return out;
}

function fastHtml(day, key) {
  if (!day.fa) return '';
  const left = day.fa.e ? daysBetween(key, day.fa.e) : null;
  const tail = left === null ? '' : left <= 0 ? 'آخر يوم' : `فاضل ${ar(left)} يوم`;
  return `<div class="faststatus">
    <span class="fst-ic">${icon('lamp')}</span>
    <span class="fst-txt"><b>${esc(day.fa.n)}</b><span>صايمين دلوقتي${tail ? ` — ${tail}` : ''}</span></span>
  </div>`;
}

export async function renderPlans(view, sub, arg) {
  if (sub === 'feasts') return renderFeasts(view);
  if (sub === 'syn') return renderSynaxarium(view, arg);
  // #/plans/<التاريخ>: التاريخ بييجي في sub نفسه
  return renderDay(view, sub || arg);
}

async function renderDay(view, key) {
  const today = dateKey();
  const date = key && /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : today;
  if (!inRange(date)) {
    view.innerHTML = `<div class="rtop" style="background:none">
        <a class="iconbtn" href="#/" aria-label="رجوع">${icon('chevronRight')}</a>
        <div class="ttl"><b>خطط</b><span>القطمارس والتقويم</span></div><span style="width:44px"></span>
      </div>
      <div class="ncard warn"><b>القراءات مش متاحة للتاريخ ده</b>
        <p>البيانات المتاحة من ${esc(longDate(RANGE.from))} لحد ${esc(longDate(RANGE.to))}. اختار تاريخ جوه المدى ده.</p></div>
      <a class="btn btn-ghost" href="#/plans/${today}">النهاردة</a>`;
    return;
  }
  const [day, meta] = await Promise.all([loadDay(date), loadMeta()]);
  if (!day) {
    view.innerHTML = `<div class="pagehead"><h1>مفيش بيانات لليوم ده</h1>
      <a class="btn btn-ghost" href="#/plans">رجوع</a></div>`;
    return;
  }
  const feast = (day.f || []).join(' · ');
  view.innerHTML = `
    <div class="rtop" style="background:none">
      <a class="iconbtn" href="#/" aria-label="رجوع">${icon('chevronRight')}</a>
      <div class="ttl"><b>خطط</b><span>القطمارس والتقويم الكنسي</span></div>
      <a class="iconbtn" href="#/plans/feasts" aria-label="الأعياد والأصوام">${icon('calendar')}</a>
    </div>

    <div class="daycard">
      <div class="dc-coptic">${esc(day.c || '')}</div>
      <div class="dc-date">${esc(dateLine(new Date(date + 'T12:00:00')))}</div>
      ${feast ? `<div class="dc-oc">${esc(feast)}</div>` : ''}
      ${day.oc && !feast.includes(day.oc) ? `<div class="dc-oc small">${esc(day.oc)}</div>` : ''}
      ${fastHtml(day, date)}
    </div>

    <div class="dnav">
      <a class="iconbtn" href="#/plans/${shift(date, -1)}" aria-label="اليوم السابق">${icon('chevronRight')}</a>
      <button class="dbtn" id="jumpbtn">${icon('calendar')} ${esc(longDate(date))}</button>
      <a class="iconbtn" href="#/plans/${shift(date, 1)}" aria-label="اليوم اللي بعده">${icon('chevronLeft')}</a>
    </div>
    ${date !== today ? `<a class="btn btn-ghost btn-sm" href="#/plans">رجوع للنهاردة</a>` : ''}

    <h2 class="sechead">قراءات اليوم</h2>
    ${readingsHtml(day)}

    ${(day.s && day.s.length) ? `<a class="luka-row" href="#/plans/syn/${date}">
      <span class="lk-ic">${icon('bookOpen')}</span>
      <span class="sp">السنكسار<span class="tiny muted">سير القديسين والشهداء النهاردة</span></span>
      ${icon('chevronLeft')}
    </a>` : ''}

    <p class="tiny center" style="color:var(--dim);margin-top:20px">المصدر: قطمارس القراءات اليومية — ترقيم المزامير عبري زي التطبيق</p>
  `;

  /* اختيار التاريخ: عجلة من التطبيق — مفيش منتقي تاريخ من نظام التشغيل */
  const jb = view.querySelector('#jumpbtn');
  if (jb) jb.onclick = async () => {
    const from = Number(String(RANGE.from).slice(0, 4)) || 2020;
    const to = Number(String(RANGE.to).slice(0, 4)) || new Date().getFullYear();
    const v = await dateSheet({ title: 'اختار تاريخ', value: date, from, to });
    if (!v || v === 'clear') return;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) location.hash = `#/plans/${v}`;
  };
}

async function renderSynaxarium(view, date) {
  const key = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dateKey();
  const day = await loadDay(key);
  const items = day && day.cm ? await loadSynaxarium(day.cm, day.cd) : [];
  view.innerHTML = `
    <div class="rtop" style="background:none">
      <a class="iconbtn" href="#/plans/${key}" aria-label="رجوع">${icon('chevronRight')}</a>
      <div class="ttl"><b>السنكسار</b><span>${esc(day ? day.c : '')}</span></div>
      <span style="width:44px"></span>
    </div>
    ${items.length ? items.map(it => `<article class="syn">
      <h2>${esc(it.t)}</h2>
      <div class="syn-body">${synText(it.h || '')}</div>
    </article>`).join('') : `<div class="ncard"><b>مفيش مدخل سنكسار لليوم ده</b><p>الملف مافيهوش سيرة مسجّلة للتاريخ ده.</p></div>`}
    <p class="tiny center" style="color:var(--dim);margin-top:18px">السنكسار القبطي</p>
  `;
}

async function renderFeasts(view) {
  const meta = await loadMeta();
  const feasts = (meta && meta.feasts) || [];
  const fasts = (meta && meta.fasts) || [];
  const today = dateKey();

  const fastCards = fasts.map(f => {
    const occ = (f.occurrences || []).filter(o => o && o.start && o.end);
    const running = occ.find(o => o.start <= today && today <= o.end);
    const rows = occ.map(o => {
      const live = o.start <= today && today <= o.end;
      const left = live ? daysBetween(today, o.end) : null;
      return `<div class="occ ${live ? 'live' : ''}">
        <span class="oc-y">${esc(o.start_coptic && o.start_coptic.year ? `سنة ${ar(o.start_coptic.year)}` : '')}</span>
        <span class="oc-d">${esc(dateLine(new Date(o.start + 'T12:00:00')))} → ${esc(dateLine(new Date(o.end + 'T12:00:00')))}</span>
        <span class="oc-n">${ar(o.days || 0)} يوم${live ? ` · فاضل ${ar(left)}` : ''}</span>
      </div>`;
    }).join('');
    return `<details class="fastc" ${running ? 'open' : ''}>
      <summary><b>${esc(f.name)}</b><span>${running ? 'شغال دلوقتي' : `${ar(occ.length)} مرة`}</span></summary>
      <p class="small muted">${esc(f.description || '')}</p>
      ${rows}
    </details>`;
  }).join('');

  const feastRows = feasts.slice().sort((a, b) => (a.gregorian || '').localeCompare(b.gregorian || '')).map(f => {
    const d = f.gregorian || '';
    const past = d < today;
    return `<a class="feast ${past ? 'past' : ''}" href="#/plans/${d}">
      <span class="fs-d">${esc(d ? dateLine(new Date(d + 'T12:00:00')) : '')}</span>
      <span class="fs-n">${esc(f.name || '')}</span>
      <span class="fs-c">${esc((f.coptic && f.coptic.label_ar) || '')}</span>
    </a>`;
  }).join('');

  view.innerHTML = `
    <div class="rtop" style="background:none">
      <a class="iconbtn" href="#/plans" aria-label="رجوع">${icon('chevronRight')}</a>
      <div class="ttl"><b>الأعياد والأصوام</b><span>٢٠٢٦ – ٢٠٢٧</span></div>
      <span style="width:44px"></span>
    </div>
    <h2 class="sechead">الأصوام</h2>
    ${fastCards}
    <h2 class="sechead">الأعياد</h2>
    <div class="feasts">${feastRows}</div>
  `;
}
