/*
  أوراق التطبيق: نفس ورقة التأكيد اللي المستخدم وافق عليها (حجاب مفيهوش
  ولا بلور + زجاج + حبيبات)، لكن بعجلات وقوائم من التطبيق نفسه.
  مفيش أي ويدجت من نظام التشغيل: لا date picker ولا select.
*/
import { icon } from './ui.js?v=422';
import { ar } from './format.js?v=422';

/* ---------- الهيكل: كل الأوراق بتتبني عليه ---------- */
export function sheet({ title = '', body = '', html = '', ok = 'تمام', cancel = 'إلغاء', danger = false, mount = null, okDisabled = false, dismissable = true } = {}) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'ask-wrap';
    const scrim = document.createElement('div');
    scrim.className = 'ask-scrim';
    const box = document.createElement('div');
    box.className = 'ask-sheet';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');

    const t = document.createElement('b');
    t.className = 'ask-t';
    t.textContent = title;
    box.appendChild(t);
    if (body) {
      const p = document.createElement('p');
      p.className = 'ask-b';
      p.textContent = body;
      box.appendChild(p);
    }
    if (html) {
      const d = document.createElement('div');
      d.className = 'pk-body';
      d.innerHTML = html;
      box.appendChild(d);
    }

    const row = document.createElement('div');
    row.className = 'ask-row' + (cancel ? '' : ' one');
    const okBtn = document.createElement('button');
    okBtn.className = 'ask-ok' + (danger ? ' danger' : '');
    okBtn.textContent = ok;
    okBtn.disabled = !!okDisabled;
    row.appendChild(okBtn);
    let noBtn = null;
    if (cancel) {
      noBtn = document.createElement('button');
      noBtn.className = 'ask-no';
      noBtn.textContent = cancel;
      row.appendChild(noBtn);
    }
    box.appendChild(row);
    wrap.appendChild(scrim);
    wrap.appendChild(box);
    document.body.appendChild(wrap);

    let done = false;
    const close = (v) => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      wrap.remove();
      resolve(v);
    };
    const onKey = (e) => { if (e.key === 'Escape' && dismissable) close(null); };
    document.addEventListener('keydown', onKey);
    /* ورقة مش بتتقفل بالغلط: لو محتواها حاجة مش هتيجي تاني، مفيش خروج إلا بالزرار */
    if (dismissable) scrim.onclick = () => close(null);
    if (noBtn) noBtn.onclick = () => close(null);
    okBtn.onclick = () => { if (!okBtn.disabled) close(true); };

    if (mount) { try { mount(box, close, okBtn); } catch (e) {} }
    setTimeout(() => { try { (noBtn || okBtn).focus(); } catch (e) {} }, 40);
  });
}

/* ---------- حقول: اسم، كلمة سر، كود ---------- */
export function formSheet({ title, body = '', fields = [], ok = 'تمام', cancel = 'إلغاء', hint = '', danger = false, note = '' }) {
  return new Promise((resolve) => {
    const ids = fields.map((f, i) => 'pkf' + i);
    const html = fields.map((f, i) => `
      <label class="pk-lab" for="${ids[i]}">${f.label || ''}</label>
      <input class="pk-in ${f.ltr ? 'ltr' : ''}" id="${ids[i]}" type="${f.type || 'text'}"
        value="${String(f.value || '').replace(/"/g, '&quot;')}"
        placeholder="${f.placeholder || ''}" inputmode="${f.inputmode || 'text'}"
        autocomplete="${f.autocomplete || 'off'}" spellcheck="false" maxlength="${f.maxlength || 64}">`
    ).join('') + `<p class="pk-hint" id="pkhint">${hint || ''}</p>${note ? `<p class="pk-note">${note}</p>` : ''}`;

    let closeFn = null;
    sheet({
      title, body, html, ok, cancel, danger,
      mount(box, close, okBtn) {
        closeFn = close;
        const inputs = fields.map((f, i) => box.querySelector('#' + ids[i]));
        const hintEl = box.querySelector('#pkhint');
        const say = (m) => { if (hintEl) { hintEl.textContent = m; hintEl.classList.toggle('bad', !!m); } };
        const collect = () => {
          const out = {};
          fields.forEach((f, i) => { out[f.key] = String(inputs[i].value || '').trim(); });
          return out;
        };
        okBtn.onclick = () => {
          const v = collect();
          for (const f of fields) {
            if (f.required && !v[f.key]) { say(f.missing || 'اكمل الخانات الأول'); inputs[fields.indexOf(f)].focus(); return; }
            if (f.check) {
              const m = f.check(v[f.key], v);
              if (m) { say(m); inputs[fields.indexOf(f)].focus(); return; }
            }
          }
          close(v);
        };
        inputs.forEach((el, i) => {
          el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); okBtn.click(); } });
          el.addEventListener('input', () => { if (f_hintDirty(hintEl)) say(''); });
        });
        const f_hintDirty = (el) => el && el.classList.contains('bad');
        setTimeout(() => { try { inputs[0].focus(); } catch (e) {} }, 60);
      },
    }).then((v) => resolve(v === true ? null : v));
  });
}

