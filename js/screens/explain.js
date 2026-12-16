import { explainFor, liveExplain, cachedLive, BUSY } from '../lib/explain.js?v=239';
import { icon } from '../lib/ui.js?v=239';
import { esc, ar } from '../lib/format.js?v=239';
import { bookInfo, getChapter } from '../lib/bible.js?v=239';

export async function renderExplain(view, bookId, ch, verseNo) {
  const b = bookInfo(bookId);
  const chNum = Number(ch) || 1;
  const vNum = Number(verseNo) || 1;
  const verses = await getChapter(bookId, chNum).catch(() => null);
  const verse = verses && verses[vNum - 1] ? String(verses[vNum - 1]) : '';
  const ex = await explainFor(bookId, chNum);
  const ref = `${b ? b.name : bookId} ${ar(chNum)}:${ar(vNum)}`;

  const refl = (ex && Array.isArray(ex.reflections)) ? ex.reflections : [];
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

    <section class="ex-block" id="ex-live" hidden>
      <h2 class="ex-h">شرح مباشر</h2>
      <p class="ex-sum" id="ex-live-body"></p>
    </section>

    <section class="ex-block">
      <h2 class="ex-h">الشرح</h2>
      ${summary
        ? `<p class="ex-sum">${esc(summary)}</p>`
        : `<p class="ex-sum muted">لسه مفيش شرح مكتوب للآية دي. بنكتب الشرح للأصحاحات اللي بنبدأ بيها، والباقي بييجي ورا.</p>`}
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
    if (body === BUSY) {
      txt.textContent = 'جوجل مشغول دلوقتي، جرّب تاني بعد شوية.';
      txt.classList.add('muted');
    } else {
      txt.textContent = body;
      txt.classList.remove('muted');
    }
    box.hidden = false;
  };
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
}
