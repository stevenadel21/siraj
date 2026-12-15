import { bookMark } from '../lib/bookmarks.js';
import { store, planFor, todayDone, streak, prayedPct, prayedToday, nextHour, HOURS, saveVerse, findSave, isPlanDay, planTime, enabledTestaments } from '../lib/state.js';
import { icon, markIcon, toast, haptic } from '../lib/ui.js';
import { ar, esc, greeting, dateLine } from '../lib/format.js';
import { verseOfDay } from '../lib/verse.js';
import { refName, bookInfo, nextBookId } from '../lib/bible.js';
import { shouldOffer, canPrompt, install, dismiss } from '../lib/install.js';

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
  return `<section class="inst-row" id="instcard">
    <span class="ir-ic">${markIcon(true)}</span>
    <span class="ir-t"><b>ثبّت SIRAJ على شاشتك</b>
      <span>${ready ? 'هيفتح لوحده، والإشعارات هتيجي باسمه مش باسم كروم' : 'من قائمة كروم: «تثبيت التطبيق»'}</span></span>
    ${ready ? `<button class="ir-btn" id="inst-go">ثبّت</button>` : `<button class="ir-x" id="inst-x" aria-label="إخفاء">${icon('close')}</button>`}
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
  const ring = (ok) => ok ? `<span class="h2-ring on">${icon('check')}</span>` : `<span class="h2-ring"></span>`;
  const card = (t) => {
    const pp = planFor(t);
    if (!pp || !pp.info) return '';
    const ok = t === 'ot' ? done.ot : done.nt;
    const n = pp.info.counts[pp.ch - 1] || 0;
    return `<a class="h2-card" href="#/read/${pp.book}/${pp.ch}">
      <span class="h2-ic">${bookMark(pp.book)}</span>
      <b class="h2-bk">${esc(pp.info.name)}</b>
      <span class="h2-ref">الأصحاح: ${ar(pp.ch)}</span>
      ${ring(ok)}
      <span class="h2-cnt">${ar(n)} آية</span>
    </a>`;
  };

  view.innerHTML = `
    <div class="h2-scene h2-${scene}" aria-hidden="true"><i class="sc-top"></i><i class="sc-bot"></i></div>
    <header class="h2-top">
      <button class="h2-round" id="go-settings" aria-label="الإعدادات">${icon('settings')}</button>
      <div class="h2-title">
        <h1>الصلاة</h1>
        <p>القوة في الإيمان</p>
      </div>
      <a class="h2-round" href="#/notify" aria-label="الإشعارات">${icon('bell')}</a>
    </header>

    <div class="h2-cards">
      ${card('ot')}
      ${card('nt')}
    </div>

    <a class="h2-cta" href="#/read/${hero.book}/${hero.ch}">${icon('play')} ابدأ القراءة</a>
    <div class="h2-when">${icon('clock')} ${whenLine}</div>

    <a class="h2-verse" href="#/read/${v.b}/${v.c}">
      <span class="h2-share">${icon('share')}</span>
      <p>«${esc(v.t)}»</p>
      <span class="h2-vref">${esc(refName(v.b, v.c, v.v))}</span>
    </a>

    ${installRow()}

    <a class="h2-agp" href="#/agpeya${next ? `/${next.id}` : ''}">
      <span class="h2-aring">${next ? ar(agpMins(next)) : ''}</span>
      <span class="h2-at"><b>الأجبية${next ? ` · صلاة ${next.name}` : ''}</b></span>
      <span class="h2-atime">${icon('clock')} ${next ? next.time : ''}</span>
    </a>
  `;

  view.querySelector('#go-settings').onclick = () => { location.hash = '#/settings'; };

  const instGo = view.querySelector('#inst-go');
  if (instGo) instGo.onclick = async () => {
    const res = await install();
    if (res === 'accepted') toast('اتثبت — افتحه من الشاشة');
    else if (res === 'installed') toast('التطبيق مثبّت خلاص');
    else renderHome(view);
  };
  const instX = view.querySelector('#inst-x');
  if (instX) instX.onclick = () => { dismiss(); const c = view.querySelector('#instcard'); if (c) c.remove(); };
}
