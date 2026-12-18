/* تحديد بالجملة: سفر كامل، أو كذا سفر مرة واحدة، أو من إصحاح لإصحاح.
   الشيت بيتبني مرة واحدة، وأي دوسة بتغيّر الحالة بس — مفيش إعادة رسم،
   علشان السكرول ما ينطّش لفوق والكتابة في الخانات ما تضيعش. */
import { icon, toast, haptic } from './ui.js?v=421';
import { ar, esc } from './format.js?v=421';
import { booksByTestament, bookInfo } from './bible.js?v=421';
import { isRead, markChapters, unmarkChapters, advancePlanPastRead } from './state.js?v=421';
import { listSheet } from './pick.js?v=421';

// قائمة الأسفار بتتحسب وقت الضغط، مش وقت تحميل الموديول — كتب الكتاب المقدس
// بتوصل بعد كده، فحسابها بدري كان بيرجّع قائمة فاضية.
const PRESETS = [
  { id: 'gospels', label: 'الأناجيل الأربعة', books: () => ['MAT', 'MRK', 'LUK', 'JHN'] },
  { id: 'paul', label: 'أسفار بولس', books: () => ['ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM'] },
  { id: 'nt', label: 'العهد الجديد كله', books: () => booksByTestament(2).map(b => b.id) },
];

/* الوحدة لازم تفضل مع الرقم: «التكوين ٥٠» لوحدها بتتقرا كأنها إشارة لسفر التكوين إصحاح ٥٠ */
function chWord(n) {
  return n === 1 ? 'إصحاح' : n === 2 ? 'إصحاحين' : n <= 10 ? 'إصحاحات' : 'إصحاح';
}

/* الخانات بتعرض أرقام عربية زي باقي التطبيق، فبنقرا الاتنين */
const AR_D = '٠١٢٣٤٥٦٧٨٩';
function numOf(s) {
  const t = String(s).replace(/[٠-٩]/g, d => String(AR_D.indexOf(d))).replace(/[^0-9]/g, '');
  return t ? Number(t) : 0;
}

