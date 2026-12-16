/* الجسر مع تطبيق أندرويد. التطبيق المثبّت بيحقن SirajNative، والتذكيرات
   بتتجدول على التليفون نفسه — مش على المتصفح ومش على سيرفر.
   في المتصفح العادي مفيش SirajNative، فكل الدوال بترجع من غير ما تعمل حاجة. */
import { cfg, buildReminder, readClock, hm } from './notify.js?v=226';
import { todayDone } from './state.js?v=226';
import { dayKey } from './format.js?v=226';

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
      // تذكير واحد بيقع مايوقّعش الباقي: كل واحد لوحده
      try {
        const rec = await buildReminder(kind, when);
        items.push({ kind, h: t.h, m: t.mi, title: rec.title, body: rec.body, url: rec.url });
      } catch (e) {}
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
