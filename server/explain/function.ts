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
  const call = (model: string, thinking: boolean) =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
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
    const g = await generate(key, models, `${bk} ${ch}`, text, CHAPTER_PROMPT(bk, ch, text));
    if ('error' in g) return { error: g.error, tried: (g as { tried?: unknown[] }).tried };
    const u = (g.usage || {}) as { promptTokenCount?: number; candidatesTokenCount?: number };
    await sb.from('chapter_explanations').upsert({
      book: bk, chapter: ch, body: g.body, model: g.model, source: 'gemini',
      prompt_tokens: u.promptTokenCount || 0, output_tokens: u.candidatesTokenCount || 0,
    }, { onConflict: 'book,chapter' });
    return { cached: false, body: g.body, model: g.model, usage: g.usage };
  };

  if (body.chapterExplain) {
    const bk = String(body.chapterExplain.book || '').toUpperCase().slice(0, 4);
    const ch = Number(body.chapterExplain.chapter);
    if (!bk || !ch) return json({ error: 'chapterExplain needs book and chapter' }, 400);
    const r = await genChapter(bk, ch);
    if (r.error) return json(r, r.error === 'busy' ? 503 : 502);
    return json(r);
  }

  // الطابور: بيمشي على الكتاب المقدس بالترتيب، بيوقف لو جوجل قال خلصت الحصة
  if (body.queue) {
    const budgetMs = Math.min(Math.max(Number(body.queue.budgetMs) || 50000, 5000), 90000);
    const maxChapters = Math.min(Math.max(Number(body.queue.maxChapters) || 12, 1), 40);
    const started = Date.now();
    const made: string[] = [];
    let quotaHit = false;
    let stoppedAt: string | null = null;
    // آخر سبب فشل، بيترجع مع الرد عشان التيك اللي بعده يعرف ليه اللي قبله ماعملش حاجة
    let lastError: { error: string; tried?: unknown[] } | null = null;
    const { count: doneBefore } = await sb.from('chapter_explanations').select('*', { count: 'exact', head: true });
    for (const bk of READING_ORDER) {
      if (Date.now() - started > budgetMs || made.length >= maxChapters || quotaHit) break;
      let total = 0;
      try {
        const r = await fetch(`https://stevenadel21.github.io/siraj/data/bible/books/${bk}.json`, { cache: 'no-store' });
        const all = await r.json();
        total = Array.isArray(all) ? all.length : 0;
      } catch { continue; }
      if (!total) continue;
      const { data: rows } = await sb.from('chapter_explanations').select('chapter').eq('book', bk);
      const have = new Set((rows || []).map((x: { chapter: number }) => Number(x.chapter)));
      for (let ch = 1; ch <= total; ch++) {
        if (have.has(ch)) continue;
        if (Date.now() - started > budgetMs || made.length >= maxChapters) { stoppedAt = `${bk} ${ch}`; break; }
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
        made.push(`${bk} ${ch}`);
      }
      if (stoppedAt) break;
    }
    const { count: doneAfter } = await sb.from('chapter_explanations').select('*', { count: 'exact', head: true });
    return json({
      made: made.length, madeChapters: made, quotaHit, stoppedAt, lastError,
      chaptersDone: doneAfter || 0, total: 1189, startedFrom: doneBefore || 0,
      ms: Date.now() - started,
    });
  }

  if (body.probe === 'stats') {
    const { count } = await sb.from('chapter_explanations').select('*', { count: 'exact', head: true });
    const { data: rows } = await sb.from('chapter_explanations').select('prompt_tokens, output_tokens');
    let pin = 0, pout = 0;
    for (const r of (rows || []) as { prompt_tokens: number; output_tokens: number }[]) {
      pin += Number(r.prompt_tokens || 0); pout += Number(r.output_tokens || 0);
    }
    return json({
      chaptersDone: count || 0, total: 1189, promptTokens: pin, outputTokens: pout,
      costUsd: +(pin * 0.30 / 1e6 + pout * 2.50 / 1e6).toFixed(6),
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
