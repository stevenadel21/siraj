/* شرح الآية: الشرح المكتوب عندنا + اقتباسات الآباء بمصادرها.
   كل اقتباس لازم يكون من مصدر اتقرا فعلًا، ومعه رابطه — ومفيش اقتباس متألّف. */
const cache = new Map();

/* معرّفات الملفات اللي بتختلف عن معرّف السفر في التطبيق */
const EXPLAIN_ALIAS = { PRO: 'PROV' };

/* شرح مباشر من دالة Supabase. فاضي لحد ما الدالة تتنشر والمفتاح يتظبط،
   وساعتها الشاشة بتعرض الشرح المباشر فوق اللي عندنا. */
export const LIVE = {
  url: 'https://eszjrjtitrmkbjjkdntg.supabase.co/functions/v1/siraj-explain',
  key: 'sb_publishable_Fliw91X0sveYlmgnVEzwzg_vUNqh_t9',
};

/* جوجل مشغول: الشاشة بتقولها بكلام واضح بدل ما تسكت */
export const BUSY = '__busy__';

function liveKey(book, ch, v) { return `siraj.explain.${book}.${ch}.${v}`; }

export function cachedLive(book, ch, v) {
  try {
    const raw = localStorage.getItem(liveKey(book, ch, v));
    if (!raw) return '';
    const rec = JSON.parse(raw);
    return rec && rec.body ? String(rec.body) : '';
  } catch (e) { return ''; }
}

/* بيرجع نص الشرح المباشر، أو '' لو الدالة لسه مش متظبطة أو فشلت.
   الفشل مش بيكسر الشاشة: اللي عندنا بيفضل معروض. */
export async function liveExplain(bookId, ch, v, verseText, ref) {
  const book = String(bookId || '').toUpperCase();
  if (!LIVE.url) return '';
  const known = cachedLive(book, ch, v);
  if (known) return known;
  try {
    const res = await fetch(LIVE.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: LIVE.key },
      body: JSON.stringify({ book, chapter: Number(ch), verse: Number(v), text: verseText, ref }),
    });
    if (res.status === 503) {
      let d = null;
      try { d = await res.json(); } catch (e) {}
      if (d && d.error === 'busy') return BUSY;
      return '';
    }
    if (!res.ok) return '';
    const data = await res.json();
    const body = data && data.body ? String(data.body).trim() : '';
    if (!body) return '';
    try { localStorage.setItem(liveKey(book, ch, v), JSON.stringify({ body, at: Date.now() })); } catch (e) {}
    return body;
  } catch (e) {
    return '';
  }
}

/* تسخين الأصحاح في الخلفية: بنطلب من الدالة تجهّز شرح الآيات وتخزنه،
   عشان لما يفتح آية يلاقيها جاهزة بدل ما يستنى. مش بنستنى الرد. */
const warmed = new Set();

export function warmChapter(bookId, ch) {
  // اتقفل ١٨ ديسمبر ٢٠٢٦: مسار warm بقى مقفول بمفتاح إداري على السيرفر،
  // لأن أي حد كان يقدر يشغّله ويحرق حصة الموديل. الدالة بتفضل موجودة
  // عشان الشاشات اللي بتنادي عليها ماتتغيّرش، ومابتكتبش حاجة.
  return;
}

/* عنوان قاعدة البيانات نفسه، مشروع سيراج */
const SB = 'https://eszjrjtitrmkbjjkdntg.supabase.co';

/* شرح الأصحاح المحفوظ (صف واحد لكل أصحاح) — القراية مسموحة للجميع عبر RLS */
const chapterCache = new Map();

export async function chapterExplainFor(bookId, ch) {
  const book = String(bookId || '').toUpperCase();
  const chapter = Number(ch);
  if (!book || !chapter) return '';
  const tag = `${book}:${chapter}`;
  if (chapterCache.has(tag)) return chapterCache.get(tag);
  try {
    const alias = EXPLAIN_ALIAS[book] || book;
    const url = `${SB}/rest/v1/chapter_explanations?select=body&book=eq.${encodeURIComponent(alias)}&chapter=eq.${chapter}&limit=1`;
    const res = await fetch(url, { headers: { apikey: LIVE.key, accept: 'application/json' } });
    if (!res.ok) { chapterCache.set(tag, ''); return ''; }
    const rows = await res.json();
    const body = Array.isArray(rows) && rows[0] && rows[0].body ? String(rows[0].body).trim() : '';
    chapterCache.set(tag, body);
    return body;
  } catch (e) {
    chapterCache.set(tag, '');
    return '';
  }
}

/* «الشرح فيه غلط»: بيسجل ملاحظة على الشرح اللي كتبه الموديل.
   القراءة مقفولة على الجميع — الكتابة بس. */
export async function sendExplainFeedback({ book, chapter, verse, kind }) {
  const dev = (() => {
    try {
      let id = localStorage.getItem('siraj-device');
      if (!id) { id = 'd-' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('siraj-device', id); }
      return id;
    } catch (e) { return 'd-anon'; }
  })();
  try {
    const res = await fetch(`${SB}/rest/v1/explain_feedback`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: LIVE.key, Authorization: 'Bearer ' + LIVE.key, Prefer: 'return=minimal' },
      body: JSON.stringify([{
        book: String(book || '').toUpperCase().slice(0, 4),
        chapter: Number(chapter) || 0,
        verse: Number(verse) || 0,
        kind: String(kind || 'verse').slice(0, 12),
        device: dev,
      }]),
    });
    return res.ok || res.status === 201;
  } catch (e) {
    return false;
  }
}

/* أول اقتباس حرفي بمصدر للأصحاح، من بيانات الاقتباسات الموثقة */
export async function verbatimFor(bookId, ch) {
  const data = await explainFor(bookId, ch);
  const list = (data && data.reflections) || [];
  const hit = list.find((r) => r && r.url && r.text);
  return hit || null;
}

/* الأسفار اللي ليها ملف اقتباسات ثابت في data/explain — غيرها بيتخطى على طول */
const STATIC_EXPLAIN = new Set(['ACT', 'GEN', 'HEB', 'JHN', 'LUK', 'MAT', 'MRK', 'PROV', 'PSA', 'ROM']);

export async function explainFor(bookId, ch) {
  const book = String(bookId || '').toUpperCase();
  if (!book) return null;
  if (cache.has(book)) {
    const d = cache.get(book);
    return (d && d.chapters && d.chapters[String(Number(ch))]) || null;
  }
  const fileName = STATIC_EXPLAIN.has(book) ? book : (EXPLAIN_ALIAS[book] && STATIC_EXPLAIN.has(EXPLAIN_ALIAS[book]) ? EXPLAIN_ALIAS[book] : null);
  if (!fileName) { cache.set(book, null); return null; }
  try {
    let res = await fetch(`data/explain/${fileName}.json`, { cache: 'force-cache' });
    // بعض ملفات الاقتباسات بتتسمّى بمعرّف مختلف عن معرّف السفر في التطبيق
    // (الأمثال: معرّف السفر عندنا PRO والملف اسمه PROV)
    if ((!res || !res.ok) && EXPLAIN_ALIAS[book] && STATIC_EXPLAIN.has(EXPLAIN_ALIAS[book])) {
      res = await fetch(`data/explain/${EXPLAIN_ALIAS[book]}.json`, { cache: 'force-cache' });
    }
    const data = res && res.ok ? await res.json() : null;
    cache.set(book, data);
    return (data && data.chapters && data.chapters[String(Number(ch))]) || null;
  } catch (e) {
    cache.set(book, null);
    return null;
  }
}
