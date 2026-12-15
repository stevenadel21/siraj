// محرّك تقسيم الإصحاح لصفحات على نص سايل (فقرة واحدة، آيات ورا بعض).
// الفرق عن pages.js: ده بيقيس بالـDOM الحقيقي — بيحط الجزء في صندوق بنفس مقاس
// الصفحة بالظبط ويسأل: عدّى ولا لأ. مفيش جمع ارتفاعات ولا افتراض إن كل آية بلوك،
// فالنص بيسيل زي الكتاب، والآية اللي بتعدي حدود الصفحة بتتقسم عند كلمة.
//
// لسه مش متوصّل بشاشة القراءة. التوصيل والتحقق في الجولة الجاية.
import { ar, esc } from './format.js';

const html = t => esc(t).replace(/\n/g, '<br>');

function spanHtml(n, inner, cont) {
  const num = cont ? '' : `<span class="n">${ar(n)}</span>`;
  return `<span class="v${cont ? ' cont' : ''}" data-v="${n}">${num}${inner}</span>`;
}

// بنقسّم على المسافات من غير ما نضيّع أي حرف: التوكنز الفردية هي المسافات نفسها
function words(text) {
  return String(text).split(/(\s+)/).filter(t => t.length);
}

function first(n, tokens, w) {
  // أول w كلمة مع المسافات اللي بينهم
  return tokens.slice(0, Math.max(1, 2 * w - 1)).join('');
}

function rest(tokens, w) {
  return tokens.slice(2 * w - 1).join('').replace(/^\s+/, '');
}

export function paginateFlow({ verses, headHtml = '', width, availH, cls = '' }) {
  const probe = document.createElement('div');
  probe.className = `scripture ${cls}`.trim();
  probe.style.cssText = `position:absolute;top:0;left:-99999px;width:${width}px;height:${availH}px;` +
    `overflow:hidden;visibility:hidden;pointer-events:none`;
  document.body.appendChild(probe);

  const fits = (inner) => {
    probe.innerHTML = inner;
    return probe.scrollHeight <= availH + 1;
  };

  const headH = headHtml ? (() => {
    probe.innerHTML = headHtml;
    return probe.scrollHeight;
  })() : 0;

  const pages = [];
  let cur = [];
  let firstVerse = 0;
  let budgetH = availH - headH;

  const flush = () => {
    if (!cur.length) return;
    pages.push({ items: cur, firstVerse });
    cur = [];
    firstVerse = 0;
    budgetH = availH;
  };

  // بنقيس بصندوق بارتفاع الميزانية الحالية
  const setBudget = (h) => { probe.style.height = `${h}px`; };
  setBudget(budgetH);

  for (let i = 0; i < verses.length; i++) {
    const n = verses[i].n;
    const tokens = words(verses[i].text);
    let cont = false;
    let toks = tokens;

    while (toks.length) {
      const whole = spanHtml(n, html(toks.join('')), cont);
      const test = cur.join('') + whole;

      if (fits(test)) {
        cur.push(whole);
        if (!firstVerse) firstVerse = n;
        toks = [];
        break;
      }

      // مش داخل كله: نشوف أكبر عدد كلمات بيدخل في الفاضي
      const total = Math.ceil(toks.length / 2); // عدد الكلمات
      let lo = 1, hi = total - 1, best = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (fits(cur.join('') + spanHtml(n, html(first(n, toks, mid)), cont))) { best = mid; lo = mid + 1; }
        else hi = mid - 1;
      }

      if (best < 1) {
        if (cur.length) { flush(); setBudget(budgetH); continue; } // جرّب على صفحة فاضية
        // كلمة واحدة أطول من الصفحة: تاخدها زي ما هي والصفحة تتسكرول
        cur.push(spanHtml(n, html(toks.join('')), cont));
        if (!firstVerse) firstVerse = n;
        toks = [];
        flush();
        setBudget(budgetH);
        break;
      }

      cur.push(spanHtml(n, html(first(n, toks, best)), cont));
      if (!firstVerse) firstVerse = n;
      toks = words(rest(toks, best));
      cont = true; // التكملة من غير رقم
      flush();
      setBudget(budgetH);
    }
  }
  flush();
  probe.remove();

  return { pages, headHtml };
}

// الصفحة اللي فيها آية معيّنة (للحفظ واسترجاع المكان)
export function pageOfVerse(pages, v) {
  let idx = 0;
  for (let i = 0; i < pages.length; i++) if (pages[i].firstVerse && pages[i].firstVerse <= v) idx = i;
  return idx;
}
