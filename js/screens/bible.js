import { icon } from '../lib/ui.js';
import { ar, esc, ordinal } from '../lib/format.js';
import { allBooks, booksByTestament, bookInfo } from '../lib/bible.js';
import { store, isRead } from '../lib/state.js';

export async function renderBible(view) {
  const ot = booksByTestament(1), nt = booksByTestament(2);
  const pos = store.data.pos;
  let tab = sessionStorage.getItem('siraj.tab') || 'ot';
  const draw = () => {
    const list = tab === 'ot' ? ot : nt;
    view.innerHTML = `
      <div class="pagehead">
        <h1>الإنجيل</h1>
        <p>فان دايك ١٨٦٥ · ٦٦ سفر · بالتشكيل</p>
      </div>
      <div class="tabs">
        <button data-t="ot" class="${tab === 'ot' ? 'on' : ''}">العهد القديم · ${ar(ot.length)}</button>
        <button data-t="nt" class="${tab === 'nt' ? 'on' : ''}">العهد الجديد · ${ar(nt.length)}</button>
      </div>
      <div class="booklist">
        ${list.map(b => {
          const here = (pos.ot.book === b.id) || (pos.nt.book === b.id);
          const readCount = b.counts ? countRead(b) : 0;
          return `<a class="bookitem" href="#/bible/${b.id}">
            <span class="spacer">
              <span class="nm" style="display:block">${esc(b.name)}</span>
              <span class="ct" style="display:block">${ar(b.chapters)} إصحاح${readCount ? ` · قريت ${ar(readCount)}` : ''}</span>
            </span>
            ${here ? '<span class="now"></span>' : ''}
            ${icon('chevronLeft')}
          </a>`;
        }).join('')}
      </div>`;
    view.querySelectorAll('.tabs button').forEach(btn => {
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
  view.innerHTML = `
    <header class="appbar" style="padding-bottom:0">
      <a class="iconbtn" href="#/bible" aria-label="رجوع">${icon('chevronRight')}</a>
      <div class="greet"><div class="hi" style="font-size:20px">${esc(b.name)}</div>
        <div class="sub">${ar(b.chapters)} إصحاح · ${b.testament === 1 ? 'العهد القديم' : 'العهد الجديد'}</div></div>
      <span style="width:44px"></span>
    </header>
    <div class="chgrid" style="margin-top:18px">
      ${Array.from({ length: b.chapters }, (_, i) => i + 1).map(c =>
        `<a class="chcell ${isRead(bookId, c) ? 'read' : ''}" href="#/read/${bookId}/${c}">${ar(c)}</a>`).join('')}
    </div>
    <p class="small muted center" style="margin-top:18px">اللي قريته قبل كده معلّم بالذهبي</p>
  `;
}