/* ---------- العجلة ---------- */
const IT = 40;          // ارتفاع العنصر
const VIS = 5;          // كام عنصر بيبانوا

export function pickSheet({ title = '', body = '', columns = [], value = {}, ok = 'حفظ', cancel = 'إلغاء' } = {}) {
  return new Promise((resolve) => {
    const html = `<div class="pk-cols" style="--pk-cols:${columns.length}">
      ${columns.map((c) => `
        <div class="pk-col" data-k="${c.key}" tabindex="0" role="listbox" aria-label="${c.label || ''}">
          <div class="pk-pad"></div>
          ${c.items.map((it) => `<button type="button" class="pk-it" role="option" data-v="${String(it.v)}">${it.label}</button>`).join('')}
          <div class="pk-pad"></div>
        </div>`).join('')}
      <div class="pk-band" aria-hidden="true"></div>
    </div>
    <div class="pk-legend">${columns.map((c) => `<span>${c.label || ''}</span>`).join('')}</div>`;

    let read = null;
    sheet({
      title, body, html, ok, cancel,
      mount(box, close) {
        const cols = [...box.querySelectorAll('.pk-col')];
        const state = {};
        const mark = (col, idx) => {
          state[col.dataset.k] = idx;
          [...col.querySelectorAll('.pk-it')].forEach((b, i) => b.classList.toggle('sel', i === idx));
        };
        const setSel = (col) => {
          const idx = Math.max(0, Math.min(col.querySelectorAll('.pk-it').length - 1, Math.round(col.scrollTop / IT)));
          mark(col, idx);
        };
        cols.forEach((col) => {
          const items = [...col.querySelectorAll('.pk-it')];
          const c = columns.find((x) => x.key === col.dataset.k);
          const start = Math.max(0, items.findIndex((b) => String(b.dataset.v) === String(value[c.key])));
          col.scrollTop = start * IT;
          setSel(col);
          let raf = null;
          col.addEventListener('scroll', () => {
            if (raf) cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => setSel(col));
          }, { passive: true });
          items.forEach((b, i) => {
            b.addEventListener('click', () => {
              mark(col, i);
              col.scrollTop = i * IT;
            });
          });
        });
        read = () => {
          const out = {};
          columns.forEach((c) => {
            const col = cols.find((x) => x.dataset.k === c.key);
            let idx = state[c.key];
            if (idx === undefined) idx = Math.max(0, Math.min(c.items.length - 1, Math.round(col.scrollTop / IT)));
            out[c.key] = c.items[idx].v;
          });
          return out;
        };
      },
    }).then((v) => resolve(v === true && read ? read() : null));
  });
}

