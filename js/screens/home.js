import { watchHour } from '../lib/clock.js?v=259';
import { maybeStartTour } from '../lib/tour.js?v=259';
import { store, planFor, todayDone, streak, prayedPct, prayedToday, nextHour, currentHour, HOURS, saveVerse, findSave, isPlanDay, planTime, enabledTestaments, isRead, markRead, unmarkRead, advancePlanPastRead, restorePlanPos, persist, setPlanPos, chaptersRead } from '../lib/state.js?v=259';
import { openBulk } from '../lib/bulk.js?v=259';
import { icon, markIcon, toast, haptic, crossFigure } from '../lib/ui.js?v=259';
import { ar, esc, greeting, dateLine, dayKey, ya, personName } from '../lib/format.js?v=259';
import { dailyLine, homeNameSlot } from '../lib/voice.js?v=259';
import { verseOfDay, storedVerse } from '../lib/verse.js?v=259';
import { refName, bookInfo, nextBookId, booksByTestament } from '../lib/bible.js?v=259';
import { shouldOffer, canPrompt, install, dismiss } from '../lib/install.js?v=259';
import { shareVerseCard } from '../lib/card.js?v=259';
import { homeNotifyRow, wireHomeNotify } from '../lib/notify-ask.js?v=259';

function agpMins(h) {
  const [hh, mm] = String(h.time || '0:0').replace(/[^0-9:]/g, '').split(':').map(Number);
  const now = new Date();
  let mins = hh * 60 + mm - (now.getHours() * 60 + now.getMinutes());
  if (mins < 0) mins += 24 * 60;
  return mins;
}

function minutesFor(verses) {
  return Math.max(2, Math.round((Number(verses) || 0) / 8));
}

function installRow() {
  if (!shouldOffer()) return '';
  const ready = canPrompt();
  return `<section class="inst-row" id="instcard" title="${ready ? 'هيفتح لوحده، والإشعارات هتيجي باسمه مش باسم كروم' : 'من قائمة كروم: «تثبيت التطبيق»'}">
    <span class="ir-t"><b>ثبّت SIRAJ على شاشتك</b></span>
    <button class="ir-btn" id="inst-go">ثبّت</button>
    <button class="ir-x" id="inst-x" aria-label="إخفاء">${icon('close')}</button>
  </section>`;
}

