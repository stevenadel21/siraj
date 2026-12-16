/* نصوص الكتاب المقدس — فان دايك ١٨٦٥ من ملف eBible المعلن ملك عام (arb-vd) */
let meta = null;
const cache = new Map();

export async function loadMeta() {
  if (meta) return meta;
  const res = await fetch('data/bible/books.json', { cache: 'force-cache' });
  const mt = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.ok || !mt.includes('json')) {
    const e = new Error(`books.json: HTTP ${res.status} ${mt}`);
    e.code = 'NO_BOOK';
    throw e;
  }
  meta = await res.json();
  return meta;
}
export function allBooks() { return meta || []; }
export function bookInfo(id) { return (meta || []).find(b => b.id === id) || null; }
export function booksByTestament(t) { return (meta || []).filter(b => b.testament === t); }
export async function getBook(id) {
  if (cache.has(id)) return cache.get(id);
  const res = await fetch(`data/bible/books/${id}.json`, { cache: 'force-cache' });
  // صفحة 404 من الاستضافة بترجع HTML — من غير الفحص ده الـ json() بيرمي خطأ إنجليزي للواجهة
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.ok || !ct.includes('json')) {
    const e = new Error(`books/${id}.json: HTTP ${res.status} ${ct}`);
    e.code = 'NO_BOOK';
    throw e;
  }
  const json = await res.json();
  cache.set(id, json);
  return json;
}
const chapterCache = new Map();

/* الإصحاح لوحده في ملف صغير (٦ كيلو في المتوسط) بدل ما ننزّل السفر كله (٣٥١ كيلو).
   على نت ضعيف الفرق بين ثانية ودقيقة، ولو الملف مش موجود بنرجع للسفر كامل. */
export async function getChapter(id, ch) {
  const key = `${id}-${ch}`;
  if (chapterCache.has(key)) return chapterCache.get(key);
  try {
    const res = await fetch(`data/bible/ch/${id}-${ch}.json`, { cache: 'force-cache' });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && ct.includes('json')) {
      const arr = await res.json();
      if (Array.isArray(arr)) { chapterCache.set(key, arr); return arr; }
    }
  } catch (e) { /* نرجع للسفر كامل */ }
  const book = await getBook(id);
  const c = book && book[ch - 1];
  if (Array.isArray(c)) chapterCache.set(key, c);
  return Array.isArray(c) ? c : [];
}
export function nextBookId(id, testament) {
  const list = booksByTestament(testament);
  const i = list.findIndex(b => b.id === id);
  return i >= 0 && i < list.length - 1 ? list[i + 1].id : null;
}
export function refName(id, ch, verse) {
  const b = bookInfo(id);
  if (!b) return '';
  const name = id === 'PSA' ? 'مزمور' : b.name;
  const digits = n => String(n).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
  // الإصحاح قبل الآية، ومعزولين LTR عشان الترتيب ما يتقلبش في السياق العربي
  const num = verse ? `${digits(ch)}:${digits(verse)}` : digits(ch);
  return `${name} \u200E${num}\u200E`;
}
