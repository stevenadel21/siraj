// Supabase Edge Function: siraj-explain
// بيشرح آية بالعامية المصرية بمفتاح Gemini اللي في أسرار الدالة بس.
// المفتاح عمره ما بيتحط في الريبو ولا في التطبيق ولا في أي رسالة.
//
// الأسرار المطلوبة (Supabase → Edge Functions → Secrets):
//   GEMINI_API_KEY   مفتاح Google Gemini
//   GEMINI_MODEL     اختياري، بيفضّل نفسه على قائمة الموديلات
//   SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY بيتحطوا تلقائيًا.
//
// الجدول: server/explain/schema.sql
import { createClient } from 'npm:@supabase/supabase-js@2';

type Req = { book?: string; chapter?: number; verse?: number; text?: string; ref?: string; probe?: string };

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type, apikey, authorization',
  'access-control-allow-methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS },
  });
}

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  let body: Req;
  try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }

  // المفتاح بيتنضف من أي مسافة أو علامات حواليه قبل الاستخدام
  // المفتاح بيتنضف من أي مسافة أو علامات حواليه، ولو فيه أكتر من حاجة بناخد مفتاح Gemini نفسه
  // المفتاح بيتنضف من كل المسافات والعلامات: المفتاح الحقيقي مفيهوش مسافات،
  // ولو اتلزق في اللوحة على أكتر من سطر المسافة اللي في النص هي اللي بتكسره
  const rawKey = String(Deno.env.get('GEMINI_API_KEY') || '');
  const key = rawKey.replace(/[\s,;'"`]+/g, '');
  if (!key) return json({ error: 'not_configured' }, 503);

  // مسار تشخيص: بيقارن بصمة SHA-256 للسر مع بصمة المفتاح المعروف، من غير ما يطبع أي قيمة
  if (body.probe === 'hash') {
    const target = '98a1eef3e9de770311a0e75eeb56b5d0bb99bcf051839b44a00ecf75b7527cbe';
    const sha = async (v: string) => {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    };
    const raw = String(Deno.env.get('GEMINI_API_KEY') || '');
    return json({
      rawLen: raw.length,
      cleanLen: key.length,
      matchRaw: (await sha(raw)) === target,
      matchClean: (await sha(key)) === target,
    });
  }

  // مسار تشخيص: بيجرب يكتب ويقرا في الجدول ويقول الخطأ، من غير أي موديل
  if (body.probe === 'db') {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const w = await sb.from('verse_explanations').upsert(
      { book: 'ZZZ', chapter: 1, verse: 1, body: 'probe', model: 'probe', source: 'probe' },
      { onConflict: 'book,chapter,verse' },
    );
    const r = await sb.from('verse_explanations').select('body').eq('book', 'ZZZ').eq('chapter', 1).eq('verse', 1).maybeSingle();
    await sb.from('verse_explanations').delete().eq('book', 'ZZZ');
    return json({
      hasUrl: !!Deno.env.get('SUPABASE_URL'),
      hasServiceKey: !!Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
      hasSecretKeys: !!Deno.env.get('SUPABASE_SECRET_KEYS'),
      writeError: w.error ? String(w.error.message || w.error) : null,
      readError: r.error ? String(r.error.message || r.error) : null,
      readBack: r.data ? !!r.data.body : false,
    });
  }

  // مسار تشخيص: بيقول الموديلات اللي المفتاح شايفها، من غير أي سر
  if (body.probe === 'models') {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
      headers: { 'x-goog-api-key': key },
    });
    const d = await r.json().catch(() => ({}));
    const names = (d?.models || []).map((m: { name?: string; supportedGenerationMethods?: string[] }) => ({
      name: String(m.name || '').replace('models/', ''),
      gen: (m.supportedGenerationMethods || []).includes('generateContent'),
    }));
    let detail = '';
    try { detail = String((d?.error?.message || '')).slice(0, 220); } catch { /* ignore */ }
    return json({
      status: r.status,
      count: names.length,
      detail,
      // تشخيص شكل المفتاح من غير ما يظهر: الطول وهل بيبدأ بالبادئة المعروفة
      keyLen: key.length,
      keyLooksGemini: key.startsWith('AIza'),
      keyHasSpace: /\s/.test(key),
      models: names.filter((m: { gen: boolean }) => m.gen),
    });
  }

  const book = String(body.book || '').toUpperCase().slice(0, 4);
  const chapter = Number(body.chapter);
  const verse = Number(body.verse);
  const text = String(body.text || '').trim().slice(0, 800);
  if (!book || !chapter || !verse || !text) return json({ error: 'book, chapter, verse and text are required' }, 400);

  const supa = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // نفس الآية مش بتتسأل مرتين
  const { data: hit, error: readErr } = await supa
    .from('verse_explanations')
    .select('body')
    .eq('book', book).eq('chapter', chapter).eq('verse', verse)
    .maybeSingle();
  if (hit && hit.body) return json({ body: hit.body, cached: true });

  const tried: { model: string; status: number; detail: string }[] = [];
  const models = [Deno.env.get('GEMINI_MODEL'), 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash']
    .filter((m): m is string => !!m)
    .filter((m, i, a) => a.indexOf(m) === i);
  const ref = String(body.ref || `${book} ${chapter}:${verse}`);
  let out = '';
  let used = '';
  let usage: unknown = null;
  const callModel = async (model: string) =>
    await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: PROMPT(ref, text) }] }],
          generationConfig: { temperature: 0.6, maxOutputTokens: 2048, thinkingConfig: { thinkingBudget: 0 } },
        }),
      },
    );

  for (const model of models) {
    let res: Response;
    try {
      res = await callModel(model);
      for (let i = 0; i < 2 && res.status === 503; i++) {
        await new Promise((r) => setTimeout(r, i === 0 ? 700 : 1600));
        res = await callModel(model);
      }
    } catch (e) {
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
      // ٤٠٤ أو موديل مش متاح: نجرب اللي بعده. غيره: نقف.
      if (res.status === 404 || /not found|not supported|unknown model|not available/i.test(msg)) continue;
      return json({ error: 'gemini_failed', status: res.status, detail: msg, tried }, 502);
    }
    const data = await res.json();
    out = (data?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('').trim();
    used = model;
    usage = data?.usageMetadata || null;
    if (out) break;
    tried.push({ model, status: 200, detail: 'empty_candidate' });
  }
  if (!out) {
    const allBusy = tried.length > 0 && tried.every((t) => t.status === 503);
    if (allBusy) return json({ error: 'busy', tried }, 503);
    return json({ error: 'no_model_answered', tried }, 502);
  }

  const { error: writeErr } = await supa.from('verse_explanations').upsert(
    { book, chapter, verse, body: out, model: used, source: 'gemini' },
    { onConflict: 'book,chapter,verse' },
  );
  return json({
    body: out,
    cached: false,
    model: used,
    usage,
    cacheWrite: writeErr ? String(writeErr.message || writeErr) : 'ok',
  });
});
