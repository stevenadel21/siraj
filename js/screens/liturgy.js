import { icon, toast } from '../lib/ui.js?v=424';
import { esc, ar } from '../lib/format.js?v=424';
import { tocButton, openToc } from '../lib/toc.js?v=424';
import { todayReadings, todayGospel, liturgicalNow, openReading, openAllSheet } from '../lib/readings.js?v=424';
import { goToVerse } from '../lib/search.js?v=424';
import { versePool, dayOfYear } from '../lib/verse.js?v=424';
import { mountPartsNav } from '../lib/partsnav.js?v=424';

/* القداس: ليستة الصفوف زي شاشته — هيرو + خمس صفوف، مش تابات */
export const PARTS = [
  { id: 'bakour_baker', name: 'رفع بخور باكر', sub: 'صلاة البداية في النهار', art: 'thurible', file: '10_bakour_baker' },
  { id: 'haml', name: 'الحمل', sub: 'صلاة الحمل', art: 'altar', file: '20_haml' },
  { id: 'basili', name: 'القداس الباسيلي', sub: 'على طريقة القديس باسيليوس', art: 'basil', file: '30_basili' },
  { id: 'ghirighori', name: 'القداس الغريغوري', sub: 'على طريقة القديس غريغوريوس', art: 'gregory', file: '40_ghirighori' },
];


/* الأرقام بين قوسين لازم تفضل في مكانها وسط العربي: نعزلها بـbdi،
/* فراغ الاسم: خط ذهبي منقّط، مش أقواس. التسمية بتتغيّر حسب صاحب الاسم.
   والنجمة اللي في المصدر بتتشال لأنها علامة تحرير مش نص. */
function nameBlank(label) {
  return `<span class="nm-blank" role="text" aria-label="${esc(label)}"></span>`;
}
function nameLabelsOf(pt) {
  const main = pt.id === 'basili-164' ? 'اسمك' : 'اسم البطريرك';
  const out = [];
  String(pt.text_ar || '').replace(/\{\{(NAME|NAME_BISHOP)\}\}/g, (m, k) => {
    out.push(k === 'NAME_BISHOP' ? 'اسم الأسقف' : main);
    return m;
  });
  return { main, order: out };
}
/* العربي: الرمز نفسه بيقول صاحبه */
function fmtAr(t, pt) {
  const L = nameLabelsOf(pt);
  return esc(String(t || ''))
    .replace(/\{\{NAME_BISHOP\}\}/g, () => nameBlank('اسم الأسقف'))
    .replace(/\{\{NAME\}\}/g, () => nameBlank(L.main))
    .replace(/\*/g, '')
    .replace(/&quot;([^&]*?)&quot;/g, '<bdi>«$1»</bdi>')
    .replace(/&quot;/g, '\u00AB')
    .replace(/\((\d+)\)/g, '<bdi>($1)</bdi>');
}
/* القبطي: «(...)» بياخد نفس الفراغات بالترتيب، وبس لو العربي فيه رموز أسماء */
function fmtCop(t, pt) {
  const L = nameLabelsOf(pt);
  const base = esc(String(t || ''))
    .replace(/\*/g, '')
    .replace(/&quot;([^&]*?)&quot;/g, '<bdi>«$1»</bdi>')
    .replace(/&quot;/g, '\u00AB')
    .replace(/\((\d+)\)/g, '<bdi>($1)</bdi>');
  if (!L.order.length) return base;
  let i = 0;
  return base.replace(/\(\s*(?:\.{2,}|…)\s*\)/g, () => nameBlank(L.order[Math.min(i++, L.order.length - 1)]));
}
function fmtText(t) {
  return esc(String(t || ''))
    .replace(/\*/g, '')
    .replace(/&quot;([^&]*?)&quot;/g, '<bdi>«$1»</bdi>')
    .replace(/&quot;/g, '\u00AB')
    .replace(/\((\d+)\)/g, '<bdi>($1)</bdi>');
}

/* صور المتكلمين: بتتحط في assets/liturgy/ بالأسماء دي، وأول ما الملفات تبقى موجودة
   نغيّر SPEAKER_ART_READY لـ true — مفيش صورة بديلة ولا أيقونة فاضية تتنشر. */
const SPEAKER_ART_READY = true;
const SPEAKER_ART = {
  priest: 'assets/liturgy/sp-priest.webp',
  deacon: 'assets/liturgy/sp-deacon.webp',
  people: 'assets/liturgy/sp-people.webp',
};

