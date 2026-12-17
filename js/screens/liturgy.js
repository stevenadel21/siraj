import { icon, toast } from '../lib/ui.js?v=322';
import { esc, ar } from '../lib/format.js?v=322';
import { tocButton, openToc } from '../lib/toc.js?v=322';
import { mountReadingsBar } from '../lib/readings.js?v=322';

/* القداس: ليستة الصفوف زي شاشته — هيرو + خمس صفوف، مش تابات */
export const PARTS = [
  { id: 'bakour_baker', name: 'رفع بخور باكر', sub: 'صلاة البداية في النهار', art: 'thurible', file: '10_bakour_baker' },
  { id: 'haml', name: 'الحمل', sub: 'صلاة الحمل', art: 'altar', file: '20_haml' },
  { id: 'basili', name: 'القداس الباسيلي', sub: 'على طريقة القديس باسيليوس', art: 'basil', file: '30_basili' },
  { id: 'ghirighori', name: 'القداس الغريغوري', sub: 'على طريقة القديس غريغوريوس', art: 'gregory', file: '40_ghirighori' },
];


/* الأرقام بين قوسين لازم تفضل في مكانها وسط العربي: نعزلها بـbdi،
   والنجمة اللي في المصدر بتتشال لأنها علامة تحرير مش نص. */
function fmtText(t) {
  return esc(String(t || ''))
    .replace(/\*/g, '')
    .replace(/&quot;([^&]*?)&quot;/g, '<bdi>«$1»</bdi>')
    .replace(/&quot;/g, '\u00AB')
    .replace(/\((\d+)\)/g, '<bdi>($1)</bdi>');
}

const cache = {};
async function partData(file) {
  if (cache[file]) return cache[file];
  const res = await fetch(`data/liturgy/${file}.json`, { cache: 'force-cache' });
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
        <p>صلوات مقدسة .. لحياة أَقدس</p>
      </div>
    </div>

    <div class="rd-block rd-lt" id="rd-block" hidden>
      <div class="rd-lab" id="rd-lab"></div>
      <div class="rd-bar" id="rd-bar"></div>
    </div>

    <div class="lt-list">
      ${PARTS.map(p => `
        <a class="lt-row" href="#/liturgy/${p.id}" data-p="${p.id}">
          <span class="lt-art" style="background-image:url('assets/scenes/liturgy/${p.art}.webp')"></span>
          <span class="lt-txt"><b>${esc(p.name)}</b><span>${esc(p.sub)}</span></span>
          <span class="lt-chev">${icon('chevronLeft')}</span>
        </a>`).join('')}

      <a class="lt-row lt-info" href="#/liturgy/info" id="lt-info-row">
        <span class="lt-art lt-art-ico">${icon('bookOpen')}</span>
        <span class="lt-txt"><b>معلومات عن القداس</b><span>مواعيد، ترتيب، ومعاني الصلوات</span></span>
        <span class="lt-soon">قريبًا</span>
      </a>
    </div>
    <p class="tiny center" style="color:var(--dim);margin-top:16px">النصوص من كتب الطقس القبطي الأرثوذكسي المتداولة</p>
  `;

  // قراءات النهاردة: فوق الليستة على طول، وبتترسم بعد الرسم عشان اليوم ميتأخرش
  mountReadingsBar(view);

  const info = view.querySelector('#lt-info-row');
  if (info) info.onclick = (e) => {
    e.preventDefault();
    toast('معلومات عن القداس لسه بتتجهّز — مش بنكتب معلومة مش متأكدين منها');
  };
}

/* قارئ الطقس: كل جزء بمتكلمه بالاسم، والقبطي بحروف عربية تحت العربي */
export async function renderRite(view, id) {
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
    const sp = pt.speaker_key ? `<span class="lp-sp sp-${pt.speaker_key}">${esc(pt.speaker || '')}</span>` : '';
    const rub = pt.rubric_ar ? `<p class="lp-rubric">${fmtText(pt.rubric_ar)}</p>` : '';
    const cop = pt.text_coptic_arabic ? `<p class="lp-cop">${fmtText(pt.text_coptic_arabic)}</p>` : '';
    return `<article class="lp" id="${esc(pt.id)}">
      <div class="lp-head">${sp}<b class="lp-title">${esc(pt.title_ar || '')}</b></div>
      ${rub}
      <p class="lp-ar">${fmtText(pt.text_ar)}</p>
      ${cop}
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
    if (last && last.label === t) last.count += 1;
    else groups.push({ id: pt.id, label: t, count: 1 });
  }
  const tocBtn = view.querySelector('#lt-toc');
  if (tocBtn) tocBtn.onclick = () => openToc(groups, 'محتويات ' + p.name);
}

/* اسم الجزء جوه المجموعة: أول كلمات نصه، مش عنوان مخترع */
function partLabel(pt) {
  const t = String(pt.text_ar || '').replace(/\s+/g, ' ').trim();
  return t.length > 38 ? t.slice(0, 38) + '…' : (t || (pt.title_ar || 'جزء'));
}
