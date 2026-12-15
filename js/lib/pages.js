// محرّك تقسيم الإصحاح لصفحات.
// بيقيس بنفس عرض الصفحة ونفس الخط والأنماط، فالنص بيطلع زي ما هو حرف بحرف،
// ومفيش آية بتتقص: لو مش لاقية مكان في آخر الصفحة بنكمّلها في اللي بعدها.
import { ar } from './format.js?v=127';

const span = (num, words, cont) =>
  `<span class="v${cont ? ' cont' : ''}" data-v="${num}">` +
  (cont ? '' : `<span class="n">${ar(num)}</span>`) +
  `${words.join(' ')}</span>`;

export function paginate({ texts, headHtml = '', availH, width, cls = '', slack = 6 }) {
  const m = document.createElement('div');
  m.className = `scripture ${cls}`.trim();
  m.style.cssText = `position:absolute;top:0;left:-99999px;width:${width}px;visibility:hidden;pointer-events:none`;
  document.body.appendChild(m);

  const H = (html) => { m.innerHTML = html; return m.offsetHeight; };

  const headH = headHtml ? H(headHtml) : 0;
  const full = availH - slack;
  const minSplit = full * 0.34; // أقل من كده مش مستاهل نقصّ آية

  const pages = [];
  let cur = [];
  let used = 0;
  let budget = full - headH;
  let firstVerse = 0;

  const flush = () => {
    if (!cur.length) return;
    pages.push({ items: cur, firstVerse });
    cur = [];
    used = 0;
    budget = full;
    firstVerse = 0;
  };

  for (let i = 0; i < texts.length; i++) {
    const num = i + 1;
    const words = String(texts[i]).split(/\s+/).filter(Boolean);
    if (!words.length) words.push('');
    let from = 0;
    let cont = false;

    while (from < words.length) {
      const rest = words.slice(from);
      const html = span(num, rest, cont);
      const h = H(html);
      const room = budget - used;

      if (h <= room) {
        cur.push(html);
        if (!firstVerse) firstVerse = num;
        used += h;
        from = words.length;
        break;
      }

      const worth = room > minSplit && rest.length > 1;
      if (!worth) {
        if (cur.length) { flush(); continue; } // جرّب تاني على صفحة فاضية
        // آية أطول من الصفحة نفسها: تاخد صفحتها وتتسكرول لوحدها
        cur.push(html);
        if (!firstVerse) firstVerse = num;
        used += h;
        from = words.length;
        flush();
        continue;
      }

      // أكبر عدد كلمات بيدخل في المساحة الفاضية
      let lo = 1, hi = rest.length - 1, best = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (H(span(num, rest.slice(0, mid), cont)) <= room) { best = mid; lo = mid + 1; }
        else hi = mid - 1;
      }
      if (best < 1) { if (cur.length) { flush(); continue; } best = 1; }

      cur.push(span(num, rest.slice(0, best), cont));
      if (!firstVerse) firstVerse = num;
      flush();
      from += best;
      cont = true;
    }
  }
  flush();

  m.remove();
  return { pages };
}
