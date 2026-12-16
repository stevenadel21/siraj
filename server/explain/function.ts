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
};

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, apikey, authorization',
  'access-control-allow-methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS },
  });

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

async function generate(key: string, models: string[], ref: string, text: string): Promise<Gen> {
  const tried: { model: string; status: number; detail: string }[] = [];
  // التفكير مطفّي: بيكلّف خمس أضعاف وبيقطع الشرح. الموديلات الصغيرة بترفض الخيار ده،
  // فبنجرب من غيره لو رجّعت «invalid argument».
  const call = (model: string, thinking: boolean) =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: PROMPT(ref, text) }] }],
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  let body: Req;
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }

  // المفتاح بيتنضف من كل المسافات والعلامات
  const rawKey = String(Deno.env.get('GEMINI_API_KEY') || '');
  const key = rawKey.replace(/[\s,;'"`]+/g, '');
  if (!key) return json({ error: 'not_configured' }, 503);

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  if (body.probe === 'hash') {
    const target = '98a1eef3e9de770311a0e75eeb56b5d0bb99bcf051839b44a00ecf75b7527cbe';
    const sha = async (v: string) => {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    };
    return json({
      rawLen: rawKey.length, cleanLen: key.length,
      matchRaw: (await sha(rawKey)) === target, matchClean: (await sha(key)) === target,
    });
  }

  if (body.probe === 'db') {
    const w = await sb.from('verse_explanations').upsert(
      { book: 'ZZZ', chapter: 1, verse: 1, body: 'probe', model: 'probe', source: 'probe' },
      { onConflict: 'book,chapter,verse' },
    );
    const r = await sb.from('verse_explanations').select('body').eq('book', 'ZZZ').eq('chapter', 1).eq('verse', 1).maybeSingle();
    await sb.from('verse_explanations').delete().eq('book', 'ZZZ');
    return json({
      writeError: w.error ? String(w.error.message || w.error) : null,
      readError: r.error ? String(r.error.message || r.error) : null,
      readBack: r.data ? !!r.data.body : false,
    });
  }

  const models = MODEL_ORDER(Deno.env.get('GEMINI_MODEL') || undefined);

  // تسخين أصحاح كامل: بيملا الكاش من غير ما التطبيق يستنى
  if (body.warm) {
    const book = String(body.warm.book || '').toUpperCase().slice(0, 4);
    const chapter = Number(body.warm.chapter);
    if (!book || !chapter) return json({ error: 'warm needs book and chapter' }, 400);
    const budgetMs = Math.min(Math.max(Number(body.warm.budgetMs) || 45000, 5000), 90000);
    const started = Date.now();

    let verses: string[] = [];
    try {
      const r = await fetch(`https://stevenadel21.github.io/siraj/data/bible/books/${book}.json`, { cache: 'no-store' });
      const all = await r.json();
      verses = (all?.[chapter - 1] || []).map((t: unknown) => String(t || ''));
    } catch {
      return json({ error: 'chapter_text_unavailable', book, chapter }, 502);
    }
    if (!verses.length) return json({ error: 'chapter_not_found', book, chapter }, 404);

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
      const g = await generate(key, models, `${book} ${chapter}:${v}`, text);
      if ('error' in g) { failed.push(v); if (g.error === 'busy') { nextFrom = v; break; } continue; }
      await sb.from('verse_explanations').upsert(
        { book, chapter, verse: v, body: g.body, model: g.model, source: 'gemini' },
        { onConflict: 'book,chapter,verse' },
      );
      made.push(v);
    }
    return json({
      book, chapter, verses: verses.length, alreadyCached: have.size,
      made: made.length, madeVerses: made.slice(0, 60), failed: failed.slice(0, 20),
      nextFrom, ms: Date.now() - started,
    });
  }

  const book = String(body.book || '').toUpperCase().slice(0, 4);
  const chapter = Number(body.chapter);
  const verse = Number(body.verse);
  const text = String(body.text || '').trim().slice(0, 800);
  if (!book || !chapter || !verse || !text) return json({ error: 'book, chapter, verse and text are required' }, 400);

  const t0 = Date.now();
  const { data: hit, error: readErr } = await sb
    .from('verse_explanations')
    .select('body, model')
    .eq('book', book).eq('chapter', chapter).eq('verse', verse)
    .maybeSingle();
  if (hit && hit.body) return json({ body: hit.body, cached: true, model: hit.model, ms: Date.now() - t0 });
  if (readErr) return json({ error: 'cache_read_failed', detail: String(readErr.message || readErr) }, 500);

  const ref = String(body.ref || `${book} ${chapter}:${verse}`);
  const g = await generate(key, models, ref, text);
  if ('error' in g) return json({ error: g.error, tried: g.tried }, g.error === 'busy' ? 503 : 502);

  const { error: writeErr } = await sb.from('verse_explanations').upsert(
    { book, chapter, verse, body: g.body, model: g.model, source: 'gemini' },
    { onConflict: 'book,chapter,verse' },
  );
  return json({
    body: g.body, cached: false, model: g.model, usage: g.usage, ms: Date.now() - t0,
    cacheWrite: writeErr ? String(writeErr.message || writeErr) : 'ok',
  });
});
