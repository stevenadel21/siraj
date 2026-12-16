// Supabase Edge Function: siraj-push
// بيبعت آية اليوم لكل الأجهزة المشتركة اللي وقتها جه دلوقتي.
// أسرار مطلوبة (Supabase → Edge Functions → Secrets):
//   VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT (mailto:...), SIRAJ_PUSH_KEY
//   SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY بيتحطوا تلقائيًا.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const VERSES_URL = 'https://stevenadel21.github.io/siraj/data/verses.json';

type Verse = { b: string; c: number; v: number; book: string; t: string };

function localParts(tz: string) {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const [h, m] = fmt.format(new Date()).split(':').map(Number);
  return { hour: h, minute: m };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('POST only', { status: 405 });
  const key = req.headers.get('x-siraj-key') || '';
  if (!key || key !== Deno.env.get('SIRAJ_PUSH_KEY')) {
    return new Response('no', { status: 401 });
  }

  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') || 'mailto:siraj@example.com',
    Deno.env.get('VAPID_PUBLIC')!,
    Deno.env.get('VAPID_PRIVATE')!,
  );

  const supa = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const { data: rows, error } = await supa
    .from('push_subscriptions')
    .select('endpoint,p256dh,auth,tz,hour,minute')
    .eq('enabled', true);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

  const verses: Verse[] = await (await fetch(VERSES_URL, { cache: 'no-cache' })).json();
  const now = new Date();
  const dayIndex = Math.floor(
    (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86400000),
  );

  let sent = 0;
  const gone: string[] = [];

  for (const row of rows || []) {
    const { hour, minute } = localParts(row.tz || 'Africa/Cairo');
    if (hour !== row.hour) continue;
    // نافذة ١٥ دقيقة، فالكرون كل ربع ساعة بيصيبها مرة واحدة
    if (minute < row.minute || minute >= row.minute + 15) continue;

    const v = verses[(dayIndex + row.hour) % verses.length];
    // نص الآية ممكن يكون جوّه علامات تنصيص أصلًا، فمابنحطّهاش مرتين
    const quoted = /[«»]/.test(v.t) ? v.t : `«${v.t}»`;
    const payload = JSON.stringify({
      title: 'آية النهاردة',
      body: `${quoted} — ${v.book} ${v.c}:${v.v}`,
      url: `./#/read/${v.b}/${v.c}`,
      tag: 'siraj-verse',
    });

    try {
      await webpush.sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        payload,
        { TTL: 3600, urgency: 'normal' },
      );
      sent++;
      await supa.from('push_subscriptions')
        .update({ last_sent_at: new Date().toISOString() })
        .eq('endpoint', row.endpoint);
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(row.endpoint);
    }
  }

  if (gone.length) {
    await supa.from('push_subscriptions').update({ enabled: false }).in('endpoint', gone);
  }

  return new Response(JSON.stringify({ sent, dropped: gone.length }), {
    headers: { 'content-type': 'application/json' },
  });
});
