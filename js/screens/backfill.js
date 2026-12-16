import { icon, toast, haptic } from '../lib/ui.js?v=212';
import { ar, esc } from '../lib/format.js?v=212';
import { booksByTestament, bookInfo } from '../lib/bible.js?v=212';
import { bookReadCount, chaptersRead, markWholeBook, clearWholeBook, markChapters, unmarkChapters } from '../lib/state.js?v=212';

export async function renderBackfill(view) {
  let tab = sessionStorage.getItem('siraj.bf') || 'nt';

  const draw = () => {
    const list = booksByTestament(tab === 'ot' ? 1 : 2);
    const read = chaptersRead();
    view.innerHTML = `
      <div class="rtop" style="background:none">
        <a class="iconbtn" href="#/plan" aria-label="رجوع">${icon('chevronRight')}</a>
        <div class="ttl"><b>اللي قريته قبل كده</b><span>${ar(read.total)} من ${ar(1189)} إصحاح معلّم</span></div>
        <span style="width:44px"></span>
      </div>
      <p class="small muted" style="margin:2px 0 14px">دوس على السفر اللي خلصته قبل كده. التقدم والصليب والهيكل هيبدأوا من الحقيقة، والحاجات دي مش بتتحسب على قراية النهاردة.</p>
      <div class="tabs">
        <button data-t="ot" class="${tab === 'ot' ? 'on' : ''}">العهد القديم · ${ar(booksByTestament(1).length)} سفر</button>
        <button data-t="nt" class="${tab === 'nt' ? 'on' : ''}">العهد الجديد · ${ar(booksByTestament(2).length)} سفر</button>
      </div>
      <div>
        ${list.map(b => {
          const n = bookReadCount(b.id);
          const full = n === b.chapters;
          return `<button class="bf-item ${full ? 'on' : ''}" data-b="${b.id}">
            <span class="tick">${icon('check')}</span>
            <span class="nm"><b>${esc(b.name)}</b><span>${ar(b.chapters)} إصحاح${n && !full ? ` · قريت ${ar(n)}` : ''}</span></span>
            <span class="st">${full ? 'خلصته' : n ? 'كمّل' : 'علّمه'}</span>
          </button>`;
        }).join('')}
      </div>
      <a class="btn btn-gold" href="#/plan" style="margin-top:16px">${icon('check')} تمام، كمّل</a>
      <p class="tiny muted center" style="margin:14px 0 0">تقدر تشيل أي سفر من هنا في أي وقت، أو تشيل إصحاح واحد من شبكة السفر.</p>
    `;
    wire();
  };

  // بنحدّث السطر اللي اتلمس وبس. إعادة رسم القايمة كلها كانت بترجّع السكرول
  // لأول الصفحة مع كل دوسة، فكان مستحيل يوصل لسفر في آخر القايمة.
  const paintRow = (id) => {
    const el = view.querySelector(`.bf-item[data-b="${id}"]`);
    const b = bookInfo(id);
    if (!el || !b) return;
    const n = bookReadCount(id);
    const full = n === b.chapters;
    el.classList.toggle('on', full);
    const st = el.querySelector('.st');
    if (st) st.textContent = full ? 'خلصته' : n ? 'كمّل' : 'علّمه';
    const sub = el.querySelector('.nm span');
    if (sub) sub.textContent = `${ar(b.chapters)} إصحاح${n && !full ? ` · قريت ${ar(n)}` : ''}`;
    const head = view.querySelector('.rtop .ttl span');
    if (head) head.textContent = `${ar(chaptersRead().total)} من ${ar(1189)} إصحاح معلّم`;
  };

  const toggle = id => {
    const b = bookInfo(id);
    if (!b) return;
    const n = bookReadCount(id);
    if (n === b.chapters) {
      const { removed } = clearWholeBook(id);
      haptic(10);
      toast(`اتشال تعليم ${b.name}`, { label: 'تراجع', fn: () => { markChapters(id, removed, { backfill: true }); draw(); } });
    } else {
      const { added } = markWholeBook(id);
      haptic(12);
      toast(`اتعلّم ${ar(added.length)} إصحاح من ${b.name}`, { label: 'تراجع', fn: () => { unmarkChapters(id, added); draw(); } });
    }
    paintRow(id);
  };

  const wire = () => {
    view.querySelectorAll('[data-b]').forEach(el => { el.onclick = () => toggle(el.dataset.b); });
    view.querySelectorAll('.tabs button').forEach(btn => {
      btn.onclick = () => { tab = btn.dataset.t; sessionStorage.setItem('siraj.bf', tab); draw(); };
    });
  };

  draw();
}
