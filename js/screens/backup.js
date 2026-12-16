import { icon, toast } from '../lib/ui.js?v=208';
import { ar, dateLong } from '../lib/format.js?v=208';
import { store, persist, initStore } from '../lib/state.js?v=208';
import { kvSet, put, clear } from '../lib/db.js?v=208';

function stamp(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

async function collect() {
  return {
    app: 'SIRAJ',
    format: 1,
    exportedAt: new Date().toISOString(),
    data: store.data,
    saves: store.saves,
    reflections: store.reflections,
  };
}

function counts(d) {
  const read = Object.keys((d.data && d.data.read) || {}).length;
  return { read, saves: (d.saves || []).length, refs: (d.reflections || []).length };
}

async function writeAll(d) {
  await kvSet('app', d.data);
  await clear('saves');
  await clear('reflections');
  for (const s of d.saves || []) await put('saves', s);
  for (const r of d.reflections || []) await put('reflections', r);
  await initStore();
}

export async function renderBackup(view) {
  const d = store.data;
  const n = counts({ data: d, saves: store.saves, reflections: store.reflections });
  const last = d.lastExport ? new Date(d.lastExport) : null;

  view.innerHTML = `
    <div class="rtop" style="background:none">
      <a class="iconbtn" href="#/settings" aria-label="رجوع">${icon('chevronRight')}</a>
      <div class="ttl"><b>النسخة الاحتياطية</b><span>ملف بتحتفظ بيه</span></div>
      <span style="width:44px"></span>
    </div>

    <div class="ncard">
      <b>${icon('check')} اللي على الجهاز دلوقتي</b>
      <p>${ar(n.read)} إصحاح معلّم · ${ar(n.saves)} آية في الدفتر · ${ar(n.refs)} تأمل</p>
    </div>

    <button class="btn btn-gold" id="exp">${icon('bookOpen')} صدّر نسخة</button>
    <button class="btn btn-ghost" id="copy" style="margin-top:10px">${icon('share')} انسخ النسخة كنص</button>
    <textarea id="exp-text" class="vh" readonly aria-label="النسخة كنص"></textarea>
    <p class="tiny muted center" id="copy-hint" style="display:none;margin:8px 0 0">النسخة اتنسخت. الصقها في التطبيق الجديد من نفس الشاشة.</p>
    <p class="tiny muted center" style="margin:9px 0 0">${last ? `آخر نسخة: ${dateLong(last)}` : 'لسه ماعملتش نسخة'}</p>

    <button class="btn btn-ghost" id="imp" style="margin-top:22px">${icon('plus')} استورد نسخة من ملف</button>
    <input type="file" id="file" accept="application/json,.json" class="vh" aria-label="ملف النسخة الاحتياطية">

    <div style="margin-top:14px">
      <label class="small muted" for="imp-text" style="display:block;margin:0 2px 8px">أو الصق النسخة هنا</label>
      <textarea id="imp-text" class="pastebox" placeholder="الصق نص النسخة…" aria-label="نص النسخة الاحتياطية"></textarea>
      <button class="btn btn-ghost" id="imp-text-go" style="margin-top:8px">استورد النص</button>
    </div>

    <p class="small muted" style="margin:22px 2px 0;line-height:1.8">
      الملف فيه تقدمك، خطتك، الآيات المحفوظة، وتأملاتك — مفيش فيه أي حاجة عن تليفونك.
      خزّنه في مكان بترجعله (درايف أو واتساب لنفسك). ولما تفتحه على تليفون تاني،
      الاستيراد بيرجّع كل حاجة زي ما كانت.
    </p>
    <p class="tiny" style="margin:14px 2px 0;color:var(--dim)">الاستيراد بيستبدل اللي على الجهاز، وفيه «تراجع» بعدها لو غلطت.</p>
  `;

  view.querySelector('#exp').onclick = async () => {
    try {
      const payload = await collect();
      const text = JSON.stringify(payload);
      const name = `siraj-${stamp()}.json`;
      // جوه التطبيق: WebView مبيعملش تنزيل من blob، فبنكتب الملف من الجسر
      const N = window.SirajNative;
      if (N && typeof N.saveText === 'function') {
        let ok = false;
        try { ok = N.saveText(name, text) === true; } catch (e) { ok = false; }
        if (!ok) { toast('ماعرفتش أحفظ الملف'); return; }
        store.data.lastExport = new Date().toISOString();
        persist();
        toast('النسخة اتحفظت في التنزيلات');
        renderBackup(view);
        return;
      }
      // WebView من غير جسر (نسخة قديمة): التنزيل مش هينفع، فمنقولش إنها جاهزة
      if (/; wv\)/.test(navigator.userAgent)) { toast('ماعرفتش أحفظ الملف'); return; }
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: 'SIRAJ — نسخة احتياطية' });
        } catch (e) {
          if (e && e.name === 'AbortError') return;
          throw e;
        }
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
      store.data.lastExport = new Date().toISOString();
      persist();
      toast('النسخة جاهزة');
      renderBackup(view);
    } catch (e) {
      toast('ماعرفتش أجهّز الملف');
    }
  };

  const copyBtn = view.querySelector('#copy');
  if (copyBtn) copyBtn.onclick = async () => {
    try {
      const payload = await collect();
      const text = JSON.stringify(payload);
      const area = view.querySelector('#exp-text');
      const hint = view.querySelector('#copy-hint');
      // النص بيظهر في الصندوق فورًا، والنسخ بيحاول بعده — لو الكليبورد علّق
      // أو رفض، النص قدامه يحدده وينسخه بإيده بدل ما الزرار يبان ميت.
      if (area) { area.value = text; area.classList.remove('vh'); }
      let ok = false;
      try {
        ok = await Promise.race([
          navigator.clipboard.writeText(text).then(() => true),
          new Promise(r => setTimeout(() => r(false), 1200)),
        ]);
      } catch (e) { ok = false; }
      if (!ok && area) {
        area.focus();
        area.select();
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      }
      if (hint) hint.style.display = 'block';
      store.data.lastExport = new Date().toISOString();
      persist();
      toast(ok ? 'النسخة اتنسخت' : 'حدّد النص وانسخه بإيدك');
    } catch (e) {
      toast('ماعرفتش أجهّز النسخة');
    }
  };

  const pasteGo = view.querySelector('#imp-text-go');
  if (pasteGo) pasteGo.onclick = () => {
    const area = view.querySelector('#imp-text');
    const raw = String((area && area.value) || '').trim();
    if (!raw) { toast('الصق النسخة الأول'); return; }
    let payload = null;
    try { payload = JSON.parse(raw); } catch (e) { toast('النص مش نسخة صالحة'); return; }
    if (!payload || payload.app !== 'SIRAJ' || !payload.data || typeof payload.data !== 'object') {
      toast('النص ده مش نسخة SIRAJ');
      return;
    }
    ask(view, counts(payload), payload, null);
  };

  const input = view.querySelector('#file');
  view.querySelector('#imp').onclick = () => input.click();
  input.onchange = async () => {
    const f = input.files && input.files[0];
    if (!f) return;
    let payload = null;
    try {
      payload = JSON.parse(await f.text());
    } catch (e) {
      toast('الملف مش مقروء');
      return;
    }
    if (!payload || payload.app !== 'SIRAJ' || !payload.data || typeof payload.data !== 'object') {
      toast('الملف ده مش نسخة SIRAJ');
      return;
    }
    const c = counts(payload);
    ask(view, c, payload, input);
  };
}

