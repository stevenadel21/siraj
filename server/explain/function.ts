// Supabase Edge Function: siraj-explain
// بيشرح آية بالعامية المصرية بمفتاح Gemini اللي في أسرار الدالة بس.
// المفتاح عمره ما بيتحط في الريبو ولا في التطبيق ولا في أي رسالة.
//
// الأسرار: GEMINI_API_KEY (لازم)، GEMINI_MODEL (اختياري)،
// SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY (بيتحطوا تلقائيًا).
// الجدول والصلاحيات: server/explain/schema.sql
import { createClient } from 'npm:@supabase/supabase-js@2';

type Req = {
  book?: string; chapter?: number; verse?: number; text?: string; ref?: string;
  probe?: string; warm?: { book?: string; chapter?: number; from?: number; budgetMs?: number };
  chapterExplain?: { book?: string; chapter?: number };
  queue?: { budgetMs?: number; maxChapters?: number };
};

// الأصول المسموحة: موقع التطبيق بس. تطبيق أندرويد (TWA) بيفتح نفس الأصل،
// فمش محتاج سطر زيادة. أي أصل تاني المتصفح بيمنعه لوحده.
const APP_ORIGINS = new Set(['https://stevenadel21.github.io']);

function corsFor(req: Request) {
  const origin = req.headers.get('origin') || '';
  return {
    'access-control-allow-origin': APP_ORIGINS.has(origin) ? origin : 'https://stevenadel21.github.io',
    'access-control-allow-headers': 'content-type, apikey, authorization, x-admin-key',
    'access-control-allow-methods': 'POST, OPTIONS',
    'vary': 'origin',
  };
}

const json = (body: unknown, status = 200, cors: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...cors },
  });

// ترتيب القراءة: اللي هو فيه والكتب اللي حواليه الأول، وبعدين باقي الكتاب المقدس بترتيبه
const CANON = ['GEN','EXO','LEV','NUM','DEU','JOS','JDG','RUT','1SA','2SA','1KI','2KI','1CH','2CH','EZR','NEH','EST','JOB','PSA','PRO','ECC','SNG','ISA','JER','LAM','EZK','DAN','HOS','JOL','AMO','OBA','JON','MIC','NAM','HAB','ZEP','HAG','ZEC','MAL','MAT','MRK','LUK','JHN','ACT','ROM','1CO','2CO','GAL','EPH','PHP','COL','1TH','2TH','1TI','2TI','TIT','PHM','HEB','JAS','1PE','2PE','1JN','2JN','3JN','JUD','REV'];
const PRIORITY = ['JHN','MAT','MRK','LUK','PSA','ROM','HEB','PRO','GEN','ACT','1CO','2CO'];
const READING_ORDER = [...PRIORITY.filter((b, i, a) => a.indexOf(b) === i), ...CANON];

const CHAPTER_PROMPT = (name: string, chapter: number, text: string) => `أنت بتشرح الكتاب المقدس لشاب مصري.
الأصحاح: ${name} ${chapter}
النص:
${text}

اكتب شرح للأصحاح كله بالعامية المصرية البسيطة:
- ٦ لـ ٨ جمل قصيرة.
- ابدأ بفكرة الأصحاح الأساسية، وبعدين أهم اللي فيه، وبعدين إيه اللي يقوله للي بيقراه النهاردة.
- من غير اقتباسات لأي أب من الكنيسة، ومن غير نسبة كلام لحد.
- متخترعش تفاصيل تاريخية مش في النص.
- اكتب بالعربي بس، ومن غير عناوين ولا نقاط مرقمة.`;

const PROMPT = (ref: string, text: string) => `أنت بتشرح الكتاب المقدس لشاب مصري.
الآية: «${text}»
المرجع: ${ref}

اكتب شرح للآية دي بالعامية المصرية البسيطة، من غير كلام كنسي صعب:
- ٤ لـ ٦ جمل قصيرة.
- ابدأ بمعنى الآية في سياقها، وبعدين إيه اللي تقوله للي بيقراها النهاردة.
- متكتبش اقتباس لأي أب من الكنيسة ولا تنسب كلام لحد. الاقتباسات بتيجي من مصادرنا إحنا.
- متخترعش تفاصيل تاريخية مش في الآية.
- لو الآية مش مفهومة لوحدها، قول إنها محتاجة الإصحاح اللي حواليها بدل ما تخمّن.
- اكتب بالعربي بس، ومن غير عناوين ولا نقاط مرقمة.`;

