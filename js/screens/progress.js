import { icon, toast, haptic } from '../lib/ui.js?v=409';
import { ar, esc, daysAgoKey, dateLine, dayKey } from '../lib/format.js?v=409';
import { store, streak, chaptersRead, prayedToday, persist } from '../lib/state.js?v=409';
import { openBulk } from '../lib/bulk.js?v=409';
import { covenantSection } from '../lib/covenant.js?v=409';

/* ── كتل بروفايل تقدمي: الهوية، القداس والاعتراف، البيانات، الحساب، الدعوة ──
   كلها اختيارية، وكلها على الجهاز — مفيش حساب ولا سيرفر في أي واحدة منهم. */

const WEEKDAYS = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

/* عيد الميلاد بيتكتب بالعربي: ٢ سبتمبر ٢٠٠٥ */
function bdLine(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
  if (!m) return '';
  const mo = Number(m[2]) - 1;
  if (mo < 0 || mo > 11) return '';
  return `${ar(Number(m[3]))} ${MONTHS[mo]} ${ar(Number(m[1]))}`;
}

function identityBlock() {
  const d = store.data;
  const nm = String(d.name || '').trim();
  const ph = String(d.photo || '').trim();
  const bd = bdLine(d.birthday);
  return `<section class="pg-id">
    <button class="pg-ava${ph ? '' : ' empty'}" id="pg-photo" type="button" aria-label="غيّر الصورة">${ph
      ? `<img src="${esc(ph)}" alt="">`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="3.4" y="6.6" width="17.2" height="13" rx="3"/><circle cx="12" cy="13" r="3.2"/><path d="M8.6 6.6 10 4.4h4l1.4 2.2"/></svg>`}</button>
    <div class="pg-idtx">
      <b>${nm ? esc(nm) : 'أهلاً بيك'}</b>
      <span class="pg-idbd">
        <button class="pg-bd" id="pg-bd" type="button">${bd ? esc(bd) : 'ضيف عيد ميلادك'}</button>
        <i>·</i><em id="pg-cop">…</em>
      </span>
    </div>
  </section>`;
}

function rowsBlock() {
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
  const saint = String(d.saint || '').trim();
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
    <div class="pg-row">
      <span class="pg-ic">${icon('lamp')}</span>
      <span class="pg-tx"><b>${saint ? esc(saint) : 'اسم الشفيع'}</b><span>${saint ? 'شفيعك — بيظهر لك في صلاتك' : 'اكتب اسم شفيعك، اختياري'}</span></span>
      <button class="pg-act" id="pg-saint">${saint ? 'غيّر' : 'ضيف'}</button>
    </div>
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
    <div class="pg-bg" aria-hidden="true"><i class="pg-grain"></i></div>

    <div class="pg-hero hero">
      <a class="hero-btn hero-home" href="#/" aria-label="الرئيسية">${icon('home')}</a>
      <div class="hero-txt">
        <h1>تقدمي</h1>
        <p>قدّيسك اليومي · قرايتك على مدار السنة</p>
      </div>
    </div>

    ${identityBlock()}

    ${covenantSection()}

    ${rowsBlock()}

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

    ${accountBlock()}
    ${inviteBlock()}
  `;

  /* التاريخ القبطي من ملفات الكنيسة — بيتحمّل بعد الرسم عشان مايعطّلش الشاشة */
  import('../lib/church.js?v=409').then(m => m.loadDay(m.dateKey()))
    .then(day => { const el = view.querySelector('#pg-cop'); if (el && day && day.c) el.textContent = day.c; })
    .catch(() => {});

  /* الحركة: الخاتم بيرسم نفسه، والرقم بيعدّ، والكتل بتطلع مكانها — مرة واحدة عند الفتح */
  initMotion(view);

  /* الصورة: اختيار من الجهاز، وتقصير مربّع ٢٤٠×٢٤٠ قبل التخزين — الصورة الكبيرة بتاكل مساحة الحفظ */
  const phBtn = view.querySelector('#pg-photo');
  if (phBtn) phBtn.onclick = () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          try {
            const S = 240;
            const cv = document.createElement('canvas');
            cv.width = S; cv.height = S;
            const ctx = cv.getContext('2d');
            const side = Math.min(img.width, img.height);
            ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
            store.data.photo = cv.toDataURL('image/jpeg', 0.82);
            persist();
            try { haptic(6); } catch (e) {}
            renderProgress(view);
          } catch (e) { try { toast('الصورة دي مش راضية تتقرا'); } catch (x) {} }
        };
        img.onerror = () => { try { toast('الصورة دي مش راضية تتقرا'); } catch (x) {} };
        img.src = String(fr.result || '');
      };
      fr.readAsDataURL(f);
    };
    inp.click();
  };

  /* عيد الميلاد: ورقة تاريخ بسيطة، وبيتحفظ على الجهاز */
  const bd = view.querySelector('#pg-bd');
  if (bd) bd.onclick = () => {
    document.querySelectorAll('.pg-sheet-wrap').forEach(x => x.remove());
    const wrap = document.createElement('div');
    wrap.className = 'pg-sheet-wrap';
    wrap.innerHTML = `<div class="pg-scrim"></div><div class="pg-sheet">
      <b>عيد الميلاد</b>
      <input class="pg-date" id="pg-date" type="date" value="${esc(store.data.birthday || '')}">
      <button class="pg-pick" id="pg-date-save">احفظ</button>
      ${store.data.birthday ? '<button class="pg-pick none" id="pg-date-clear">شيل التاريخ</button>' : ''}
    </div>`;
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.querySelector('.pg-scrim').onclick = close;
    wrap.querySelector('#pg-date-save').onclick = () => {
      const v = wrap.querySelector('#pg-date').value;
      store.data.birthday = v || '';
      persist(); close(); renderProgress(view);
    };
    const cl = wrap.querySelector('#pg-date-clear');
    if (cl) cl.onclick = () => { store.data.birthday = ''; persist(); close(); renderProgress(view); };
  };

  const soon = () => { try { toast('الحساب لسه مش شغال — قريب'); } catch (e) {} };
  ['#pg-google', '#pg-user'].forEach(sel => {
    const el = view.querySelector(sel);
    if (el) el.onclick = soon;
  });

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

  /* الشفيع: سطر واحد بيفتح ورقة كتابة صغيرة */
  const saintBtn = view.querySelector('#pg-saint');
  if (saintBtn) saintBtn.onclick = () => {
    document.querySelectorAll('.pg-sheet-wrap').forEach(x => x.remove());
    const wrap = document.createElement('div');
    wrap.className = 'pg-sheet-wrap';
    wrap.innerHTML = `<div class="pg-scrim"></div><div class="pg-sheet">
      <b>اسم الشفيع</b>
      <input class="pg-date" id="pg-saint-in" type="text" maxlength="40" placeholder="مثلاً: مار جرجس" value="${esc(store.data.saint || '')}">
      <button class="pg-pick" id="pg-saint-save">احفظ</button>
      ${store.data.saint ? '<button class="pg-pick none" id="pg-saint-clear">شيل الاسم</button>' : ''}
    </div>`;
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.querySelector('.pg-scrim').onclick = close;
    const inp = wrap.querySelector('#pg-saint-in');
    setTimeout(() => { try { inp.focus(); } catch (e) {} }, 60);
    wrap.querySelector('#pg-saint-save').onclick = () => {
      store.data.saint = inp.value.trim();
      persist(); close(); renderProgress(view);
    };
    const cl = wrap.querySelector('#pg-saint-clear');
    if (cl) cl.onclick = () => { store.data.saint = ''; persist(); close(); renderProgress(view); };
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

/* ── الحركة: كلها تحت ٤٠٠ مللي، مفيش تكرار، ومبتشتغلش تاني لو رجع للشاشة ── */
function initMotion(view) {
  /* جهاز ضعيف: بلور الزجاج بيتشال، واللون بيفضل — أسرع من غير ما الشكل يقع */
  try {
    const mem = navigator.deviceMemory || 0, cores = navigator.hardwareConcurrency || 8;
    if ((mem && mem <= 3) || cores <= 4) view.classList.add('pg-lite');
  } catch (e) {}

  const kids = [...view.children].filter(el => !el.classList.contains('pg-hero') && !el.classList.contains('pg-bg'));
  kids.forEach((el, i) => { el.style.setProperty('--i', i); el.classList.add('pg-rise'); });

  const reduce = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
  const rings = [...view.querySelectorAll('.cg-ring')].map(svg => ({
    arc: svg.querySelector('.cg-arc'),
    halo: svg.querySelector('.cg-halo'),
    head: svg.querySelector('.cg-headg'),
    c: Number(svg.dataset.c) || 0,
    dash: Number(svg.dataset.dash) || 0,
    cx: Number(svg.dataset.size) / 2,
  }));
  const num = view.querySelector('#cg-total-num');
  const target = num ? Number(num.dataset.pct) || 0 : 0;

  const paint = (e) => {
    rings.forEach(r => {
      const d = r.dash * e, rest = r.c - d;
      if (r.arc) r.arc.setAttribute('stroke-dasharray', `${d.toFixed(2)} ${rest.toFixed(2)}`);
      if (r.halo) r.halo.setAttribute('stroke-dasharray', `${d.toFixed(2)} ${rest.toFixed(2)}`);
      if (r.head) r.head.setAttribute('transform', `rotate(${(360 * e * (r.c ? r.dash / r.c : 0)).toFixed(2)} ${r.cx} ${r.cx})`);
    });
    if (num) num.textContent = `${Math.round(target * e)}%`;
  };

  if (reduce || !rings.length) { paint(1); return; }

  const D = 380, t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / D);
    paint(1 - Math.pow(1 - k, 3));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