/* ---------- قايمة ---------- */
export function listSheet({ title = '', body = '', options = [], value = '', ok = 'تمام', cancel = 'إلغاء', groups = null } = {}) {
  const render = (list) => list.map((o) => `<button type="button" class="pk-li${String(o.v) === String(value) ? ' on' : ''}" data-v="${String(o.v)}">
      <span>${o.label}</span>${String(o.v) === String(value) ? icon('check') : ''}</button>`).join('');
  const html = groups
    ? groups.map((g) => `<div class="pk-lg">${g.label}</div><div class="pk-list">${render(g.items)}</div>`).join('')
    : `<div class="pk-list">${render(options)}</div>`;

  let chosen = null;
  return new Promise((resolve) => {
    sheet({
      title, body, html, ok, cancel,
      mount(box, close) {
        box.querySelectorAll('.pk-li').forEach((b) => {
          b.onclick = () => {
            chosen = b.dataset.v;
            box.querySelectorAll('.pk-li').forEach((x) => x.classList.remove('on'));
            b.classList.add('on');
            setTimeout(() => close(true), 120);
          };
        });
      },
    }).then((v) => resolve(v === true ? chosen : null));
  });
}

/* ---------- التواريخ ---------- */
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function daysIn(y, m) { return new Date(y, m, 0).getDate(); }

export function dateSheet({ title = 'التاريخ', value = '', from = 1920, to = null, ok = 'حفظ', cancel = 'إلغاء', clear = '' } = {}) {
  const now = new Date();
  const maxY = to || now.getFullYear();
  let y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  const m0 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (m0) { y = Number(m0[1]); m = Number(m0[2]); d = Number(m0[3]); }

  const years = [];
  for (let i = maxY; i >= from; i--) years.push({ v: i, label: ar(String(i)) });
  const months = MONTHS.map((name, i) => ({ v: i + 1, label: name }));
  const days = [];
  for (let i = 1; i <= 31; i++) days.push({ v: i, label: ar(String(i)) });

  let read = null;
  return new Promise((resolve) => {
    sheet({
      title, ok, cancel,
      html: `<div class="pk-cols" style="--pk-cols:3">
          <div class="pk-col" data-k="d" tabindex="0" role="listbox" aria-label="اليوم">
            <div class="pk-pad"></div>
            ${days.map((it) => `<button type="button" class="pk-it" role="option" data-v="${it.v}">${it.label}</button>`).join('')}
            <div class="pk-pad"></div>
          </div>
          <div class="pk-col" data-k="m" tabindex="0" role="listbox" aria-label="الشهر">
            <div class="pk-pad"></div>
            ${months.map((it) => `<button type="button" class="pk-it" role="option" data-v="${it.v}">${it.label}</button>`).join('')}
            <div class="pk-pad"></div>
          </div>
          <div class="pk-col" data-k="y" tabindex="0" role="listbox" aria-label="السنة">
            <div class="pk-pad"></div>
            ${years.map((it) => `<button type="button" class="pk-it" role="option" data-v="${it.v}">${it.label}</button>`).join('')}
            <div class="pk-pad"></div>
          </div>
          <div class="pk-band" aria-hidden="true"></div>
        </div>
        <div class="pk-legend"><span>يوم</span><span>شهر</span><span>سنة</span></div>
        ${clear ? `<button type="button" class="pk-clear" id="pkclear">${clear}</button>` : ''}`,
      mount(box, close) {
        const cols = {};
        box.querySelectorAll('.pk-col').forEach((col) => { cols[col.dataset.k] = col; });
        const items = (k) => [...cols[k].querySelectorAll('.pk-it')];
        const idxOf = {};
        const mark = (k, i) => {
          idxOf[k] = i;
          items(k).forEach((b, n) => b.classList.toggle('sel', n === i));
        };
        const setSel = (col) => {
          const k = col.dataset.k;
          mark(k, Math.max(0, Math.min(items(k).length - 1, Math.round(col.scrollTop / IT))));
        };
        const go = (k, v) => {
          const i = items(k).findIndex((b) => Number(b.dataset.v) === Number(v));
          if (i >= 0) { cols[k].scrollTop = i * IT; mark(k, i); } else setSel(cols[k]);
        };
        Object.keys(cols).forEach((k) => {
          setSel(cols[k]);
          let raf = null;
          cols[k].addEventListener('scroll', () => {
            if (raf) cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => setSel(cols[k]));
          }, { passive: true });
          items(k).forEach((b, i) => {
            b.addEventListener('click', () => { mark(k, i); cols[k].scrollTop = i * IT; });
          });
        });
        go('d', d); go('m', m); go('y', y);

        const clr = box.querySelector('#pkclear');
        if (clr) clr.onclick = () => close('clear');

        read = () => {
          const pick = (k) => {
            let i = idxOf[k];
            if (i === undefined) i = Math.round(cols[k].scrollTop / IT);
            i = Math.max(0, Math.min(items(k).length - 1, i));
            return Number(items(k)[i].dataset.v);
          };
          let yy = pick('y'), mm = pick('m'), dd = pick('d');
          const dim = daysIn(yy, mm);
          if (dd > dim) dd = dim;
          return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
        };
      },
    }).then((v) => resolve(v === 'clear' ? 'clear' : (v === true && read ? read() : null)));
  });
}

