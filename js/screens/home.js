import { watchHour } from '../lib/clock.js?v=401';
import { maybeStartTour } from '../lib/tour.js?v=401';
import { store, planFor, currentHour, isRead, markRead, unmarkRead, advancePlanPastRead, restorePlanPos, persist, enabledTestaments, setPlanPos, applyPrefs, needsNameConfirm, confirmName } from '../lib/state.js?v=401';
import { icon, toast, haptic, themeWipe } from '../lib/ui.js?v=401';
import { ar, esc, dayKey } from '../lib/format.js?v=401';
import { verseOfDay, storedVerse } from '../lib/verse.js?v=401';
import { refName, bookInfo, nextBookId } from '../lib/bible.js?v=401';

/* الرئيسية = شاشة «الصلاة» اللي المستخدم بعتها بالظبط.
   مفيش حاجة زيادة عليها: صورة فوق، شريط الآية، «صلاتك دلوقتي»، سطر الصلاة،
   سطرين القراية، و«كمّل من حيث وقفت». */
export async function renderHome(view) {
  const d = store.data;
  const v = storedVerse() || null;
  const pray = currentHour();
  const en = enabledTestaments();

  const dk = dayKey();
  const day = store.data.days[dk] || (store.data.days[dk] = { ot: false, nt: false });
  if (!day.portion) {
    const por = {};
    for (const t of en) { const pp = planFor(t); if (pp && pp.info) por[t] = { book: pp.book, ch: pp.ch }; }
    day.portion = por;
    persist();
  }
  const order = ['ot', 'nt'].filter(t => en.includes(t) && day.portion[t]);
  const marked = order.filter(t => isRead(day.portion[t].book, day.portion[t].ch));
  const portionPct = order.length ? (marked.length / order.length) : 0;

  const rows = order.map(t => {
    const pt = day.portion[t];
    const info = bookInfo(pt.book);
    if (!info) return '';
    const ok = isRead(pt.book, pt.ch);
    const n = (info.counts && info.counts[pt.ch - 1]) || 0;
    return `<div class="ph-row ph-read${ok ? ' done' : ''}">
      <span class="ph-ic"><img src="assets/scenes/${t === 'ot' ? 'ic-scroll' : 'ic-cross'}.webp" alt="" width="40" height="40"></span>
      <span class="ph-txt"><b>${esc(info.name)} ${ar(pt.ch)}</b>
        <span>${t === 'ot' ? 'العهد القديم' : 'العهد الجديد'}${n ? ` · ${ar(n)} آية` : ''}</span></span>
      <span class="ph-acts">
        <a class="ph-b ph-ghost" href="#/read/${pt.book}/${pt.ch}">اقرأ</a>
        <button class="ph-b ph-solid${ok ? ' is-done' : ''}" data-t="${t}" aria-pressed="${ok ? 'true' : 'false'}" aria-label="${ok ? 'شيل علامة إنك قريتها' : 'علّم إنك قريتها'}">${ok ? icon('check') : ''}<span>تم</span></button>
      </span>
    </div>`;
  }).join('');

  /* كمّل من حيث وقفت: آخر مكان قريته، ولو لسه مفيش، أول إصحاح لسه مقروءش —
     السطر ما يغيبش أبدًا عشان الشاشة تفضل مليانة زي تصميمه */
  let cont = (d.last && d.last.book && bookInfo(d.last.book)) ? { book: d.last.book, ch: d.last.ch } : null;
  if (!cont) {
    for (const t of ['ot', 'nt']) {
      if (!en.includes(t)) continue;
      const pp = planFor(t);
      if (pp && pp.info) { cont = { book: pp.book, ch: pp.ch }; break; }
    }
  }
  const contInfo = cont ? bookInfo(cont.book) : null;

  /* سطرين قراية وبس، زي تصميمه: سطر لكل عهد، وممنوع نفس السفر مرتين في الاتنين.
     لو عهد واحد بس شغّال، السطر التاني بيبقى السفر اللي بعده — عشان يفضلوا سفرين مختلفين. */
  const extra = [];
  if (order.length < 2) {
    const t = order[0] || (en.includes('nt') ? 'nt' : 'ot');
    const pp = planFor(t);
    if (pp && pp.info) {
      let book = pp.book, ch = pp.ch + 1;
      if (ch > pp.info.chapters) { const nb = nextBookId(book); if (nb) { book = nb; ch = 1; } }
      if (book === pp.book) { const nb = nextBookId(book); if (nb) { book = nb; ch = 1; } }
      if (book !== pp.book) extra.push({ t, book, ch });
    }
  }

  view.innerHTML = `
    <section class="ph-hero">
      <button class="hero-btn ph-theme" id="ph-theme" aria-label="غيّر المظهر">${icon(d.theme === 'light' ? 'moon' : 'sun')}</button>
      <a class="hero-btn ph-set" id="ph-set" href="#/settings" aria-label="الإعدادات">${icon('gear')}</a>
      <a class="ph-hit ph-hit-bell" href="#/notify" aria-label="الإشعارات"></a>
      <div class="hero-txt">
        <h1>الصلاة</h1>
        <p>نهارك مع الرب · سفر وقراءة وصلاة</p>
      </div>
    </section>

    <a class="ph-strip" id="ph-strip" href="${v ? `#/read/${v.b}/${v.c}` : '#/bible'}">
      <span class="ph-strip-art" aria-hidden="true"></span>
      <span class="ph-ribbon" aria-hidden="true">${icon('cross')}</span>
      <span class="ph-strip-body">
        <b class="ph-ref" id="ph-ref">${v ? esc(refName(v.b, v.c, v.v)) : 'آية النهاردة'}</b>
        <p class="ph-vtext" id="ph-vtext">${v ? `«${esc(v.t)}»` : 'بنجيب آية النهارده…'}</p>
      </span>
      <span class="ph-bar" role="img" aria-label="قراية النهاردة: ${ar(marked.length)} من ${ar(order.length)}">
        <i style="width:${Math.round(portionPct * 100)}%"></i>
      </span>
    </a>

    <div class="ph-lead"><span class="ph-chip"><img src="assets/scenes/ic-bars.webp" alt="" width="16" height="16"> صلاتك دلوقتي</span></div>

    <a class="ph-row ph-pray" href="#/agpeya/${pray.id}">
      <span class="ph-ic">${(new Date().getHours() >= 18 || new Date().getHours() < 6) ? '<img src="assets/scenes/ic-moon.webp" alt="" width="40" height="40">' : icon('sun')}</span>
      <span class="ph-txt"><b id="pray-name">صلاة ${esc(pray.name)}</b><span id="pray-time">${esc(pray.time)}</span></span>
      <span class="ph-go">اقرأ ${icon('chevronLeft')}</span>
    </a>

    <div class="ph-row ph-today" role="status">
      <span class="ph-ic">${icon('calendar')}</span>
      <span class="ph-txt">
        <b>قراءتك النهاردة</b>
        <span>${order.map(t => { const pt = day.portion[t]; const i = bookInfo(pt.book); return i ? `${esc(i.name)} ${ar(pt.ch)}` : ''; }).filter(Boolean).join(' · ') || 'اختار خطة وابدأ'}</span>
      </span>
    </div>

    ${rows}
    ${extra.map(x => {
      const info = bookInfo(x.book);
      if (!info) return '';
      const ok = isRead(x.book, x.ch);
      const n = (info.counts && info.counts[x.ch - 1]) || 0;
      return `<div class="ph-row ph-read ph-next${ok ? ' done' : ''}">
        <span class="ph-ic"><img src="assets/scenes/${x.t === 'ot' ? 'ic-scroll' : 'ic-cross'}.webp" alt="" width="40" height="40"></span>
        <span class="ph-txt"><b>${esc(info.name)} ${ar(x.ch)}</b>
          <span>${x.t === 'ot' ? 'العهد القديم' : 'العهد الجديد'}${n ? ` · ${ar(n)} آية` : ''}</span></span>
        <span class="ph-acts">
          <a class="ph-b ph-ghost" href="#/read/${x.book}/${x.ch}">اقرأ</a>
          <button class="ph-b ph-solid${ok ? ' is-done' : ''}" data-nb="${x.book}" data-nc="${x.ch}" aria-pressed="${ok ? 'true' : 'false'}">${ok ? icon('check') : ''}<span>تم</span></button>
        </span>
      </div>`;
    }).join('')}

    <a class="ph-row ph-plan" href="#/plan">
      <span class="ph-ic">${icon('book')}</span>
      <span class="ph-txt"><b>غيّر الخطة</b><span>اختار السفر اللي تقراه كل يوم وابدأ منين</span></span>
      <span class="ph-go">${icon('chevronLeft')}</span>
    </a>

    ${cont && contInfo ? `<a class="ph-row ph-cont" href="#/read/${cont.book}/${cont.ch}">
      <span class="ph-play">${icon('play')}</span>
      <span class="ph-txt"><b>كمّل من حيث وقفت</b><span>${esc(contInfo.name)} ${ar(cont.ch)}</span></span>
      <span class="ph-route" aria-hidden="true"><img src="assets/scenes/ic-route.webp" alt="" width="64" height="32"></span>
    </a>` : ''}
  `;

  // «تم» بتعلّم القراية فعلًا، والضغط تاني بيرجّعها — والاتنين بيحرّكوا شريط الآية والأرقام
  view.querySelectorAll('.ph-b[data-t]').forEach(btn => {
    btn.onclick = () => {
      const t = btn.dataset.t;
      const pt = day.portion[t];
      if (!pt) return;
      if (isRead(pt.book, pt.ch)) {
        unmarkRead(pt.book, pt.ch);
        restorePlanPos(t, pt.book, pt.ch);
        toast('اتشالت');
      } else {
        markRead(pt.book, pt.ch);
        advancePlanPastRead(t);
        toast('اتعلّمت');
      }
      try { haptic(); } catch (e) {}
      renderHome(view);
    };
  });

  view.querySelectorAll('.ph-b[data-nb]').forEach(btn => {
    btn.onclick = () => {
      const b = btn.dataset.nb, c = Number(btn.dataset.nc);
      if (isRead(b, c)) { unmarkRead(b, c); toast('اتشالت'); }
      else { markRead(b, c); toast('اتعلّمت'); }
      try { haptic(); } catch (e) {}
      renderHome(view);
    };
  });

  // زرار المظهر في الهيرو: بيدوّر بين الداكن والفاتح بنفس مسحة الإعدادات
  const themeBtn = view.querySelector('#ph-theme');
  if (themeBtn) themeBtn.onclick = () => {
    const next = (store.data.theme === 'light') ? 'dark' : 'light';
    try { haptic(6); } catch (e) {}
    themeWipe(() => { store.data.theme = next; applyPrefs(); persist(); renderHome(view); });
  };

  // آية اليوم: المحفوظ بيتعرض على طول، والمجموع بيتنزّل بعد الرسم وبيملا الشريط في مكانه

  if (!v) {
  new Promise(res => setTimeout(res, 900)).then(() => verseOfDay()).then(late => {
      if (!late || !late.t) return;
      const ref = view.querySelector('#ph-ref');
      const tx = view.querySelector('#ph-vtext');
      const st = view.querySelector('#ph-strip');
      if (ref) ref.textContent = refName(late.b, late.c, late.v);
      if (tx) tx.textContent = '«' + late.t + '»';
      if (st) st.setAttribute('href', '#/read/' + late.b + '/' + late.c);
    }).catch(() => {});
  }

  // أول مرة: نسأله يختار سفرين — واحد من العهد القديم وواحد من الجديد
  if (!store.data.onboarded && !store.data.nameSet) {
    const ask = () => {
      document.querySelectorAll('.ob-wrap').forEach(x => x.remove());
      const wrap = document.createElement('div');
      wrap.className = 'ob-wrap';
      // الخطوة الأولى بتتحفظ على طول: أي إعادة رسم للرئيسية كانت بترجّعه لأول خطوة
      // وتضيّع اختياره، فكان ممكن يفضل يدور في نفس الشاشة.
      // أول حاجة: الاسم وبس. اختيار الأسفار بقى خطوة تانية ينفع يتخطاها.
      let step = store.data.nameSet ? (store.data.onboardStep === 2 ? 2 : 1) : 0;
      const chosen = {};
      // الاسم بيتسمّع عليه قبل ما يتسجّل: خطوة تأكيد بس، مفيش أي حقل زيادة
      let typedName = '';
      let pendingName = '';
      if (step === 2) {
        const otBook = planFor('ot').book;
        chosen.otId = otBook;
        chosen.ot = bookInfo(otBook) ? bookInfo(otBook).name : '';
      }
      const draw = () => {
        if (step === 0) {
          // الاسم اتكتب؟ بنسمّع عليه وبنستنى «تمام» أو «غيّر الاسم»
          if (pendingName) {
            wrap.innerHTML = `<div class="ob-card ob-name ob-confirm">
              <b class="ob-q">اسمك ${esc(pendingName)}</b>
              <span class="ob-qs">دوس «أيوه» وده هيدخّلك على طول. مش محتاج تكتب حاجة تانية.</span>
              <button class="btn btn-gold" id="ob-yes">أيوه، كده صح</button>
              <button class="btn btn-ghost" id="ob-change">لأ، غيّر الاسم</button>
            </div>`;
            wrap.querySelector('#ob-yes').onclick = () => {
              store.data.name = pendingName;
              store.data.nameSet = true;
              store.data.onboarded = true;
              delete store.data.onboardStep;
              persist();
              wrap.remove();
              try { document.body.classList.remove('no-nav'); } catch (e) {}
              renderHome(view);
              maybeStartTour();
            };
            wrap.querySelector('#ob-change').onclick = () => {
              typedName = pendingName;
              pendingName = '';
              draw();
            };
            return;
          }
          wrap.innerHTML = `<div class="ob-card ob-name">
            <b class="ob-q">اسمك إيه؟</b>
            <span class="ob-qs">عشان نكلّمك باسمك في التطبيق</span>
            <input id="ob-name" class="ob-input" placeholder="اسمك" maxlength="24"
                   autocomplete="off" autocapitalize="words" enterkeyhint="done">
            <button class="btn btn-gold" id="ob-name-go">يلا بينا</button>
            <button class="btn btn-ghost" id="ob-skip">دخول من غير اسم</button>
          </div>`;
          const inp = wrap.querySelector('#ob-name');
          if (typedName) inp.value = typedName;
          const go = () => {
            const v = String(inp.value || '').trim();
            if (!v) { try { inp.focus(); } catch (e) {} return; }
            typedName = v;
            pendingName = v;
            draw();          // شاشة التأكيد
          };
          wrap.querySelector('#ob-name-go').onclick = go;
          wrap.querySelector('#ob-skip').onclick = () => {
            // «دخول من غير اسم» معناه من غير اسم فعلًا — كان بيسيب اسم المطوّر
            store.data.name = '';
            store.data.nameConfirmed = true;
            store.data.nameSet = true;
            store.data.onboarded = true;
            delete store.data.onboardStep;
            persist();
            wrap.remove();
            try { document.body.classList.remove('no-nav'); } catch (e) {}
            renderHome(view);
            maybeStartTour();
          };
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
          setTimeout(() => { try { inp.focus(); if (typedName) inp.select(); } catch (e) {} }, 150);
          return;
        }
        const t = step === 1 ? 1 : 2;
        const list = booksByTestament(t);
        wrap.innerHTML = `<div class="ob-card">
          <header class="ob-h">
            <b>${step === 1 ? 'تعال نختار سفرين نقراهم سوا' : 'وواحد من العهد الجديد'}</b>
            <button class="ob-x" aria-label="بعدين">${icon('close')}</button>
          </header>
          <p class="ob-sub">${step === 1 ? 'اختار سفر من العهد القديم نبدأ بيه' : `اختار سفر من العهد الجديد${chosen.ot ? ` — بدأنا بـ${esc(chosen.ot)}` : ''}`}</p>
          <div class="ob-grid">${list.map(b => `<button class="ob-book${chosen[t === 1 ? 'ot' : 'nt'] === b.name ? ' on' : ''}" data-b="${b.id}">${esc(b.name)}</button>`).join('')}</div>
        </div>`;
        wrap.querySelector('.ob-x').onclick = () => {
          store.data.onboarded = true;
          delete store.data.onboardStep;
          persist();
          wrap.remove();
          maybeStartTour();
        };
        wrap.querySelectorAll('.ob-book').forEach(btn => {
          btn.onclick = () => {
            const id = btn.dataset.b;
            const nm = bookInfo(id).name;
            haptic(8);
            if (step === 1) {
              chosen.ot = nm; chosen.otId = id; step = 2;
              setPlanPos('ot', id, 1);
              store.data.onboardStep = 2; persist();
              draw(); return;
            }
            setPlanPos('ot', chosen.otId, 1);
            setPlanPos('nt', id, 1);
            store.data.onboarded = true;
            delete store.data.onboardStep;
            persist();
            wrap.remove();
            toast('خطتك جاهزة: ' + chosen.ot + ' و' + nm);
            renderHome(view);
            maybeStartTour();
          };
        });
      };
      draw();
      document.body.appendChild(wrap);
    };
    ask();
  }

  // اسم المطوّر اللي كان بيتكتب افتراضيًا: بنسأله مرة واحدة بس، وبنحترم جوابه
  if (needsNameConfirm()) askNameOnce(view);

  // كارت الصلاة بيتحرك مع الساعة من غير ما الصفحة تتعاد
  if (view.querySelector('#pray-name')) window.__screenCleanup = watchHour(now => {
    const b = view.querySelector('#pray-name');
    if (b) b.textContent = 'صلاة ' + now.name;
    const t = view.querySelector('#pray-time');
    if (t) t.textContent = now.time;
    const a = view.querySelector('.ph-pray');
    if (a) a.setAttribute('href', '#/agpeya/' + now.id);
  });
}

/* «اسمك ستيفن؟» — سؤال مرة واحدة بس للي كان اسمه متسجّل بالافتراضي القديم.
   أيوه = يفضل زي ما هو، غيّر الاسم = يفتح الإعدادات، من غير اسم = يتشال خالص. */
function askNameOnce(view) {
  document.querySelectorAll('.ob-wrap.nc').forEach(x => x.remove());
  const wrap = document.createElement('div');
  wrap.className = 'ob-wrap nc';
  wrap.innerHTML = `<div class="ob-card ob-name">
    <b class="ob-q">اسمك ستيفن؟</b>
    <span class="ob-qs">بنناديك بيه في التطبيق، وبيظهر لو نشرت تأمل. لو مش اسمك، غيّره.</span>
    <button class="btn btn-gold" id="nc-yes">أيوه</button>
    <button class="btn btn-ghost" id="nc-change">غيّر الاسم</button>
    <button class="btn btn-ghost" id="nc-none">من غير اسم</button>
  </div>`;
  document.body.appendChild(wrap);
  const close = () => { wrap.remove(); try { document.body.classList.remove('no-nav'); } catch (e) {} };
  wrap.querySelector('#nc-yes').onclick = () => { confirmName('yes'); close(); renderHome(view); };
  wrap.querySelector('#nc-none').onclick = () => { confirmName('none'); close(); renderHome(view); };
  wrap.querySelector('#nc-change').onclick = () => {
    confirmName('change');
    close();
    location.hash = '#/settings';
  };
}
