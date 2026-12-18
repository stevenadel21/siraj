import { explainFor, liveExplain, cachedLive, chapterExplainFor, BUSY, sendExplainFeedback } from '../lib/explain.js?v=369';
import { icon, toast } from '../lib/ui.js?v=369';
import { esc, ar } from '../lib/format.js?v=369';
import { bookInfo, getChapter } from '../lib/bible.js?v=369';
import { fathersFor } from '../lib/reflections.js?v=369';

export async function renderExplain(view, bookId, ch, verseNo) {
  const b = bookInfo(bookId);
  const chNum = Number(ch) || 1;
  const vNum = Number(verseNo) || 1;
  const verses = await getChapter(bookId, chNum).catch(() => null);
  const verse = verses && verses[vNum - 1] ? String(verses[vNum - 1]) : '';
  const ex = await explainFor(bookId, chNum);
  const ref = `${b ? b.name : bookId} ${ar(chNum)}:${ar(vNum)}`;

  const refl = (ex && Array.isArray(ex.reflections)) ? ex.reflections : [];
  // الفكرة الرئيسية: بتتقرا من بيانات الشرح نفسها. مفيش تأليف — لو مش موجودة بنقول إنها جاية
  const mainIdea = ex && (ex.mainIdea || ex.idea) ? String(ex.mainIdea || ex.idea) : '';
  const summary = ex && ex.summary ? String(ex.summary) : '';

  const reflHtml = refl.length
    ? refl.map(r => `<article class="ex-card">
        <p class="ex-q">${esc(r.text)}</p>
        <div class="ex-by">${r.father ? `<b>${esc(r.father)}</b>` : ''}${r.father && r.work ? ' · ' : ''}${r.work ? esc(r.work) : ''}</div>
        ${r.url ? `<a class="ex-src" href="${esc(r.url)}" target="_blank" rel="noopener">${icon('chevronLeft')} المصدر</a>` : ''}
      </article>`).join('')
    : `<div class="ex-none">${icon('book')}<b>لسه مفيش اقتباسات من الآباء للأصحاح ده</b><span class="small">بنضيفها من مصادر حقيقية واحدة واحدة، ومش بنكتب اقتباس من عندنا.</span></div>`;

  view.innerHTML = `
    <div class="pagehead">
      <a class="ex-back" href="#/read/${esc(bookId)}/${chNum}">${icon('chevronRight')} رجوع للإصحاح</a>
      <h1>مش فاهم؟</h1>
      <p class="small muted">${esc(b ? b.name : bookId)} ${ar(chNum)} · آية ${ar(vNum)}</p>
    </div>

    <section class="ex-verse">
      <p>${esc(verse)}</p>
      <span class="ex-ref">${esc(b ? b.name : bookId)} ${ar(chNum)}:${ar(vNum)}</span>
    </section>

    <section class="ex-block" id="ex-main">
      <h2 class="ex-h">الفكرة الرئيسية</h2>
      ${mainIdea
        ? `<p class="ex-sum">${esc(mainIdea)}</p>`
        : `<p class="ex-sum muted">الفكرة الرئيسية للإصحاح ده لسه بتتجهّز. بنكتبها من نفس المصدر اللي بنشرح منه، ومش بنألّفها، وهتلاقيها هنا أول ما تيجي.</p>`}
    </section>

    <section class="ex-block" id="ex-ch">
      <h2 class="ex-h">شرح الأصحاح</h2>
      <p class="ex-sum" id="ex-ch-body"></p>
      <div class="ex-ai" id="ex-ch-ai" hidden>
        <p class="ex-ai-t">شرح مبسّط اتكتب بالذكاء الاصطناعي، مش بديل لإرشاد الكنيسة</p>
        <button class="btn btn-ghost btn-sm ex-wrong" type="button" data-kind="chapter">الشرح فيه غلط</button>
      </div>
    </section>

    <section class="ex-block" id="ex-live" hidden>
      <h2 class="ex-h">شرح مباشر</h2>
      <p class="ex-sum" id="ex-live-body"></p>
      <div class="ex-ai" id="ex-live-ai" hidden>
        <p class="ex-ai-t">شرح مبسّط اتكتب بالذكاء الاصطناعي، مش بديل لإرشاد الكنيسة</p>
        <button class="btn btn-ghost btn-sm ex-wrong" type="button" data-kind="verse">الشرح فيه غلط</button>
      </div>
    </section>

    <section class="ex-block">
      <h2 class="ex-h">الشرح</h2>
      ${summary
        ? `<p class="ex-sum">${esc(summary)}</p>`
        : `<p class="ex-sum muted">الشرح اللي فوق هو اللي عندنا للأصحاح دلوقتي، وبيتكمل كل ما نضيف.</p>`}
    </section>

    <section class="ex-block">
      <h2 class="ex-h">تأملات على الأصحاح</h2>
      ${reflHtml}
    </section>

    <p class="tiny center" style="color:var(--dim);margin-top:18px">كل اقتباس هنا من مصدر مذكور برابطه. لو مفيش مصدر، مفيش اقتباس.</p>
  `;

  const paintLive = (body) => {
    const box = view.querySelector('#ex-live');
    const txt = view.querySelector('#ex-live-body');
    if (!box || !txt || !body) return;
    const ai = view.querySelector('#ex-live-ai');
    if (ai) ai.hidden = false;
    if (body === BUSY) {
      txt.textContent = 'جوجل مشغول دلوقتي، جرّب تاني بعد شوية.';
      txt.classList.add('muted');
    } else {
      txt.textContent = body;
      txt.classList.remove('muted');
    }
    box.hidden = false;
  };
  // الأرضية: أي حد يدوس على آية لازم يلاقي شرح. الترتيب:
  // آية محفوظة ← شرح الأصحاح المحفوظ ← كلام التطبيق نفسه ← نداء مباشر فوقهم
  const chBody = view.querySelector('#ex-ch-body');
  const chAi = view.querySelector('#ex-ch-ai');
  const paintChapter = (txt, ai) => {
    if (chBody && txt) chBody.textContent = txt;
    // العلامة بتظهر بس على النص اللي الموديل كتبه — كلام الآباء بيفضل من غيرها
    if (chAi) chAi.hidden = !ai;
  };
  chapterExplainFor(bookId, chNum).then((txt) => {
    if (txt) { paintChapter(txt, true); return; }
    // مفيش شرح أصحاح محفوظ: بنعرض كلام التطبيق على الأصحاح بدل شاشة فاضية
    fathersFor(bookId, chNum).then((f) => {
      if (f && f.text) paintChapter(f.text);
      else if (chBody) chBody.textContent = 'الأصحاح ده لسه مالهوش شرح جاهز، وده اللي عندنا منه دلوقتي: اقرا الآية في سياق اللي حواليها، والمعنى بيبان من الإصحاح كله.';
    }).catch(() => {});
  }).catch(() => {});

  const known = cachedLive(bookId, chNum, vNum);
  paintLive(known);
  if (!known) {
    // مش في الكاش: بنقول له إن الشرح بييجي، الشاشة مش بتتجمّد
    const box = view.querySelector('#ex-live');
    const txt = view.querySelector('#ex-live-body');
    if (box && txt) {
      txt.textContent = 'بنجهز الشرح دلوقتي… ثانية واحدة.';
      txt.classList.add('muted');
      box.hidden = false;
    }
  }
  liveExplain(bookId, chNum, vNum, verse, ref).then(paintLive).catch(() => {});

  view.querySelectorAll('.ex-wrong').forEach(btn => {
    btn.onclick = async () => {
      if (btn.disabled) return;
      btn.disabled = true;
      const ok = await sendExplainFeedback({ book: bookId, chapter: chNum, verse: vNum, kind: btn.dataset.kind }).catch(() => false);
      toast(ok ? 'وصلنا — شكرًا، هنراجعه' : 'ماعرفتش أبعت، جرّب تاني بعد شوية');
      if (!ok) btn.disabled = false;
    };
  });
}
