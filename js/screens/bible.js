import { emblem } from '../lib/emblems.js?v=367';
import { icon, toast, haptic } from '../lib/ui.js?v=367';
import { ar, esc } from '../lib/format.js?v=367';
import { booksByTestament, bookInfo } from '../lib/bible.js?v=367';
import { store, isRead, markRead, unmarkRead, advancePlan, markWholeBook, clearWholeBook, markChapters, unmarkChapters } from '../lib/state.js?v=367';
import { lukaFor } from '../lib/luka.js?v=367';
import { openBulk } from '../lib/bulk.js?v=367';

/* أيقونات التبديل: منارة للعهد القديم وصليب للعهد الجديد، زي شاشته */
const MENORAH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21v-7"/><path d="M7.4 20.6h9.2"/><path d="M7.6 14V9.6M12 14V7.6M16.4 14V9.6"/><path d="M5.8 9.6a1.8 1.8 0 0 1 3.6 0M10.2 7.6a1.8 1.8 0 0 1 3.6 0M14.6 9.6a1.8 1.8 0 0 1 3.6 0"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 3.4v17.2M6.4 8.6h11.2"/></svg>';

/* عدّ الإصحاحات بصيغة شاشته: (4 إصحاحات) */
function chapterWord(n) {
  if (n === 1) return 'إصحاح واحد';
  if (n === 2) return 'إصحاحان';
  if (n >= 3 && n <= 10) return `${ar(n)} إصحاحات`;
  return `${ar(n)} إصحاحًا`;
}

export async function renderBible(view) {
  const ot = booksByTestament(1), nt = booksByTestament(2);
  let tab = sessionStorage.getItem('siraj.tab') || 'nt';
  const draw = () => {
    const list = tab === 'ot' ? ot : nt;
    view.innerHTML = `
      <div class="ix-hero">
        <a class="hero-btn hero-home" href="#/" aria-label="الرئيسية">${icon('home')}</a>
        <a class="hero-search" href="#/search">${icon('search')}<span>بحث في الكتاب المقدس</span></a>
        <div class="hero-txt">
          <h1>الإنجيل</h1>
          <p>كل العهد · في كتاب واحد</p>
        </div>
      </div>
      <div class="ix-toggle">
        <button data-t="nt" class="${tab === 'nt' ? 'on' : ''}">${CROSS}<span>العهد الجديد</span></button>
        <button data-t="ot" class="${tab === 'ot' ? 'on' : ''}">${MENORAH}<span>العهد القديم</span></button>
      </div>
      <div class="ix-list">
        ${list.map(b => {
          const readCount = b.counts ? countRead(b) : 0;
          return `<a class="ix-row" href="#/bible/${b.id}">
            <span class="ix-art"><span class="ix-medal">${emblem(b.id)}</span><img class="ix-art-img" loading="lazy" decoding="async" alt="" src="assets/scenes/books-art/${b.id}.webp" onerror="this.remove()"></span>
            <span class="ix-txt">
              <span class="ix-name">${esc(b.name)}</span>
              <span class="ix-sub">(${chapterWord(b.chapters)})${readCount ? ` · قريت ${readCount}` : ''}</span>
            </span>
            <span class="ix-chev">${icon('chevronLeft')}</span>
          </a>`;
        }).join('')}
      </div>`;
    view.querySelectorAll('.ix-toggle button').forEach(btn => {
      btn.onclick = () => { tab = btn.dataset.t; sessionStorage.setItem('siraj.tab', tab); draw(); };
    });
  };
  draw();
}

function countRead(b) {
  let n = 0;
  for (let c = 1; c <= b.chapters; c++) if (isRead(b.id, c)) n++;
  return n;
}