const cache = {};
async function partData(file) {
  if (cache[file]) return cache[file];
  const res = await fetch(`data/liturgy/${file}.json`);
  cache[file] = await res.json();
  return cache[file];
}

export function renderLiturgy(view) {
  view.innerHTML = `
    <div class="lt-hero">
      <a class="hero-btn hero-home" href="#/" aria-label="الرئيسية">${icon('home')}</a>
      <span class="lt-orn2" aria-hidden="true"><i></i><b>✝</b><i></i></span>
      <div class="hero-txt">
        <h1>القداس</h1>
        <span class="lt-orn" aria-hidden="true"><i></i><b>+</b><i></i></span>
        <p>صلوات مقدسة .. لحياة أَقدس</p>
      </div>
    </div>

    <!-- آية اليوم على ورقة ملفوفة زي شاشته -->
    <figure class="lt-scroll" id="lt-scroll">
      <div class="sc-in">
        <div class="sc-top">
          <span class="sc-lab"><i class="sc-sp" aria-hidden="true">✦</i>آية اليوم</span>
          <span class="sc-ico" aria-hidden="true">${icon('bookOpen')}</span>
        </div>
        <p class="sc-v" id="sc-v">…</p>
        <div class="sc-foot">
          <span class="sc-orn" aria-hidden="true"><i></i><b>✝</b><i></i></span>
          <span class="sc-ref" id="sc-ref"></span>
        </div>
      </div>
    </figure>

    <!-- قراءات النهاردة وإنجيله في بلوك واحد: التاريخ، الشرائح، وسطر الإنجيل اللي بيفتح المقطع -->
    <section class="lt-reads" id="lt-reads" hidden>
      <div class="lr-head"><b>قراءات النهاردة</b><span id="lr-date"></span></div>
      <div class="rd-bar" id="lr-chips"></div>
      <button class="lr-gospel" id="lr-gospel" hidden><span id="lr-gref"></span><i aria-hidden="true">⌄</i></button>
      <div class="lr-passage" id="lr-passage" hidden>
        <p class="lg-v" id="lr-v"></p>
        <button class="lg-open" id="lr-open">افتح في الإنجيل</button>
      </div>
    </section>

    <div class="lt-list">
      ${PARTS.map(p => `
        <a class="lt-row" href="#/liturgy/${p.id}" data-p="${p.id}">
          <span class="lt-art" style="background-image:url('assets/scenes/liturgy/${p.art}.webp')"></span>
          <span class="lt-txt"><b>${esc(p.name)}</b><span>${esc(p.sub)}</span></span>
          <span class="lt-chev">${icon('chevronRight')}</span>
        </a>`).join('')}

      <a class="lt-row lt-info" href="#/liturgy/info" id="lt-info-row">
        <span class="lt-art lt-art-ico">${icon('bookOpen')}</span>
        <span class="lt-txt"><b>معلومات عن القداس</b><span>الصلوات اللي بنعرضها وترتيبها</span></span>
        <span class="lt-chev">${icon('chevronRight')}</span>
      </a>
    </div>
    <p class="tiny center" style="color:var(--dim);margin-top:16px">النصوص من كتب الطقس القبطي الأرثوذكسي المتداولة</p>
  `;

  // قراءات النهاردة وإنجيلها: بلوك واحد فوق الليستة، وبيترسم بعد الرسم عشان اليوم ميتأخرش
  mountReadsBlock(view);

  // آية اليوم: من نفس مصدر آية الرئيسية، بس باختيار تاني عشان متتكررش بنفس الكلمات
  versePool().then((list) => {
    if (!view.isConnected || !list || !list.length) return;
    const n = list.length;
    const home = dayOfYear() % n;
    let i = (dayOfYear() * 5 + 7) % n;
    if (i === home) i = (i + 1) % n;
    const v = list[i];
    const pv = view.querySelector('#sc-v');
    const pr = view.querySelector('#sc-ref');
    if (pv) pv.textContent = `«${v.t}»`;
    if (pr) pr.textContent = `${v.book || ''} ${ar(v.c)}:${ar(v.v)}`.trim();
  }).catch(() => {});

  // صف «معلومات عن القداس» مش جاهز: مش زرار ومش بيعمل حاجة لما تدوس عليه
}


