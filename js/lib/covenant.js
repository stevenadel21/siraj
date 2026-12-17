/* كروت العهدين والخاتم الكبير — الشكل اللي في تصميمه، بيتستعمل في تقدمي */
import { store, chaptersRead, isRead } from './state.js?v=354';
import { booksByTestament } from './bible.js?v=354';
import { icon } from './ui.js?v=354';

/* الأرقام جوه الخواتم لاتينية زي تصميمه، مش هندية */
const lat = (n) => String(n);

const goldDefs = `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
  <linearGradient id="cgold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#FFEFC6"/><stop offset="45%" stop-color="#F2CE86"/>
    <stop offset="100%" stop-color="#C08A34"/>
  </linearGradient></defs></svg>`;

function ring(pct, size, w) {
  const r = (size - w) / 2, c = 2 * Math.PI * r;
  const dash = (Math.max(0, Math.min(100, pct)) / 100) * c;
  return `<svg class="cg-ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(243,215,158,.14)" stroke-width="${w}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#cgold)" stroke-width="${w}"
      stroke-linecap="round" stroke-dasharray="${dash} ${c - dash}"
      transform="rotate(-90 ${size / 2} ${size / 2})" filter="url(#cglow)"/>
    <defs><filter id="cglow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter></defs>
  </svg>`;
}

/* غصن غار مرسوم: ورق على فرع بيتقوّس لبرّه */
function laurel(side) {
  const flip = side === 'start' ? -1 : 1;
  let leaves = '';
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x = 50 + flip * (2 + 42 * Math.sin(t * 1.25));
    const y = 118 - i * 16;
    const rot = flip * (38 + i * 9);
    leaves += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="12.5" ry="4.8" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  return `<svg class="cg-laurel ${side}" viewBox="0 0 100 126" width="62" height="78" aria-hidden="true">
    <g fill="url(#cgold)" opacity=".95">${leaves}</g></svg>`;
}

export function covenantSection() {
  const read = chaptersRead();
  const otList = booksByTestament(1), ntList = booksByTestament(2);
  const totalOf = (l) => l.reduce((n, b) => n + (b.chapters || 0), 0);
  const readIn = (l) => {
    const ids = new Set(l.map(b => b.id));
    return Object.keys((store.data && store.data.read) || {})
      .filter(k => ids.has(String(k).split('.')[0])).length;
  };
  const otTotal = totalOf(otList), ntTotal = totalOf(ntList);
  const otRead = readIn(otList), ntRead = readIn(ntList);
  const allRead = otRead + ntRead, allTotal = otTotal + ntTotal;
  const pct = allTotal ? Math.round((allRead / allTotal) * 100) : 0;

  const card = (key, title, list, rd, total, art) => {
    const p = list.find(b => !isRead(b, 1)) || list[0];
    if (!p) return '';   // الأسفار لسه ما اتحمّلتش: كارت فاضي أحسن من لينك مكسور
    const pctCard = total ? (rd / total) * 100 : 0;
    return `<a class="cg-card" href="#/read/${p.id}/1">
      <span class="cg-art" style="background-image:url(assets/scenes/${art}.webp)"></span>
      <span class="cg-shade" aria-hidden="true"></span>
      <b class="cg-ct">${title}</b>
      <span class="cg-cs">${lat(total)} إصحاح</span>
      <span class="cg-ringwrap">
        ${ring(pctCard, 118, 11)}
        <span class="cg-rn"><b>${lat(rd)}</b><i>من ${lat(total)}</i></span>
      </span>
      <span class="cg-go">${icon('book')} متابعة القراءة ${icon('chev')}</span>
    </a>`;
  };

  return `${goldDefs}
  <section class="cg-wrap">
    ${card('ot', 'العهد القديم', otList, otRead, otTotal, 'card-ot')}
    ${card('nt', 'العهد الجديد', ntList, ntRead, ntTotal, 'card-nt')}
    <div class="cg-total">
      <div class="cg-tt">إجمالي التقدم</div>
      <div class="cg-trow">
        <i class="cg-rule" aria-hidden="true"></i>
        ${laurel('start')}
        <span class="cg-tring">
          ${ring(pct, 128, 12)}
          <span class="cg-tn"><b>${lat(pct)}%</b></span>
        </span>
        ${laurel('end')}
        <i class="cg-rule" aria-hidden="true"></i>
      </div>
      <p class="cg-heart"><span class="cg-heart-ic">♥</span> استمر في قراءة كلمة الله</p>
    </div>
  </section>`;
}