export async function renderChapters(view, bookId) {
  const b = bookInfo(bookId);
  if (!b) { view.innerHTML = `<div class="pagehead"><h1>السفر مش موجود</h1></div>`; return; }
  const lk = await lukaFor(bookId, 1, b.name);
  let marking = false;

  const draw = () => {
    const readCount = countRead(b);
    view.innerHTML = `
      <header class="appbar" style="padding-bottom:0">
        <a class="iconbtn" href="#/bible" aria-label="رجوع">${icon('chevronRight')}</a>
        <div class="greet"><div class="hi" style="font-size:20px">${esc(b.name)}</div>
          <div class="sub">${ar(readCount)} من ${ar(b.chapters)} إصحاح معلّم</div></div>
        <button class="fschip ${marking ? 'on' : ''}" id="markmode">${marking ? 'تم' : 'علّم'}</button>
      </header>
      ${lk.playlist ? `<a class="luka-row" href="${esc(lk.playlist.url)}" target="_blank" rel="noopener">
        <span class="lk-ic">${icon('play')}</span>
        <span class="sp">${esc(lk.playlist.title || `سلسلة ${b.name}`)}<span class="tiny muted">${lk.playlist.count ? `${ar(lk.playlist.count)} فيديو · ` : ''}${esc(lk.channelName)}</span></span>
        ${icon('chevronLeft')}
      </a>` : ''}
      ${lk.note ? `<p class="small muted" style="margin:10px 2px 0">${esc(lk.note)}</p>` : ''}
      ${lk.more.length ? `<div class="luka-more">${lk.more.map(m => `<a class="luka-row" href="${esc(m.url)}" target="_blank" rel="noopener">
        <span class="lk-ic">${icon('play')}</span>
        <span class="sp">${esc(m.title)}<span class="tiny muted">${m.count ? `${ar(m.count)} فيديو` : esc(lk.channelName)}</span></span>
        ${icon('chevronLeft')}
      </a>`).join('')}</div>` : ''}
      <section class="bulk-card" style="margin-top:12px;padding:14px">
        <div class="row">
          <button class="gold" id="bookdone">${readCount === b.chapters ? 'شيل تعليم السفر' : `${icon('check')} علّم السفر كله`}</button>
          <button id="rangemark">${icon('check')} لحد إصحاح…</button>
        </div>
      </section>
      ${marking ? `<p class="small center" style="color:var(--gold);margin:14px 0 0">دوس على الإصحاح اللي خلصته — بيتحفظ على طول</p>` : ''}
      <div class="chgrid" style="margin-top:${marking ? '12px' : '18px'}">
        ${Array.from({ length: b.chapters }, (_, i) => i + 1).map(c => {
          const r = isRead(bookId, c);
          return `<button class="chcell ${r ? 'read' : ''} ${marking ? 'marking' : ''}" data-c="${c}">${ar(c)}${r ? `<i class="tick">${icon('check')}</i>` : ''}</button>`;
        }).join('')}
      </div>
      <p class="small muted center" style="margin-top:18px">${marking ? 'اضغط «تم» لما تخلص' : 'اللي قريته قبل كده معلّم بالذهبي'}</p>
    `;
    wire();
  };

  // بنحدّث الخلية نفسها وبس — إعادة رسم الصفحة كلها كانت بترجّع السكرول لفوق
  // كل ما يدوس على إصحاح، فكان مستحيل يعلّم أسفار طويلة.
  const paintCell = (c) => {
    const el = view.querySelector(`.chcell[data-c="${c}"]`);
    if (!el) return;
    const r = isRead(bookId, c);
    el.classList.toggle('read', r);
    const tick = el.querySelector('.tick');
    if (r && !tick) el.insertAdjacentHTML('beforeend', `<i class="tick">${icon('check')}</i>`);
    if (!r && tick) tick.remove();
    const sub = view.querySelector('.appbar .sub');
    if (sub) sub.textContent = `${ar(countRead(b))} من ${ar(b.chapters)} إصحاح معلّم`;
  };

  const toggle = c => {
    if (isRead(bookId, c)) {
      unmarkRead(bookId, c);
      haptic(8);
      toast('اتشالت العلامة');
    } else {
      const res = markRead(bookId, c);
      const p = store.data.pos[res.testament];
      if (p && p.book === bookId && p.ch === c) advancePlan(res.testament);
      haptic(12);
      toast('اتحفظ إنك خلصته');
    }
    paintCell(c);
  };

  const wire = () => {
    view.querySelectorAll('.chcell').forEach(el => {
      el.onclick = () => {
        const c = Number(el.dataset.c);
        if (marking) toggle(c);
        else location.hash = `#/read/${bookId}/${c}`;
      };
    });
    view.querySelector('#markmode').onclick = () => { marking = !marking; draw(); };
    view.querySelector('#rangemark').onclick = () => {
      openBulk({ bookId, mode: 'range', onDone: draw });
    };
    view.querySelector('#bookdone').onclick = () => {
      if (countRead(b) === b.chapters) {
        const { removed } = clearWholeBook(bookId);
        haptic(12);
        toast(`اتشال تعليم ${ar(removed.length)} إصحاح`, {
          label: 'تراجع',
          fn: () => { markChapters(bookId, removed, { backfill: true }); draw(); },
        });
      } else {
        const { added } = markWholeBook(bookId);
        haptic(14);
        toast(`اتعلّم ${ar(added.length)} إصحاح — اتحفظوا في تقدمك`, {
          label: 'تراجع',
          fn: () => { unmarkChapters(bookId, added); draw(); },
        });
      }
      draw();
    };
  };

  draw();
}
