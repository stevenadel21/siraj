import { esc, ar } from './format.js?v=346';
import { icon } from './ui.js?v=346';

/* فهرس الصفحات الطويلة: زر في الهيدر بيفتح شيت بأسماء الأقسام بالترتيب،
   والضغط على اسم بيقفل الشيت ويروح للقسم — القسم بيقف تحت الهيدر الثابت. */
export function tocButton(id, label = 'المحتويات', cls = 'iconbtn toc-btn') {
  return `<button class="${cls}" id="${id}" aria-label="${label}" aria-haspopup="dialog">${icon('list')}</button>`;
}

export function openToc(items, title = 'المحتويات') {
  document.querySelectorAll('.toc-wrap').forEach(e => e.remove());
  const wrap = document.createElement('div');
  wrap.className = 'toc-wrap';
  const rows = items.map(it => {
    if (it.children && it.children.length) {
      return `<div class="toc-grp">
        <button class="toc-row toc-grp-h" data-go="${esc(it.id)}"><b>${esc(it.label)}</b><span class="toc-n">${ar(it.children.length)}</span></button>
        <div class="toc-kids">${it.children.map(c => `<button class="toc-row toc-kid" data-go="${esc(c.id)}"><span>${esc(c.label)}</span></button>`).join('')}</div>
      </div>`;
    }
    return `<button class="toc-row" data-go="${esc(it.id)}"><span>${esc(it.label)}</span>${it.count ? `<span class="toc-n">${ar(it.count)}</span>` : ''}</button>`;
  }).join('');
  wrap.innerHTML = `<div class="toc-scrim"></div>
    <div class="toc-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="toc-head">
        <b>${esc(title)}</b><span class="toc-c">${ar(items.length)} قسم</span>
        <button class="iconbtn toc-x" aria-label="قفل">${icon('close')}</button>
      </div>
      <div class="toc-list">${rows}</div>
    </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('no-nav');
  const close = () => { wrap.remove(); document.body.classList.remove('no-nav'); };
  wrap.querySelector('.toc-scrim').onclick = close;
  wrap.querySelector('.toc-x').onclick = close;
  wrap.querySelectorAll('[data-go]').forEach(b => {
    b.onclick = () => {
      const id = b.getAttribute('data-go');
      close();
      const t = document.getElementById(id);
      if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
    };
  });
}
