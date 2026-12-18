import { icon, toast, haptic } from '../lib/ui.js?v=406';
import { ar, esc, daysAgoKey, dateLine, dayKey } from '../lib/format.js?v=406';
import { store, streak, chaptersRead, prayedToday, persist } from '../lib/state.js?v=406';
import { openBulk } from '../lib/bulk.js?v=406';
import { covenantSection } from '../lib/covenant.js?v=406';

/* ── كتل بروفايل تقدمي: الهوية، القداس والاعتراف، البيانات، الحساب، الدعوة ──
   كلها اختيارية، وكلها على الجهاز — مفيش حساب ولا سيرفر في أي واحدة منهم. */

const WEEKDAYS = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function identityBlock() {
  const d = store.data;
  const nm = String(d.name || '').trim();
  const ph = String(d.photo || '').trim();
  return `<section class="pg-id">
    <div class="pg-ava${ph ? '' : ' empty'}">${ph
      ? `<img src="${esc(ph)}" alt="">`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="3.4" y="6.6" width="17.2" height="13" rx="3"/><circle cx="12" cy="13" r="3.2"/><path d="M8.6 6.6 10 4.4h4l1.4 2.2"/></svg>`}</div>
    <div class="pg-idtx">
      <b>${nm ? esc(nm) : 'أهلاً بيك'}</b>
      <span id="pg-cop">…</span>
    </div>
  </section>`;
}

function massConfessionBlock() {
  const d = store.data;
  const md = d.massDay;
  const massTitle = (md === null || md === undefined) ? 'اختار يوم للقداس' : `القداس · ${WEEKDAYS[md]}`;
  const massSub = (md === null || md === undefined)
    ? 'هفكّرك اليوم اللي قبله، مرة واحدة'
    : `هفكّرك ${WEEKDAYS[(md + 6) % 7]} قبله بالليل`;
  const lc = d.lastConfession;
  let confSub = 'لو قعدت شهر، هفكّرك — مش قبل كده';
  let confAct = 'ضيف';
  if (lc) {
    const days = Math.max(0, Math.floor((Date.now() - new Date(lc + 'T12:00:00').getTime()) / 86400000));
    const left = 30 - days;
    confSub = left > 0 ? `آخر مرة ${ar(days)} يوم — هفكّرك بعد ${ar(left)} يوم` : `بقالك ${ar(days)} يوم — وقتها تقدر تروح`;
    confAct = 'سجّل';
  }
  return `<div class="pg-rows">
    <div class="pg-row">
      <span class="pg-ic">${icon('cross')}</span>
      <span class="pg-tx"><b>${esc(massTitle)}</b><span>${esc(massSub)}</span></span>
      <button class="pg-act" id="pg-mass">${md === null || md === undefined ? 'اختار' : 'غيّر'}</button>
    </div>
    <div class="pg-row">
      <span class="pg-ic">${icon('pray')}</span>
      <span class="pg-tx"><b>أب اعتراف</b><span>${esc(confSub)}</span></span>
      <button class="pg-act" id="pg-conf">${confAct}</button>
    </div>
  </div>`;
}

function detailsBlock() {
  const d = store.data;
  const nm = String(d.name || '').trim();
  const bd = String(d.birthday || '').trim();
  const filled = nm || bd || d.photo;
  if (!filled) {
    return `<div class="pg-sec">حاجات لو حبيت</div>
      <div class="pg-card pg-one">
        <span>اسمك وصورتك وعيد ميلادك — كلهم اختياري، وزيهم زي بعض</span>
        <button class="pg-act" id="pg-details">ضيف</button>
      </div>`;
  }
  return `<div class="pg-sec">حاجات لو حبيت</div>
    <div class="pg-card pg-details">
      ${nm ? `<div class="pg-d"><span>الاسم</span><b>${esc(nm)}</b></div>` : ''}
      ${bd ? `<div class="pg-d"><span>عيد الميلاد</span><b>${esc(bd)}</b></div>` : ''}
      <div class="pg-d"><span>الصورة</span><button class="pg-act" id="pg-details">${d.photo ? 'غيّر' : 'ضيف'}</button></div>
    </div>`;
}

function accountBlock() {
  return `<div class="pg-sec">الحساب</div>
    <div class="pg-card pg-acct">
      <p>مش لازم تسجّل عشان تصلي — كل حاجة شغالة من غير حساب. الحساب بس لو عايز تنشر تأمل أو تبقى مع أصحابك في مجموعة.</p>
      <button class="pg-door" id="pg-google">${icon('search')} سجّل بجوجل</button>
      <button class="pg-door" id="pg-user">${icon('pen')} اسم وكلمة سر</button>
    </div>`;
}

function inviteBlock() {
  return `<div class="pg-card pg-invite">
    <b>ابعت اللينك لصحابك</b>
    <p>اللي يدخل منه يبانلك هنا — ولو عملت مجموعة تشوفوا تأملات بعض.</p>
    <div class="pg-link"><span>هيتفعّل مع الحساب</span><em>قريب</em></div>
  </div>`;
}

export async function renderProgress(view) {
  const d = store.data;
  const st = streak();
  const read = chaptersRead();
  const prayed = prayedToday();


  // آخر سبع أيام صلاة من البيانات الحقيقية: يوم صلّى عليه علامة، ويوم لأ عليه فاضي
  const WEEK = ['الأحد','الاتنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const prayDays = [];
  for (let i = 6; i >= 0; i--) {
    const k = daysAgoKey(i);
    const hours = (d.prayed && d.prayed[k]) || [];
    const dt = new Date(); dt.setDate(dt.getDate() - i);
    prayDays.push({ i, k, n: hours.length, wd: WEEK[dt.getDay()], today: i === 0 });
  }
  const prayedCount = prayDays.filter(x => x.n > 0).length;

  const otPct = read.ot / 929;
  const ntPct = read.nt / 260;

  const cells = [];
  for (let i = 29; i >= 0; i--) {
    const k = daysAgoKey(i);
    const day = d.days[k];
    const on = !!(day && (day.ot || day.nt));
    cells.push(`<i class="${on ? 'on' : ''} ${i === 0 ? 'today' : ''}"></i>`);
  }

  view.innerHTML = `
    <div class="pg-hero hero">
      <a class="hero-btn hero-home" href="#/" aria-label="الرئيسية">${icon('home')}</a>
      <div class="hero-txt">
        <h1>تقدمي</h1>
        <p>قدّيسك اليومي · قرايتك على مدار السنة</p>
      </div>
    </div>

    ${identityBlock()}

    ${covenantSection()}

    ${massConfessionBlock()}

    <section class="bulk-card" style="margin-bottom:16px">
      <h3>علّم على اللي قريته قبل كده</h3>
      <p>عشان يفضل محسوب في تقدمك. اختار السفر أو الإصحاحات اللي قريتها من زمان، وهنحسبهم لك من أول يوم — مفيش حاجة بتضيع.</p>
      <div class="row">
        <button class="gold" id="bulk-books">${icon('check')} سفر أو أكثر</button>
        <button id="bulk-range">${icon('bookOpen')} من إصحاح لإصحاح</button>
      </div>
    </section>

    <section class="card pray-days" style="margin-top:16px">
      <div class="card-head"><span class="card-title">أيام الصلاة · آخر ٧ أيام</span>
        <span class="badge">${ar(prayedCount)} من ${ar(7)}</span></div>
      <div class="pd-strip">
        ${prayDays.map(x => `<div class="pd-day${x.n ? ' on' : ''}${x.today ? ' today' : ''}">
          <span class="pd-w">${x.wd}</span>
          <span class="pd-m">${x.n ? icon('check') : '<i></i>'}</span>
          <span class="pd-n">${x.n ? ar(x.n) : '—'}</span>
        </div>`).join('')}
      </div>
      <p class="tiny muted" style="margin:12px 0 0">اليوم اللي صلّيت فيه ساعة واحدة على الأقل بيتعلّم بعلامة، واليوم اللي فاتك بيفضل فاضي.</p>
    </section>

    <div class="kpis">
      <div class="kpi"><b>${st}</b><span>أيام ورا بعض</span></div>
      <div class="kpi"><b>${read.total}</b><span>إصحاح قريته</span></div>
      <div class="kpi"><b>${store.reflections.length}</b><span>تأمل</span></div>
    </div>

    <section class="card" style="margin-top:16px">
      <div class="card-head"><span class="card-title">آخر ٣٠ يوم</span><span class="badge ghost">${ar(read.ot + read.nt)} إصحاح</span></div>
      <div class="cal">${cells.join('')}</div>
      <p class="tiny muted" style="margin:12px 0 0">كل مربع يوم. اليوم اللي قريت فيه إصحاح واحد على الأقل بيتلوّن دهبي. مفيش عقاب لو غبت — الشجرة مبتذبلش.</p>
    </section>

    ${detailsBlock()}
    ${accountBlock()}
    ${inviteBlock()}
  `;

  /* التاريخ القبطي من ملفات الكنيسة — بيتحمّل بعد الرسم عشان مايعطّلش الشاشة */
  import('../lib/church.js?v=406').then(m => m.loadDay(m.dateKey()))
    .then(day => { const el = view.querySelector('#pg-cop'); if (el && day && day.c) el.textContent = day.c; })
    .catch(() => {});

  const soon = () => { try { toast('الحساب لسه مش شغال — قريب'); } catch (e) {} };
  ['#pg-google', '#pg-user'].forEach(sel => {
    const el = view.querySelector(sel);
    if (el) el.onclick = soon;
  });
  const det = view.querySelector('#pg-details');
  if (det) det.onclick = () => { location.hash = '#/settings'; };

  /* يوم القداس: اختيار بسيط من أيام الأسبوع، بيتحفظ على الجهاز */
  const mass = view.querySelector('#pg-mass');
  if (mass) mass.onclick = () => {
    document.querySelectorAll('.pg-sheet-wrap').forEach(x => x.remove());
    const wrap = document.createElement('div');
    wrap.className = 'pg-sheet-wrap';
    wrap.innerHTML = `<div class="pg-scrim"></div><div class="pg-sheet">
      <b>يوم القداس</b>
      ${WEEKDAYS.map((w, i) => `<button class="pg-pick${store.data.massDay === i ? ' on' : ''}" data-d="${i}">${w}</button>`).join('')}
      ${store.data.massDay !== null ? '<button class="pg-pick none" data-d="-1">شيل الاختيار</button>' : ''}
    </div>`;
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.querySelector('.pg-scrim').onclick = close;
    wrap.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      const v = Number(b.dataset.d);
      store.data.massDay = v < 0 ? null : v;
      persist();
      close();
      renderProgress(view);
    });
  };

  /* الاعتراف: بيسجّل تاريخ النهاردة بتدبيسة واحدة */
  const conf = view.querySelector('#pg-conf');
  if (conf) conf.onclick = () => {
    store.data.lastConfession = dayKey();
    persist();
    try { haptic(8); } catch (e) {}
    toast('اتسجل — ربنا يفرّحك');
    renderProgress(view);
  };

  const bb = view.querySelector('#bulk-books');
  if (bb) bb.onclick = () => openBulk({ mode: 'books', onDone: () => renderProgress(view) });
  const br = view.querySelector('#bulk-range');
  if (br) br.onclick = () => openBulk({ mode: 'range', onDone: () => renderProgress(view) });
}
