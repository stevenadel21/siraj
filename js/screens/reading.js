import { icon, toast, haptic } from '../lib/ui.js';
import { ar, esc, ordinal, noTashkeel } from '../lib/format.js';
import { bookInfo, getChapter, refName } from '../lib/bible.js';
import { lukaFor } from '../lib/luka.js';
import { store, isRead, markRead, unmarkRead, advancePlan, saveVerse, removeSave, findSave, persist } from '../lib/state.js';

function coversText(covers) {
  const c = [...(covers || [])].map(Number).filter(n => n >= 1).sort((a, b) => a - b);
  if (c.length < 2) return '';
  const contiguous = c.every((n, i) => i === 0 || n === c[i - 1] + 1);
  if (!contiguous) return c.map(n => ar(n)).join('، ');
  if (c.length === 2) return `${ar(c[0])} و${ar(c[1])}`;
  return `${ar(c[0])}–${ar(c[c.length - 1])}`;
}

function lukaHtml(lk, b, ch) {
  const head = `<div class="lk-head"><span class="lk-ic">${icon('play')}</span>
      <span class="lk-t"><b>تفسير الأصحاح</b><span>${esc(lk.channelName)}</span></span></div>`;
  const v = lk.video;
  if (v) {
    const span = v.whole ? '' : coversText(v.covers);
    const note = v.whole
      ? 'الفيديو ده بيشرح السفر كله مش الإصحاح لوحده'
      : (span ? `الفيديو ده بيغطي الإصحاحات ${span} مع بعض` : '');
    return `<div class="luka">${head}
      ${note ? `<p class="lk-span">${esc(note)}</p>` : ''}
      <a class="btn btn-gold btn-sm" href="${esc(v.url)}" target="_blank" rel="noopener">${icon('play')} شاهد الفيديو</a>
      ${v.title ? `<p class="tiny muted lk-title">${esc(v.title)}</p>` : ''}
      ${lk.playlist ? `<a class="btn btn-ghost btn-sm" href="${esc(lk.playlist.url)}" target="_blank" rel="noopener" style="margin-top:9px">${icon('bookOpen')} سلسلة ${esc(b.name)} كاملة</a>` : ''}
    </div>`;
  }
  if (lk.playlist) {
    return `<div class="luka">${head}
      <p class="tiny muted" style="margin:0 0 11px">${esc(lk.note || 'مفيش فيديو مخصوص للأصحاح ده، بس السلسلة فيها السفر كله.')}</p>
      <a class="btn btn-gold btn-sm" href="${esc(lk.playlist.url)}" target="_blank" rel="noopener">${icon('play')} سلسلة ${esc(b.name)}</a>
    </div>`;
  }
  return `<div class="luka">${head}
    <a class="btn btn-ghost btn-sm" href="${esc(lk.search)}" target="_blank" rel="noopener">${icon('play')} دوّر على ${esc(b.name)} ${ar(ch)} في قناته</a>
    <p class="tiny muted" style="margin:10px 0 0">بيفتح نتايج البحث على قناته في يوتيوب</p>
  </div>`;
}

const COLORS = [
  { k: 'g', hex: '#C89A3E', label: 'ذهبي' },
  { k: 'gr', hex: '#4E7A57', label: 'أخضر' },
  { k: 'b', hex: '#3E6486', label: 'أزرق' },
  { k: 'w', hex: '#8A7A63', label: 'دافي' },
];

