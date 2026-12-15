let pool = null;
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
export async function verseOfDay(d = new Date()) {
  const list = await versePool();
  return list[dayOfYear(d) % list.length];
}
