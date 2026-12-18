/* بحث محلي في الكتاب المقدس وفي أقوال الآباء.
   كل حاجة بتتنفّذ على الجهاز: النص كله موجود في data/bible، والاقتباسات في data/explain.
   العربي بيتطبّع في الاتنين (اللي بيدوّر واللي بيتدوّر فيه) عشان البحث من غير تشكيل يلاقي
   النص المشكّل: بنشيل الحركات والتطويل، ونوحّد الألف والياء والهاء. */
import { allBooks, getBook, bookInfo } from './bible.js?v=402';

import { kvGet, kvSet } from './db.js?v=402';

const CORPUS_VERSION = 2;

/* تطبيع عربي: الحركات والتطويل وأشكال الألف والياء */
export function norm(s) {
  return String(s || '')
    .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '') // حركات وتطويل
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

let corpus = null;          // [{b, c, v, n}] — النص نفسه بيتجاب وقت العرض
let corpusBuilding = null;
// الأسفار اللي فشلت في التنزيل: الفهرس الناقص مايتحفظش على الجهاز،
// وأول بحث تاني بيحاول ينزّلها تاني بدل ما يفضل ناقص للأبد
let missingBooks = new Set();

/* بناء فهرس الآيات مرة واحدة، مع تخزينه على الجهاز عشان البحث التاني يبقى فوري */
export async function buildCorpus(onProgress) {
  if (corpus) return corpus;
  if (corpusBuilding) return corpusBuilding;
  corpusBuilding = (async () => {
    try {
      const saved = await kvGet('searchCorpus');
      if (saved && saved.ver === CORPUS_VERSION && Array.isArray(saved.rows) && saved.rows.length) {
        corpus = saved.rows;
        return corpus;
      }
    } catch (e) {}
    const books = allBooks();
    const rows = [];
    const failed = new Set();
    // بننزّل الأسفار مع بعض (٦ في المرة) عشان أول بحث ما ياخدش ثواني طويلة
    const PAR = 6;
    let done = 0;
    for (let i = 0; i < books.length; i += PAR) {
      const slice = books.slice(i, i + PAR);
      const loaded = await Promise.all(slice.map((bk) => getBook(bk.id).catch(() => null)));
      for (let k = 0; k < slice.length; k++) {
        const book = loaded[k];
        const id = slice[k].id;
        done += 1;
        if (onProgress) onProgress(done, books.length);
        if (!book) { failed.add(id); continue; }
        for (let ci = 0; ci < book.length; ci++) {
          const verses = book[ci] || [];
          for (let vi = 0; vi < verses.length; vi++) {
            const t = String(verses[vi] || '');
            if (!t) continue;
            // بنخزّن النص المطبّع بس — النص الأصلي بيتجاب من ملف السفر وقت العرض
            rows.push({ b: id, c: ci + 1, v: vi + 1, n: norm(t) });
          }
        }
      }
    }
    corpus = rows;
    missingBooks = failed;
    // بنحفظ الفهرس بس لو كل الأسفار نزلت — الناقص مايتخزنش
    if (!failed.size) { try { await kvSet('searchCorpus', { ver: CORPUS_VERSION, rows }); } catch (e) {} }
    return corpus;
  })();
  return corpusBuilding;
}

export function corpusReady() { return Boolean(corpus); }

/* الأسفار اللي مانزلتش المرة اللي فاتت: بنحاول تاني، وبنضيف اللي نزل */
async function retryMissing() {
  if (!corpus || !missingBooks.size) return;
  const ids = [...missingBooks];
  missingBooks = new Set();
  for (const id of ids) {
    const book = await getBook(id).catch(() => null);
    if (!book) { missingBooks.add(id); continue; }
    for (let ci = 0; ci < book.length; ci++) {
      const verses = book[ci] || [];
      for (let vi = 0; vi < verses.length; vi++) {
        const t = String(verses[vi] || '');
        if (!t) continue;
        corpus.push({ b: id, c: ci + 1, v: vi + 1, n: norm(t) });
      }
    }
  }
  if (!missingBooks.size) { try { await kvSet('searchCorpus', { ver: CORPUS_VERSION, rows: corpus }); } catch (e) {} }
}

