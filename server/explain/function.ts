// Supabase Edge Function: siraj-explain
// بيشرح آية بالعامية المصرية بمفتاح Gemini اللي في أسرار الدالة بس.
// المفتاح عمره ما بيتحط في الريبو ولا في التطبيق ولا في أي رسالة.
//
// الأسرار المطلوبة (Supabase → Edge Functions → Secrets):
//   GEMINI_API_KEY   مفتاح Google Gemini
//   GEMINI_MODEL     اختياري، الافتراضي gemini-2.0-flash
//   SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY بيتحطوا تلقائيًا.
//
// النشر: supabase functions deploy siraj-explain --no-verify-jwt
// الجدول: server/explain/schema.sql
import { createClient } from 'npm:@supabase/supabase-js@2';

type Req = { book?: string; chapter?: number; verse?: number; text?: string; ref?: string };

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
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
  const book = String(body.book || '').toUpperCase().slice(0, 4);
  const chapter = Number(body.chapter);
  const verse = Number(body.verse);
  const text = String(body.text || '').trim().slice(0, 800);
  if (!book || !chapter || !verse || !text) return json({ error: 'book, chapter, verse and text are required' }, 400);

  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return json({ error: 'not_configured' }, 503);

  const supa = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // نفس الآية مش بتتسأل مرتين
  const { data: hit } = await supa
    .from('verse_explanations')
    .select('body')
    .eq('book', book).eq('chapter', chapter).eq('verse', verse)
    .maybeSingle();
  if (hit && hit.body) return json({ body: hit.body, cached: true });

  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.0-flash';
  const ref = String(body.ref || `${book} ${chapter}:${verse}`);
  let out = '';
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: PROMPT(ref, text) }] }],
          generationConfig: { temperature: 0.6, maxOutputTokens: 500 },
        }),
      },
    );
    if (!res.ok) return json({ error: 'gemini_failed', status: res.status }, 502);
    const data = await res.json();
    out = (data?.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('').trim();
  } catch (e) {
    return json({ error: 'gemini_threw' }, 502);
  }
  if (!out) return json({ error: 'empty_answer' }, 502);

  await supa.from('verse_explanations').upsert(
    { book, chapter, verse, body: out, model, source: 'gemini' },
    { onConflict: 'book,chapter,verse' },
  );
  return json({ body: out, cached: false });
});
