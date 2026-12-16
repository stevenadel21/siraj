let pool = null;
const TODAY_KEY = 'siraj.verse.today';

function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export async function versePool() {
  if (pool) return pool;
  const res = await fetch('data/verses.json', { cache: 'force-cache' });
  pool = await res.json();
  return pool;
}

export function dayOfYear(d = new Date()) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d - start) / 86400000);
}

/* آية اليوم محفوظة زي ما هي، فأي مسار محتاجها (الإشعار مثلًا) مابيستناش
   تحميل المجموع كله ولا بيفكّه من جديد */
export function storedVerse(d = new Date()) {
  try {
    const r = JSON.parse(localStorage.getItem(TODAY_KEY) || 'null');
    if (r && r.day === dayKey(d) && r.v && r.v.t) return r.v;
  } catch (e) {}
  return null;
}

export async function verseOfDay(d = new Date()) {
  const known = storedVerse(d);
  if (known) return known;
  const list = await versePool();
  const v = list[dayOfYear(d) % list.length];
  try { localStorage.setItem(TODAY_KEY, JSON.stringify({ day: dayKey(d), v })); } catch (e) {}
  return v;
}
