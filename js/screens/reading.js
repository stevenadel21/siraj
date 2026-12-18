import { dailyLine } from '../lib/voice.js?v=425';
import { icon, toast, haptic } from '../lib/ui.js?v=425';
import { ar, esc, ordinal, noTashkeel, ya } from '../lib/format.js?v=425';
import { bookInfo, booksByTestament, getChapter, loadMeta, refName } from '../lib/bible.js?v=425';
import { lukaFor } from '../lib/luka.js?v=425';
import { fathersFor, feedFor, myLikes, setLike, ourAudio, reportReflection } from '../lib/reflections.js?v=425';
import { verseList } from '../lib/readings.js?v=425';
import { store, isRead, markRead, unmarkRead, advancePlan, advancePlanPastRead, saveVerse, findSave, persist, applyPrefs, FONTS, hideRemoteReflection } from '../lib/state.js?v=425';
import { shareVerseCard } from '../lib/card.js?v=425';
import { warmChapter, verbatimFor } from '../lib/explain.js?v=425';
import { takeFindTarget } from '../lib/search.js?v=425';
import { mountPartsNav } from '../lib/partsnav.js?v=425';

function coversText(covers) {
  const c = [...(covers || [])].map(Number).filter(n => n >= 1).sort((a, b) => a - b);
  if (c.length < 2) return '';
  const contiguous = c.every((n, i) => i === 0 || n === c[i - 1] + 1);
  if (!contiguous) return c.map(n => ar(n)).join('، ');
  if (c.length === 2) return `${ar(c[0])} و${ar(c[1])}`;
  return `${ar(c[0])}–${ar(c[c.length - 1])}`;
}

/* الرسالة اللي بتظهر لو الأصحاح مالوش تفسير — بدل مكان فاضي الزرار بيوَدّي عليه */
const LUKA_NONE = `<div class="luka-none"><b>تفسير الأصحاح لسه مش متاح للإصحاح ده</b>
  <span class="small">بنضيفه من مصدر مكتوب، ومش بنكتب تفسير من عندنا. اللي متاح دلوقتي بيظهر في الأصحاحات اللي ليها تفسير.</span></div>`;

function lukaHtml(lk, b, ch) {
  if (!lk) return '';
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
  // مفيش بيانات للسفر (أو الملف ماوصلش) — بنعرض القناة بدل ما البلوك يختفي
  return `<div class="luka">${head}
    <p class="tiny muted" style="margin:0 0 11px">التفسير على قناة ${esc(lk.channelName)} — دوّر على الإصحاح ده هناك.</p>
    <a class="btn btn-ghost btn-sm" href="${esc(lk.search)}" target="_blank" rel="noopener">${icon('play')} افتح القناة</a>
  </div>`;
}

const COLORS = [
  { k: 'g', hex: '#C89A3E', label: 'ذهبي' },
  { k: 'gr', hex: '#4E7A57', label: 'أخضر' },
  { k: 'b', hex: '#3E6486', label: 'أزرق' },
  { k: 'w', hex: '#8A7A63', label: 'دافي' },
];

const FS = [0.86, 0.94, 1, 1.1, 1.22];

function pageOfVerse(pages, v) {
  let idx = 0;
  for (let i = 0; i < pages.length; i++) if (pages[i].firstVerse && pages[i].firstVerse <= v) idx = i;
  return idx;
}


// ---- أسئلة نهاية الإصحاح (اختيارية بالكامل) ----
// ملف الأسئلة بيتقرأ مباشرة باسم السفر: أي سفر ملفه موجود بيشتغل لوحده،
// وأي سفر لسه ملفه مش موجود بيرجع null من غير أي خطأ.
const quizCache = new Map();
async function loadQuiz(bookId, ch) {
  try {
    let data = quizCache.get(bookId);
    if (data === undefined) {
      const r = await fetch(`data/quizzes/${bookId}.json`, { cache: 'no-cache' });
      // 404 مؤقت (النشر لسه بيوصل) مايتحفظش في الكاش — بنحاول تاني المرة الجاية
      if (!r.ok) return null;
      data = await r.json();
      quizCache.set(bookId, data);
    }
    if (!data) return null;
    const arr = (data.chapters || [])[ch - 1];
    return Array.isArray(arr) && arr.length ? arr : null;
  } catch (e) { return null; }
}

function quizHtml(qs) {
  return `<div class="quiz" id="quiz-box" hidden>
      <p class="qz-h">أسئلة الإصحاح</p>
      <div class="quiz-in">
        ${qs.map((q, i) => `<div class="qz" data-i="${i}">
          <p class="qz-q">${esc(q.q)}</p>
          <div class="qz-opts">${q.choices.map((c, j) => `<button class="qz-o" data-j="${j}"><span class="qz-m"></span><span class="qz-t">${esc(c)}</span></button>`).join('')}</div>
          <p class="qz-a"></p>
        </div>`).join('')}
        <p class="qz-note">الأسئلة اختيارية — لو مش عايز تجاوب، كمّل عادي.</p>
      </div>
    </div>`;
}

