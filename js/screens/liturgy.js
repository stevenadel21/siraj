import { icon } from '../lib/ui.js?v=285';
import { esc } from '../lib/format.js?v=285';

/* القداس: فهرسه على مقاسات شاشته، أربع طقوس + معلومات */
const RITES = [
  { id: 'thurible', name: 'رفع بخور باكر', sub: 'صلاة البداية في النهار' },
  { id: 'altar', name: 'الحمل', sub: 'صلاة الحمل' },
  { id: 'basil', name: 'القداس الباسيلي', sub: 'على طريقة القديس باسيليوس' },
  { id: 'gregory', name: 'القداس الغريغوري', sub: 'على طريقة القديس غريغوريوس' },
];

export async function renderLiturgy(view) {
  view.innerHTML = `
    <div class="lt-hero">
      <a class="ix-hot home" href="#/" aria-label="الرئيسية"></a>
      <span class="lt-sub">«افعلوا هذا لذكري»</span>
    </div>
    <div class="lt-list">
      ${RITES.map(r => `<a class="lt-row" href="#/liturgy/${r.id}">
        <span class="lt-art" style="background-image:url(assets/scenes/liturgy/${r.id}.webp)"></span>
        <span class="lt-txt"><b>${esc(r.name)}</b><span>${esc(r.sub)}</span></span>
        <span class="lt-chev">${icon('chevronLeft')}</span>
      </a>`).join('')}
      <a class="lt-row lt-info" href="#/liturgy/info">
        <span class="lt-art" style="background-image:url(assets/scenes/liturgy/info.webp)"></span>
        <span class="lt-txt"><b>معلومات عن القداس</b><span>مواعيد، ترتيب، ومعاني الصلوات</span></span>
        <span class="lt-chev">${icon('chevronLeft')}</span>
      </a>
    </div>`;
}

export async function renderRite(view, id) {
  const rite = RITES.find(r => r.id === id);
  const title = rite ? rite.name : (id === 'info' ? 'معلومات عن القداس' : 'القداس');
  view.innerHTML = `
    <div class="rhead">
      <a class="rdchip" href="#/liturgy">${icon('chevronRight')}<span class="cv">${esc(title)}</span></a>
    </div>
    <div class="lt-pending">
      <p>نص الصلاة لسه بيتجهّز: الأجزاء مربوطة بالمتكلم (الكاهن، الشماس، الشعب) وباللون، وبيتأكد حرف بحرف قبل ما ينزل.</p>
      <p class="tiny muted">مش بنحط نص مش متأكد منه. لما يتأكد بيظهر هنا بالترتيب وبلونه.</p>
    </div>`;
}