// الخفيف الأول عشان السرعة والتكلفة، والتقيل احتياطي لو الخفيف مشغول
const MODEL_ORDER = (preferred?: string) =>
  [preferred, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash']
    .filter((m): m is string => !!m)
    .filter((m, i, a) => a.indexOf(m) === i);

type Gen = { body: string; model: string; usage: unknown } | { error: string; tried: unknown[] };

async function generate(key: string, models: string[], ref: string, text: string, prompt?: string): Promise<Gen> {
  const tried: { model: string; status: number; detail: string }[] = [];
  // التفكير مطفّي: بيكلّف خمس أضعاف وبيقطع الشرح. الموديلات الصغيرة بترفض الخيار ده،
  // فبنجرب من غيره لو رجّعت «invalid argument».
  // مهلة لكل محاولة: طلب واحد بيعلّق = التيك كله بيعلّق، والمنصة بتقتله من غير سبب واضح
  const call = (model: string, thinking: boolean) =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt || PROMPT(ref, text) }] }],
        generationConfig: thinking
          ? { temperature: 0.6, maxOutputTokens: 2048, thinkingConfig: { thinkingBudget: 0 } }
          : { temperature: 0.6, maxOutputTokens: 2048 },
      }),
    });

  for (const model of models) {
    let res: Response;
    let thinking = true;
    try {
      res = await call(model, thinking);
      if (res.status === 400) {
        // نفس الموديل من غير إطفاء التفكير
        const first = await res.clone().text().catch(() => '');
        if (/invalid argument/i.test(first)) {
          thinking = false;
          res = await call(model, thinking);
        }
      }
      for (let i = 0; i < 2 && res.status === 503; i++) {
        await new Promise((r) => setTimeout(r, i === 0 ? 600 : 1400));
        res = await call(model, thinking);
      }
    } catch {
      tried.push({ model, status: 0, detail: 'fetch_threw' });
      continue;
    }
    if (res.status === 503) {
      tried.push({ model, status: 503, detail: 'busy_after_retries' });
      continue;
    }
    if (!res.ok) {
      const raw = await res.text().catch(() => '');
      let msg = raw.slice(0, 220);
      try { msg = String((JSON.parse(raw)?.error?.message || raw)).slice(0, 220); } catch { /* keep raw */ }
      tried.push({ model, status: res.status, detail: msg });
      // 404 أو 429 أو موديل مش متاح: نجرب اللي بعده بدل ما نقف
      if (res.status === 404 || res.status === 429 || /not found|not supported|unknown model|not available|quota|invalid argument/i.test(msg)) continue;
      return { error: 'gemini_failed', tried };
    }
    const data = await res.json();
    const out = (data?.candidates?.[0]?.content?.parts || [])
      .map((p: { text?: string }) => p.text || '').join('').trim();
    if (!out) { tried.push({ model, status: 200, detail: 'empty_candidate' }); continue; }
    return { body: out, model, usage: data?.usageMetadata || null };
  }
  const allBusy = tried.length > 0 && tried.every((t) => t.status === 503);
  return { error: allBusy ? 'busy' : 'no_model_answered', tried };
}

/* ---------- المفتاح الإداري ----------
   المسارات اللي التطبيق مش محتاجها (تسخين، طابور، فحص، شرح أصحاح كامل)
   مقفولة بمفتاح في أسرار الدالة: SIRAJ_ADMIN_KEY. */
