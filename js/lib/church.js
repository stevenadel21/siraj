/* بيانات القطمارس والتقويم الكنسي — بتتحمّل سنة بسنة، مش مع بداية التطبيق.
   الملفات في data/church/: meta.json + y<سنة>.json + syn/<شهر>.json
   والـSW بيحفظ أي ملف منها أول ما يتطلب، فآخر يوم اتفتح بيفضل شغال أوفلاين. */
const mem = new Map();

function getJSON(url) {
  if (mem.has(url)) return mem.get(url);
  const p = fetch(url)
    .then(r => (r && r.ok ? r.json() : null))
    .catch(() => null)
    .then(v => {
      // فشل الشبكة مايتخزنش: كان الفشل بيفضل في الكاش طول الجلسة،
      // فأول ما النت يرجع الصفحة تفضل فاضية
      if (!v) mem.delete(url);
      return v;
    });
  mem.set(url, p);
  return p;
}

export const RANGE = { from: '2026-01-01', to: '2031-12-31' };

export function dateKey(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function shift(key, delta) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  t.setDate(t.getDate() + delta);
  return dateKey(t);
}

export function inRange(key) {
  return key >= RANGE.from && key <= RANGE.to;
}

export function loadMeta() {
  return getJSON('data/church/meta.json');
}

export function loadYear(year) {
  return getJSON(`data/church/y${year}.json`);
}

export async function loadDay(key) {
  const j = await loadYear(key.slice(0, 4));
  return j && j.days ? j.days[key] || null : null;
}

export function loadExtra() {
  return getJSON('data/church/extra-text.json');
}

export async function loadSynaxarium(month, day) {
  const j = await getJSON(`data/church/syn/${String(month).padStart(2, '0')}.json`);
  return j && j.d ? j.d[String(day)] || [] : [];
}

export function daysBetween(fromKey, toKey) {
  const [y1, m1, d1] = fromKey.split('-').map(Number);
  const [y2, m2, d2] = toKey.split('-').map(Number);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
}