function chaptersOf(bookId) {
  const b = bookInfo(bookId);
  if (!b) return [];
  const out = [];
  for (let c = 1; c <= b.chapters; c++) out.push(c);
  return out;
}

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

  const state = {
    mode: opts.mode === 'range' || opts.bookId ? 'range' : 'books',
    test: 1,
    picked: new Set(opts.bookId ? [opts.bookId] : []),
    rangeBook: opts.bookId || 'MAT',
    from: 1,
    to: 1,
  };

  const wrap = document.createElement('div');
  wrap.className = 'bk-wrap';
  wrap.innerHTML = `<div class="bk-sheet" role="dialog" aria-modal="true" aria-label="علّم اللي قريته">
      <header class="bk-head">
        <b>علّم اللي قريته</b>
        <button class="bk-x" id="bk-x" aria-label="قفل">${icon('close')}</button>
      </header>
      <div class="bk-tabs">
        <button data-m="books">سفر أو أكتر</button>
        <button data-m="range">من إصحاح لإصحاح</button>
      </div>
      <div class="bk-body">
        <div class="bk-pane" data-pane="books">
          <div class="bk-presets">
            ${PRESETS.map(x => `<button class="bk-preset" data-p="${x.id}">${x.label}</button>`).join('')}
          </div>
          <div class="bk-ttabs">
            <button data-t="1">العهد القديم</button>
            <button data-t="2">العهد الجديد</button>
          </div>
          <div class="bk-grid" data-grid="1">
            ${booksByTestament(1).map(b => `<button class="bk-book" data-b="${b.id}"><span>${esc(b.name)}</span><i>${ar(b.chapters)} ${chWord(b.chapters)}</i></button>`).join('')}
          </div>
          <div class="bk-grid" data-grid="2">
            ${booksByTestament(2).map(b => `<button class="bk-book" data-b="${b.id}"><span>${esc(b.name)}</span><i>${ar(b.chapters)} ${chWord(b.chapters)}</i></button>`).join('')}
          </div>
          <p class="bk-hint">دوس على السفر علشان تختاره. تقدر تختار كام سفر مع بعض.</p>
        </div>
        <div class="bk-pane" data-pane="range">
          <label class="bk-lab">السفر</label>
          <button type="button" class="bk-sel" id="bk-book"><span id="bk-book-n">${esc((bookInfo(state.rangeBook) || {}).name || 'اختار السفر')}</span>${icon('chevronLeft')}</button>
          <div class="bk-range">
            <div>
              <label class="bk-lab" for="bk-from">من إصحاح</label>
              <input class="bk-num" id="bk-from" type="text" inputmode="numeric" pattern="[0-9٠-٩]*" maxlength="3" autocomplete="off" value="١">
            </div>
            <div>
              <label class="bk-lab" for="bk-to">لإصحاح</label>
              <input class="bk-num" id="bk-to" type="text" inputmode="numeric" pattern="[0-9٠-٩]*" maxlength="3" autocomplete="off" value="١">
            </div>
          </div>
          <p class="bk-hint" id="bk-range-hint"></p>
        </div>
      </div>
      <footer class="bk-foot">
        <div class="bk-sum"><b></b><span></span></div>
        <button class="bk-go" id="bk-go">${icon('check')} علّم</button>
        <button class="bk-un" id="bk-un">${icon('undo')} شيل العلَم</button>
      </footer>
    </div>`;
  document.body.appendChild(wrap);

  const q = (s) => wrap.querySelector(s);
  const close = () => wrap.remove();

  const plan = () => {
    if (state.mode === 'range') return [{ book: state.rangeBook, list: rangeOf(state.rangeBook, state.from, state.to) }];
    return [...state.picked].map(id => ({ book: id, list: chaptersOf(id) }));
  };

  const sync = () => {
    // التابات والبانوهات
    wrap.querySelectorAll('.bk-tabs button').forEach(b => b.classList.toggle('on', b.dataset.m === state.mode));
    wrap.querySelectorAll('.bk-pane').forEach(p => { p.style.display = p.dataset.pane === state.mode ? '' : 'none'; });

    // العهدين
    wrap.querySelectorAll('.bk-ttabs button').forEach(b => b.classList.toggle('on', Number(b.dataset.t) === state.test));
    wrap.querySelectorAll('.bk-grid').forEach(g => { g.style.display = Number(g.dataset.grid) === state.test ? '' : 'none'; });

    // الأسفار المختارة
    wrap.querySelectorAll('.bk-book').forEach(b => {
      const id = b.dataset.b;
      const on = state.picked.has(id);
      b.classList.toggle('on', on);
      const all = chaptersOf(id);
      const done = all.length > 0 && all.every(c => isRead(id, c));
      b.classList.toggle('done', done);
    });

    // المدى
    const rb = bookInfo(state.rangeBook);
    const maxCh = rb ? rb.chapters : 1;
    const lbl = q('#bk-book-n');
    const bi = bookInfo(state.rangeBook);
    if (lbl && bi) lbl.textContent = bi.name;
    const f = q('#bk-from');
    const t = q('#bk-to');
    if (f && document.activeElement !== f) f.value = ar(state.from);
    if (t && document.activeElement !== t) t.value = ar(state.to);
    const hint = q('#bk-range-hint');
    if (hint) hint.textContent = rb ? `${esc(rb.name)} فيه ${ar(maxCh)} ${chWord(maxCh)}. مثال: أعمال لحد ٢٠ — سيب «من» على ١.` : '';

    // الملخص
    const p = plan();
    const n = p.reduce((s, g) => s + g.list.length, 0);
    const fresh = p.reduce((s, g) => s + g.list.filter(c => !isRead(g.book, c)).length, 0);
    const bn = p.length;
    const booksTxt = bn === 1 ? (bookInfo(p[0].book)?.name || '')
      : bn === 2 ? 'سفرين'
      : bn <= 10 ? `${ar(bn)} أسفار`
      : `${ar(bn)} سفر`;
    const sum = q('.bk-sum');
    sum.querySelector('b').textContent = n ? `${ar(n)} ${chWord(n)} · ${booksTxt}` : 'اختار حاجة الأول';
    sum.querySelector('span').textContent = n ? (fresh === n ? 'كلهم جداد عليك' : `${ar(fresh)} جديد و${ar(n - fresh)} متعلّم قبل كده`) : 'مفيش حاجة متحددة';
    q('#bk-go').disabled = !n;
    q('#bk-un').style.display = n ? '' : 'none';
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
    if (!n) toast(mark ? 'كله متعلّم خلاص' : 'مفيش حاجة متعلّمة في اللي اخترته');
    else toast(mark ? `اتعلّم ${ar(n)} ${chWord(n)}` : `اتشال تعليم ${ar(n)} ${chWord(n)}`, {
      label: 'تراجع',
      fn: () => {
        for (const c of changed) {
          if (mark) unmarkChapters(c.book, c.list);
          else markChapters(c.book, c.list, { backfill: true });
        }
        if (typeof opts.onDone === 'function') opts.onDone();
      },
    });
    if (typeof opts.onDone === 'function') opts.onDone();
  };

  q('#bk-x').onclick = close;
  wrap.onclick = (e) => { if (e.target === wrap) close(); };
  wrap.querySelectorAll('.bk-tabs button').forEach(b => {
    b.onclick = () => {
      state.mode = b.dataset.m;
      if (state.mode === 'range' && state.picked.size) state.rangeBook = [...state.picked][0];
      sync();
    };
  });
  wrap.querySelectorAll('.bk-ttabs button').forEach(b => {
    b.onclick = () => { state.test = Number(b.dataset.t); sync(); };
  });
  wrap.querySelectorAll('.bk-book').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.b;
      if (state.picked.has(id)) state.picked.delete(id); else state.picked.add(id);
      sync();
    };
  });
  wrap.querySelectorAll('.bk-preset').forEach(b => {
    b.onclick = () => {
      const x = PRESETS.find(y => y.id === b.dataset.p);
      if (!x) return;
      const ids = x.books();
      if (!ids.length) return;
      const allIn = ids.every(id => state.picked.has(id));
      if (allIn) ids.forEach(id => state.picked.delete(id));
      else ids.forEach(id => state.picked.add(id));
      sync();
    };
  });
  /* اختيار السفر: قايمة من التطبيق — مش select بيفتح قايمة النظام */
  q('#bk-book').onclick = async () => {
    const groups = [1, 2].map(t => ({
      label: t === 1 ? 'العهد القديم' : 'العهد الجديد',
      items: booksByTestament(t).map(b => ({ v: b.id, label: b.name })),
    }));
    const v = await listSheet({ title: 'اختار السفر', groups, value: state.rangeBook });
    if (!v) return;
    state.rangeBook = v;
    const b = bookInfo(state.rangeBook);
    const max = b ? b.chapters : 1;
    state.from = 1;
    state.to = Math.min(Math.max(1, state.to), max);
    sync();
  };
  const clampFrom = (el) => {
    const b = bookInfo(state.rangeBook);
    const max = b ? b.chapters : 1;
    state.from = Math.min(max, Math.max(1, numOf(el.value) || 1));
    sync();
  };
  const clampTo = (el) => {
    const b = bookInfo(state.rangeBook);
    const max = b ? b.chapters : 1;
    state.to = Math.min(max, Math.max(1, numOf(el.value) || 1));
    sync();
  };
  q('#bk-from').oninput = (e) => clampFrom(e.target);
  q('#bk-to').oninput = (e) => clampTo(e.target);
  q('#bk-from').onblur = (e) => { clampFrom(e.target); e.target.value = ar(state.from); };
  q('#bk-to').onblur = (e) => { clampTo(e.target); e.target.value = ar(state.to); };
  q('#bk-go').onclick = () => apply(true);
  q('#bk-un').onclick = () => apply(false);

  sync();
}