/* النص اللي بيتعرض: بيتجاب من ملف السفر وقت العرض بدل ما يتخزن مرتين */
export async function hydrate(rows) {
  const byBook = new Map();
  for (const r of rows) {
    if (r.t) continue;
    if (!byBook.has(r.b)) byBook.set(r.b, []);
    byBook.get(r.b).push(r);
  }
  for (const [b, list] of byBook) {
    const book = await getBook(b).catch(() => null);
    if (!book) { list.forEach(r => { r.t = ''; }); continue; }
    for (const r of list) {
      const verses = book[r.c - 1] || [];
      r.t = String(verses[r.v - 1] || '');
    }
  }
  return rows;
}

/* بحث في نص الكتاب: بيرجع آيات، مجمّعة بعدين بالسفر والأصحاح */
export async function searchBible(q, opts = {}) {
  const needle = norm(q);
  if (needle.length < 2) return { rows: [], total: 0, needle };
  const rows = await buildCorpus(opts.onProgress);
  if (missingBooks.size) await retryMissing();
  const limit = opts.limit || 300;
  const hits = [];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].n.indexOf(needle) !== -1) {
      hits.push(rows[i]);
      if (hits.length >= limit) break;
    }
  }
  return { rows: hits, total: hits.length, needle, capped: hits.length >= limit };
}

/* ---------- الآباء ---------- */
let fatherData = null;

export async function loadFathers() {
  if (fatherData) return fatherData;
  const books = ['PSA', 'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', 'HEB', 'GEN', 'PROV'];
  const out = [];
  for (const id of books) {
    try {
      const res = await fetch(`data/explain/${id}.json`, { cache: 'force-cache' });
      if (!res.ok) continue;
      const d = await res.json();
      const chs = d.chapters || {};
      for (const ch of Object.keys(chs)) {
        for (const r of (chs[ch].reflections || [])) {
          if (!r || !r.text) continue;
          out.push({
            book: id,
            chapter: Number(ch),
            father: String(r.father || ''),
            work: String(r.work || ''),
            url: String(r.url || ''),
            text: String(r.text),
            original: String(r.original || ''),
            n: norm([r.father, r.work, r.text, r.original].join(' ')),
          });
        }
      }
    } catch (e) { /* سفر بلا اقتباسات */ }
  }
  fatherData = out;
  return out;
}

export async function searchFathers(q, opts = {}) {
  const needle = norm(q);
  if (needle.length < 2) return { rows: [], total: 0, needle };
  const all = await loadFathers();
  const hits = all.filter((r) => r.n.indexOf(needle) !== -1);
  return { rows: hits.slice(0, opts.limit || 100), total: hits.length, needle };
}

/* قايمة الآباء: اسم لكل أب وعدد الأصحاحات اللي فيها كلامه */
export async function fatherIndex() {
  const all = await loadFathers();
  const map = new Map();
  for (const r of all) {
    const key = r.father || 'غير معروف';
    if (!map.has(key)) map.set(key, { father: key, chapters: new Map() });
    map.get(key).chapters.set(`${r.book}:${r.chapter}`, { book: r.book, chapter: r.chapter });
  }
  return [...map.values()]
    .map((v) => ({ father: v.father, count: v.chapters.size, chapters: [...v.chapters.values()] }))
    .sort((a, b) => b.count - a.count || a.father.localeCompare(b.father, 'ar'));
}

export async function chaptersForFather(name) {
  const all = await loadFathers();
  return all.filter((r) => (r.father || 'غير معروف') === name);
}

/* الآية اللي هنروح لها في القارئ: بنحفظها قبل التنقّل والقارئ بيلاقيها */
export function goToVerse(book, chapter, verse, q) {
  try { sessionStorage.setItem('siraj.find', JSON.stringify({ book, chapter, verse, q })); } catch (e) {}
  location.hash = `#/read/${book}/${chapter}`;
}

export function takeFindTarget() {
  try {
    const raw = sessionStorage.getItem('siraj.find');
    if (!raw) return null;
    sessionStorage.removeItem('siraj.find');
    return JSON.parse(raw);
  } catch (e) { return null; }
}

export { bookInfo };
