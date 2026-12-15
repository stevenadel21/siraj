/* تحديد بالجملة: سفر كامل، أو كذا سفر مرة واحدة، أو من إصحاح لإصحاح.
   بيتفتح من الرئيسية، ومن تقدمي، ومن فهرس أي سفر — نفس الشيت في كل مكان. */
import { icon, toast, haptic } from './ui.js?v=150';
import { ar, esc } from './format.js?v=150';
import { booksByTestament, bookInfo } from './bible.js?v=150';
import { isRead, markChapters, unmarkChapters, advancePlanPastRead } from './state.js?v=150';

// قائمة الأسفار بتتحسب وقت الضغط، مش وقت تحميل الموديول — كتب الكتاب المقدس
// بتوصل بعد كده، فحسابها بدري كان بيرجّع قائمة فاضية و«العهد الجديد كله» مكنش بيعمل حاجة.
const PRESETS = [
  { id: 'gospels', label: 'الأناجيل الأربعة', books: () => ['MAT', 'MRK', 'LUK', 'JHN'] },
  { id: 'paul', label: 'أسفار بولس', books: () => ['ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM'] },
  { id: 'nt', label: 'العهد الجديد كله', books: () => booksByTestament(2).map(b => b.id) },
];

function rangeOf(bookId, from, to) {
  const b = bookInfo(bookId);
  if (!b) return [];
  const a = Math.max(1, Math.min(from, to));
  const z = Math.min(b.chapters, Math.max(from, to));
  const out = [];
  for (let c = a; c <= z; c++) out.push(c);
  return out;
}