/* قراءات النهاردة وإنجيل النهاردة في بلوك واحد: التاريخ، شرائح القراءات،
   وسطر ذهبي هادي بيقول الإنجيل ومرجعه ويفتح المقطع في مكانه.
   الكارت ده بياخد مكان الاتنين القديمين عشان أول صف قداس يفضل ظاهر فوق شريط التبويبات. */
const GOSPEL_FOLDED = 4;
async function mountReadsBlock(view) {
  const box = view.querySelector('#lt-reads');
  if (!box) return;
  let data = null, g = null;
  try { data = await todayReadings(liturgicalNow()); } catch (e) {}
  try { g = await todayGospel(liturgicalNow()); } catch (e) {}
  if (!box.isConnected || (!data && !g)) return;

  const dateEl = box.querySelector('#lr-date');
  if (dateEl) dateEl.textContent = (data && data.day && data.day.c) || (g && g.coptic) || '';

  // شرائح القراءات: القداس الأول، وبعدها «كل القراءات»
  const chipsEl = box.querySelector('#lr-chips');
  const items = (data && data.items) || [];
  if (chipsEl && items.length) {
    const mass = items.filter(it => (it.meta && it.meta.svc) === 'قداس' || it.label === 'النبوات');
    const shown = mass.length ? mass : items;
    chipsEl.innerHTML = shown.map(it => {
      const ps = it.passages || [];
      const ref = ps.length ? ps.map(p => ar(String(p[2] || '').replace(/^(\d+)\s*:\s*/, '$1: '))).join(' + ') : '';
      return `<button class="rd-chip" data-rd="${esc(it.key)}">${esc(it.label)}${ref ? ` · <bdi dir="ltr">${esc(ref)}</bdi>` : ''}</button>`;
    }).join('') + `<button class="rd-chip rd-all" id="lr-all">كل القراءات · ${ar(items.length)}</button>`;
    chipsEl.querySelectorAll('[data-rd]').forEach(b => {
      b.onclick = () => { const it = items.find(x => x.key === b.getAttribute('data-rd')); if (it) openReading(it); };
    });
    const all = chipsEl.querySelector('#lr-all');
    if (all) all.onclick = () => openAllSheet(items, `قراءات ${(data.day && data.day.w) || ''} ${(data.day && data.day.c) || ''}`.trim());
  } else if (chipsEl) {
    chipsEl.remove();
  }

  // سطر الإنجيل: المرجع دايماً ظاهر، والدوسة بتفتح المقطع في مكانه
  const gline = box.querySelector('#lr-gospel');
  const gref = box.querySelector('#lr-gref');
  const passage = box.querySelector('#lr-passage');
  const all = (g && g.verses) || [];
  if (gline && g && g.display) {
    gref.textContent = `إنجيل النهاردة · ${ar(g.display)}`;
    gline.hidden = false;
    gline.onclick = () => {
      const open = passage.hidden;
      passage.hidden = !open;
      gline.classList.toggle('is-open', open);
    };
    const head = all.slice(0, GOSPEL_FOLDED);
    const rest = all.slice(GOSPEL_FOLDED);
    const vs = v => `<b>${ar(v[0])}</b> ${esc(v[1])}`;
    const vEl = box.querySelector('#lr-v');
    if (vEl) {
      vEl.innerHTML = all.length
        ? `${head.map(vs).join(' ')}${rest.length ? ` <span id="lr-rest" hidden>${rest.map(vs).join(' ')}</span>` : ''}`
        : '';
      if (rest.length) {
        const more = document.createElement('button');
        more.className = 'lg-more-line';
        more.id = 'lr-more';
        more.innerHTML = 'اقرأ المقطع كامل <span aria-hidden="true">⌄</span>';
        more.onclick = () => { const r = box.querySelector('#lr-rest'); if (r) r.hidden = false; more.remove(); };
        vEl.insertAdjacentElement('afterend', more);
      }
    }
    const openBtn = box.querySelector('#lr-open');
    if (openBtn) openBtn.onclick = () => goToVerse(g.book, g.ch, g.from || 1);
  } else if (gline) {
    gline.remove();
  }

  box.hidden = false;
}

/* معلومات عن القداس: بس اللي إحنا شايلينه فعلاً — الأربع صلوات ووصف كل واحدة بترتيبها.
   مفيش مواعيد ولا شروح من عندنا. */