function ask(view, c, payload, input) {
  const sheet = document.createElement('div');
  sheet.className = 'cfx';
  sheet.innerHTML = `<div class="cfx-box">
      <b>النسخة دي فيها</b>
      <p>${ar(c.read)} إصحاح معلّم · ${ar(c.saves)} آية في الدفتر · ${ar(c.refs)} تأمل</p>
      <p class="tiny muted">هتستبدل اللي على الجهاز دلوقتي. بعدها فيه «تراجع».</p>
      <button class="btn btn-gold btn-sm" id="cfx-go">استورد واستبدل</button>
      <button class="btn btn-ghost btn-sm" id="cfx-no" style="margin-top:8px">إلغاء</button>
    </div>`;
  document.body.appendChild(sheet);
  const close = () => { sheet.remove(); if (input) input.value = ''; };
  sheet.querySelector('#cfx-no').onclick = close;
  sheet.onclick = e => { if (e.target === sheet) close(); };
  sheet.querySelector('#cfx-go').onclick = async () => {
    close();
    await restore(view, payload);
  };
}

async function restore(view, payload) {
  {
    const prev = { data: structuredClone(store.data), saves: store.saves.slice(), reflections: store.reflections.slice() };
    try {
      await writeAll(payload);
      toast('اترجع كل حاجة', { label: 'تراجع', fn: async () => { await writeAll(prev); renderBackup(view); } });
      renderBackup(view);
    } catch (e) {
      // لو حصل نص استيراد، بنرجّع اللي كان على الجهاز بدل ما نسيب حالة ناقصة
      try { await writeAll(prev); } catch (err) {}
      toast('الاستيراد ماحصلش، وكل حاجة زي ما كانت');
      renderBackup(view);
    }
  }
}
