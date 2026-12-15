/* نصوص الكتاب المقدس — فان دايك ١٨٦٥ من ملف eBible المعلن ملك عام (arb-vd) */
let meta = null;
const cache = new Map();

export async function loadMeta() {
  if (meta) return meta;
  const res = await fetch('data/bible/books.json', { cache: 'force-cache' });
  meta = await res.json();
  return meta;
}
export function allBooks() { return meta || []; }
export function bookInfo(id) { return (meta || []).find(b => b.id === id) || null; }
export function booksByTestament(t) { return (meta || []).filter(b => b.testament === t); }
export async function getBook(id) {
  if (cache.has(id)) return cache.get(id);
  const res = await fetch(`data/bible/books/${id}.json`, { cache: 'force-cache' });
  const json = await res.json();
  cache.set(id, json);
  return json;
}
export async function getChapter(id, ch) {
  const book = await getBook(id);
  return book[ch - 1] || [];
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
