import { icon, toast } from '../lib/ui.js?v=371';
import { esc, num } from '../lib/format.js?v=371';
import { decode, shareCard } from '../lib/share.js?v=371';

/* صفحة التأمل اللي بتتفتح من اللينك — مابتقراش أي حاجة من الجهاز */
export async function renderShared(view, code) {
  const p = code ? decode(code) : null;

  if (!p) {
    view.innerHTML = `<div class="pagehead"><h1>اللينك مش مكتمل</h1>
      <p>يمكن اللينك اتقص وقت النسخ. جرّب تفتحه تاني من الرسالة الأصلية.</p></div>
      <a class="btn btn-gold" href="#/">افتح SIRAJ</a>`;
    return;
  }

  const ref = `${esc(p.bn || '')} ${num(p.c)}${p.v ? `:${num(p.v)}` : ''}`.trim();
  view.innerHTML = `
    <div class="rtop" style="background:none">
      <span style="width:44px"></span>
      <div class="ttl"><b>تأمل</b><span>مشارك من SIRAJ</span></div>
      <span style="width:44px"></span>
    </div>

    <article class="sharedcard">
      <div class="sc-label">من تأملاتي</div>
      <p class="sc-text">${esc(p.t)}</p>
      <div class="sc-ref">${ref}</div>
      ${p.n ? `<div class="sc-name">— ${esc(p.n)}</div>` : ''}
    </article>

    <button class="btn btn-ghost btn-sm" id="sc-share" style="margin-top:12px">${icon('share')} ابعت الصورة</button>
    <a class="btn btn-gold" href="#/" style="margin-top:12px">افتح SIRAJ</a>
    <p class="tiny center" style="color:var(--dim);margin-top:16px">التأمل ده جاي جوه اللينك نفسه — مفيش سيرفر ومفيش حساب.</p>
  `;

  view.querySelector('#sc-share').onclick = async () => {
    const r = await shareCard(p, document.documentElement.dataset.theme);
    if (r === 'shared') toast('اتبعتت');
    else if (r === 'downloaded') toast('الصورة اتحفظت');
    else if (r === 'failed') toast('ماعرفتش أجهّز الصورة');
  };
}
