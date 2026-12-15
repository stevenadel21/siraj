/*
  تأملات الآباء — مدخل واحد لكل إصحاح
  الملف: data/fathers/<BOOK>.json
  الشكل: { "book": "GEN", "chapters": { "1": { "text": "...", "father": "...", "source": "..." } } }
  لو الملف مش موجود أو الإصحاح مالوش مدخل، بيرجع null — والواجهة بتفضل زي ما هي
*/
const cache = new Map();

function pick(v) {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'object') return v.text || v.body || v.quote || null;
  return null;
}

export async function fathersFor(bookId, ch) {
  const book = String(bookId || '').toUpperCase();
  if (!book) return null;
  let data = cache.get(book);
  if (data === undefined) {
    try {
      const res = await fetch(`data/fathers/${book}.json`, { cache: 'force-cache' });
      data = res && res.ok ? await res.json() : null;
    } catch (e) {
      data = null;
    }
    cache.set(book, data);
  }
  if (!data || typeof data !== 'object') return null;
  const chapters = data.chapters && typeof data.chapters === 'object' ? data.chapters : data;
  const entry = chapters[String(Number(ch))] || chapters[String(ch)] || null;
  const text = pick(entry);
  if (!text) return null;
  const src = entry && typeof entry === 'object' ? entry : {};
  return {
    text: String(text).trim(),
    father: String(src.father || src.author || src.by || '').trim(),
    source: String(src.source || src.work || src.ref || '').trim(),
  };
}