export function renderLiturgyInfo(view) {
  view.innerHTML = `
    <div class="rtop rtop-hour">
      <a class="iconbtn" href="#/liturgy" aria-label="رجوع">${icon('chevronLeft')}</a>
      <div class="ttl"><b>معلومات عن القداس</b><span>اللي التطبيق شايله</span></div>
    </div>
    <section class="lt-rhead" style="margin:18px 0 14px">
      <b>الصلوات الأربع</b>
      <span>بترتيب عرضها في التطبيق، وكل واحدة بتفتح نصها</span>
    </section>
    <div class="lt-list" style="margin-top:0">
      ${PARTS.map((p, i) => `
        <a class="lt-row" href="#/liturgy/${p.id}">
          <span class="lt-art" style="background-image:url('assets/scenes/liturgy/${p.art}.webp')"></span>
          <span class="lt-txt"><b>${esc(p.name)}</b><span>${esc(p.sub)}</span></span>
          <span class="lt-chev">${icon('chevronRight')}</span>
        </a>`).join('')}
    </div>
    <section class="lt-pending" style="margin-top:18px">
      <p class="tiny" style="margin:0">بنعرض النصوص زي ما هي من كتب الطقس القبطي الأرثوذكسي المتداولة، من غير شرح من عندنا.</p>
    </section>`;
}