export async function renderHome(view) {
  const d = store.data;
  const myName = (d.name || '').trim();
  const nameSlot = myName ? homeNameSlot() : '';
  const done = todayDone();
  // آية اليوم: المحفوظ بيتعرض على طول، والمجموع (٢٢٣ كيلو) بيتنزّل بعد الرسم
  const v = storedVerse() || null;
  const next = nextHour();
  const prayed = prayedToday();
  const st = streak();
  const en = enabledTestaments();
  const rest = !isPlanDay();
  const ptime = planTime();
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const planMin = ptime.hour * 60;
  const passed = nowMin >= planMin;

  // البطل: أول عهد لسه مخلصش
  let heroT = en.find(t => !(t === 'ot' ? done.ot : done.nt)) || en[0];
  const hero = planFor(heroT);
  const otherT = en.find(t => t !== heroT);
  const other = otherT ? planFor(otherT) : null;
  const heroVerses = hero.info ? hero.info.counts[hero.ch - 1] : 0;

  const tomorrowBook = hero.info && hero.ch >= hero.info.chapters ? nextBookId(hero.book) : hero.book;
  const tomorrowCh = hero.info && hero.ch >= hero.info.chapters ? 1 : hero.ch + 1;
  const tomorrowInfo = bookInfo(tomorrowBook);

  const remain = planMin - nowMin;
  const whenLine = rest
    ? 'النهاردة يوم راحة في خطتك'
    : passed
      ? `معادك كان ${ptime.time} · لسه مستنيك`
      : `معادك ${ptime.time} · لسه فاضل ${ar(Math.max(1, remain))} دقيقة`;

  const hourNow = new Date().getHours();
  const themed = (store.data && store.data.theme) || document.documentElement.dataset.theme;
  const scene = themed ? (themed === 'light' ? 'morning' : 'night') : (hourNow >= 4 && hourNow < 12 ? 'morning' : 'night');
  // ورد النهاردة: إصحاح من العهد القديم وإصحاح من الجديد، بيتثبت أول ما اليوم يبدأ
  // فمش بيتغير لو المؤشر اتحرك بعد ما اتعلّم.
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
  const allDone = order.length > 0 && marked.length === order.length;

  const rows = order.map(t => {
    const pt = day.portion[t];
    const info = bookInfo(pt.book);
    if (!info) return '';
    const ok = isRead(pt.book, pt.ch);
    const n = (info.counts && info.counts[pt.ch - 1]) || 0;
    return `<div class="td-row${ok ? ' done' : ''}">
      <span class="td-open">
        <b>${esc(info.name)} ${ar(pt.ch)}</b>
        <span>${t === 'ot' ? 'العهد القديم' : 'العهد الجديد'}${n ? ` · ${ar(n)} آية` : ''}</span>
      </span>
      <span class="td-acts">
        <a class="td-read" href="#/read/${pt.book}/${pt.ch}">اقرأ</a>
        ${ok
          ? `<button class="td-undo" data-u="${t}" aria-label="تراجع عن تم">${icon('undo')} تراجع</button>`
          : `<button class="td-mark" data-t="${t}">تم</button>`}
      </span>
    </div>`;
  }).join('');

  const pray = currentHour();
  const prayCard = `<a class="td-pray" href="#/agpeya/${pray.id}">
      <span class="td-pbody">
        <b id="pray-name">صلاة ${pray.name}</b>
        <span class="td-pk" id="pray-time">${pray.time}</span>
      </span>
      <span class="td-pgo">اقرأ</span>
    </a>`;

  /* أرقام حقيقية للتقدم: إصحاحات مقروءة من إجمالي إصحاحات كل عهد */
  const readKeys = Object.keys((store.data && store.data.read) || {});
  const otList = booksByTestament(1), ntList = booksByTestament(2);
  const totalOf = (list) => list.reduce((n, b) => n + (b.chapters || 0), 0);
  const readIn = (list) => {
    const ids = new Set(list.map(b => b.id));
    return readKeys.filter(k => ids.has(String(k).split('.')[0])).length;
  };
  const otTotal = totalOf(otList), ntTotal = totalOf(ntList);
  const otRead = readIn(otList), ntRead = readIn(ntList);
  const allRead = otRead + ntRead, allTotal = otTotal + ntTotal;
  const pct = allTotal ? Math.round((allRead / allTotal) * 100) : 0;
  const ring = (p, size, w) => {
    const r = (size - w) / 2, c = 2 * Math.PI * r;
    const dash = (Math.max(0, Math.min(100, p)) / 100) * c;
    return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(243,215,158,.16)" stroke-width="${w}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#goldgrad)" stroke-width="${w}"
        stroke-linecap="round" stroke-dasharray="${dash} ${c - dash}"
        transform="rotate(-90 ${size / 2} ${size / 2})"/>
    </svg>`;
  };
  const goldDefs = `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
      <linearGradient id="goldgrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#F7E3B8"/><stop offset="55%" stop-color="#E0B36A"/><stop offset="100%" stop-color="#B8802F"/>
      </linearGradient></defs></svg>`;
/* غصن الغار حوالين دايرة التقدم — SVG مرسوم، مش حرف */
  const laurel = (side) => `<svg class="h3-laurel ${side}" viewBox="0 0 40 90" width="34" height="76" aria-hidden="true">
    <g fill="none" stroke="url(#goldgrad)" stroke-width="1.6" stroke-linecap="round">
      <path d="M20 86 C20 60 20 34 20 8"/>
      <path d="M20 70 C12 66 7 60 5 52"/><path d="M20 58 C28 54 33 48 35 40"/>
      <path d="M20 46 C12 42 7 36 5 28"/><path d="M20 34 C28 30 33 24 35 16"/>
    </g>
    <g fill="url(#goldgrad)" opacity=".9">
      <ellipse cx="6" cy="50" rx="4.4" ry="2.4" transform="rotate(-35 6 50)"/>
      <ellipse cx="34" cy="38" rx="4.4" ry="2.4" transform="rotate(35 34 38)"/>
      <ellipse cx="6" cy="26" rx="4" ry="2.2" transform="rotate(-35 6 26)"/>
      <ellipse cx="34" cy="14" rx="4" ry="2.2" transform="rotate(35 34 14)"/>
    </g>
  </svg>`;

  const covenant = (key, title, books, read, total, art) => {
    const list = key === 'ot' ? otList : ntList;
    const p = list.find(b => !isRead(b, 1)) || list[0];
    return `<a class="h3-card" href="#/read/${p.book}/${p.ch}">
      <span class="h3-art" style="background-image:url(assets/scenes/${art}.webp)"></span>
      <span class="h3-shade" aria-hidden="true"></span>
      <b class="h3-ct">${title}</b>
      <span class="h3-cs">${ar(books)} سفر · ${ar(total)} إصحاح</span>
      <span class="h3-ring">
        ${ring(total ? (read / total) * 100 : 0, 96, 9)}
        <span class="h3-rn"><b>${ar(read)}</b><i>من ${ar(total)}</i></span>
      </span>
      <span class="h3-go">${icon('book')} متابعة القراءة</span>
    </a>`;
  };


  view.innerHTML = `
    ${goldDefs}
    <section class="h3-hero">
      <a class="h3-round h3-bell" href="#/notify" aria-label="الإشعارات">${icon('bell')}<i class="h2-dot"></i></a>
      <button class="h3-round h3-set" id="go-settings" aria-label="الإعدادات">${icon('settings')}</button>
      <img class="h3-wm" src="assets/scenes/wordmark.webp" alt="سراج" width="163" height="101">
      ${v ? `<div class="h3-verse" id="h3-verse">
        <p>«${esc(v.t)}»</p>
        <span>${esc(refName(v.b, v.c, v.v))}</span>
      </div>` : `<div class="h3-verse h3-vpend" id="h3-verse"><p>بنجيب آية النهارده…</p></div>`}
      <div class="h3-rule" aria-hidden="true"><i></i><span>✝</span><i></i></div>
    </section>

    <section class="h3-cards">
      ${covenant('ot', 'العهد القديم', otList.length, otRead, otTotal, 'card-ot')}
      ${covenant('nt', 'العهد الجديد', ntList.length, ntRead, ntTotal, 'card-nt')}
    </section>

    <section class="h3-total" style="margin-bottom:0">
      <div class="h3-tt">إجمالي التقدم</div>
      <div class="h3-trow">
        <span class="h3-tring">
          ${ring(pct, 108, 10)}
          <span class="h3-tn"><b>${ar(pct)}٪</b></span>
        </span>
      </div>
      <p class="h3-note">${allRead ? `${ar(allRead)} إصحاح قريتهم من ${ar(allTotal)}` : 'لسه ما بدأتش — ابدأ من إصحاح واحد النهارده'}</p>
      <p class="h3-heart">${icon('check')} استمر في قراءة كلمة الله</p>
    </section>

    <div class="h3-navpad" aria-hidden="true"></div>
    ${homeNotifyRow()}

    ${(() => {
      const r = chaptersRead();
      const pct = r.nt / 260;
      const pc = Math.round(pct * 100);
      return `<a class="ntx" href="#/progress" aria-label="تقدمك في العهد الجديد">
        <figure>${crossFigure(pct, 46)}</figure>
        <div class="tx">
          <b>العهد الجديد · ${ar(pc)}‏٪</b>
          <span>${ar(r.nt)} من ${ar(260)} إصحاح — الصليب بيتعبأ مع كل إصحاح</span>
          <div class="track"><i style="width:${(pct * 100).toFixed(1)}%"></i></div>
        </div>
        ${icon('chevronLeft')}
      </a>`;
    })()}

    <h2 class="td-h">${nameSlot === 'prayer' ? esc(dailyLine('prayerCard', myName)) : 'صلاتك دلوقتي'}</h2>
    ${prayCard}

    <h2 class="td-h">قرايتك النهاردة</h2>
    <section class="td-ward">
      ${allDone ? `<div class="td-finish">خلصت قرايتك النهاردة ✓</div>` : ''}
      ${rows}
    </section>

    <div class="td-tools">
      ${d.last && d.last.book && bookInfo(d.last.book)
        ? `<a class="td-cont" href="#/read/${d.last.book}/${d.last.ch}">
             <span class="td-cont-ic">${icon('play')}</span>
             <span class="td-cont-t"><b>كمّل من حيث وقفت</b><span>${esc(bookInfo(d.last.book).name)} ${ar(d.last.ch)}${d.last.v ? ` · آية ${ar(d.last.v)}` : ''}</span></span>
           </a>`
        : ''}
      <div class="td-mini">
        <button class="td-mbtn" id="open-plan-change">${icon('calendar')} غيّر خطتك</button>
        <button class="td-mbtn" id="open-mark-past">${icon('check')} علّم اللي قريته</button>
      </div>
    </div>

    <div class="h2-verse" id="verse-slot">
      ${nameSlot === 'verse' ? `<p class="h2-vhello">${esc(dailyLine('verseCard', myName))}</p>` : ''}
      ${v ? `<a class="h2-vbody" href="#/read/${v.b}/${v.c}">
        <p>«${esc(v.t)}»</p>
        <span class="h2-vref">${esc(refName(v.b, v.c, v.v))}</span>
      </a>
      <button class="h2-card-btn" id="verse-card" type="button">${icon('share')} اعملها كارت</button>`
      : `<div class="h2-vbody h2-vpend" aria-busy="true"><p>بنجيب آية النهارده…</p></div>`}
    </div>

    ${installRow()}
  `;

  view.querySelector('#go-settings').onclick = () => { location.hash = '#/settings'; };
  wireHomeNotify(view, () => renderHome(view));

  view.querySelectorAll('.td-mark').forEach(btn => {
    btn.onclick = () => {
      const t = btn.dataset.t;
      const pt = day.portion[t];
      if (!pt) return;
      markRead(pt.book, pt.ch);
      advancePlanPastRead(t);
      try { haptic(); } catch (e) {}
      renderHome(view);
    };
  });

  // تراجع عن «تم» لو اتداس بالغلط
  view.querySelectorAll('.td-undo').forEach(btn => {
    btn.onclick = () => {
      const pt = day.portion[btn.dataset.u];
      if (!pt) return;
      unmarkRead(pt.book, pt.ch);
      restorePlanPos(btn.dataset.u, pt.book, pt.ch);
      try { haptic(); } catch (e) {}
      toast('رجعناها — مش متعلمة خلاص');
      renderHome(view);
    };
  });

  const markPast = view.querySelector('#open-mark-past');
  if (markPast) markPast.onclick = () => openBulk({ onDone: () => renderHome(view) });

  const openPicker = (mode) => {
    document.querySelectorAll('.tp-wrap').forEach(x => x.remove());
    const wrap = document.createElement('div');
    wrap.className = 'tp-wrap';
    let test = (d.last && bookInfo(d.last.book) ? bookInfo(d.last.book).testament : 1);
    let sel = (d.last && d.last.book) || (test === 1 ? 'GEN' : 'MAT');
    const draw = () => {
      const books = booksByTestament(test);
      const info = bookInfo(sel);
      wrap.innerHTML = `<div class="tp-card">
        <header class="tp-h"><b>${mode === 'plan' ? 'غيّر خطتك' : 'علّم اللي قريته'}</b>
          <button class="tp-x" aria-label="قفل">${icon('close')}</button></header>
        <div class="tp-tabs">
          <button data-t="1" class="${test === 1 ? 'on' : ''}">العهد القديم</button>
          <button data-t="2" class="${test === 2 ? 'on' : ''}">العهد الجديد</button>
        </div>
        <div class="tp-body">
          <div class="tp-books">${books.map(b2 => `<button class="tp-book${b2.id === sel ? ' on' : ''}" data-b="${b2.id}">${esc(b2.name)}</button>`).join('')}</div>
          <div class="tp-sel"><b>${esc(info.name)}</b><span>${info.chapters} إصحاح</span></div>
          <div class="tp-grid">${Array.from({ length: info.chapters }, (_, i) => i + 1).map(n => `<button class="tp-ch" data-c="${n}">${n}</button>`).join('')}</div>
        </div>
      </div>`;
      wrap.querySelector('.tp-x').onclick = () => wrap.remove();
      wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
      wrap.querySelectorAll('.tp-tabs button').forEach(b => {
        b.onclick = () => {
          test = Number(b.dataset.t);
          const list = booksByTestament(test);
          if (!list.some(x => x.id === sel)) sel = list[0].id;
          draw();
        };
      });
      wrap.querySelectorAll('.tp-book').forEach(b => { b.onclick = () => { sel = b.dataset.b; draw(); }; });
      wrap.querySelectorAll('.tp-ch').forEach(b => {
        b.onclick = async () => {
          const n = Number(b.dataset.c);
          const t = test === 1 ? 'ot' : 'nt';
          if (mode === 'plan') {
            setPlanPos(t, sel, n);
            toast('خطتك بقت ' + bookInfo(sel).name + ' ' + n);
          } else {
            let count = 0;
            for (let i = 1; i <= n; i++) { if (!isRead(sel, i)) { markRead(sel, i); count++; } }
            d.pos[t] = { book: sel, ch: n < bookInfo(sel).chapters ? n + 1 : n };
            persist();
            toast('اتعلّم ' + count + ' إصحاح — والخطة بقت ' + bookInfo(sel).name + ' ' + d.pos[t].ch);
          }
          try { haptic(12); } catch (e) {}
          wrap.remove();
          renderHome(view);
        };
      });
    };
    draw();
    document.body.appendChild(wrap);
  };
  const wireVerseCard = (verse) => {
    const vc = view.querySelector('#verse-card');
    if (!vc || !verse) return;
    vc.onclick = async () => {
      const ref = refName(verse.b, verse.c, verse.v);
      toast('بنجهّز الكارت…');
      try {
        const res = await shareVerseCard(verse.t, ref, 'square');
        if (res === 'shared') toast('تمام');
        else if (res === 'saved') toast('اتحفظ في الصور');
        else if (res === 'downloaded') toast('اتنزّل في الصور');
        else if (res === 'failed') toast('مش قادر أحفظ الكارت هنا');
      } catch (e) { toast('مش قادر أعمل الكارت'); }
    };
  };
  wireVerseCard(v);
  // المجموع بيتنزّل بعد ما الشاشة تكون ظاهرة، والكارت بيتملى لوحده لما يوصل
  if (!v) {
    // بنستنى شوية قبل ما نطلب المجموع، علشان لو دخل يقرأ على طول الإصحاح يبقى له الأولوية
    new Promise((res) => setTimeout(res, 1200)).then(() => verseOfDay()).then((late) => {
      if (!late || !late.t) return;
      // الرئيسية الجديدة: بنملا الهيرو في مكانه بدل ما نستنى حاجة مش موجودة
      const hero = view.querySelector('#h3-verse');
      if (hero) {
        hero.classList.remove('h3-vpend');
        hero.innerHTML = `<p>«${esc(late.t)}»</p><span>${esc(refName(late.b, late.c, late.v))}</span>`;
      }
      const slot = view.querySelector('#verse-slot');
      if (!slot) return;
      const hello = slot.querySelector('.h2-vhello');
      slot.innerHTML = (hello ? hello.outerHTML : '')
        + `<a class="h2-vbody" href="#/read/${late.b}/${late.c}">
             <p>«${esc(late.t)}»</p>
             <span class="h2-vref">${esc(refName(late.b, late.c, late.v))}</span>
           </a>
           <button class="h2-card-btn" id="verse-card" type="button">${icon('share')} اعملها كارت</button>`;
      wireVerseCard(late);
    }).catch(() => {});
  }
  const vc = view.querySelector('#verse-card');
  if (vc) vc.onclick = async () => {
    const ref = refName(v.b, v.c, v.v);
    toast('بنجهّز الكارت…');
    try {
      const res = await shareVerseCard(v.t, ref, 'square');
      if (res === 'shared') toast('تمام');
      else if (res === 'saved') toast('اتحفظ في الصور');
      else if (res === 'downloaded') toast('اتنزّل في الصور');
      else if (res === 'failed') toast('مش قادر أحفظ الكارت هنا');
    } catch (e) { toast('مش قادر أعمل الكارت'); }
  };

  // أول مرة: نسأله يختار سفرين — واحد من العهد القديم وواحد من الجديد
  if (!store.data.onboarded) {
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
              <b class="ob-q">أهلاً يا ${esc(pendingName)}</b>
              <span class="ob-qs">كده صح؟</span>
              <button class="btn btn-gold" id="ob-yes">تمام</button>
              <button class="btn btn-ghost" id="ob-change">غيّر الاسم</button>
            </div>`;
            wrap.querySelector('#ob-yes').onclick = () => {
              store.data.name = pendingName;
              store.data.nameSet = true;
              store.data.onboardStep = 1;
              persist();
              step = 1;
              draw();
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

  const bPlan = view.querySelector('#open-plan-change');
  if (bPlan) bPlan.onclick = () => openPicker('plan');
  const bMark = view.querySelector('#open-mark-past');
  if (bMark) bMark.onclick = () => openPicker('mark');

  const instGo = view.querySelector('#inst-go');
  if (instGo) instGo.onclick = async () => {
    const res = await install();
    if (res === 'accepted') toast('اتثبت — افتحه من الشاشة');
    else if (res === 'installed') toast('التطبيق مثبّت خلاص');
    else if (res === 'unavailable') toast('من قائمة كروم: «تثبيت التطبيق»');
  };
  const instX = view.querySelector('#inst-x');
  if (instX) instX.onclick = () => { dismiss(); const c = view.querySelector('#instcard'); if (c) c.remove(); };

  // كارت الصلاة بيتحرك مع الساعة من غير ما الصفحة تتعاد
  if (view.querySelector('#pray-name')) window.__screenCleanup = watchHour(now => {
    const b = view.querySelector('#pray-name');
    if (b) b.textContent = 'صلاة ' + now.name;
    const t = view.querySelector('#pray-time');
    if (t) t.textContent = now.time;
    const a = view.querySelector('.td-pray');
    if (a) a.setAttribute('href', '#/agpeya/' + now.id);
  });
}
