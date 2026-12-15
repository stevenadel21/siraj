import { bookMark } from '../lib/bookmarks.js';
import { store, planFor, todayDone, streak, prayedPct, prayedToday, nextHour, HOURS, saveVerse, findSave, isPlanDay, planTime, enabledTestaments } from '../lib/state.js';
import { icon, markIcon, toast, haptic } from '../lib/ui.js';
import { ar, esc, greeting, dateLine } from '../lib/format.js';
import { verseOfDay } from '../lib/verse.js';
import { refName, bookInfo, nextBookId } from '../lib/bible.js';
import { shouldOffer, canPrompt, install, dismiss } from '../lib/install.js';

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

  view.innerHTML = `
    <header class="h-top">
      <button class="h-lamp" id="go-settings" aria-label="الإعدادات">${markIcon(true)}</button>
      <div class="h-greet">
        <div class="h-hi">${greeting()} يا <span class="nm">${esc(d.name)}</span></div>
        <div class="h-line">${dateLine()}${st > 0 ? ` · ${st === 1 ? 'قرأت يوم' : `قرأت ${ar(st)} أيام`} ورا بعض` : ''}</div>
      </div>
      <span class="h-spacer"></span>
    </header>

    <section class="hero">
      <div class="hero-mark">${bookMark(hero.book)}</div>
      <div class="hero-kicker">النهاردة معاك</div>
      <div class="hero-book">${esc(hero.info ? hero.info.name : '')}</div>
      <div class="hero-ch">الأصحاح ${ar(hero.ch)}</div>
      <div class="hero-meta">${ar(heroVerses)} آية · حوالي ${ar(minutesFor(heroVerses))} دقايق</div>
      <a class="hero-btn" href="#/read/${hero.book}/${hero.ch}">${icon('play')} ${done.both ? 'اقرا تاني' : 'اقرأ دلوقتي'}</a>
      <div class="hero-when">${icon('clock')} ${whenLine}</div>
    </section>

    ${installRow()}

    <div class="sec-head"><span>بعد كده</span><a href="#/plan">خطتك</a></div>
    ${other ? `<a class="next-row" href="#/read/${other.book}/${other.ch}">
      <span class="nr-mark">${bookMark(other.book)}</span>
      <span class="nr-sp"><b>${esc(other.info ? other.info.name : '')} ${ar(other.ch)}</b>
        <span>بعد ${esc(hero.info ? hero.info.name : '')} ${ar(hero.ch)}</span></span>
      ${icon('chevronLeft')}
    </a>` : ''}
    <a class="next-row" href="#/read/${tomorrowBook}/${tomorrowCh}">
      <span class="nr-mark">${bookMark(tomorrowBook)}</span>
      <span class="nr-sp"><b>${esc(tomorrowInfo ? tomorrowInfo.name : '')} ${ar(tomorrowCh)}</b><span>بكرة</span></span>
      ${icon('chevronLeft')}
    </a>

    <a class="vquote" href="#/read/${v.b}/${v.c}">
      <p>«${esc(v.t)}»</p>
      <span class="vref">${esc(refName(v.b, v.c, v.v))}</span>
    </a>

    <div class="agp-row">
      <span class="ar-ring">${icon('agpeya')}</span>
      <span class="ar-sp"><b>الأجبية${next ? ` · صلاة ${next.name}` : ''}</b><span>${next ? next.time : ''}</span></span>
      <a class="ar-btn" href="#/agpeya${next ? `/${next.id}` : ''}">صلّي</a>
    </div>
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
