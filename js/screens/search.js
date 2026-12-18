/* شاشة البحث: الكتاب المقدس، أقوال الآباء، وقايمة الآباء. */
import { icon } from '../lib/ui.js?v=373';
import { esc, ar } from '../lib/format.js?v=373';
import { bookInfo } from '../lib/bible.js?v=373';
import { searchBible, searchFathers, fatherIndex, goToVerse, hydrate } from '../lib/search.js?v=373';

const mark = (text, q) => {
  // بنعلّم الكلمة اللي دوّر عليها في النص المعروض
  const t = String(text || '');
  const needle = String(q || '').trim();
  if (!needle) return esc(t);
  const norm = (s) => String(s || '').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه');
  const nt = norm(t), nn = norm(needle);
  const at = nt.indexOf(nn);
  if (at === -1) return esc(t);
  // الأطوال ممكن تختلف بعد التطبيع، فبنقطّع على نفس المواضع من النص الأصلي
  const before = t.slice(0, at);
  const hit = t.slice(at, at + needle.length);
  const after = t.slice(at + needle.length);
  return `${esc(before)}<mark>${esc(hit)}</mark>${esc(after)}`;
};

export async function renderSearch(view, rawQuery) {
  const q = String(rawQuery || '').trim();
  let tab = sessionStorage.getItem('siraj.searchTab') || 'bible';

  view.innerHTML = `
    <div class="pagehead">
      <h1>بحث</h1>
      <p>في الكتاب المقدس وفي كلام الآباء — كله على جهازك، من غير إنترنت</p>
    </div>
    <form class="sr-form" id="sr-form">
      <input id="sr-input" type="search" inputmode="search" autocomplete="off" placeholder="اكتب كلمة أو جملة…" value="${esc(q)}" aria-label="بحث">
      <button class="btn btn-gold btn-sm" type="submit" id="sr-go">${icon('search')} دوّر</button>
    </form>
    <div class="tabs sr-tabs">
      <button data-t="bible" class="${tab === 'bible' ? 'on' : ''}">الكتاب</button>
      <button data-t="fathers" class="${tab === 'fathers' ? 'on' : ''}">الآباء</button>
      <button data-t="byfather" class="${tab === 'byfather' ? 'on' : ''}">حسب الأب</button>
    </div>
    <div id="sr-out" class="sr-out"></div>
  `;

  const input = view.querySelector('#sr-input');
  const out = view.querySelector('#sr-out');
  // البحث وهو بيكتب: ٢٨٠ مللي بعد آخر حرف، والزرار وEnter زي ما هما
  let typing = null;
  input.addEventListener('input', () => {
    clearTimeout(typing);
    const v = input.value.trim();
    typing = setTimeout(() => {
      if (v.length >= 2) draw(v);
      else if (!v.length) draw('');
    }, 280);
  });

  view.querySelector('#sr-form').onsubmit = (e) => {
    e.preventDefault();
    const v = input.value.trim();
    location.hash = v ? `#/search/${encodeURIComponent(v)}` : '#/search';
  };
  view.querySelectorAll('.sr-tabs button').forEach((b) => {
    b.onclick = () => {
      tab = b.dataset.t;
      sessionStorage.setItem('siraj.searchTab', tab);
      view.querySelectorAll('.sr-tabs button').forEach((x) => x.classList.toggle('on', x === b));
      draw();
    };
  });

  const draw = async (query = q) => {
    if (tab === 'byfather') {
      out.innerHTML = '<p class="small muted center">بنجهّز قايمة الآباء…</p>';
      const list = await fatherIndex();
      out.innerHTML = list.length
        ? `<div class="sr-fathers">${list.map((f) => `
            <a class="sr-frow" href="#/fathers/${encodeURIComponent(f.father)}">
              <span class="sr-fname">${esc(f.father)}</span>
              <span class="sr-fcount">${ar(f.count)} أصحاح</span>
            </a>`).join('')}</div>`
        : '<p class="small muted center">لسه مفيش اقتباسات آباء في التطبيق.</p>';
      return;
    }

    if (!query || query.length < 2) {
      out.innerHTML = '<p class="small muted center">اكتب حرفين على الأقل.</p>';
      return;
    }

    if (tab === 'bible') {
      out.innerHTML = '<p class="small muted center" id="sr-prog">بندوّر في الكتاب…</p>';
      const res = await searchBible(query, {
        onProgress: (i, n) => {
          const el = view.querySelector('#sr-prog');
          if (el) el.textContent = `بندوّر في الكتاب… ${ar(i)} من ${ar(n)} سفر`;
        },
      });
      if (!res.rows.length) {
        out.innerHTML = `<p class="small muted center">مفيش نتيجة لـ «${esc(query)}».</p>`;
        return;
      }
      // نص الآيات بيتجاب من ملفات الأسفار وقت العرض — الفهرس مش بيخزنه
      await hydrate(res.rows);
      // تجميع بالسفر والأصحاح
      const groups = new Map();
      for (const r of res.rows) {
        const key = `${r.b}:${r.c}`;
        if (!groups.has(key)) groups.set(key, { b: r.b, c: r.c, rows: [] });
        groups.get(key).rows.push(r);
      }
      const head = `<p class="sr-count">${ar(res.total)}${res.capped ? '+' : ''} آية في ${ar(groups.size)} موضع</p>`;
      const html = [...groups.values()].map((g) => {
        const info = bookInfo(g.b);
        return `<div class="sr-group">
          <div class="sr-gh">${esc(info ? info.name : g.b)} ${ar(g.c)}</div>
          ${g.rows.slice(0, 6).map((r) => `
            <button class="sr-row" data-b="${r.b}" data-c="${r.c}" data-v="${r.v}">
              <span class="sr-v">${ar(r.v)}</span>
              <span class="sr-t">${mark(r.t, query)}</span>
            </button>`).join('')}
          ${g.rows.length > 6 ? `<button class="sr-more" data-b="${g.b}" data-c="${g.c}">باقي ${ar(g.rows.length - 6)} آية في الأصحاح</button>` : ''}
        </div>`;
      }).join('');
      out.innerHTML = head + html;
      out.querySelectorAll('.sr-row').forEach((b) => {
        b.onclick = () => goToVerse(b.dataset.b, Number(b.dataset.c), Number(b.dataset.v), query);
      });
      out.querySelectorAll('.sr-more').forEach((b) => {
        b.onclick = () => goToVerse(b.dataset.b, Number(b.dataset.c), 1, q);
      });
      return;
    }

    // تبويب الآباء: بحث في الاقتباسات وأسماء الآباء
    out.innerHTML = '<p class="small muted center">بندوّر في كلام الآباء…</p>';
    const res = await searchFathers(query);
    if (!res.rows.length) {
      out.innerHTML = `<p class="small muted center">مفيش اقتباس فيه «${esc(query)}».</p>`;
      return;
    }
    out.innerHTML = `<p class="sr-count">${ar(res.total)} اقتباس</p>` + res.rows.map((r) => {
      const info = bookInfo(r.book);
      return `<div class="sr-group">
        <div class="sr-gh">${esc(r.father)} · ${esc(info ? info.name : r.book)} ${ar(r.chapter)}</div>
        <button class="sr-row" data-b="${r.book}" data-c="${r.chapter}" data-v="1">
          <span class="sr-t">${mark(r.text, q)}</span>
        </button>
        <div class="sr-by">${esc(r.work)}${r.url ? ` · <a href="${esc(r.url)}" target="_blank" rel="noopener">المصدر</a>` : ''}</div>
      </div>`;
    }).join('');
    out.querySelectorAll('.sr-row').forEach((b) => {
      b.onclick = () => goToVerse(b.dataset.b, Number(b.dataset.c), 1, '');
    });
  };

  draw();
}