export async function renderReading(view, bookId, ch) {
  const b = bookInfo(bookId);
  const verses = await getChapter(bookId, ch);
  if (!b || !verses.length) { view.innerHTML = `<div class="pagehead"><h1>الإصحاح مش موجود</h1></div>`; return; }
  const d = store.data;
  const showTashkeel = d.tashkeel !== false;
  const savedMap = new Map(store.saves.filter(s => s.book === bookId && s.ch === ch).map(s => [s.v, s]));
  const chapterRefs = store.reflections.filter(r => r.book === bookId && r.ch === ch);
  const refVerses = new Set(chapterRefs.filter(r => r.verse).map(r => r.verse));
  const done = isRead(bookId, ch);
  const lk = await lukaFor(bookId, ch, b.name);
  const prev = ch > 1 ? { book: bookId, ch: ch - 1 } : null;
  const next = ch < b.chapters ? { book: bookId, ch: ch + 1 } : null;

  const body = verses.map((t, i) => {
    const n = i + 1;
    const txt = showTashkeel ? t : noTashkeel(t);
    const sv = savedMap.get(n);
    return `<span class="v ${refVerses.has(n) ? 'has-ref' : ''}" data-v="${n}" ${sv ? `data-color="${sv.color || 'g'}"` : ''}><span class="n">${ar(n)}</span>${esc(txt).replace(/\n/g, '<br>')}</span>`;
  }).join('');

  view.innerHTML = `
    <div class="rtop">
      <a class="iconbtn" href="#/bible/${bookId}" aria-label="رجوع">${icon('chevronRight')}</a>
      <div class="ttl"><b>${esc(b.name)}</b><span>فان دايك ١٨٦٥ · ${showTashkeel ? 'بالتشكيل' : 'من غير تشكيل'}</span></div>
      <button class="fschip" id="fsbtn" aria-label="حجم الخط"><span style="font-size:15px;line-height:1">أ</span><span style="font-size:10px;opacity:.8">+</span></button>
    </div>
    <div id="sizebar" style="display:none;gap:8px;margin:6px 0 4px" class="sizes">
      ${[0, 1, 2, 3, 4].map(i => `<button data-s="${i}" class="${d.fs === i ? 'on' : ''}">${['ص', 'ص+', 'م', 'م+', 'ك'][i]}</button>`).join('')}
    </div>

    <div class="chapter-head">
      <div class="crosses">✧ ✝ ✧</div>
      <div class="bk">${esc(b.full || b.name)}</div>
      <div class="nm">الأصحاح ${ordinal(ch)}</div>
      <div class="rule"></div>
    </div>

    <div class="scripture ${showTashkeel ? '' : 'no-tashkeel'}">${body}</div>

    <div class="endnote">
      ${done
        ? `<div class="t" style="color:var(--gold);font-weight:600">محفوظ إنك خلصت الإصحاح ده ✓</div>
           <div class="t small">${next ? `اللي بعده ${esc(b.name)} ${ar(next.ch)}` : 'ده آخر إصحاح في السفر'}</div>
           <button class="btn btn-ghost btn-sm" id="markundo">شيل علامة الخلاص</button>`
        : `<div class="t">خلصت الإصحاح؟ علّمه علشان يتحفظ في تقدمك</div>
           <button class="btn btn-gold btn-sm" id="markdone">${icon('check')} أيوه، خلصت</button>`}
      <a class="btn btn-ghost btn-sm" href="#/rec/${bookId}/${ch}" style="margin-top:10px">${icon('pen')} ${chapterRefs.length ? `عندك ${ar(chapterRefs.length)} تأمل — أضف كمان` : 'أضف تأملك'}</a>
      ${lukaHtml(lk, b, ch)}
    </div>

    <div class="chnav">
      ${prev ? `<a class="btn btn-ghost btn-sm" href="#/read/${prev.book}/${prev.ch}">${icon('chevronRight')} السابق</a>` : ''}
      ${next ? `<a class="btn btn-ghost btn-sm" href="#/read/${next.book}/${next.ch}">التالي ${icon('chevronLeft')}</a>` : ''}
    </div>
    <p class="tiny center" style="color:var(--dim);margin-top:20px">النص: ترجمة فان دايك ١٨٦٥ — ملف eBible.org المعلن ملك عام</p>

    <div class="sheet-wrap" id="vsheet">
      <div class="sheet">
        <div class="grab"></div>
        <div class="vref" id="sv-ref"></div>
        <div class="vtext" id="sv-text"></div>
        <div class="colors">
          ${COLORS.map(c => `<button class="dot ${c.k}" data-c="${c.k}" aria-label="${c.label}"></button>`).join('')}
        </div>
        <input id="sv-note" placeholder="اكتب سطر جنب الآية (اختياري)" style="width:100%;background:var(--card-2);border:1px solid var(--line);border-radius:11px;padding:11px 13px;font-size:13px;outline:none;margin-bottom:12px">
        <div class="acts">
          <button class="btn btn-gold btn-sm" id="sv-save">${icon('bookmark')} احفظ في الدفتر</button>
          <button class="btn btn-ghost btn-sm" id="sv-copy">${icon('share')} انسخ</button>
        </div>
        <a class="btn btn-ghost btn-sm" id="sv-reflect" style="margin-top:10px">${icon('pen')} أضف تأمل على الآية</a>
      </div>
    </div>
  `;

  const sheet = view.querySelector('#vsheet');
  const svRef = view.querySelector('#sv-ref');
  const svText = view.querySelector('#sv-text');
  const svNote = view.querySelector('#sv-note');
  let cur = { v: 0, text: '' };

  const paintDots = (color) => {
    view.querySelectorAll('.dot').forEach(dt => dt.classList.toggle('on', dt.dataset.c === color));
  };

  view.querySelectorAll('.scripture .v').forEach(el => {
    el.addEventListener('click', () => {
      const n = Number(el.dataset.v);
      cur = { v: n, text: verses[n - 1] };
      const sv = findSave(`${bookId}.${ch}.${n}`);
      svRef.textContent = refName(bookId, ch, n);
      svText.textContent = cur.text;
      svNote.value = sv ? (sv.note || '') : '';
      paintDots(sv ? (sv.color || 'g') : '');
      view.querySelector('#sv-reflect').setAttribute('href', `#/rec/${bookId}/${ch}/${n}`);
      sheet.classList.add('open');
    });
  });

  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.classList.remove('open'); });
  view.querySelectorAll('.dot').forEach(dt => {
    dt.onclick = () => {
      paintDots(dt.dataset.c);
      haptic(6);
    };
  });

  view.querySelector('#sv-save').onclick = async () => {
    const color = (view.querySelector('.dot.on') || {}).dataset?.c || 'g';
    const id = `${bookId}.${ch}.${cur.v}`;
    await saveVerse({ id, book: bookId, ch, v: cur.v, text: cur.text, color, note: svNote.value.trim(), source: 'reader' });
    const el = view.querySelector(`.scripture .v[data-v="${cur.v}"]`);
    if (el) el.dataset.color = color;
    haptic(12);
    toast('اتحفظت في الدفتر');
    sheet.classList.remove('open');
  };
  view.querySelector('#sv-copy').onclick = async () => {
    const text = `«${cur.text}»\n${refName(bookId, ch, cur.v)} — SIRAJ`;
    try { await navigator.clipboard.writeText(text); toast('اتنسخت'); }
    catch (e) { toast('مش قادر أنسخ'); }
  };

  const markBtn = view.querySelector('#markdone');
  if (markBtn) markBtn.onclick = () => {
    const res = markRead(bookId, ch);
    const p = store.data.pos[res.testament];
    const adv = p && p.book === bookId && p.ch === ch ? advancePlan(res.testament) : null;
    haptic(14);
    if (adv && adv.finishedBook && adv.book) toast(`خلصت ${bookInfo(adv.finishedBook).name} — كمّلنا بـ${bookInfo(adv.book).name}`);
    else toast('تمام — اتسجل في تقدمك');
    renderReading(view, bookId, ch);
  };

  const undoBtn = view.querySelector('#markundo');
  if (undoBtn) undoBtn.onclick = () => {
    unmarkRead(bookId, ch);
    haptic(10);
    toast('اتشالت العلامة');
    renderReading(view, bookId, ch);
  };

  const fsbtn = view.querySelector('#fsbtn');
  const sizebar = view.querySelector('#sizebar');
  fsbtn.onclick = () => {
    const open = sizebar.style.display === 'none';
    sizebar.style.display = open ? 'flex' : 'none';
  };
  sizebar.querySelectorAll('button').forEach(btn => {
    btn.onclick = () => {
      store.data.fs = Number(btn.dataset.s);
      persist();
      document.documentElement.style.setProperty('--fs', String([0.86, 0.94, 1, 1.1, 1.22][store.data.fs]));
      sizebar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
    };
  });
}
