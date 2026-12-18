import { mountPartsNav } from '../lib/partsnav.js?v=420';
import { icon, ringSvg, toast, haptic } from '../lib/ui.js?v=420';
import { ar, esc, greeting, ya } from '../lib/format.js?v=420';
import { store, HOURS, prayedToday, markPrayed, nextHour, currentHour } from '../lib/state.js?v=420';
import { watchHour } from '../lib/clock.js?v=420';
import { tocButton, openToc } from '../lib/toc.js?v=420';
import { isKept, keep, audioUrl, nextHour as nextAudioHour, audioStatus, clearAudio, prefetchAudio, audioMetered, AUDIO_TOTAL_BYTES } from '../lib/audio-cache.js?v=420';

/* التسجيلات: شباب الأنبا رويس، من tasbeha.org — ملفات على Release في نفس المستودع */
const AUDIO_BASE = 'https://github.com/stevenadel21/siraj/releases/download/agpeya-audio-v1/';
const AUDIO_HOURS = { prime: 1, terce: 1, sext: 1, none: 1, vespers: 1, compline: 1, midnight: 1 };

/* نص الصلاة: النجمة بتتشال، والاقتباس المستقيم بيتحول لمزهرية معزولة
   عشان علامة الاتجاه ما تقلبوش، والأرقام بين قوسين بتتعزل زي باقي الشاشات. */
function bodyText(t) {
  return esc(String(t || ''))
    .replace(/\*/g, '')
    .replace(/&quot;([^&]*?)&quot;/g, '<bdi>«$1»</bdi>')
    .replace(/&quot;/g, '\u00AB')
    .replace(/\(([\d\u0660-\u0669]+)\)/g, '<bdi>($1)</bdi>');
}



/* كل ساعة ليها علامتها: فجر شمس طالعة، الضهر شمس عالية، الغروب شمس غايبة، نص الليل قمر كامل، النوم هلال */
const HOUR_EMBLEM = {
  prime: 'hourPrime', terce: 'hourTerce', sext: 'hourSext', none: 'hourNone',
  vespers: 'hourVespers', compline: 'crescent', midnight: 'hourMidnight',
};

let data = null;
async function agpeyaData() {
  if (data) return data;
  const res = await fetch('data/agpeya.json', { cache: 'force-cache' });
  data = await res.json();
  return data;
}
export function hourMeta(id) {
  return HOURS.find(h => h.id === id) || HOURS[0];
}

