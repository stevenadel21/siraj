/*
  واجهة الحساب: كلها أوراق من التطبيق نفسه بنفس لغة ورقة التأكيد.
  الحساب عايش جوه تقدّمي — مش بوابة على التطبيق.
*/
import { icon, toast } from './ui.js?v=491';
import { sheet, formSheet } from './pick.js?v=491';
import * as auth from './auth.js?v=491';
import { esc, dateLine, ar } from './format.js?v=491';

const USER_RULE = /^[a-z0-9._-]{3,20}$/;

function errText(code) {
  switch (code) {
    case 'taken': return 'الاسم ده محجوز — جرّب غيره';
    case 'bad': return 'الاسم أو كلمة السر مش مظبوطين';
    case 'weak': return 'كلمة السر قصيرة — ٨ حروف على الأقل';
    case 'too_many': return 'محاولات كتير على الاسم ده — استنى ساعة وجرّب تاني';
    case 'no_match': return 'الاسم أو الكود مش مظبوطين';
    case 'net': return 'النت قطع — جرّب تاني';
    default: return 'حصلت مشكلة — جرّب تاني';
  }
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('اتنسخ');
    return true;
  } catch (e) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast('اتنسخ');
      return true;
    } catch (x) { toast('مش قادر ينسخ — اكتبه بإيدك'); return false; }
  }
}

/* كود الاسترجاع: بيبان مرة واحدة، والتحذير جنبه بخط واضح.
   الورقة دي مش بتتقفل بالغلط: مفيش دوسة بره ولا Esc — لازم «حفظته».
   ولو قفلها من غير ما ينسخ، بنسأله تاني قبل ما نقفل. */
export function showRecoveryCode(code) {
  return new Promise((resolve) => {
    let copied = false;
    sheet({
      title: 'كود الاسترجاع',
      body: 'الكود ده هو طريقك الوحيد للرجوع لحسابك لو نسيت كلمة السر — مفيش إيميل نبعت عليه. اكتبه في مكان أمين دلوقتي.',
      html: `<div class="pk-code" id="rccode">${code}</div>
             <div class="pk-center"><button type="button" class="pk-copy inline" id="rccopy">${icon('share')} انسخ الكود</button></div>
             <p class="pk-note">الكود ده مش هيبان تاني — لا إحنا ولا إنت تقدر تشوفه بعد ما تقفل الورقة دي. لو ضاع الكود وكلمة السر، الحساب مش هيرجع (تقدمك اللي على الجهاز مش هيضيع برضه).</p>`,
      ok: 'حفظته، اقفل',
      cancel: null,
      dismissable: false,
      mount(box, close) {
        const b = box.querySelector('#rccopy');
        if (b) b.onclick = async () => { copied = await copy(code); };
        const okBtn = box.querySelector('.ask-ok');
        if (okBtn) {
          okBtn.onclick = async () => {
            if (copied) { close(true); return; }
            const sure = await sheet({
              title: 'الكود اتكتب؟',
              body: 'لو مقفلت من غير ما تحفظه، مش هتقدر ترجع للحساب لو نسيت كلمة السر. متأكد إنك كتبته؟',
              ok: 'كتبته',
              cancel: 'رجّعني للكود',
            });
            if (sure === true) close(true);
          };
        }
      },
    }).then(() => resolve(true));
  });
}

