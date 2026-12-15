/* الجسر مع تطبيق أندرويد. التطبيق المثبّت بيحقن SirajNative، والتذكيرات
   بتتجدول على التليفون نفسه — مش على المتصفح ومش على سيرفر.
   في المتصفح العادي مفيش SirajNative، فكل الدوال بترجع من غير ما تعمل حاجة. */
import { cfg, buildReminder, readClock, hm } from './notify.js?v=170';
import { todayDone } from './state.js?v=170';
import { dayKey } from './format.js?v=170';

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
      const rec = await buildReminder(kind, when);
      items.push({ kind, h: t.h, m: t.mi, title: rec.title, body: rec.body, url: rec.url });
    }
    s.setReminders(JSON.stringify({ items }));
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