/* ---------- الساعات ---------- */
export function timeSheet({ title = 'الوقت', value = '07:00', ok = 'حفظ', cancel = 'إلغاء' } = {}) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value || ''));
  const hh = m ? Number(m[1]) : 7;
  const mi = m ? Number(m[2]) : 0;
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const ap = hh < 12 ? 'ص' : 'م';

  const hours = Array.from({ length: 12 }, (_, i) => ({ v: i + 1, label: ar(String(i + 1)) }));
  const mins = Array.from({ length: 12 }, (_, i) => ({ v: i * 5, label: ar(String(i * 5).padStart(2, '0')) }));
  const aps = [{ v: 'ص', label: 'ص' }, { v: 'م', label: 'م' }];

  let read = null;
  return new Promise((resolve) => {
    sheet({
      title, ok, cancel,
      html: `<div class="pk-cols" style="--pk-cols:3">
          ${[['h', hours, h12, 'الساعة'], ['mi', mins, mi, 'الدقيقة'], ['ap', aps, ap, 'ص/م']].map(([k, list, cur, lab]) => `
            <div class="pk-col" data-k="${k}" tabindex="0" role="listbox" aria-label="${lab}">
              <div class="pk-pad"></div>
              ${list.map((it) => `<button type="button" class="pk-it" role="option" data-v="${it.v}">${it.label}</button>`).join('')}
              <div class="pk-pad"></div>
            </div>`).join('')}
          <div class="pk-band" aria-hidden="true"></div>
        </div>
        <div class="pk-legend"><span>ساعة</span><span>دقيقة</span><span>ص/م</span></div>`,
      mount(box, close) {
        const cols = {};
        box.querySelectorAll('.pk-col').forEach((c) => { cols[c.dataset.k] = c; });
        const items = (k) => [...cols[k].querySelectorAll('.pk-it')];
        const idxOf = {};
        const mark = (k, i) => {
          idxOf[k] = i;
          items(k).forEach((b, n) => b.classList.toggle('sel', n === i));
        };
        const setSel = (c) => {
          const k = c.dataset.k;
          mark(k, Math.max(0, Math.min(items(k).length - 1, Math.round(c.scrollTop / IT))));
        };
        const go = (k, v) => {
          const i = items(k).findIndex((b) => String(b.dataset.v) === String(v));
          if (i >= 0) { cols[k].scrollTop = i * IT; mark(k, i); } else setSel(cols[k]);
        };
        Object.keys(cols).forEach((k) => {
          setSel(cols[k]);
          let raf = null;
          cols[k].addEventListener('scroll', () => {
            if (raf) cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => setSel(cols[k]));
          }, { passive: true });
          items(k).forEach((b, i) => {
            b.addEventListener('click', () => { mark(k, i); cols[k].scrollTop = i * IT; });
          });
        });
        go('h', h12); go('mi', mi); go('ap', ap);
        read = () => {
          const pick = (k) => {
            let i = idxOf[k];
            if (i === undefined) i = Math.round(cols[k].scrollTop / IT);
            i = Math.max(0, Math.min(items(k).length - 1, i));
            return items(k)[i].dataset.v;
          };
          const h = Number(pick('h'));
          const mm2 = Number(pick('mi'));
          const a = pick('ap');
          const h24 = a === 'ص' ? (h === 12 ? 0 : h) : (h === 12 ? 12 : h + 12);
          return `${String(h24).padStart(2, '0')}:${String(mm2).padStart(2, '0')}`;
        };
      },
    }).then((v) => resolve(v === true && read ? read() : null));
  });
}
