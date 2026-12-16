/* الإشعارات — كلها محلية، مفيش سيرفر ومفيش حساب.
   الحد التقني اللي لازم يبقى واضح: المتصفح مابيديش الويب طريقة يبعت
   إشعار في وقت محدد والتطبيق مقفول (Notification Triggers اتلغت ومش هتوصل).
   فاللي بنعمله:
   - التطبيق مفتوح أو في الخلفية: الإشعار بييجي في وقته بالظبط.
   - التطبيق مقفول: بنسيب للمتصفح موعد جاهز، وPeriodic Background Sync
     بيصحّي الـSW أقرب فرصة يسمح بيها (مرة أو مرتين في اليوم)، فبيوصل
     لو لسه في وقته. لو فات وقته، مابنبعتهوش متأخر. */
import { store, persist, planTime, isPlanDay, todayDone, planFor, enabledTestaments, nextHour } from './state.js?v=219';
import { verseOfDay } from './verse.js?v=219';
import { dailyLine } from './voice.js?v=219';
import { ar, dayKey, ya, withYa } from './format.js?v=219';
import { bookInfo } from './bible.js?v=219';
import { kvGet, kvSet } from './db.js?v=219';

export const DEFAULTS = {
  verse: { on: true, at: '07:00' },
  prayer: { on: true, at: '09:00' },
  read: { on: true, at: '23:00' },
};

export const KINDS = ['verse', 'prayer', 'read'];

const WIN = { verse: 300, prayer: 240, read: 1440 };

export function cfg() {
  const raw = store.data.notify && typeof store.data.notify === 'object' ? store.data.notify : {};
  const out = {};
  for (const k of KINDS) out[k] = Object.assign({}, DEFAULTS[k], raw[k] && typeof raw[k] === 'object' ? raw[k] : {});
  return out;
}

export function setCfg(next) {
  store.data.notify = next;
  persist();
}

export function hm(v) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || ''));
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  return h <= 23 && mi <= 59 ? { h, mi } : null;
}

export function fmtHM(v) {
  const t = hm(v);
  if (!t) return '';
  const suffix = t.h < 12 ? 'ص' : 'م';
  let hh = t.h % 12;
  if (!hh) hh = 12;
  return `${ar(hh)}:${ar(String(t.mi).padStart(2, '0'))} ${suffix}`;
}

export function readClock() {
  const t = planTime();
  return { h: t.hour, mi: 0, label: t.label, time: t.time };
}

function clip(s, n) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

export async function buildReminder(kind, when = new Date()) {
  if (kind === 'verse') {
    const v = await verseOfDay(when);
    const b = bookInfo(v.b);
    const who = (store.data.name || '').trim();
    const hello = when.getHours() < 12 ? 'صباح الخير' : 'مساء الخير';
    return {
      kind,
      title: who ? (dailyLine('verseNotify', who, when) || hello) : hello,
      body: `«${clip(v.t, 150)}» — ${b ? b.name : v.b} ${ar(v.c)}:${ar(v.v)}`,
      url: `./#/read/${v.b}/${v.c}`,
      tag: 'siraj-verse',
    };
  }
  const who = (store.data.name || '').trim();
  if (kind === 'prayer') {
    const h = nextHour(when);
    return {
      kind,
      title: who ? (dailyLine('prayerNotify', who, when) || withYa('تعالى نصلي شوية', who)) : 'تعالى نصلي شوية',
      body: `صلاة ${h.name} جاهزة — خمس دقايق وترجع.`,
      url: `./#/agpeya/${h.id}`,
      tag: 'siraj-prayer',
    };
  }
  const t = enabledTestaments()[0] || 'nt';
  const p = planFor(t);
  return {
    kind: 'read',
    title: who ? (dailyLine('readReminder', who, when) || withYa('لسه فاضل قراية النهاردة', who)) : 'لسه فاضل قراية النهاردة',
    body: p && p.info ? `${p.info.name} ${ar(p.ch)} مستنياك. دقيقتين وتخلص.` : 'إصحاح واحد صغير وتخلص.',
    url: './#/',
    tag: 'siraj-read',
  };
}

/* التذكيرات اللي وقتها جه النهاردة ولسه مابعتناهاش */
export function due(now = new Date()) {
  const c = cfg();
  const mins = now.getHours() * 60 + now.getMinutes();
  const log = (store.data.notifyLog || {})[dayKey(now)] || {};
  const out = [];
  if (c.verse.on) {
    const t = hm(c.verse.at);
    if (t && !log.verse && mins >= t.h * 60 + t.mi) out.push('verse');
  }
  if (c.prayer.on) {
    const t = hm(c.prayer.at);
    if (t && !log.prayer && mins >= t.h * 60 + t.mi) out.push('prayer');
  }
  if (c.read.on && isPlanDay(now) && !todayDone().both) {
    const t = readClock();
    if (!log.read && mins >= t.h * 60 + t.mi) out.push('read');
  }
  return out;
}

export function logged(kind, now = new Date()) {
  const log = (store.data.notifyLog || {})[dayKey(now)] || {};
  return Boolean(log[kind]);
}

function markSent(kind, now = new Date()) {
  const key = dayKey(now);
  store.data.notifyLog = store.data.notifyLog || {};
  const day = store.data.notifyLog[key] || (store.data.notifyLog[key] = {});
  day[kind] = new Date().toISOString();
  // نمسح الأيام القديمة علشان التخزين مايكبرش
  const keys = Object.keys(store.data.notifyLog).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 14))) delete store.data.notifyLog[k];
  persist();
}