function isAdmin(req: Request) {
  const want = String(Deno.env.get('SIRAJ_ADMIN_KEY') || '');
  const got = req.headers.get('x-admin-key') || '';
  if (!want || !got) return false;
  // مقارنة بطول ثابت عشان الوقت مايفرقش
  if (want.length !== got.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

/* ---------- حد الطلبات ----------
   صف لكل طلب، والـIP بيتخزن مشفّر. لو الجدول مش موجود الخدمة بتكمل —
   القفل مش أكتر أمانًا من إن الشرح نفسه يفضل شغال. */
async function rateOk(sb: any, req: Request, bucket: string, limit: number) {
  try {
    const fwd = req.headers.get('x-forwarded-for') || '';
    const ip = (fwd.split(',')[0] || '').trim() || req.headers.get('cf-connecting-ip') || 'unknown';
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + '|siraj'));
    const hash = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error } = await sb.from('explain_rate')
      .select('*', { count: 'exact', head: true })
      .eq('ip_hash', hash).eq('bucket', bucket).gte('at', since);
    if (error) return true;
    if ((count || 0) >= limit) return false;
    await sb.from('explain_rate').insert({ ip_hash: hash, bucket });
    // تنضيف خفيف من غير ما نعلّق الطلب
    if (Math.random() < 0.02) {
      try { await sb.from('explain_rate').delete().lt('at', new Date(Date.now() - 2 * 86400000).toISOString()); } catch { /* مش حرج */ }
    }
    return true;
  } catch {
    return true;
  }
}

/* ---------- نص الآية من بياناتنا إحنا ----------
   النص اللي بيتبعت من التطبيق بيتشال خالص. النص بيتقرا من ملفات الكتاب
   اللي التطبيق نفسه بيقرا منها، فمحدش يقدر يزرع شرحًا لنص من عنده. */
const BIBLE_ORIGIN = 'https://stevenadel21.github.io/siraj/data/bible';
let countsCache: Map<string, number> | null = null;