/* الباب التاني: اسم مستخدم وكلمة سر */
export async function openUsernameDoor() {
  const pick = await sheet({
    title: 'اسم وكلمة سر',
    body: 'من غير إيميل. لو نسيت كلمة السر، كود الاسترجاع هو اللي بيرجّعك.',
    html: `<div class="pk-links">
        <button type="button" class="pk-link" id="go-signup">لسه معنديش حساب</button>
        <button type="button" class="pk-link" id="go-forgot">نسيت كلمة السر</button>
      </div>`,
    ok: 'دخول',
    cancel: 'إلغاء',
    mount(box, close) {
      const s = box.querySelector('#go-signup');
      const f = box.querySelector('#go-forgot');
      if (s) s.onclick = () => close('signup');
      if (f) f.onclick = () => close('forgot');
    },
  });
  if (pick === 'signup') return openSignUp();
  if (pick === 'forgot') return openRecover();
  if (pick !== true) return null;

  // الدخول: اسم + كلمة سر
  const v = await formSheet({
    title: 'دخول',
    fields: [
      { key: 'u', label: 'اسم المستخدم', ltr: true, required: true, missing: 'اكتب اسم المستخدم', check: (x) => (USER_RULE.test(auth.normUser(x)) ? '' : 'حروف إنجليزي وأرقام، من ٣ لـ ٢٠') },
      { key: 'p', label: 'كلمة السر', type: 'password', required: true, missing: 'اكتب كلمة السر' },
    ],
    ok: 'دخول',
  });
  if (!v) return null;
  const r = await auth.signInUsername(v.u, v.p);
  if (!r.ok) { toast(errText(r.error)); return null; }
  toast('أهلاً بيك');
  return true;
}

export async function openSignUp() {
  const v = await formSheet({
    title: 'حساب جديد',
    body: 'من غير إيميل — بس اسم وكلمة سر. وهنعطيك كود استرجاع مرة واحدة.',
    fields: [
      { key: 'u', label: 'اسم المستخدم', ltr: true, required: true, missing: 'اختار اسم مستخدم', check: (x) => (USER_RULE.test(auth.normUser(x)) ? '' : 'حروف إنجليزي وأرقام، من ٣ لـ ٢٠') },
      { key: 'p', label: 'كلمة السر', type: 'password', required: true, missing: 'اكتب كلمة سر', check: (x) => (String(x).length >= 8 ? '' : 'كلمة السر قصيرة — ٨ حروف على الأقل') },
      { key: 'p2', label: 'كلمة السر تاني', type: 'password', required: true, missing: 'أعد كلمة السر', check: (x, all) => (x === all.p ? '' : 'الكلمتين مش زي بعض') },
    ],
    ok: 'اعمل الحساب',
  });
  if (!v) return null;
  const r = await auth.signUpUsername(v.u, v.p);
  if (!r.ok) { toast(errText(r.error)); return null; }
  await showRecoveryCode(r.code);
  return true;
}

export async function openRecover() {
  const v = await formSheet({
    title: 'الرجوع بالكود',
    body: 'اكتب اسم المستخدم وكود الاسترجاع اللي خدته وقت التسجيل. هتدخل على طول، وبعدها تقدر تحدد كلمة سر جديدة.',
    fields: [
      { key: 'u', label: 'اسم المستخدم', ltr: true, required: true, missing: 'اكتب اسم المستخدم' },
      { key: 'c', label: 'كود الاسترجاع', ltr: true, required: true, missing: 'اكتب الكود', maxlength: 24 },
    ],
    ok: 'رجّعني',
  });
  if (!v) return null;
  const r = await auth.recoverWithCode(v.u, v.c);
  if (!r.ok) { toast(errText(r.error)); return null; }

  const nv = await formSheet({
    title: 'كلمة سر جديدة',
    body: 'إنت داخل دلوقتي بالكود. تحب تحدد كلمة سر جديدة؟ (تقدر تسيبها وتكمل)',
    fields: [{ key: 'p', label: 'كلمة السر الجديدة', type: 'password', check: (x) => (!x || String(x).length >= 8 ? '' : 'كلمة السر قصيرة — ٨ حروف على الأقل') }],
    ok: 'احفظ',
    cancel: 'بعدين',
  });
  if (nv && nv.p) {
    const s = await auth.setPassword(nv.p);
    toast(s.ok ? 'كلمة السر اتغيرت' : 'مش قادرين نغيّرها دلوقتي');
  } else {
    toast('أهلاً بيك');
  }
  return true;
}

/* جوجل بقى شغال: الباب بيفتح على طول. لو اتقفل تاني لأي سبب، الرسالة بتبان
   بدل ما الزرار يموت — بنجرّب الأول وبنشوف. */