/* قارئ الطقس: كل جزء بمتكلمه بالاسم، والقبطي بحروف عربية تحت العربي */
export async function renderRite(view, id) {
  if (id === 'info') { renderLiturgyInfo(view); return; }
  const p = PARTS.find(x => x.id === id);
  if (!p) {
    view.innerHTML = `
      <div class="rtop rtop-hour">
        <a class="iconbtn" href="#/liturgy" aria-label="رجوع">${icon('chevronLeft')}</a>
        <div class="ttl"><b>القداس</b><span>معلومات</span></div>
      </div>
      <section class="lt-pending">
        <p><b>معلومات عن القداس</b> لسه مش جاهزة. مش بنكتب شرح من عندنا.</p>
        <p class="tiny muted">الطريق اللي هنمشي فيه: دورة «طقس القداس» من الكلية الإكليريكية بالقاهرة، منشورة على موقع الأنبا تكلا.</p>
      </section>`;
    return;
  }

  view.innerHTML = `
    <div class="rtop rtop-hour">
      <a class="iconbtn" href="#/liturgy" aria-label="رجوع">${icon('chevronLeft')}</a>
      <div class="ttl"><b>${esc(p.name)}</b><span>القداس</span></div>
      ${tocButton('lt-toc', 'محتويات القداس')}
    </div>
    <div id="lt-body"><p class="tiny center muted" style="margin-top:20px">بيحمّل…</p></div>`;

  const body = view.querySelector('#lt-body');
  let d;
  try { d = await partData(p.file); } catch (e) {
    body.innerHTML = `<section class="lt-pending"><p>النص مش راضي يحمّل. جرّب تاني بعد شوية.</p></section>`;
    return;
  }
  if (!body || !body.isConnected) return;

  const parts = d.parts || [];
  if (!parts.length) {
    body.innerHTML = `
      <section class="lt-pending">
        <p><b>${esc(p.name)}:</b> النص الكامل مش جاهز بعد. مش بنحط نص مش متأكدين منه.</p>
        <p class="tiny muted">${esc((d.source_note || '').slice(0, 220))}</p>
      </section>`;
    return;
  }

  const head = `
    <div class="lt-rhead">
      <b>${esc(d.title_ar || p.name)}</b>
      <span>${ar(parts.length)} جزء · ${ar((d.coverage && d.coverage.with_coptic_arabic) || 0)} بالقبطي</span>
    </div>`;

  const html = parts.map(pt => {
    // اسم كلاس المتكلم هو اللي الستايل بيعرفه. مفتاح الشعب في البيانات «congregation»
    // والستايل عنده «people»، فبنترجم بينهم هنا بدل ما نعيد تسمية الستايل.
    const spKey = pt.speaker_key === 'congregation' ? 'people' : pt.speaker_key;
    const sp = pt.speaker_key ? `<span class="lp-sp sp-${spKey}">${esc(pt.speaker || '')}</span>` : '';
    // لو عنوان الجزء هو نفسه إشارة المتكلم، مش بنكررها مرتين في نفس الكارت
    const rub = (pt.rubric_ar && pt.rubric_ar.trim() !== (pt.title_ar || '').trim())
      ? `<p class="lp-rubric">${fmtText(pt.rubric_ar)}</p>` : '';
    /* الموسم: نسختين من نفس الأوشية (بابه/طوبه وطوبه/بؤونه) بيتفرّقوا بالسطر ده،
       وبيغني عن سطر الإرشاد لأنه هو هو نفس المعلومة */
    const sub = pt.season_ar
      ? `<p class="lp-rubric lp-season">${fmtText(pt.season_ar)}</p>`
      : rub;
    const cop = pt.text_coptic_arabic ? `<p class="lp-cop">${fmtCop(pt.text_coptic_arabic, pt)}</p>` : '';
    /* عنوان اتحطّ في خانة النص في المصدر: بيتعرض كعنوان مش كنص صلاة،
       ولو هو نفسه عنوان الكارت مش بنكرره */
    const isHead = pt.kind === 'heading';
    const sameAsTitle = String(pt.text_ar || '').trim() === String(pt.title_ar || '').trim();
    const artSrc = SPEAKER_ART_READY && spKey ? SPEAKER_ART[spKey] : null;
    const art = artSrc ? `<img class="lp-art" src="${artSrc}" alt="" width="72" height="72" loading="lazy">` : '';
    // لون المتكلم على الكارت كله، مش على الشريحة بس
    return `<article class="lp${spKey ? ' lp-' + spKey : ''}" id="${esc(pt.id)}">
      <div class="lp-head"><div class="lp-hd">${sp}<b class="lp-title">${esc(pt.title_ar || '')}</b></div>${art}</div>
      ${sub}
      ${isHead
        ? (sameAsTitle ? '' : `<p class="lp-heading">${fmtAr(pt.text_ar, pt)}</p>`) + cop
        : (pt.text_coptic_arabic && pt.text_ar
          ? `<div class="lp-cols"><p class="lp-ar">${fmtAr(pt.text_ar, pt)}</p>${cop}</div>`
          : `<p class="lp-ar">${fmtAr(pt.text_ar, pt)}</p>${cop}`)}
    </article>`;
  }).join('');

  const foot = `
    <section class="lt-pending" style="margin-top:22px">
      <p class="tiny" style="margin:0">${esc((d.proofing_note && d.proofing_note.summary_ar) || '')}</p>
      ${d.source_url ? `<p class="tiny muted" style="margin:8px 0 0">المصدر: <span style="word-break:break-all">${esc(d.source_url)}</span></p>` : ''}
    </section>`;

  body.innerHTML = head + html + foot;

  /* فهرس القداس: ١٢٦ جزء كتير على شيت مسطح، فبنجمّعهم بمجموعات متتالية
     بنفس العنوان — نفس ترتيب المصدر، من غير أي دمج أو إعادة ترتيب. */
  const groups = [];
  for (const pt of parts) {
    const t = (pt.title_ar || '').trim();
    if (!t) continue;
    const last = groups[groups.length - 1];
    if (last && last.raw === t) last.count += 1;
    else {
      /* عناوين المصدر ساعات بتبقى إشارة متكلم («يقول الشماس») مش اسم جزء،
         فبنسمّي الجزء بأول كلماته هو — من غير أي صياغة من عندنا. */
      const cue = /^(و?ثم\s*)?(يقول|ويقول|وتقول|ثم يقول)/.test(t);
      groups.push({ id: pt.id, raw: t, label: cue ? partLabel(pt) : t, count: 1 });
    }
  }
  // شريط التنقل جوه القداس: مجموعات الأجزاء الحقيقية بترتيب المصدر، والضغط بينقلك للجزء
  const firstPart = view.querySelector('.lp');
  if (firstPart && groups.length > 1) {
    const nav = mountPartsNav(view, groups.map(g => ({ id: g.id, label: g.label })), { ariaLabel: 'أجزاء القداس', before: firstPart, arrows: true });
    if (nav) { const prev = window.__screenCleanup; window.__screenCleanup = () => { try { nav.destroy(); } catch (e) {} if (prev) prev(); }; }
  }

  const tocBtn = view.querySelector('#lt-toc');
  if (tocBtn) tocBtn.onclick = () => openToc(groups, 'محتويات ' + p.name);
}

/* اسم الجزء جوه المجموعة: أول كلمات نصه، مش عنوان مخترع */
function partLabel(pt) {
  const t = String(pt.text_ar || '').replace(/\s+/g, ' ').trim();
  return t.length > 38 ? t.slice(0, 38) + '…' : (t || (pt.title_ar || 'جزء'));
}
