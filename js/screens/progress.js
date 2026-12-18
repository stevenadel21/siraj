import { icon, toast, haptic } from '../lib/ui.js?v=423';
import { ar, esc, daysAgoKey, dateLine, dayKey } from '../lib/format.js?v=423';
import { store, streak, chaptersRead, prayedToday, persist } from '../lib/state.js?v=423';
import { openBulk } from '../lib/bulk.js?v=423';
import { covenantSection } from '../lib/covenant.js?v=423';
import { dateSheet, listSheet, formSheet } from '../lib/pick.js?v=423';
import * as auth from '../lib/auth.js?v=423';
import { openUsernameDoor, openGoogle, openAccountPanel, GOOGLE_READY } from '../lib/account-ui.js?v=423';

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


/* كرتان جنب بعض: القداس والاعتراف — نفس الوزن، والاعتراف فيه زراره */
function twoCards() {
  const d = store.data;
  const md = d.massDay;
  const massVal = (md === null || md === undefined) ? 'اختار اليوم' : WEEKDAYS[md];
  const lc = d.lastConfession;
  let confVal = 'لسه مسجلش';
  if (lc) {
    const days = Math.max(0, Math.floor((Date.now() - new Date(lc + 'T12:00:00').getTime()) / 86400000));
    const wk = Math.floor(days / 7);
    confVal = wk < 1 ? 'منذ آخر اعتراف: أقل من أسبوع' : `منذ آخر اعتراف: ${ar(wk)} أسابيع`;
  }
  return `<div class="pgx-two">
    <button class="pgx-card" id="pg-mass" type="button">
      <span class="pgx-ic">${icon('calendar')}</span>
      <b>اختار يوم للقداس</b>
      <span class="pgx-v">${esc(massVal)}</span>
      <span class="pgx-s">سيتم تذكيرك قبل اليوم بيوم</span>
    </button>
    <div class="pgx-card">
      <span class="pgx-ic">${icon('pray')}</span>
      <b>أب اعتراف</b>
      <span class="pgx-v">${esc(confVal)}</span>
      <button class="pgx-btn" id="pg-conf" type="button">${lc ? 'سجل' : 'سجّل'}</button>
    </div>
  </div>`;
}

/* معلوماتك الشخصية: ثلاث خانات، والاسم والتاريخ القبطي مكانهم الهيدر بس */
function personalBlock() {
  const d = store.data;
  const bd = bdLine(d.birthday);
  const saint = String(d.saint || '').trim();
  const conf = String(d.confFather || '').trim();
  return `<section class="pgx-panel">
    <div class="pgx-pt">
      <div>
        <b>معلوماتك الشخصية</b>
        <span>للاستخدام في التطبيق</span>
      </div>
      <button class="pgx-pava${d.photo ? '' : ' empty'}" id="pg-photo" type="button" aria-label="غيّر الصورة">
        ${d.photo ? `<img src="${esc(d.photo)}" alt="">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><circle cx="12" cy="9" r="3.4"/><path d="M4.5 20c1.6-3.6 4.4-5.4 7.5-5.4s5.9 1.8 7.5 5.4"/></svg>`}
        <i class="pgx-cam" aria-hidden="true"></i>
      </button>
    </div>
    <div class="pgx-cols">
      <button class="pgx-col" id="pg-bd" type="button"><span>عيد ميلادك</span><b>${bd ? esc(bd) : 'ضيف'}</b></button>
      <button class="pgx-col" id="pg-saint" type="button"><span>قديسك الشفيع</span><b>${saint ? esc(saint) : 'ضيف'}</b></button>
      <button class="pgx-col" id="pg-conf-f" type="button"><span>أب الاعتراف</span><b>${conf ? esc(conf) : 'ضيف'}</b></button>
    </div>
  </section>`;
}