export function supported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function permission() {
  return supported() ? Notification.permission : 'unsupported';
}

export async function ask() {
  if (!supported()) return 'unsupported';
  try {
    const p = await Notification.requestPermission();
    if (p === 'granted') { primeBackground().catch(() => {}); runDue().catch(() => {}); }
    return p;
  } catch (e) {
    return Notification.permission;
  }
}

async function show(rec) {
  if (permission() !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    // بنمرّر على السيرفس ووركر نفسه، فالإشعار التجريبي هو نفسه إشعار السيرفر بالحرف
    if (reg.active) {
      reg.active.postMessage({ type: 'siraj-notify', title: rec.title, body: rec.body, url: rec.url, tag: rec.tag });
      return true;
    }
    await reg.showNotification(rec.title, {
      body: rec.body,
      icon: new URL('icons/icon-192.png', location.href).href,
      badge: new URL('icons/badge-96.png', location.href).href,
      image: new URL('assets/notify-card.png', location.href).href,
      tag: rec.tag,
      lang: 'ar',
      dir: 'rtl',
      data: { url: rec.url },
    });
    return true;
  } catch (e) {
    try {
      new Notification(rec.title, { body: rec.body, icon: 'icons/icon-192.png', tag: rec.tag });
      return true;
    } catch (err) { return false; }
  }
}

/* بيبعت أي تذكير وقته جه وهو لسه مابعتش */
export async function runDue(now = new Date()) {
  const kinds = due(now);
  if (!kinds.length) return [];
  const sent = [];
  for (const kind of kinds) {
    const rec = await buildReminder(kind, now);
    if (await show(rec)) { markSent(kind, now); sent.push(kind); }
  }
  primeBackground().catch(() => {});
  return sent;
}

/* بيسيب للمتصفح موعد جاهز علشان يقدر يبعته والتطبيق مقفول */
export async function primeBackground(now = new Date()) {
  if (permission() !== 'granted') return null;
  const c = cfg();
  const cands = [];
  const push = (kind, h, mi) => {
    const d = new Date(now);
    d.setHours(h, mi, 0, 0);
    if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
    cands.push({ kind, when: d });
  };
  if (c.verse.on) { const t = hm(c.verse.at); if (t) push('verse', t.h, t.mi); }
  if (c.prayer.on) { const t = hm(c.prayer.at); if (t) push('prayer', t.h, t.mi); }
  if (c.read.on) { const t = readClock(); push('read', t.h, t.mi); }
  if (!cands.length) return null;
  cands.sort((a, b) => a.when - b.when);
  const first = cands[0];
  const rec = await buildReminder(first.kind, first.when);
  const payload = Object.assign({ at: first.when.toISOString(), windowMin: WIN[first.kind] || 240 }, rec);
  await kvSet('reminder', payload);
  return payload;
}

async function mergeSwSends(now = new Date()) {
  const done = await kvGet('reminderDone');
  if (!done || typeof done !== 'object') return;
  let changed = false;
  for (const kind of KINDS) {
    const at = done[kind];
    if (!at) continue;
    const when = new Date(at);
    if (dayKey(when) === dayKey(now) && !logged(kind, now)) { markSent(kind, now); changed = true; }
  }
  if (changed) { try { await kvSet('reminderDone', {}); } catch (e) {} }
}

export async function registerBackground() {
  try {
    if (!('serviceWorker' in navigator) || !('periodicSync' in ServiceWorkerRegistration.prototype)) return false;
    const reg = await navigator.serviceWorker.ready;
    if (!reg.periodicSync) return false;
    if (navigator.permissions) {
      try {
        const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
        if (st.state !== 'granted') return false;
      } catch (e) {}
    }
    await reg.periodicSync.register('siraj-reminders', { minInterval: 12 * 60 * 60 * 1000 });
    return true;
  } catch (e) {
    return false;
  }
}

let timer = null;
export async function bootNotify() {
  if (!supported()) return;
  try { await mergeSwSends(); } catch (e) {}
  if (permission() === 'granted') {
    runDue().catch(() => {});
    registerBackground().catch(() => {});
  }
  if (timer) clearInterval(timer);
  timer = setInterval(() => {
    if (document.visibilityState === 'visible' && permission() === 'granted') runDue().catch(() => {});
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && permission() === 'granted') runDue().catch(() => {});
  });
}

export async function testNotify() {
  if (permission() !== 'granted') {
    const p = await ask();
    if (p !== 'granted') return false;
  }
  const rec = await buildReminder('verse');
  rec.title = 'الإشعارات شغالة';
  rec.body = 'كده التذكيرات هتوصلك في وقتها.';
  return show(rec);
}

/* التذكيرات الجاهزة للأيام الجاية — بتتستخدم في الويب بوش */
export async function upcoming(days = 7, from = new Date()) {
  const c = cfg();
  const items = [];
  for (let d = 0; d < days; d++) {
    const day = new Date(from);
    day.setDate(day.getDate() + d);
    const add = async (kind, h, mi) => {
      const at = new Date(day);
      at.setHours(h, mi, 0, 0);
      if (at.getTime() <= from.getTime()) return;
      const rec = await buildReminder(kind, at);
      items.push(Object.assign({ at: at.toISOString(), windowMin: WIN[kind] || 60 }, rec));
    };
    if (c.verse.on) { const t = hm(c.verse.at); if (t) await add('verse', t.h, t.mi); }
    if (c.prayer.on) { const t = hm(c.prayer.at); if (t) await add('prayer', t.h, t.mi); }
    if (c.read.on) { const t = readClock(); await add('read', t.h, t.mi); }
  }
  return items;
}
