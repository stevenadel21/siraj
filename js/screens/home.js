import { store, planFor, todayDone, streak, prayedPct, prayedToday, nextHour, currentHour, HOURS, saveVerse, findSave, isPlanDay, planTime, enabledTestaments, isRead, markRead, unmarkRead, advancePlanPastRead, restorePlanPos, persist } from '../lib/state.js?v=72';
import { icon, markIcon, toast, haptic } from '../lib/ui.js?v=72';
import { ar, esc, greeting, dateLine, dayKey } from '../lib/format.js?v=72';
import { verseOfDay } from '../lib/verse.js?v=72';
import { refName, bookInfo, nextBookId } from '../lib/bible.js?v=72';
import { shouldOffer, canPrompt, install, dismiss } from '../lib/install.js?v=72';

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
  const done = todayDone();
  const v = await verseOfDay();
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
        <b>صلاة ${pray.name}</b>
        <span class="td-pk">${pray.time}</span>
      </span>
      <span class="td-pgo">اقرأ</span>
    </a>`;

  view.innerHTML = `
    <div class="h2-scene h2-${scene}" aria-hidden="true"><i class="sc-top"></i><i class="sc-bot"></i></div>
    <header class="h2-top">
      <a class="h2-round" href="#/notify" aria-label="الإشعارات">${icon('bell')}<i class="h2-dot"></i></a>
      <div class="h2-title">
        <h1>الصلاة</h1>
        <p>القوة في الإيمان</p>
      </div>
      <button class="h2-round" id="go-settings" aria-label="الإعدادات">${icon('settings')}</button>
    </header>

    <h2 class="td-h">صلاتك دلوقتي</h2>
    ${prayCard}

    <h2 class="td-h">قرايتك النهاردة</h2>
    <section class="td-ward">
      ${allDone
        ? `<div class="td-finish">خلصت قرايتك النهاردة ✓</div>`
        : rows}
    </section>

    <a class="h2-verse" href="#/read/${v.b}/${v.c}">
      <span class="h2-share">${icon('share')}</span>
      <p>«${esc(v.t)}»</p>
      <span class="h2-vref">${esc(refName(v.b, v.c, v.v))}</span>
    </a>

    ${installRow()}
  `;

  view.querySelector('#go-settings').onclick = () => { location.hash = '#/settings'; };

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

  const instGo = view.querySelector('#inst-go');
  if (instGo) instGo.onclick = async () => {
    const res = await install();
    if (res === 'accepted') toast('اتثبت — افتحه من الشاشة');
    else if (res === 'installed') toast('التطبيق مثبّت خلاص');
    else if (res === 'unavailable') toast('من قائمة كروم: «تثبيت التطبيق»');
  };
  const instX = view.querySelector('#inst-x');
  if (instX) instX.onclick = () => { dismiss(); const c = view.querySelector('#instcard'); if (c) c.remove(); };
}