function accountBlock(acc) {
  if (acc && acc.signedIn) {
    const who = acc.username ? '@' + acc.username : (acc.provider === 'google' ? 'حساب جوجل' : 'حسابك');
    return `<section class="pgx-acct">
    <div class="pgx-g">
      <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">${acc.provider === 'google'
        ? '<path fill="#4285F4" d="M45 24c0-1.6-.1-2.7-.4-4H24v8h12c-.2 2-1.6 5-4.5 7l7 5.4C42.7 36.6 45 31 45 24z"/><path fill="#34A853" d="M24 46c6 0 11-2 14.6-5.4l-7-5.4C29.6 36.6 27 37.5 24 37.5c-5.7 0-10.6-3.8-12.3-9l-7.3 5.6C8 41.6 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.7 28.5c-.5-1.4-.8-2.9-.8-4.5s.3-3.1.8-4.5l-7.3-5.6C2.9 17 2 20.4 2 24s.9 7 2.4 10.1l7.3-5.6z"/><path fill="#EA4335" d="M24 10.5c3.2 0 6 1.1 8.2 3.2l6.1-6.1C34.9 4.2 30 2 24 2 15.4 2 8 6.4 4.7 13.9l7.3 5.6c1.7-5.2 6.6-9 12-9z"/>'
        : '<circle cx="24" cy="17" r="8" fill="#E1A24F"/><path d="M8 44c0-8.8 7.2-15 16-15s16 6.2 16 15z" fill="#E1A24F"/>'}</svg>
      <div class="pgx-gt"><b>حسابك</b><span>${esc(who)} · مسجل ومربوط</span></div>
    </div>
    <div class="pgx-grow">
      <button class="pgx-gb" id="pg-acct" type="button">الحساب</button>
      <button class="pgx-gb quiet" id="pg-out" type="button">خروج</button>
    </div>
  </section>`;
  }
  return `<section class="pgx-acct">
    <div class="pgx-g">
      <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#4285F4" d="M45 24c0-1.6-.1-2.7-.4-4H24v8h12c-.2 2-1.6 5-4.5 7l7 5.4C42.7 36.6 45 31 45 24z"/><path fill="#34A853" d="M24 46c6 0 11-2 14.6-5.4l-7-5.4C29.6 36.6 27 37.5 24 37.5c-5.7 0-10.6-3.8-12.3-9l-7.3 5.6C8 41.6 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.7 28.5c-.5-1.4-.8-2.9-.8-4.5s.3-3.1.8-4.5l-7.3-5.6C2.9 17 2 20.4 2 24s.9 7 2.4 10.1l7.3-5.6z"/><path fill="#EA4335" d="M24 10.5c3.2 0 6 1.1 8.2 3.2l6.1-6.1C34.9 4.2 30 2 24 2 15.4 2 8 6.4 4.7 13.9l7.3 5.6c1.7-5.2 6.6-9 12-9z"/></svg>
      <div class="pgx-gt"><b>حسابك</b><span>محتاج تسجل اشتراك او الانضمام لمجموعة</span></div>
    </div>
    <div class="pgx-grow">
      <button class="pgx-gb" id="pg-google" type="button">سجل بجوجل</button>
      <button class="pgx-gb quiet" id="pg-user" type="button">اسم وكلمة سر</button>
    </div>
  </section>`;
}