export const GOOGLE_READY = true;

export function openGoogle() {
  auth.signInGoogle();
  return Promise.resolve(null);
}

/* قايمة اللي عملوا حساب في التطبيق — بتظهر لصاحب التطبيق بس.
   الدالة في الداتابيز بترجّع فاضي لأي حد تاني، فلو مش هو الشيت بيفضل زي ما هو. */
async function fillPeople(box) {
  const slot = box.querySelector('#acc-people');
  if (!slot) return;
  let rows = null;
  try { rows = await auth.accountsList(); } catch (e) { rows = null; }
  if (!rows || !rows.length) { slot.remove(); return; }
  slot.innerHTML = `<div class="pk-rows">
      <div class="pk-row"><span>اللي عملوا حساب في التطبيق</span><b>${ar(rows.length)}</b></div>
      ${rows.map(r => {
        const d = r && r.created_at ? new Date(r.created_at) : null;
        const nm = (r && r.display_name ? String(r.display_name).trim() : '') || 'من غير اسم';
        return `<div class="pk-row"><span>${esc(nm)}${r && r.via ? ` · ${esc(String(r.via))}` : ''}</span><b>${d ? esc(dateLine(d)) : ''}</b></div>`;
      }).join('')}
    </div>`;
}

/* لوحة الحساب للي مسجل */
export async function openAccountPanel(acc) {
  const inv = acc.inviteCode ? `stevenadel21.github.io/siraj/?inv=${acc.inviteCode}` : '';
  const who = acc.username ? '@' + acc.username : (acc.provider === 'google' ? 'حساب جوجل' : 'حسابك');
  const count = typeof acc.invitees === 'number' ? acc.invitees : null;
  const act = await sheet({
    title: 'حسابك',
    body: who,
    html: `<div class="pk-rows">
        <div class="pk-row"><span>الطريقة</span><b>${acc.provider === 'google' ? 'جوجل' : 'اسم وكلمة سر'}</b></div>
        <div class="pk-row"><span>اللي دخلوا من لينكك</span><b>${count === null ? '—' : (count === 0 ? 'لسه محدش' : count)}</b></div>
      </div>
      <div id="acc-people"></div>
      ${inv ? `<div class="pk-code" style="font-size:12.5px;letter-spacing:0">${inv}</div>
      <button type="button" class="pk-copy" id="acc-copy">${icon('share')} انسخ لينك الدعوة</button>` : ''}
      ${acc.provider === 'google' && !acc.username ? `<button type="button" class="pk-copy" id="acc-user">اختار اسم مستخدم</button>` : ''}
      <button type="button" class="pk-copy" id="acc-out" style="border-color:rgba(214,106,84,.4);color:#FFC9BB">تسجيل الخروج</button>`,
    ok: 'تمام',
    cancel: null,
    mount(box, close) {
      fillPeople(box);
      const c = box.querySelector('#acc-copy');
      if (c) c.onclick = () => copy('https://' + inv);
      const u = box.querySelector('#acc-user');
      if (u) u.onclick = () => { close('username'); };
      const o = box.querySelector('#acc-out');
      if (o) o.onclick = () => close('out');
    },
  });
  if (act === 'out') {
    await auth.signOut();
    toast('خرجت');
    return 'changed';
  }
  if (act === 'username') {
    const v = await formSheet({
      title: 'اسم المستخدم',
      body: 'بيبان لحد يدخل من لينك دعوتك، وبيخليك تقدر تدخل بالباب التاني كمان.',
      fields: [{ key: 'u', label: 'اسم المستخدم', ltr: true, required: true, missing: 'اختار اسم', check: (x) => (USER_RULE.test(auth.normUser(x)) ? '' : 'حروف إنجليزي وأرقام، من ٣ لـ ٢٠') }],
      ok: 'احفظ',
    });
    if (v) {
      const r = await auth.patchProfile({ username: auth.normUser(v.u) });
      toast(r.ok ? 'اتحفظ' : errText(r.error));
      return 'changed';
    }
  }
  return null;
}