export async function renderAgpeya(view) {
  const hours = await agpeyaData();
  const prayed = prayedToday();

  view.innerHTML = `
    <div class="agp-hero hero">
      <a class="hero-btn hero-home" href="#/" aria-label="الرئيسية">${icon('home')}</a>
      <div class="hero-txt">
        <h1>الأجبية</h1>
        <p id="agp-sub"></p>
      </div>
    </div>

    <section class="card center" style="padding:20px 18px">
      <div class="row" style="justify-content:center;gap:16px">
        <span id="agp-ring"></span>
        <div style="text-align:right">
          <div class="small muted" id="agp-state"></div>
          <div style="font-size:17px;font-weight:700" id="agp-now"></div>
          <div class="tiny muted" id="agp-next"></div>
        </div>
      </div>
      <div class="hourchips" style="justify-content:center;margin-top:16px" id="agp-chips">
        ${HOURS.map(h => `<span class="chip" data-h="${h.id}" style="cursor:default">${h.name}</span>`).join('')}
      </div>
    </section>

    <div class="booklist" style="margin-top:16px" id="agp-list">
      ${HOURS.map(h => {
        const d = hours.find(x => x.id === h.id);
        return `<a class="bookitem agp-row" href="#/agpeya/${h.id}" data-h="${h.id}">
          <span class="agp-art"><img class="agp-art-img" loading="lazy" decoding="async" alt="" src="assets/scenes/agpeya/${h.id}.webp"></span>
          <span class="spacer">
            <span class="nm" style="display:block">${esc(d ? d.full : h.name)}</span>
            <span class="ct" style="display:block">${h.time} · ${ar(d ? d.sections.length : 0)} جزء</span>
          </span>
          <span class="nowtag">دلوقتي</span>
          ${prayed.includes(h.id) ? `<span class="done" style="color:var(--gold);opacity:1">${icon('check')}</span>` : ''}
          ${icon('chevronLeft')}
        </a>`;
      }).join('')}
    </div>
    <section class="agp-audio" id="agp-audio">
      <div class="aa-txt"><b id="aa-title">صوت الأجبية على الجهاز</b><span id="aa-sub"></span></div>
      <div class="aa-acts">
        <button class="aa-btn aa-main" id="aa-dl">نزّل</button>
        <button class="aa-btn aa-clear" id="aa-clear" hidden>امسح</button>
      </div>
    </section>

    <p class="tiny center" style="color:var(--dim);margin-top:18px">نصوص الأجبية من الصلوات القبطية الأرثوذكسية المتداولة</p>
  `;

  /* صوت الأجبية: مفيش تنزيل من غير ما حد يطلبه.
     السطر بيقول الكام ساعة والكام ميجا، والزرار بينزّل السبعة في الخلفية لما يتداس. */
  const audioBox = view.querySelector('#agp-audio');
  const audioTitle = view.querySelector('#aa-title');
  const audioSub = view.querySelector('#aa-sub');
  const audioDl = view.querySelector('#aa-dl');
  const audioClear = view.querySelector('#aa-clear');
  const mb = (b) => ar(Math.round(b / (1024 * 1024)));
  const totalMb = mb(AUDIO_TOTAL_BYTES);
  let downloading = false;

  const paintAudio = async () => {
    if (!audioBox || !audioSub) return;
    const st = await audioStatus();
    if (!audioBox.isConnected) return;
    if (downloading) {
      audioTitle.textContent = 'صوت الأجبية على الجهاز';
      audioSub.textContent = `بينزّل… ${ar(st.count)} من ${ar(st.total)} · حوالي ${mb(st.bytes)} ميجا`;
      audioDl.hidden = false; audioDl.disabled = true; audioDl.textContent = 'بيتنزّل…';
      audioClear.hidden = st.count === 0;
      return;
    }
    audioDl.disabled = false;
    if (st.count === 0) {
      audioTitle.textContent = 'نزّل صوت الأجبية على الجهاز';
      audioSub.textContent = `${totalMb} ميجا · السبعة كلهم · يشتغل من غير نت`;
      audioDl.hidden = false; audioDl.textContent = 'نزّل';
      audioClear.hidden = true;
    } else if (st.count >= st.total) {
      audioTitle.textContent = 'صوت الأجبية على الجهاز';
      audioSub.textContent = `السبعة محفوظين · حوالي ${mb(st.bytes)} ميجا`;
      audioDl.hidden = true;
      audioClear.hidden = false;
    } else {
      audioTitle.textContent = 'صوت الأجبية على الجهاز';
      audioSub.textContent = `${ar(st.count)} من ${ar(st.total)} محفوظين · حوالي ${mb(st.bytes)} ميجا`;
      audioDl.hidden = false; audioDl.textContent = 'كمّل التنزيل';
      audioClear.hidden = false;
    }
  };

  const startDownload = async () => {
    if (downloading) return;
    if (audioMetered()) {
      audioSub.textContent = 'الاتصال محدود أو ضعيف — التنزيل بيستنى واي فاي';
      return;
    }
    downloading = true;
    paintAudio();
    try { await prefetchAudio(() => { paintAudio(); }); }
    catch (e) {}
    downloading = false;
    paintAudio();
  };
  if (audioDl) audioDl.onclick = startDownload;
  if (audioClear) audioClear.onclick = async () => {
    audioClear.disabled = true;
    await clearAudio();
    audioClear.disabled = false;
    paintAudio();
  };
  paintAudio();

  const nameLine = () => { const y = ya(store.data.name); return y ? `${greeting()} ${y}` : ''; };
  const navTop = () => {
    const nav = document.querySelector('.nav');
    const r = nav ? nav.getBoundingClientRect() : null;
    return r ? Math.min(window.innerHeight, r.top) : window.innerHeight;
  };

  // الرسم بيتغيّر بالساعة: الصلاة اللي دلوقتي، اللي بعدها، والقايمة
  const paint = (now, next, move) => {
    const done = prayedToday();
    const sub = view.querySelector('#agp-sub');
    if (sub) sub.textContent = [nameLine(), `صلاة النهاردة: ${now.name} · ${now.time}`].filter(Boolean).join(' · ');
    const ring = view.querySelector('#agp-ring');
    if (ring) ring.innerHTML = ringSvg(done.includes(now.id) ? 1 : 0, 62);
    const state = view.querySelector('#agp-state');
    if (state) state.textContent = done.includes(now.id) ? 'صلّيتها النهاردة ✓' : 'صلاة واحدة تكفي نهارك';
    const nowEl = view.querySelector('#agp-now');
    if (nowEl) nowEl.innerHTML = `${esc(now.name)} <span class="tiny muted" style="font-weight:600">${now.time}</span>`;
    const nextEl = view.querySelector('#agp-next');
    if (nextEl) {
      nextEl.textContent = `بعدها ${next.name} · ${next.time}`
        + (done.length ? ` · صلّيت ${ar(done.length)} من ${ar(HOURS.length)} النهاردة` : '');
    }
    view.querySelectorAll('#agp-chips .chip').forEach(c => {
      const id = c.dataset.h;
      c.classList.toggle('on', id === now.id);
      c.classList.toggle('prayed', done.includes(id));
    });
    let row = null;
    view.querySelectorAll('#agp-list .bookitem').forEach(r => {
      const id = r.dataset.h;
      r.classList.toggle('isnow', id === now.id);
      r.classList.toggle('isnext', id === next.id);
      if (id === now.id) row = r;
    });
    if (row && move) {
      const box = row.getBoundingClientRect();
      if (box.top < 0 || box.bottom > navTop()) {
        try { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
      }
    }
    return row;
  };

  const row = paint(currentHour(), nextHour(), false);
  // الشاشة لسه هي اللي معروضة؟ (لو المستخدم غيّر الصفحة قبل ما الرسم يخلص، مابنعملش مؤقّت)
  if (!view.querySelector('#agp-list')) return;
  // الراوتر بينزل على الصلاة الحالية لو مفيش مكان محفوظ للمستخدم
  if (row) window.__scrollTarget = row;
  window.__screenCleanup = watchHour((now, next) => paint(now, next, true));
}

export async function renderHour(view, hourId) {
  const hours = await agpeyaData();
  const h = hours.find(x => x.id === hourId);
  const meta = hourMeta(hourId);
  if (!h) { view.innerHTML = `<div class="pagehead"><h1>الساعة مش موجودة</h1></div>`; return; }
  const prayed = prayedToday().includes(hourId);

  // كل جزء في صندوق ليه عنوانه فوقه وأيقونته — زي صورته
  // كل نوع جزء له أيقونته: كتاب للمقدمة، إيدين للصلاة الربانية، مزمور للهزامير، كنيسة للتسبيح، صليب للإيمان، قنديل للطلبة
  const secIcon = (t) => {
    const x = t || '';
    if (/مقدمة/.test(x)) return 'book';
    if (/الصلاة الربانية|تفضل يا رب|فلتدن وسيلتي/.test(x)) return 'pray';
    if (/صلاة الشكر/.test(x)) return 'sun';
    if (/^من المزمور|^المزمور/.test(x)) return 'scroll';
    if (/الإنجيل|البولس|من إيمان/.test(x)) return 'bookOpen';
    if (/قانون الإيمان|بدء قانون/.test(x)) return 'cross';
    if (/كيرياليسون|قدوس|تقديسات|تسبحة|السلام لك/.test(x)) return 'church';
    if (/طلبة|التحليل/.test(x)) return 'lamp';
    if (/القطع/.test(x)) return 'agpeya';
    if (/هلم نسجد/.test(x)) return 'cross';
    return 'book';
  };
  const sec = (title, body, sid) => {
    const pill = title
      ? `<div class="hcard-t">${icon(secIcon(title))}<span>${esc(title)}</span></div>`
      : '';
    return `<section class="hcard" id="${sid || ''}">${pill}${body}</section>`;
  };
  /* تقسيم المحتوى لأقسام حقيقية: القسم بيفضل قسم، ولو جوّه نصوص معروفة
     (أبانا الذي) بنطلّعها قسم مستقل باسمها — من غير أي تغيير في النص نفسه. */
  /* «أبانا الذي» مابقاش قسم لوحده: كان بيفصل المقدمة عن الصلاة فبيطلع كارت
     اسمه «الصلاة الربانية» ومش فيه الصلاة. القسم واحد باسم الفهرس. */
  const SPLITS = [
    { re: /^\s*التحليل/, label: 'التحليل' },
    { re: /^\s*الختام/, label: 'الختام' },
  ];
  const blocks = [];
  h.sections.forEach((s) => {
    let cur = { title: (s.title || '').trim(), items: [] };
    s.items.forEach((it) => {
      const txt = String(it.t || '');
      const hit = SPLITS.find(x => x.re.test(txt));
      if (hit && cur.items.length) { blocks.push(cur); cur = { title: hit.label, items: [] }; }
      else if (hit && !cur.items.length && !cur.title) cur.title = hit.label;
      cur.items.push(it);
    });
    blocks.push(cur);
  });
  /* خاتمة المزمور «هللويا» بتتطبع سطر لوحده — ردّ، مش آخر آية.
     النص في البيانات بيسيبها في آخره، والريندرر هو اللي بيفصلها. */
  const partHtml = (it) => {
    let t = String(it.t || '');
    let tail = '';
    if (it.k === 'psalm') {
      const m = t.match(/\s*هللويا\.?\s*$/);
      if (m) { tail = 'هللويا.'; t = t.slice(0, m.index).trim(); }
    }
    const head = `<p class="prayer ${it.k === 'psalm' ? 'psalm' : ''}">${bodyText(t)}</p>`;
    return tail ? head + `<p class="prayer hallel">${tail}</p>` : head;
  };
  const sections = blocks.map((s, i) => {
    const body = s.items.map(partHtml).join('');
    return sec(s.title, body, 'hsec-' + i);
  }).join('<div class="hsep"><i></i><b>✝</b><i></i></div>');
  /* الأقسام اللي مالهاش عنوان مش بتتحط في الفهرس — مكانها فاصل، مش قسم */
  const tocItems = blocks.map((s, i) => ({ id: 'hsec-' + i, label: (s.title || '').trim() })).filter(x => x.label);

  view.innerHTML = `
    <div class="hour-top">
      <a class="hour-btn hour-back" href="#/agpeya" aria-label="رجوع">${icon('chevronLeft')}</a>
      <a class="hero-btn hero-home" href="#/" aria-label="الرئيسية">${icon('home')}</a>
      ${tocButton('hour-toc', 'محتويات الصلاة', 'hour-btn hour-toc')}
      <div class="hero-txt">
        <h1>${esc(h.full)}</h1>
        <p>${esc(meta.time)} · من الأجبية القبطية</p>
      </div>
    </div>

    <div class="hour-head">
      <div class="crosses">✧ ✝ ✧</div>
      <div class="hpill">${meta.time}</div>
      <div class="t" id="hour-when"></div>
      ${AUDIO_HOURS[hourId] ? `<div class="hour-listen">
        <div class="hl-top">
          <button class="hl-btn" id="hl-back" aria-label="ارجع ١٥ ثانية">${icon('undo')}</button>
          <button class="hl-btn hl-main" id="hl-play" aria-label="اسمع الساعة" aria-pressed="false">${icon('play')}</button>
          <button class="hl-btn hl-fwd" id="hl-fwd" aria-label="قدّم ١٥ ثانية">${icon('undo')}</button>
          <span class="hl-txt"><b>اسمع الساعة</b><span id="hl-sub">بصوت شباب الأنبا رويس · tasbeha.org</span></span>
        </div>
        <div class="hl-bar" id="hl-bar" role="slider" tabindex="0" aria-label="موضع التشغيل" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0">
          <i id="hl-fill"></i><b id="hl-knob"></b>
        </div>
        <div class="hl-times"><span><bdi id="hl-cur">٠:٠٠</bdi></span><span><bdi id="hl-dur">٠:٠٠</bdi></span></div>
        <audio id="hl-audio" preload="metadata"></audio>
      </div>` : ''}
    </div>

    <div class="hourstrip">
      <b>${esc(h.full)}</b>
      ${tocButton('hs-toc', 'محتويات الصلاة', 'hs-btn')}
    </div>

    <div id="pnav-host"></div>

    ${sections}

    <div class="endnote" style="margin-top:26px">
      ${prayed
        ? `<div class="t" style="color:var(--gold);font-weight:600">صلّيتها النهاردة ✓</div>
           <a class="btn btn-ghost btn-sm" href="#/agpeya">رجوع للأجبية</a>`
        : `<div class="t">خلصت الصلاة؟</div>
           <button class="btn btn-gold btn-sm" id="prayed">${icon('check')} صلّيتها</button>`}
    </div>
    <p class="tiny center" style="color:var(--dim);margin-top:18px">نص الصلاة من الأجبية القبطية</p>
  `;

  // شريط تنقل داخلي بأسماء أجزاء الصلاة الحقيقية (المزامير بأسمائها، والقراءات بمراجعها)
  const pnavHost = view.querySelector('#pnav-host');
  const firstSec = view.querySelector('.hcard');
  if (pnavHost && firstSec) {
    const nav = mountPartsNav(view, tocItems.map(x => ({ id: x.id, label: x.label })), { ariaLabel: 'أجزاء الصلاة', before: firstSec });
    if (nav) { const prev = window.__screenCleanup; window.__screenCleanup = () => { try { nav.destroy(); } catch (e) {} if (prev) prev(); }; }
  }

  const hlBtn = view.querySelector('#hl-play');
  const hlAudio = view.querySelector('#hl-audio');
  const hlSub = view.querySelector('#hl-sub');
  /* الصوت محفوظ على الجهاز: بنشغّله من الكاش، وأول مرة بننزّله بنقوله «بيتحمل»
     بدل ما يبان جاهز وهو مش جاهز */
  let audioReady = false;
  const setSub = (t) => { if (hlSub) hlSub.textContent = t; };
  const markReady = () => {
    audioReady = true;
    hlAudio.src = audioUrl(hourId);
    hlBtn.removeAttribute('aria-busy');
    hlBtn.classList.remove('is-loading');
    setSub('محفوظ على الجهاز · يشتغل من غير نت');
  };
  if (hlAudio && AUDIO_HOURS[hourId]) {
    hlBtn.setAttribute('aria-busy', 'true');
    hlBtn.classList.add('is-loading');
    isKept(hourId).then(async (had) => {
      if (had) { markReady(); return; }
      setSub('بيتحمل على الجهاز…');
      try {
        await keep(hourId);
        if (!hlAudio.isConnected) return;
        markReady();
        const nx = nextAudioHour(hourId);
        if (nx) keep(nx).catch(() => {});
      } catch (e) {
        if (!hlAudio.isConnected) return;
        // مفيش نت: نرجّع السلوك القديم (بث) بدل ما الزرار يفضل ميت
        audioReady = true;
        hlAudio.src = audioUrl(hourId);
        hlBtn.removeAttribute('aria-busy');
        hlBtn.classList.remove('is-loading');
        setSub('مش قادر يحفظ التسجيل دلوقتي · هيشتغل بالبث');
      }
    }).catch(() => {});
  }
  if (hlBtn && hlAudio) {
    const bar = view.querySelector('#hl-bar');
    const fill = view.querySelector('#hl-fill');
    const knob = view.querySelector('#hl-knob');
    const curEl = view.querySelector('#hl-cur');
    const durEl = view.querySelector('#hl-dur');
    const mmss = (t) => {
      if (!isFinite(t) || t < 0) t = 0;
      const m = Math.floor(t / 60), sec = Math.floor(t % 60);
      return ar(m) + ':' + (sec < 10 ? '٠' + ar(sec) : ar(sec));
    };
    const paint = () => {
      const d = hlAudio.duration || 0, c = hlAudio.currentTime || 0;
      const pct = d ? Math.min(100, (c / d) * 100) : 0;
      if (fill) fill.style.width = pct + '%';
      if (knob) knob.style.insetInlineStart = 'calc(' + pct + '% - 7px)';
      if (curEl) curEl.textContent = mmss(c);
      if (durEl) durEl.textContent = d ? mmss(d) : '٠:٠٠';
      if (bar) { bar.setAttribute('aria-valuemax', String(Math.round(d))); bar.setAttribute('aria-valuenow', String(Math.round(c))); }
    };
    const seekAt = (clientX) => {
      if (!bar || !hlAudio.duration) return;
      const r = bar.getBoundingClientRect();
      const x = Math.min(Math.max(clientX - r.left, 0), r.width);
      const frac = 1 - x / r.width; /* RTL: الشريط بيمشي من اليمين للشمال */
      hlAudio.currentTime = Math.min(hlAudio.duration - 0.2, Math.max(0, frac * hlAudio.duration));
      paint();
    };
    if (bar) {
      let dragging = false;
      bar.addEventListener('pointerdown', (e) => { dragging = true; seekAt(e.clientX); });
      bar.addEventListener('pointermove', (e) => { if (dragging) { seekAt(e.clientX); e.preventDefault(); } });
      bar.addEventListener('pointerup', () => { dragging = false; });
      bar.addEventListener('pointercancel', () => { dragging = false; });
      bar.addEventListener('pointerleave', () => { dragging = false; });
    }
    const jump = (d) => { hlAudio.currentTime = Math.max(0, Math.min((hlAudio.duration || 0) - 0.2, (hlAudio.currentTime || 0) + d)); paint(); };
    const back = view.querySelector('#hl-back'), fwd = view.querySelector('#hl-fwd');
    if (back) back.onclick = () => jump(-15);
    if (fwd) fwd.onclick = () => jump(15);
    hlBtn.onclick = () => {
      if (!audioReady) { setSub('بيتحمل على الجهاز… استنى ثانية'); return; }
      if (hlAudio.paused) {
        hlAudio.play().then(() => {
          hlBtn.innerHTML = icon('pause');
          hlBtn.setAttribute('aria-pressed', 'true');
        }).catch(() => {
          hlSub.textContent = 'التسجيل مش راضي يحمّل. جرّب تاني بعد شوية.';
        });
      } else {
        hlAudio.pause();
        hlBtn.innerHTML = icon('play');
        hlBtn.setAttribute('aria-pressed', 'false');
      }
    };
    hlAudio.addEventListener('timeupdate', paint);
    hlAudio.addEventListener('loadedmetadata', paint);
    hlAudio.addEventListener('durationchange', paint);
    hlAudio.onended = () => { hlBtn.innerHTML = icon('play'); hlBtn.setAttribute('aria-pressed', 'false'); paint(); };
    hlAudio.onerror = () => { hlSub.textContent = 'التسجيل مش راضي يحمّل. جرّب تاني بعد شوية.'; };
    paint();
  }

  const tocBtn = view.querySelector('#hour-toc');
  if (tocBtn) tocBtn.onclick = () => openToc(tocItems, 'محتويات ' + h.full);
  const hsBtn = view.querySelector('#hs-toc');
  if (hsBtn) hsBtn.onclick = () => openToc(tocItems, 'محتويات ' + h.full);

  const when = () => {
    const el = view.querySelector('#hour-when');
    if (!el) return;
    el.textContent = currentHour().id === hourId ? 'دلوقتي' : '';
  };
  when();
  if (view.querySelector('#hour-when')) window.__screenCleanup = watchHour(when);

  const btn = view.querySelector('#prayed');
  if (btn) btn.onclick = () => {
    markPrayed(hourId);
    haptic(14);
    toast('اتحسبت — الهيكل كبر');
    location.hash = '#/agpeya';
  };
}