function inviteBlock(acc) {
  const code = acc && acc.inviteCode ? acc.inviteCode : '';
  const link = code ? `stevenadel21.github.io/siraj/?inv=${code}` : 'stevenadel21.github.io/siraj';
  const n = acc && typeof acc.invitees === 'number' ? acc.invitees : null;
  const sub = !acc || !acc.signedIn
    ? 'هيبان لما تسجل حساب'
    : (n === null ? 'بيتحسب لما حد يدخل من لينكك' : (n === 0 ? 'لسه محدش دخل من لينكك' : `${ar(n)} دخلوا من لينكك`));
  return `<section class="pgx-inv">
    <div class="pgx-invt">
      <b>رابط دعوتك للأصحاب</b>
      <span>${esc(sub)}</span>
    </div>
    <div class="pgx-invf">
      <code dir="ltr">${esc(link)}</code>
      <button class="pgx-copy" id="pg-invcopy" type="button" aria-label="انسخ الرابط">${icon('share')}</button>
    </div>
    <span class="pgx-ic pgx-invic">${icon('share')}</span>
  </section>`;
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

  const nm = String(d.name || '').trim();

  /* حالة الحساب: بتتقري من السيرفر، ولو مفيش حساب الصفحة بتفضل زي ما هي */
  let acc = { signedIn: false };
  try { acc = await auth.state(); } catch (e) { acc = { signedIn: false }; }
  view.dataset.acc = acc.signedIn ? '1' : '';

  view.innerHTML = `
    <div class="pg-bg" aria-hidden="true"><i class="pg-grain"></i></div>

    <header class="pgx-head">
      <a class="pgx-gear" href="#/settings" aria-label="الإعدادات">${icon('gear')}</a>
      <div class="pgx-tt">
        <h1>تقدّمي</h1>
        <p>نهارك مع الرب · خطوة كل يوم</p>
      </div>
      <div class="pgx-orn" aria-hidden="true"><i></i>${icon('cross')}<i></i></div>
      <div class="pgx-prof">
        <button class="pgx-ava${d.photo ? '' : ' empty'}" id="pg-photo" type="button" aria-label="غيّر الصورة">
          ${d.photo ? `<img src="${esc(d.photo)}" alt="">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><circle cx="12" cy="9" r="3.4"/><path d="M4.5 20c1.6-3.6 4.4-5.4 7.5-5.4s5.9 1.8 7.5 5.4"/></svg>`}
          <i class="pgx-cam" aria-hidden="true"></i>
        </button>
        <div class="pgx-nm">
          <b>${nm ? esc(nm) : 'أهلاً بيك'}</b>
          <span id="pg-cop">…</span>
        </div>
        <a class="pgx-chev" href="#/settings" aria-label="الملف">${icon('chevronLeft')}</a>
      </div>
    </header>

    ${covenantSection()}

    ${twoCards()}

    ${personalBlock()}

    ${accountBlock(acc)}

    ${inviteBlock(acc)}

    <div class="pgx-more">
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

    </div>
  `;

  /* التاريخ القبطي من ملفات الكنيسة — بيتحمّل بعد الرسم عشان مايعطّلش الشاشة */
  import('../lib/church.js?v=423').then(m => m.loadDay(m.dateKey()))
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

  /* عيد الميلاد: عجلة من التطبيق — مفيش منتقي تاريخ من نظام التشغيل */
  const bd = view.querySelector('#pg-bd');
  if (bd) bd.onclick = async () => {
    const v = await dateSheet({
      title: 'عيد ميلادك',
      value: store.data.birthday || '',
      from: 1920,
      clear: store.data.birthday ? 'شيل التاريخ' : '',
    });
    if (v === null) return;
    store.data.birthday = v === 'clear' ? '' : v;
    persist();
    renderProgress(view);
  };

  /* زراير الحساب: كل واحد بيفتح بابه الحقيقي */
  const afterAcc = (r) => { if (r) renderProgress(view); };
  const g = view.querySelector('#pg-google');
  if (g) g.onclick = async () => { afterAcc(await openGoogle()); };
  const ub = view.querySelector('#pg-user');
  if (ub) ub.onclick = async () => { afterAcc(await openUsernameDoor()); };
  const ab = view.querySelector('#pg-acct');
  if (ab) ab.onclick = async () => { afterAcc(await openAccountPanel(acc)); };
  const ob = view.querySelector('#pg-out');
  if (ob) ob.onclick = async () => {
    await auth.signOut();
    try { toast('خرجت'); } catch (e) {}
    renderProgress(view);
  };
  const ic = view.querySelector('#pg-invcopy');
  if (ic) ic.onclick = async () => {
    const code = acc.inviteCode || '';
    const link = code ? `https://stevenadel21.github.io/siraj/?inv=${code}` : 'https://stevenadel21.github.io/siraj/';
    try { await navigator.clipboard.writeText(link); toast('اتنسخ'); }
    catch (e) { toast(link); }
  };

  /* يوم القداس: قايمة من التطبيق — مفيش select ولا منتقي من نظام التشغيل */
  const mass = view.querySelector('#pg-mass');
  if (mass) mass.onclick = async () => {
    const opts = WEEKDAYS.map((w, i) => ({ v: i, label: w }));
    if (store.data.massDay !== null && store.data.massDay !== undefined) opts.push({ v: -1, label: 'شيل الاختيار' });
    const v = await listSheet({ title: 'يوم القداس', body: 'بنفكّرك قبل اليوم بيوم.', options: opts, value: store.data.massDay });
    if (v === null) return;
    const n = Number(v);
    store.data.massDay = n < 0 ? null : n;
    persist();
    renderProgress(view);
  };

  /* الشفيع: خانة كتابة في ورقة التطبيق */
  const saintBtn = view.querySelector('#pg-saint');
  if (saintBtn) saintBtn.onclick = async () => {
    const v = await formSheet({
      title: 'اسم الشفيع',
      body: 'اختياري — بيظهر لك في صلاتك.',
      fields: [{ key: 's', label: 'اسم الشفيع', value: store.data.saint || '', placeholder: 'مثلاً: مار جرجس', maxlength: 40 }],
      ok: 'احفظ',
    });
    if (!v) return;
    store.data.saint = String(v.s || '').trim();
    persist();
    renderProgress(view);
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
