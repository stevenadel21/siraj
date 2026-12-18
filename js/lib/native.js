/* الجسر مع تطبيق أندرويد. التطبيق المثبّت بيحقن SirajNative، والتذكيرات
   بتتجدول على التليفون نفسه — مش على المتصفح ومش على سيرفر.
   في المتصفح العادي مفيش SirajNative، فكل الدوال بترجع من غير ما تعمل حاجة. */
import { cfg, buildReminder, readClock, hm } from './notify.js?v=383';
import { todayDone } from './state.js?v=383';
import { dayKey } from './format.js?v=383';

export function shell() {
  try {
    return typeof window !== 'undefined' && window.SirajNative ? window.SirajNative : null;
  } catch (e) {
    return null;
  }
}

export function inShell() {
  return Boolean(shell());
}

/* أول موعد جايّ للساعة دي: النهاردة لو لسه جاي، وإلا بكره */
function nextAt(h, mi, now = new Date()) {
  const d = new Date(now);
  d.setHours(h, mi, 0, 0);
  if (d.getTime() <= now.getTime() + 60000) d.setDate(d.getDate() + 1);
  return d;
}

/* لو بناء نص التذكير وقع لأي سبب، المنبه بيتسجل بسطر بسيط بدل ما يتلغى */
const FALLBACK = {
  verse: { title: 'آية النهاردة', body: 'اقرا آية النهاردة — دقيقتين وتخلص.', url: './#/' },
  prayer: { title: 'تعالى نصلي شوية', body: 'صلاة الساعة اللي جاية جاهزة.', url: './#/agpeya' },
  read: { title: 'لسه فاضل قراية النهاردة', body: 'إصحاح واحد صغير وتخلص.', url: './#/' },
};

/* تذكير حقيقي بعد دقايق قليلة، من نفس المسار بالظبط: نفس الحفظ ونفس المنبه.
   بيدخل آخر واحد في القايمة عشان ياخد كود المنبه بتاع الآية، وبعد ما يضرب
   القشرة بترجع تجدول من القايمة المحفوظة (يعني مواعيده الحقيقية ترجع لوحدها). */
export async function scheduleTest(minutes = 2, now = new Date()) {
  const s = shell();
  if (!s) return { ok: false, reason: 'no-shell' };
  // لو النسخة المثبتة مابتعرّضش setReminders، مفيش منبه بيتسجل أصلًا
  if (typeof s.setReminders !== 'function') return { ok: false, reason: 'no-bridge' };
  const at = new Date(now.getTime() + Math.max(1, minutes) * 60000);
  const h = at.getHours(), mi = at.getMinutes();
  const base = await syncNative(now).catch(() => false);
  try {
    const c = cfg();
    const items = [];
    for (const [kind, t] of [
      ['prayer', c.prayer && c.prayer.on ? hm(c.prayer.at) : null],
      ['read', c.read && c.read.on ? readClock() : null],
    ]) {
      if (!t) continue;
      let rec = FALLBACK[kind];
      try { const built = await buildReminder(kind, nextAt(t.h, t.mi, now)); if (built && built.title) rec = built; } catch (e) {}
      items.push({ kind, h: t.h, m: t.mi, title: rec.title, body: rec.body, url: rec.url || './#/' });
    }
    items.push({ kind: 'verse', h, m: mi, title: 'تذكير تجريبي', body: 'لو وصلت الرسالة دي، المنبهات شغالة على تليفونك.', url: './#/notify' });
    s.setReminders(JSON.stringify(items));
    return { ok: true, h, mi, base };
  } catch (e) {
    return { ok: false, reason: 'threw' };
  }
}

/* بيبعت للتطبيق كل التذكيرات المفعّلة مع نصّها ووقتها */
export async function syncNative(now = new Date()) {
  const s = shell();
  if (!s) return false;
  try {
    const c = cfg();
    const plan = [
      ['verse', c.verse && c.verse.on ? hm(c.verse.at) : null],
      ['prayer', c.prayer && c.prayer.on ? hm(c.prayer.at) : null],
      ['read', c.read && c.read.on ? readClock() : null],
    ];
    const items = [];
    for (const [kind, t] of plan) {
      if (!t) continue;
      const when = nextAt(t.h, t.mi, now);
      // تذكير واحد بيقع مايوقّعش الباقي: كل واحد لوحده، ولو النص ماجاش
      // بنبعت تذكير بسطر بسيط بدل ما نلغي المنبه من أصله
      let rec = FALLBACK[kind];
      try {
        const built = await buildReminder(kind, when);
        if (built && built.title) rec = built;
      } catch (e) {}
      items.push({ kind, h: t.h, m: t.mi, title: rec.title, body: rec.body, url: rec.url || './#/' });
    }
    // القشرة بتحلّ النص بـ new org.json.JSONArray(...) وبعدين بتقرا كل عنصر.
    // فلو بعتنا {"items":[...]} الحل بيرمي استثناء، وcatch بيرجّع مصفوفة فاضية،
    // وrescheduleAll بيلغي التلات منبهات ومايجدول ولا واحد — من غير أي رسالة.
    // فالمصفوفة لازم تتبعت عريانة زي ما القشرة مستنية.
    s.setReminders(JSON.stringify(items));
    markReadToday();
    return true;
  } catch (e) {
    return false;
  }
}

/* تذكير القراية بالليل بيتبعت بس لو لسه ماخلّصش قراية النهاردة */
export function markReadToday() {
  const s = shell();
  if (!s) return false;
  try {
    s.setReadToday(dayKey(new Date()), Boolean(todayDone().both));
    return true;
  } catch (e) {
    return false;
  }
}

export function nativePermission() {
  const s = shell();
  if (!s) return 'unsupported';
  try {
    return s.notificationsAllowed() ? 'granted' : 'default';
  } catch (e) {
    return 'default';
  }
}

export function askNative() {
  const s = shell();
  if (!s) return;
  try {
    s.requestNotificationPermission();
  } catch (e) {}
}

/* لما أندرويد مابقاش بيسأل (رفض مرتين)، الطريق الوحيد هو إعدادات النظام */
export function openNativeSettings() {
  const s = shell();
  if (!s) return false;
  try {
    if (typeof s.openNotificationSettings !== 'function') return false;
    s.openNotificationSettings();
    return true;
  } catch (e) {
    return false;
  }
}

export function testNative(kind) {
  const s = shell();
  if (!s) return false;
  try {
    s.testReminder(kind || 'verse');
    return true;
  } catch (e) {
    return false;
  }
}

/* أي تعليم «مقروء» أو تراجع عنه بيوصل للتطبيق فورًا */
if (typeof window !== 'undefined') {
  window.addEventListener('siraj:read', () => markReadToday());
}

/* القشرة بتبعت مقاسات شريط الحالة وشريط الإيماءات (بالبكسل) عشان الصفحة
   تبعّد الشرائط بتاعتها عنهم. في المتصفح العادي مفيش حد بيبعتها، فبيفضل
   env(safe-area-inset-*) اللي في الـCSS. */
if (typeof window !== 'undefined') {
  window.__setInsets = (top, bottom) => {
    const r = document.documentElement.style;
    const px = v => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.round(v) + 'px' : null);
    const a = px(top), b = px(bottom);
    if (a) r.setProperty('--sat', a);
    if (b) r.setProperty('--sab', b);
  };
}
