import { icon, toast } from '../lib/ui.js';
import { ar, esc } from '../lib/format.js';
import { store, persist, applyPrefs, resetAll, setPlanBook, planFor } from '../lib/state.js';
import { booksByTestament } from '../lib/bible.js';

export async function renderSettings(view) {
  const d = store.data;
  const ot = booksByTestament(1), nt = booksByTestament(2);
  const otCur = planFor('ot'), ntCur = planFor('nt');

  view.innerHTML = `
    <div class="rtop" style="background:none">
      <a class="iconbtn" href="#/" aria-label="رجوع">${icon('chevronRight')}</a>
      <div class="ttl"><b>الإعدادات</b><span>SIRAJ</span></div>
      <span style="width:44px"></span>
    </div>

    <div class="field">
      <label>اسمك</label>
      <input id="name" value="${esc(d.name)}" maxlength="24" placeholder="اسمك">
    </div>

    <div class="field">
      <label>المظهر</label>
      <div class="sizes">
        <button data-theme="dark" class="${d.theme !== 'light' ? 'on' : ''}">${icon('moon')}</button>
        <button data-theme="light" class="${d.theme === 'light' ? 'on' : ''}">${icon('sun')}</button>
      </div>
    </div>

    <div class="field">
      <label>حجم خط القراية</label>
      <div class="sizes">
        ${[0, 1, 2, 3, 4].map(i => `<button data-fs="${i}" class="${d.fs === i ? 'on' : ''}">${['ص', 'ص+', 'م', 'م+', 'ك'][i]}</button>`).join('')}
      </div>
    </div>

    <div class="switch">
      <span class="lab"><b>التشكيل في النص</b><span>شيله لو عايز تقرا أسرع</span></span>
      <button class="tgl ${d.tashkeel !== false ? 'on' : ''}" id="tash" role="switch" aria-checked="${d.tashkeel !== false}"></button>
    </div>

    <div class="switch">
      <span class="lab"><b>تأملاتي بدون اسم افتراضيًا</b><span>تقدر تغيرها في كل تأمل لوحده</span></span>
      <button class="tgl ${d.anon ? 'on' : ''}" id="anon" role="switch" aria-checked="${d.anon}"></button>
    </div>

    <div class="field" style="margin-top:10px">
      <label>كتاب العهد القديم</label>
      <select id="otbook">
        ${ot.map(b => `<option value="${b.id}" ${otCur.book === b.id ? 'selected' : ''}>${esc(b.name)} — ${ar(b.chapters)} إصحاح</option>`).join('')}
      </select>
    </div>
    <div class="field">
      <label>كتاب العهد الجديد</label>
      <select id="ntbook">
        ${nt.map(b => `<option value="${b.id}" ${ntCur.book === b.id ? 'selected' : ''}>${esc(b.name)} — ${ar(b.chapters)} إصحاح</option>`).join('')}
      </select>
    </div>

    <button class="btn btn-ghost" id="install" style="margin-top:14px;display:none">${icon('plus')} ثبّت SIRAJ على الشاشة</button>

    <button class="btn btn-ghost" id="reset" style="margin-top:14px;color:#D2725B">${icon('trash')} امسح كل البيانات</button>

    <p class="credit">
      النص الكتابي: ترجمة فان دايك ١٨٦٥ (arb-vd) من eBible.org — معلن ملك عام.<br>
      الأجبية: نصوص الصلوات القبطية الأرثوذكسية المتداولة.<br>
      الخطوط: Amiri و IBM Plex Sans Arabic — رخصة SIL OFL.<br>
      النسخة دي محلية بالكامل: مفيش حساب، ومفيش حاجة بتطلع من موبايلك.
    </p>
  `;

  view.querySelector('#name').onchange = e => {
    const v = e.target.value.trim();
    store.data.name = v || 'صديقي';
    persist();
    toast('اتحفظ');
  };

  view.querySelectorAll('[data-theme]').forEach(btn => {
    btn.onclick = () => {
      store.data.theme = btn.dataset.theme;
      persist(); applyPrefs();
      view.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('on', b === btn));
    };
  });
  view.querySelectorAll('[data-fs]').forEach(btn => {
    btn.onclick = () => {
      store.data.fs = Number(btn.dataset.fs);
      persist(); applyPrefs();
      view.querySelectorAll('[data-fs]').forEach(b => b.classList.toggle('on', b === btn));
    };
  });
  const tash = view.querySelector('#tash');
  tash.onclick = () => {
    store.data.tashkeel = !(store.data.tashkeel !== false);
    persist();
    tash.classList.toggle('on', store.data.tashkeel !== false);
    tash.setAttribute('aria-checked', String(store.data.tashkeel !== false));
  };
  const anon = view.querySelector('#anon');
  anon.onclick = () => {
    store.data.anon = !store.data.anon;
    persist();
    anon.classList.toggle('on', store.data.anon);
    anon.setAttribute('aria-checked', String(store.data.anon));
  };
  view.querySelector('#otbook').onchange = e => { setPlanBook('ot', e.target.value); toast('اتغير الكتاب'); };
  view.querySelector('#ntbook').onchange = e => { setPlanBook('nt', e.target.value); toast('اتغير الكتاب'); };

  const install = view.querySelector('#install');
  if (window.__installPrompt) {
    install.style.display = 'flex';
    install.onclick = async () => {
      window.__installPrompt.prompt();
      const res = await window.__installPrompt.userChoice;
      if (res && res.outcome === 'accepted') toast('اتثبت');
      window.__installPrompt = null;
      install.style.display = 'none';
    };
  }

  view.querySelector('#reset').onclick = async () => {
    if (!window.confirm('ده هيمسح كل حاجة: قرايتك، دفترك، وتأملاتك. متأكد؟')) return;
    await resetAll();
    toast('اتمسح كله');
    location.hash = '#/';
  };
}