export async function renderReading(view, bookId, ch, range) {
  warmChapter(bookId, ch); // بنجهّز شرح الأصحاح في الخلفية من غير ما يستنى
  let b = bookInfo(bookId);
  // لو فهرس الأسفار لسه ماوصلش (أول فتحة أو الشبكة قطعت) بنحاول تاني قبل ما نقول مش موجود
  if (!b) { try { await loadMeta(); } catch (e) {} b = bookInfo(bookId); }
  let verses = [];
  try { verses = await getChapter(bookId, ch); } catch (e) { console.error(e); }
  if (!b || !verses.length) {
    const n = Number(ch);
    const outOfRange = b && n >= 1 && n > (b.chapters || 0);
    const title = !b ? 'مش لاقيين السفر ده' : outOfRange ? 'الإصحاح ده مش موجود' : 'الإصحاح مش جاهز';
    const body = !b
      ? 'يمكن اللينك قديم أو فيه غلطة. افتح السفر من الرئيسية واختار الإصحاح.'
      : outOfRange
        ? `كتاب ${esc(b.name)} فيه ${ar(b.chapters)} إصحاح بس.`
        : 'محتاج نت وصل مرة واحدة عشان نحمّل النص.';
    view.innerHTML = `<div class="pagehead"><h1>${title}</h1>
        <p class="small muted">${body}</p></div>
      <div style="padding:0 20px;display:grid;gap:9px">
        ${!b || outOfRange ? '' : `<button class="btn btn-gold" id="retry-read">${icon('undo')} جرّب تاني</button>`}
        <a class="btn btn-ghost" href="#/">رجوع للرئيسية</a></div>`;
    const rb = view.querySelector('#retry-read');
    if (rb) rb.onclick = () => renderReading(view, bookId, ch);
    return;
  }
  const d = store.data;
  const key = `${bookId}.${ch}`;
  const showTashkeel = d.tashkeel !== false;
  const savedMap = new Map(store.saves.filter(s => s.book === bookId && s.ch === ch).map(s => [s.v, s]));
  const chapterRefs = store.reflections.filter(r => r.book === bookId && r.ch === ch);
  const refVerses = new Set(chapterRefs.filter(r => r.verse).map(r => r.verse));
  const done = isRead(bookId, ch);
  /* أبونا لوقا بيتجاب في الخلفية: الإصحاح مينفعش يستنى كارت فيديو */
  const lk = null;
  // التنقل بيكمل لآخر سفر وآول سفر اللي بعده، مش بيقف على حدود السفر
  const siblings = booksByTestament(b.testament);
  const bi = siblings.findIndex(x => x.id === bookId);
  const prevBook = bi > 0 ? siblings[bi - 1] : null;
  const nextBook = bi >= 0 && bi < siblings.length - 1 ? siblings[bi + 1] : null;
  const prev = ch > 1 ? { book: bookId, ch: ch - 1 }
    : (prevBook ? { book: prevBook.id, ch: prevBook.chapters } : null);
  const next = ch < b.chapters ? { book: bookId, ch: ch + 1 }
    : (nextBook ? { book: nextBook.id, ch: 1 } : null);

  /* المدى: «٢٦,٢٧,٤٥» أو «٢٦-٢٧». القراية المعيّنة بتتعرض بأرقامها الحقيقية —
     لو رقّمناها ١،٢،٣ يبقى بنقول للمستخدم أرقام غلط وهو مطمن. */
  const picked = range ? verseList(`${ch}:${String(range).replace(/-/g, '-')}`) : null;
  // مدى مش موجود في الإصحاح ده (لينك قديم أو غلط): بنرجع للإصحاح كامل بدل صفحة فاضية
  const inRange = picked ? picked.filter(v => v >= 1 && v <= verses.length) : null;
  const nums = (inRange && inRange.length) ? inRange : verses.map((_, i) => i + 1);
  const texts = nums.map(v => esc(showTashkeel ? verses[v - 1] : noTashkeel(verses[v - 1])).replace(/\n/g, '<br>'));
  const ranged = !!(inRange && inRange.length);

  /* عنوان المقطع المعيّن: «المزمور ١٠٥: ٢٦، ٢٧، ٤٥» — القارئ لازم يعرف إنه
     بيقرا تعيين الكنيسة، مش الإصحاح كله، وباب جانبه يفتح الإصحاح لو حب */
  const rangeLabel = nums.join('، ');
  const headHtml = `<div class="chapter-head">
      <div class="crosses">✧ ✝ ✧</div>
      <div class="bk">${esc(b.full || b.name)}</div>
      <div class="nm">${ranged
        ? `المقطع <span class="chapnum">${esc(rangeLabel)}</span>`
        : `الأصحاح <span class="chapnum">${ordinal(ch)}</span>`}</div>
      <div class="rule"></div>
      ${ranged
        ? `<a class="ce ce-full" href="#/read/${bookId}/${ch}">افتح الإصحاح كامل</a>`
        : `<button class="mark-read${done ? ' on' : ''}" id="mark-read">${done ? `${icon('check')} مقروء` : 'علّم كمقروء'}</button>`}
      <div class="chapend chapend-top">
        <a class="ce" href="#/rec/${bookId}/${ch}">${icon('pen')} قل تأملك</a>
        <button class="ce ce-t" type="button">${icon('lamp')} التفسير</button>
      </div>
      ${(() => { const l = dailyLine('chapter', store.data.name); return l ? `<p class="rd-hello">${esc(l)}</p>` : ''; })()}
    </div>`;

  const endStateHtml = (isDone) => isDone
    ? `<div class="t" style="color:var(--gold);font-weight:600">خلصت الإصحاح ده ✓</div>
           <div class="t small">${next ? `اللي بعده ${esc(b.name)} ${ar(next.ch)}` : 'ده آخر إصحاح في السفر'}</div>
           <button class="btn btn-ghost btn-sm" id="markundo">شيل علامة الإكمال</button>`
    : `<div class="t">خلصت الإصحاح؟ علّمه علشان يتحفظ في تقدمك</div>
           <button class="btn btn-gold btn-sm" id="markdone">${icon('check')} أيوه، خلصت</button>`;

  const endnote = `<div class="endnote">
      ${endStateHtml(done)}
      <a class="btn btn-ghost btn-sm" href="#/rec/${bookId}/${ch}" style="margin-top:10px">${icon('pen')} ${chapterRefs.length ? `عندك ${ar(chapterRefs.length)} تأمل — أضف كمان` : 'أضف تأملك'}</a>
      ${lk ? lukaHtml(lk, b, ch) : ''}
    </div>

    ${ranged ? '' : `<div class="chnav">
      ${prev ? `<a class="btn btn-ghost btn-sm" href="#/read/${prev.book}/${prev.ch}">${icon('chevronRight')} السابق</a>` : ''}
      ${next ? `<a class="btn btn-ghost btn-sm" href="#/read/${next.book}/${next.ch}">التالي ${icon('chevronLeft')}</a>` : ''}
    </div>`}
    <p class="tiny center" style="color:var(--dim);margin-top:18px">النص: ترجمة فان دايك ١٨٦٥ — ملف eBible.org المعلن ملك عام</p>`;

  d.last = { book: bookId, ch };
  persist();

  document.body.classList.add('paged');
  document.body.classList.add('bare');
  view.classList.add('paged');

  const verseSpans = texts.map((t, i) =>
    `<span class="v" data-v="${nums[i]}"><span class="n">${ar(nums[i])}</span>${t} </span>`).join('');

  const folio = `<div class="folio" aria-hidden="true">
      <i class="dash"></i><span>${esc(b.name)} ${ar(ch)}</span><i class="dash"></i>
    </div>`;

  view.innerHTML = `
    <div class="rhead">
      <button class="rdchip rdchip-bk" type="button" id="chip-bk" aria-label="اختيار السفر"><span class="cv">${esc(b.name)}</span><span class="car">${icon('chevronDown')}</span></button>
      <button class="rdchip rdchip-ch" type="button" id="chip-ch" aria-label="اختيار الإصحاح"><span class="cv">${ar(ch)}</span><span class="car">${icon('chevronDown')}</span></button>
      <a class="fschip srchip" href="#/search" aria-label="بحث">${icon('search')}</a>
      <button class="fschip" id="fsbtn" aria-label="حجم الخط"><span style="font-size:20px;line-height:1;white-space:nowrap;font-weight:700;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif">أ<span style="font-size:11px;opacity:.85;margin-inline-start:1px">+</span></span></button>
    </div>
    <div id="sizebar" class="sizes" style="display:none">
      ${[0, 1, 2, 3, 4].map(i => `<button data-s="${i}" class="${d.fs === i ? 'on' : ''}">${['ص', 'ص+', 'م', 'م+', 'ك'][i]}</button>`).join('')}
    </div>
    <div id="facebar" class="sizes faces" style="display:none">
      ${FONTS.map(f => `<button data-face="${f.id}" class="${(d.font || 'naskh') === f.id ? 'on' : ''}" style="font-family:${f.css}">${f.label}</button>`).join('')}
    </div>

    <div class="desk">
      <div class="rd-hero" id="rd-head">${headHtml}</div>
      <div class="paper" id="paper">
        <div class="paper-under" aria-hidden="true"></div>
        <div class="paper-scroll" id="pscroll">
          <div class="scripture ${showTashkeel ? '' : 'no-tashkeel'}">${verseSpans}</div>
          ${folio}
          <div class="endnote">
            <div class="chapend">
              <a class="ce" href="#/rec/${bookId}/${ch}">قل تأملك</a>
              <button class="ce ce-t" type="button">التفسير</button>
            </div>
            <span id="endstate" style="display:contents">${endStateHtml(done)}</span>
            <div id="luka-slot" data-nav="التفسير">${lk ? lukaHtml(lk, b, ch) : LUKA_NONE}</div>
            <div id="fathers-slot"></div>
            <div id="feed-slot"></div>
            <div class="myrefs feed" id="rd-refs">
              <div class="myrefs-h" id="feed-h">تأملاتك${chapterRefs.length ? ` · ${ar(chapterRefs.length)}` : ''}</div>
              ${chapterRefs.map(r => `<a class="myref own" href="#/rec/${bookId}/${ch}${r.verse ? '/' + r.verse : ''}">
                <span class="fr-item-t">${r.kind === 'voice' ? 'تسجيل صوتي' + (r.dur ? ` · ${Math.round(r.dur)} ث` : '') : esc((r.text || '').slice(0, 220))}</span>
                <span class="fr-item-f"><span class="fr-name">أنت${r.verse ? ' · ' + esc(refName(bookId, ch, r.verse)) : ''}</span></span>
              </a>`).join('')}
              <a class="myref-add" href="#/rec/${bookId}/${ch}">${icon('pen')} اكتب أو سجّل تأملك على الإصحاح ده</a>
            </div>
            <div class="chapend chapend-quiz">
              <button class="ce ce-q" type="button" id="quiz-btn">${icon('book')} الأسئلة</button>
            </div>
            <div id="quiz-slot" data-nav="الأسئلة"></div>

            <div class="chnav">
              ${prev ? `<a class="btn btn-ghost btn-sm" href="#/read/${prev.book}/${prev.ch}">${icon('chevronRight')} السابق</a>` : ''}
              ${next ? `<a class="btn btn-ghost btn-sm" href="#/read/${next.book}/${next.ch}">التالي ${icon('chevronLeft')}</a>` : ''}
            </div>
          </div>

          <p class="tiny center colophon">النص: ترجمة فان دايك ١٨٦٥ — ملف eBible.org المعلن ملك عام</p>
        </div>
        <div class="paper-grain" aria-hidden="true"></div>
        <div class="paper-gutter" aria-hidden="true"></div>
      </div>
    </div>

    <div class="sheet-wrap" id="vsheet">
      <div class="sheet">
        <div class="grab"></div>
        <div class="vref" id="sv-ref"></div>
        <div class="vtext" id="sv-text"></div>
        <a class="btn btn-gold" id="sv-explain" style="height:54px;font-size:16px;font-weight:700;justify-content:center;margin:2px 0 6px">${icon('book')} مش فاهم؟ اشرحهولي</a>
        <p class="sv-explain-hint">شرح بالعامية المصرية، وأقوال من آباء الكنيسة بمصادرها</p>
        <div class="colors">
          ${COLORS.map(c => `<button class="dot ${c.k}" data-c="${c.k}" aria-label="${c.label}"></button>`).join('')}
        </div>
        <input id="sv-note" placeholder="اكتب سطر جنب الآية (اختياري)" style="width:100%;background:var(--card-2);border:1px solid var(--line);border-radius:11px;padding:11px 13px;font-size:13px;outline:none;margin-bottom:12px">
        <div class="acts">
          <button class="btn btn-ghost btn-sm" id="sv-share">${icon('share')} مشاركة كصورة</button>
          <button class="btn btn-ghost btn-sm" id="sv-bm">${icon('bookmark')} علامة</button>
        </div>
        <div class="sv-kinds" id="sv-kinds" hidden>
          <button type="button" data-k="square">مربع ١:١</button>
          <button type="button" data-k="story">ستوري ٩:١٦</button>
        </div>
        <div class="acts" style="margin-top:8px">
          <button class="btn btn-ghost btn-sm" id="sv-save">${icon('pen')} احفظ في الدفتر</button>
          <button class="btn btn-ghost btn-sm" id="sv-copy">${icon('copy')} انسخ</button>
        </div>
        <a class="btn btn-ghost btn-sm" id="sv-reflect" style="margin-top:10px">${icon('pen')} أضف تأمل على الآية</a>
      </div>


    </div>
  `;

  // لو جاي من البحث: بننزل على الآية ونعلّمها
  try {
    const find = takeFindTarget();
    if (find && String(find.book) === String(bookId) && Number(find.chapter) === Number(ch)) {
      setTimeout(() => {
        const el = view.querySelector(`.scripture .v[data-v="${Number(find.verse)}"]`);
        if (el) {
          el.classList.add('find');
          el.scrollIntoView({ block: 'center' });
        }
      }, 120);
    }
  } catch (e) {}

  /* شريط تنقل داخل الإصحاح: الأجزاء الحقيقية اللي الإصحاح فيها فعلاً —
     العنوان، النص، التفسير، تأملاتك، الأسئلة — واللي مش موجود مابيتحطش. */
  (() => {
    const desk = view.querySelector('.desk');
    if (!desk) return;
    const items = [];
    // بنحط الجزء بس لو فيه محتوى فعلي على الشاشة — قسم فاضي مش هدف للضغط
    const add = (id, label) => {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().height > 24) items.push({ id, label });
    };
    add('paper', 'النص');
    add('luka-slot', 'التفسير');
    add('rd-refs', 'تأملاتك');
    if (items.length > 1) {
      // الشريط جوه حاوية التمرير نفسها: بيثبت فوقها، والهيدر بيمر تحته بدل ما يتغطى
      const nav = mountPartsNav(view, items, { ariaLabel: 'أجزاء الإصحاح', host: desk, before: desk.firstElementChild, scroller: desk });
      if (nav) { const prev = window.__screenCleanup; window.__screenCleanup = () => { try { nav.destroy(); } catch (e) {} if (prev) prev(); }; }
    }
  })();

  const pscroll = view.querySelector('#pscroll');

  lukaFor(bookId, ch, b.name).then((lkData) => {
    const slot = view.querySelector('#luka-slot');
    // مفيش تفسير للأصحاح؟ بنقولها بالعربي مكان ما الزرار بيوَدّي، مش بنسيب مكان فاضي
    if (slot) slot.innerHTML = lkData ? lukaHtml(lkData, b, ch) : LUKA_NONE;
  }).catch(() => {});

  /* الإصحاح اللي قبله واللي بعده بيتنزّلوا في وقت الفراغ */
  const prefetch = () => {
    [prev, next].forEach((t) => { if (t) getChapter(t.book, t.ch).catch(() => {}); });
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(prefetch, { timeout: 2500 });
  else setTimeout(prefetch, 1200);
  const sheet = view.querySelector('#vsheet');
  const svRef = view.querySelector('#sv-ref');
  const svText = view.querySelector('#sv-text');
  const svNote = view.querySelector('#sv-note');
  let cur = { v: 0, text: '' };
  let scrollTimer = 0;

  // ---- الألوان والتأملات والضغط على الآية ----
  const decorate = () => {
    pscroll.querySelectorAll('.scripture .v').forEach(el => {
      const n = Number(el.dataset.v);
      const sv = savedMap.get(n);
      if (sv) el.dataset.color = sv.color || 'g';
      if (refVerses.has(n)) el.classList.add('has-ref');
      el.addEventListener('click', () => {
        cur = { v: n, text: verses[n - 1] };
        const s = findSave(`${bookId}.${ch}.${n}`);
        svRef.textContent = refName(bookId, ch, n);
        svText.textContent = cur.text;
        svNote.value = s ? (s.note || '') : '';
        paintDots(s ? (s.color || 'g') : '');
        view.querySelector('#sv-reflect').setAttribute('href', `#/rec/${bookId}/${ch}/${n}`);
        sheet.classList.add('open');
      });
    });

    // ---- الفهرس: أسفار ← إصحاحات ----
    // بيركب على body مش جوه الصفحة، لأن صفحة القراءة فيها transforms
    // وبتكسر position:fixed لو حطيناها جوه.
    document.querySelectorAll('.idx-wrap').forEach(x => x.remove());
    const idxWrap = document.createElement('div');
    idxWrap.className = 'idx-wrap';
    idxWrap.id = 'idx';
    idxWrap.hidden = true;
    idxWrap.innerHTML = `<div class="idx-card">
        <header class="idx-h">
          <b id="idx-title">اختر الإصحاح</b>
          <button class="idx-x" id="idx-close" aria-label="قفل">${icon('close')}</button>
        </header>
        <div class="idx-tabs" id="idx-tabs">
          <button type="button" data-t="1">العهد القديم</button>
          <button type="button" data-t="2">العهد الجديد</button>
        </div>
        <div class="idx-body" id="idx-body"></div>
      </div>`;
    document.body.appendChild(idxWrap);
    const idxBody = idxWrap.querySelector('#idx-body');
    const idxTitle = idxWrap.querySelector('#idx-title');
    const firstOf = t => (booksByTestament(t)[0] || {}).id;
    const lastSel = {};
    let selTest = (bookInfo(bookId) || {}).testament || 2;
    let selBook = bookId;
    const drawPick = () => {
      idxWrap.querySelectorAll('#idx-tabs button').forEach(btn => {
        const t = Number(btn.dataset.t);
        btn.classList.toggle('on', t === selTest);
        btn.onclick = () => {
          selTest = t;
          if (!booksByTestament(selTest).some(x => x.id === selBook)) {
            const cur = bookInfo(bookId);
            selBook = (cur && cur.testament === selTest) ? bookId : (lastSel[selTest] || firstOf(selTest));
          }
          drawPick();
        };
      });
      const list = booksByTestament(selTest);
      const info = bookInfo(selBook);
      idxBody.innerHTML = `
        <div class="idx-books">${list.map(b2 =>
          `<button type="button" class="idx-book${b2.id === selBook ? ' on' : ''}" data-b="${b2.id}">${esc(b2.name)}</button>`).join('')}</div>
        ${info ? `<div class="idx-sel"><b>${esc(info.name)}</b><span class="ct">${ar(info.chapters)} إصحاح</span></div>
          <div class="idx-grid">${Array.from({ length: info.chapters }, (_, i) => i + 1)
            .map(n => `<a class="idx-ch${info.id === bookId && n === ch ? ' on' : ''}" href="#/read/${info.id}/${n}">${n}</a>`).join('')}</div>` : ''}`;
      idxBody.scrollTop = 0;
      idxBody.querySelectorAll('.idx-book').forEach(bt => {
        bt.onclick = () => { selBook = bt.dataset.b; lastSel[selTest] = selBook; drawPick(); };
      });
      idxBody.querySelectorAll('.idx-ch').forEach(a => {
        a.onclick = () => { idxWrap.hidden = true; };
      });
    };
    const openPick = (focusCh) => {
      const info = bookInfo(bookId) || {};
      selTest = info.testament || 2;
      selBook = bookId;
      lastSel[selTest] = bookId;
      drawPick();
      idxWrap.hidden = false;
      if (focusCh) setTimeout(() => {
        const el = idxBody.querySelector('.idx-sel');
        if (el) el.scrollIntoView({ block: 'start' });
      }, 70);
    };
    const chipBk = view.querySelector('#chip-bk');
    if (chipBk) chipBk.onclick = () => openPick(false);
    const chipCh = view.querySelector('#chip-ch');
    if (chipCh) chipCh.onclick = () => openPick(true);
    const idxClose = idxWrap.querySelector('#idx-close');
    if (idxClose) idxClose.onclick = () => { idxWrap.hidden = true; };
    if (idxWrap) idxWrap.onclick = (e) => { if (e.target === idxWrap) idxWrap.hidden = true; };
    if (idxBody) idxBody.onclick = (e) => {
      const a = e.target.closest('.idx-ch');
      if (a) idxWrap.hidden = true;
    };

    // الأسئلة بقت جزء من الإصحاح: بتتحمّل وتظهر لوحدها، مفيش زرار بيفتحها
    view.querySelectorAll('.ce-t').forEach(b => { b.onclick = () => {
      const lkEl = view.querySelector('#luka-slot');
      if (lkEl) lkEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }; });
    // «الأسئلة»: بتفتح نفسها بنفسها. لو البيانات لسه ماوصلتش بنجيبها وقت الضغط،
    // ولو مفيش أسئلة للإصحاح بنقول كده بالعربي بدل ما الزرار يعمل ولا حاجة
    const quizBtn = view.querySelector('#quiz-btn');
    if (quizBtn) quizBtn.onclick = async () => {
      const open = (box) => { box.hidden = false; box.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      try {
        let box = view.querySelector('#quiz-box');
        if (!box) { await mountQuiz(); box = view.querySelector('#quiz-box'); }
        if (!box) { toast('الأسئلة لسه مش جاهزة للإصحاح ده'); return; }
        open(box);
      } catch (e) {
        toast('الأسئلة لسه مش جاهزة للإصحاح ده');
      }
    };

    // تأمل الآباء (مثبّت فوق) + تأملات الناس مرتبة باللايكات
    {
      const fs = pscroll.querySelector('#fathers-slot');
      // القايمة العامة لتأملات الناس اتشالت: التأملات على الجهاز وبس،
      // فمفيش تأمل حد تاني يظهر هنا ولا لايكات ولا إبلاغ
      const fd = null;

      const openFather = (f) => {
        document.querySelectorAll('.fr-sheet-wrap').forEach(x => x.remove());
        const wrap = document.createElement('div');
        wrap.className = 'fr-sheet-wrap';
        const pat = (f.kind || 'patristic') !== 'original';
        const isSum = pat && !!f.paraphrase;
        const title = isSum ? 'ملخّص من فكر الأب' : (pat ? 'من كلام الآباء' : 'تأمل');
        const sheetBy = pat
          ? `${f.father ? `<b>${esc(f.father)}</b>` : ''}${f.father && f.source ? ' · ' : ''}${f.source ? esc(f.source) : ''}`
          : `${f.source ? esc(f.source) : 'من إعداد التطبيق'}`;
        const note = isSum ? `<p class="fr-note">ده ملخّص بكلامنا لفكر الأب، مش كلامه الحرفي.</p>` : '';
        wrap.innerHTML = `<div class="fr-sheet" role="dialog" aria-modal="true">
          <header class="fr-sheet-h"><b>${title}</b><button class="fr-sheet-x" aria-label="قفل">${icon('close')}</button></header>
          <div class="fr-sheet-body">
            <p class="fr-sheet-text">${esc(f.text)}</p>
            ${note}
            <p class="fr-sheet-by">${sheetBy}</p>
          </div>
        </div>`;
        wrap.querySelector('.fr-sheet-x').onclick = () => wrap.remove();
        wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
        document.body.appendChild(wrap);
      };

      if (fs) {
        Promise.all([fathersFor(bookId, ch), verbatimFor(bookId, ch).catch(() => null)]).then(([f, v]) => {
          if (!fs.isConnected) return;
          if (!f && !v) return;
          const parts = [];

          // ١) كلام حرفي بمصدره لو موجود
          if (v) {
            parts.push(`<div class="myrefs fathers">
              <div class="myrefs-h">من كلام الآباء</div>
              <div class="fr-card fr-verbatim">
                <span class="fr-text">${esc(v.text)}</span>
                <span class="fr-by"><b>${esc(v.father || '')}</b>${v.work ? ' · ' + esc(v.work) : ''}</span>
                ${v.url ? `<a class="fr-src" href="${esc(v.url)}" target="_blank" rel="noopener">المصدر</a>` : ''}
              </div>
            </div>`);
          }

          // ٢) الملخّص دايمًا موسوم إنه ملخّص، مش كلام الأب
          if (f) {
            const isPatristic = (f.kind || 'patristic') !== 'original';
            const isSum = isPatristic && !!f.paraphrase;
            const head = isSum ? 'ملخّص من فكر الأب' : (isPatristic ? 'من كلام الآباء' : 'تأمل');
            const byLine = isPatristic
              ? `${f.father ? `<b>${esc(f.father)}</b>` : ''}${f.father && f.source ? ' · ' : ''}${f.source ? esc(f.source) : ''}`
              : `${f.source ? esc(f.source) : 'من إعداد التطبيق'}`;
            const note = isSum ? `<span class="fr-note">ملخّص بكلامنا لفكر الأب، مش كلامه الحرفي.</span>` : '';
            parts.push(`<div class="myrefs fathers${isPatristic ? '' : ' appmade'}${v ? ' under' : ''}">
              <div class="myrefs-h">${head}</div>
              <button class="fr-card" type="button">
                <span class="fr-text fr-clamp">${esc(f.text)}</span>
                ${note}
                <span class="fr-by">${byLine}</span>
              </button>
            </div>`);
          }

          fs.innerHTML = parts.join('');
          const card = fs.querySelector('button.fr-card');
          if (card) card.onclick = () => openFather(f);
        }).catch(() => {});
      }

      if (fd) {
        feedFor(bookId, ch).then(async list => {
          if (!fd.isConnected) return;
          if (!list.length) {
            // مفيش تأملات لسه: بنسيب دعوة باسمه بدل قسم فاضي
            const listEl0 = pscroll.querySelector('#feed-list');
            if (listEl0) {
              const y = ya(store.data.name);
              listEl0.innerHTML = `<p class="small muted" style="margin:10px 2px 0">لسه مفيش تأملات على الأصحاح ده${y ? ` ${y}` : ''} — اكتب أول واحد.</p>`;
            }
            return;
          }
          const mine = await myLikes(list.map(r => r.id)).catch(() => new Set());
          const listEl = pscroll.querySelector('#feed-list');
          if (!listEl) return;
          listEl.innerHTML = list.map(r => {
            // الصوت بيتشغّل بس لو من مخزننا إحنا
            const audio = ourAudio(r.audio_url);
            const voice = !!audio;
            const textPart = esc(String(r.body || '').slice(0, 220));
            const play = voice
              ? `<button class="fr-play" type="button" data-audio="${esc(audio)}" aria-label="اسمع التأمل"><span class="fr-play-i">${icon('play')}</span><span class="fr-play-l">${textPart || 'تسجيل صوتي'}</span></button>`
              : textPart;
            const liked = mine.has(r.id);
            return `<div class="fr-item">
              <span class="fr-item-t${voice ? ' voice' : ''}">${play}</span>
              <div class="fr-item-f">
                <span class="fr-name">${esc(r.display_name || 'بدون اسم')}</span>
                ${r.newschema ? '' : `<button class="fr-like${liked ? ' on' : ''}" type="button" data-id="${esc(r.id)}" aria-label="لايك">
                  <span class="fr-heart">♥</span><span class="fr-n">${ar(Number(r.like_count) || 0)}</span>
                </button>
                <button class="fr-rep" type="button" data-rep="${esc(r.id)}" aria-label="إبلاغ عن التأمل">إبلاغ</button>`}
              </div>
            </div>`;
          }).join('');
          const h = pscroll.querySelector('#feed-h');
          if (h) h.textContent = `تأملاتك وتأملات الناس · ${ar(list.length + chapterRefs.length)}`;
          // تسجيل صوتي في القايمة: بيتسمع هنا على طول بدل ما يبقى كلمة من غير حاجة وراها
          let audioNow = null;
          listEl.querySelectorAll('.fr-play').forEach(btn => {
            btn.onclick = () => {
              const src = btn.dataset.audio;
              if (!src) return;
              if (audioNow && audioNow.dataset.src === src && !audioNow.el.paused) {
                audioNow.el.pause();
                audioNow.btn.querySelector('.fr-play-i').innerHTML = icon('play');
                return;
              }
              if (audioNow) { try { audioNow.el.pause(); } catch (e) {} audioNow.btn.querySelector('.fr-play-i').innerHTML = icon('play'); }
              const el = new Audio(src);
              const b = btn;
              el.onended = () => { b.querySelector('.fr-play-i').innerHTML = icon('play'); };
              el.onerror = () => { toast('التسجيل مش راضي يفتح'); b.querySelector('.fr-play-i').innerHTML = icon('play'); };
              b.querySelector('.fr-play-i').innerHTML = icon('pause');
              el.play().catch(() => { toast('التسجيل مش راضي يفتح'); b.querySelector('.fr-play-i').innerHTML = icon('play'); });
              audioNow = { el, btn: b, dataset: { src } };
            };
          });
          // الإبلاغ: سببه بيتسجل على السيرفر، والتأمل بيتخفي عند الجهاز ده على طول
          listEl.querySelectorAll('.fr-rep').forEach(btn => {
            btn.onclick = () => {
              const id = btn.dataset.rep;
              if (!id) return;
              const sheet = document.createElement('div');
              sheet.className = 'cfx';
              sheet.innerHTML = `<div class="cfx-box">
                  <b>إبلاغ عن التأمل</b>
                  <p>اختار السبب — التأمل هيختفي من عندك على طول.</p>
                  <button class="btn btn-ghost btn-sm" data-why="مسيء">مسيء</button>
                  <button class="btn btn-ghost btn-sm" data-why="إعلان أو سبام" style="margin-top:8px">إعلان أو سبام</button>
                  <button class="btn btn-ghost btn-sm" data-why="غير مناسب" style="margin-top:8px">غير مناسب</button>
                  <button class="btn btn-ghost btn-sm" id="rep-no" style="margin-top:8px">إلغاء</button>
                </div>`;
              document.body.appendChild(sheet);
              const close = () => sheet.remove();
              sheet.querySelector('#rep-no').onclick = close;
              sheet.onclick = e => { if (e.target === sheet) close(); };
              sheet.querySelectorAll('[data-why]').forEach(b => {
                b.onclick = async () => {
                  const why = b.dataset.why;
                  close();
                  hideRemoteReflection(id);
                  const item = btn.closest('.fr-item');
                  if (item) item.remove();
                  toast('اتبلّغ عنه، شكرًا');
                  await reportReflection(id, why).catch(() => false);
                };
              });
            };
          });
          listEl.querySelectorAll('.fr-like').forEach(btn => {
            btn.onclick = async () => {
              const on = !btn.classList.contains('on');
              const n = btn.querySelector('.fr-n');
              const cur = Number(String(n.textContent).replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))) || 0;
              btn.classList.toggle('on', on);
              n.textContent = ar(Math.max(0, cur + (on ? 1 : -1)));
              haptic(8);
              const ok = await setLike(btn.dataset.id, on).catch(() => false);
              if (!ok) {
                btn.classList.toggle('on', !on);
                n.textContent = ar(cur);
                toast('اللايك ماحصلش، جرّب تاني');
              }
            };
          });
        }).catch(() => {});
      }
    }

    // الزرار ده في الهيرو بره #pscroll، فلو ريّحنا الربط على pscroll مش بيتلاقى ومش بيتنفّذ
    const pill = view.querySelector('#mark-read');
    const refreshEnd = () => {
      const box = pscroll.querySelector('#endstate');
      if (!box) return;
      box.innerHTML = endStateHtml(isRead(bookId, ch));
      bindEnd();
    };
    const bindEnd = () => {
      const mb = pscroll.querySelector('#markdone');
      if (mb) mb.onclick = () => {
        const res = markRead(bookId, ch);
        const p = d.pos[res.testament];
        const adv = p && p.book === bookId && p.ch === ch ? advancePlan(res.testament) : null;
        haptic(14);
        if (adv && adv.finishedBook && adv.book) toast(`خلصت ${bookInfo(adv.finishedBook).name} — كمّلنا بـ${bookInfo(adv.book).name}`);
        else toast('تمام — اتسجل في تقدمك');
        renderReading(view, bookId, ch);
      };
      const ub = pscroll.querySelector('#markundo');
      if (ub) ub.onclick = () => {
        unmarkRead(bookId, ch);
        haptic(10);
        toast('اتشالت العلامة');
        renderReading(view, bookId, ch);
      };
    };
    bindEnd();
    if (pill) pill.onclick = () => {
      const wasDone = isRead(bookId, ch);
      if (wasDone) {
        unmarkRead(bookId, ch);
        haptic(10);
        toast('اتشالت العلامة');
      } else {
        const res = markRead(bookId, ch);
        advancePlanPastRead(res.testament);
        haptic(14);
        toast('اتعلّم مقروء ✓');
      }
      // بنغيّر الزرار نفسه بس: إعادة رسم الصفحة كانت بترجّع مكان القراءة لفوق
      const nowDone = !wasDone;
      pill.classList.toggle('on', nowDone);
      pill.innerHTML = nowDone ? `${icon('check')} مقروء` : 'علّم كمقروء';
      refreshEnd();
    };
  };

  // ---- موضع القراءة: أول آية باينة فوق ----
  const verseAtTop = () => {
    const top = pscroll.getBoundingClientRect().top + 8;
    let found = 1;
    for (const el of pscroll.querySelectorAll('.scripture .v')) {
      const r = el.getClientRects()[0];
      if (!r) continue;
      if (r.bottom > top) { found = Number(el.dataset.v); break; }
    }
    return found;
  };

  const savePos = () => {
    const v = verseAtTop();
    if (!d.pagePos) d.pagePos = {};
    if (d.pagePos[key] !== v) { d.pagePos[key] = v; persist(); }
    // آخر آية كان عندها، عشان كارت «كمّل من حيث وقفت» يقولها بالظبط
    if (v && d.last && d.last.book === bookId && d.last.ch === ch && d.last.v !== v) { d.last.v = v; persist(); }
  };

  const restorePos = () => {
    const want = d.pagePos && d.pagePos[key];
    if (!want || want <= 1) return;
    const el = pscroll.querySelector(`.scripture .v[data-v="${want}"]`);
    if (!el) return;
    const off = el.getBoundingClientRect().top - pscroll.getBoundingClientRect().top;
    pscroll.scrollTop = Math.max(0, pscroll.scrollTop + off - 14);
  };

  const paintDots = (color) => {
    view.querySelectorAll('.dot').forEach(dt => dt.classList.toggle('on', dt.dataset.c === color));
  };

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
    pscroll.querySelectorAll(`.scripture .v[data-v="${cur.v}"]`).forEach(el => { el.dataset.color = color; });
    haptic(12);
    toast('اتحفظت في الدفتر');
    sheet.classList.remove('open');
  };
  view.querySelector('#sv-copy').onclick = async () => {
    const text = `«${cur.text}»\n${refName(bookId, ch, cur.v)} — SIRAJ`;
    try { await navigator.clipboard.writeText(text); toast('اتنسخت'); }
    catch (e) { toast('مش قادر أنسخ'); }
  };
  view.querySelector('#sv-explain').onclick = () => {
    location.hash = `#/explain/${bookId}/${ch}/${cur.v || 1}`;
  };

  view.querySelector('#sv-share').onclick = () => {
    const k = view.querySelector('#sv-kinds');
    k.hidden = !k.hidden;
  };
  view.querySelectorAll('#sv-kinds button').forEach(b => {
    b.onclick = async () => {
      const kind = b.dataset.k;
      toast('بنجهّز الكارت…');
      try {
        const r = await shareVerseCard(cur.text, refName(bookId, ch, cur.v), kind);
        if (r === 'shared') toast('تمام');
        else if (r === 'saved') toast('اتحفظ في الصور');
        else if (r === 'downloaded') toast('اتنزّل في الصور');
        else if (r === 'failed') toast('مش قادر أحفظ الكارت هنا');
      } catch (e) { toast('مش قادر أعمل الكارت'); }
    };
  });
  view.querySelector('#sv-bm').onclick = async () => {
    const id = `${bookId}.${ch}.${cur.v}`;
    const had = findSave(id);
    const bm = !(had && had.bm);
    await saveVerse({ id, book: bookId, ch, v: cur.v, text: cur.text, color: (had && had.color) || 'g', note: (had && had.note) || '', source: 'reader', bm });
    haptic(10);
    toast(bm ? 'اتحطت علامة على الآية' : 'اتشالت العلامة');
  };

  pscroll.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(savePos, 220);
  }, { passive: true });

  // ---- سحب بين الإصحاحات ----
  // الأهداف بتتحدث كل رندر على dataset، فالـ binding بيتم مرة واحدة للعنصر
  {
    const bk = bookInfo(bookId);
    pscroll.dataset.nav = JSON.stringify({
      b: bookId, c: ch,
      n: bk && ch < bk.chapters ? ch + 1 : 0,
      p: ch > 1 ? ch - 1 : 0,
    });
  }
  if (!pscroll.dataset.swipe) {
    pscroll.dataset.swipe = '1';
    let sx = 0, sy = 0, st = 0, decided = '', active = false;
    const nav = () => { try { return JSON.parse(pscroll.dataset.nav || '{}'); } catch (e) { return {}; } };
    const go = (dx) => {
      const v = nav();
      // السحب لليمين (زي تقليب الكتاب العربي) بيروح للإصحاح اللي بعده، والسحب للشمال بيرجع
      if (dx > 0) {
        if (v.n) { haptic(10); window.__replaceRoute(`#/read/${v.b}/${v.n}`); }
        else toast('ده آخر إصحاح في السفر');
      } else {
        if (v.p) { haptic(10); window.__replaceRoute(`#/read/${v.b}/${v.p}`); }
        else toast('ده أول إصحاح في السفر');
      }
    };
    pscroll.addEventListener('touchstart', (e) => {
      active = false;
      if (e.touches.length !== 1) return;
      if (e.target.closest('a,button,.sheet-wrap.open,.idx-wrap:not([hidden])')) return;
      const t = e.touches[0];
      sx = t.clientX; sy = t.clientY; st = Date.now(); decided = ''; active = true;
    }, { passive: true });
    pscroll.addEventListener('touchmove', (e) => {
      if (!active || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (!decided) {
        // السحب الأفقي لازم يكون واضح جدًا، وإلا بنسيب الصفحة تتزحلق عادي
        if (Math.abs(dx) > 30 && Math.abs(dy) < 12 && Math.abs(dx) > Math.abs(dy) * 3) decided = 'x';
        else if (Math.abs(dy) > 8) { decided = 'y'; active = false; return; }
      }
      if (decided === 'x' && e.cancelable) e.preventDefault();
    }, { passive: false });
    pscroll.addEventListener('touchend', (e) => {
      if (!active) return;
      const t = e.changedTouches && e.changedTouches[0];
      active = false;
      if (!t || decided !== 'x') return;
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.6 || Date.now() - st > 700) return;
      go(dx);
    }, { passive: true });
    pscroll.addEventListener('touchcancel', () => { active = false; }, { passive: true });
  }

  // ---- زووم بالصوابع على النص: بيحرك نفس إعداد حجم الخط ----
  {
    let d0 = 0, base = null, zooming = false;
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    pscroll.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) { d0 = dist(e.touches); base = d.fs; zooming = true; }
    }, { passive: true });
    pscroll.addEventListener('touchmove', (e) => {
      if (!zooming || e.touches.length !== 2 || base === null) return;
      const ratio = dist(e.touches) / (d0 || 1);
      let idx = base + Math.round(Math.log(ratio) / Math.log(1.18));
      idx = Math.max(0, Math.min(FS.length - 1, idx));
      if (idx !== d.fs) {
        d.fs = idx;
        document.documentElement.style.setProperty('--fs', String(FS[d.fs]));
        const bar = view.querySelector('#sizebar');
        if (bar) bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', Number(x.dataset.s) === idx));
      }
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    pscroll.addEventListener('touchend', (e) => {
      if (!zooming) return;
      if (e.touches.length < 2) {
        zooming = false;
        if (base !== null && d.fs !== base) { persist(); haptic(8); }
        base = null;
      }
    }, { passive: true });
  }

  const fsbtn = view.querySelector('#fsbtn');
  const sizebar = view.querySelector('#sizebar');
  const facebar = view.querySelector('#facebar');
  fsbtn.onclick = () => {
    const show = sizebar.style.display === 'none';
    sizebar.style.display = show ? 'flex' : 'none';
    if (facebar) facebar.style.display = show ? 'flex' : 'none';
  };
  if (facebar) facebar.querySelectorAll('button').forEach(btn => {
    btn.onclick = () => {
      store.data.font = btn.dataset.face;
      persist(); applyPrefs();
      facebar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
    };
  });
  sizebar.querySelectorAll('button').forEach(btn => {
    btn.onclick = () => {
      d.fs = Number(btn.dataset.s);
      persist();
      document.documentElement.style.setProperty('--fs', String(FS[d.fs]));
      sizebar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
    };
  });

  // سهمين عايمين على الجانبين للتنقل بين الإصحاحات من غير ما ينزل لآخر الصفحة
  document.querySelectorAll('.chfloat').forEach(x => x.remove());
  const mkFloat = (dir, target) => {
    if (!target) return;
    const b = document.createElement('button');
    b.className = 'chfloat ' + dir;
    b.type = 'button';
    b.setAttribute('aria-label', dir === 'prev' ? 'الإصحاح اللي قبله' : 'الإصحاح اللي بعده');
    b.innerHTML = icon(dir === 'prev' ? 'chevronRight' : 'chevronLeft');
    b.onclick = () => { haptic(8); location.hash = `#/read/${target.book}/${target.ch}`; };
    document.body.appendChild(b);
  };
  mkFloat('prev', prev);
  mkFloat('next', next);

  // اسم السفر الطويل (أخبار الأيام الأول، تسالونيكي الثانية) كان بيتقطع بنقط
  // في شريط القراية على الموبايل — بنصغّر خط الاسم شوية لحد ما يدخل كامل
  const fitBookChip = () => {
    const cv = view.querySelector('#chip-bk .cv');
    if (!cv) return;
    cv.style.fontSize = '';
    let size = parseFloat(getComputedStyle(cv).fontSize) || 19;
    let guard = 0;
    while (size > 15 && cv.scrollWidth > cv.clientWidth + 1 && guard++ < 12) {
      size -= 0.5;
      cv.style.fontSize = size + 'px';
    }
  };

  // الشاشة تفضل صاحية وهو بيقرا (من غير ما يلمسها كل شوية) — لو المتصفح بيدعمها
  const wake = mountWakeLock();

  window.__screenCleanup = () => {
    try { wake.release(); } catch (e) {}
    window.removeEventListener('resize', fitBookChip);
    document.querySelectorAll('.chfloat').forEach(x => x.remove());
    document.body.classList.remove('paged');
    document.body.classList.remove('bare');
    view.classList.remove('paged');
    clearTimeout(scrollTimer);
  };

  const mountQuiz = async () => {
    const slot = pscroll.querySelector('#quiz-slot');
    if (!slot) return;
    const qs = await loadQuiz(bookId, ch);
    if (!qs) return;
    slot.innerHTML = quizHtml(qs);
    slot.querySelectorAll('.qz').forEach(box => {
      const q = qs[Number(box.dataset.i)];
      box.querySelectorAll('.qz-o').forEach(btn => {
        btn.onclick = () => {
          const ok = Number(btn.dataset.j) === q.correct;
          box.querySelectorAll('.qz-o').forEach(x => {
            const j = Number(x.dataset.j);
            x.classList.toggle('right', j === q.correct);
            x.classList.toggle('wrong', x === btn && !ok);
            x.disabled = true;
          });
          const a = box.querySelector('.qz-a');
          a.textContent = ok ? 'صح ✓' : `مش ده — الصح: ${q.choices[q.correct]}`;
          a.className = 'qz-a ' + (ok ? 'ok' : 'no');
        };
      });
    });
  };

  decorate();
  mountQuiz();
  await document.fonts.ready;
  fitBookChip();
  window.addEventListener('resize', fitBookChip);
  restorePos();
}

/* Wake Lock: بنطلبها على شاشة القراية وبنسيبها أول ما يسيبها.
   لو المتصفح مش بيدعمها أو رفض، بنكمل عادي من غير أي كلام. */
function mountWakeLock() {
  let lock = null;
  let wanted = true;
  const ask = async () => {
    if (!wanted || document.visibilityState !== 'visible') return;
    try {
      if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch (e) { lock = null; }
  };
  const onVis = () => {
    // المتصفح بيسيب القفل لما الصفحة تتخفي، فبنطلبه تاني لما ترجع
    if (document.visibilityState === 'visible') ask();
  };
  try { document.addEventListener('visibilitychange', onVis); } catch (e) {}
  ask();
  return {
    release() {
      wanted = false;
      try { document.removeEventListener('visibilitychange', onVis); } catch (e) {}
      try { if (lock) lock.release(); } catch (e) {}
      lock = null;
    },
  };
}