/* opts: { bookId, mode: 'books' | 'range', onDone } */
export function openBulk(opts = {}) {
  document.querySelectorAll('.bk-wrap').forEach(x => x.remove());

  let mode = opts.mode === 'range' || opts.bookId ? 'range' : 'books';
  let test = 1;
  const picked = new Set(opts.bookId ? [opts.bookId] : []);
  let rangeBook = opts.bookId || 'MAT';
  let from = 1;
  let to = 1;

  const wrap = document.createElement('div');
  wrap.className = 'bk-wrap';
  document.body.appendChild(wrap);

  const close = () => wrap.remove();

  const plan = () => {
    if (mode === 'range') {
      const list = rangeOf(rangeBook, from, to);
      return [{ book: rangeBook, list }];
    }
    return [...picked].map(id => ({ book: id, list: rangeOf(id, 1, bookInfo(id) ? bookInfo(id).chapters : 0) }));
  };

  const total = () => plan().reduce((n, g) => n + g.list.length, 0);
  const newCount = () => plan().reduce((n, g) => n + g.list.filter(c => !isRead(g.book, c)).length, 0);

  const draw = () => {
    const p = plan();
    const n = total();
    const fresh = newCount();
    const booksTxt = p.length === 1
      ? esc(bookInfo(p[0].book).name)
      : `${ar(p.length)} أسفار`;

    const bookGrid = (t) => {
      const list = booksByTestament(t);
      return `<div class="bk-grid">
        ${list.map(b => {
          const on = picked.has(b.id);
          const done = rangeOf(b.id, 1, b.chapters).every(c => isRead(b.id, c));
          return `<button class="bk-book${on ? ' on' : ''}${done ? ' done' : ''}" data-b="${b.id}">
            <span>${esc(b.name)}</span>
            <i>${ar(b.chapters)}</i>
          </button>`;
        }).join('')}
      </div>`;
    };

    const bookSel = (() => {
      const grp = (t, label) => `<optgroup label="${label}">${booksByTestament(t).map(b => `<option value="${b.id}" ${b.id === rangeBook ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</optgroup>`;
      return `<select class="bk-sel" id="bk-book">${grp(1, 'العهد القديم')}${grp(2, 'العهد الجديد')}</select>`;
    })();

    const rb = bookInfo(rangeBook);
    const maxCh = rb ? rb.chapters : 1;

    wrap.innerHTML = `<div class="bk-sheet" role="dialog" aria-modal="true" aria-label="علّم اللي قريته">
      <header class="bk-head">
        <b>علّم اللي قريته</b>
        <button class="bk-x" id="bk-x" aria-label="قفل">${icon('close')}</button>
      </header>

      <div class="bk-tabs">
        <button data-m="books" class="${mode === 'books' ? 'on' : ''}">سفر أو أكتر</button>
        <button data-m="range" class="${mode === 'range' ? 'on' : ''}">من إصحاح لإصحاح</button>
      </div>

      <div class="bk-body">
        ${mode === 'books' ? `
          <div class="bk-presets">
            ${PRESETS.map(x => `<button class="bk-preset" data-p="${x.id}">${x.label}</button>`).join('')}
          </div>
          <div class="bk-ttabs">
            <button data-t="1" class="${test === 1 ? 'on' : ''}">العهد القديم</button>
            <button data-t="2" class="${test === 2 ? 'on' : ''}">العهد الجديد</button>
          </div>
          ${bookGrid(test)}
          <p class="bk-hint">دوس على السفر علشان تختاره. تقدر تختار كام سفر مع بعض.</p>
        ` : `
          <label class="bk-lab">السفر</label>
          ${bookSel}
          <div class="bk-range">
            <label class="bk-lab">من إصحاح</label>
            <input class="bk-num" id="bk-from" type="number" inputmode="numeric" min="1" max="${maxCh}" value="${from}">
            <label class="bk-lab">لإصحاح</label>
            <input class="bk-num" id="bk-to" type="number" inputmode="numeric" min="1" max="${maxCh}" value="${to}">
          </div>
          <p class="bk-hint">${rb ? `${esc(rb.name)} فيه ${ar(maxCh)} إصحاح.` : ''} مثال: أعمال لحد ٢٠ — سيب «من» على ١.</p>
        `}
      </div>

      <footer class="bk-foot">
        <div class="bk-sum">
          <b>${n ? `${ar(n)} إصحاح · ${booksTxt}` : 'اختار حاجة الأول'}</b>
          <span>${n ? (fresh === n ? 'كلهم جداد عليك' : `${ar(fresh)} جديد و${ar(n - fresh)} متعلّم قبل كده`) : 'مفيش حاجة متحددة'}</span>
        </div>
        <button class="bk-go" id="bk-go" ${n ? '' : 'disabled'}>${icon('check')} علّم</button>
        ${n ? `<button class="bk-un" id="bk-un">${icon('undo')} شيل العلَم</button>` : ''}
      </footer>
    </div>`;

    wrap.querySelector('#bk-x').onclick = close;
    wrap.onclick = (e) => { if (e.target === wrap) close(); };
    wrap.querySelectorAll('.bk-tabs button').forEach(b => {
      b.onclick = () => { mode = b.dataset.m; if (mode === 'range' && picked.size) rangeBook = [...picked][0]; draw(); };
    });
    wrap.querySelectorAll('.bk-ttabs button').forEach(b => {
      b.onclick = () => { test = Number(b.dataset.t); draw(); };
    });
    wrap.querySelectorAll('.bk-book').forEach(b => {
      b.onclick = () => {
        const id = b.dataset.b;
        if (picked.has(id)) picked.delete(id); else picked.add(id);
        draw();
      };
    });
    wrap.querySelectorAll('.bk-preset').forEach(b => {
      b.onclick = () => {
        const x = PRESETS.find(y => y.id === b.dataset.p);
        if (!x) return;
        const ids = x.books();
        if (!ids.length) return;
        const allIn = ids.every(id => picked.has(id));
        if (allIn) ids.forEach(id => picked.delete(id));
        else ids.forEach(id => picked.add(id));
        draw();
      };
    });
    const sel = wrap.querySelector('#bk-book');
    if (sel) sel.onchange = () => {
      rangeBook = sel.value;
      const b = bookInfo(rangeBook);
      from = 1; to = Math.min(b ? b.chapters : 1, Math.max(to, 1));
      draw();
    };
    const f = wrap.querySelector('#bk-from');
    const t = wrap.querySelector('#bk-to');
    if (f) f.oninput = () => { from = Number(f.value) || 1; const pos = f.selectionStart; draw(); const nf = wrap.querySelector('#bk-from'); if (nf) { nf.focus(); try { nf.setSelectionRange(pos, pos); } catch (e) {} } };
    if (t) t.oninput = () => { to = Number(t.value) || 1; const pos = t.selectionStart; draw(); const nt = wrap.querySelector('#bk-to'); if (nt) { nt.focus(); try { nt.setSelectionRange(pos, pos); } catch (e) {} } };

    const go = wrap.querySelector('#bk-go');
    if (go) go.onclick = () => apply(true);
    const un = wrap.querySelector('#bk-un');
    if (un) un.onclick = () => apply(false);
  };

  const apply = (mark) => {
    const groups = plan();
    if (!groups.length) return;
    const touched = new Set();
    const changed = [];
    for (const g of groups) {
      const b = bookInfo(g.book);
      if (!b) continue;
      touched.add(b.testament === 2 ? 'nt' : 'ot');
      const list = mark ? g.list.filter(c => !isRead(g.book, c)) : g.list.filter(c => isRead(g.book, c));
      if (!list.length) continue;
      if (mark) markChapters(g.book, list, { backfill: true });
      else unmarkChapters(g.book, list);
      changed.push({ book: g.book, list });
    }
    touched.forEach(t => advancePlanPastRead(t));
    haptic(14);
    close();
    const n = changed.reduce((s, c) => s + c.list.length, 0);
    if (!n) {
      toast(mark ? 'كله متعلّم خلاص' : 'مفيش حاجة متعلّمة في اللي اخترته');
    } else {
      toast(mark ? `اتعلّم ${ar(n)} إصحاح` : `اتشال تعليم ${ar(n)} إصحاح`, {
        label: 'تراجع',
        fn: () => {
          for (const c of changed) {
            if (mark) unmarkChapters(c.book, c.list);
            else markChapters(c.book, c.list, { backfill: true });
          }
          if (typeof opts.onDone === 'function') opts.onDone();
        },
      });
    }
    if (typeof opts.onDone === 'function') opts.onDone();
  };

  draw();
}
