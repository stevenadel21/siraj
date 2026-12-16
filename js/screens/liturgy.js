import { icon } from '../lib/ui.js?v=294';
import { esc } from '../lib/format.js?v=294';

/* أقسام القداس: تابات أفقية بتقلب بينها، مش سكرول واحد طويل */
export const PARTS = [
  { id: 'thurible', name: 'رفع بخور باكر', short: 'بخور باكر' },
  { id: 'lamb', name: 'الحمل', short: 'الحمل' },
  { id: 'basil', name: 'القداس الباسيلي', short: 'الباسيلي' },
  { id: 'gregory', name: 'القداس الغريغوري', short: 'الغريغوري' },
  { id: 'sign', name: 'لغة الإشارة', short: 'الإشارة' },
  { id: 'tunes', name: 'ألحان المناسبات والأعياد', short: 'الألحان' },
];

/* المتكلم: لون + اسم، عشان اللون لوحده مش كفاية */
export const SPEAKERS = {
  priest: { label: 'أبونا', cls: 'sp-priest' },
  deacon: { label: 'الشماس', cls: 'sp-deacon' },
  people: { label: 'الشعب', cls: 'sp-people' },
};

export async function renderLiturgy(view) {
  let part = sessionStorage.getItem('siraj.liturgy.part') || 'thurible';
  const draw = () => {
    const cur = PARTS.find(p => p.id === part) || PARTS[0];
    view.innerHTML = `
      <div class="lt-hero">
        <a class="lt-home" href="#/" aria-label="الرئيسية"></a>
        <span class="lt-sub">«افعلوا هذا لذكري»</span>
      </div>
      <div class="lt-tabs" role="tablist">
        ${PARTS.map(p => `<button role="tab" data-p="${p.id}" class="${p.id === part ? 'on' : ''}">${esc(p.short || p.name)}</button>`).join('')}
      </div>
      <section class="lt-body">
        <h2 class="lt-part">${esc(cur.name)}</h2>
        <div class="lt-pending">
          <p>نص الصلاة لسه بيتجهّز: كل سطر متعلّم بمتكلمه (أبونا، الشماس، الشعب) بلون واسم، والقبطي مكتوب بحروف عربية تحت العربي.</p>
          <p class="tiny muted">مش بنحط نص مش متأكد منه.</p>
        </div>
        <div class="lt-legend">
          <span class="sp-priest">أبونا</span><span class="sp-deacon">الشماس</span><span class="sp-people">الشعب</span>
        </div>
      </section>`;
    view.querySelectorAll('.lt-tabs button').forEach(b => {
      b.onclick = () => { part = b.dataset.p; sessionStorage.setItem('siraj.liturgy.part', part); draw(); };
    });
  };
  draw();
}

export async function renderRite(view, id) {
  sessionStorage.setItem('siraj.liturgy.part', id);
  return renderLiturgy(view);
}