async function bookCounts(): Promise<Map<string, number>> {
  if (countsCache) return countsCache;
  const map = new Map<string, number>();
  try {
    const r = await fetch(`${BIBLE_ORIGIN}/books.json`, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    const meta = await r.json();
    if (Array.isArray(meta)) for (const b of meta) map.set(String(b.id).toUpperCase(), Number(b.chapters) || 0);
  } catch { /* بنرجع للتحقق من الملف نفسه */ }
  countsCache = map;
  return map;
}

async function chapterVerses(book: string, chapter: number): Promise<string[] | null> {
  try {
    const r = await fetch(`${BIBLE_ORIGIN}/books/${book}.json`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) return null;
    const all = await r.json();
    const ch = Array.isArray(all) ? all[chapter - 1] : null;
    if (!Array.isArray(ch)) return null;
    return ch.map((t: unknown) => String(t || ''));
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  const cors = corsFor(req);
  const out = (b: unknown, st = 200) => json(b, st, cors);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out({ error: 'POST only' }, 405);

  // سقف حجم الطلب: الطلبات دي كلها كائنات صغيرة
  const len = Number(req.headers.get('content-length') || 0);
  if (len > 8192) return out({ error: 'too_large' }, 413);

  let body: Req;
  try { body = await req.json(); } catch { return out({ error: 'bad json' }, 400); }

  // المفاتيح: الأساسي ووراه الاحتياطي، كلهم من أسرار الدالة بس — عمرهم ما بيوصلوا للريبو
  const KEYS = ['GEMINI_API_KEY', 'GEMINI_API_KEY_2', 'GEMINI_API_KEY_3', 'GEMINI_API_KEY_4']
    .map((name, i) => ({ tag: `k${i + 1}`, key: String(Deno.env.get(name) || '').replace(/[\s,;'"`]+/g, '') }))
    .filter((k) => k.key.length > 0);
  const rawKey = KEYS[0] ? KEYS[0].key : '';
  const key = rawKey;
  if (!KEYS.length) return out({ error: 'not_configured' }, 503);

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const admin = isAdmin(req);

  if (body.probe === 'hash') {
    if (!admin) return out({ error: 'not_found' }, 404);
    const target = '98a1eef3e9de770311a0e75eeb56b5d0bb99bcf051839b44a00ecf75b7527cbe';
    const sha = async (v: string) => {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    };
    return out({
      rawLen: rawKey.length, cleanLen: key.length,
      matchRaw: (await sha(rawKey)) === target, matchClean: (await sha(key)) === target,
    });
  }

  if (body.probe === 'db') {
    if (!admin) return out({ error: 'not_found' }, 404);
    const w = await sb.from('verse_explanations').upsert(
      { book: 'ZZZ', chapter: 1, verse: 1, body: 'probe', model: 'probe', source: 'probe' },
      { onConflict: 'book,chapter,verse' },
    );
    const r = await sb.from('verse_explanations').select('body').eq('book', 'ZZZ').eq('chapter', 1).eq('verse', 1).maybeSingle();
    await sb.from('verse_explanations').delete().eq('book', 'ZZZ');
    return out({
      writeError: w.error ? String(w.error.message || w.error) : null,
      readError: r.error ? String(r.error.message || r.error) : null,
      readBack: r.data ? !!r.data.body : false,
    });
  }

  const models = MODEL_ORDER(Deno.env.get('GEMINI_MODEL') || undefined);

  // سلسلة المفاتيح: بنجرب الأساسي الأول، ولو قال خلصت الحصة (429 على كل الموديلات)
  // بنروح للمفتاح اللي بعده. أي خطأ حقيقي بيوقف على طول — ممنوع نلفّ ونخبّي عطل.
  // كل أصحاح بيتسجل معاه المفتاح اللي عمله في عمود source.
  const keyStats: Record<string, number> = {};
  const generateAny = async (ref: string, text: string, prompt?: string) => {
    let last: { error: string; tried?: unknown[] } = { error: 'no_model_answered' };
    for (const k of KEYS) {
      const g = await generate(k.key, models, ref, text, prompt);
      if (!('error' in g)) {
        keyStats[k.tag] = (keyStats[k.tag] || 0) + 1;
        return { ...g, tag: k.tag };
      }
      last = { error: g.error, tried: g.tried };
      const tried = (g.tried || []) as { status?: number }[];
      const onlyQuota = tried.length > 0 && tried.every((t) => t.status === 429 || t.status === 404);
      if (!onlyQuota) return { ...g, tag: k.tag }; // عطل حقيقي: ما نلفّش على مفتاح تاني
    }
    return last;
  };

  // تسخين أصحاح كامل: بيملا الكاش من غير ما التطبيق يستنى
  if (body.warm) {
    if (!admin) return out({ error: 'not_found' }, 404);
    const book = String(body.warm.book || '').toUpperCase().slice(0, 4);
    const chapter = Number(body.warm.chapter);
    if (!book || !chapter) return out({ error: 'warm needs book and chapter' }, 400);
    const budgetMs = Math.min(Math.max(Number(body.warm.budgetMs) || 45000, 5000), 90000);
    const started = Date.now();

    let verses: string[] = [];
    try {
      const r = await fetch(`https://stevenadel21.github.io/siraj/data/bible/books/${book}.json`, { cache: 'no-store' });
      const all = await r.json();
      verses = (all?.[chapter - 1] || []).map((t: unknown) => String(t || ''));
    } catch {
      return out({ error: 'chapter_text_unavailable', book, chapter }, 502);
    }
    if (!verses.length) return out({ error: 'chapter_not_found', book, chapter }, 404);

    const { data: rows } = await sb.from('verse_explanations')
      .select('verse').eq('book', book).eq('chapter', chapter);
    const have = new Set((rows || []).map((x: { verse: number }) => Number(x.verse)));

    const made: number[] = [];
    const failed: number[] = [];
    let nextFrom: number | null = null;
    for (let v = Math.max(1, Number(body.warm.from) || 1); v <= verses.length; v++) {
      if (have.has(v)) continue;
      if (Date.now() - started > budgetMs) { nextFrom = v; break; }
      const text = verses[v - 1].trim();
      if (!text) continue;
      const g = await generateAny(`${book} ${chapter}:${v}`, text);
      if ('error' in g) { failed.push(v); if (g.error === 'busy') { nextFrom = v; break; } continue; }
      await sb.from('verse_explanations').upsert(
        { book, chapter, verse: v, body: g.body, model: g.model, source: `gemini:${(g as { tag?: string }).tag || 'k1'}` },
        { onConflict: 'book,chapter,verse' },
      );
      made.push(v);
    }
    return out({
      book, chapter, verses: verses.length, alreadyCached: have.size,
      made: made.length, madeVerses: made.slice(0, 60), failed: failed.slice(0, 20),
      nextFrom, ms: Date.now() - started,
    });
  }

  // شرح أصحاح كامل — بيتحفظ في chapter_explanations
  const genChapter = async (bk: string, ch: number) => {
    const { data: have } = await sb.from('chapter_explanations')
      .select('body').eq('book', bk).eq('chapter', ch).maybeSingle();
    if (have && have.body) return { cached: true, body: have.body };
    let verses: string[] = [];
    try {
      const r = await fetch(`https://stevenadel21.github.io/siraj/data/bible/books/${bk}.json`, { cache: 'no-store' });
      const all = await r.json();
      verses = (all?.[ch - 1] || []).map((t: unknown) => String(t || ''));
    } catch { return { error: 'chapter_text_unavailable' }; }
    if (!verses.length) return { error: 'chapter_not_found' };
    const text = verses.join('\n').slice(0, 12000);
    const g = await generateAny(`${bk} ${ch}`, text, CHAPTER_PROMPT(bk, ch, text));
    if ('error' in g) return { error: g.error, tried: (g as { tried?: unknown[] }).tried };
    const u = (g.usage || {}) as { promptTokenCount?: number; candidatesTokenCount?: number };
    await sb.from('chapter_explanations').upsert({
      book: bk, chapter: ch, body: g.body, model: g.model, source: `gemini:${(g as { tag?: string }).tag || 'k1'}`,
      prompt_tokens: u.promptTokenCount || 0, output_tokens: u.candidatesTokenCount || 0,
    }, { onConflict: 'book,chapter' });
    return { cached: false, body: g.body, model: g.model, key: (g as { tag?: string }).tag || 'k1', usage: g.usage };
  };

  if (body.chapterExplain) {
    if (!admin) return out({ error: 'not_found' }, 404);
    const bk = String(body.chapterExplain.book || '').toUpperCase().slice(0, 4);
    const ch = Number(body.chapterExplain.chapter);
    if (!bk || !ch) return out({ error: 'chapterExplain needs book and chapter' }, 400);
    const r = await genChapter(bk, ch);
    if (r.error) return out({ error: r.error === 'busy' ? 'busy' : 'unavailable' }, r.error === 'busy' ? 503 : 502);
    return out({ cached: r.cached, body: r.body, model: (r as { model?: string }).model });
  }

  // الطابور: بيمشي على الكتاب المقدس بالترتيب، بيوقف لو جوجل قال خلصت الحصة
  if (body.queue) {
    /* الطابور مش من التطبيق. تيك المالك (اللي بيمشي كل ربع ساعة) لسه بيجي
       من غير مفتاح، فبنسمح له بحدود ضيقة ثابتة وحد طلبات صغير لكل IP:
       مش هيعمل أكتر من اللي المالك بيعمله، ومش هيقدر ياخد الحصة كلها.
       أول ما تيك المالك يبعت x-admin-key، اقفل الفرع ده (خلي admin شرط). */
    if (!admin) {
      if (!(await rateOk(sb, req, 'queue', 6))) return out({ error: 'rate_limited' }, 429);
    }
    const maxBudget = admin ? 90000 : 35000;
    const maxCount = admin ? 40 : 12;
    const budgetMs = Math.min(Math.max(Number(body.queue.budgetMs) || 50000, 5000), maxBudget);
    const maxChapters = Math.min(Math.max(Number(body.queue.maxChapters) || 12, 1), maxCount);
    const started = Date.now();
    const made: string[] = [];
    let cachedSkipped = 0;
    let scanned = 0;
    let quotaHit = false;
    let stoppedAt: string | null = null;
    // آخر سبب فشل، بيترجع مع الرد عشان التيك اللي بعده يعرف ليه اللي قبله ماعملش حاجة
    let lastError: { error: string; tried?: unknown[] } | null = null;
    const { count: doneBefore } = await sb.from('chapter_explanations').select('*', { count: 'exact', head: true });
    // بدل ما كل تيك ينزّل كل كتب العهد القديم من الأول ويسيب اللي خلص،
    // بنقرا اللي خلص مرة واحدة، وبنعرف عدد الأصحاحات من ملف صغير واحد.
    const haveByBook = new Map<string, Set<number>>();
    /* Supabase بيرجّع ١٠٠٠ صف كحد أقصى في الرد الواحد. القراية من غير تقسيم
       كانت بتخلي الطابور يفتكر أصحاحات مخزّنة إنها ناقصة، فيصرف التيك كله
       عليها وهي راجعة cached، و«made» يقول ١٢ والعدد الحقيقي واقف مكانه. */
    const PAGE = 1000;
    for (let from = 0; ; from += PAGE) {
      const { data: page, error: pageErr } = await sb.from('chapter_explanations')
        .select('book,chapter')
        .order('book', { ascending: true })
        .order('chapter', { ascending: true })
        .range(from, from + PAGE - 1);
      if (pageErr) break;
      const rows = (page || []) as { book: string; chapter: number }[];
      for (const row of rows) {
        const set = haveByBook.get(row.book) || new Set<number>();
        set.add(Number(row.chapter));
        haveByBook.set(row.book, set);
      }
      if (rows.length < PAGE) break;
    }
    let counts: Map<string, number> = new Map();
    try {
      const metaRes = await fetch('https://stevenadel21.github.io/siraj/data/bible/books.json', { cache: 'no-store' });
      const meta = await metaRes.json();
      if (Array.isArray(meta)) counts = new Map(meta.map((b: { id: string; chapters: number }) => [b.id, Number(b.chapters)]));
    } catch { /* لو الملف مش راضي ينزل، نرجع لطريقة الكتب واحدة واحدة */ }
    for (const bk of READING_ORDER) {
      if (Date.now() - started > budgetMs || made.length >= maxChapters || quotaHit) break;
      let total = counts.get(bk) || 0;
      if (!total) {
        try {
          const r = await fetch(`https://stevenadel21.github.io/siraj/data/bible/books/${bk}.json`, { cache: 'no-store' });
          const all = await r.json();
          total = Array.isArray(all) ? all.length : 0;
        } catch { continue; }
      }
      if (!total) continue;
      let have = haveByBook.get(bk);
      if (!have) {
        const { data: rows } = await sb.from('chapter_explanations').select('chapter').eq('book', bk);
        have = new Set((rows || []).map((x: { chapter: number }) => Number(x.chapter)));
        haveByBook.set(bk, have);
      }
      // الكتاب اللي خلص بالكامل بيتعدّى من غير أي تنزيل
      if (have.size >= total) continue;
      for (let ch = 1; ch <= total; ch++) {
        if (have.has(ch)) continue;
        if (Date.now() - started > budgetMs || made.length >= maxChapters) { stoppedAt = `${bk} ${ch}`; break; }
        scanned++;
        const r = await genChapter(bk, ch);
        if (r.error) {
          // نقص بيانات في المصدر بس هو اللي بنعديه. أي فشل من الموديل (حصة خلصت، مفيش موديل رد)
          // بيوقف الطابور مكانه — ممنوع نعدّي أصحاح من غير ما نعمله، وإلا الطابور يمشي على الفاضي.
          if (r.error === 'chapter_text_unavailable' || r.error === 'chapter_not_found') continue;
          quotaHit = true;
          lastError = { error: r.error, tried: r.tried };
          stoppedAt = `${bk} ${ch}`;
          break;
        }
        // مخزّن خلاص: مش شغل جداد ومش بيتحسب من سقف التيك
        if (r.cached) { cachedSkipped++; continue; }
        made.push(`${bk} ${ch}`);
        have.add(ch);
        // لو الأصحاح الواحد خد وقته، نقف هنا بدل ما نسحب التيك كله
        if (Date.now() - started > budgetMs) { stoppedAt = `${bk} ${ch + 1}`; break; }
      }
      if (stoppedAt) break;
    }
    const { count: doneAfter } = await sb.from('chapter_explanations').select('*', { count: 'exact', head: true });
    const done = doneAfter || 0;
    const grew = done - (doneBefore || 0);
    /* السطر بيقول اللي حصل فعلاً: كام أصحاح جديد اتخزن، وكام اتشاف مخزّن،
       وكام واحد اتفحص — مش كام واحد كان نفسه يعمل. */
    const log = `new ${made.length} · cached ${cachedSkipped} · scanned ${scanned} · stored ${doneBefore || 0}→${done}`;
    return out({
      made: made.length, madeChapters: made, cachedSkipped, scanned, log,
      storedGrew: grew, quotaHit, stoppedAt, lastError, keys: keyStats,
      chaptersDone: done, total: 1189, startedFrom: doneBefore || 0,
      ms: Date.now() - started,
    });
  }

  if (body.probe === 'stats') {
    if (!admin) return out({ error: 'not_found' }, 404);
    const { count } = await sb.from('chapter_explanations').select('*', { count: 'exact', head: true });
    const { data: rows } = await sb.from('chapter_explanations').select('prompt_tokens, output_tokens');
    let pin = 0, pout = 0;
    for (const r of (rows || []) as { prompt_tokens: number; output_tokens: number }[]) {
      pin += Number(r.prompt_tokens || 0); pout += Number(r.output_tokens || 0);
    }
    return out({
      chaptersDone: count || 0, total: 1189, promptTokens: pin, outputTokens: pout,
      costUsd: +(pin * 0.30 / 1e6 + pout * 2.50 / 1e6).toFixed(6),
    });
  }

  // المسار العام: آية واحدة بس. النص من ملفاتنا، والمرجع من الأرقام.
  if (!(await rateOk(sb, req, 'verse', 20))) return out({ error: 'rate_limited' }, 429);

  const book = String(body.book || '').toUpperCase();
  const chapter = Number(body.chapter);
  const verse = Number(body.verse);
  if (!CANON.includes(book)) return out({ error: 'bad_ref' }, 400);
  if (!Number.isInteger(chapter) || chapter < 1) return out({ error: 'bad_ref' }, 400);
  if (!Number.isInteger(verse) || verse < 1) return out({ error: 'bad_ref' }, 400);
  const counts = await bookCounts();
  const totalChapters = counts.get(book) || 0;
  if (totalChapters && chapter > totalChapters) return out({ error: 'bad_ref' }, 400);
  const verses = await chapterVerses(book, chapter);
  if (!verses) return out({ error: 'unavailable' }, 502);
  if (verse > verses.length) return out({ error: 'bad_ref' }, 400);
  const text = String(verses[verse - 1] || '').trim().slice(0, 800);
  if (!text) return out({ error: 'bad_ref' }, 400);

  const t0 = Date.now();
  const { data: hit, error: readErr } = await sb
    .from('verse_explanations')
    .select('body, model')
    .eq('book', book).eq('chapter', chapter).eq('verse', verse)
    .maybeSingle();
  if (hit && hit.body) return out({ body: hit.body, cached: true, model: hit.model, ms: Date.now() - t0 });
  if (readErr) return out({ error: 'unavailable' }, 500);

  const ref = `${book} ${chapter}:${verse}`;
  const g = await generateAny(ref, text);
  // تفاصيل الفشل (الموديلات اللي اتجربت ونص جوجل) بتفضل على السيرفر
  if ('error' in g) return out({ error: g.error === 'busy' ? 'busy' : 'unavailable' }, g.error === 'busy' ? 503 : 502);

  const { error: writeErr } = await sb.from('verse_explanations').upsert(
    { book, chapter, verse, body: g.body, model: g.model, source: `gemini:${(g as { tag?: string }).tag || 'k1'}` },
    { onConflict: 'book,chapter,verse' },
  );
  return out({
    body: g.body, cached: false, model: g.model, usage: g.usage, ms: Date.now() - t0,
    cacheWrite: writeErr ? 'failed' : 'ok',
  });
});
