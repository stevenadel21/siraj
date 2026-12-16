/* شرح الآية: الشرح المكتوب عندنا + اقتباسات الآباء بمصادرها.
   كل اقتباس لازم يكون من مصدر اتقرا فعلًا، ومعه رابطه — ومفيش اقتباس متألّف. */
const cache = new Map();

export async function explainFor(bookId, ch) {
  const book = String(bookId || '').toUpperCase();
  if (!book) return null;
  if (cache.has(book)) {
    const d = cache.get(book);
    return (d && d.chapters && d.chapters[String(Number(ch))]) || null;
  }
  try {
    const res = await fetch(`data/explain/${book}.json`, { cache: 'force-cache' });
    const data = res && res.ok ? await res.json() : null;
    cache.set(book, data);
    return (data && data.chapters && data.chapters[String(Number(ch))]) || null;
  } catch (e) {
    cache.set(book, null);
    return null;
  }
}