/* شاشة أب واحد: الأصحاحات اللي فيها كلامه */
export async function renderFather(view, name) {
  const { chaptersForFather } = await import('../lib/search.js?v=373');
  const rows = await chaptersForFather(name);
  const byBook = new Map();
  for (const r of rows) {
    if (!byBook.has(r.book)) byBook.set(r.book, []);
    byBook.get(r.book).push(r);
  }
  view.innerHTML = `
    <div class="pagehead">
      <a class="ex-back" href="#/search">${icon('chevronRight')} رجوع للبحث</a>
      <h1>${esc(name)}</h1>
      <p class="small muted">${ar(byBook.size)} سفر · ${ar(rows.length)} أصحاح فيها كلامه</p>
    </div>
    ${[...byBook.entries()].map(([b, list]) => {
      const info = bookInfo(b);
      return `<div class="sr-group">
        <div class="sr-gh">${esc(info ? info.name : b)}</div>
        ${list.sort((x, y) => x.chapter - y.chapter).map((r) => `
          <button class="sr-row" data-b="${r.book}" data-c="${r.chapter}">
            <span class="sr-v">${ar(r.chapter)}</span>
            <span class="sr-t">${esc(String(r.text).slice(0, 90))}…</span>
          </button>`).join('')}
      </div>`;
    }).join('')}
  `;
  view.querySelectorAll('.sr-row').forEach((b) => {
    b.onclick = () => goToVerse(b.dataset.b, Number(b.dataset.c), 1, '');
  });
}
